# 验收记录

> 本文档必须记录真实执行结果。最终提交前应替换所有“待填写”和“待执行”，不能将预期结果当作实际结果。

## 1. 项目、人员与环境

- CodeArts 项目：2026高级软件工程_第10小组
- CodeArts 仓库：`lab1-counter`
- 仓库链接：`https://devcloud.cn-north-4.huaweicloud.com/codehub/project/9fd49fe19b634a9181682fee76efccd4/codehub/3093929/home`
- 组长：张荧滢 26213050489，Git 身份 `CSDN-m0_73767978`
- 组员：张骜天 26213050470、章宗宇 26213050499、贺康 26213050187（Git 身份 `he kang <brvk3r@night.local>`）、徐薏茜 26113050330
- 联系助教：刘嘉诚
- 组员及权限证据：`docs/images/members-iam.png`
- 操作系统：macOS 27.0.1（Apple Silicon / arm64）
- Docker 版本：Docker 29.8.2，build 7fc2dff
- Compose 版本：Docker Compose v5.5.1
- 验收日期：2026-10-06
- 验收分支：`master`
- 功能验收对应的 Commit SHA：`5fcb6bb30bb683ce15b89283142d30368737a042`（`lab1-counter-implementation` 合并进 `master`）

## 2. 从干净环境启动

```bash
cp .env.example .env
docker compose config -q
docker compose up -d --build
docker compose ps -a
```

- Compose 配置校验：通过，`docker compose config -q` 退出码为 0
- 三个服务状态：`db` 和 `backend` 均为 `healthy`，`frontend` 为 `Up`，宿主机端口为 `8080`
- 首次读取 API：预期值为 `0`，实际值为 `0`
- 证据：待填写，例如 `images/01-first-start.png`

## 3. 功能、共享读取与负数

1. 从 `0` 开始点击 `+` 三次，再点击 `−` 一次。
   - 预期：`2`
   - 实际：依次返回 `1`、`2`、`3`、`2`，再次读取仍为 `2`，通过
2. 刷新页面，并在另一浏览器或无痕窗口打开。
   - 预期：两个窗口均为 `2`
   - 实际：刷新等价的第二次 API 读取仍为 `2`；跨浏览器页面截图待人工补充
3. 点击 `−` 三次并刷新。
   - 预期：`-1`
   - 实际：依次返回 `1`、`0`、`-1`，通过
4. 查询数据库：

```bash
docker compose exec db sh -c \
  'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT * FROM counter;"'
```

- 数据库实际值：`-1`，与页面 API 一致
- 证据：待填写页面、跨浏览器及数据库查询截图路径

## 4. 服务重启

```bash
docker compose restart
docker compose ps -a
```

- 重启后 API 值：`-1`，通过
- 再执行一次 `+`：返回 `0`，通过
- 三个服务状态：`db` 和 `backend` 恢复为 `healthy`，`frontend` 为 `Up`
- 证据：待填写截图路径

## 5. 删除容器后重建及持久化

1. 继续点击 `+` 七次，使计数变为 `7`，并查询数据库。
2. 保存容器列表并删除项目容器：

```bash
docker compose ps -a
docker compose down
docker compose ps -a
```

3. 保持 Compose 项目名及数据卷配置不变，重新构建并启动：

```bash
docker compose up -d --build
docker compose ps -a
```

4. 在新无痕窗口读取并再次查询数据库。
   - API 实际值：`7`，通过
   - 数据库实际值：`7`，通过
5. 点击 `−` 一次，刷新并查询数据库。
   - API 实际值：`6`，再次读取仍为 `6`
   - 数据库实际值：`6`，通过

- 重建前容器 ID：`b8e22f1c79c7...`、`a12225662d6f...`、`f2ee05996952...`
- `down` 后容器列表：为空；命名卷 `lab1-counter_counter-data` 仍存在
- 重建后容器 ID：`d0fec7676154...`、`0999ac46032f...`、`2e71f85b9b19...`，与重建前不同
- 重建前数据库值：`7`；重建后数据库值：`7`；继续减一后的最终值：`6`

## 6. 验收结果汇总

| 验收类别 | 实际结果 | 证据 |
|---|---|---|
| 首次启动及初始值 0 | 通过 | 命令输出已核对，页面截图待补 |
| 加减、负数及数据库写入 | 通过 | API 与数据库均为 `-1` |
| 刷新及跨浏览器共享 | API 重复读取通过，跨浏览器待人工确认 | 页面截图待补 |
| `docker compose restart` | 通过 | 重启后 `-1`，继续加一为 `0` |
| `docker compose down` 后重建 | 通过 | 新容器读取命名卷中的 `7` |
| 重建后继续读写 | 通过 | 页面 API 与数据库最终均为 `6` |
