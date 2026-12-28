#!/usr/bin/env bash
set -e

PC_WIFI="__PC_WIFI_URL__"
PC_TS="__PC_TAILSCALE_URL__"
BB_PIN="__BB_PIN__"
INSTALL_DIR="$HOME/bb-bro-builder"

echo "=========================================================="
echo " Battle Brothers Build Advisor — Steam Deck Installer"
echo "=========================================================="
mkdir -p "$INSTALL_DIR/js" "$INSTALL_DIR/icons" "$INSTALL_DIR/data"

download_file() {
  local rel="$1"
  curl -fsSL "$PC_WIFI/$rel" -o "$INSTALL_DIR/$rel"
}

echo "[1/4] Downloading advisor web app & companion server..."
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

# Dedicated Steam Launch Options wrapper (no fragile '~' or '& %command%' syntax!)
cat > "$INSTALL_DIR/launch-bb.sh" <<'EOF'
#!/usr/bin/env bash
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if ! (echo >/dev/tcp/127.0.0.1/8766) 2>/dev/null; then
  nohup python3 "$DIR/deck_server.py" --port 8766 --watch-game >> "$DIR/data/deck-server.log" 2>&1 </dev/null &
fi
exec "$@"
EOF
chmod +x "$INSTALL_DIR/launch-bb.sh"

# Standalone manual starter (also stops any old copy cleanly first if needed)
cat > "$INSTALL_DIR/start-deck-advisor.sh" <<'EOF'
#!/usr/bin/env bash
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if (echo >/dev/tcp/127.0.0.1/8766) 2>/dev/null; then
  exit 0
fi
exec python3 "$DIR/deck_server.py" --port 8766 "$@" >> "$DIR/data/deck-server.log" 2>&1
EOF
chmod +x "$INSTALL_DIR/start-deck-advisor.sh"

echo "[2/4] Syncing ALL latest PC Battle Brothers mods (including mod_roster_dump.zip)..."
curl -fsSL "$PC_WIFI/deck-sync-mods.sh?pin=$BB_PIN" -o "$INSTALL_DIR/deck-sync-mods.sh"
chmod +x "$INSTALL_DIR/deck-sync-mods.sh"
bash "$INSTALL_DIR/deck-sync-mods.sh"

echo "[3/4] Testing PC Relay connection..."
if curl -fsS -H "X-BB-Pin: $BB_PIN" "$PC_WIFI/api/health" >/dev/null 2>&1; then
  echo "  PC Relay ($PC_WIFI): CONNECTED!"
else
  echo "  WARNING: Could not verify PC Relay at $PC_WIFI (will retry via Tailscale HTTPS automatically)."
fi

echo "[4/4] Starting Steam Deck companion server now on port 8766..."
pkill -f "$INSTALL_DIR/deck_server.py" 2>/dev/null || true
sleep 1
nohup python3 "$INSTALL_DIR/deck_server.py" --port 8766 >> "$INSTALL_DIR/data/deck-server.log" 2>&1 </dev/null &
sleep 1

DECK_IP="$(hostname -I 2>/dev/null | awk '{print $1}')"
echo ""
echo "=========================================================="
echo " ALL DONE! Deck server + ALL PC mods installed!"
echo "=========================================================="
echo " 1) In Steam on your Steam Deck:"
echo "    Battle Brothers -> Properties -> Launch Options"
echo "    REPLACE any old line with this exact line:"
echo ""
echo "    /home/deck/bb-bro-builder/launch-bb.sh %command%"
echo ""
echo " 2) On your phone:"
echo "    - While PC is ON: keep BB Advisor app on 'Auto (PC + Relayed Deck)'"
echo "    - While PC is OFF: open http://${DECK_IP:-<your-deck-ip>}:8766/ in Chrome"
echo ""
echo " 3) To re-sync future mod updates from PC anytime, run:"
echo "    bash ~/bb-bro-builder/deck-sync-mods.sh"
echo "=========================================================="
