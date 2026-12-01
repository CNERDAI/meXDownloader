#!/usr/bin/env bash
# Started by launchd (LaunchAgent). Do not run directly unless debugging.
set -euo pipefail

_SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
# shellcheck disable=SC1091
source "${_SCRIPT_DIR}/launchagent-path.sh"

ROOT="$(cd "${_SCRIPT_DIR}/.." && pwd)"
cd "$ROOT"

if ! command -v npm >/dev/null 2>&1; then
  echo "$(date '+%Y-%m-%d %H:%M:%S') ERROR: npm not in PATH" >&2
  exit 1
fi

exec npm run dev:full
