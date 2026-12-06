#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
export STATIC_DIR=public
export DATA_DIR="${DATA_DIR:-./data}"
export PORT="${PORT:-3000}"
exec node server.js
