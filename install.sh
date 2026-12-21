#!/usr/bin/env bash
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cli="$here/bin/factory.mjs"

if [ ! -f "$cli" ]; then
  cache="${XDG_CACHE_HOME:-$HOME/.cache}/codebyben-factory"
  ref="${FACTORY_REF:-main}"
  if [ ! -f "$cache/bin/factory.mjs" ]; then
    rm -rf "$cache"
    git clone --depth 1 --branch "$ref" https://github.com/codebyben001/factory.git "$cache"
  fi
  cli="$cache/bin/factory.mjs"
fi

if [ ! -f "$cli" ]; then
  echo "Factory Core is not available from this checkout. Clone https://github.com/codebyben001/factory and run node bin/factory.mjs init." >&2
  exit 1
fi

exec node "$cli" init "$@"
