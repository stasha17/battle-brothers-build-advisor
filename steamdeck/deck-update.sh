#!/usr/bin/env bash
set -e

PC_WIFI="__PC_WIFI_URL__"
PC_TS="__PC_TAILSCALE_URL__"
BB_PIN="__BB_PIN__"
INSTALL_DIR="$HOME/bb-bro-builder"

echo "Updating Battle Brothers Build Advisor on Steam Deck (app only, skipping mods)..."
mkdir -p "$INSTALL_DIR/js" "$INSTALL_DIR/icons" "$INSTALL_DIR/data"

download_file() {
  local rel="$1"
  curl -fsSL "$PC_WIFI/$rel" -o "$INSTALL_DIR/$rel"
}

download_file "index.html"
download_file "styles.css"
download_file "manifest.webmanifest"
download_file "sw.js"
download_file "js/data.js"
download_file "js/crests.js"
download_file "js/portraits.js"
download_file "js/parser.js"
download_file "js/engine.js"
download_file "js/app.js"
download_file "icons/icon.svg"
download_file "icons/icon-192.png"
download_file "icons/icon-512.png"
curl -fsSL "$PC_WIFI/steamdeck/deck_server.py" -o "$INSTALL_DIR/deck_server.py"
chmod +x "$INSTALL_DIR/deck_server.py"

cat > "$INSTALL_DIR/config.json" <<EOF
{
  "pin": "$BB_PIN",
  "pcRelayUrls": [
    "$PC_WIFI",
    "$PC_TS"
  ]
}
EOF

cat > "$INSTALL_DIR/launch-bb.sh" <<'EOF'
#!/usr/bin/env bash
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if ! (echo >/dev/tcp/127.0.0.1/8766) 2>/dev/null; then
  nohup python3 "$DIR/deck_server.py" --port 8766 --watch-game >> "$DIR/data/deck-server.log" 2>&1 </dev/null &
fi
exec "$@"
EOF
chmod +x "$INSTALL_DIR/launch-bb.sh"

pkill -f "$INSTALL_DIR/deck_server.py" 2>/dev/null || true
sleep 1
nohup python3 "$INSTALL_DIR/deck_server.py" --port 8766 >> "$INSTALL_DIR/data/deck-server.log" 2>&1 </dev/null &
sleep 1
echo "SUCCESS! Steam Deck advisor updated & restarted (last-roster caching active!)."
