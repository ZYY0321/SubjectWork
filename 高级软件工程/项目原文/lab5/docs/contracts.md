# 接口与事件契约

本仓库使用同一版 JSON 契约。浏览器请求以 `/api` 开头。网关通过 Bearer 会话解析 `actor`，只转发白名单路径，将服务器确认的身份交给业务服务。实验的信任边界是 Web 网关。容器网络不公开其余业务端口，本机模式仅供可信的本机环境使用。

## 外部接口

成功返回 HTTP 200。参数错误返回 400，登录已失效返回 401，身份越权返回 403，未找到资源或读模型还未建立返回 404，状态冲突或派单过期返回 409，依赖超时或结果未确认返回 503。错误体形如 `{"error":"已有进行中的订单，请查看当前行程"}`。所有时间均为 Unix 毫秒，金额单位为分。所有写请求使用 JSON。

| 调用方 | 方法与路径 | 请求与成功结果 |
| --- | --- | --- |
| 访客 | GET /accounts | 返回 accounts，按 p1～p3、d1～d3 索引 |
| 访客 | POST /login | `{"id":"p1"}`，返回 actor、token，有效 24 小时 |
| 登录用户 | GET /places | 返回 places，对象含 id、name、address、lat、lng |
| 登录用户 | POST /estimate | `{"from":"temple","to":"tower"}`，返回完整起终点与 km、fen、minutes |
| 乘客 | POST /orders | `{"from":"temple","to":"tower","key":"ride_001"}`，返回订单。key 为 1 至 80 个字母、数字、下划线或短横线，同人同键必须同路线 |
| 本人 | GET /orders/history | 返回 orders，含当前与历史，按创建时间倒序，仅含本人记录 |
| 本人 | GET /orders/{id} | 返回订单，已接单时增加 profile 或 warning |
| 乘客 | POST /orders/{id}/cancel | 空对象，返回取消后的订单 |
| 司机 | PUT /drivers/me/status | `{"online":true}`，返回司机工作台状态 |
| 司机 | GET /drivers/me | online、busy、pending、current、offers。邀请含 id、expires、order |
| 司机 | POST /offers/{id}/accept | 空对象，成功返回所承接订单，待确认返回 503 并自动重试 |
| 司机 | POST /offers/{id}/reject | 空对象，返回 REJECTED 派单 |
| 司机 | POST /orders/{id}/arrive | 空对象，返回 ARRIVED 订单 |
| 司机 | POST /orders/{id}/start | 空对象，返回 RIDING 订单 |
| 司机 | POST /orders/{id}/finish | 空对象，返回 COMPLETED 订单，含 receipt |

例如用独立测试身份查询报价。替换第二条命令的 TOKEN 为第一条响应中的 token。

```sh
curl -H 'Content-Type: application/json' -d '{"id":"p2"}' http://127.0.0.1:8300/api/login
curl -H 'Authorization: Bearer TOKEN' -H 'Content-Type: application/json' -d '{"from":"people","to":"tower"}' http://127.0.0.1:8300/api/estimate
```

## 内部协作

| 调用方 → 提供方 | 契约 | 语义 |
| --- | --- | --- |
| Order → Pricing | POST /estimate | 创建订单前按地点 ID 重新获取报价，失败不落单 |
| Dispatch → Order | POST /confirm | `{"id":"订单ID","driver":"d1","offer":"派单ID","expires":1797000000000}`。仅对持久预占发起。成功重放返回原订单当前版本 |
| Order → Query、Dispatch | POST /events | 同一语义的完整 OrderChanged 快照，分别投递。返回 2xx 才记投递成功 |
| Query → Dispatch | GET /profiles/{driver} | `{"name":"司机1","car":"白色 · 比亚迪秦","plate":"沪A·31001"}`。查询不完整时保留订单并附 warning |

内部的 `/confirm`、`/events` 和 `/profiles` 无外部路由。同步调用用 HTTP，异步投递由 Outbox 在独立任务中发起 HTTP 请求，写命令不等待消费者。消费者以 `(id, version)` 判断顺序。事件可能乱序到达，消费者不依赖上一条事件。

## 订单快照

以下示例为刚受理的订单。真实 id 与 offer 由服务端生成。创建键留在写库。

```json
{
  "id": "o-001", "passenger": "p1", "driver": null, "offer": null,
  "version": 1, "status": "WAITING",
  "createdAt": 1797000000000, "deadline": 1797000075000,
  "quote": {
    "from": {"id":"people","name":"人民广场","address":"黄浦区 · 人民大道","lat":31.2304,"lng":121.4737},
    "to": {"id":"tower","name":"东方明珠","address":"浦东新区 · 世纪大道","lat":31.2397,"lng":121.4998},
    "km": 3.5, "fen": 1650, "minutes": 12
  }
}
```

每次有效变更递增 version。接单写入 driver、offer、acceptedAt。到达、上车、完成分别增加 arrivedAt、startedAt、finishedAt。完成时 receipt 保存 km 和 fen。取消和失败分别带 cancelledAt 或 failedAt。详情里的 profile 与 warning 仅用于组合响应。事件及历史查询均不包含外部资料。
