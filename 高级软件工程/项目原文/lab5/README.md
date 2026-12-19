# 沪程出行 · Lab 5 微服务可观测性

[实验报告](report-lab5.md) · [实测数据](docs/lab5-evidence.json)

Lab5 观测订单详情 `GET /api/orders/{id}`。Web 网关将请求转给 Query 的 `GET /orders/{id}`。有司机的订单会由 Query 请求 Dispatch 的 `GET /profiles/{driver}`。运行一次故障实验可同时看到响应、黄金指标、日志、跨服务 Trace 及 Grafana 告警状态。

## 小组信息与 Lab5 分工

2026 高级软件工程第 10 小组。Lab5 实现提交为 `4c318ab`，实验记录提交为 `7567ee6`。[CodeArts 仓库](https://devcloud.cn-north-4.huaweicloud.com/codehub/project/9fd49fe19b634a9181682fee76efccd4/codehub/3133062/home?ref=master)

| 成员 | 负责模块 | 交付与验收 |
| --- | --- | --- |
| 贺康 | 日志采集与检索 | 配置 Pino 结构化日志和 Alloy → Loki 采集，补充订单详情、重试和降级事件，用 LogQL 按 Trace ID 检索同一次请求。 |
| 张荧滢 | 指标采集与可视化 | 接入 Prometheus 抓取并维护 Grafana 仪表盘，核对延迟、流量、错误、饱和度和业务结果指标，整理主要 PromQL 及三阶段指标对照。 |
| 徐薏茜 | 分布式调用链追踪 | 配置 OpenTelemetry HTTP 与 Undici 插桩和 Tempo 导出，核验 Web → Query → Dispatch 的 Span 父子关系、业务属性、错误和日志互查。 |
| 张骜天 | SLO、告警及部署验收 | 定义完整率 SLI 和 SLO，配置并验证 Grafana 告警触发与恢复，维护 Compose 部署和 Grafana 自动加载配置，验证从新环境启动。 |
| 章宗宇 | 故障演练与证据汇总 | 维护 Dispatch 延迟开关和压测脚本，执行正常、变慢、恢复三阶段实验，汇总响应、指标、Trace 和日志，完成故障分析并汇总实验报告。 |

## Lab5 环境与启动

需要 Docker Engine 或 Docker Desktop、Docker Compose v2.24.4+ 和 Node.js 24.2+。从仓库根目录启动。Lab5 使用独立的 Compose 项目名与数据卷。本机如已使用 8300 或 3000，可先通过环境变量 `WEB_PORT`、`LAB5_GRAFANA_PORT` 设置其他端口。

```sh
docker compose -p hucheng-lab5 -f compose.yaml -f compose.lab5.yaml config -q
docker compose -p hucheng-lab5 -f compose.yaml -f compose.lab5.yaml up -d --build --wait
```

| 入口 | 用途 |
| --- | --- |
| [网约车平台](http://127.0.0.1:8300/) | 创建订单、司机接单和查询详情 |
| [Lab5 仪表盘](http://127.0.0.1:3000/d/lab5-order-detail) | 延迟、流量、错误、饱和度、业务结果与完整率 |
| [Grafana Explore](http://127.0.0.1:3000/explore) | 用 Prometheus 查指标、用 Loki 查日志、用 Tempo 查 Trace |
| [Grafana 告警规则](http://127.0.0.1:3000/alerting/list) | 查看 Lab5 下订单详情完整率规则 |

Grafana 本地演示账号为 `admin`，默认口令 `[本地演示口令，公开材料不抄]`。首次启动前可用 `LAB5_GRAFANA_PASSWORD` 设置口令。采集配置、Grafana 数据源、仪表盘及告警随 Compose 自动加载。

## 源代码与配置

| 项目相对路径 | 用途 |
| --- | --- |
| [`package.json`](package.json)、[`package-lock.json`](package-lock.json) | 声明并锁定 OpenTelemetry、Pino 等依赖。 |
| [`Dockerfile`](Dockerfile)、[`compose.yaml`](compose.yaml) | 构建应用镜像并启动业务服务。 |
| [`compose.lab5.yaml`](compose.lab5.yaml) | 预加载自动插桩，启动观测组件，配置端口、日志卷和故障开关路径。 |
| [`observability/instrumentation.js`](observability/instrumentation.js) | 初始化 OpenTelemetry，配置 HTTP、Undici、Pino 和 Node.js 运行时插桩，导出追踪与指标。 |
| [`observability/log.js`](observability/log.js)、[`common.js`](common.js) | 输出结构化日志，记录 RPC 状态和超时原因。 |
| [`query/server.js`](query/server.js)、[`query/detail-route.js`](query/detail-route.js)、[`query/observation.js`](query/observation.js) | 识别订单详情路由，记录请求结果、并发占用和 Span 业务属性。 |
| [`query/read.js`](query/read.js)、[`query/profile.js`](query/profile.js) | 组装详情，记录司机资料调用的重试、熔断和降级原因。 |
| [`dispatch/server.js`](dispatch/server.js) | 根据开关文件为司机资料接口注入 450 ms 延迟。 |
| [`scripts/lab5-experiment.js`](scripts/lab5-experiment.js) | 执行正常、变慢、恢复三阶段实验并导出证据。 |

## 观测配置

| 项目相对路径 | 用途 |
| --- | --- |
| [`observability/config.alloy`](observability/config.alloy) | 读取应用 JSON 日志并发送至 Loki。 |
| [`observability/loki.yaml`](observability/loki.yaml) | 配置 Loki 的日志接收和存储。 |
| [`observability/prometheus.yaml`](observability/prometheus.yaml) | 发现 Query 实例并每 5 秒抓取指标。 |
| [`observability/tempo.yaml`](observability/tempo.yaml) | 配置 Tempo 的 OTLP 接收和追踪存储。 |
| [`observability/grafana/provisioning/datasources/lab5.yaml`](observability/grafana/provisioning/datasources/lab5.yaml) | 自动加载 Loki、Prometheus、Tempo 数据源并关联日志和追踪。 |
| [`observability/grafana/provisioning/dashboards/lab5.yaml`](observability/grafana/provisioning/dashboards/lab5.yaml) | 配置 Grafana 仪表盘的自动加载。 |
| [`observability/grafana/dashboards/order-detail.json`](observability/grafana/dashboards/order-detail.json) | 可导入的订单详情仪表盘，包含黄金指标、业务结果和完整率的 PromQL。 |
| [`observability/grafana/provisioning/alerting/lab5.yaml`](observability/grafana/provisioning/alerting/lab5.yaml) | 定义完整率告警的查询、阈值和持续时间。 |
| [`report-lab5.md`](report-lab5.md) | 提供实验使用的 LogQL、PromQL 和实际查询结果。 |

## Lab5 故障演练与恢复

在独立的演示库中运行下列命令。脚本用乘客 `p1` 和司机 `d1` 完成一单，随后以约每秒 1 次请求走 Web 网关查询该订单。默认正常运行 300 秒、注入故障 105 秒、恢复观察 330 秒。脚本记录客户端响应、Prometheus 查询结果、Grafana 规则状态以及选中的 Tempo Trace 和 Loki 日志。默认写入 `docs/lab5-evidence.json`，可在命令末尾指定其他输出路径。若已有 `p1` 的历史订单且带完整司机资料，可通过环境变量 `LAB5_ORDER_ID` 复用该订单。

```sh
node --env-file-if-exists=.env scripts/lab5-experiment.js
```

在 Loki 和 Tempo 仍保留实验数据时，可运行 `node scripts/lab5-experiment.js --verify docs/lab5-evidence.json`，用原 Trace ID 补齐证据并复验。

手动开启与解除故障。开关文件位于 Dispatch 的数据卷，每次查询司机资料时读取开关，开启后该接口延迟 450 ms。若实验中途退出，可执行恢复命令确认开关已清除。

```sh
docker compose -p hucheng-lab5 -f compose.yaml -f compose.lab5.yaml exec -T dispatch touch /data/lab5-profile-slow
docker compose -p hucheng-lab5 -f compose.yaml -f compose.lab5.yaml exec -T dispatch rm -f /data/lab5-profile-slow
```

请求返回 HTTP 200 且带 `warning` 时，订单仍可用，司机资料已降级。观察告警恢复时保持请求流量，给 1 分钟告警窗口和 5 分钟 SLO 窗口留出时间。停止整套实验可运行下列命令，实验数据卷保留。

```sh
docker compose -p hucheng-lab5 -f compose.yaml -f compose.lab5.yaml down
```

### 实测结果

实测共发送 735 次计入阶段统计的请求。慢依赖期间有 105 次详情降级。Grafana 于 12:30:06 进入告警状态，12:32:22 恢复正常。恢复阶段结束时 5 分钟完整率为 100.00%。时间均为北京时间，详见 [Lab5 实验报告](report-lab5.md)。
