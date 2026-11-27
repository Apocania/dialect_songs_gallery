#!/usr/bin/env bash
# Helper for the isolated database prepared in this workspace. For a fresh checkout use Compose.
set -euo pipefail
TASK_ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
PG_CTL="$TASK_ROOT/.tools/postgres/usr/lib/postgresql/16/bin/pg_ctl"
PG_DATA="$TASK_ROOT/.runtime/postgres"
if [[ ! -x "$PG_CTL" || ! -f "$PG_DATA/PG_VERSION" ]]; then
  echo "此工作区没有准备好的本地 PostgreSQL 实例，请按 README 使用 Docker 或自行配置 PostgreSQL。" >&2
  exit 1
fi
export LD_LIBRARY_PATH="$TASK_ROOT/.tools/postgres/usr/lib/x86_64-linux-gnu${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
case "${1:-status}" in
  start)
    if "$PG_CTL" -D "$PG_DATA" status >/dev/null 2>&1; then
      echo "项目数据库已运行，端口 55432。"
    else
      "$PG_CTL" -D "$PG_DATA" -l "$TASK_ROOT/.runtime/postgres.log" -o "-h 127.0.0.1 -p 55432 -k $TASK_ROOT/.runtime -c unix_socket_permissions=0700" -w start
    fi
    ;;
  stop) "$PG_CTL" -D "$PG_DATA" -m fast -w stop ;;
  status) "$PG_CTL" -D "$PG_DATA" status ;;
  *) echo "用法：scripts/local-db.sh start|stop|status" >&2; exit 2 ;;
esac
