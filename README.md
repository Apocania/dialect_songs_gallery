# 乡音之间 · Mujica

岭南方言歌曲的沉浸式展览与声音研究空间。当前公开收录《来去打工》，采用 React / TypeScript / Vite、Motion、D3 Geo、wavesurfer.js 和 FastAPI / PostgreSQL。

## 本次改版

- 全屏摄影首页、可筛选的岭南声音地图、全屏歌曲主页。
- 相关资料、创作背景、音乐研究三个独立章节及共享导航。
- 视频按点击内嵌，资料保留出处；图文阅读、章节动效与手机适配。
- 双轨音高图支持分轨、叠合、时间与音节轴、缩放、播放定位和循环。
- 浏览器录音、短音频导入、本地音高提取、A/B 回放、对齐偏移及下载。
- 独立本机开发者工作室：素材上传、表单和 JSON 编辑、校验、自动备份、保存冲突检测。
- 旧演示曲目已从公开目录及数据库移除。合成数据只保留在测试目录。

**真实双轨数据尚待用户提供指定版本的演唱、自然朗读与标注；当前正式曲线为空，不伪造分析结果。** 首屏照片是可替换的岭南氛围影像，署名与许可在网站关于页。

## 当前工作区启动

```bash
./scripts/local-db.sh start
./scripts/dev.sh
```

网站：<http://127.0.0.1:5180>。API：<http://127.0.0.1:8180/docs>。

另开终端启动开发者编辑工具：

```bash
./scripts/studio.sh
```

工作室：<http://127.0.0.1:8190>。它只监听本机，公开部署中不运行此服务。

如果项目位于远程机器，需要把 5180、8190 端口转发到自己的电脑；访问 localhost 可使用麦克风，公开域名需要 HTTPS。

## 修改与发布内容

唯一的展览编辑来源是 `frontend/public/content/catalog.json`。工作室保存会校验结构、引用、素材路径、音节对齐，并备份旧配置。Vite 预览会读取最新保存版本；正式站点需重新构建。

```bash
# 仅校验，不写数据库
.venv/bin/python -m app.publish --check
# 同步目录数据库：先备份，再移除未收录旧曲目，更新当前曲目元数据
.venv/bin/python -m app.publish
# 构建前端
PATH="$PWD/.tools/node/bin:$PATH" npm --prefix frontend run build
```

完整操作见 [开发者修改手册](docs/开发者修改手册.md)，设计取舍和资料缺口见 [改版审阅报告](docs/改版审阅报告.md)。

## 新环境安装

需要 Node.js 24+、Python 3.12+、uv、PostgreSQL 16+。不要覆盖已有 `.env`。

```bash
cp .env.example .env
uv sync --all-packages --all-groups
npm --prefix frontend ci
# 配置 DATABASE_URL 后执行
uv run --all-packages alembic -c backend/alembic.ini upgrade head
uv run --all-packages python -m app.publish --check
uv run --all-packages python -m app.publish
./scripts/dev.sh
# 另一个终端
./scripts/studio.sh
```

前端页面也可以单独运行，展览读取随站点分发的 JSON 和图片；目录 API、归档媒体和数据库属于后端能力。

Docker 部署见 [部署说明](docs/deployment.md)。编辑器不会暴露到公开 Nginx 服务。

## 验证

```bash
python3 scripts/generate_demo.py  # 只生成 tests/fixtures/media 下的合成测试音频
.venv/bin/pytest -q
.venv/bin/ruff check backend pipeline scripts
.venv/bin/ruff format --check backend pipeline scripts
PATH="$PWD/.tools/node/bin:$PATH" npm --prefix frontend run build
# 网站和工作室运行后；脚本使用本工作区的浏览器依赖
E2E_STUDIO=1 ./scripts/test-browser.sh
```

浏览器测试中的音频与双轨数据采用请求隔离的合成材料，不写入公开曲目。编辑器测试临时更改本地配置并在 finally 中恢复，运行时请不要同时手动编辑配置。

## 目录

```text
frontend/src/content/       展览数据类型、加载与主题
frontend/src/exhibit/       页面模板、地图、视频、文章、章节注册
frontend/src/research/      双轨图、波形、录音、本地分析 Worker
frontend/src/audio/         跨页面播放器
frontend/public/content/   唯一展览配置与 JSON Schema
frontend/public/assets/    照片、字体、地图、上传素材
backend/app/content.py     内容契约、资源与引用校验
backend/app/publish.py     数据库目录投影及恢复快照
scripts/content-studio.py  本机编辑服务
scripts/studio/            编辑器界面
pipeline/                  旧版精细归档数据导入契约
storage/                   由后端公开提供的归档媒体
data/raw/                  原始材料（不公开）
tests/fixtures/            隔离的旧合成测试样例
.runtime/                  本机备份、进程日志、审阅截图
```
