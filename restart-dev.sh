#!/usr/bin/env bash
# Full restart: stop Vite (3030) + X proxy (3031), then start dev:full in the foreground.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"

export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

SERVICE_LABEL="com.mexdownloader.dev"
if launchctl print "gui/$(id -u)/${SERVICE_LABEL}" &>/dev/null; then
  if [[ "${ALLOW_MANUAL_WHILE_SERVICE:-}" != "1" ]]; then
    echo ""
    echo "The background LaunchAgent (${SERVICE_LABEL}) is already managing this stack."
    echo "  Restart it:     npm run restart:service"
    echo "  Stop auto-run: npm run uninstall:service"
    echo "  Then you can use npm run restart:dev again."
    echo ""
    echo "Unsafe override: ALLOW_MANUAL_WHILE_SERVICE=1 ./restart-dev.sh"
    exit 1
  fi
fi

echo "Stopping listeners on ports 3030 and 3031…"
for port in 3030 3031; do
  found=0
  while read -r pid; do
    [[ -z "${pid}" ]] && continue
    found=1
    echo "  Killing PID ${pid} on :${port}"
    kill -9 "${pid}" 2>/dev/null || true
  done < <(lsof -ti "tcp:${port}" -sTCP:LISTEN 2>/dev/null || true)
  if [[ "${found}" -eq 0 ]]; then
    echo "  Nothing listening on :${port}"
  fi
done

sleep 1

if ! command -v npm >/dev/null 2>&1; then
  echo "Error: npm not found. Add Node to PATH (e.g. Homebrew: eval \"\$(/opt/homebrew/bin/brew shellenv)\")" >&2
  exit 1
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  meXDownloader — dev stack (foreground)"
echo "  • App:  http://127.0.0.1:3030/"
echo "  • API:  http://127.0.0.1:3031/api/health"
echo "  Press Ctrl+C to stop."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "Starting npm run dev:full…"
echo "(Status check will print once after ~5s if servers are up.)"
echo ""

# One-shot status after the stack has time to bind ports
( sleep 5 && bash "${ROOT}/scripts/dev-status.sh" ) &

exec npm run dev:full
