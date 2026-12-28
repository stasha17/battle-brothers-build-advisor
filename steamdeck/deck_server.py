#!/usr/bin/env python3
"""
Battle Brothers Build Advisor — Steam Deck Companion Server (Zero Dependencies)
- Pure Python 3 standard library (works out of the box on SteamOS).
- Auto-detects Proton Battle Brothers log.html (internal SSD or SD card).
- Serves the exact same web app + API on 0.0.0.0:8766 for direct Phone access (works 100% offline!).
- Live-pushes every new ROSTER_DUMP (F5 quicksave) to your PC relay when reachable.
- Optional --watch-game exits cleanly ~20s after Battle Brothers closes (saves battery).
"""
import argparse
import glob
import hashlib
import json
import mimetypes
import os
import re
import socket
import struct
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = SCRIPT_DIR if os.path.isfile(os.path.join(SCRIPT_DIR, "index.html")) else os.path.dirname(SCRIPT_DIR)
DATA_DIR = os.path.join(ROOT_DIR, "data")
STATE_PATH = os.path.join(DATA_DIR, "state.json")
CONFIG_PATH = os.path.join(ROOT_DIR, "config.json")
LAST_DUMP_PATH = os.path.join(DATA_DIR, "last-dump.json")

DUMP_PATTERN = re.compile(
    r"=== ROSTER_DUMP_START\s*\(Day\s*(\d+),\s*Bros:\s*(\d+)\)\s*===([\s\S]*?)=== ROSTER_DUMP_END ===",
    re.IGNORECASE,
)
TIME_PATTERN = re.compile(r'<div class="time">([^<]+)</div>', re.IGNORECASE)

MIME_MAP = {
    ".html": "text/html; charset=utf-8",
    ".htm": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".webmanifest": "application/manifest+json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".ico": "image/x-icon",
    ".txt": "text/plain; charset=utf-8",
}

APP_SYNC_FILES = [
    "index.html",
    "styles.css",
    "manifest.webmanifest",
    "sw.js",
    "js/data.js",
    "js/crests.js",
    "js/portraits.js",
    "js/parser.js",
    "js/engine.js",
    "js/app.js",
    "icons/icon.svg",
    "icons/icon-192.png",
    "icons/icon-512.png",
]


def find_game_dat_path():
    home = os.path.expanduser("~")
    candidates = [
        os.path.join(home, ".local/share/Steam/steamapps/common/Battle Brothers/data/data_001.dat"),
        os.path.join(home, ".steam/steam/steamapps/common/Battle Brothers/data/data_001.dat"),
    ]
    candidates.extend(glob.glob("/run/media/*/*/steamapps/common/Battle Brothers/data/data_001.dat"))
    candidates.extend(glob.glob("/run/media/*/steamapps/common/Battle Brothers/data/data_001.dat"))
    for c in candidates:
        if os.path.isfile(c):
            return c
    return None


_BRUSH_CACHE = {"dat_path": None, "mtime": None, "index": None}
_BRUSH_LOCK = threading.Lock()


def parse_brush_bytes(data, sheet_idx):
    """Parse Battle Brothers v17 binary .brush bytes into compact sprite rects."""
    out = {}
    pos = 0
    n = len(data)
    if n < 34:
        return out
    magic, ver, sheet_len = struct.unpack_from("<IHH", data, pos)
    pos += 8
    if magic != 0xBAADFAAD:
        return out
    pos += sheet_len
    sheet_w, sheet_h = struct.unpack_from("<HH", data, pos)
    pos += 4
    pos += 12
    (count,) = struct.unpack_from("<I", data, pos)
    pos += 4
    pos += 6
    for _ in range(count):
        if pos + 10 > n:
            break
        pos += 8
        (id_len,) = struct.unpack_from("<H", data, pos)
        pos += 2
        if pos + id_len + 47 > n:
            break
        sid = data[pos : pos + id_len].decode("ascii", errors="ignore")
        pos += id_len
        pos += 8
        w, h, off_x, off_y = struct.unpack_from("<iihh", data, pos)
        pos += 12
        pos += 33
        (fc,) = struct.unpack_from("<H", data, pos)
        pos += 2
        u0 = u1 = v0 = v1 = left = right = top = bottom = 0.0
        for fi in range(fc):
            if pos + 2 > n:
                break
            (src_len,) = struct.unpack_from("<H", data, pos)
            pos += 2 + src_len
            if pos + 32 > n:
                break
            fu0, fu1, fv0, fv1, fl, fr, ft, fb = struct.unpack_from("<8f", data, pos)
            pos += 32
            if fi == 0:
                u0, u1, v0, v1, left, right, top, bottom = fu0, fu1, fv0, fv1, fl, fr, ft, fb
        pos += 3
        sx = int(round(u0 * sheet_w))
        sy = int(round(v0 * sheet_h))
        sw = int(round((u1 - u0) * sheet_w))
        sh = int(round((v1 - v0) * sheet_h))
        if sw > 0 and sh > 0 and sid and sid not in out:
            out[sid] = [sheet_idx, sx, sy, sw, sh, round(left, 1), round(bottom, 1), off_x, off_y]
    return out


