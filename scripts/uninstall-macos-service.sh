#!/usr/bin/env bash
# Unload LaunchAgent and remove plist (dev stack will not auto-start).
set -euo pipefail

LABEL="com.mexdownloader.dev"
PLIST_NAME="${LABEL}.plist"
AGENT_DIR="${HOME}/Library/LaunchAgents"
DEST="${AGENT_DIR}/${PLIST_NAME}"
UID_NUM="$(id -u)"

if [[ -f "${DEST}" ]]; then
  echo "Unloading ${LABEL}…"
  launchctl bootout "gui/${UID_NUM}" "${DEST}" 2>/dev/null || true
  rm -f "${DEST}"
  echo "Removed ${DEST}"
else
  echo "No plist at ${DEST} (already uninstalled?)"
fi

echo "You can still run the stack manually: npm run dev:full"
