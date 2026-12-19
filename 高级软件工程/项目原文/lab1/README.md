# Lab 1：Monorepo 与 Docker Compose 多容器应用

## 项目说明

这是一个所有访问者共享的计数器。浏览器通过前端 Nginx 的同源 `/api` 反向代理访问 Node.js 后端，后端以 PostgreSQL 数据库作为计数值的唯一可信来源。

## 小组信息与分工

- CodeArts 项目：2026高级软件工程_第10小组
- CodeArts 仓库：`lab1-counter`
- 组长：张荧滢（26213050489）
- 联系助教：刘嘉诚

| 姓名 | 学号 | Git 身份 | 实际分工 |
|---|---|---|---|
| 张荧滢 | 26213050489 | `CSDN-m0_73767978` | 组长。创建 CodeArts 项目与仓库，邀请成员，合并到 `master`，汇总提交材料 |
| 张骜天 | 26213050470 | 张骜天-26213050470 | 主要开发。前端页面、后端接口、Compose 编排、镜像构建，以及 Docker 下的功能与持久化验收 |
| 章宗宇 | 26213050499 | 章宗宇-26213050499 | 数据库初始化脚本、计数表结构和命名卷持久化配置 |
| 贺康 | 26213050187 | `he kang <brvk3r@night.local>` | 协助联调，整理 `docs/validation.md`，并将实现分支提交到仓库 |
| 徐薏茜 | 26113050330 | 徐薏茜-26113050330 | README 中的运行说明、接口说明和常见问题排查 |

请各位在 CodeArts 右上角把头像昵称改成「姓名-学号」。

## 技术栈、目录与请求流向

```text
lab1-counter/
├── frontend/          # Nginx 页面及 /api 反向代理
├── backend/           # Node.js、Express 和 PostgreSQL API
├── db/init.sql        # 幂等建表及首次初始化
├── docs/
│   ├── validation.md  # 实际验收记录
│   └── images/        # 验收截图
├── compose.yaml
├── .env.example
├── .gitignore
└── README.md
```

- `frontend`：使用仓库内 Dockerfile 构建，提供静态页面及 `/api` 代理。
- `backend`：使用仓库内 Dockerfile 构建，提供查询、加一和减一接口。
- `db`：使用 PostgreSQL 16 保存唯一的计数记录。

请求流向：浏览器 → `frontend:80` → `backend:3000` → `db:5432`。容器之间通过 Compose 服务名通信，不使用固定容器 IP。

## 环境要求与启动

宿主机需要安装 Docker Engine 或 Docker Desktop，并支持 Docker Compose v2。

```bash
cp .env.example .env
docker compose config -q
docker compose up -d --build
docker compose ps -a
```

服务就绪后访问 <http://localhost:8080>。如果修改了 `FRONTEND_PORT`，请使用对应端口。

## 环境变量

| 变量 | 示例值 | 用途 |
|---|---|---|
| `POSTGRES_DB` | `counter` | 数据库名 |
| `POSTGRES_USER` | `counter` | 数据库用户 |
| `POSTGRES_PASSWORD` | `[本地实验口令，公开材料不抄]` | 本地实验数据库密码 |
| `FRONTEND_PORT` | `8080` | 前端宿主机端口 |
| `COMPOSE_PROJECT_NAME` | `lab1-counter` | Compose 项目名和卷名前缀 |

真实 `.env` 不提交到 Git。

## API 与数据模型

| 方法 | 路径 | 行为 |
|---|---|---|
| `GET` | `/api/counter` | 查询当前值，不改变计数 |
| `POST` | `/api/counter/increment` | 数据库值加 1，返回保存后的值 |
| `POST` | `/api/counter/decrement` | 数据库值减 1，返回保存后的值 |

成功响应示例：`{"value": 0}`。

数据库表为 `counter(id INTEGER PRIMARY KEY, value BIGINT NOT NULL)`，固定使用 `id=1`。初始化采用 `ON CONFLICT DO NOTHING`，不会覆盖已有记录；加减采用原子更新 `UPDATE ... value = value + $1 RETURNING value`。

查询数据库中的实际记录：

```bash
docker compose exec db sh -c \
  'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT * FROM counter;"'
```

## 数据持久化与停止

命名卷为 `${COMPOSE_PROJECT_NAME}_counter-data`，挂载到 PostgreSQL 16 的 `/var/lib/postgresql/data`。数据库健康后才启动后端，后端也实现了连接重试及幂等初始化。

```bash
# 重启服务并保留数据
docker compose restart

# 删除容器和网络、保留命名卷，然后重建
docker compose down
docker compose up -d --build
```

持久化验收期间不要执行 `docker compose down -v`，该命令会删除命名卷。

## 常见问题

- 端口被占用：修改 `.env` 中的 `FRONTEND_PORT` 后重新启动。
- 数据库未就绪：执行 `docker compose logs db backend` 检查状态。
- 镜像拉取失败：检查 Docker 网络和镜像仓库访问，再执行 `docker compose pull`。
- 页面 API 失败：检查 `docker compose ps -a`，再查看 `docker compose logs backend frontend`。
- 修改环境变量后未生效：执行 `docker compose down` 后重新启动。

完整实测过程、Commit SHA、命令输出和截图索引见 [docs/validation.md](docs/validation.md)。