def load_brush_index(dat_path):
    if not dat_path or not os.path.isfile(dat_path):
        return None
    st = os.stat(dat_path)
    with _BRUSH_LOCK:
        if _BRUSH_CACHE["dat_path"] == dat_path and _BRUSH_CACHE["mtime"] == st.st_mtime and _BRUSH_CACHE["index"] is not None:
            return _BRUSH_CACHE["index"]
        combined = {}
        try:
            with zipfile.ZipFile(dat_path, "r") as zf:
                names = set(zf.namelist())
                for bi in range(8):
                    bname = f"brushes/entity_{bi}.brush"
                    if bname not in names:
                        continue
                    parsed = parse_brush_bytes(zf.read(bname), bi)
                    for k, v in parsed.items():
                        if k not in combined:
                            combined[k] = v
        except Exception as exc:
            print(f"[Portraits] Failed to read brush index: {exc}", flush=True)
            return None
        _BRUSH_CACHE["dat_path"] = dat_path
        _BRUSH_CACHE["mtime"] = st.st_mtime
        _BRUSH_CACHE["index"] = combined
        return combined


def sync_app_from_pc(relay_urls, relay_state):
    """Silently pull updated web app assets from the first reachable PC relay URL.
    Never touches data/ or config.json; safe when offline or traveling.
    """
    if not relay_urls:
        relay_state["appSync"] = "no relay configured"
        return
    try:
        for base in relay_urls:
            clean = str(base or "").strip().rstrip("/")
            if not clean:
                continue
            try:
                probe_req = urllib.request.Request(clean + "/index.html", method="GET")
                with urllib.request.urlopen(probe_req, timeout=3) as resp:
                    if not (200 <= resp.status < 300):
                        continue
                    index_bytes = resp.read()
                    if not index_bytes:
                        continue
            except Exception:
                continue

            updated = 0
            fetched_map = {"index.html": index_bytes}
            for rel in APP_SYNC_FILES:
                try:
                    if rel in fetched_map:
                        data = fetched_map[rel]
                    else:
                        req = urllib.request.Request(clean + "/" + rel, method="GET")
                        with urllib.request.urlopen(req, timeout=4) as resp:
                            if not (200 <= resp.status < 300):
                                continue
                            data = resp.read()
                    if not data:
                        continue
                    dst = os.path.join(ROOT_DIR, rel.replace("/", os.sep))
                    existing = None
                    if os.path.isfile(dst):
                        with open(dst, "rb") as rf:
                            existing = rf.read()
                    if existing != data:
                        os.makedirs(os.path.dirname(dst), exist_ok=True)
                        tmp = dst + ".tmp"
                        with open(tmp, "wb") as wf:
                            wf.write(data)
                        os.replace(tmp, dst)
                        updated += 1
                except Exception:
                    continue

            ts = datetime.now(timezone.utc).isoformat()
            msg = f"synced {updated} updated file(s) from {clean} at {ts}"
            relay_state["appSync"] = msg
            print(f"[AutoSync] {msg}", flush=True)
            return

        relay_state["appSync"] = "offline (using local copy)"
    except Exception as exc:
        relay_state["appSync"] = f"sync error: {exc}"


