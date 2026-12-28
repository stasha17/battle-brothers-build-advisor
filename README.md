# Battle Brothers Build Advisor

![Battle Brothers Build Advisor](docs/hero-banner-v2.png)

A zero-dependency web app, installable Android PWA, and live second-screen companion for **Battle Brothers** — styled as **The Mercenary Guild Hall**. View your brothers' **real 1:1 in-game bust portraits** (with a live **Helmet: ON / OFF** toggle) pulled straight from your own legal game files, and evaluate every mercenary's Level 11 stat projection, potential tier, permanent injuries, and perk progression across **13 Build Modes** and **21 Archetypes** — crowned by bespoke heraldic SVG crests crediting the YouTube and `r/BattleBrothers` build masters who inspired them.

- **Live Web Demo (GitHub Pages — Paste / Tryout + Local `data_001.dat` Portrait Loader):** `https://stasha17.github.io/battle-brothers-build-advisor/`
- **Companion Mod (Required for Live `F5` Sync & Real Portraits):** **[Roster Log Exporter (`mod_roster_dump` v1.1.1+) on Nexus Mods](https://www.nexusmods.com/battlebrothers/mods/1382)** *(requires [Modern Hooks v0.7.0+](https://www.nexusmods.com/battlebrothers/mods/681); Paste & Manual Tryout modes work with zero mods)*

---

## Screenshots

### The Mercenary Guild Hall — Real In-Game Portraits, Company Logo & Build Master Verdict Contract
![The Mercenary Guild Hall](docs/screenshot-guild-hall-v2.jpg)

### Build Masters & Credits Hall of Fame (13 Custom Heraldic Crests)
![Build Masters Hall of Fame](docs/screenshot-masters.png)

### Mobile / Tablet Second-Screen Companion
<p align="center">
  <img src="docs/screenshot-mobile.png" alt="Mobile Second-Screen Companion" width="320" />
</p>

---

## Features

- **The Mercenary Guild Hall UI:**
  - **Visual Portrait Roster Cards:** Every bro in the sidebar displays his real painted bust, tier-colored border glow, role badge, key projected stats, and injury/status tags.
  - **Collectible Tier Hero Card:** Gilded tier crown (`S`–`D`), warm torchlit portrait stage, live **🪖 Helmet: ON / OFF** toggle (revealing hair, beard, and scars underneath), traits/injuries, and a crisp 2-column Level 11 stat ledger.
  - **Build Master's Official Verdict Contract:** Aged-vellum contract crowned by an oversized **`94px` Creator Heraldic Crest**, embossed watermark, crimson wax seal, threshold checks, direct **Watch / Read Guide ↗** CTA, and Lock button.
  - **#2 Alternative Stamped Mini-Contract & One-Tap Master Dock:** Switch between all 13 Build Modes in a single tap.
  - **Connected Horizontal Perk Progression Timeline:** Visual Lvl 2–11 track (red `OFF-PLAN`, green `PICKED`, glowing amber `PICK NOW`) paired with a collapsible full 9-column stat projection table.
  - **Mercenary Company Logo Nameplate (`mod_roster_dump v1.1.2+`):** Automatically pulls your company name and campaign origin into the topbar in forged *Battle Brothers* logo lettering (`Cinzel`, tall initials, engraved spear-rule, matched to every skin).
  - **Real 1:1 In-Game Bro Portraits (`mod_roster_dump v1.1.1+`):** Automatic on PC & Steam Deck live servers, plus a 100% local browser `data_001.dat` loader for GitHub Pages users (with stylized SVG fallback medallions when unconfigured).
- **13 Grouped Build Modes & 21 Archetypes:**
  - **Meta Compilations:** YouTube Meta (17), Reddit Meta (13), All Builds Combined (21)
  - **YouTube Build Masters:** Daddy Dont Miss (strict 8-build Attack/Defense framework), Klevinduck (9), FeedingFriendly (12), CarveaHole (9), FilthyRobot (8), Deducter (10), Slurgi (9)
  - **Reddit Community (`r/BattleBrothers`):** Top Builds (10), SomeWeirdSins / Sins' Sheet (10), Cult Classics (8)
- **Custom Heraldic SVG Crests:** Original, dependency-free medieval shield emblems that morph the topbar crest, crown every Verdict Contract, stamp every `#2 Alternative` banner, power the One-Tap Master Dock, and populate the **🏆 Build Masters & Credits** Hall of Fame modal.
- **Strict 4-Part Evaluation Framework:**
  1. Primary Role (`Attack` vs `Defense` + Golden Rule)
  2. Level 11 Stat Projection *(Before Gifted)* with exact flat trait modifiers and permanent injury `%` multipliers
  3. `#1 Best Build` + `#2 Alternative` + `Compare All Builds`
  4. Perk Progression (2-pass matching, prominent red-hazed `OFF-PLAN` rows, high-visibility `✓ Picked` vs `(not picked)` alternates) & Stat Leveling
- **Permanent Injuries & Water Skin Preview:** Accurate `%` multipliers for all 11 official permanent injuries (e.g., *Broken Elbow Joint*, *Partly Collapsed Lung*, *Missing Finger*, *Brain Damage*) plus a 1-click **`🧪 Water Skin`** preview toggle.
- **Bro Potential Tiers (`S / A / B / C / D`):** Calibrated across 5 tracks (Melee Frontline, Tank, Ranged DPS, Init Assassin, Bannerman) with `Keepers (S/A)` filtering and sorting.
- **6 One-Click Equipment Skins:** Switch instantly between **Dark Iron**, **Bloody Armor**, **Old Mace**, **Rusty Flail**, **New Steel**, and **Campaign Parchment** (warm aged vellum & sepia ink).
- **Offline-Ready PWA & Steam Deck Companion:** Works on desktop, tablet, and phone (with optional Steam Deck `F5` relay over Wi-Fi or offline hotspot mode).

---

## Real In-Game Bro Portraits — How It Works & Legal / Copyright Statement

### How the Image Logic Works (All 3 Modes)
Instead of hosting or redistributing game art, the app reads your brother's exact paper-doll layers from **your own local copy of Battle Brothers**:

1. **Mod Exporter (`mod_roster_dump` v1.1.1+):** On every `F5` quicksave, the companion mod appends a tiny plain-text `Sprites` column to `log.html` listing each brother's active visual layer IDs (`socket`, `body`, `armor`, `surcoat`, armor attachments, `head`, tattoos, permanent injury scars, `beard`, `hair`, `helmet`, plus `:h` markers for hair/beard hidden under a helmet so the **Helmet: ON / OFF** toggle works cleanly). Zero images are written into your save or log.
2. **PC Live Server (`server.ps1`):** Reads Battle Brothers' binary `.brush` v17 metadata and `gfx/entity_0..7.png` sprite sheets straight out of your local `Battle Brothers\data\data_001.dat` archive at runtime, flips each atlas slice from OpenGL texture orientation, composites a crisp `140×164` transparent PNG, and caches it strictly locally in gitignored `data/portrait-cache/` via PIN-protected `GET /api/portrait`.
3. **Steam Deck Server (`deck_server.py`):** Zero-dependency Python 3 stdlib parses the brush index and streams the sprite sheets straight from the Steam Deck's local `data_001.dat`, compositing each bust on an offscreen `<canvas>` inside your phone's browser.
4. **GitHub Pages / Browser-Only (`stasha17.github.io`):** Click **🪖 Portraits** in the topbar and select your own `Battle Brothers\data\data_001.dat` file once. Pure client-side JavaScript reads only the 8 entity brushes and sprite sheets using `File.slice()` + native `DecompressionStream('deflate-raw')` **100% locally inside your browser** (zero uploads, nothing leaves your computer) and caches them in `IndexedDB`. Without game files, the app displays original stylized SVG mercenary fallback medallions.

### Legal & Copyright Statement (Why This Is OK)
- **Zero Copyrighted Game Assets Distributed:** This repository, its releases, and the live GitHub Pages site contain **zero** Overhype Studios textures, `.png` sprites, `.brush` files, sounds, or game archives. `.gitignore` strictly excludes `data/` and `data/portrait-cache/`.
- **Bring-Your-Own-Game-Files Architecture:** Following long-established open-source game companion and engine reimplementation practices (such as *OpenMW*, *DevilutionX*, *OpenRCT2*, and *BB Sprite Editor*), game graphics are read **exclusively at runtime on the user's own device** from their own legally purchased copy of *Battle Brothers*. Nothing is re-hosted, redistributed, or uploaded to any server.
- **Unofficial, Non-Commercial Fan Utility:** Released free and open source under the MIT License. Not affiliated with, sponsored by, or endorsed by Overhype Studios. *Battle Brothers* is a trademark of Overhype Studios.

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
