# 沪程出行 WebSocket 实时通信协议规范 (v1)

本文档定义平台中两条独立的 WebSocket 长连接通道，分别服务于**高频司机位置上报（峰值 20,000 RPS）**与**乘客/司机实时状态及派单邀约推送**。将高频 GPS 帧与核心业务通知通道隔离，可防止定位流量洪峰阻塞派单邀约与订单状态触达。

---

## 1. 连接端点与鉴权约定

所有 WebSocket 连接统一经由 `api-gateway` 接入并完成 TLS 终止与 JWT 鉴权，鉴权通过后网关将 `X-User-Id`、`X-User-Role`、`X-City-Code` 透传至后端服务。

| 通道用途 | 连接端点 (Endpoint) | 连接双方 | 后端路由目标 | 典型消息频率 |
| --- | --- | --- | --- | --- |
| 司机高频位置上报通道 | `wss://api.huchengride.com/ws/v1/driver/location` | 司机端 App ↔ `location-service` | `location-service` | 单司机每 3 秒 1 帧，三城峰值 20,000 帧/秒 |
| 业务实时推送与邀约通道 | `wss://api.huchengride.com/ws/v1/stream` | 乘客端 / 司机端 App ↔ `notification-service` | `notification-service` | 事件驱动即时推送；行程中车辆位置每 3 秒 1 帧 |

**鉴权方式**：
- 握手请求头携带 `Authorization: Bearer <JWT>`（小程序或受限浏览器端若不支持自定义握手头，允许通过首帧 `AUTH` 消息传递令牌，3 秒内未认证由网关主动关闭连接 `4001 Unauthorized`）。
- 请求参数可选携带 `?city=SH&clientVersion=2.4.0`。

---

## 2. 通道一：司机高频位置上报协议 (`location-service`)

### 2.1 消息类型与方向

| `msg_type` | 方向 | 含义 | 关键字段 |
| --- | --- | --- | --- |
| `DRIVER_LOCATION_REPORT` | 司机端 → 服务端 | 上报实时 GPS 坐标与行驶状态 | `driver_id`, `city_code`, `order_id`(可选), `lat`, `lng`, `heading`, `speed_kmh`, `accuracy_m`, `seq`, `ts` |
| `LOCATION_ACK` | 服务端 → 司机端 | 批量确认（每 10 帧或每 30 秒回包一次，降低下行带宽） | `ack_seq`, `server_ts` |
| `PING` / `PONG` | 双向 | 心跳保活（15 秒间隔，连续 3 次未响应断开） | `ts` |

### 2.2 字段定义与示例

**`DRIVER_LOCATION_REPORT` 示例（司机端 → `location-service`）：**
```json
{
  "msg_type": "DRIVER_LOCATION_REPORT",
  "seq": 10482,
  "ts": 1792401603120,
  "payload": {
    "driver_id": "drv_sh_88201",
    "city_code": "SH",
    "order_id": "ord_20261019_sh_900124",
    "lat": 31.230416,
    "lng": 121.473701,
    "heading": 125.5,
    "speed_kmh": 34.2,
    "accuracy_m": 8.0
  }
}
```

**服务端乱序与幂等处理规则**：
1. `location-service` 在 Redis 中维护每个司机的 `last_ts`；若收到 `ts < last_ts` 的延迟乱序帧，直接丢弃，避免地图车辆图标“回跳”。
2. 合法位置帧立即更新 `GEOADD geo:drivers:{city_code}` 并刷新 30 秒活跃 TTL；仅当 `order_id` 非空（处于接驾或行程中）时，按 3 秒节流窗口发布 `DriverLocationUpdated` 事件至 Kafka `ride.location.events`，供 `notification-service` 转发给对应乘客以及 `trip-payment-service` 归档行程轨迹。

---

## 3. 通道二：乘客/司机业务推送协议 (`notification-service`)

### 3.1 消息类型与方向

| `msg_type` | 方向 | 面向角色 | 含义 | 触发来源 |
| --- | --- | --- | --- | --- |
| `RESUME_SESSION` | 客户端 → 服务端 | 乘客 / 司机 | 断线重连后上报本地已确认版本号以触发增量补推 | 客户端重连自动发送 |
| `RESUME_ACK` | 服务端 → 客户端 | 乘客 / 司机 | 返回增量补推结果，或返回 `SYNC_REQUIRED` 引导 HTTP 拉取全量 | `notification-service` |
| `DISPATCH_OFFER_PUSH` | 服务端 → 司机端 | 司机 | 下发新派单邀约（含倒计时与起终点概要） | 消费 `DispatchOfferSent` |
| `ORDER_STATUS_PUSH` | 服务端 → 乘客端/司机端 | 乘客 / 司机 | 订单状态变更实时通知（接单成功、无人接单、已取消、司机到达、已上车、行程结束） | 消费 `OrderAccepted` / `NoDriverAvailable` / `OrderCancelled` / `DriverArrived` / `PassengerPickedUp` / `TripCompleted` |
| `DRIVER_LOCATION_PUSH` | 服务端 → 乘客端 | 乘客 | 接驾与行程中的车辆实时位置与剩余 ETA | 消费 `DriverLocationUpdated` |
| `PAYMENT_RESULT_PUSH` | 服务端 → 乘客端/司机端 | 乘客 / 司机 | 账单出账、支付成功、支付失败重试或挂账提示 | 消费 `TripCompleted` / `PaymentSucceeded` / `PaymentFailed` |
| `MSG_ACK` | 客户端 → 服务端 | 乘客 / 司机 | 客户端确认已收到并渲染指定 `version` 的状态消息 | 客户端收到状态推送后回复 |
| `PING` / `PONG` | 双向 | 乘客 / 司机 | 心跳保活（每 15 秒一次） | 双向 |

