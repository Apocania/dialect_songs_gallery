#!/usr/bin/env bash
set -euo pipefail
TASK_ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$TASK_ROOT"
if [[ -x "$TASK_ROOT/.tools/node/bin/node" ]]; then
  export PATH="$TASK_ROOT/.tools/node/bin:$PATH"
fi
if [[ ! -x .venv/bin/python || ! -f frontend/node_modules/vite/bin/vite.js ]]; then
  echo "请先运行 uv sync --all-packages --all-groups 和 cd frontend && npm ci。" >&2
  exit 1
fi
.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8180 --reload --reload-dir backend/app --reload-dir pipeline/src &
API_PID=$!
node frontend/node_modules/vite/bin/vite.js frontend --host 127.0.0.1 --port 5180 --strictPort &
WEB_PID=$!
cleanup() {
  kill "$API_PID" "$WEB_PID" 2>/dev/null || true
  wait "$API_PID" "$WEB_PID" 2>/dev/null || true
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
printf '网站：http://127.0.0.1:5180
接口文档：http://127.0.0.1:8180/docs
按 Ctrl+C 停止本脚本启动的服务。
'
wait -n "$API_PID" "$WEB_PID"
