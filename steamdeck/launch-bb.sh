#!/usr/bin/env bash
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
mkdir -p "$APP_DIR/data"
if ! (echo >/dev/tcp/127.0.0.1/8766) 2>/dev/null; then
  nohup python3 "$SCRIPT_DIR/deck_server.py" --port 8766 --watch-game >> "$APP_DIR/data/deck-server.log" 2>&1 </dev/null &
fi
exec "$@"
