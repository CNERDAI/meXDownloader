#!/usr/bin/env bash
# Install LaunchAgent so dev stack (Vite + proxy) starts at login and restarts if it crashes.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LABEL="com.mexdownloader.dev"
PLIST_NAME="${LABEL}.plist"
AGENT_DIR="${HOME}/Library/LaunchAgents"
LOG_DIR="${HOME}/Library/Logs/mexdownloader"
RUN_SCRIPT="${ROOT}/scripts/run-dev-service.sh"

mkdir -p "${AGENT_DIR}" "${LOG_DIR}"
chmod +x "${ROOT}/scripts/run-dev-service.sh" "${ROOT}/scripts/launchagent-path.sh" 2>/dev/null || true

DEST="${AGENT_DIR}/${PLIST_NAME}"
TMP="$(mktemp)"

sed -e "s|__REPO_ROOT__|${ROOT}|g" \
    -e "s|__RUN_SCRIPT__|${RUN_SCRIPT}|g" \
    -e "s|__LOG_DIR__|${LOG_DIR}|g" \
    "${ROOT}/scripts/com.mexdownloader.dev.plist.in" > "${TMP}"

mv "${TMP}" "${DEST}"
chmod 644 "${DEST}"

UID_NUM="$(id -u)"
DOMAIN="gui/${UID_NUM}/${LABEL}"

if launchctl print "${DOMAIN}" &>/dev/null; then
  echo "Reloading existing agent…"
  launchctl bootout "gui/${UID_NUM}" "${DEST}" 2>/dev/null || true
fi

echo "Loading LaunchAgent: ${DEST}"
launchctl bootstrap "gui/${UID_NUM}" "${DEST}"

echo ""
echo "Repository bound to this LaunchAgent (re-run this script if you move the project):"
echo "  ${ROOT}"
if [[ "${ROOT}" == /Volumes/* ]]; then
  echo ""
  echo "Note: Paths under /Volumes/... must be mounted at login. If launchd cannot run the"
  echo "  script, use a copy under ~/ and reinstall from there."
fi
echo ""
echo "Installed. The dev stack will:"
echo "  • start at login"
echo "  • restart automatically if it exits (min ~30s between crash retries)"
echo ""
echo "Logs:"
echo "  ${LOG_DIR}/mexdownloader-out.log"
echo "  ${LOG_DIR}/mexdownloader-err.log"
echo ""
echo "Check status:  npm run dev:status"
echo "Restart:       npm run restart:service"
echo "Stop service:  npm run uninstall:service"
echo ""
echo "Note: While this agent is loaded, use restart:service instead of restart:dev"
echo "      (manual restart:dev is disabled unless you uninstall the agent first)."
