# 沪程出行（HuCheng Ride）微服务架构设计报告

> **项目名称**：沪程出行网约车平台（覆盖上海 SH、杭州 HZ、南京 NJ 三城运营）  
> **课程任务**：2026 秋季高级软件工程 · Lab2《网约车平台的微服务架构设计》  
> **CodeArts 项目 / 仓库**：`2026高级软件工程_第10小组` / `lab2`  
> **小组成员**：张荧滢（26213050489，组长）、张骜天（26213050470）、章宗宇（26213050499）、贺康（26213050187）、徐薏茜（26113050330）  
> **联系助教**：刘嘉诚  

---

## 目录

- [一、领域分析](#一领域分析)
  - [1.1 业务需求梳理](#11-业务需求梳理)
  - [1.2 关键概念与业务服务能力识别](#12-关键概念与业务服务能力识别)
  - [1.3 子领域划分与职责边界](#13-子领域划分与职责边界)
  - [1.4 核心域、支撑域与通用域分类及依据](#14-核心域支撑域与通用域分类及依据)
- [二、微服务划分与数据归属](#二微服务划分与数据归属)
  - [2.1 限界上下文与统一语言术语表](#21-限界上下文与统一语言术语表)
  - [2.2 微服务划分、职责与演进依据](#22-微服务划分职责与演进依据)
  - [2.3 核心逻辑数据模型与数据归属](#23-核心逻辑数据模型与数据归属)
- [三、服务通信设计](#三服务通信设计)
  - [3.1 请求调用与消息通信、同步与异步决策原则](#31-请求调用与消息通信同步与异步决策原则)
  - [3.2 通信协议与机制选型理由](#32-通信协议与机制选型理由)
  - [3.3 WebSocket 长连接与断线重连状态恢复机制](#33-websocket-长连接与断线重连状态恢复机制)
  - [3.4 核心服务协作通信矩阵](#34-核心服务协作通信矩阵)
- [四、业务流程、接口与事件设计](#四业务流程接口与事件设计)
  - [4.1 关键业务流程、时序图与异常处理规则](#41-关键业务流程时序图与异常处理规则)
  - [4.2 核心接口与业务事件汇总](#42-核心接口与业务事件汇总)
- [五、系统整体架构图](#五系统整体架构图)

---

## 一、领域分析

### 1.1 业务需求梳理

**沪程出行** 面向 **乘客、司机和运营人员** 三类用户，在上海（SH）、杭州（HZ）、南京（NJ）三座城市提供实时网约车服务。除功能需求外，平台还面临鲜明的非功能与运营约束：
- **流量形态高度不对称**：峰值叫车提交 **1,000 RPS**（强一致写密集）、司机位置上报 **20,000 RPS**（极高频写入、低延迟内存地理检索）、乘客状态查询 **10,000 RPS**（读远大于写，读写比达 10:1）；
- **分城高峰差异显著**：上海陆家嘴/虹桥枢纽通勤及机场峰、杭州未来科技城与西湖旅游晚高峰、南京新街口/河西早晚高峰时段与供需弹性各不相同，要求报价策略、地理索引与算力扩缩容支持按 `city_code`（`SH` / `HZ` / `NJ`）隔离治理。

从三类用户视角归纳系统需解决的核心业务问题如下：

| 用户角色 | 核心用户操作 | 系统需要解决的关键业务问题 |
| --- | --- | --- |
| **乘客** | 管理个人资料；选择起终点查看报价；发起叫车并查看等待进度；查看接单结果、车辆实时位置与行程进度；申请取消或重新叫车；行程结束后支付并查看账单 | 1. 准确预估价格并在下单前短期锁价防篡改；<br>2. 高并发下单防重幂等、欠款风控拦截；<br>3. 秒级展示派单/接驾/车辆位置与 ETA（承载 10,000 RPS）；<br>4. 清晰透明的取消费规则与支付失败重试/补缴机制 |
| **司机** | 管理资料与车辆信息；切换在线/离线听单状态；高频上报实时位置；接收派单邀约并接受或拒绝；上报到达上车点、确认乘客上车、结束行程 | 1. 承接 20,000 RPS GPS 上报且避免乱序回跳；<br>2. 防止向同一司机并发推送冲突邀约；<br>3. 消除“乘客刚取消而司机同时接单”的幽灵订单；<br>4. 完单后立即释放运力继续接单，不受乘客延迟支付阻塞 |
| **运营人员** | 查看订单、行程、账单与轨迹业务记录；审核司机资质与封禁违规账号；配置三城计价/调价参数；处理挂账欠款与客诉仲裁 | 1. 跨多服务聚合查询订单全链路记录而不拖慢在线交易库；<br>2. 完整留存轨迹、报价版本与状态流转审计记录；<br>3. 按城市动态调整运价与风控策略 |

### 1.2 关键概念与业务服务能力识别

围绕上述业务问题，提炼出平台的核心领域概念及需要提供的业务服务能力（此处指业务职责能力，具体微服务边界在第二章确定）：

| 核心业务概念 | 对应的核心业务服务能力 |
| --- | --- |
| 乘客账户、司机档案、车辆信息、在线状态 | 身份认证与鉴权、个人/车辆资料管理、司机出车/收车状态维护、乘客挂账/封禁资格校验 |
| 报价快照、城市计费规则、动态调价系数、取消费、费用明细 | 结合路网算路生成时效报价、动态供需溢价计算、下单锁价校验、取消违约费核算、完单最终算费 |
| 叫车订单、订单生命周期状态、幂等键、重叫父子单关系 | 订单创建与防重、订单主状态机权威维护、取消与接单并发仲裁、取消/无人接单后重新叫车 |
| 派单任务、候选司机池、派单邀约、扩圈策略 | 附近候选司机召回与排序、分轮扩圈派单、限时邀约下发与超时回收、接单/拒单处理、无人接单兜底 |
| 实时坐标、地理空间索引、电子围栏、行驶轨迹 | 极高频位置接收与乱序过滤、实时附近司机空间检索、到达电子围栏校验、轨迹批量归档 |
| 行程履约记录、到达打卡、上车确认、支付账单、支付流水 | 接驾到达与免等计时、上车确认、完单里程采集、账单生成、外部支付渠道编排、异步回调幂等处理与失败挂账 |
| 实时推送通道、订单进度读视图、运营业务记录 | 面向乘客/司机的低延迟状态与邀约推送、断线状态恢复、面向高并发乘客轮询和运营检索的只读视图聚合 |

### 1.3 子领域划分与职责边界

依据业务概念的内聚性、变化原因一致性及规则紧密度，将沪程出行划分为 **7 个高内聚、低耦合的子领域**：

1. **叫车订单子领域（Order Management）**
   - **职责范围**：统筹乘客从发起叫车到行程完结/取消/无人接单的交易全生命周期状态机管理、幂等防重、取消与接单并发仲裁、一键重新叫车，以及面向乘客和运营的订单进度聚合读视图。
   - **关键概念**：叫车订单（`RideOrder`）、订单状态、乐观锁版本、重新叫车关联（`parent_order_id`）、订单进度视图（`OrderTripView`）。
   - **划分依据**：订单生命周期状态与交易契约一致性规则高度内聚，是连接报价、派单、履约与查询的交易主干。

2. **报价计费子领域（Pricing & Fare）**
   - **职责范围**：管理上海/杭州/南京分城计价规则（起步价、里程费、时长费、远途/等待费、取消费规则）、结合实时供需系数与地图预估里程生成短期有效报价快照（TTL 5 分钟）、下单锁价及完单最终费用明细计算。
   - **关键概念**：报价快照（`PriceQuote`）、城市计费规则（`PricingRule`）、动态调价系数（`surge_multiplier`）、费用明细（`FareCalculation`）。
   - **划分依据**：计价公式与分城动态调价策略迭代极频繁（直接服务于商业运营与毛利调控），与订单状态机和支付渠道相互独立，必须独立演化。

3. **派单匹配子领域（Dispatch & Matching）**
   - **职责范围**：承接待派订单、结合空间距离/ETA/车型与排除列表召回附近活跃司机、执行三轮扩圈派单（2km → 4km → 6km）、管理 15 秒限时邀约与司机排他锁定、处理司机接/拒单及 90 秒无人接单终止策略。
   - **关键概念**：派单任务（`DispatchTask`）、派单邀约（`DispatchOffer`）、司机调度可用态（`DriverSlot`）、扩圈轮次。
   - **划分依据**：调度匹配属于算法与实时并发资源竞争密集型领域，扩圈、加权评分和防并发派单逻辑内聚，需独立优化和压测。

4. **实时位置子领域（Location & Geo）**
   - **职责范围**：承载三城峰值 20,000 RPS 的司机 GPS 坐标上报、乱序时间戳过滤、基于内存地理索引（Redis Geo）提供毫秒级附近司机检索、按 3 秒节流推送履约中车辆轨迹、异步批量归档历史轨迹以供安全审计与里程核验。
   - **关键概念**：实时坐标点（`DriverLiveLocation`）、地理活跃度（`GeoActiveStatus`）、时序轨迹（`TrajectoryPoint`）。
   - **划分依据**：吞吐量较订单写高出 20 倍，数据结构以空间索引与时序流为主，允许短时最终一致，与关系型交易域有本质存储与扩展差异。

5. **行程履约与账单支付子领域（Trip Execution & Payment）**
   - **职责范围**：覆盖接单后的物理出行履约（司机驶往接驾点、200m 电子围栏到达打卡、3 分钟免等计时、确认乘客上车、结束行程采集实际里程耗时）与出账支付编排（调用算费生成账单、对接第三方支付网关扣款、验签幂等处理异步回调、失败 3 次重试及超限转挂账 `DEBT_PENDING`）。
   - **关键概念**：物理行程（`Trip`）、支付账单（`PaymentBill`）、支付尝试流水（`PaymentAttempt`）、挂账状态（`DEBT_PENDING`）。
   - **划分依据**：在逻辑上可分为偏业务专有的“行程履约”与偏通用的“账单支付编排”，二者围绕“完单即出账扣款、履约与资金解耦司机运力”形成紧密协作；结合当前 5 人研发团队规模，将其归为同一交付域以便端到端演进，同时在服务内部严守上下文模块边界。

6. **身份与运力资料子领域（Identity & Supply Profile）**
   - **职责范围**：乘客与司机账号注册认证、JWT 签发与角色权限管理（乘客/司机/运营）、个人与车辆资料维护、司机出车/收车营运资格校验，以及维护乘客是否存在未结清挂账的准入状态。
   - **关键概念**：乘客资料（`PassengerProfile`）、司机资料（`DriverProfile`）、营运在线状态（`OnlineStatus`）。
   - **划分依据**：主体身份、合规资质与权限校验属于基础主数据，变更频率低、被全平台广泛依赖。

7. **实时通知与推送子领域（Notification & Messaging）**
   - **职责范围**：统一维护乘客端与司机端业务 WebSocket 长连接会话、订阅各业务事件实时推送派单邀约/订单进度/车辆位置/支付结果、维护短时有序事件缓冲以支撑断线重连增量补推，并兜底 App Push 与短信通知。
   - **关键概念**：长连接会话（`WsSession`）、增量消息缓冲（`EventBuffer`）、推送模板与送达记录。
   - **划分依据**：消息触达通道管理与重连恢复属于横切基础设施能力，与具体业务规则无关，剥离后可统一治理长连接内存与推送限流。

### 1.4 核心域、支撑域与通用域分类及依据

结合网约车行业“双边实时供需撮合、动态定价与高可靠履约交易”的商业特征，7 个子领域的战略分类如下：

| 子领域 | 类型 | 分类依据与业务战略价值 |
| --- | :---: | --- |
| **叫车订单子领域** | **核心域** | 订单状态机、高并发幂等、取消/接单原子仲裁与 10,000 RPS 实时状态可见性直接决定成单率与乘客信任度，是网约车平台交易闭环的核心骨架，必须自研并重点投入 |
| **报价计费子领域** | **核心域** | 沪/杭/宁三城差异化动态调价模型、预估价精度与取消费博弈规则直接决定平台毛利率、司机接单意愿与乘客价格敏感度，构成商业核心竞争壁垒 |
| **派单匹配子领域** | **核心域** | 智能召回、分轮扩圈、ETA 与服务分综合匹配直接决定“打车快不快、司机空驶少不少”，是网约车平台最核心的算法差异化与留存护城河 |
| **实时位置子领域** | **支撑域** | 具备鲜明的出行行业高并发空间计算特征（20,000 RPS Geo 索引与轨迹纠偏），强支撑派单与乘客追踪，但底层的地图算路可复用外部地图 API，本身不直接构成商业差异化壁垒 |
| **行程履约与账单支付子领域** | **支撑域** | 到达围栏、免等计时、完单出账与“挂账不阻塞司机接单”等规则强贴合网约车业务（支撑域特征）；而底层资金清结算通过第三方支付网关（微信/支付宝）复用通用能力 |
| **身份与运力资料子领域** | **通用域** | 账号认证、JWT 令牌、基础资料 CRUD 与 RBAC 权限管理在各类互联网平台中高度通用，业务逻辑差异小，适合标准化封装复用 |
| **实时通知与推送子领域** | **通用域** | WebSocket 会话管理、心跳保活、断线补推及短信/Push 通道分发属于跨行业通用技术能力，与网约车核心商业模式无直接绑定 |

---

## 二、微服务划分与数据归属

### 2.1 限界上下文与统一语言术语表

本节为每个子领域划定明确的限界上下文（Bounded Context），并在每个上下文内部建立无歧义的统一语言（Ubiquitous Language）。

#### 2.1.1 各限界上下文职责与核心术语定义

| 限界上下文 | 业务范围 | 核心术语及在该上下文中的精确定义 |
| --- | --- | --- |
| **叫车订单上下文** (`Order Context`) | 订单创建、状态迁移、取消仲裁、重新叫车 | **叫车订单 (`RideOrder`)**：乘客与平台达成的单次出行交易契约，含全局唯一 `order_id`；<br>**订单状态 (`OrderStatus`)**：`CREATED`、`DISPATCHING`、`ACCEPTED`、`ARRIVED`、`IN_TRIP`、`COMPLETED`、`CANCELLED`、`NO_DRIVER`；<br>**乐观锁版本 (`version`)**：单调递增整数，用于 CAS 仲裁并发状态变更；<br>**重叫父单 (`parent_order_id`)**：因取消或无人接单而一键重新叫车时关联的原终态订单 ID |
| **订单查询上下文** (`Order Query Context`) | 10,000 RPS 高并发状态查询与运营记录检索 | **订单行程视图 (`OrderTripView`)**：按 `order_id` 聚合订单状态、司机摘要、实时 ETA、费用与支付态的只读宽表投影；<br>**视图版本号 (`ETag / version`)**：与订单版本同步，用于客户端条件查询（304 缓存）与断线增量对齐 |
| **报价计费上下文** (`Pricing Context`) | 预估报价、动态调价、取消/完单算费 | **报价快照 (`PriceQuote`)**：基于预估里程、时长与实时溢价生成的短期锁定报价（`quote_id`，TTL 5 分钟）；<br>**动态调价系数 (`surge_multiplier`)**：按城市与供需比计算的实时倍率（如 1.0x~2.0x）；<br>**计费明细 (`FareCalculation`)**：按规则版本拆分起步费、里程费、时长费、超免等等待费或违约取消费的权威算价结果 |
| **派单匹配上下文** (`Dispatch Context`) | 扩圈找车、发送邀约、处理接/拒单与超时 | **派单任务 (`DispatchTask`)**：对应一个待派订单的多轮扩圈调度流程（半径 2km/4km/6km，总超时 90s）；<br>**派单邀约 (`DispatchOffer`)**：向单个候选司机发出的 15 秒限时接单邀请（`offer_id`）；<br>**调度可用态 (`DispatchAvailability`)**：司机在调度池中的瞬时状态：`IDLE`（空闲可派）、`OFFERING`（邀约锁定中）、`BUSY`（履约中） |
| **实时位置上下文** (`Location Context`) | 20,000 RPS GPS 接入、Geo 索引与轨迹归档 | **实时坐标 (`DriverLiveLocation`)**：存储在 Redis Geo 中的司机最新经纬度、航向与车速；<br>**定位活跃态 (`GeoActiveStatus`)**：`ACTIVE`（30 秒内有上报）、`STALE`（弱网失联超过 30 秒，临时剔除召回池）；<br>**时序轨迹点 (`TrajectoryPoint`)**：按时间排序异步落盘的履约行驶轨迹点 |
| **行程履约与支付上下文** (`Trip & Payment Context`) | 接驾到达、上车确认、完单出账、支付回调与挂账 | **物理行程 (`Trip`)**：司机接单后创建的物理履约记录（`trip_id`），状态为 `EN_ROUTE_PICKUP`、`ARRIVED`、`IN_TRIP`、`COMPLETED`、`CANCELLED`；<br>**支付账单 (`PaymentBill`)**：面向单次行程费（`TRIP_FARE`）或违约取消费（`CANCEL_FEE`）的收款凭证，状态为 `UNPAID`、`PAYING`、`PAID`、`FAILED`、`DEBT_PENDING`（挂账）；<br>**支付流水 (`PaymentAttempt`)**：单次向外部网关发起的扣款尝试，凭 `idempotency_key` 与 `gateway_tx_id` 双重防重 |
| **身份与资料上下文** (`Identity & Profile Context`) | 乘客/司机认证、资料、上下线状态与欠款拦截 | **乘客资料 (`PassengerProfile`)**：含实名、账户状态及欠款标志 `has_unpaid_debt`；<br>**司机资料 (`DriverProfile`)**：含车辆牌照、车型资质、服务评分；<br>**营运在线态 (`OnlineStatus`)**：司机主动切换或风控控制的准入状态：`OFFLINE`（收车）、`ONLINE`（出车听单）、`SUSPENDED`（封禁） |
| **消息推送上下文** (`Notification Context`) | 长连接管理、事件转推、断线增量恢复 | **长连接会话 (`WsSession`)**：用户 ID 与接入网关节点及客户端角色的在线路由映射；<br>**有序消息缓冲 (`EventBuffer`)**：Redis 中为活跃订单缓存的最近 20 条状态推送帧，支持重连按 `version` 增量重放 |

#### 2.1.2 同名异义核心术语跨上下文对比与关联说明

在网约车领域中，“订单/行程”、“司机状态”与“费用/报价”在不同限界上下文中具有截然不同的模型边界与语义（类似 Train Ticket 中“车票”在售票与检票上下文的差异），明确界定如下：

| 通用词汇 | 上下文 A 中的含义与实体 | 上下文 B / C 中的含义与实体 | 跨上下文关联方式 |
| --- | --- | --- | --- |
| **订单 / 行程** | **叫车订单上下文 (`RideOrder`)**：关注商业交易契约、主状态机、幂等键与取消仲裁，不存具体 GPS 轨迹或支付渠道流水 | **派单上下文 (`DispatchTask`)**：只关心起点坐标、车型与候选司机排除集；<br>**行程履约上下文 (`Trip`)**：关注物理履约时间节点（到达/上车/完单）与实际里程时长；<br>**查询上下文 (`OrderTripView`)**：只读聚合投影，服务 10k RPS 轮询 | 全局以 **`order_id`** 作为统一主干标识；接单后 `Trip` 通过 1:1 唯一键绑定 `order_id`；重叫生成全新 `order_id` 并通过 `parent_order_id` 追溯 |
| **司机状态** | **身份资料上下文 (`OnlineStatus`)**：`OFFLINE` / `ONLINE` / `SUSPENDED`，表达长期营运准入与出车意愿，是权威准入源 | **派单上下文 (`DispatchAvailability`)**：`IDLE` / `OFFERING` / `BUSY`，毫秒级切换，防并发重复派单；<br>**位置上下文 (`GeoActiveStatus`)**：`ACTIVE` / `STALE`，仅反映 30s 内 GPS 心跳鲜活度 | 通过全局 **`driver_id`** 关联；`user-driver-service` 发布 `DriverStatusChanged` 同步上下线；只有同时满足 `ONLINE` + `IDLE` + `ACTIVE` 的司机才会收到派单邀约 |
| **费用 / 报价** | **报价计费上下文 (`PriceQuote` & `FareCalculation`)**：关注城市计费公式、供需溢价与“应该收多少钱”的算价规则（无资金流水概念） | **账单支付上下文 (`PaymentBill`)**：关注“实际怎么收款、渠道流水、重试次数与挂账债务”，不感知计价公式细节 | 通过 **`quote_id`**、**`order_id`** 与 **`bill_id`** 串联；`pricing-service` 是算价金额权威方，`trip-payment-service` 是收款账单与支付状态权威方 |

### 2.2 微服务划分、职责与演进依据

综合考虑 **性能与扩展性差异（1k / 10k / 20k RPS）**、**变更频率隔离**、**部署与分城运营弹性**、**团队组织结构（5 人小组，康威定律）** 以及 **CQRS + 事件驱动架构风格**，将平台划分为 **8 个业务微服务 + 1 个统一 API 网关**：

| 微服务名称 | 所属子领域 | 领域类型 | 核心职责与对外/对内能力 | 主要依赖 | 划分依据（性能/部署/团队/变化频率） |
| --- | --- | :---: | --- | --- | --- |
| **`api-gateway`** | 接入基础设施 | 基础设施 | 统一 HTTPS/WSS 入口、TLS 终止、JWT 验签与 RBAC、按城市（SH/HZ/NJ）与用户限流、`Idempotency-Key` 透传 | `user-driver-service`（公钥/黑名单）、各业务微服务 | 统一收敛安全鉴权与流量治理，避免各微服务重复实现横切逻辑 |
| **`order-service`** | 叫车订单域 | 核心域 | 承接 1,000 RPS 叫车下单、取消、重新叫车；订单主状态机权威写入；取消与接单并发 CAS 仲裁；Outbox 可靠发事件 | `pricing-service`、`user-driver-service`、`dispatch-service`、Kafka | 写侧强一致事务与乐观锁仲裁，剥离高并发读流量后可保障极高事务吞吐与稳定性 |
| **`order-query-service`** | 叫车订单域 | 核心域 | **CQRS 读模型服务**，承接 10,000 RPS 乘客订单状态查询（支持 `ETag`）与运营人员业务记录多维检索 | Kafka（订阅全量业务事件）、`query_redis`、`query_db` | **性能与 CQRS 风格驱动**：读写比 10:1，独立扩展读实例与 Redis 集群，保护订单写库不被查询打垮 |
| **`pricing-service`** | 报价计费域 | 核心域 | 实时预估报价（TTL 5min 锁价）、上海/杭州/南京动态调价配置、违约取消费核算、行程完单最终算费 | 外部地图导航服务、`pricing_db`、`pricing_redis` | **变化频率驱动**：城市营销调价、峰谷规则变更最频繁，独立发布不影响下单和履约链路 |
| **`dispatch-service`** | 派单匹配域 | 核心域 | 消费 `OrderCreated` 启动三轮扩圈派单、召回附近司机、15s 邀约锁定、处理接/拒单、无人接单超时兜底 | `location-service`、`order-service`、Kafka、`dispatch_redis` | **算法与并发特征驱动**：匹配策略持续演进且含高频 Redis 锁操作，独立部署便于按城市高峰弹性扩缩 |
| **`location-service`** | 实时位置域 | 支撑域 | 承接 20,000 RPS 司机 WSS 位置上报、乱序丢弃、维护分城 Redis Geo 索引、提供附近司机 gRPC 检索与 3s 轨迹节流流 | `location_redis` (Geo)、TimescaleDB、Kafka | **极端吞吐量驱动**：写入 QPS 是下单的 20 倍，需独立无状态集群与内存优先架构，严禁与交易服务混部 |
| **`trip-payment-service`** | 行程履约与支付域 | 支撑域 | 接单后创建行程、处理到达打卡/上车确认/完单、调用算费生成账单、对接外部支付网关、处理回调验签与失败重试/挂账 | `pricing-service`、第三方支付网关、Kafka、`trip_payment_db` | **团队规模与演化式权衡**：5 人团队下，完单与自动出账强联动，初期合并为同一服务降低运维与分布式事务成本；内部按 `trip` 与 `payment` 模块严格解耦，后续可沿上下文无缝拆分 |
| **`user-driver-service`** | 身份与资料域 | 通用域 | 乘客/司机登录认证与资料管理、司机上线/下线状态维护、乘客欠款与封禁资格校验 | `user_driver_db`、Kafka | **稳定性与复用驱动**：主数据读多写少、变化缓慢，作为基础底座供全平台调用 |
| **`notification-service`** | 实时通知域 | 通用域 | 维护乘客/司机业务 WebSocket 长连接、消费 Kafka 事件下发派单邀约/状态/位置/支付推送、断线增量重放与短信兜底 | Kafka、`notify_redis`、`notify_db` | **长连接资源特征驱动**：连接密集型（高内存、低 CPU），需独立调优文件描述符与心跳保活，且与 20k RPS GPS 通道隔离 |

> **与后续实验工程落地延续性说明**：核心交易链路保留 `order-service`、`pricing-service`、`dispatch-service`、`order-query-service` 四个核心域微服务命名，与课程后续迭代实现保持完全一致，同时完整补齐身份、位置、行程支付与通知四大能力，形成全链路可落地的架构设计。

### 2.3 核心逻辑数据模型与数据归属

遵循微服务 **Database per Service（每服务独立数据库）** 原则：每个服务独占其私有持久化存储与缓存，**严禁跨服务数据库外键约束或跨库 JOIN**，所有跨服务数据关联均通过全局不可变业务标识（`order_id`、`driver_id`、`passenger_id`、`quote_id`、`trip_id`、`bill_id`）及 Kafka 领域事件维护最终一致性。

![沪程出行各微服务核心逻辑数据模型与数据归属图](images/data-model.png)

#### 数据权威归属与跨服务副本说明

| 数据实体 / 集合 | 权威维护服务 (Single Source of Truth) | 私有存储技术 | 跨服务引用 / 只读副本方 | 关键业务约束与一致性保障 |
| --- | --- | --- | --- | --- |
| `PassengerProfile`、`DriverProfile` | `user-driver-service` | PostgreSQL (`user_driver_db`) | `order-service` 仅存 `passenger_id`/`driver_id` 引用；`order-query-service` 存司机姓名/车牌/车型冗余摘要 | 手机号唯一；司机需 `license_verified=true` 才允许切换 `ONLINE`；存在 `has_unpaid_debt=true` 时拦截乘客新下单 |
| `PriceQuote`、`PricingRule`、`FareCalc` | `pricing-service` | PostgreSQL + Redis (`pricing_redis`) | `order-service`、`trip-payment-service` 保存 `quote_id` 引用 | `PriceQuote` 默认 TTL 5 分钟；一笔报价被锁定（`LOCKED`）后不可重复绑定第二个订单 |
| `RideOrder`、`OrderOutboxEvent` | `order-service` | PostgreSQL (`order_db`) | `dispatch-service`、`trip-payment-service` 引用 `order_id`；`order-query-service` 维护只读投影 | `idempotency_key` 唯一防重下单；状态迁移必须校验 `version` 乐观锁；`IN_TRIP` 及终态订单禁止取消；Outbox 与订单同事务提交 |
| `DispatchTask`、`DispatchOffer`、`DriverSlot` | `dispatch-service` | PostgreSQL + Redis Lock (`dispatch_redis`) | 引用 `order_id`、`driver_id` | 同一 `order_id` 仅 1 个活跃派单任务；同一 `driver_id` 同一时刻仅允许持有 1 个 `OFFERING` 态邀约（TTL 15s） |
| `DriverLiveLocation`、`TrajectoryPoint` | `location-service` | Redis Geo (`location_redis`) + TimescaleDB | `dispatch-service` 实时 gRPC 召回；`trip-payment-service` 消费节流轨迹用于里程核验 | 按 `city_code` 分 Key（`geo:drivers:{SH|HZ|NJ}`）；校验 `ts >= last_reported_ts` 丢弃乱序点；30s 无上报自动置 `STALE` 剔除召回池 |
| `Trip`、`PaymentBill`、`PaymentAttempt` | `trip-payment-service` | PostgreSQL (`trip_payment_db`) | `user-driver-service` 引用 `unpaid_bill_id` 标记欠款；`order-query-service` 投影费用与支付态 | `Trip.order_id` 唯一（1:1）；`PaymentAttempt.idempotency_key` 与 `gateway_tx_id` 双唯一防重复扣款；重试超 3 次转 `DEBT_PENDING` |
| `OrderTripView`（**只读副本**） | `order-query-service`（事件投影生成） | Redis 热缓存 + PostgreSQL (`query_db`) | 供乘客端（10k RPS）、司机端与运营管理后台只读查询 | 严禁外部直接写入；消费事件时校验 `incoming.version >= view.version` 防止乱序回退 |
| `WsSession`、`EventBuffer` | `notification-service` | Redis + PostgreSQL (`notify_db`) | 仅内部用于长连接路由与断线补推 | `EventBuffer` 每单保留最近 20 条有序帧（TTL 2 小时）；`processed_events` 保障消费幂等 |

---

## 三、服务通信设计

### 3.1 请求调用与消息通信、同步与异步决策原则

本平台严格区分**通信形态**（请求调用 vs 消息通信）与**交互时序**（同步 vs 异步），不将通信协议简单等同于同步/异步：

1. **何时采用同步请求调用（Request-Response）**：
   - 当前业务步骤**必须立刻获得下游明确校验结果或计算值**才能推进事务或向用户返回响应；
   - 典型场景：下单前的乘客资格/挂账校验（`VerifyPassengerEligibility`）、报价防篡改校验与锁价（`ValidateAndLockQuote`）、取消与接单的并发 CAS 仲裁（`ConfirmOrderAccepted`）、取消时实时核算违约费（`CalculateCancelFee`）、派单时毫秒级检索附近司机（`SearchNearbyDrivers`）、完单时同步算出应付总价（`CalculateTripFare`）。
2. **何时采用异步消息通信（Publish-Subscribe via Kafka）**：
   - 表达“**已发生的领域事实**”，且存在多个下游订阅方需要联动响应，或下游失败不应阻塞当前主链路（最终一致性可接受）；
   - 典型场景：下单成功触发 `OrderCreated`（由派单、读模型、通知三方并行消费）、接单成功触发 `OrderAccepted`（行程创建、视图更新、乘客推送解耦）、完单触发 `TripCompleted`（立即释放司机运力与异步通知支付解耦）、支付失败触发 `PaymentFailed`（挂账风控同步与提醒推送）。
3. **异步请求调用场景（外部回调）**：
   - `trip-payment-service` 向第三方支付网关发起支付属于“请求调用”，但资金扣款结果往往由支付网关通过 **HTTPS Webhook 异步回调**（`POST /api/v1/payments/callbacks/gateway`）回传，结合主动定时查单兜底，避免长阻塞占用业务线程。

### 3.2 通信协议与机制选型理由

结合接口使用方、数据契约约束、调用频次、移动客户端兼容性与运维成本，平台采用 **HTTP/REST + gRPC + Apache Kafka + WebSocket** 四种机制协同：

| 通信机制 | 适用范围 | 选型核心理由 |
| --- | --- | --- |
| **HTTP/REST (JSON + OpenAPI 3.0)** | 客户端（乘客/司机/运营） ↔ `api-gateway` ↔ 各微服务；外部系统（支付网关、地图 API） | 1. 面向资源语义清晰（`/api/v1/orders/{orderId}/cancel`），标准 HTTP 状态码（`200/201/304/409/422/429`）天然契合业务结果与幂等控制；<br>2. 移动 App、小程序、Web 浏览器及第三方支付/地图平台原生支持，网关限流、日志调试与联调成本最低 |
| **gRPC (HTTP/2 + Protobuf v3)** | 微服务内部核心同步 RPC 调用（6 个高频/强一致接口） | 1. 基于 `.proto` 强类型契约生成代码，消除跨服务字段拼写与类型漂移；<br>2. 二进制序列化体积小 + HTTP/2 多路复用，特别适合 `dispatch-service → location-service` 高频附近司机召回及 `order-service` 低延迟下单/CAS 仲裁链路；<br>3. 原生支持超时截止时间（Deadline）透传，防止级联雪崩 |
| **Apache Kafka（发布/订阅事件总线）** | 跨微服务 12 类核心业务事件流转 | 1. 高吞吐分区架构可轻松承载三城高峰事件流与节流位置流；<br>2. 支持按 `order_id` / `driver_id` 作为 Partition Key，保证同一订单/司机的事件**分区内严格有序**；<br>3. 一条事件（如 `OrderAccepted`、`TripCompleted`）可被多个独立消费者组（`order-query`、`notification`、`trip-payment`、`dispatch`）各自独立消费与回溯，天然支撑 CQRS 读模型重建；<br>4. 配合本地发件箱（Outbox）与死信队列（`*.dlq`）保障不丢消息 |
| **WebSocket (WSS 双向长连接)** | 司机 20,000 RPS 高频位置上报；乘客/司机实时状态、车辆位置与派单邀约推送 | 1. 消除 HTTP 短轮询带来的巨额 TCP/TLS 握手与请求头开销，司机每 3 秒上报一次 GPS 带宽降低 70%+；<br>2. 服务端可毫秒级主动下推派单邀约（15s 强时效）与接单/到达/支付结果；<br>3. 通过将 **GPS 上报通道**（`/ws/v1/driver/location`）与 **业务推送通道**（`/ws/v1/stream`）物理拆分，避免 20k RPS 定位流量阻塞关键邀约消息 |

### 3.3 WebSocket 长连接与断线重连状态恢复机制

移动出行场景中车辆频繁经过隧道、高架桥与地下车库，网络闪断常态化。平台设计了完整的保活与双层状态恢复方案（完整帧定义见 [contracts/websocket.md](../contracts/websocket.md)）：

1. **心跳与会话清理**：客户端每 `15s` 发送 `PING`，服务端返回 `PONG` 并续期 Redis 会话路由（TTL `45s`）；超时无响应自动断连清理内存，避免僵尸连接泄漏。
2. **退避抖动重连**：断网后客户端采用指数退避（`1s → 2s → 4s → 8s → 15s`）叠加 `±20%` 随机抖动，防止网关重启或基站恢复引发重连风暴。
3. **双层状态恢复（增量重放 + CQRS 快照兜底）**：
   - `notification-service` 为每个活跃订单在 Redis 保留最近 20 条带单调 `version` 的有序状态帧；
   - 重连后客户端立刻发送 `RESUME_SESSION(order_id, last_ack_version)`：若缺失帧全部在窗口内则服务端按序增量补推（`mode: REPLAYED`）；若断网时间较长超出缓冲窗口，服务端返回 `RESUME_ACK(mode: SYNC_REQUIRED)`，客户端自动调用 `GET /api/v1/orders/{orderId}` 从高并发的 `order-query-service` 拉取最新全量快照完成对齐。
   - **司机端特殊保障**：过期派单邀约（超出 `expires_at`）不重放，防止司机误触过期单；位置上报重连后携带精确时间戳 `ts`，服务端丢弃乱序旧点防地图回跳。

### 3.4 核心服务协作通信矩阵

| 序号 | 发起方 | 接收方 | 业务目的 | 交互方式 | 同步/异步 | 协议 / 机制 | 接口或事件标识 | 选型理由摘要 |
| :---: | --- | --- | --- | --- | :---: | --- | --- | --- |
| 1 | 乘客端 | `pricing-service`（经网关） | 获取预估报价 | 请求调用 | 同步 | HTTP/REST | `POST /api/v1/quotes` | 客户端需即时展示报价与调价倍数 |
| 2 | `pricing-service` | 地图导航服务（外部） | 路径规划与预估里程/ETA | 请求调用 | 同步 | HTTPS REST | 外部地图算路 API | 外部第三方通用开放接口 |
| 3 | 乘客端 | `order-service`（经网关） | 发起叫车 / 取消 / 重叫 | 请求调用 | 同步 | HTTP/REST | `POST /api/v1/orders` 等 | 需携带 `Idempotency-Key` 并同步获知受理结果 |
| 4 | `order-service` | `user-driver-service` | 校验乘客封禁与未结清挂账 | 请求调用 | 同步 | gRPC | `VerifyPassengerEligibility` | 下单前置强校验，内部低延迟强类型调用 |
| 5 | `order-service` | `pricing-service` | 校验锁定报价 / 核算取消费 | 请求调用 | 同步 | gRPC | `ValidateAndLockQuote` / `CalculateCancelFee` | 防止报价篡改或过期，取消时即时返回准确违约金 |
| 6 | `order-service` | `dispatch-service`、`order-query`、`notification` | 广播下单/接单/取消事实 | 消息通信 | 异步 | Kafka Pub/Sub | `OrderCreated` / `OrderAccepted` / `OrderCancelled` | 一发多收解耦，保护 1k RPS 下单主链路低延迟 |
| 7 | `dispatch-service` | `location-service` | 扩圈召回附近活跃司机 | 请求调用 | 同步 | gRPC | `SearchNearbyDrivers` | 派单高频空间检索，Protobuf 二进制低延迟 |
| 8 | `dispatch-service` | `order-service` | 司机接单 CAS 并发仲裁 | 请求调用 | 同步 | gRPC | `ConfirmOrderAccepted` | 必须强一致原子仲裁取消与接单并发冲突 |
| 9 | `order-service` | `dispatch-service` | 派单中取消时立即终止邀约 | 请求调用 | 同步 | gRPC | `AbortDispatchTask` | 快速释放锁定中的司机，配合 `OrderCancelled` 兜底 |
| 10 | 司机端 | `location-service`（经网关） | 20,000 RPS 高频 GPS 上报 | 长连接流 | 异步 | WebSocket (WSS) | `DRIVER_LOCATION_REPORT` | 极致压缩网络开销，独立于业务推送通道 |
| 11 | `location-service` | `notification-service`、`trip-payment` | 履约中车辆位置 3s 节流推送与归档 | 消息通信 | 异步 | Kafka Pub/Sub | `DriverLocationUpdated` | 削峰节流，避免 20k RPS 直接冲击推送与业务库 |
| 12 | `notification-service` | 乘客端 / 司机端（经网关） | 推送邀约、订单进度、位置、支付结果 | 长连接推送 | 异步 | WebSocket (WSS) | `DISPATCH_OFFER_PUSH` / `ORDER_STATUS_PUSH` 等 | 毫秒级双向触达，支持断线增量恢复 |
| 13 | 乘客端 / 运营后台 | `order-query-service`（经网关） | 10,000 RPS 订单状态查询与记录检索 | 请求调用 | 同步 | HTTP/REST | `GET /api/v1/orders/{orderId}` | CQRS 读侧独立承压，配合 `ETag` 与 Redis 缓存 |
| 14 | 司机端 | `trip-payment-service`（经网关） | 上报到达、确认上车、结束行程 | 请求调用 | 同步 | HTTP/REST | `POST /api/v1/trips/{tripId}/arrive\|pickup\|complete` | 需即时确认履约动作与电子围栏合法性 |
| 15 | `trip-payment-service` | `pricing-service` | 行程结束核算最终应付明细 | 请求调用 | 同步 | gRPC | `CalculateTripFare` | 完单瞬间需立刻出账返回应付总额 |
| 16 | `trip-payment-service` | 第三方支付网关（外部） | 发起预下单/代扣与接收结果回调 | 请求调用 + 异步回调 | 同步发起 / 异步回调 | HTTPS REST + Webhook | `POST /api/v1/payments/callbacks/gateway` | 外部支付标准交互模式，验签 + `gateway_tx_id` 幂等 |
| 17 | `trip-payment-service` | `order`、`dispatch`、`query`、`notification`、`user-driver` | 广播到达/上车/完单/支付成功或失败 | 消息通信 | 异步 | Kafka Pub/Sub | `DriverArrived`、`PassengerPickedUp`、`TripCompleted`、`PaymentSucceeded`、`PaymentFailed` | 完单立刻释放司机运力；支付失败挂账解耦风控与通知 |
| 18 | 司机端 → `user-driver` | `dispatch-service`、`location-service` | 司机切换上线/下线并同步运力池 | 请求 + 消息 | 同步写 / 异步同步 | HTTP/REST + Kafka | `PATCH /api/v1/drivers/{driverId}/status` → `DriverStatusChanged` | 合规校验同步响应，运力池和 Geo 索引异步联动 |

---

## 四、业务流程、接口与事件设计

### 4.1 关键业务流程、时序图与异常处理规则

#### 流程一：报价、叫车与接单（含“无人接单”异常分支）

![时序图 1：报价、叫车与接单流程](images/seq-1-quote-dispatch.png)

**正常路径与服务职责**：
1. **获取报价**：乘客端请求 `POST /api/v1/quotes`，`pricing-service` 调用外部地图导航服务获取预估里程与时长，叠加所在城市（`SH`/`HZ`/`NJ`）实时动态调价系数生成带 5 分钟有效期的 `PriceQuote`（`quote_id`）并返回。
2. **发起叫车**：乘客端携带 `Idempotency-Key` 与 `quote_id` 调用 `POST /api/v1/orders`。`order-service` 依次同步 gRPC 调用 `UserDriverService.VerifyPassengerEligibility`（拦截封禁或未结清挂账乘客）和 `PricingService.ValidateAndLockQuote`（防过期、防篡改并锁定报价），随后在同一本地数据库事务中写入 `RideOrder(DISPATCHING, version=2)` 与 `OrderOutboxEvent`，发布 `OrderCreated` 并立即返回 `201 Created`。
3. **读写投影与扩圈匹配**：`order-query-service` 消费 `OrderCreated` 初始化 `OrderTripView` 及 Redis 热缓存（支撑 10,000 RPS 查询）；`dispatch-service` 消费 `OrderCreated` 创建 `DispatchTask`，同步调用 `LocationService.SearchNearbyDrivers` 从分城 Redis Geo 召回活跃司机，按距离/ETA/服务分排序后锁定首选司机为 `OFFERING` 并发布 `DispatchOfferSent`（TTL 15 秒）。
4. **邀约推送与接单仲裁**：`notification-service` 通过 WebSocket 向司机下发 `DISPATCH_OFFER_PUSH`；司机点击接单调用 `POST /api/v1/dispatch/offers/{offerId}/accept`。`dispatch-service` 同步调用 `OrderService.ConfirmOrderAccepted` 执行乐观锁 CAS 确认，成功后 `order-service` 置订单为 `ACCEPTED(version=3)` 并发布 `OrderAccepted`，触发 `trip-payment-service` 创建 `Trip(EN_ROUTE_PICKUP)`、`order-query-service` 刷新读视图、`notification-service` 通过 WSS `ORDER_STATUS_PUSH` 向乘客推送司机信息与 ETA。

**主要异常分支与业务规则**：
- **报价过期 / 存在挂账**：`ValidateAndLockQuote` 校验超时返回 `422 QUOTE_EXPIRED` 引导重新获取报价；`VerifyPassengerEligibility` 检出挂账返回 `422 UNPAID_DEBT_EXISTS` 并附带 `unpaid_bill_id` 引导补缴。
- **异常分支——无人接单 (`NoDriverAvailable`)**：若司机调用 `POST /api/v1/dispatch/offers/{offerId}/reject` 拒单或 15 秒邀约超时，`dispatch-service` 释放该司机回 `IDLE` 并将其加入本单 `excluded_driver_ids`，依次执行 3 轮扩圈召回（半径 `2km → 4km → 6km`，总超时 `90s`）。若 3 轮均无司机接单或附近无可用运力，`dispatch-service` 将任务置为 `FAILED` 并发布 `NoDriverAvailable` 事件；`order-service` 消费后将订单迁移至终态 `NO_DRIVER`；`order-query-service` 更新读视图；`notification-service` 推送 `ORDER_STATUS_PUSH(status=NO_DRIVER)`，乘客端展示“当前附近暂无可用车辆”并提供一键重新叫车入口。

---

#### 流程二：取消与重新叫车（含“取消与接单并发冲突”与取消费分支）

![时序图 2：取消与重新叫车流程](images/seq-2-cancel-rebook.png)

**正常路径与服务职责**：
1. **申请取消与取消费核算**：乘客（或司机）携带 `Idempotency-Key` 调用 `POST /api/v1/orders/{orderId}/cancel`。`order-service` 首先校验当前状态（已进入 `IN_TRIP`、`COMPLETED` 或终态的订单直接返回 `409 Conflict` 禁止取消），随后同步调用 `PricingService.CalculateCancelFee` 依据规则核算取消费：
   - **派单中 (`DISPATCHING`) 取消** 或 **司机接单后 2 分钟内 (`<=120s`) 取消**：免费（`cancel_fee_cents = 0`）；
   - **接单超 2 分钟取消** 或 **司机已到达上车点 (`ARRIVED`) 后乘客取消**：收取固定违约取消费 5.00 元（`500 分`，规则码 `LATE_CANCEL_FIXED` / `ARRIVED_NO_SHOW`）；若为司机有责取消则乘客免责并扣减司机服务分。
2. **原子状态迁移与资源释放**：`order-service` 以数据库乐观锁将订单置为 `CANCELLED(version+1)` 并写入 Outbox；若原状态为 `DISPATCHING`，同步调用 `DispatchService.AbortDispatchTask` 立即终止邀约并释放锁定司机；同时发布 `OrderCancelled` 事件。
3. **下游异步联动**：`trip-payment-service` 消费 `OrderCancelled` 取消接驾中的 `Trip`，若 `cancel_fee_cents > 0` 则异步生成类型为 `CANCEL_FEE` 的支付账单并触发代扣/支付通知；`order-query-service` 更新视图；`notification-service` 双端推送取消及费用结果，司机端自动恢复 `IDLE` 听单。
4. **一键重新叫车**：原终态订单（`CANCELLED` / `NO_DRIVER`）**不可直接复活复用**。乘客先调用 `POST /api/v1/quotes` 获取反映当前最新供需的 `new_quote_id`，再调用 `POST /api/v1/orders/{orderId}/rebook`；`order-service` 校验锁定新报价后创建全新 `order_id`（通过 `parent_order_id` 关联原单）并发布 `OrderCreated` 启动新一轮派单。

**主要异常分支——取消与接单并发冲突仲裁**：
- **并发竞争场景**：乘客在 `T0` 发起取消，几乎同时（`T0 + 5ms`）司机点击接单。由于状态分散在客户端与派单服务，若无权威仲裁极易产生“乘客以为取消了、司机却开去接人”的幽灵单。
- **确定性仲裁方案**：`order-service` 数据库中的 `RideOrder.version` 是**唯一权威仲裁点**：
  - **情形 A（取消先落库）**：`order-service` 先将订单更新为 `CANCELLED(v=3)`；随后 `dispatch-service` 发起的 `ConfirmOrderAccepted(expected_version=2)` 命中版本冲突，返回 `accepted=false, conflict_code=ORDER_ALREADY_CANCELLED`。`dispatch-service` 立即回滚邀约、释放司机回 `IDLE`，并向司机端返回 `409 Conflict` 提示“乘客已取消”。
  - **情形 B（接单先落库）**：`order-service` 先提交 `ACCEPTED(v=3)`；随后到达的取消请求读取到状态已为 `ACCEPTED`，自动进入“接单后取消”分支并执行取消费规则核算（若需扣费且前端未传 `accept_cancel_fee=true`，返回 `422` 提示确认取消费），绝不会静默覆盖已接单状态。

---

#### 流程三：接驾、上车与支付（含“支付失败重试与挂账”异常分支）

![时序图 3：接驾、上车与支付流程](images/seq-3-pickup-pay.png)

**正常路径与服务职责**：
1. **接驾与实时追踪**：司机接单后每 3 秒通过 WSS `/ws/v1/driver/location` 上报 `DRIVER_LOCATION_REPORT` 至 `location-service`（20,000 RPS），服务按 3 秒节流发布 `DriverLocationUpdated`，经 `notification-service` 实时推给乘客端展示车辆位置与剩余 ETA。
2. **到达与上车确认**：司机驶抵上车点 200 米电子围栏内调用 `POST /api/v1/trips/{tripId}/arrive`，`trip-payment-service` 置 `Trip` 为 `ARRIVED`、启动 3 分钟免等计时并发布 `DriverArrived`；乘客核对手机尾号上车后，司机调用 `POST /api/v1/trips/{tripId}/pickup`，`trip-payment-service` 置为 `IN_TRIP` 并发布 `PassengerPickedUp`（`order-service` 消费后锁定订单禁止取消）。
3. **结束行程、算费出账与释放运力**：到达目的地后司机调用 `POST /api/v1/trips/{tripId}/complete` 上报实际里程与时长。`trip-payment-service` 同步 gRPC 调用 `PricingService.CalculateTripFare` 获得权威费用明细（含起步费、里程费、时长费、超免等等待费与锁定调价系数），在本地事务中置 `Trip` 为 `COMPLETED`、生成 `PaymentBill(UNPAID)` 并发布 `TripCompleted`。
   - **关键解耦设计**：`dispatch-service` 消费 `TripCompleted` **立即释放司机为 `IDLE` 允许接下一单**，使司机运力流转与乘客支付过程完全解耦。
4. **乘客支付与异步回调**：乘客调用 `POST /api/v1/payments/{billId}/pay`（带 `Idempotency-Key`），`trip-payment-service` 同步请求第三方支付网关（微信/支付宝）发起支付单。扣款成功后，第三方网关异步回调 `POST /api/v1/payments/callbacks/gateway`，`trip-payment-service` 通过 `X-Gateway-Signature`（RSA-SHA256）验签并按 `gateway_tx_id` 幂等更新账单为 `PAID`，发布 `PaymentSucceeded` 通知订单、查询视图与双端用户（乘客可通过 `GET /api/v1/payments/{billId}` 查看详细账单）。

**主要异常分支——支付失败重试与挂账 (`DEBT_PENDING`)**：
- **失败重试（最多 3 次）**：若第三方网关回调或主动查单返回 `FAILED`（如余额不足、发卡行风控拒绝或渠道超时），`trip-payment-service` 将账单置为 `FAILED`、递增 `retry_count` 并发布 `PaymentFailed(debt_marked=false)`；`notification-service` 推送 `PAYMENT_RESULT_PUSH` 提示乘客切换微信/支付宝渠道重试支付（每次重试均生成新的 `Idempotency-Key` 与 `payment_attempt_id`，防止重复扣款）。
- **超限转挂账治理**：若连续失败达 3 次或完单后 30 分钟仍未结清，`trip-payment-service` 将账单转为 `DEBT_PENDING`（挂账状态），发布 `PaymentFailed(debt_marked=true)`：
  - `user-driver-service` 消费后置乘客 `has_unpaid_debt = true, unpaid_bill_id = billId`，拦截该乘客下次叫车直至补缴成功；
  - `order-query-service` 更新读视图为 `DEBT_PENDING` 供运营风控跟进；
  - 乘客后续补缴成功后，`PaymentSucceeded` 事件自动触发 `user-driver-service` 清除欠款标志，立即恢复叫车权限；整个异常过程**不影响司机正常结算与继续接单**。

---

### 4.2 核心接口与业务事件汇总

全部契约均已以机器可校验的规范文件存放在 `contracts/` 目录下，并与本文档及三张时序图保持 100% 命名一致：

- **外部 HTTP/REST OpenAPI 3.0.3 规范**：[contracts/openapi.yaml](../contracts/openapi.yaml)
- **内部同步 gRPC Protobuf v3 规范**：[contracts/internal_rpc.proto](../contracts/internal_rpc.proto)
- **WebSocket 实时通信与断线恢复规范**：[contracts/websocket.md](../contracts/websocket.md)
- **Kafka 业务事件规范与字段说明**：[contracts/events.md](../contracts/events.md)
- **Kafka 业务事件 JSON 消息示例集**：[contracts/events-examples.json](../contracts/events-examples.json)

#### 4.2.1 核心对外 HTTP/REST 接口总览（统一前缀 `/api/v1`，JWT 鉴权）

| 序号 | 方法与路径 | 提供方 | 调用方 | 幂等要求 | 核心用途与典型错误码 |
| :---: | --- | --- | --- | :---: | --- |
| 1 | `POST /api/v1/quotes` | `pricing-service` | 乘客端 | 无需（纯计算快照） | 获取 5 分钟有效预估报价（`400/401/422/503`） |
| 2 | `POST /api/v1/orders` | `order-service` | 乘客端 | `Idempotency-Key` | 发起叫车（`201`，错误码：`409/422 QUOTE_EXPIRED/UNPAID_DEBT_EXISTS/429`） |
| 3 | `GET /api/v1/orders/{orderId}` | `order-query-service` | 乘客/司机/运营 | 天然幂等（支持 `ETag`） | 10,000 RPS 订单状态与进度只读查询（`200/304/403/404`） |
| 4 | `POST /api/v1/dispatch/offers/{offerId}/accept` | `dispatch-service` | 司机端 | `Idempotency-Key` | 司机接单并触发 CAS 仲裁（`200/404/409 ORDER_ALREADY_CANCELLED`） |
| 5 | `POST /api/v1/dispatch/offers/{offerId}/reject` | `dispatch-service` | 司机端 | 幂等状态更新 | 司机拒单并触发改派（`200/404`） |
| 6 | `POST /api/v1/orders/{orderId}/cancel` | `order-service` | 乘客/司机 | `Idempotency-Key` | 取消订单并核算取消费（`200/404/409/422`） |
| 7 | `POST /api/v1/orders/{orderId}/rebook` | `order-service` | 乘客端 | `Idempotency-Key` | 终态订单一键重叫生成新 `order_id`（`201/409/422`） |
| 8 | `POST /api/v1/trips/{tripId}/arrive` | `trip-payment-service` | 司机端 | `Idempotency-Key` | 司机 200m 围栏内上报到达（`200/409/422`） |
| 9 | `POST /api/v1/trips/{tripId}/pickup` | `trip-payment-service` | 司机端 | `Idempotency-Key` | 司机确认乘客上车开始行程（`200/409`） |
| 10 | `POST /api/v1/trips/{tripId}/complete` | `trip-payment-service` | 司机端 | `Idempotency-Key` | 结束行程、同步算费并生成账单（`200/409/503`） |
| 11 | `POST /api/v1/payments/{billId}/pay` | `trip-payment-service` | 乘客端 | `Idempotency-Key` | 发起账单支付或失败重试支付（`200/404/409/503`） |
| 12 | `GET /api/v1/payments/{billId}` | `trip-payment-service` | 乘客/运营 | 天然幂等 | 查询账单费用明细与支付结果（`200/404`） |
| 13 | `POST /api/v1/payments/callbacks/gateway` | `trip-payment-service` | 第三方支付网关 | `gateway_tx_id` 唯一 | 支付结果异步回调，RSA 签名校验（`200/400/401`） |
| 14 | `PATCH /api/v1/drivers/{driverId}/status` | `user-driver-service` | 司机端 | `Idempotency-Key` | 司机切换上线/下线听单状态（`200/403/422`） |

> **其余辅助接口简述**：`POST /api/v1/auth/login`（乘客/司机/运营登录签发 JWT）、`GET/PUT /api/v1/users/me`（个人资料维护）、`GET /api/v1/ops/orders`（运营多条件分页查询三城历史订单，由 `order-query-service` 提供）、`GET /api/v1/ops/trips/{tripId}/trajectory`（运营安全审计轨迹回放，由 `location-service` 提供）。

#### 4.2.2 核心业务事件总览（Apache Kafka）

| 事件名称 | Kafka Topic | 发布方 | 订阅方 | 关键业务含义 |
| --- | --- | --- | --- | --- |
| `OrderCreated` | `ride.order.events` | `order-service` | `dispatch`, `order-query`, `notification` | 订单已落库并进入派单 |
| `DispatchOfferSent` | `ride.dispatch.events` | `dispatch-service` | `notification`, `order-query` | 已锁定候选司机并下发 15s 邀约 |
| `OrderAccepted` | `ride.order.events` | `order-service` | `trip-payment`, `order-query`, `notification`, `dispatch` | 经 CAS 仲裁确认司机接单成功 |
| `NoDriverAvailable` | `ride.dispatch.events` | `dispatch-service` | `order`, `order-query`, `notification` | 3 轮扩圈或 90s 超时无人接单 |
| `OrderCancelled` | `ride.order.events` | `order-service` | `dispatch`, `trip-payment`, `order-query`, `notification` | 订单已取消（含取消费信息） |
| `DriverArrived` | `ride.trip.events` | `trip-payment-service` | `order`, `order-query`, `notification` | 司机到达上车点并启动免等计时 |
| `PassengerPickedUp` | `ride.trip.events` | `trip-payment-service` | `order`, `order-query`, `notification` | 乘客已上车、行程正式开始 |
| `TripCompleted` | `ride.trip.events` | `trip-payment-service` | `order`, `dispatch`, `order-query`, `notification` | 行程结束、账单已生成、释放司机运力 |
| `PaymentSucceeded` | `ride.payment.events` | `trip-payment-service` | `order`, `order-query`, `notification`, `user-driver` | 支付成功并解除挂账（若有） |
| `PaymentFailed` | `ride.payment.events` | `trip-payment-service` | `order-query`, `notification`, `user-driver` | 支付失败重试或超限转 `DEBT_PENDING` 挂账 |
| `DriverStatusChanged` | `ride.driver.events` | `user-driver-service` | `dispatch`, `location` | 司机上下线或封禁同步运力与 Geo 索引 |
| `DriverLocationUpdated` | `ride.location.events` | `location-service` | `notification`, `trip-payment` | 履约中车辆 3s 节流位置推送与轨迹归档 |

---

## 五、系统整体架构图

综合前四章的领域边界、微服务拆分、私有数据归属、多协议通信设计与三城高并发运行需求，参考 Train Ticket 分层分色架构风格，绘制沪程出行系统整体架构图如下：

![沪程出行系统整体架构图](../architecture.png)

### 架构图例与关键读图说明

1. **颜色与分层语义**：
   - **蓝色细框（顶层）**：乘客端 App/小程序、司机端 App、运营管理后台三类客户端接入；
   - **琥珀色横条**：`api-gateway` 统一接入层，承担 TLS 终止、JWT 鉴权、分城限流（SH/HZ/NJ）与 REST/WSS 路由；
   - **蓝色区块（核心域 Core）**：`pricing-service`、`order-service`（1,000 RPS 写）、`order-query-service`（10,000 RPS CQRS 读）、`dispatch-service`；
   - **橙色区块（支撑域 Supporting）**：`location-service`（20,000 RPS 高频位置）、`trip-payment-service`（行程履约与支付账单）；
   - **紫色区块（通用域 Generic）**：`user-driver-service`（身份资料与上下线）、`notification-service`（实时长连接推送）；
   - **浅灰存储徽章**：严格遵循 Database per Service，各服务独立维护自身关系库、Redis 缓存/Geo 索引或时序归档库；
   - **青绿色与翠绿色区块（底层）**：Apache Kafka 领域事件总线（6 个核心 Topic + 死信队列）以及外部系统（地图导航服务、第三方支付网关）。
2. **连线语义**：
   - **蓝色实线**：客户端至网关及网关内部转发的同步 HTTP/REST 请求；
   - **红色实线**：微服务内部强一致/低延迟同步 gRPC（Protobuf）调用（如锁价、取消费、接单 CAS 仲裁、附近司机召回、行程算费、乘客欠款校验）；
   - **青绿色虚线**：基于 Apache Kafka 的异步领域事件发布/订阅；
   - **蓝绿色双向虚线**：WebSocket 实时长连接（高频 GPS 上报通道与业务状态/邀约推送通道隔离）；
   - **深绿色实线**：与外部地图导航服务及第三方支付网关的 HTTPS 调用与 Webhook 回调。