def find_log_path(explicit_path=None):
    if explicit_path and os.path.isfile(explicit_path):
        return explicit_path
    home = os.path.expanduser("~")
    candidates = [
        os.path.join(
            home,
            ".local/share/Steam/steamapps/compatdata/365360/pfx/drive_c/users/steamuser/Documents/Battle Brothers/log.html",
        ),
        os.path.join(
            home,
            ".steam/steam/steamapps/compatdata/365360/pfx/drive_c/users/steamuser/Documents/Battle Brothers/log.html",
        ),
    ]
    # Also scan mounted SD cards / external drives on SteamOS
    candidates.extend(
        glob.glob(
            "/run/media/*/*/steamapps/compatdata/365360/pfx/drive_c/users/steamuser/Documents/Battle Brothers/log.html"
        )
    )
    candidates.extend(
        glob.glob(
            "/run/media/*/steamapps/compatdata/365360/pfx/drive_c/users/steamuser/Documents/Battle Brothers/log.html"
        )
    )
    for c in candidates:
        if os.path.isfile(c):
            return c
    return candidates[0]


def get_lan_urls(port):
    urls = []
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        if ip and not ip.startswith("127."):
            urls.append(f"http://{ip}:{port}/")
    except Exception:
        pass
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = info[4][0]
            u = f"http://{ip}:{port}/"
            if not ip.startswith("127.") and u not in urls:
                urls.append(u)
    except Exception:
        pass
    return urls


def extract_dumps(html):
    dumps = []
    for m in DUMP_PATTERN.finditer(html):
        start = max(0, m.start() - 220)
        before = html[start : m.start()]
        tmatches = TIME_PATTERN.findall(before)
        ts = tmatches[-1].strip() if tmatches else ""
        dumps.append(
            {
                "day": int(m.group(1)),
                "reportedCount": int(m.group(2)),
                "timestamp": ts,
                "source": "Steam Deck",
                "rawText": m.group(0),
            }
        )
    return dumps


