# 沪程出行（HuCheng Ride）— 网约车平台微服务架构设计

> **课程名称**：2026 秋季高级软件工程（Lab2：网约车平台的微服务架构设计）  
> **CodeArts 项目**：`2026高级软件工程_第10小组`  
> **CodeArts 仓库**：`lab2`  
> **小组编号**：第 10 小组  
> **联系助教**：刘嘉诚  

---

## 一、项目概述

**沪程出行（HuCheng Ride）** 是一个面向 **上海（SH）、杭州（HZ）、南京（NJ）** 三城运营的网约车出行平台，服务乘客、司机与平台运营人员三类角色，覆盖身份与资料、报价与叫车、匹配与接单、实时位置与进度、接驾与上车、取消与重新叫车、行程履约与支付全链路业务。

针对三城高峰差异及典型高并发场景（峰值叫车提交 **1,000 RPS**、司机位置上报 **20,000 RPS**、乘客状态查询 **10,000 RPS**），本设计方案遵循领域驱动设计（DDD）战略与战术方法，完成了从领域分析、限界上下文与微服务拆分、Database-per-Service 数据归属、多协议服务通信选型，到三大核心业务流程时序图、完整接口/事件契约及系统整体架构图的端到端微服务架构设计，并为后续 Lab3–5 的工程落地（`order-service`、`pricing-service`、`dispatch-service`、`order-query-service` 等核心服务）提供统一架构蓝图。

---

## 二、小组成员与分工

| 序号 | 姓名 | 学号 | 角色 | 主要分工 |
| :---: | :---: | :---: | :---: | --- |
| 1 | 张荧滢 | 26213050489 | 组长 | 整体架构统筹、领域分析（子领域划分与类型界定）、系统整体架构图设计与设计报告统稿 |
| 2 | 张骜天 | 26213050470 | 组员 | 限界上下文与统一语言术语表（含同名异义术语分析）、微服务划分依据与逻辑数据模型归属设计 |
| 3 | 章宗宇 | 26213050499 | 组员 | 服务通信设计（请求调用 vs 消息通信、同步 vs 异步，HTTP/REST、gRPC、Kafka、WebSocket 协议选型与断线恢复方案） |
| 4 | 贺康 | 26213050187 | 组员 | 三条核心业务流程时序图绘制（报价叫车与接单、取消与重新叫车、接驾上车与支付）及正常/异常分支规则梳理 |
| 5 | 徐薏茜 | 26113050330 | 组员 | 核心 OpenAPI 3.0 契约、内部 gRPC Protobuf 定义、WebSocket 规范、业务事件规范与 JSON 消息示例编写与一致性校验 |

---

## 三、仓库目录索引

```text
lab2/
├── README.md                                 # 项目概述、小组成员分工与目录索引
├── architecture.png                          # 系统整体架构图（含完整图例）
├── docs/
│   ├── design.md                             # 完整架构设计报告（五章，涵盖全部评分点）
│   └── images/
│       ├── data-model.png                    # 各微服务核心逻辑数据模型与数据归属图
│       ├── seq-1-quote-dispatch.png          # 时序图 1：报价、叫车与接单（含无人接单分支）
│       ├── seq-2-cancel-rebook.png           # 时序图 2：取消与重新叫车（含取消与接单并发冲突）
│       └── seq-3-pickup-pay.png              # 时序图 3：接驾、上车与支付（含支付失败重试/挂账）
└── contracts/
    ├── openapi.yaml                          # 核心对外 HTTP/REST 接口定义（OpenAPI 3.0.3）
    ├── internal_rpc.proto                    # 内部核心同步调用 gRPC 定义（Protobuf v3）
    ├── websocket.md                          # 司机位置上报与实时推送 WebSocket 协议及断线恢复规范
    ├── events.md                             # 12 类 Kafka 核心业务事件规范与幂等消费约定
    └── events-examples.json                  # 合法 JSON 事件消息示例集（与设计报告、时序图严格对齐）
```

---

## 四、核心架构设计亮点

1. **严格按 DDD 识别 7 大子领域与 8 个业务微服务 + 统一网关**：
   - **核心域**：`order-service`（叫车订单写，1,000 RPS）、`order-query-service`（CQRS 读模型，10,000 RPS）、`pricing-service`（动态报价与计费）、`dispatch-service`（三轮扩圈匹配与邀约）；
   - **支撑域**：`location-service`（高频 GPS 上报，20,000 RPS 与 Redis Geo 召回）、`trip-payment-service`（接驾上车履约、账单生成与支付编排）；
   - **通用域**：`user-driver-service`（身份认证、资料与在线状态）、`notification-service`（WebSocket 实时推送与短信）；
   - **统一接入层**：`api-gateway` 承担 TLS 终止、JWT 鉴权、按城市（SH/HZ/NJ）限流及 WebSocket 反向代理。
2. **针对三类差异化流量的精准架构权衡**：
   - **读写分离（CQRS）**：将 10,000 RPS 的乘客状态轮询与运营检索从 1,000 RPS 的订单写库剥离，由 `order-query-service` 通过 Kafka 事件投影维护 Redis 热缓存 + 宽表投影，并支持 `ETag` 条件请求；
   - **通道隔离（WSS 拆分）**：将 20,000 RPS 司机高频 GPS 上报独立至 `location-service`（Redis Geo + 乱序丢弃 + 3s 节流），与 `notification-service` 业务推送通道隔离，避免轨迹洪峰阻塞派单邀约。
3. **高并发关键异常的确定性治理**：
   - **取消与接单并发冲突**：以 `order-service` 数据库乐观锁（`version` CAS）作为唯一权威仲裁点，彻底杜绝“幽灵接单”或静默覆盖；
   - **无人接单与一键重叫**：3 轮扩圈（2km → 4km → 6km，总超时 90s）失败置为 `NO_DRIVER`，重新叫车生成全新 `order_id` 并通过 `parent_order_id` 追溯；
   - **支付失败与挂账解耦**：完单即通过 `TripCompleted` 释放司机回 `IDLE`，支付失败允许 3 次幂等重试，超限后转 `DEBT_PENDING` 限制乘客下次叫车但不阻塞司机接下一单。
4. **全链路契约与模型 100% 一致**：
   - 设计报告、5 张架构与时序图、OpenAPI 3.0.3、Protobuf v3、WebSocket 规范及 12 个 Kafka JSON 事件示例中的所有服务名、路径、方法名、事件名与状态枚举均经交叉校验严格一致。

---

## 五、系统整体架构预览

![沪程出行系统整体架构图](./architecture.png)

详细架构论证、限界上下文与同名异义术语表、数据模型、通信选型矩阵以及三大核心业务流程设计，请阅读完整报告：[**docs/design.md**](./docs/design.md)。
