# 沪程出行核心业务事件规范 (Kafka Domain Events)

本文档定义沪程出行微服务间通过 **Apache Kafka** 异步协作的全部 12 类核心业务事件，与 [design.md](../docs/design.md)、三条业务流程时序图及 [events-examples.json](./events-examples.json) 保持严格一致。

---

## 1. 统一事件信封与分区幂等约定

### 1.1 统一事件信封 (Envelope)

所有 Kafka 消息均采用 UTF-8 JSON 格式，并包含统一元数据信封：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `event_id` | string (UUID) | 是 | 全局唯一事件 ID，供消费者做幂等去重 |
| `event_type` | string | 是 | 事件类型名称（PascalCase，如 `OrderCreated`） |
| `event_version` | string | 是 | 事件 Schema 版本（当前 `1.0`） |
| `occurred_at` | string (ISO-8601) | 是 | 领域事件产生的 UTC 时间戳 |
| `trace_id` | string | 是 | 全链路分布式追踪 ID（透传自 `api-gateway`） |
| `city_code` | string | 是 | 运营城市代码（`SH` / `HZ` / `NJ`），用于分城监控与路由 |
| `aggregate_id` | string | 是 | 聚合根业务 ID（订单事件为 `order_id`，司机事件为 `driver_id`） |
| `producer` | string | 是 | 发布微服务名（如 `order-service`） |
| `payload` | object | 是 | 具体事件业务载荷 |

### 1.2 顺序性、可靠性与幂等消费保障

1. **分区键（Partition Key）**：
   - 订单、派单、行程与支付事件统一以 `order_id` 作为 Kafka Partition Key，保证同一订单的生命周期事件在同一分区内严格有序；
   - 司机状态与位置事件以 `driver_id` 作为 Partition Key，保证同一司机的上下线与轨迹顺序一致。
2. **发件箱模式（Transactional Outbox）**：
   - `order-service` 与 `trip-payment-service` 在本地 PostgreSQL 事务中同时写入业务表与 `outbox_events` 表，由异步中继线程可靠投递至 Kafka，避免“库已提交但消息丢失”的双写不一致问题。
3. **至少一次投递（At-Least-Once）与消费端幂等**：
   - 所有消费者维护 `processed_events(event_id)` 去重表或 Redis `SETNX`（TTL 7 天），并对订单/读模型更新校验单调递增 `version`（丢弃旧版本乱序事件），确保重复消费安全无副作用。
   - 消费失败重试 3 次后转入对应死信队列（`*.dlq`）并触发运维告警。

---

## 2. 事件总览清单

| 序号 | 事件名称 (`event_type`) | Kafka Topic | 发布方 | 订阅方 | 触发条件与业务含义 |
| --- | --- | --- | --- | --- | --- |
| 1 | `OrderCreated` | `ride.order.events` | `order-service` | `dispatch-service`, `order-query-service`, `notification-service` | 乘客提交叫车校验通过并落库，触发派单匹配与初始化读模型 |
| 2 | `DispatchOfferSent` | `ride.dispatch.events` | `dispatch-service` | `notification-service`, `order-query-service` | 派单服务选中候选司机生成邀约，通知司机端弹窗（15s 有效） |
| 3 | `OrderAccepted` | `ride.order.events` | `order-service` | `trip-payment-service`, `order-query-service`, `notification-service`, `dispatch-service` | 经 CAS 仲裁确认司机接单成功，触发创建行程、推送接单结果 |
| 4 | `NoDriverAvailable` | `ride.dispatch.events` | `dispatch-service` | `order-service`, `order-query-service`, `notification-service` | 3 轮扩圈派单超时仍无司机接单，触发订单终止为 `NO_DRIVER` |
| 5 | `OrderCancelled` | `ride.order.events` | `order-service` | `dispatch-service`, `trip-payment-service`, `order-query-service`, `notification-service` | 乘客或司机取消成功；若有取消费触发创建取消费账单，释放派单/行程资源 |
| 6 | `DriverArrived` | `ride.trip.events` | `trip-payment-service` | `order-service`, `order-query-service`, `notification-service` | 司机到达上车点打卡，启动免等计时并通知乘客上车 |
| 7 | `PassengerPickedUp` | `ride.trip.events` | `trip-payment-service` | `order-service`, `order-query-service`, `notification-service` | 司机确认乘客已上车，行程正式开始并进入履约计费期 |
| 8 | `TripCompleted` | `ride.trip.events` | `trip-payment-service` | `order-service`, `dispatch-service`, `order-query-service`, `notification-service` | 司机到达终点完单并生成最终账单，释放司机为空闲可再接单 |
| 9 | `PaymentSucceeded` | `ride.payment.events` | `trip-payment-service` | `order-service`, `order-query-service`, `notification-service`, `user-driver-service` | 第三方支付网关确认支付成功，更新支付状态并解除乘客挂账限制 |
| 10 | `PaymentFailed` | `ride.payment.events` | `trip-payment-service` | `order-query-service`, `notification-service`, `user-driver-service` | 支付失败（余额不足/渠道超时）；超限后置 `DEBT_PENDING` 挂账 |
| 11 | `DriverStatusChanged` | `ride.driver.events` | `user-driver-service` | `dispatch-service`, `location-service` | 司机切换上线/下线或被运营封禁，同步运力池与 Geo 召回集 |
| 12 | `DriverLocationUpdated` | `ride.location.events` | `location-service` | `notification-service`, `trip-payment-service` | 履约中司机位置节流流（每 3s），用于向乘客推送车辆位置与行程轨迹归档 |

