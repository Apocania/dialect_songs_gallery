# 乡音之间 · Mujica

岭南方言歌曲的沉浸式展览与声音研究空间。当前公开收录《来去打工》，采用 React / TypeScript / Vite、Motion、D3 Geo、wavesurfer.js 和 FastAPI / PostgreSQL。

体验站：<https://mujica.apocania.com>

## 本次改版

- 全屏摄影首页、可筛选的岭南声音地图、全屏歌曲主页。
- 相关资料、创作背景、音乐研究三个独立章节及共享导航。
- 视频按点击内嵌，资料保留出处；图文阅读、章节动效与手机适配。
- 依字行腔工作台按字显示潮拼、调值与连读变调，可叠合演唱和个人录音，按时间缩放、定位和循环回放。
- 浏览器录音支持实时音高、手动标记换字、短音频导入、A/B 回放、对齐偏移及下载。
- 独立本机开发者工作室：素材上传、表单和 JSON 编辑、校验、自动备份、保存冲突检测。
- 旧演示曲目已从公开目录及数据库移除。合成数据只保留在测试目录。

《来去打工》选段的 18 个字均有注音，句末两个“空”各读 `kang1`，本调为阴平 33。研究页可以逐字对照字调和王以诺原唱开头 5.76 秒的演唱旋律，点字即可回听。演唱音高及字界由含吉他的原声近似估计，资料待核的位置在图中标明。首屏照片的署名与许可在关于页。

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

浏览器测试直接检查公开曲目的两条曲线与单字试听，也使用隔离的合成片段覆盖录音和不同走势。编辑器测试临时更改本地配置并在 finally 中恢复，运行时请不要同时手动编辑配置。

## 目录

```text
frontend/src/content/       展览数据类型、加载与主题
frontend/src/exhibit/       页面模板、地图、视频、文章、章节注册
frontend/src/research/      逐字声调图、波形、录音、本地分析 Worker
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
