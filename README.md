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
2. Double-click **`Battle Brothers AI Launcher.bat`** to start the lightweight PowerShell server (`server.ps1` on port `8766`, zero admin required) and launch Battle Brothers.
   - *(Optional)* Run **`install-pc-autostart.bat`** to automatically start the advisor in the background whenever `BattleBrothers.exe` launches via Steam. *(Remove anytime with `uninstall-pc-autostart.bat`.)*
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