### 3.2 关键推送消息示例

**1. 派单邀约推送 (`DISPATCH_OFFER_PUSH`, 服务端 → 司机端)：**
```json
{
  "msg_type": "DISPATCH_OFFER_PUSH",
  "msg_id": "ws_msg_7749102",
  "ts": 1792401540500,
  "payload": {
    "offer_id": "off_20261019_00881",
    "order_id": "ord_20261019_sh_900124",
    "city_code": "SH",
    "vehicle_type": "EXPRESS",
    "pickup": {
      "lat": 31.233520,
      "lng": 121.499810,
      "address": "上海市浦东新区陆家嘴环路1000号"
    },
    "dropoff": {
      "lat": 31.197875,
      "lng": 121.336319,
      "address": "上海虹桥国际机场T2航站楼"
    },
    "estimated_distance_meters": 19800,
    "estimated_fare_cents": 6800,
    "expires_at": "2026-10-19T08:59:15Z",
    "ttl_seconds": 15
  }
}
```

**2. 订单状态变更推送 (`ORDER_STATUS_PUSH`, 服务端 → 乘客端)：**
```json
{
  "msg_type": "ORDER_STATUS_PUSH",
  "msg_id": "ws_msg_7749188",
  "ts": 1792401547200,
  "payload": {
    "order_id": "ord_20261019_sh_900124",
    "order_status": "ACCEPTED",
    "version": 3,
    "trip_id": "trp_20261019_sh_55102",
    "driver": {
      "driver_id": "drv_sh_88201",
      "name": "陈师傅",
      "rating": 4.95,
      "vehicle_plate": "沪A·D92817",
      "vehicle_model": "比亚迪汉EV·白色",
      "masked_phone": "138****6621"
    },
    "pickup_eta_seconds": 240,
    "message": "陈师傅已接单，预计4分钟后到达上车点"
  }
}
```

**3. 断线重连恢复请求 (`RESUME_SESSION`, 客户端 → 服务端) 与响应 (`RESUME_ACK`)：**
```json
{
  "msg_type": "RESUME_SESSION",
  "ts": 1792401610000,
  "payload": {
    "order_id": "ord_20261019_sh_900124",
    "last_ack_version": 3
  }
}
```
```json
{
  "msg_type": "RESUME_ACK",
  "ts": 1792401610042,
  "payload": {
    "order_id": "ord_20261019_sh_900124",
    "mode": "SYNC_REQUIRED",
    "latest_version": 6,
    "sync_endpoint": "/api/v1/orders/ord_20261019_sh_900124"
  }
}
```

---

## 4. 心跳、断线重连与状态恢复策略

1. **心跳保活与僵尸连接清理**：
   - 客户端每 `15s` 发送一次 `PING`，服务端收到后立即返回 `PONG` 并续期会话表（Redis `ws:session:{user_id}` TTL `45s`）。
   - 若服务端连续 `45s` 未收到任何上行帧或心跳，主动关闭连接并清理路由表。
2. **退避重连防惊群**：
   - 移动网络（地铁、隧道、地下车库）断网后，客户端按指数退避策略重连：`1s → 2s → 4s → 8s → 15s`（上限 15s），每次叠加 `±20%` 随机抖动，防止网关重启或局部基站恢复时引发瞬时重连风暴。
3. **双层状态恢复机制（增量重放 + HTTP 快照兜底）**：
   - `notification-service` 在 Redis 为每个活跃订单保留最近 20 条有序状态消息（TTL 2 小时），每条消息携带单调递增的 `version`（与 `order-service` 订单版本号一致）。
   - 客户端重连后立即发送 `RESUME_SESSION(order_id, last_ack_version)`：
     - **情形 A（短时断网）**：缺失消息全部在 Redis 环形缓冲窗口内，服务端直接按 `version` 升序重放缺失的 `ORDER_STATUS_PUSH` / `PAYMENT_RESULT_PUSH` 帧（`mode: "REPLAYED"`）。
     - **情形 B（长时断网或缓冲过期）**：服务端返回 `RESUME_ACK(mode: "SYNC_REQUIRED")`，客户端立即调用 `GET /api/v1/orders/{orderId}`（路由至 `order-query-service`，具备 10,000 RPS 高并发缓存能力）拉取全量最新状态快照，并将本地 `last_ack_version` 对齐至最新值。
   - **司机端特殊处理**：派单邀约 `DISPATCH_OFFER_PUSH` 具有严格 15 秒时效，若断网超过 `expires_at` 不再重放过期邀约，避免司机误点已失效派单。
