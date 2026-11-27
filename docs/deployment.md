# 开发与部署说明

## 本机开发

Vite 5180、API 8180、开发者工作室 8190。本工作区 PostgreSQL 为 55432；标准新环境依 `.env` 配置。所有开发服务仅监听 127.0.0.1。

```bash
./scripts/local-db.sh start
./scripts/dev.sh
# 另开终端
./scripts/studio.sh
```

保存配置后运行 `python -m app.publish --check` 校验本地素材；`python -m app.publish` 将配置中的歌曲目录投影到数据库，先备份再删除未收录旧曲目。工作室只保存文件，不自动部署。

## Docker

先在宿主机校验配置与素材，再启动容器并使用私有备份挂载同步目录：

```bash
.venv/bin/python -m app.publish --check
docker compose up --build -d
mkdir -p .runtime/docker-backups
docker compose run --rm --user "$(id -u):$(id -g)" -v "$PWD/.runtime/docker-backups:/app/backups" api python -m app.publish --backup-dir /app/backups
```

一次性同步进程使用宿主机 UID/GID，把备份写入宿主机私有目录；该目录不通过 Nginx 或 API 提供。不要把恢复快照放在公开的 `storage` 媒体目录。

网站入口为 8088。数据库使用持久卷；API 在迁移完成后启动。容器只复制展览配置用于目录同步，不运行开发者编辑服务。网站图片、字体、地图与前端资源随前端镜像分发，归档音频可以继续来自只读 `storage`。

公开部署需要反向代理与 HTTPS，以支持麦克风。第三方视频仍受平台与网络约束。若使用前端静态托管，需配置 React Router 的非资源路径回退；`/assets/`、`/content/` 缺失资源应返回 404，不回退为 HTML。

## 发布一致性

发布同一版本的 `catalog.json`、上传资源和前端构建；配置使用 no-cache，稳定资源路径设置短期重验证缓存。不要仅更新配置而漏传其引用资源。原始材料放 `data/raw/`，不会自动公开。

## 备份与恢复

配置历史在 `.runtime/content-history/`；目录同步快照在指定私有备份目录；本次改版前完整 PostgreSQL 备份为 `.runtime/backups/catalog-before-redesign.dump`。恢复建议先到新数据库或新工作目录，核对后再切换。详见开发者修改手册。

## 验证边界

本轮验证本机开发、前端构建、数据校验和浏览器流程。未进行完整 Docker 容器部署验收。未进行公网发布。
