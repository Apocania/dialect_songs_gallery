#!/usr/bin/env bash
set -euo pipefail
TASK_ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
if [[ -x "$TASK_ROOT/.tools/node/bin/node" ]]; then
  export PATH="$TASK_ROOT/.tools/node/bin:$PATH"
fi
if [[ -d "$TASK_ROOT/.tools/browsers" ]]; then
  export PLAYWRIGHT_BROWSERS_PATH="$TASK_ROOT/.tools/browsers"
fi
if [[ -d "$TASK_ROOT/.tools/browser-libs/usr/lib/x86_64-linux-gnu" ]]; then
  export LD_LIBRARY_PATH="$TASK_ROOT/.tools/browser-libs/usr/lib/x86_64-linux-gnu${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
fi
if [[ -f "$TASK_ROOT/.tools/fonts.conf" ]]; then
  export FONTCONFIG_FILE="$TASK_ROOT/.tools/fonts.conf"
fi
cd "$TASK_ROOT/frontend"
npm run test:e2e -- "$@"
