# Lab 5 · 网约车平台的微服务可观测性

| 项目 | 内容 |
| --- | --- |
| CodeArts 项目 | 2026高级软件工程_第10小组 |
| 仓库 | [沪程出行 Lab4 / Lab5](https://devcloud.cn-north-4.huaweicloud.com/codehub/project/9fd49fe19b634a9181682fee76efccd4/codehub/3133062/home?ref=master) |
| 代码版本 | Lab4 基线 `18cf7a0`，Lab5 实现 `4c318ab` |
| 所选服务与 API | Query 的 GET /orders/{id}，用户从 Web 的 GET /api/orders/{id} 访问 |
| 实际依赖 | Dispatch 的 GET /profiles/{driver} |
| 实验条件 | 2026-12-15，北京时间（UTC+8），单个 Query 实例，Node.js 24.24.0，Docker Engine 28.5.2、Compose v2.40.3 |
| 实测证据 | [Grafana 数据源和告警 API 导出的原始记录](docs/lab5-evidence.json)，包括阶段统计、PromQL、Span、Loki 日志及告警状态 |

Query 读本地 SQLite 订单快照。有司机 ID 时，它向 Dispatch 补齐司机和车辆资料。实验选用了已完成行程且分配了司机的订单 `204d916e-825a-496e-aae1-0d2708da2722`。OpenTelemetry 与 Pino 自动采集 HTTP 请求、运行时指标、服务调用和日志追踪字段，应用代码补充完整、降级和失败等业务结果。实验部署和复现方法见 [README](README.md)。

## 一、日志采集与检索

[Pino 包装](observability/log.js)输出 JSON 行，包括 ISO 8601 时间、级别、服务、实例、事件及消息。实例由主机名和进程 PID 组成，RPC 的目标实例在字段 *peer_instance* 中。Pino 插件自动从当前 Span 注入 *trace_id* 和 *span_id*。应用日志同时写到 stdout 和服务数据卷，由 [Grafana Alloy](observability/config.alloy)读取文件并转发给 Loki，按日志时间写入。Loki 使用 *service*、*level* 标签，Trace ID 从 JSON 解析。

[Query 详情观测](query/observation.js)记录每次请求的最终业务结果。[详情组装](query/read.js)记录降级原因，[依赖保护](query/profile.js)记录重试和熔断变更，[Dispatch](dispatch/server.js)记录延迟注入。[RPC 包装](common.js)保留超时等故障原因，便于定位 503 的来处。

在 Grafana Explore 选 Loki，把时间范围设到 12:29:26 前后 5 秒（北京时间）。查询故障 Trace。

~~~logql
{service=~"web|query|dispatch"} | json | trace_id="5f66b2b8ca48dcabc0b216ab5ab4eaa0"
~~~

查警告时在流选择器中增加 level="warn"。下面列出同一次请求中 Loki 返回的关键记录，完整字段见原始证据。

| 时间 | 服务 | 级别 | 事件 | Span ID 前八位 | 结果 |
| --- | --- | --- | --- | --- | --- |
| 12:29:26.620 | dispatch | warn | `profile.delay_injected` | `e301c708` | delay_ms=450 |
| 12:29:26.923 | query | warn | `retry` | `7c430966` | status=503，timeout |
| 12:29:26.923 | query | warn | `rpc.failed` | `7c430966` | status=503，timeout |
| 12:29:26.978 | dispatch | warn | `profile.delay_injected` | `61a5cff0` | delay_ms=450 |
| 12:29:27.277 | query | warn | `order_detail.degraded` | `7c430966` | timeout |
| 12:29:27.277 | query | warn | `rpc.failed` | `7c430966` | status=503，timeout |
| 12:29:27.278 | query | warn | `order_detail.result` | `7c430966` | status=200，degraded |
| 12:29:27.279 | web | info | `response` | `c3ed16f3` | status=200 |

## 二、指标采集与可视化

[自动插桩](observability/instrumentation.js)用 Node.js HTTP 插桩生成请求时长直方图，Query 入站按详情路由过滤。Node.js 运行时插桩采集事件循环利用率。Prometheus 每 5 秒通过 DNS 发现 Query 实例并抓取 9464 端口。时长以秒为单位，直方图区间覆盖 300 ms 单次超时和约 650 ms 的双次尝试。[Grafana 仪表盘](observability/grafana/dashboards/order-detail.json)提供六个面板，使用 [Lab5 仪表盘入口](http://127.0.0.1:3000/d/lab5-order-detail)查看。

业务补充在 Query。详情请求完成时，由 [observation.js](query/observation.js)按最终结果增加 *lab5_query_order_detail_results_total*。连接提前关闭也计为失败，每次请求只计一次。饱和度使用 [query/server.js](query/server.js) 的并发槽位计数，导出每个实例的当前占用比例 *active / 8*。

~~~promql
# 流量
sum(rate(http_server_request_duration_count{job="query"}[1m]))
# 平均延迟，秒
sum(rate(http_server_request_duration_sum{job="query"}[1m]))
/ sum(rate(http_server_request_duration_count{job="query"}[1m]))
# P95，秒
histogram_quantile(0.95, sum by (le) (rate(http_server_request_duration_bucket{job="query"}[1m])))
# HTTP 429/5xx 比例
(sum(rate(http_server_request_duration_count{job="query",http_response_status_code=~"429|5.."}[1m])) or vector(0))
/ sum(rate(http_server_request_duration_count{job="query"}[1m]))
# 业务失败比例
sum(rate(lab5_query_order_detail_results_total{job="query",outcome=~"degraded|failed"}[1m]))
/ sum(rate(lab5_query_order_detail_results_total{job="query"}[1m]))
# 饱和度与业务结果
max(lab5_query_order_detail_utilization{job="query"})
sum by (outcome) (increase(lab5_query_order_detail_results_total{job="query"}[1m]))
~~~

各阶段结尾通过 Grafana 的 Prometheus 数据源查询实际指标。并发列取最近一分钟各次抓取中的最大值。

| 阶段 | 请求/秒 | 平均延迟 | P95 | HTTP 429/5xx | 业务失败 | 详情并发槽位占用 | 事件循环利用率 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 正常 | 1.01 | 5.18 ms | 9.51 ms | 0.00% | 0.00% | 0.00% | 0.70% |
| Dispatch 变慢 | 0.96 | 98.48 ms | 426.62 ms | 0.00% | 100.00% | 0.00% | 0.72% |
| 恢复 | 1.00 | 4.61 ms | 8.47 ms | 0.00% | 0.00% | 0.00% | 0.72% |

慢依赖阶段仍有 0.96 请求/秒，HTTP 429/5xx 比例为 0.00%，业务失败比例升至 100.00%。限流槽位和事件循环利用率是定期抓取值，单请求压测对资源压力有限。恢复阶段业务失败比例回到 0.00%。

## 三、分布式调用链追踪

Compose 对 Web、Query、Dispatch 预加载 [OpenTelemetry NodeSDK](observability/instrumentation.js)。HTTP 插桩创建入站 Span，Undici 插桩为原生 fetch 创建 HTTP 客户端 Span。请求通过 W3C *traceparent* 传播上下文。SDK 以 100% 采样，通过 OTLP/HTTP 发给 Tempo，Grafana 通过 Tempo 数据源读取。Query 自动生成的服务端 Span 上补充 *order.id*、*query.outcome* 和降级时的 *query.degradation_reason*。

正常样本 Trace ID 为 `f690ded92b96c9ea7279a55eedd39f68`。Tempo 返回下列父子链。Span ID 的前八位用于核对父子关系，完整 ID 在原始证据中。

| 服务与 Span 类型 | 路由或调用 | 耗时 | Span ID | 父 Span ID | 状态或结果 |
| --- | --- | --- | --- | --- | --- |
| web 服务端 | `/api/orders/{id}` | 8.29 ms | `b25e00f1` | `—` | HTTP 200 |
| web 客户端 | `下游 HTTP` | 5.52 ms | `759a73d4` | `b25e00f1` | HTTP 200 |
| query 服务端 | `/orders/{id}` | 4.83 ms | `f81b1b55` | `759a73d4` | HTTP 200 · complete |
| query 客户端 | `下游 HTTP` | 1.86 ms | `716f440b` | `f81b1b55` | HTTP 200 |
| dispatch 服务端 | `/profiles/{driver}` | 1.00 ms | `5cd45bc0` | `716f440b` | HTTP 200 |

Query 结果为 *complete*，Web 返回 200，响应包含司机资料。用该 Trace ID 查询 Loki，可找到三个服务的同一请求日志。Loki 的 TraceID 派生字段可跳转到 Tempo，Tempo 也配置了按 Trace ID 回查 Loki。

## 四、SLO 与告警

**SLI = 完整详情请求数 / 到达 Query 的订单详情请求总数。SLO = 滚动 5 分钟内完整率至少 99%。** 资料已补齐或订单尚未分配司机时记为 *complete*。司机资料超时后重试成功也记为 *complete*。带 *warning* 的 HTTP 200 记为 *degraded*，Query 非 2xx 或响应中断记为 *failed*。网关独有的错误由压测脚本单独记录。选择完整率是因为客户端可以在 HTTP 200 的响应中缺少司机资料。

~~~promql
sum(increase(lab5_query_order_detail_results_total{job="query",outcome="complete"}[5m]))
/ (sum(increase(lab5_query_order_detail_results_total{job="query"}[5m])) > 0)
~~~

[Grafana 规则](observability/grafana/provisioning/alerting/lab5.yaml)用同一分子分母计算滚动 1 分钟完整率，加上 20 次请求的最低样本量。每 10 秒评估，完整率低于 99% 持续 30 秒触发。规则的标签为 *service=query*、*route=GET /orders/{id}*。流量不足时保留上次状态，避免将停流误判为恢复。下表时间为实验脚本轮询 Grafana API 首次读到状态的时刻。

| 北京时间 | 阶段 | Grafana 状态 | 规则健康 |
| --- | --- | --- | --- |
| 12:24:53 | 正常 | Normal（API 状态 inactive） | ok |
| 12:29:36 | Dispatch 变慢 | Pending（待触发） | ok |
| 12:30:06 | Dispatch 变慢 | Firing（告警中） | ok |
| 12:32:22 | 恢复 | Normal（API 状态 inactive） | ok |

原始记录保留了短测遗留的初始 Firing 状态。正式正常阶段流量开始后，该状态先恢复为 Normal，再进入表中的故障验证。

## 五、基于观测数据的故障分析

**现象。** 脚本用真实 Web 业务流程完成订单，随后以约 1 次/秒查询同一订单详情。正常、慢依赖和恢复三阶段的实际请求计数如下。状态 200 的降级响应保留行程状态 *COMPLETED*，带提示“司机和车辆资料暂不可用，正在重试”，司机资料字段缺失。

| 阶段 | 北京时间 | 完整 | 降级 | 失败 |
| --- | --- | --- | --- | --- |
| 正常 | 12:24:23–12:29:25 | 300 | 0 | 0 |
| Dispatch 变慢 | 12:29:26–12:31:11 | 0 | 105 | 0 |
| 恢复 | 12:31:12–12:36:41 | 329 | 1 | 0 |

**证据。** 在慢依赖阶段，Dispatch 的司机资料接口开启固定 450 ms 延迟。超时样本 `5f66b2b8ca48dcabc0b216ab5ab4eaa0` 的网关实测耗时 667 ms。Tempo 保存了以下 Query 和 Dispatch Span，Loki 对同一 Trace 保存两次延迟注入，以及 Query 的超时、重试和降级日志。Dispatch 的服务端 Span 在调用方关闭连接时结束。表中的 HTTP 200 是服务端插桩记录的状态属性，Query 客户端实际收到超时错误。注入延迟以日志中记录的 450 ms 为准。

| 服务与 Span 类型 | 路由或调用 | 耗时 | Span ID | 父 Span ID | 状态或结果 |
| --- | --- | --- | --- | --- | --- |
| query 服务端 | `/orders/{id}` | 661.47 ms | `7c430966` | `8d237c2e` | HTTP 200 · degraded |
| query 客户端 | `下游 HTTP` | 301.26 ms | `dbfc7cbf` | `7c430966` | ERROR（TimeoutError） |
| dispatch 服务端 | `/profiles/{driver}` | 304.13 ms | `e301c708` | `dbfc7cbf` | HTTP 200 |
| query 客户端 | `下游 HTTP` | 300.75 ms | `b9967efd` | `7c430966` | ERROR（TimeoutError） |
| dispatch 服务端 | `/profiles/{driver}` | 299.34 ms | `61a5cff0` | `b9967efd` | HTTP 200 |

**判断。** 两次 Dispatch 调用都超过 Query 的 300 ms 等待上限。首次失败后 Query 按 Lab4 策略等 50 ms 重试，随后返回部分数据。熔断样本 `85fb73fd4b1961cbb0f9befce807bc27` 的网关响应耗时 7 ms，Query Span 记录 *circuit_open*，这条 Trace 止于 Query。它仍属于业务失败。HTTP 侧指标、完整率及其告警一起说明故障影响。

**恢复。** 在 12:31:12 解除 Dispatch 延迟并保持查询。首个重新带司机资料的响应记录在 12:31:13.811，Trace ID 为 `c6057e977e9c7023854c0c7bcbb1be60`。该 Trace 下的 Query 日志记录了半开探测成功后的 closed 事件。随后告警回到 Normal，恢复阶段结束的 5 分钟完整率为 100.00%。这一轮实验确认了司机资料、业务完整率和告警状态均恢复。

## 回归验证

Compose 配置校验通过。Node.js 24.24.0 容器中，npm test 通过 24 项，npm run test:contract 通过 2 项。取证脚本等待各进程的 Span 齐全后再核对。首次查询只取得恢复样本的部分 Span，使用原 Trace ID 复取后，验证了正常及恢复 Trace 的五段父子关系、两条异常 Trace 的日志、Grafana 告警触发与恢复，以及 5 分钟完整率回升。初次在 WSL 映射目录与镜像下载并行跑回归时，两项时序子用例超时，随后在正式容器镜像中复验通过。