def load_config():
    if os.path.isfile(CONFIG_PATH):
        try:
            with open(CONFIG_PATH, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    return {"pcRelayUrls": []}


def save_last_dumps(dumps):
    if not dumps:
        return
    try:
        os.makedirs(DATA_DIR, exist_ok=True)
        payload = {
            "savedAtUtc": datetime.now(timezone.utc).isoformat(),
            "dumps": dumps[-10:],
        }
        tmp = LAST_DUMP_PATH + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(payload, f)
        os.replace(tmp, LAST_DUMP_PATH)
    except Exception:
        pass


def load_last_dumps():
    if not os.path.isfile(LAST_DUMP_PATH):
        return ("", [])
    try:
        with open(LAST_DUMP_PATH, "r", encoding="utf-8") as f:
            data = json.load(f)
        return (str(data.get("savedAtUtc", "")), list(data.get("dumps", [])))
    except Exception:
        return ("", [])


def file_signature(path):
    if not path or not os.path.isfile(path):
        return ("", "", 0, "")
    st = os.stat(path)
    ticks = str(int(st.st_mtime * 10_000_000))
    size = st.st_size
    sig = f"{ticks}:{size}"
    iso = datetime.fromtimestamp(st.st_mtime, tz=timezone.utc).isoformat()
    return (sig, ticks, size, iso)


def make_handler(log_path_ref, port, relay_state, relay_urls):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, format, *args):
            return  # quiet logging

        def send_bytes(self, data, content_type, status=200):
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type, X-BB-Pin")
            self.end_headers()
            if data:
                self.wfile.write(data)

        def send_json(self, obj, status=200):
            raw = json.dumps(obj, separators=(",", ":")).encode("utf-8")
            self.send_bytes(raw, "application/json; charset=utf-8", status)

        def do_OPTIONS(self):
            self.send_bytes(b"", "text/plain", 204)

        def do_GET(self):
            parsed = urllib.parse.urlparse(self.path)
            path = urllib.parse.unquote(parsed.path)
            query = urllib.parse.parse_qs(parsed.query)
            log_path = find_log_path(log_path_ref["path"])

            if path == "/api/health":
                sig, ticks, size, iso = file_signature(log_path)
                dump_count = 0
                if os.path.isfile(log_path):
                    try:
                        with open(log_path, "r", encoding="utf-8", errors="replace") as f:
                            dump_count = len(extract_dumps(f.read()))
                    except Exception:
                        pass
                self.send_json(
                    {
                        "ok": True,
                        "pinRequired": False,
                        "authenticated": True,
                        "directMode": True,
                        "sourceName": "Steam Deck",
                        "logPath": log_path,
                        "exists": os.path.isfile(log_path),
                        "dumpCount": dump_count,
                        "lastRelayStatus": relay_state.get("status", "idle"),
                        "lastRelayTime": relay_state.get("time", ""),
                        "lastRelayError": relay_state.get("error", ""),
                        "appSync": relay_state.get("appSync", ""),
                        "lastWriteTimeTicks": ticks,
                        "fileSignature": sig,
                        "lastWriteTimeUtc": iso,
                        "size": size,
                        "lanUrls": get_lan_urls(port),
                        "tailscaleHttpsUrl": "",
                        "hasPushedDeckDump": False,
                        "portraitsAvailable": bool(find_game_dat_path()),
                        "portraitMode": "atlas" if find_game_dat_path() else "none",
                    }
                )
                return

            if path == "/api/brush-index":
                dat_path = find_game_dat_path()
                if not dat_path:
                    self.send_json({"ok": False, "error": "Battle Brothers data_001.dat not found"}, status=404)
                    return
                idx = load_brush_index(dat_path)
                if not idx:
                    self.send_json({"ok": False, "error": "Failed to parse brush index"}, status=500)
                    return
                raw = json.dumps({"ok": True, "sprites": idx}, separators=(",", ":")).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(raw)))
                self.send_header("Cache-Control", "public, max-age=86400")
                self.send_header("Access-Control-Allow-Origin", "*")
                self.end_headers()
                self.wfile.write(raw)
                return

            atlas_match = re.match(r"^/api/atlas/entity_([0-7])\.png$", path)
            if atlas_match:
                dat_path = find_game_dat_path()
                if not dat_path:
                    self.send_bytes(b"Not Found", "text/plain; charset=utf-8", 404)
                    return
                entry_name = f"gfx/entity_{atlas_match.group(1)}.png"
                try:
                    with zipfile.ZipFile(dat_path, "r") as zf:
                        if entry_name not in zf.namelist():
                            self.send_bytes(b"Not Found", "text/plain; charset=utf-8", 404)
                            return
                        png_bytes = zf.read(entry_name)
                    self.send_response(200)
                    self.send_header("Content-Type", "image/png")
                    self.send_header("Content-Length", str(len(png_bytes)))
                    self.send_header("Cache-Control", "public, max-age=86400")
                    self.send_header("Access-Control-Allow-Origin", "*")
                    self.end_headers()
                    self.wfile.write(png_bytes)
                except Exception as exc:
                    self.send_json({"ok": False, "error": str(exc)}, status=500)
                return

            if path == "/api/log":
                dumps = []
                sig = ""
                ticks = ""
                size = 0
                iso = ""
                if os.path.isfile(log_path):
                    sig, ticks, size, iso = file_signature(log_path)
                    since = query.get("since", [""])[0]
                    if since and since == sig:
                        self.send_json(
                            {
                                "ok": True,
                                "unchanged": True,
                                "directMode": True,
                                "cached": False,
                                "logPath": log_path,
                                "lastWriteTimeTicks": ticks,
                                "fileSignature": sig,
                            }
                        )
                        return
                    try:
                        with open(log_path, "r", encoding="utf-8", errors="replace") as f:
                            html = f.read()
                        dumps = extract_dumps(html)
                    except Exception as exc:
                        self.send_json({"ok": False, "error": str(exc)}, status=500)
                        return

                if dumps:
                    save_last_dumps(dumps)
                    self.send_json(
                        {
                            "ok": True,
                            "unchanged": False,
                            "directMode": True,
                            "cached": False,
                            "sourceName": "Steam Deck",
                            "activeSource": "Steam Deck (Direct)",
                            "logPath": log_path,
                            "lastWriteTimeTicks": ticks,
                            "fileSignature": sig,
                            "lastWriteTimeUtc": iso,
                            "size": size,
                            "dumpCount": len(dumps),
                            "dumps": dumps,
                        }
                    )
                    return

                # Fallback to last cached roster so the screen is NEVER blank before the first F5!
                saved_at, cached_dumps = load_last_dumps()
                if cached_dumps:
                    cached_sig = f"cached:{saved_at}"
                    since = query.get("since", [""])[0]
                    if since and since == cached_sig:
                        self.send_json(
                            {
                                "ok": True,
                                "unchanged": True,
                                "directMode": True,
                                "cached": True,
                                "logPath": log_path,
                                "fileSignature": cached_sig,
                            }
                        )
                        return
                    self.send_json(
                        {
                            "ok": True,
                            "unchanged": False,
                            "directMode": True,
                            "cached": True,
                            "sourceName": "Steam Deck",
                            "activeSource": "Steam Deck (Cached)",
                            "logPath": log_path,
                            "lastWriteTimeTicks": ticks,
                            "fileSignature": cached_sig,
                            "lastWriteTimeUtc": saved_at,
                            "size": size,
                            "dumpCount": len(cached_dumps),
                            "dumps": cached_dumps,
                        }
                    )
                    return

                self.send_json(
                    {
                        "ok": False,
                        "error": "No roster dump yet — press F5 in Battle Brothers",
                        "directMode": True,
                        "cached": False,
                        "logPath": log_path,
                        "sourceName": "Steam Deck",
                        "activeSource": "Steam Deck",
                        "dumps": [],
                    }
                )
                return

            if path == "/api/state":
                if os.path.isfile(STATE_PATH):
                    with open(STATE_PATH, "rb") as f:
                        self.send_bytes(f.read(), "application/json; charset=utf-8")
                else:
                    self.send_json({"lockedBuilds": {}, "notes": {}, "manualBros": []})
                return

            # Static files
            rel = "index.html" if path in ("/", "") else path.lstrip("/")
            full = os.path.realpath(os.path.join(ROOT_DIR, rel))
            if not full.startswith(os.path.realpath(ROOT_DIR)):
                self.send_bytes(b"Forbidden", "text/plain; charset=utf-8", 403)
                return
            if not os.path.isfile(full):
                self.send_bytes(b"Not Found", "text/plain; charset=utf-8", 404)
                return
            ext = os.path.splitext(full)[1].lower()
            ctype = MIME_MAP.get(ext) or mimetypes.guess_type(full)[0] or "application/octet-stream"
            with open(full, "rb") as f:
                self.send_bytes(f.read(), ctype)

        def do_POST(self):
            parsed = urllib.parse.urlparse(self.path)
            path = urllib.parse.unquote(parsed.path)
            if path == "/api/sync-app":
                sync_app_from_pc(relay_urls, relay_state)
                self.send_json({"ok": True, "appSync": relay_state.get("appSync", "")})
                return
            if path == "/api/state":
                length = int(self.headers.get("Content-Length", "0") or "0")
                body = self.rfile.read(min(length, 10_485_760))
                try:
                    json.loads(body.decode("utf-8"))
                except Exception as exc:
                    self.send_json({"ok": False, "error": str(exc)}, status=400)
                    return
                os.makedirs(DATA_DIR, exist_ok=True)
                with open(STATE_PATH, "wb") as f:
                    f.write(body)
                self.send_json({"ok": True})
                return
            self.send_bytes(b"Not Found", "text/plain; charset=utf-8", 404)

    return Handler


