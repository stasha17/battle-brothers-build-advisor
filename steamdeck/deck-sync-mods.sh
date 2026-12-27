#!/usr/bin/env bash
set -e

PC_WIFI="__PC_WIFI_URL__"
PC_TS="__PC_TAILSCALE_URL__"
BB_PIN="__BB_PIN__"

python3 - "$PC_WIFI" "$PC_TS" "$BB_PIN" <<'PYEOF'
import glob, json, os, shutil, sys, time, urllib.parse, urllib.request

pc_urls = [sys.argv[1].rstrip("/"), sys.argv[2].rstrip("/")]
pin = sys.argv[3]

home = os.path.expanduser("~")
candidates = [
    os.path.join(home, ".local/share/Steam/steamapps/common/Battle Brothers/data"),
    os.path.join(home, ".steam/steam/steamapps/common/Battle Brothers/data"),
]
candidates.extend(glob.glob("/run/media/*/*/steamapps/common/Battle Brothers/data"))
candidates.extend(glob.glob("/run/media/*/steamapps/common/Battle Brothers/data"))

data_dir = None
for c in candidates:
    if os.path.isdir(c):
        data_dir = c
        break

if not data_dir:
    print("ERROR: Could not find Battle Brothers 'data' folder on this Steam Deck!")
    print("Checked:", "\n  ".join(candidates))
    sys.exit(1)

print(f"Found Steam Deck Battle Brothers data folder:\n  {data_dir}")

# Pick reachable PC URL
base = None
listing = None
for u in pc_urls:
    try:
        req = urllib.request.Request(f"{u}/api/mods", headers={"X-BB-Pin": pin})
        with urllib.request.urlopen(req, timeout=6) as resp:
            listing = json.loads(resp.read().decode("utf-8"))
            base = u
            break
    except Exception as exc:
        print(f"  Skipping {u}: {exc}")

if not base or not listing or not listing.get("ok"):
    print("ERROR: Could not fetch mod list from PC!")
    sys.exit(1)

mods = listing["mods"]
print(f"Found {len(mods)} latest mod(s) on PC ({base}).")

# Backup & move old .zip mods out so old versions (e.g. modular_vanilla 0.9.3 vs 0.9.4) never conflict!
existing_zips = [f for f in os.listdir(data_dir) if f.lower().endswith(".zip") and os.path.isfile(os.path.join(data_dir, f))]
if existing_zips:
    stamp = time.strftime("%Y%m%d_%H%M%S")
    backup_dir = os.path.join(data_dir, f"_backup_mods_{stamp}")
    os.makedirs(backup_dir, exist_ok=True)
    for z in existing_zips:
        shutil.move(os.path.join(data_dir, z), os.path.join(backup_dir, z))
    print(f"Backed up {len(existing_zips)} previous mod zip(s) to:\n  {backup_dir}")

# Download all latest PC mods with proper URL encoding (spaces, ~, etc.)
ok_count = 0
for m in mods:
    name = m["name"]
    expected_size = int(m["size"])
    encoded = urllib.parse.quote(name, safe="")
    url = f"{base}/api/mods/{encoded}"
    dest = os.path.join(data_dir, name)
    req = urllib.request.Request(url, headers={"X-BB-Pin": pin})
    with urllib.request.urlopen(req, timeout=60) as resp:
        blob = resp.read()
    if len(blob) != expected_size:
        print(f"  ERROR size mismatch for {name}: got {len(blob)}, expected {expected_size}")
        sys.exit(1)
    with open(dest, "wb") as f:
        f.write(blob)
    ok_count += 1
    print(f"  [{ok_count:02d}/{len(mods):02d}] Synced {name} ({expected_size:,} bytes)")

print(f"\nSUCCESS! Ported all {ok_count} latest PC mods (including mod_roster_dump.zip) to Steam Deck!")
PYEOF