---

## 3. 各事件详细字段定义

### 3.1 `OrderCreated`
- **Topic**：`ride.order.events`（Partition Key: `order_id`）
- **发布方**：`order-service`
- **订阅方**：`dispatch-service`（创建派单任务）、`order-query-service`（创建读视图）、`notification-service`（推送进入等待派单态）
- **核心载荷字段**：
  - `order_id` (string)：订单号
  - `parent_order_id` (string | null)：若为重新叫车则记录原订单号
  - `passenger_id` (string)：乘客 ID
  - `quote_id` (string)：已锁定报价快照 ID
  - `vehicle_type` (string)：车型（`EXPRESS`/`COMFORT`/`PREMIER`）
  - `pickup` / `dropoff` (object)：起终点 `{lat, lng, address}`
  - `estimated_fare_cents` (int64)：预估金额（分）
  - `version` (int)：订单状态版本号（初始为 2）

### 3.2 `DispatchOfferSent`
- **Topic**：`ride.dispatch.events`（Partition Key: `order_id`）
- **发布方**：`dispatch-service`
- **订阅方**：`notification-service`（通过 WebSocket 下发 `DISPATCH_OFFER_PUSH`）、`order-query-service`（更新当前派单轮次）
- **核心载荷字段**：
  - `offer_id` (string)、`dispatch_task_id` (string)、`order_id` (string)
  - `driver_id` (string)：被邀约候选司机 ID
  - `round_no` (int)：第几轮扩圈（1/2/3）
  - `search_radius_meters` (int)：当前扩圈半径（2000/4000/6000）
  - `estimated_fare_cents` (int64)、`pickup` / `dropoff` (object)
  - `expires_at` (ISO-8601)：邀约截止时间（当前时间 + 15 秒）

### 3.3 `OrderAccepted`
- **Topic**：`ride.order.events`（Partition Key: `order_id`）
- **发布方**：`order-service`
- **订阅方**：`trip-payment-service`（创建 `Trip` 实体，状态 `EN_ROUTE_PICKUP`）、`order-query-service`（更新司机与状态视图）、`notification-service`（推送 `ORDER_STATUS_PUSH` 给乘客）、`dispatch-service`（将司机标记 `BUSY` 并完结派单任务）
- **核心载荷字段**：
  - `order_id` (string)、`version` (int)
  - `passenger_id` (string)、`driver_id` (string)、`vehicle_plate` (string)
  - `quote_id` (string)、`pickup` / `dropoff` (object)
  - `estimated_pickup_eta_seconds` (int)、`accepted_at` (ISO-8601)

### 3.4 `NoDriverAvailable`
- **Topic**：`ride.dispatch.events`（Partition Key: `order_id`）
- **发布方**：`dispatch-service`
- **订阅方**：`order-service`（将订单置为 `NO_DRIVER`）、`order-query-service`、`notification-service`（推送无人接单通知，展示一键重叫入口）
- **核心载荷字段**：
  - `order_id` (string)、`dispatch_task_id` (string)、`passenger_id` (string)
  - `rounds_attempted` (int)：已尝试派单轮次（如 3）
  - `offers_sent_count` (int)：累计发送邀约次数
  - `reason_code` (string)：`ALL_DRIVERS_REJECTED` / `NO_NEARBY_SUPPLY` / `DISPATCH_TIMEOUT`

### 3.5 `OrderCancelled`
- **Topic**：`ride.order.events`（Partition Key: `order_id`）
- **发布方**：`order-service`
- **订阅方**：`dispatch-service`（终止派单/释放司机回 `IDLE`）、`trip-payment-service`（取消进行中的接驾行程；若 `cancel_fee_cents > 0` 则创建取消费账单）、`order-query-service`、`notification-service`（双端通知取消与费用结果）
- **核心载荷字段**：
  - `order_id` (string)、`version` (int)、`passenger_id` (string)、`driver_id` (string | null)
  - `cancelled_by` (string：`PASSENGER` / `DRIVER` / `SYSTEM`)
  - `previous_status` (string：`DISPATCHING` / `ACCEPTED` / `ARRIVED`)
  - `reason_code` (string)
  - `cancel_fee_cents` (int64)、`fee_rule_code` (string)

