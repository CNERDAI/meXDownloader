#!/usr/bin/env bash
# Started by launchd (LaunchAgent) in production mode. Serves the built
# frontend + API on port 3030 via the Express server (no Vite).
set -euo pipefail

_SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
# shellcheck disable=SC1091
source "${_SCRIPT_DIR}/launchagent-path.sh"

ROOT="$(cd "${_SCRIPT_DIR}/.." && pwd)"
cd "$ROOT"

export PORT=3030

if ! command -v node >/dev/null 2>&1; then
  echo "$(date '+%Y-%m-%d %H:%M:%S') ERROR: node not in PATH" >&2
  exit 1
fi

if [ ! -f "$ROOT/dist/index.html" ]; then
  echo "$(date '+%Y-%m-%d %H:%M:%S') ERROR: dist/index.html not found — run npm run build first" >&2
  exit 1
fi

exec node server/x-proxy.js