def relay_watcher_loop(log_path_ref, relay_urls, pin, relay_state, stop_event):
    last_pushed_raw = ""
    last_sig = ""
    while not stop_event.is_set():
        try:
            log_path = find_log_path(log_path_ref["path"])
            if os.path.isfile(log_path):
                sig, _, _, _ = file_signature(log_path)
                if sig != last_sig or (not last_pushed_raw):
                    last_sig = sig
                    with open(log_path, "r", encoding="utf-8", errors="replace") as f:
                        html = f.read()
                    dumps = extract_dumps(html)
                    if not dumps:
                        relay_state["status"] = "waiting_for_f5 (showing cached roster if available)"
                        relay_state["time"] = datetime.now(timezone.utc).isoformat()
                    else:
                        save_last_dumps(dumps)
                        latest = dumps[-1]
                        if latest["rawText"] != last_pushed_raw:
                            payload = json.dumps(
                                {
                                    "source": "Steam Deck",
                                    "day": latest["day"],
                                    "reportedCount": latest["reportedCount"],
                                    "timestamp": latest["timestamp"],
                                    "pushedAtUtc": datetime.now(timezone.utc).isoformat(),
                                    "rawText": latest["rawText"],
                                }
                            ).encode("utf-8")
                            headers = {"Content-Type": "application/json"}
                            if pin:
                                headers["X-BB-Pin"] = pin
                            pushed = False
                            last_err = ""
                            for base in relay_urls:
                                url = base.rstrip("/") + "/api/push-dump"
                                try:
                                    req = urllib.request.Request(
                                        url,
                                        data=payload,
                                        headers=headers,
                                        method="POST",
                                    )
                                    with urllib.request.urlopen(req, timeout=5) as resp:
                                        if 200 <= resp.status < 300:
                                            last_pushed_raw = latest["rawText"]
                                            relay_state["status"] = f"pushed Day {latest['day']} ({latest['reportedCount']} bros) -> {base}"
                                            relay_state["error"] = ""
                                            relay_state["time"] = datetime.now(timezone.utc).isoformat()
                                            print(f"[Relay] {relay_state['status']}", flush=True)
                                            pushed = True
                                            break
                                except Exception as exc:
                                    last_err = f"{base}: {exc}"
                                    print(f"[Relay] Failed {last_err}", flush=True)
                                    continue
                            if not pushed:
                                relay_state["status"] = "relay_failed"
                                relay_state["error"] = last_err
                                relay_state["time"] = datetime.now(timezone.utc).isoformat()
        except Exception as exc:
            relay_state["error"] = str(exc)
            print(f"[Relay] Loop error: {exc}", flush=True)
        stop_event.wait(3.0)


