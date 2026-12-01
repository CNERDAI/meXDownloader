# Sourced by run-dev-service.sh / run-prod-service.sh so launchd (non-login) jobs
# can find Node/npm when they are not on the default PATH.
# shellcheck shell=bash

export PATH="/opt/homebrew/bin:/opt/homebrew/sbin:/usr/local/bin:/usr/local/sbin:/usr/bin:/bin:$PATH"

if [[ -x /opt/homebrew/bin/brew ]]; then
  # shellcheck disable=SC1090
  eval "$(/opt/homebrew/bin/brew shellenv 2>/dev/null)" || true
elif [[ -x /usr/local/bin/brew ]]; then
  # shellcheck disable=SC1090
  eval "$(/usr/local/bin/brew shellenv 2>/dev/null)" || true
fi

export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
if [[ -s "$NVM_DIR/nvm.sh" ]]; then
  # shellcheck disable=SC1091
  . "$NVM_DIR/nvm.sh"
fi

if [[ -d "$HOME/.volta" ]]; then
  export PATH="$HOME/.volta/bin:$PATH"
fi

if command -v fnm >/dev/null 2>&1; then
  # shellcheck disable=SC1090
  eval "$(fnm env 2>/dev/null)" || true
fi
