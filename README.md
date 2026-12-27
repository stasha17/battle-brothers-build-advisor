# Battle Brothers Build Advisor

![Battle Brothers Build Advisor](docs/hero-banner-v2.png)

A zero-dependency web app, installable Android PWA, and live second-screen companion for **Battle Brothers**. Evaluate every mercenary's Level 11 stat projection, potential tier, permanent injuries, and perk progression across **13 Build Modes** and **21 Archetypes** — complete with bespoke heraldic SVG crests crediting the YouTube and `r/BattleBrothers` build masters who inspired them.

- **Live Web Demo (GitHub Pages — Paste & Tryout Mode):** `https://stasha17.github.io/battle-brothers-build-advisor/`
- **Companion Mod (Required for Live `F5` Sync):** **[Roster Log Exporter (`mod_roster_dump`) on Nexus Mods](https://www.nexusmods.com/battlebrothers/mods/1382)** *(requires [Modern Hooks v0.7.0+](https://www.nexusmods.com/battlebrothers/mods/681); Paste & Manual Tryout modes work with zero mods)*

---

## Screenshots

### Desktop 4-Part Evaluation & Stat Projection
![Desktop Evaluation View](docs/screenshot-desktop.png)

### Recommended Build Archetypes with Creator Crests
![Recommended Build Archetypes](docs/screenshot-desktop-builds.png)

### Build Masters & Credits Hall of Fame (13 Custom Heraldic Crests)
![Build Masters Hall of Fame](docs/screenshot-masters.png)

### Mobile / Tablet Second-Screen Companion
<p align="center">
  <img src="docs/screenshot-mobile.png" alt="Mobile Second-Screen Companion" width="320" />
</p>

---

## Features

- **13 Grouped Build Modes & 21 Archetypes:**
  - **Meta Compilations:** YouTube Meta (17), Reddit Meta (13), All Builds Combined (21)
  - **YouTube Build Masters:** Daddy Dont Miss (strict 8-build Attack/Defense framework), Klevinduck (9), FeedingFriendly (12), CarveaHole (9), FilthyRobot (8), Deducter (10), Slurgi (9)
  - **Reddit Community (`r/BattleBrothers`):** Top Builds (10), SomeWeirdSins / Sins' Sheet (10), Cult Classics (8)
- **Custom Heraldic SVG Crests:** Original, dependency-free medieval shield emblems that morph the topbar crest, power the Active Mode Credit Bar, badge every `#1` / `#2` build card, and populate the **🏆 Build Masters & Credits** Hall of Fame modal.
- **Strict 4-Part Evaluation Framework:**
  1. Primary Role (`Attack` vs `Defense` + Golden Rule)
  2. Level 11 Stat Projection *(Before Gifted)* with exact flat trait modifiers and permanent injury `%` multipliers
  3. `#1 Best Build` + `#2 Alternative` + `Compare All Builds`
  4. Perk Progression (2-pass matching, prominent `OFF-PLAN` rows, high-visibility `✓ Picked` vs `(not picked)` alternates) & Stat Leveling
- **Permanent Injuries & Water Skin Preview:** Accurate `%` multipliers for all 11 official permanent injuries (e.g., *Broken Elbow Joint*, *Partly Collapsed Lung*, *Missing Finger*, *Brain Damage*) plus a 1-click **`🧪 Preview w/ Water Skin`** toggle.
- **Bro Potential Tiers (`S / A / B / C / D`):** Calibrated across 5 tracks (Melee Frontline, Tank, Ranged DPS, Init Assassin, Bannerman) with `Keepers (S/A)` filtering and sorting.
- **6 One-Click Equipment Skins:** Switch instantly between **Dark Iron**, **Bloody Armor**, **Old Mace**, **Rusty Flail**, **New Steel**, and **Campaign Parchment** (warm aged vellum & sepia ink).
- **Offline-Ready PWA & Steam Deck Companion:** Works on desktop, tablet, and phone (with optional Steam Deck `F5` relay over Wi-Fi or offline hotspot mode).

---

## Quick Start

### Option 1: Zero-Install Web Mode (Paste / Tryout)
Open the live GitHub Pages URL (or double-click `index.html` locally). You can immediately:
- Add recruits manually with **`+ Tryout / Recruit`**, or
- Drag-and-drop / paste your `Documents\Battle Brothers\log.html` (generated automatically on `F5` quicksave by **[Roster Log Exporter](https://www.nexusmods.com/battlebrothers/mods/1382)**).

### Option 2: Windows PC Live `F5` Sync (+ Tablet / Phone on Home Wi-Fi)
1. Install **[Roster Log Exporter (`mod_roster_dump`)](https://www.nexusmods.com/battlebrothers/mods/1382)** and **[Modern Hooks](https://www.nexusmods.com/battlebrothers/mods/681)** in `Battle Brothers\data\`.
2. Run **`install-pc-autostart.bat`** *(recommended)* so `server.ps1` starts silently at Windows login (~0% idle CPU, ~30 MB RAM, single-instance safe, 0 AI tokens) — then just launch Battle Brothers normally from Steam and your bookmark/tablet/phone/Steam Deck relay are always ready. *(Remove anytime with `uninstall-pc-autostart.bat`, or launch on demand with `Battle Brothers AI Launcher.bat`, which skips launching the game if it's already open.)*
3. *(Optional, for phone/tablet on home Wi-Fi)* Double-click **`allow-tablet-firewall.bat`** once to allow inbound TCP port `8766` on your Private/Home network.
4. On your first visit, unlock using the 4-digit PIN stored locally in `data\pin.json` (auto-generated on first launch).

### Option 3: Optional Secure Android PWA (Tailscale HTTPS)
To install fullscreen on Android over HTTPS outside your home Wi-Fi:
1. Install [Tailscale](https://tailscale.com/) on your PC and phone/tablet.
2. Run **`enable-android-https.bat`** — it configures Tailscale Funnel on **port `8443`** (`-> http://127.0.0.1:8766`) so it won't conflict with any existing service on port `443`.
3. Copy `local-config.example.json` to **`data\local-config.json`** and add your own `tailscaleHttpsUrl` (plus optional `pcWifiIp`, `homeDeckIp`, `hotspotIp`, and custom `modsDir`).
4. Open your HTTPS URL on Android and tap **⬇ Install App** (or Menu → **Add to Home screen**).

### Option 4: Steam Deck Companion
1. While your PC server is running, open **Konsole** in Steam Deck Desktop Mode and run the one-line install command shown inside the app's **📱 Connect** modal (or copy `steamdeck/deck_server.py`).
2. Set Battle Brothers → **Properties → Launch Options** on Steam Deck to:
   ```text
   /home/deck/bb-bro-builder/launch-bb.sh %command%
   ```
3. When your PC is on, Steam Deck `F5` quicksaves relay straight to your PC and mobile app. When offline/traveling, connect directly to `http://<your-deck-ip>:8766/`.

---

## Steam Deck + Phone Offline Mode (Flights & Travel — Zero Internet)

Play *Battle Brothers* anywhere with live `F5` build recommendations on your phone—even in Airplane Mode with zero cell data or Wi-Fi. Your phone's hotspot simply creates a private local link between your phone and Steam Deck.

### Part 1 — One-Time Setup (While Online, ~3 Minutes)

1. **Install the Companion Mods on your Steam Deck**
   - Download **[Modern Hooks](https://www.nexusmods.com/battlebrothers/mods/681)** (`v0.7.0+`) and **[Roster Log Exporter (`mod_roster_dump`)](https://www.nexusmods.com/battlebrothers/mods/1382)**.
   - Drop both `.zip` files directly into your *Battle Brothers* `data` folder (**do NOT unzip**):
     - **Internal SSD:** `/home/deck/.local/share/Steam/steamapps/common/Battle Brothers/data/`
     - **SD Card:** `/run/media/<your-card>/steamapps/common/Battle Brothers/data/`

2. **Install the Build Advisor on your Steam Deck**
   - Switch to **Desktop Mode**, open **Konsole**, and run:
     ```bash
     git clone https://github.com/stasha17/battle-brothers-build-advisor.git ~/bb-bro-builder
     chmod +x ~/bb-bro-builder/steamdeck/launch-bb.sh
     ```
   - *(Already running the advisor on a Windows PC? You can use the 1-line installer from the app's **📱 Connect** modal instead—it also sets up automatic PC syncing whenever your PC is on.)*

3. **Add Steam Launch Options (Auto-Start & Battery-Safe Auto-Stop)**
   - In Steam, go to **Battle Brothers → Gear Icon → Properties → Launch Options** and paste:
     ```text
     /home/deck/bb-bro-builder/steamdeck/launch-bb.sh %command%
     ```
   - Whenever you launch *Battle Brothers*, the zero-dependency Python 3 server starts silently in the background on port `8766` and shuts itself down ~30 seconds after you exit the game to save battery.

### Part 2 — Playing 100% Offline (Airplane / Train / No Data)

1. **Bridge Your Phone & Steam Deck With Mobile Hotspot**
   - Turn on your phone's **Mobile Hotspot** *(this works even with Mobile Data OFF or in Airplane Mode with Wi-Fi/Hotspot re-enabled—no internet is used)*.
   - On your Steam Deck, connect to your phone's hotspot Wi-Fi.

2. **Find Your Steam Deck's Hotspot IP (5 Seconds)**
   - On your **phone:** open **Hotspot → Connected Devices** and note the IP shown for `steamdeck` (e.g., `10.x.x.x` or `192.168.x.x`).
   - *(Or on **Steam Deck:** **Settings → Internet** → select your hotspot → **IP Address**.)*

3. **Launch Battle Brothers & Open on Your Phone**
   - Start *Battle Brothers* on your Steam Deck and load your campaign.
   - In your phone's browser (Chrome / Safari), open:
     ```text
     http://<your-deck-ip>:8766/
     ```
     *(Use plain **`http://`**, not `https://`. On some phones `http://steamdeck.local:8766/` also works without looking up the IP!)*

4. **Press `F5` (Quicksave) to Sync Live**
   - Whenever you hire a recruit, level up a brother, pick perks, or take an injury, press **`F5`** (or make any normal save).
   - Within ~5 seconds, your phone refreshes automatically with updated Level 11 projections, perk plans, and potential tiers—**completely offline**.

### Offline Troubleshooting
- **"No roster loaded yet" on first open:** Press **`F5`** once in-game. After the first dump, the Deck caches your latest roster so future launches populate immediately.
- **Browser can't reach the page:** Make sure you used `http://` (not `https://`), included `:8766`, and that *Battle Brothers* is currently running on your Steam Deck.
- **Hotspot IP changed on a new trip:** Check **Hotspot → Connected Devices** on your phone for the new IP (or type it into the app's offline **Hotspot Deck** box).

---

## Security & Privacy Notes

- **PIN-Protected by Default:** A random 4-digit PIN is generated in `data\pin.json` on first run (never committed to Git). All API endpoints require `X-BB-Pin` (or `?pin=`) with retry delay and 30-second lockout after 5 failed attempts.
- **Strict Static Allowlist:** `server.ps1` blocks access to `.ps1`, `.bat`, `data/*`, `README.md`, and arbitrary files.
- **Keep `data/` Private:** `.gitignore` excludes `data/` so your PIN, campaign notes, saved rosters, and `data\local-config.json` (IPs / Tailscale URL) stay strictly on your machine.
- **Do Not Bundle Third-Party Mods:** This repository does **not** include game files or third-party mods — download `mod_roster_dump.zip` directly from [Nexus Mods](https://www.nexusmods.com/battlebrothers/mods/1382).

---

## Build Masters & Community Credits

Huge thanks to the *Battle Brothers* community whose public guides, spreadsheets, and winstreaks inspired these fan-curated build modes and original heraldic crests:

- **YouTube:** Daddy Dont Miss (`@DaddydontmissYT`), Klevinduck, FeedingFriendly (`@feediefood` + [Build Sheet](https://docs.google.com/spreadsheets/d/11vT3h3BPWoSoEz_8k66n7C59ICDq2sxoftMnRR2gjHY)), CarveaHole (`@CarveaHole`), FilthyRobot (`@FilthyRobotChannel`), Deducter (`@deducter`), Slurgi (`@theoriginalslurgi` / [15-Origin Winstreak](https://www.reddit.com/r/BattleBrothers/comments/1jtmzm5/))
- **`r/BattleBrothers`:** SomeWeirdSins (`u/WeWantEverything` / [Sins' BB Guide Sheet](https://www.reddit.com/r/BattleBrothers/comments/hlsl1u/sins_bb_guide_sheets/)), `u/Suitable-Bass-1279` (*Nimble-Brow*), `u/Boboddy9000` (*The Control Bro*), `u/The_UV_Catastrophe` (*Late-Game Spears*), `u/HildebertTheCraven` (*Swordlance / Shield Bros*), `u/GRAVEBEES` (*BF Gunner / 2H Axe Hybrid*), `u/Pallando07` (*Strategy Index*)

> *Note:* Build modes and scoring weights are **fan interpretations** of publicly shared guides and are not officially endorsed by these creators. If any creator would like their mode adjusted, renamed, or removed, please open an issue.

---

## Disclaimer & License

- **Unofficial Fan Project:** This is a free, open-source fan-made companion tool and is **not affiliated with or endorsed by Overhype Studios**. *Battle Brothers* is a trademark of Overhype Studios. No copyrighted game assets, icons, or code are included in this repository.
- **License:** [MIT License](LICENSE) — Copyright © 2026 `stasha17`.
