# 第 10 小组 · 沪程出行微服务治理与测试

依据[实验要求](https://openmsg.yuque.com/openmsg/gp3cfs/miysg6s0b54l6hrw)，在 Lab3 的五进程应用上验证。部署环境为单机 Docker Desktop、Compose 5.5.1。Docker Hub 拉取超时，容器实测用 [离线覆盖配置](compose.offline.yaml) 与本地 Node 22.23.3 镜像，测试套件运行于宿主 Node 24.19.0。标准 Node 24 镜像构建尚未验证。[运行与分工](README.md) · [完整测试输出](docs/lab4-tests.txt) · [实测日志](docs/scale.txt)

## 一、服务注册与发现

[Compose](compose.yaml) 在默认网络中为 order、query、dispatch、pricing 注册服务名。query 对应课程中的 order-query。容器加入或离开网络时，Docker DNS 更新同名地址集合。[公共 RPC](common.js) 从服务 URL 取名称，每次调用通过 lookup 获取全部 IPv4，排序后按进程内计数轮询，连接选中的 IP，记录 URL、实例名与状态。Web 转发、Order 报价和事件投递、Query 查司机资料都走该方法。原生 npm start 使用固定回环地址，仅供开发。

DNS 反映网络成员，不能保证业务已就绪。实验用 --wait 等待健康检查。缩容瞬间已发出的请求仍可能失败，写命令不在网关自动重放。

## 二、API 网关

[Web](web/server.js) 在 http://127.0.0.1:8300 提供静态页面和 API。登录 POST /api/login 提交 {"id":"p1"} 后客户端携带 Bearer 会话。网关从会话提取身份，去掉 /api 前缀，按方法与剩余路径匹配白名单。以下响应只列关键字段，完整订单见日志。

| 入口 | 内部目标 | HTTP 200 响应 |
|---|---|---|
| POST /api/orders | order:8301/orders | id 为 5c994975-bfd0-4e5b-abed-4efb28796e93，status 为 WAITING，quote.fen 为 2760 |
| GET /api/orders/5c994975-bfd0-4e5b-abed-4efb28796e93 | query:8302/orders/同一订单号 | 同一 id，version 为 1，driver 为 null |
| GET /api/orders/history | query:8302/orders/history | orders 数组，按当前身份过滤 |

无有效会话返回 401。内部 /events、/confirm 不对网页开放。详情在查询端再次校验订单归属。

## 三、一次叫车请求

[页面](web/app.js) 选择静安寺和东方明珠后，确认叫车会发送 POST /api/orders。本次用 [验证脚本](verify-scale.js) 重放同一接口，提交如下 JSON。

```json
{"from":"temple","to":"tower","key":"3bfd874b-42cd-4bc6-be2c-88fcf01c8432"}
```

1. Web 生成跟踪号 b7a3598f-41b5-4529-aa37-98be621b338a，匹配订单写路由，解析 order 并转到 http://172.19.0.2:8301/orders 。跟踪号随内部请求传播，通过响应头 X-Trace 返回。
2. [Order 应用层](order/application.js) 校验乘客、请求键和活动订单。首次请求调用 172.19.0.4:8304/estimate，得到 7.2 公里、21 分钟、27.60 元。报价在写事务外完成，进入事务后再次检查，避免并发重复下单。
3. [持久层](order/infrastructure.js) 在同一 SQLite 事务保存版本 1 的订单和 Outbox。后台向 Query 和 Dispatch 投递快照。Query 按版本更新 journeys，Dispatch 匹配在线司机。写响应无需等待投影完成。
4. 日志中 UTC 10:24:37.802 报价返回，.804 Order 返回，.808 Web 返回 200。页面可立即显示等待接单及报价，后续轮询合并新版本。实测无司机在线，扩缩容核验后脚本取消订单。

## 四、订单详情容错

调用链为 Web → Query GET /orders/{id} → Dispatch GET /profiles/{driver}。主订单来自本地读模型，司机资料可暂缺。[并发控制](query/server.js)、[依赖保护](query/profile.js) 与 [响应组合](query/read.js) 分别处理以下情况。

| 策略 | 参数与理由 | 实测 |
|---|---|---|
| 超时 | 司机资料每次 300 ms，避免长期占用查询槽位 | 模拟每次延迟 450 ms，两次尝试共约 660 ms 后返回部分数据 |
| 重试 | 仅资料 GET 遇 5xx 或网络错误、超时映射的 503，间隔 50 ms 再试一次，4xx 不重试 | 首次 503，第二次成功，返回完整资料 |
| 限流 | 每个 Query 实例最多并发 8 个详情请求，历史列表不占槽位 | 16 个并发慢查询中 8 个返回 200，另 8 个返回 429，提示查询繁忙 |
| 熔断 | 连续三次依赖调用最终失败后打开 2 秒，仅允许一个半开探测，失败再次打开 | 一次超时及两次持续失败后，下一次请求未访问依赖，等待 2.1 秒后第十次依赖访问成功 |
| 降级 | 资料非关键，保持订单状态可见，避免用户重复叫车 | 200，保留 ACCEPTED 与版本 2，省略 profile，warning 为“司机和车辆资料暂不可用，正在重试” |

运行 npm run test:contract。测试使用独立临时库，向 Query 投递已接订单，以本地 HTTP 替身按序注入一次失败、延迟、持续故障、恢复与突发流量。检查调用次数、响应体、状态码和 open、closed 日志。熔断和并发计数均按副本独立维护，扩容后总上限随之增加。

## 五、查询服务水平扩缩容

按 [README](README.md) 执行 node verify-scale.js。脚本依次执行 docker compose up -d --no-build --wait --scale query=N query，并通过 docker compose ps -q query 核对实例数。Query 无固定容器名或宿主端口，健康检查显式指定 query。两个副本挂载相同本地命名卷，SQLite WAL 支持同机共享，写入按版本幂等。此方案受单机文件锁与写吞吐限制，不适合跨主机共享数据库文件。

| 阶段 | 容器 ID 前缀 | 同一订单详情 |
|---|---|---|
| 初始 1 | 480ba4469efe | 4 次一致 |
| 扩容 2 | 480ba4469efe、5eb920e3a13a | 4 次一致，网关日志出现 .6 和 .7 两个地址 |
| 缩回 1 | 480ba4469efe | 4 次一致，回到 .6 |

[原始记录](docs/scale.txt) 中 replicas 为实际容器列表，rpc 的 instance 标明处理请求的副本。每次断言比较完整 JSON。

## 六、双端契约测试

[共享契约](tests/profile.json) 约定 GET /profiles/d1 无请求体，HTTP 200 返回 name、car、plate 三个字符串，分别为司机1、白色 · 比亚迪秦、沪A·31001。

[系统测试](tests/system.test.js) 使用 Node 内置测试框架。提供者测试启动真实 Dispatch，用预置司机 d1 验证状态码及完整响应。消费者测试运行真实 Query，通过替身记录路径和方法，按同一契约返回司机资料，再经网关断言完整订单及 profile。故障测试继续验证资料恢复。执行 npm test，Lab3 回归与新增用例合计 24 项通过，0 项失败。