def game_watcher_loop(stop_event, server):
    # Give Battle Brothers generous time to launch via Proton on Steam Deck
    if stop_event.wait(60.0):
        return
    missed = 0
    while not stop_event.is_set():
        try:
            r1 = subprocess.run(["pgrep", "-fi", "BattleBrothers"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            r2 = subprocess.run(["pgrep", "-f", "AppId=365360"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            if r1.returncode == 0 or r2.returncode == 0:
                missed = 0
            else:
                missed += 1
                if missed >= 6:  # ~30s after game exits
                    print("[Deck Advisor] Battle Brothers closed — shutting down cleanly.", flush=True)
                    stop_event.set()
                    threading.Thread(target=server.shutdown, daemon=True).start()
                    return
        except Exception:
            return
        stop_event.wait(5.0)


def main():
    parser = argparse.ArgumentParser(description="Battle Brothers Build Advisor — Steam Deck Server")
    parser.add_argument("--port", type=int, default=8766)
    parser.add_argument("--log-path", type=str, default=None)
    parser.add_argument("--watch-game", action="store_true", help="Exit ~30s after Battle Brothers closes")
    args = parser.parse_args()

    os.makedirs(DATA_DIR, exist_ok=True)
    log_path_ref = {"path": args.log_path}
    relay_state = {"status": "starting", "time": "", "error": "", "appSync": "pending"}
    config = load_config()
    relay_urls = config.get("pcRelayUrls", [])

    server = ThreadingHTTPServer(("0.0.0.0", args.port), make_handler(log_path_ref, args.port, relay_state, relay_urls))
    stop_event = threading.Event()

    detected = find_log_path(args.log_path)
    print(f"Battle Brothers Build Advisor (Steam Deck) listening on 0.0.0.0:{args.port}", flush=True)
    for u in get_lan_urls(args.port):
        print(f"  Phone URL: {u}", flush=True)
    print(f"  log.html:  {detected} (exists={os.path.isfile(detected)})", flush=True)
    if relay_urls:
        relay_pin = str(config.get("pin", "")).strip()
        print(f"  PC Relay:  {', '.join(relay_urls)}", flush=True)
        threading.Thread(target=sync_app_from_pc, args=(relay_urls, relay_state), daemon=True).start()
        threading.Thread(target=relay_watcher_loop, args=(log_path_ref, relay_urls, relay_pin, relay_state, stop_event), daemon=True).start()

    if args.watch_game:
        threading.Thread(target=game_watcher_loop, args=(stop_event, server), daemon=True).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        stop_event.set()
        server.server_close()


if __name__ == "__main__":
    main()
