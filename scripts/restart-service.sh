#!/usr/bin/env bash
# Restart the LaunchAgent-managed dev stack (kill + start via launchd).
set -euo pipefail

LABEL="com.mexdownloader.dev"
PLIST_NAME="${LABEL}.plist"
DEST="${HOME}/Library/LaunchAgents/${PLIST_NAME}"
UID_NUM="$(id -u)"

if [[ ! -f "${DEST}" ]]; then
  echo "LaunchAgent not installed. Run: npm run install:service" >&2
  exit 1
fi

echo "Restarting ${LABEL}…"
launchctl kickstart -k "gui/${UID_NUM}/${LABEL}"

sleep 3
echo ""
bash "$(dirname "$0")/dev-status.sh"