### 3.6 `DriverArrived`
- **Topic**：`ride.trip.events`（Partition Key: `order_id`）
- **发布方**：`trip-payment-service`
- **订阅方**：`order-service`（同步订单状态为 `ARRIVED`）、`order-query-service`、`notification-service`（推送司机已到达与免等倒计时）
- **核心载荷字段**：
  - `trip_id` (string)、`order_id` (string)、`passenger_id` (string)、`driver_id` (string)
  - `arrived_location` (object：`{lat, lng}`)
  - `arrived_at` (ISO-8601)、`free_wait_seconds` (int，默认 180)

### 3.7 `PassengerPickedUp`
- **Topic**：`ride.trip.events`（Partition Key: `order_id`）
- **发布方**：`trip-payment-service`
- **订阅方**：`order-service`（同步订单状态为 `IN_TRIP`，此后禁止取消）、`order-query-service`、`notification-service`（推送行程开始）
- **核心载荷字段**：
  - `trip_id` (string)、`order_id` (string)、`passenger_id` (string)、`driver_id` (string)
  - `picked_up_at` (ISO-8601)、`waiting_seconds` (int)

### 3.8 `TripCompleted`
- **Topic**：`ride.trip.events`（Partition Key: `order_id`）
- **发布方**：`trip-payment-service`
- **订阅方**：`order-service`（同步订单状态为 `COMPLETED`）、`dispatch-service`（释放司机为 `IDLE` 允许接下一单）、`order-query-service`（更新账单金额与待支付态）、`notification-service`（推送费用明细与支付提醒）
- **核心载荷字段**：
  - `trip_id` (string)、`order_id` (string)、`bill_id` (string)
  - `passenger_id` (string)、`driver_id` (string)
  - `actual_distance_meters` (int)、`actual_duration_seconds` (int)
  - `total_fare_cents` (int64)、`currency` (string)、`payment_status` (string：`UNPAID`)

### 3.9 `PaymentSucceeded`
- **Topic**：`ride.payment.events`（Partition Key: `order_id`）
- **发布方**：`trip-payment-service`
- **订阅方**：`order-service`（标记订单支付结清）、`order-query-service`、`notification-service`（向乘客与司机推送支付成功回执）、`user-driver-service`（若属于补缴挂账则立即解除乘客叫车限制）
- **核心载荷字段**：
  - `bill_id` (string)、`order_id` (string)、`trip_id` (string | null)、`passenger_id` (string)、`driver_id` (string | null)
  - `bill_type` (string：`TRIP_FARE` / `CANCEL_FEE`)
  - `paid_amount_cents` (int64)、`payment_channel` (string)、`gateway_tx_id` (string)、`paid_at` (ISO-8601)

### 3.10 `PaymentFailed`
- **Topic**：`ride.payment.events`（Partition Key: `order_id`）
- **发布方**：`trip-payment-service`
- **订阅方**：`order-query-service`（更新账单状态为 `FAILED` 或 `DEBT_PENDING`）、`notification-service`（推送重试/换卡或挂账提示）、`user-driver-service`（当 `debt_marked == true` 时将乘客标记为存在未结清欠款）
- **核心载荷字段**：
  - `bill_id` (string)、`order_id` (string)、`passenger_id` (string)
  - `payment_attempt_id` (string)、`retry_count` (int)、`max_retries` (int，默认 3)
  - `failure_code` (string：`INSUFFICIENT_BALANCE` / `CHANNEL_TIMEOUT` / `RISK_REJECTED`)
  - `debt_marked` (boolean)：是否已转入挂账状态 (`DEBT_PENDING`)

### 3.11 `DriverStatusChanged`
- **Topic**：`ride.driver.events`（Partition Key: `driver_id`）
- **发布方**：`user-driver-service`
- **订阅方**：`dispatch-service`（纳入或移出派单候选池）、`location-service`（下线或封禁时从 Redis Geo 移除该司机坐标）
- **核心载荷字段**：
  - `driver_id` (string)、`previous_status` (string)、`new_status` (string：`ONLINE` / `OFFLINE` / `SUSPENDED`)
  - `vehicle_type` (string)、`vehicle_plate` (string)

### 3.12 `DriverLocationUpdated`
- **Topic**：`ride.location.events`（Partition Key: `driver_id`）
- **发布方**：`location-service`
- **订阅方**：`notification-service`（通过 WebSocket 推送 `DRIVER_LOCATION_PUSH` 给履约中的乘客）、`trip-payment-service`（异步落盘轨迹点用于实际里程核验与争议仲裁）
- **核心载荷字段**：
  - `driver_id` (string)、`order_id` (string)、`passenger_id` (string)
  - `lat` (double)、`lng` (double)、`heading` (double)、`speed_kmh` (double)
  - `eta_seconds` (int)、`reported_at` (ISO-8601)

---

完整 JSON 消息示例请参阅：[events-examples.json](./events-examples.json)。
