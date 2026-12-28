/* Battle Brothers Build Advisor — Main UI Controller */
(function () {
  'use strict';

  const STORAGE_KEY = 'bb_bro_builder_state_v1';
  const PIN_STORAGE_KEY = 'bb_advisor_pin_v1';
  const DUMP_CACHE_KEY = 'bb_advisor_cached_dumps_v1';
  const HOTSPOT_IP_KEY = 'bb_advisor_hotspot_ip_v1';
  const QUICK_CONNECT_KEY = 'bb_advisor_quick_connect_v1';
  const SKIN_STORAGE_KEY = 'bb_advisor_skin_v1';
  const isHttp = window.location.protocol === 'http:' || window.location.protocol === 'https:';
  const isKnownStaticHost = /\.github\.io$/i.test(window.location.hostname || '');

  const SKINS = [
    { id: 'dark_iron', icon: '⚔', name: 'Dark Iron', subtitle: 'Forged iron & amber', themeColor: '#15120f', swatches: ['#161412', '#e09a3c', '#534537'] },
    { id: 'bloody_armor', icon: '🩸', name: 'Bloody Armor', subtitle: 'Scarred plate & crimson', themeColor: '#171012', swatches: ['#171012', '#cc3a3a', '#692e33'] },
    { id: 'old_mace', icon: '🔨', name: 'Old Mace', subtitle: 'Hammered bronze & oak', themeColor: '#1c150f', swatches: ['#1c150f', '#c9923e', '#6e5334'] },
    { id: 'rusty_flail', icon: '⛓', name: 'Rusty Flail', subtitle: 'Oxidized rust & ember', themeColor: '#1e130e', swatches: ['#1e130e', '#d96a2b', '#52b5a4'] },
    { id: 'new_steel', icon: '🛡', name: 'New Steel', subtitle: 'Polished plate & cobalt', themeColor: '#151c24', swatches: ['#151c24', '#6daee8', '#4e637d'] },
    { id: 'parchment', icon: '📜', name: 'Campaign Parchment', subtitle: 'Aged vellum & sepia ink', themeColor: '#dfd0b2', swatches: ['#f4ebd8', '#9e2c22', '#927750'] }
  ];
  const SKINS_BY_ID = {};
  SKINS.forEach((sk) => { SKINS_BY_ID[sk.id] = sk; });

  function resolveModeId(raw) {
    const map = (window.BB_DATA && window.BB_DATA.MODES_BY_ID) || {};
    if (raw === 'expanded') return 'youtube_meta';
    if (raw && map[raw]) return raw;
    return 'youtube_meta';
  }

  function getActiveMode() {
    const map = (window.BB_DATA && window.BB_DATA.MODES_BY_ID) || {};
    return map[resolveModeId(state.buildPack)] || map.youtube_meta || {
      id: 'youtube_meta',
      name: 'YouTube Meta (All Creators)',
      shortName: 'YouTube Meta',
      handle: '7 YouTube Masters',
      groupLabel: 'Meta Compilations',
      platform: 'meta',
      crestId: 'youtube_meta',
      accent: '#e04838',
      tagline: 'Curated best-of lineup across top Battle Brothers YouTube build masters.',
      philosophy: '',
      links: [],
      buildIds: (window.BB_DATA && window.BB_DATA.BUILDS ? window.BB_DATA.BUILDS.map((b) => b.id) : []),
      bias: {}
    };
  }

  const state = {
    serverOnline: false,
    logPath: 'log.html',
    lastFileSignature: '',
    autoSyncTimer: null,
    dumps: [],
    activeDumpIndex: -1,
    manualBros: [],
    selectedBroId: null,
    previewBuildId: null, // Which build is currently displayed in Section 4 (defaults to locked or #1)
    showCompareAll: false,
    filter: 'all',
    buildFilter: null,
    buildPack: 'youtube_meta', // Any id from BB_DATA.MODES_BY_ID
    skin: 'dark_iron',
    search: '',
    sort: 'order',
    respectPerks: true,
    showHelmet: true,
    showFullStats: false,
    waterSkinPreviewIds: {}, // ephemeral broId -> bool (preview permanent injury cured)
    updatedBroIds: {}, // broId -> reason string (e.g. 'LVL UP', 'NEW', '+PP')
    sourceMode: 'auto', // 'auto' | 'deck'
    deckUrl: '',
    hotspotIp: '',
    quickConnect: { pcWifiIp: '', homeDeckIp: '', hotspotIp: '' },
    staticWebMode: isKnownStaticHost,
    activeSourceLabel: 'PC',
    healthInfo: null,
    pin: '',
    authLocked: false,
    directMode: false,
    // Persisted user overrides
    lockedBuilds: {}, // broId -> buildId
    notes: {}         // broId -> string
  };

  let deferredInstallPrompt = null;

  let toastTimer = null;
  let saveStateTimer = null;

  const $ = (id) => document.getElementById(id);

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmtNum(n) {
    return Number.isInteger(n) ? String(n) : n.toFixed(1);
  }

  function renderStars(count) {
    const c = Math.max(0, Math.min(3, count || 0));
    return `<span class="stars">${'★'.repeat(c)}</span><span class="stars-empty">${'☆'.repeat(3 - c)}</span>`;
  }

  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  // ==================== PERSISTENCE & PIN AUTH ====================
  function loadLocalState() {
    try {
      state.pin = localStorage.getItem(PIN_STORAGE_KEY) || '';
    } catch (_) { state.pin = ''; }
    try {
      const savedQc = localStorage.getItem(QUICK_CONNECT_KEY);
      if (savedQc) {
        const qObj = JSON.parse(savedQc);
        if (qObj && typeof qObj === 'object') {
          state.quickConnect = {
            pcWifiIp: String(qObj.pcWifiIp || '').trim(),
            homeDeckIp: String(qObj.homeDeckIp || '').trim(),
            hotspotIp: String(qObj.hotspotIp || '').trim()
          };
          if (!state.hotspotIp && state.quickConnect.hotspotIp) {
            state.hotspotIp = state.quickConnect.hotspotIp;
          }
        }
      }
    } catch (_) { /* ignore */ }
    try {
      const savedHip = localStorage.getItem(HOTSPOT_IP_KEY);
      if (savedHip && savedHip.trim()) state.hotspotIp = savedHip.trim();
    } catch (_) { /* ignore */ }
    try {
      const savedSkin = localStorage.getItem(SKIN_STORAGE_KEY);
      if (savedSkin && SKINS_BY_ID[savedSkin]) state.skin = savedSkin;
    } catch (_) { /* ignore */ }
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.lockedBuilds) state.lockedBuilds = parsed.lockedBuilds;
        if (parsed.notes) state.notes = parsed.notes;
        if (parsed.buildPack) state.buildPack = resolveModeId(parsed.buildPack);
        if (parsed.skin && SKINS_BY_ID[parsed.skin] && !localStorage.getItem(SKIN_STORAGE_KEY)) state.skin = parsed.skin;
        if (parsed.sourceMode === 'deck' || parsed.sourceMode === 'auto') state.sourceMode = parsed.sourceMode;
        if (typeof parsed.deckUrl === 'string') state.deckUrl = parsed.deckUrl;
        if (Array.isArray(parsed.manualBros)) state.manualBros = parsed.manualBros;
      }
    } catch (_) { /* ignore */ }
  }

  function savePin(pinVal) {
    state.pin = String(pinVal || '').trim();
    try {
      if (state.pin) localStorage.setItem(PIN_STORAGE_KEY, state.pin);
      else localStorage.removeItem(PIN_STORAGE_KEY);
    } catch (_) { /* ignore */ }
  }

  function showPinLock(message) {
    state.authLocked = true;
    clearInterval(state.autoSyncTimer);
    const ov = $('pinLockOverlay');
    const err = $('pinError');
    const inp = $('pinInput');
    if (err) err.textContent = message || '';
    if (ov) ov.classList.remove('hidden');
    if (inp) {
      inp.value = '';
      setTimeout(() => inp.focus(), 60);
    }
    updateSyncBadge(false, 'PIN Locked');
  }

  function hidePinLock() {
    state.authLocked = false;
    const ov = $('pinLockOverlay');
    const err = $('pinError');
    if (err) err.textContent = '';
    if (ov) ov.classList.add('hidden');
  }

  function apiFetch(path, options) {
    const opts = Object.assign({}, options || {});
    const headers = Object.assign({}, opts.headers || {});
    if (state.pin) headers['X-BB-Pin'] = state.pin;
    opts.headers = headers;
    opts.cache = 'no-store';
    const timeoutMs = opts.timeoutMs || 5000;
    delete opts.timeoutMs;
    if (!opts.signal && typeof AbortController !== 'undefined') {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      opts.signal = ctrl.signal;
      return fetch(getApiBase() + path, opts).finally(() => clearTimeout(timer));
    }
    return fetch(getApiBase() + path, opts);
  }

  function saveState() {
    const payload = {
      lockedBuilds: state.lockedBuilds,
      notes: state.notes,
      buildPack: state.buildPack,
      skin: state.skin,
      sourceMode: state.sourceMode,
      deckUrl: state.deckUrl,
      manualBros: state.manualBros
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (_) { /* ignore */ }

    if (state.serverOnline && isHttp && !state.authLocked) {
      clearTimeout(saveStateTimer);
      saveStateTimer = setTimeout(() => {
        apiFetch('/api/state', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        }).catch(() => {});
      }, 300);
    }
  }

  function getApiBase() {
    if (state.sourceMode === 'deck' && state.deckUrl) {
      return state.deckUrl.replace(/\/+$/, '');
    }
    return '';
  }

  function renderConnectUrls() {
    const box = $('connectUrlsBox');
    if (!box) return;
    const h = state.healthInfo || {};
    const rows = [];
    if (h.tailscaleHttpsUrl) {
      rows.push({ label: 'Android PWA (Tailscale HTTPS)', url: h.tailscaleHttpsUrl });
    }
    (h.lanUrls || []).forEach((u) => {
      const isTs = /^https?:\/\/100\./.test(u);
      rows.push({ label: isTs ? 'Tailscale HTTP' : 'Home Wi-Fi (Tablet / Phone)', url: u });
    });
    if (rows.length === 0) {
      rows.push({ label: 'Current Host', url: window.location.origin + '/' });
    }

    box.innerHTML = rows.map((r, i) => `
      <div class="copy-row">
        <span class="muted" style="font-size:11px; white-space:nowrap;">${esc(r.label)}:</span>
        <code id="connUrl_${i}" class="copy-code">${esc(r.url)}</code>
        <button class="btn btn-sm" data-copy-target="connUrl_${i}">Copy</button>
      </div>
    `).join('');

    const primaryWifi = (h.lanUrls || []).find((u) => /^http:\/\/192\.168\./.test(u))
      || (h.lanUrls || [])[0]
      || window.location.origin + '/';
    const cleanBase = primaryWifi.replace(/\/+$/, '');
    const cmdEl = $('deckInstallCmd');
    if (cmdEl) {
      const pinQuery = state.pin ? `?pin=${encodeURIComponent(state.pin)}` : '';
      cmdEl.textContent = `curl -s "${cleanBase}/deck-install.sh${pinQuery}" | bash`;
    }
    const updEl = $('deckUpdateCmd');
    if (updEl) {
      const pinQuery = state.pin ? `?pin=${encodeURIComponent(state.pin)}` : '';
      updEl.textContent = `curl -s "${cleanBase}/deck-update.sh${pinQuery}" | bash`;
    }

    wireCopyButtons(box);
  }

  function wireCopyButtons(root) {
    (root || document).querySelectorAll('[data-copy-target]').forEach((btn) => {
      if (btn.dataset.copyWired) return;
      btn.dataset.copyWired = '1';
      btn.addEventListener('click', () => {
        const target = $(btn.getAttribute('data-copy-target'));
        if (!target) return;
        const txt = target.textContent.trim();
        navigator.clipboard.writeText(txt).then(
          () => showToast('Copied to clipboard!'),
          () => showToast('Copy manually: ' + txt)
        );
      });
    });
  }

  function saveQuickConnect(qc) {
    if (!qc || typeof qc !== 'object') return;
    state.quickConnect = {
      pcWifiIp: String(qc.pcWifiIp || state.quickConnect.pcWifiIp || '').trim(),
      homeDeckIp: String(qc.homeDeckIp || state.quickConnect.homeDeckIp || '').trim(),
      hotspotIp: String(qc.hotspotIp || state.quickConnect.hotspotIp || '').trim()
    };
    if (!state.hotspotIp && state.quickConnect.hotspotIp) {
      state.hotspotIp = state.quickConnect.hotspotIp;
    }
    try {
      localStorage.setItem(QUICK_CONNECT_KEY, JSON.stringify(state.quickConnect));
    } catch (_) { /* ignore */ }
    applyQuickConnectButtons();
  }

  function applyQuickConnectButtons() {
    const btnPcWifi = $('btnOpenPcWifi');
    const btnHomeDeck = $('btnOpenHomeDeck');
    const hotspotInp = $('offlineHotspotIp');
    const qc = state.quickConnect || {};
    if (btnPcWifi) {
      if (qc.pcWifiIp) {
        btnPcWifi.textContent = `PC Wi-Fi (${qc.pcWifiIp})`;
        btnPcWifi.classList.remove('hidden');
      } else {
        btnPcWifi.classList.add('hidden');
      }
    }
    if (btnHomeDeck) {
      if (qc.homeDeckIp) {
        btnHomeDeck.textContent = `Home Deck (${qc.homeDeckIp})`;
        btnHomeDeck.classList.remove('hidden');
      } else {
        btnHomeDeck.classList.add('hidden');
      }
    }
    if (hotspotInp && document.activeElement !== hotspotInp) {
      hotspotInp.value = state.hotspotIp || qc.hotspotIp || '';
    }
  }

  function enterStaticWebMode() {
    state.staticWebMode = true;
    state.serverOnline = false;
    clearInterval(state.autoSyncTimer);
    hideOfflineBanner();
    updateSyncBadge(false, '🌐 Web Mode (Paste / Tryout)', 'cached');
    if (window.BB_PORTRAITS) {
      window.BB_PORTRAITS.configure({ apiFetch, portraitMode: 'none', portraitsAvailable: false });
      updatePortraitStatusUI();
    }
  }

  async function loadServerHealth() {
    if (!isHttp || state.staticWebMode) return;
    try {
      const res = await apiFetch('/api/health');
      if (res.status === 404) {
        enterStaticWebMode();
        return;
      }
      if (!res.ok) return;
      const data = await res.json();
      state.healthInfo = data;
      if (data && data.quickConnect) {
        saveQuickConnect(data.quickConnect);
      }
      if (window.BB_PORTRAITS) {
        window.BB_PORTRAITS.configure({
          apiFetch,
          portraitMode: data && data.portraitMode,
          portraitsAvailable: !!(data && data.portraitsAvailable)
        });
        updatePortraitStatusUI();
        hydrateVisiblePortraits();
      }
      const urls = Array.isArray(data && data.lanUrls) ? data.lanUrls : [];
      const hideIp = /(?:^|[?&])hideip=1(?:&|$)/i.test(window.location.search || '');
      if (hideIp) {
        $('tabletUrlText').textContent = 'Connect';
      } else if (urls.length > 0) {
        const shortLabel = urls[0].replace(/^https?:\/\//i, '').replace(/\/$/, '');
        $('tabletUrlText').textContent = shortLabel;
      } else if (data && data.sourceName) {
        $('tabletUrlText').textContent = data.sourceName;
      }
      renderConnectUrls();
    } catch (_) {
      renderConnectUrls();
    }
  }

  async function loadServerState() {
    if (!isHttp) return;
    try {
      const res = await apiFetch('/api/state');
      if (res.status === 401) {
        showPinLock('Session locked — enter your 4-digit PIN.');
        return;
      }
      if (!res.ok) return;
      const data = await res.json();
      if (data && typeof data === 'object') {
        state.lockedBuilds = Object.assign({}, state.lockedBuilds, data.lockedBuilds || {});
        state.notes = Object.assign({}, state.notes, data.notes || {});
        if (data.buildPack && !localStorage.getItem(STORAGE_KEY)) {
          state.buildPack = resolveModeId(data.buildPack);
        }
        if (Array.isArray(data.manualBros) && data.manualBros.length) {
          // Merge by id without dupes
          const seen = new Set(state.manualBros.map((b) => b.id));
          data.manualBros.forEach((mb) => {
            if (!seen.has(mb.id)) state.manualBros.push(mb);
          });
        }
      }
    } catch (_) { /* ignore */ }
  }

  // ==================== LIVE SERVER SYNC ====================
  function saveCachedDumps(rawDumpItems) {
    if (!Array.isArray(rawDumpItems) || rawDumpItems.length === 0) return;
    try {
      const payload = {
        savedAtUtc: new Date().toISOString(),
        dumps: rawDumpItems.slice(-6)
      };
      localStorage.setItem(DUMP_CACHE_KEY, JSON.stringify(payload));
    } catch (_) { /* ignore */ }
  }

  function restoreCachedDumps() {
    try {
      const raw = localStorage.getItem(DUMP_CACHE_KEY);
      if (!raw) return false;
      const obj = JSON.parse(raw);
      const list = Array.isArray(obj && obj.dumps) ? obj.dumps : [];
      if (list.length === 0) return false;
      const parsed = [];
      list.forEach((d, idx) => {
        const dump = window.BB_PARSER.parseDumpBlock(d.rawText, {
          index: idx,
          day: d.day,
          reportedCount: d.reportedCount,
          timestamp: d.timestamp
        });
        dump.source = d.source || 'Cached';
        if (dump.bros.length > 0) parsed.push(dump);
      });
      if (parsed.length === 0) return false;
      state.dumps = parsed;
      state.activeDumpIndex = parsed.length - 1;
      updateDumpSelector();
      return true;
    } catch (_) {
      return false;
    }
  }

  function showOfflineBanner() {
    const b = $('offlineDeckBanner');
    if (!b || state.directMode || state.staticWebMode) return;
    applyQuickConnectButtons();
    b.classList.remove('hidden');
  }

  function hideOfflineBanner() {
    const b = $('offlineDeckBanner');
    if (b) b.classList.add('hidden');
  }

  function updateSyncBadge(online, label, mode) {
    state.serverOnline = online;
    const badge = $('syncBadge');
    const txt = $('syncText');
    const cls = mode === 'cached' ? 'sync-cached' : (online ? 'sync-live' : 'sync-offline');
    badge.className = 'sync-badge ' + cls;
    txt.textContent = label;
  }

  function diffDumps(prevDump, nextDump) {
    const updated = {};
    if (!prevDump || !nextDump) return updated;
    const prevById = {};
    (prevDump.bros || []).forEach((b) => { prevById[b.id] = b; });
    (nextDump.bros || []).forEach((b) => {
      const old = prevById[b.id];
      if (!old) {
        updated[b.id] = 'NEW';
      } else if (b.level > old.level) {
        updated[b.id] = `LVL ${b.level}`;
      } else if (b.perkPts > old.perkPts) {
        updated[b.id] = `+${b.perkPts - old.perkPts} PP`;
      } else if ((b.perks || []).length !== (old.perks || []).length) {
        updated[b.id] = 'PERK';
      }
    });
    return updated;
  }

  async function syncFromServer(force) {
    if (!isHttp) {
      updateSyncBadge(false, 'Offline / Paste Mode');
      return false;
    }
    if (state.staticWebMode) {
      updateSyncBadge(false, '🌐 Web Mode (Paste / Tryout)', 'cached');
      return false;
    }
    try {
      const q = !force && state.lastFileSignature ? `?since=${encodeURIComponent(state.lastFileSignature)}` : '';
      const res = await apiFetch('/api/log' + q);
      if (res.status === 404) {
        enterStaticWebMode();
        return false;
      }
      if (res.status === 401 || res.status === 429) {
        const errData = await res.json().catch(() => ({}));
        if (state.pin && res.status === 401) savePin('');
        showPinLock(errData.error || 'Enter your 4-digit PIN to unlock.');
        return false;
      }
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (!data.ok) {
        if (data.directMode) state.directMode = true;
        if (state.dumps.length === 0) restoreCachedDumps();
        updateSyncBadge(false, data.error || 'log.html missing', 'cached');
        renderAll();
        return false;
      }
      if (data.directMode) {
        state.directMode = true;
        hideOfflineBanner();
      } else {
        state.directMode = false;
        hideOfflineBanner();
      }
      if (data.logPath) state.logPath = data.logPath;
      if (data.activeSource) state.activeSourceLabel = data.activeSource;

      const buildBadgeLabel = () => {
        if (data.directMode && data.cached) return '✈ Steam Deck (Cached · Hit F5)';
        if (data.directMode) return '✈ Live: Steam Deck (Direct)';
        if (data.cached) return `Live: ${state.activeSourceLabel}`;
        return `Live: ${state.activeSourceLabel}`;
      };

      if (data.unchanged && !force) {
        updateSyncBadge(true, buildBadgeLabel(), data.cached ? 'cached' : 'live');
        return true;
      }

      const nextSig = data.fileSignature || data.lastWriteTimeTicks || '';
      const prevDump = state.dumps.length > 0 ? state.dumps[state.dumps.length - 1] : null;
      state.lastFileSignature = nextSig;

      // Parse each raw block returned by server using BB_PARSER
      const parsedDumps = [];
      const rawCacheList = [];
      (data.dumps || []).forEach((d, idx) => {
        const dump = window.BB_PARSER.parseDumpBlock(d.rawText, {
          index: idx,
          day: d.day,
          reportedCount: d.reportedCount,
          timestamp: d.timestamp
        });
        dump.source = d.source || data.sourceName || 'PC';
        if (dump.source !== 'PC') {
          dump.label += ` • ${dump.source}`;
        }
        if (dump.bros.length > 0) {
          parsedDumps.push(dump);
          rawCacheList.push({
            day: d.day,
            reportedCount: d.reportedCount,
            timestamp: d.timestamp,
            source: dump.source,
            rawText: d.rawText
          });
        }
      });
      if (rawCacheList.length > 0 && !data.cached) {
        saveCachedDumps(rawCacheList);
      }

      const wasAtLatest = state.activeDumpIndex === -1 || state.activeDumpIndex === state.dumps.length - 1;
      const prevCount = state.dumps.length;
      state.dumps = parsedDumps;

      if (state.dumps.length > 0) {
        if (wasAtLatest || state.activeDumpIndex >= state.dumps.length) {
          state.activeDumpIndex = state.dumps.length - 1;
        }
        const latest = state.dumps[state.dumps.length - 1];
        if (prevDump && parsedDumps.length > prevCount) {
          const diffs = diffDumps(prevDump, latest);
          state.updatedBroIds = diffs;
          const diffCount = Object.keys(diffs).length;
          showToast(
            diffCount > 0
              ? `Synced ${latest.label} · ${diffCount} bro${diffCount === 1 ? '' : 's'} updated!`
              : `Synced ${latest.label}`
          );
        } else if (force || state.dumps.length !== prevCount) {
          showToast(`Synced ${latest.label}`);
        }
      }

      updateDumpSelector();
      updateSyncBadge(true, buildBadgeLabel(), data.cached ? 'cached' : 'live');
      renderAll();
      return true;
    } catch (err) {
      if (state.dumps.length === 0) restoreCachedDumps();
      if (!state.directMode) {
        updateSyncBadge(false, navigator.onLine === false ? '✈ Offline (Cached)' : '✈ PC Unreachable', 'cached');
        showOfflineBanner();
      } else {
        updateSyncBadge(false, 'Waiting for Deck…', 'cached');
      }
      renderAll();
      return false;
    }
  }

  function startAutoSync() {
    clearInterval(state.autoSyncTimer);
    if ($('chkAutoSync').checked && isHttp) {
      state.autoSyncTimer = setInterval(() => syncFromServer(false), 5000);
    }
  }

  // ==================== ROSTER DATA & EVALUATION ====================
  function getActiveDump() {
    if (state.activeDumpIndex >= 0 && state.activeDumpIndex < state.dumps.length) {
      return state.dumps[state.activeDumpIndex];
    }
    return null;
  }

  function getEvaluatedRoster() {
    const dump = getActiveDump();
    const dumpBros = dump ? dump.bros : [];
    const combined = dumpBros.concat(state.manualBros);
    return combined.map((bro, idx) => {
      const ev = window.BB_ENGINE.evaluateBro(bro, {
        respectPerks: state.respectPerks,
        buildPack: state.buildPack,
        waterSkinPreview: !!state.waterSkinPreviewIds[bro.id]
      });
      const lockedBuildId = state.lockedBuilds[bro.id] || null;
      const effectiveBuild = lockedBuildId
        ? ev.ranked.find((r) => r.build.id === lockedBuildId) || ev.primary
        : ev.primary;
      return {
        index: idx,
        bro,
        ev,
        lockedBuildId,
        effectiveBuild
      };
    });
  }

  function getFilteredRoster(evaluated) {
    const q = state.search.trim().toLowerCase();
    let list = evaluated.filter((item) => {
      const { bro, ev, lockedBuildId, effectiveBuild } = item;
      if (state.filter === 'keepers' && ev.potential.rankValue < 4) return false;
      if (state.filter === 'Attack' && effectiveBuild.build.role !== 'Attack') return false;
      if (state.filter === 'Defense' && effectiveBuild.build.role !== 'Defense') return false;
      if (state.filter === 'perkpts' && !(bro.perkPts > 0)) return false;
      if (state.filter === 'locked' && !lockedBuildId) return false;
      if (state.filter === 'manual' && bro.source !== 'manual') return false;
      if (state.buildFilter && effectiveBuild.build.id !== state.buildFilter) return false;

      if (q) {
        const hay = [
          bro.name,
          bro.background,
          ev.potential.tier + '-tier',
          ev.potential.label,
          ev.potential.bestTrack,
          effectiveBuild.build.name,
          ev.secondary.build.name,
          ...(bro.traits || []).map((t) => t.name),
          ...(bro.perks || [])
        ].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    switch (state.sort) {
      case 'tier_desc': list.sort((a, b) => b.ev.potential.rankValue - a.ev.potential.rankValue || b.ev.potential.score - a.ev.potential.score); break;
      case 'level_desc': list.sort((a, b) => b.bro.level - a.bro.level || a.index - b.index); break;
      case 'matk_desc': list.sort((a, b) => b.ev.projection.stats.matk.projected - a.ev.projection.stats.matk.projected); break;
      case 'mdef_desc': list.sort((a, b) => b.ev.projection.stats.mdef.projected - a.ev.projection.stats.mdef.projected); break;
      case 'ratk_desc': list.sort((a, b) => b.ev.projection.stats.ratk.projected - a.ev.projection.stats.ratk.projected); break;
      case 'init_desc': list.sort((a, b) => b.ev.projection.stats.init.projected - a.ev.projection.stats.init.projected); break;
      case 'score_desc': list.sort((a, b) => b.ev.primary.score - a.ev.primary.score); break;
      case 'name_asc': list.sort((a, b) => a.bro.name.localeCompare(b.bro.name)); break;
      default: list.sort((a, b) => a.index - b.index);
    }

    return list;
  }

  // ==================== RENDERING ====================
  function updateDumpSelector() {
    const sel = $('dumpSelector');
    if (state.dumps.length === 0) {
      sel.innerHTML = `<option value="">No dump loaded</option>`;
      return;
    }
    sel.innerHTML = state.dumps
      .map((d, i) => {
        const isLatest = i === state.dumps.length - 1 ? ' (Latest)' : '';
        return `<option value="${i}" ${i === state.activeDumpIndex ? 'selected' : ''}>${esc(d.label + isLatest)}</option>`;
      })
      .join('');
  }

  function populateModeSelect() {
    const sel = $('packSelect');
    if (!sel || !window.BB_DATA || !Array.isArray(window.BB_DATA.MODES)) return;
    const groups = [
      { key: 'meta', label: '🏆 Meta Compilations' },
      { key: 'youtube', label: '📺 YouTube Build Masters' },
      { key: 'reddit', label: '💬 Reddit Community' }
    ];
    sel.innerHTML = groups.map((g) => {
      const modes = window.BB_DATA.MODES.filter((m) => m.group === g.key);
      if (!modes.length) return '';
      return `<optgroup label="${esc(g.label)}">${modes.map((m) =>
        `<option value="${esc(m.id)}">${esc(m.name)} (${m.buildIds.length})</option>`
      ).join('')}</optgroup>`;
    }).join('');
    state.buildPack = resolveModeId(state.buildPack);
    sel.value = state.buildPack;
  }

  function renderModeHeader() {
    const mode = getActiveMode();
    const livery = mode.accent || '#e09a3c';
    const crests = window.BB_CRESTS;

    // Morph topbar crest & subtitle to active Build Master
    const brandCrest = $('brandCrest');
    if (brandCrest) {
      brandCrest.style.setProperty('--livery', livery);
      if (crests) {
        brandCrest.innerHTML = crests.renderCrest(mode.crestId, { size: 'md', showRibbon: false, label: mode.name });
      }
    }
    const brandSub = $('brandSub');
    if (brandSub) {
      brandSub.textContent = `${mode.name} · ${mode.handle || mode.groupLabel} · ${mode.buildIds.length} Archetypes`;
    }

    // Active Mode Credit Bar beneath summary strip
    const bar = $('modeCreditBar');
    if (!bar) return;
    bar.style.setProperty('--livery', livery);
    const platLabel = mode.platform === 'youtube' ? 'YouTube' : mode.platform === 'reddit' ? 'Reddit' : 'Compilation';
    const crestSvg = crests
      ? crests.renderCrest(mode.crestId, { size: 'lg', showRibbon: true, label: mode.name })
      : '';
    const linksHtml = (mode.links || []).map((lk) =>
      `<a class="credit-link-pill" href="${esc(lk.url)}" target="_blank" rel="noopener">${esc(lk.label)} ↗</a>`
    ).join('');

    bar.innerHTML = `
      <div class="mode-credit-left">
        <div class="mode-crest-wrap">${crestSvg}</div>
        <div class="mode-credit-info">
          <div class="mode-credit-title-row">
            <span class="mode-credit-name">${esc(mode.name)}</span>
            <span class="platform-badge ${esc(mode.platform || 'meta')}">${platLabel}</span>
            ${mode.handle ? `<span class="mode-credit-handle">${esc(mode.handle)}</span>` : ''}
            <span class="muted" style="font-size:11px;">${mode.buildIds.length} builds</span>
          </div>
          <div class="mode-credit-motto" title="${esc(mode.philosophy || mode.tagline)}">${esc(mode.tagline || mode.philosophy)}</div>
        </div>
      </div>
      <div class="mode-credit-actions">
        ${linksHtml}
        <button id="btnOpenMasters" class="btn btn-sm btn-amber" title="Browse all YouTube &amp; Reddit Build Masters">🏆 All Masters</button>
      </div>
    `;

    const mastersBtn = $('btnOpenMasters');
    if (mastersBtn) {
      mastersBtn.addEventListener('click', () => {
        openGuideToTab('masters');
      });
    }
  }

  function openGuideToTab(tab) {
    document.querySelectorAll('[data-guide-tab]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-guide-tab') === tab);
    });
    renderGuideTab(tab);
    openModal('modalGuide');
  }

  function renderBuildCreditChip(build) {
    const c = build.credit || {
      label: build.source || 'Daddy Dont Miss',
      crestId: build.pack === 'ddm' ? 'ddm' : 'youtube_meta',
      url: ''
    };
    const meta = window.BB_CRESTS ? window.BB_CRESTS.getCrestMeta(c.crestId, c.label) : { primary: '#e09a3c' };
    const miniSvg = window.BB_CRESTS
      ? window.BB_CRESTS.renderCrest(c.crestId, { size: 'sm', showRibbon: false, label: c.label })
      : '';
    const inner = `${miniSvg}<span>Credit: ${esc(c.label)}</span>`;
    if (c.url) {
      return `<a class="build-credit-chip" style="--livery:${esc(meta.primary)}" href="${esc(c.url)}" target="_blank" rel="noopener" data-credit-link="1" title="Open creator source">${inner} ↗</a>`;
    }
    return `<span class="build-credit-chip" style="--livery:${esc(meta.primary)}">${inner}</span>`;
  }

  function renderCompSummary(evaluated) {
    let atk = 0;
    let def = 0;
    let keepers = 0;
    const byBuild = {};
    window.BB_DATA.BUILDS.forEach((b) => { byBuild[b.id] = 0; });

    evaluated.forEach((item) => {
      const b = item.effectiveBuild.build;
      if (b.role === 'Attack') atk++; else def++;
      if (item.ev.potential.rankValue >= 4) keepers++;
      byBuild[b.id] = (byBuild[b.id] || 0) + 1;
    });

    const parts = [];
    parts.push(`<span class="comp-chip comp-keeper ${state.filter === 'keepers' && !state.buildFilter ? 'active' : ''}" data-quick-filter="keepers">⭐ Keepers (S/A): <strong>${keepers}</strong></span>`);
    parts.push(`<span class="comp-chip atk ${state.filter === 'Attack' && !state.buildFilter ? 'active' : ''}" data-quick-role="Attack">⚔ Attack: <strong>${atk}</strong></span>`);
    parts.push(`<span class="comp-chip def ${state.filter === 'Defense' && !state.buildFilter ? 'active' : ''}" data-quick-role="Defense">🛡 Defense: <strong>${def}</strong></span>`);
    window.BB_DATA.BUILDS.forEach((b) => {
      const c = byBuild[b.id] || 0;
      if (c > 0) {
        parts.push(`<span class="comp-chip ${state.buildFilter === b.id ? 'active' : ''}" data-quick-build="${b.id}">${esc(b.shortName)}: <strong>${c}</strong></span>`);
      }
    });

    $('compCounts').innerHTML = parts.join('');
    $('compCounts').querySelectorAll('[data-quick-filter]').forEach((el) => {
      el.addEventListener('click', () => {
        const f = el.getAttribute('data-quick-filter');
        state.buildFilter = null;
        state.filter = state.filter === f ? 'all' : f;
        syncFilterPills();
        renderAll();
      });
    });
    $('compCounts').querySelectorAll('[data-quick-role]').forEach((el) => {
      el.addEventListener('click', () => {
        const r = el.getAttribute('data-quick-role');
        state.buildFilter = null;
        state.filter = state.filter === r ? 'all' : r;
        syncFilterPills();
        renderAll();
      });
    });
    $('compCounts').querySelectorAll('[data-quick-build]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = el.getAttribute('data-quick-build');
        state.buildFilter = state.buildFilter === id ? null : id;
        if (state.buildFilter) {
          state.filter = 'all';
          syncFilterPills();
        }
        renderAll();
      });
    });
  }

  function syncFilterPills() {
    document.querySelectorAll('#filterPills .pill').forEach((p) => {
      p.classList.toggle('active', p.getAttribute('data-filter') === state.filter);
    });
  }

  function updatePortraitStatusUI() {
    const btnLbl = $('portraitsBtnLabel');
    const titleEl = $('portraitStatusTitle');
    const descEl = $('portraitStatusDesc');
    const clearBtn = $('btnClearPortraitCache');
    const localCard = $('portraitLocalLoaderCard');
    if (!window.BB_PORTRAITS) return;
    const st = window.BB_PORTRAITS.getStatus();
    const dump = getActiveDump();
    const dumpHasSprites = !!(dump && Array.isArray(dump.bros) && dump.bros.some((b) => window.BB_PORTRAITS.hasSprites(b)));
    if (btnLbl) {
      btnLbl.textContent = st.ready ? (st.mode === 'pc' ? 'Portraits: PC' : st.mode === 'atlas' ? 'Portraits: Deck' : 'Portraits: Local') : 'Portraits';
    }
    if (localCard) {
      localCard.classList.toggle('hidden', st.mode === 'pc' || st.mode === 'atlas');
    }
    if (titleEl && descEl) {
      if (st.mode === 'pc' || st.mode === 'atlas') {
        const srvName = st.mode === 'pc' ? 'PC Server' : 'Steam Deck';
        if (!dumpHasSprites) {
          titleEl.textContent = `✅ ${srvName} Ready — Waiting for v1.1.1 Roster Dump`;
          descEl.textContent = `Your ${srvName} is already connected to Battle Brothers data_001.dat — no upload needed! Your current save dump just doesn't have portrait sprite layers yet. Restart Battle Brothers with mod_roster_dump v1.1.1 and press F5 on the world map — real portraits will appear automatically.`;
        } else if (st.mode === 'pc') {
          titleEl.textContent = '✅ Real In-Game Portraits Active (PC Server)';
          descEl.textContent = 'Serving pixel-accurate layered busts straight from your legal Battle Brothers data_001.dat. Cached on disk for instant loading on PC, tablet, and phone.';
        } else {
          titleEl.textContent = '✅ Real In-Game Portraits Active (Steam Deck)';
          descEl.textContent = 'Streaming sprite sheets directly from your Steam Deck Battle Brothers install and compositing busts locally in your browser.';
        }
      } else if (st.mode === 'local') {
        titleEl.textContent = `✅ Real In-Game Portraits Active (Browser Cache · ${st.localSpriteCount} sprites)`;
        descEl.textContent = 'Extracted 100% locally from your data_001.dat into browser IndexedDB storage. Zero files were uploaded anywhere.';
      } else {
        titleEl.textContent = '🛡️ Stylized Fallback Portraits Active';
        descEl.textContent = 'Connect to your PC/Steam Deck live server or drop your legal data_001.dat below to unlock 1:1 in-game brother busts with live Helmet ON/OFF toggling.';
      }
    }
    if (clearBtn) {
      clearBtn.classList.toggle('hidden', !st.localCacheReady);
    }
  }

  function renderPortraitHtml(bro, tierCss, role, sizeClass) {
    const cachedUrl = window.BB_PORTRAITS ? window.BB_PORTRAITS.getCachedPortraitUrl(bro, state.showHelmet) : null;
    const fallback = window.BB_PORTRAITS ? window.BB_PORTRAITS.renderFallbackPortrait(bro, tierCss, role) : '';
    const hasSp = window.BB_PORTRAITS ? window.BB_PORTRAITS.hasSprites(bro) : false;
    const cls = `portrait-frame ${sizeClass || ''} ${hasSp ? 'has-sprites' : 'is-fallback'}`;
    if (cachedUrl) {
      return `<div class="${cls}" data-portrait-bro="${esc(bro.id)}" data-portrait-role="${esc(role)}" data-portrait-tier="${esc(tierCss)}"><img class="portrait-img" src="${esc(cachedUrl)}" alt="${esc(bro.name)}" draggable="false" /></div>`;
    }
    return `<div class="${cls}" data-portrait-bro="${esc(bro.id)}" data-portrait-role="${esc(role)}" data-portrait-tier="${esc(tierCss)}">${fallback}</div>`;
  }

  function hydrateVisiblePortraits() {
    if (!window.BB_PORTRAITS) return;
    const st = window.BB_PORTRAITS.getStatus();
    if (!st.ready) return;
    const allBros = getEvaluatedRoster();
    const broMap = {};
    allBros.forEach((it) => { broMap[it.bro.id] = it.bro; });
    document.querySelectorAll('[data-portrait-bro]').forEach((slot) => {
      const broId = slot.getAttribute('data-portrait-bro');
      const bro = broMap[broId];
      if (!bro || !window.BB_PORTRAITS.hasSprites(bro)) return;
      const expectedHelmet = state.showHelmet;
      const reqKey = `${broId}:${expectedHelmet ? '1' : '0'}:${st.mode}`;
      if (slot.dataset.portraitKey === reqKey && slot.querySelector('img.portrait-img')) return;
      slot.dataset.portraitKey = reqKey;
      window.BB_PORTRAITS.resolvePortraitUrl(bro, expectedHelmet).then((url) => {
        if (!url || !slot.isConnected) return;
        if (slot.dataset.portraitKey !== reqKey) return;
        const existing = slot.querySelector('img.portrait-img');
        if (existing) {
          existing.src = url;
        } else {
          slot.innerHTML = `<img class="portrait-img" src="${esc(url)}" alt="${esc(bro.name)}" draggable="false" />`;
        }
        slot.classList.add('has-real-img');
      }).catch(() => {});
    });
  }

  function getActiveCrestIdForBuild(build) {
    if (build && build.credit && build.credit.crestId) return build.credit.crestId;
    if (build && build.pack === 'ddm') return 'ddm';
    const mode = getActiveMode();
    return mode.crestId || 'youtube_meta';
  }

  function renderMastersDockHtml() {
    const activeId = resolveModeId(state.buildPack);
    const modes = (window.BB_DATA && window.BB_DATA.MODES) || [];
    const crests = window.BB_CRESTS;
    // Order: featured masters first for rapid switching, then compilations
    const order = ['ddm', 'slurgi', 'klevinduck', 'feedingfriendly', 'carveahole', 'filthyrobot', 'deducter', 'sins', 'youtube_meta', 'reddit_meta', 'reddit_top', 'reddit_cult', 'all_builds'];
    const byId = {};
    modes.forEach((m) => { byId[m.id] = m; });
    const sorted = order.map((id) => byId[id]).filter(Boolean);
    modes.forEach((m) => { if (!sorted.some((x) => x.id === m.id)) sorted.push(m); });

    const shortLabels = {
      ddm: 'DDM',
      slurgi: 'Slurgi',
      klevinduck: 'Klevin',
      feedingfriendly: 'Feeding',
      carveahole: 'Carve',
      filthyrobot: 'Filthy',
      deducter: 'Deducter',
      sins: 'Sins',
      youtube_meta: 'YT Meta',
      reddit_meta: 'r/BB',
      reddit_top: 'Top',
      reddit_cult: 'Cult',
      all_builds: 'All 21'
    };

    return `<div class="masters-dock" role="tablist" aria-label="Switch Build Master">
      ${sorted.map((m) => {
        const isAct = m.id === activeId;
        const livery = (crests && crests.getCrestMeta(m.crestId).primary) || m.accent || '#e09a3c';
        const svg = crests ? crests.renderCrest(m.crestId, { size: 'dock', showRibbon: false, label: m.name }) : '';
        return `<button type="button" class="master-medallion ${isAct ? 'active' : ''}" data-dock-mode="${esc(m.id)}" style="--livery:${esc(livery)}" title="Switch to ${esc(m.name)} (${m.buildIds.length} builds)">
          <span class="master-medallion-crest">${svg}</span>
          <span class="master-medallion-lbl">${esc(shortLabels[m.id] || m.shortName || m.name)}</span>
        </button>`;
      }).join('')}
    </div>`;
  }

  function renderRosterList(filtered) {
    const dump = getActiveDump();
    $('rosterCountLabel').textContent = `${filtered.length} Brother${filtered.length === 1 ? '' : 's'}`;
    $('dumpMetaLabel').textContent = dump ? `Day ${dump.day}${dump.timestamp ? ' · ' + dump.timestamp : ''}` : (state.manualBros.length ? 'Tryouts Only' : '');

    const listEl = $('rosterList');
    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="empty-state">
        <p>${state.dumps.length === 0 && state.manualBros.length === 0 ? 'No roster loaded yet.' : 'No brothers match your filter.'}</p>
        ${state.dumps.length === 0 && state.manualBros.length === 0 ? '<p class="muted">Click <strong>Sync Latest</strong>, or <strong>Paste / Load log.html</strong>, or <strong>+ Tryout / Recruit</strong>.</p>' : ''}
      </div>`;
      return;
    }

    // Auto-select first visible bro if nothing selected or selection vanished
    if (!state.selectedBroId || !filtered.some((x) => x.bro.id === state.selectedBroId)) {
      state.selectedBroId = filtered[0].bro.id;
      state.previewBuildId = null;
    }

    listEl.innerHTML = filtered
      .map((item) => {
        const { bro, ev, lockedBuildId, effectiveBuild } = item;
        const s = ev.projection.stats;
        const isSel = bro.id === state.selectedBroId;
        const roleCls = effectiveBuild.build.role === 'Attack' ? 'tag-atk' : 'tag-def';
        const altName = lockedBuildId ? ev.primary.build.shortName : ev.secondary.build.shortName;
        const altPrefix = lockedBuildId ? '#1:' : '#2:';
        const hasPerm = ev.projection.permInjuries.length > 0;
        const sev = ev.projection.worstInjurySeverity;
        const isWS = ev.projection.waterSkinPreview;
        const pot = ev.potential;
        const updBadge = state.updatedBroIds[bro.id];

        let injBadge = '';
        if (hasPerm && isWS) {
          injBadge = '<span class="tag tag-waterskin">🧪 WS</span>';
        } else if (hasPerm) {
          if (sev === 'crippling') injBadge = '<span class="tag tag-crippled">☠ Crippled</span>';
          else if (sev === 'severe') injBadge = '<span class="tag tag-inj-severe">☠ Inj</span>';
          else if (sev === 'mild') injBadge = '<span class="tag tag-inj-mild">🩹 Mild</span>';
          else if (sev === 'beneficial') injBadge = '<span class="tag tag-inj-good">🧠 Brain</span>';
        }

        const portraitHtml = renderPortraitHtml(bro, pot.cssClass, effectiveBuild.build.role, 'portrait-roster');

        return `<div class="bro-card guild-roster-card ${pot.cssClass} ${isSel ? 'selected' : ''} ${updBadge ? 'updated' : ''}" data-bro-id="${esc(bro.id)}">
          <div class="roster-portrait-wrap ${pot.cssClass}">
            ${portraitHtml}
          </div>
          <div class="roster-card-body">
            <div class="bro-card-top">
              <div style="min-width:0; flex:1;">
                <div class="bro-name">${esc(bro.name)}</div>
                <div class="bro-sub">Lvl ${bro.level} · ${esc(bro.background)}</div>
              </div>
              <span class="tier-badge roster-tier-seal ${pot.cssClass}" title="${esc(pot.label + ' (' + pot.score + ') — ' + pot.headline)}">${pot.tier}</span>
            </div>
            <div class="bro-card-builds">
              <span class="bro-build-primary">${esc(effectiveBuild.build.shortName)}</span>
              <span class="tag ${roleCls}" style="font-size:9px; padding:1px 5px;">${effectiveBuild.build.role === 'Attack' ? 'ATK' : 'DEF'}</span>
            </div>
            <div class="roster-badges-row">
              ${updBadge ? `<span class="tag tag-updated">${esc(updBadge)}</span>` : ''}
              ${bro.perkPts > 0 ? `<span class="tag tag-pp">${bro.perkPts} PP</span>` : ''}
              ${lockedBuildId ? '<span class="tag tag-lock">Locked</span>' : ''}
              ${bro.source === 'manual' ? '<span class="tag tag-manual">Tryout</span>' : ''}
              ${injBadge}
              <span class="roster-mini-alt" title="Alternative build">${altPrefix} ${esc(altName)}</span>
            </div>
            <div class="bro-mini-stats">
              <div class="mini-stat"><span>MA</span><b>${fmtNum(s.matk.projected)}</b></div>
              <div class="mini-stat"><span>MD</span><b>${fmtNum(s.mdef.projected)}</b></div>
              <div class="mini-stat"><span>RA</span><b>${fmtNum(s.ratk.projected)}</b></div>
              <div class="mini-stat"><span>IN</span><b>${fmtNum(s.init.projected)}</b></div>
            </div>
          </div>
        </div>`;
      })
      .join('');

    listEl.querySelectorAll('.bro-card').forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.getAttribute('data-bro-id');
        state.selectedBroId = id;
        state.previewBuildId = null;
        if (state.updatedBroIds[id]) delete state.updatedBroIds[id];
        renderAll();
      });
    });

    hydrateVisiblePortraits();
  }

  function fitClass(tier) {
    if (tier === 'Prime Fit') return 'fit-prime';
    if (tier === 'Strong Fit') return 'fit-strong';
    if (tier === 'Viable') return 'fit-viable';
    return 'fit-stretch';
  }

  function renderDetailPane(evaluated) {
    const pane = $('detailPane');
    const item = evaluated.find((x) => x.bro.id === state.selectedBroId);
    if (!item) {
      pane.innerHTML = `<div class="empty-detail">
        <div class="empty-crest">🛡️</div>
        <h2>Select a Brother to Evaluate</h2>
        <p>Load a roster dump from <code>log.html</code> or add a manual recruit tryout.</p>
      </div>`;
      return;
    }

    const { bro, ev, lockedBuildId } = item;
    const proj = ev.projection;
    const activeBuildId = state.previewBuildId || lockedBuildId || ev.primary.build.id;
    const activeResult = ev.ranked.find((r) => r.build.id === activeBuildId) || ev.primary;
    const activeBuild = activeResult.build;
    const plan = ev.perkPlans[activeBuild.id];
    const isRoleAtk = activeBuild.role === 'Attack';

    // Traits & Injuries chips
    const traitChips = (bro.traits || []).map((t) => {
      const cls = t.polarity === 'good' ? 'good' : t.polarity === 'bad' ? 'bad' : t.polarity === 'mixed' ? 'mixed' : '';
      return `<span class="trait-chip ${cls}" title="${esc(t.visualIcon + ' — ' + t.summary)}">${esc(t.name)}</span>`;
    });
    const injuryChips = (bro.injuries || []).map((inj) => {
      if (!inj.permanent) {
        return `<span class="trait-chip inj-temp" title="${esc(inj.effect)}">🩹 ${esc(inj.name)} (Temp)</span>`;
      }
      if (inj.severity === 'beneficial') {
        return `<span class="trait-chip inj-good" title="${esc(inj.effect)}">🧠 ${esc(inj.name)}</span>`;
      }
      if (inj.severity === 'mild') {
        return `<span class="trait-chip inj-mild" title="${esc(inj.effect)}">🩹 ${esc(inj.name)} (Perm)</span>`;
      }
      return `<span class="trait-chip inj-perm" title="${esc(inj.effect)}">☠ ${esc(inj.name)} (Perm)</span>`;
    });

    // Projection table rows (showing real permanent injury % multipliers)
    const statRows = window.BB_ENGINE.STAT_KEYS.map((k) => {
      const st = proj.stats[k];
      const modStr = st.traitMod > 0 ? `<span class="mod-pos">+${st.traitMod}</span>` : st.traitMod < 0 ? `<span class="mod-neg">${st.traitMod}</span>` : `<span class="muted">0</span>`;
      const pctBadge = st.injuryPct !== 0
        ? `<span class="${st.injuryPct > 0 ? 'inj-pct-pos' : 'inj-pct-neg'}" title="Permanent injury multiplier (uninjured: ${fmtNum(st.rawProjected)})">(${st.injuryPct > 0 ? '+' : ''}${st.injuryPct}%)</span>`
        : '';
      const currStr = st.curr !== st.rawEffective ? `${st.curr} <span class="muted" style="font-size:10px;">(${st.gearDelta > 0 ? '+' : ''}${st.gearDelta})</span>` : `${st.curr}`;
      return `<tr>
        <td><strong>${esc(st.label)}</strong></td>
        <td class="num">${st.base}</td>
        <td class="num">${modStr}</td>
        <td class="num" title="${st.injuryPct !== 0 ? 'Before injury: ' + st.rawEffective : ''}"><strong>${fmtNum(st.effective)}</strong>${pctBadge}</td>
        <td class="num">${currStr}</td>
        <td style="text-align:center;">${renderStars(st.stars)}</td>
        <td class="num muted">+${fmtNum(st.projectedGain)}</td>
        <td class="num proj-val" title="${st.injuryPct !== 0 ? 'Uninjured L11 proj: ' + fmtNum(st.rawProjected) : ''}">${fmtNum(st.projected)}${pctBadge}</td>
        <td class="num muted">${proj.hasGifted ? 'incl.' : fmtNum(st.withGifted)}</td>
      </tr>`;
    }).join('');

    // Build card renderer (#1 and #2)
    function renderBuildCard(result, rankNum) {
      const b = result.build;
      const isViewing = activeBuild.id === b.id;
      const isLocked = lockedBuildId === b.id;
      const roleTag = b.role === 'Attack' ? 'tag-atk' : 'tag-def';
      const checksHtml = result.checks.map((c) => {
        const icon = c.status === 'pass' ? '✓' : c.status === 'warn' ? '~' : '✗';
        return `<div class="check-item ${c.status}">
          <span class="check-icon">${icon}</span>
          <span><b>${esc(c.label)}:</b> ${esc(c.detail)}</span>
        </div>`;
      }).join('');
      const notesHtml = result.notes.length
        ? `<ul class="build-notes-list">${result.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>`
        : '';

      return `<div class="build-card ${isViewing ? 'viewing' : ''}" data-select-build="${b.id}">
        <div class="build-card-rank">
          <span class="rank-badge ${rankNum === 1 ? 'rank-1' : 'rank-2'}">${rankNum === 1 ? '#1 Best Build' : '#2 Alternative'}</span>
          <span class="fit-pill ${fitClass(result.fitTier)}">${esc(result.fitTier)} · ${result.score}</span>
        </div>
        <h3 class="build-card-title">
          ${esc(b.name)}
          <span class="tag ${roleTag}">${b.role}</span>
          ${isLocked ? '<span class="tag tag-lock">Locked</span>' : ''}
        </h3>
        <div class="build-credit-row">${renderBuildCreditChip(b)}</div>
        <p class="build-tagline">${esc(b.tagline)}</p>
        <div class="checks-list">${checksHtml}</div>
        ${notesHtml}
        <div class="build-card-actions">
          <span class="muted" style="font-size:11px;">${isViewing ? 'Showing perks below ↓' : 'Click to view perks'}</span>
          <button class="btn btn-sm ${isLocked ? 'btn-ghost' : 'btn-amber'}" data-lock-build="${b.id}">
            ${isLocked ? '✓ Locked (Unlock)' : 'Lock This Build'}
          </button>
        </div>
      </div>`;
    }

    // Off-plan picked perks displayed prominently at the TOP with a red-hazed "NOT OPTIMAL" warning
    const offplanSet = new Set(plan.offPlanPerks.map((op) => window.BB_DATA.normalizePerkName(op).toLowerCase()));
    const offplanTopRowsHtml = plan.offPlanPerks.map((op) => `<div class="perk-row offplan">
      <div class="perk-lvl">Taken</div>
      <div class="perk-status">NOT OPTIMAL</div>
      <div>
        <div class="perk-name"><span class="perk-offplan-label">✓ Picked: ${esc(op)}</span> <span class="perk-suboptimal-pill">Off-plan for ${esc(activeBuild.shortName)}</span></div>
        <div class="perk-note">Already chosen in-game — does not fit optimal ${esc(activeBuild.shortName)} plan (counts toward your 10 perks; skip 1 flex perk later).</div>
      </div>
    </div>`).join('');

    // Detect perks spent in-game that were omitted by older mod_roster_dump v1.0.0
    const expectedSpentPerks = Math.max(0, (bro.level || 1) - 1 - (bro.perkPts || 0));
    const missingPerkCount = (bro.source !== 'manual') ? Math.max(0, expectedSpentPerks - bro.perks.length) : 0;
    const missingPerksBannerHtml = missingPerkCount > 0
      ? `<div class="missing-perks-banner">⚠ <strong>${missingPerkCount} spent perk${missingPerkCount === 1 ? '' : 's'} missing from <code>log.html</code></strong> (${bro.perks.length} exported vs ${expectedSpentPerks} spent at Lvl ${bro.level}${bro.perkPts ? `, ${bro.perkPts} unspent` : ''}). Restart Battle Brothers with updated <strong>mod_roster_dump v1.1.1</strong> and press <code>F5</code> to export hidden perks and real bro portraits.</div>`
      : '';

    // Section 2 picked-perk pills (red-hazed if off-plan for active build)
    const calloutPerksHtml = bro.perks.length
      ? `<div class="callout-perk-list">${bro.perks.map((p) => {
          const isOff = offplanSet.has(window.BB_DATA.normalizePerkName(p).toLowerCase());
          return `<span class="callout-perk-pill ${isOff ? 'offplan' : ''}" title="${isOff ? 'Chosen in-game, off-plan / not optimal for ' + esc(activeBuild.shortName) : 'Matches ' + esc(activeBuild.shortName) + ' plan'}">${isOff ? '⚠ ' : '✓ '}${esc(p)}</span>`;
        }).join('')}</div>`
      : 'None yet';

    // Connected Horizontal Perk Progression Timeline (Concept 3)
    const timelineNodes = [];
    plan.offPlanPerks.forEach((op) => {
      timelineNodes.push(`<div class="tl-node offplan" title="${esc('Off-plan perk picked: ' + op)}">
        <div class="tl-dot">⚠</div>
        <div class="tl-lvl">OFF-PLAN</div>
        <div class="tl-name">${esc(op)}</div>
        <div class="tl-tag">NOT OPTIMAL</div>
      </div>`);
    });
    plan.slots.forEach((sl) => {
      const cls = sl.status === 'picked' ? 'picked' : sl.status === 'next' ? 'next' : 'plan';
      const dotIcon = sl.status === 'picked' ? '✓' : sl.status === 'next' ? '★' : sl.level;
      const lbl = sl.status === 'picked' ? (sl.matchedPerk || sl.primary) : sl.primary;
      const statusTxt = sl.status === 'picked' ? 'PICKED' : sl.status === 'next' ? (bro.perkPts > 0 ? 'PICK NOW' : 'NEXT') : 'PLAN';
      timelineNodes.push(`<div class="tl-node ${cls}" title="${esc('Lvl ' + sl.level + ': ' + lbl + ' — ' + sl.note)}">
        <div class="tl-dot">${dotIcon}</div>
        <div class="tl-lvl">LVL ${sl.level}</div>
        <div class="tl-name">${esc(lbl)}</div>
        <div class="tl-tag">${statusTxt}</div>
      </div>`);
    });
    const perkTimelineHtml = `<div class="perk-timeline-strip">
      <div class="perk-timeline-label">Perk Progression<br/><span>Timeline</span></div>
      <div class="perk-timeline-track">${timelineNodes.join('')}</div>
    </div>`;

    // Perk timeline rows (high-visibility Picked vs Not-Picked alternates)
    const perkRowsHtml = offplanTopRowsHtml + plan.slots.map((sl) => {
      const statusLabel = sl.status === 'picked' ? 'PICKED' : sl.status === 'next' ? (bro.perkPts > 0 ? 'PICK NOW' : 'NEXT') : 'PLAN';
      let titleHtml = '';
      if (sl.status === 'picked') {
        const unpickedHtml = (sl.unpickedOptions && sl.unpickedOptions.length)
          ? ' ' + sl.unpickedOptions.map((u) => `<span class="perk-not-picked">${esc(u)} (not picked)</span>`).join(' ')
          : '';
        titleHtml = `<span class="perk-picked-label">✓ Picked: ${esc(sl.matchedPerk || sl.primary)}</span>${unpickedHtml}`;
      } else {
        const altText = sl.alternatives && sl.alternatives.length ? ` <span class="perk-alt">(alt: ${esc(sl.alternatives.join(' / '))})</span>` : '';
        titleHtml = `${esc(sl.primary)}${altText}`;
      }
      return `<div class="perk-row ${sl.status}">
        <div class="perk-lvl">Lvl ${sl.level}</div>
        <div class="perk-status">${statusLabel}</div>
        <div>
          <div class="perk-name">${titleHtml}</div>
          <div class="perk-note">${esc(sl.note)}</div>
        </div>
      </div>`;
    }).join('');

    const offplanHtml = '';

    const compareHtml = state.showCompareAll
      ? `<div class="compare-grid">${ev.ranked.map((r) => {
          const cId = (r.build.credit && r.build.credit.crestId) || (r.build.pack === 'ddm' ? 'ddm' : 'youtube_meta');
          const mini = window.BB_CRESTS ? window.BB_CRESTS.renderCrest(cId, { size: 'sm', showRibbon: false }) : '';
          return `<div class="compare-mini ${r.build.id === activeBuild.id ? 'active' : ''}" data-select-build="${r.build.id}">
            <span style="display:inline-flex; align-items:center; gap:5px; min-width:0;">${mini}<strong style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(r.build.shortName)}</strong> <span class="muted" style="font-size:10px;">(${r.build.role})</span></span>
            <span class="fit-pill ${fitClass(r.fitTier)}">${r.score}</span>
          </div>`;
        }).join('')}</div>`
      : '';

    const pot = ev.potential;
    const totalBuilds = ev.ranked.length;

    // Permanent injury career verdict banner + Water Skin toggle
    let verdictBannerHtml = '';
    if (proj.permInjuries.length > 0) {
      const isWS = proj.waterSkinPreview;
      const sev = isWS ? 'waterskin' : (proj.worstInjurySeverity || 'severe');
      const titlePrefix = isWS
        ? '🧪 Water Skin Preview Active — Simulating Uninjured Potential'
        : sev === 'crippling' ? '☠ Career-Ending Permanent Injury'
        : sev === 'severe' ? '☠ Severe Permanent Injury'
        : sev === 'beneficial' ? '🧠 Permanent Injury (Often a Net Buff!)'
        : '🩹 Mild Permanent Injury';
      const detailLines = proj.permInjuries
        .map((inj) => `<strong>${esc(inj.name)}</strong> (${esc(inj.effect)}) — ${esc(inj.verdict || '')}`)
        .join('<br/>');
      verdictBannerHtml = `<div class="injury-verdict-banner ${sev}">
        <div style="flex:1; min-width:200px;">
          <div class="verdict-title">${titlePrefix}</div>
          <div class="verdict-text">${detailLines}</div>
        </div>
        <button id="btnToggleWaterSkin" class="btn btn-sm ${isWS ? 'btn-amber' : 'btn-ghost'}">
          ${isWS ? '↩ Show Actual' : '🧪 Water Skin'}
        </button>
      </div>`;
    }

    // Concept 3 Hero Card: Compact 2-Column Level 11 Projected Stats Ledger
    const ledgerOrder = ['matk', 'hp', 'mdef', 'fat', 'init', 'res', 'ratk', 'rdef'];
    const ledgerHtml = ledgerOrder.map((k) => {
      const st = proj.stats[k];
      const pctBadge = st.injuryPct !== 0
        ? `<span class="${st.injuryPct > 0 ? 'inj-pct-pos' : 'inj-pct-neg'}" style="font-size:9.5px; margin-left:2px;">${st.injuryPct > 0 ? '+' : ''}${st.injuryPct}%</span>`
        : '';
      return `<div class="ledger-cell" title="${esc(st.label)}: Base ${st.base}, Trait ${st.traitMod >= 0 ? '+' : ''}${st.traitMod}, ${st.stars}★, L11 Proj ${fmtNum(st.projected)} (${fmtNum(st.withGifted)} w/ Gifted)">
        <span class="ledger-lbl">${esc(st.label)}</span>
        <span class="ledger-stars">${renderStars(st.stars)}</span>
        <span class="ledger-val">${fmtNum(st.projected)}${pctBadge}</span>
      </div>`;
    }).join('');

    // Concept 3 Verdict Stage: #1 Crowned Contract + #2 Alternative Stamped Mini-Contract
    const viewingResult = activeResult;
    const secondaryResult = (activeBuild.id === ev.primary.build.id) ? ev.secondary : ev.primary;
    const viewingIsPrimary = activeBuild.id === ev.primary.build.id;
    const vBuild = viewingResult.build;
    const vCredit = vBuild.credit || { label: vBuild.source || 'Daddy Dont Miss', crestId: getActiveCrestIdForBuild(vBuild), url: '' };
    const vCrestId = vCredit.crestId || getActiveCrestIdForBuild(vBuild);
    const vLivery = (window.BB_CRESTS && window.BB_CRESTS.getCrestMeta(vCrestId).primary) || '#e09a3c';
    const vHeroCrest = window.BB_CRESTS ? window.BB_CRESTS.renderCrest(vCrestId, { size: 'xl', showRibbon: true, label: vCredit.label }) : '';
    const vWatermark = window.BB_CRESTS ? window.BB_CRESTS.renderCrest(vCrestId, { size: 'xl', showRibbon: false, watermark: true, label: vCredit.label }) : '';
    const vIsLocked = lockedBuildId === vBuild.id;
    const vRankBadge = vIsLocked ? '★ LOCKED PLAN' : (viewingIsPrimary ? '#1 BEST BUILD' : '#2 ALTERNATIVE');
    const vChecksHtml = viewingResult.checks.map((c) => {
      const icon = c.status === 'pass' ? '✓' : c.status === 'warn' ? '~' : '✗';
      return `<div class="verdict-check ${c.status}">
        <span class="verdict-check-icon">${icon}</span>
        <span><strong>${esc(c.label)}:</strong> ${esc(c.detail)}</span>
      </div>`;
    }).join('');
    const vNotesHtml = viewingResult.notes.length
      ? `<ul class="verdict-notes">${viewingResult.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>`
      : '';

    const sBuild = secondaryResult.build;
    const sCredit = sBuild.credit || { label: sBuild.source || 'Daddy Dont Miss', crestId: getActiveCrestIdForBuild(sBuild), url: '' };
    const sCrestId = sCredit.crestId || getActiveCrestIdForBuild(sBuild);
    const sLivery = (window.BB_CRESTS && window.BB_CRESTS.getCrestMeta(sCrestId).primary) || '#e09a3c';
    const sCrestSvg = window.BB_CRESTS ? window.BB_CRESTS.renderCrest(sCrestId, { size: 'lg', showRibbon: true, label: sCredit.label }) : '';
    const sIsLocked = lockedBuildId === sBuild.id;
    const sLabel = viewingIsPrimary ? '#2 Alternative' : '#1 Top Rec';

    const broHasHelmet = window.BB_PORTRAITS && window.BB_PORTRAITS.hasHelmet(bro);
    const broHasSprites = window.BB_PORTRAITS && window.BB_PORTRAITS.hasSprites(bro);
    const heroPortraitHtml = renderPortraitHtml(bro, pot.cssClass, activeBuild.role, 'portrait-hero');

    const activePortraitStatus = window.BB_PORTRAITS ? window.BB_PORTRAITS.getStatus() : { ready: false };
    let portraitHelperHint = '';
    if (!broHasSprites && bro.source !== 'manual') {
      portraitHelperHint = activePortraitStatus.ready
        ? `<button type="button" class="portrait-hint-btn" id="btnHeroPortraitHint" title="Restart Battle Brothers with mod_roster_dump v1.1.1 and press F5 to pull real portraits automatically">🔄 Press F5 in Game (v1.1.1)</button>`
        : `<button type="button" class="portrait-hint-btn" id="btnHeroPortraitHint" title="Load your Battle Brothers data_001.dat to see this bro's real face">🪖 Load data_001.dat</button>`;
    } else if (broHasSprites && !activePortraitStatus.ready) {
      portraitHelperHint = `<button type="button" class="portrait-hint-btn" id="btnHeroPortraitHint" title="Load your Battle Brothers data_001.dat to see this bro's real face">🪖 Load data_001.dat</button>`;
    }

    pane.innerHTML = `
      <!-- CONCEPT 3: THE MERCENARY GUILD HALL — HERO SPLIT -->
      <div class="guild-hero-grid">
        <!-- LEFT: COLLECTIBLE TIER MERCENARY CARD -->
        <article class="hero-bro-card ${pot.cssClass}">
          <div class="hero-tier-crown ${pot.cssClass}">
            <span class="hero-tier-crown-sub">TIER</span>
            <span class="hero-tier-crown-letter">${pot.tier}</span>
          </div>

          <div class="hero-bro-header">
            <h2 class="hero-bro-name">${esc(bro.name)}</h2>
            <div class="hero-bro-meta">
              <span>Lvl <strong>${bro.level}</strong></span>
              <span>·</span>
              <span>${esc(bro.background)}</span>
              ${proj.likelyWearingShield ? `<span>· 🛡 +${proj.equippedMDefBonus}</span>` : ''}
            </div>
            <div class="hero-bro-badges">
              <span class="tag ${isRoleAtk ? 'tag-atk' : 'tag-def'}">${isRoleAtk ? '⚔ ATTACK' : '🛡 DEFENSE'}</span>
              <span class="tier-badge ${pot.cssClass}">${pot.icon} ${esc(pot.label)} · ${pot.score}</span>
              ${bro.perkPts > 0 ? `<span class="tag tag-pp">${bro.perkPts} PP</span>` : ''}
              ${bro.source === 'manual' ? '<span class="tag tag-manual">Tryout</span>' : ''}
            </div>
          </div>

          <!-- TORCHLIT PORTRAIT STAGE -->
          <div class="hero-portrait-stage ${pot.cssClass}">
            <div class="stage-torch stage-torch-left" aria-hidden="true"></div>
            <div class="stage-torch stage-torch-right" aria-hidden="true"></div>
            ${heroPortraitHtml}
            <div class="hero-portrait-controls">
              ${broHasSprites
                ? `<button type="button" id="btnToggleHelmet" class="btn-helmet-toggle ${state.showHelmet ? 'helm-on' : 'helm-off'}" title="${broHasHelmet ? 'Toggle helmet on/off to see face, hair, beard & scars' : 'Bro has no helmet equipped'}">
                    ${state.showHelmet ? '🪖 Helmet: ON' : '🧑 Helmet: OFF'}
                  </button>`
                : portraitHelperHint}
              ${broHasSprites && !activePortraitStatus.ready ? portraitHelperHint : ''}
            </div>
          </div>

          <div class="hero-traits-row">
            ${traitChips.length || injuryChips.length ? traitChips.concat(injuryChips).join('') : '<span class="muted" style="font-size:11px;">No traits listed</span>'}
          </div>

          <div class="potential-strip ${pot.cssClass}" style="margin-top:6px; width:100%; justify-content:center; text-align:center;">
            <strong>Ceiling:</strong> ${esc(pot.headline)}
          </div>

          ${verdictBannerHtml}

          <!-- COMPACT 2-COLUMN LEVEL 11 STAT LEDGER -->
          <div class="hero-stats-ledger">
            <div class="ledger-title">Level 11 Projected Stats <span>(Before Gifted)</span></div>
            <div class="ledger-grid">${ledgerHtml}</div>
          </div>

          <div class="hero-card-footer-actions">
            <button id="btnCopyReport" class="btn btn-sm btn-amber" style="flex:1; justify-content:center;">📋 Copy Build Report</button>
            ${bro.source === 'manual' ? '<button id="btnDeleteManual" class="btn btn-sm btn-danger">🗑 Delete</button>' : ''}
          </div>
        </article>

        <!-- RIGHT: BUILD MASTER'S OFFICIAL VERDICT STAGE -->
        <div class="verdict-stage">
          <!-- #1 CROWNED VERDICT CONTRACT -->
          <div class="verdict-contract" style="--livery:${esc(vLivery)}">
            <div class="verdict-crown-crest" title="Build Guide Credit: ${esc(vCredit.label)}">
              ${vHeroCrest}
            </div>
            <div class="verdict-watermark" aria-hidden="true">${vWatermark}</div>
            <div class="verdict-wax-seal" aria-hidden="true"></div>

            <div class="verdict-inner">
              <div class="verdict-rank-row">
                <span class="verdict-rank-pill ${vIsLocked ? 'locked' : viewingIsPrimary ? 'primary' : 'alt'}">${vRankBadge}</span>
                <span class="fit-pill ${fitClass(viewingResult.fitTier)}">${esc(viewingResult.fitTier)} · ${viewingResult.score}</span>
              </div>

              <h3 class="verdict-build-title">${esc(vBuild.name)}</h3>
              <div class="verdict-credit-line">
                <span>Crafted by <strong>${esc(vCredit.label)}</strong></span>
                <span class="verdict-dot">·</span>
                <span class="verdict-role-inline ${isRoleAtk ? 'atk' : 'def'}">${isRoleAtk ? '⚔ Attack Role' : '🛡 Defense Role'}</span>
              </div>
              <p class="verdict-tagline">${esc(vBuild.tagline)}</p>
              <div class="verdict-golden-rule"><strong>Golden Rule:</strong> ${esc(vBuild.goldenRule)}</div>

              <div class="verdict-checks">${vChecksHtml}</div>
              ${vNotesHtml}

              <div class="verdict-actions">
                ${vCredit.url
                  ? `<a class="btn btn-verdict-guide" href="${esc(vCredit.url)}" target="_blank" rel="noopener" data-credit-link="1">Watch / Read ${esc(vCredit.label)} Guide ↗</a>`
                  : `<button type="button" class="btn btn-verdict-guide" id="btnOpenMastersFromVerdict">Explore Build Masters Gallery</button>`}
                <button class="btn ${vIsLocked ? 'btn-verdict-locked' : 'btn-amber'}" data-lock-build="${vBuild.id}">
                  ${vIsLocked ? '✓ Locked (Unlock)' : '🔒 Lock This Build'}
                </button>
              </div>
            </div>
          </div>

          <!-- #2 ALTERNATIVE STAMPED MINI-CONTRACT -->
          <div class="verdict-alt-banner" data-select-build="${sBuild.id}" style="--livery:${esc(sLivery)}" title="Click to preview ${esc(sBuild.name)}">
            <div class="alt-banner-crest">${sCrestSvg}</div>
            <div class="alt-banner-body">
              <div class="alt-banner-title">
                <span class="alt-banner-kicker">${sLabel}</span>
                <strong>${esc(sBuild.name)}</strong>
                ${sIsLocked ? '<span class="tag tag-lock">Locked</span>' : ''}
              </div>
              <div class="alt-banner-sub">Credit: ${esc(sCredit.label)} · ${esc(sBuild.role)} · <span class="fit-pill ${fitClass(secondaryResult.fitTier)}" style="padding:1px 6px; font-size:10px;">${esc(secondaryResult.fitTier)} · ${secondaryResult.score}</span></div>
            </div>
            <div class="alt-banner-actions">
              <button class="btn btn-sm ${sIsLocked ? 'btn-ghost' : 'btn-amber'}" data-lock-build="${sBuild.id}">${sIsLocked ? 'Unlock' : 'Lock'}</button>
              <button id="btnToggleCompare" class="btn btn-sm btn-ghost">${state.showCompareAll ? `Hide ${totalBuilds}` : `All ${totalBuilds} ▾`}</button>
            </div>
          </div>

          <div class="compare-drawer">${compareHtml}</div>

          <!-- ONE-TAP BUILD MASTER MEDALLION DOCK -->
          <div class="masters-dock-wrap">
            <div class="masters-dock-header">
              <span>⚡ One-Tap Build Master Switcher</span>
              <span class="muted" style="font-size:10.5px;">Active: <strong>${esc(getActiveMode().name)}</strong> (${totalBuilds} builds)</span>
            </div>
            ${renderMastersDockHtml()}
          </div>
        </div>
      </div>

      <!-- QUICK STAT CALLOUTS & COLLAPSIBLE FULL 9-COLUMN TABLE -->
      <div class="section-card guild-stats-drawer-card">
        <div class="proj-callouts" style="margin-top:0;">
          <div class="callout-box">
            <div class="callout-label">Gear Fatigue Penalty</div>
            <div class="callout-val">-${proj.gearFatPenalty} Fat${proj.flags.hasStrong ? ` (Strong ignores 10 Init!)` : ''}</div>
          </div>
          <div class="callout-box">
            <div class="callout-label">Est. Qatal Free Init</div>
            <div class="callout-val" style="color:${proj.estimatedFreeInitQatal >= 140 ? '#8ee3a7' : proj.estimatedFreeInitQatal >= 132 ? '#f5b95b' : 'var(--text-main)'}">${fmtNum(proj.estimatedFreeInitQatal)} <span class="muted" style="font-weight:400;">(target 140+)</span></div>
          </div>
          <div class="callout-box">
            <div class="callout-label">HP w/ 3 Rolls + Colossus</div>
            <div class="callout-val">${proj.estHpWith3Rolls} → <strong>${proj.estHpWithColossus} HP</strong></div>
          </div>
          <div class="callout-box">
            <div class="callout-label">Perks Picked (${bro.perks.length}/10${missingPerkCount > 0 ? ` · ${missingPerkCount} missing` : ''})</div>
            <div class="callout-val" style="font-size:11.5px; font-weight:600;">${calloutPerksHtml}</div>
          </div>
        </div>

        <div class="stats-drawer-toggle-row">
          <span class="muted" style="font-size:11.5px;"><strong>Role Rationale:</strong> ${esc(ev.roleRationale)}</span>
          <button id="btnToggleFullStats" type="button" class="btn btn-sm btn-ghost">
            ${state.showFullStats ? '▲ Hide Full Stat Table' : '▼ Full 9-Column Stat Table &amp; Trait Math'}
          </button>
        </div>

        ${state.showFullStats ? `
          <div class="table-wrap" style="margin-top:10px;">
            <table class="proj-table">
              <thead>
                <tr>
                  <th>Stat</th>
                  <th class="num">Base</th>
                  <th class="num">Trait</th>
                  <th class="num">Eff. Naked</th>
                  <th class="num">Equipped</th>
                  <th style="text-align:center;">Stars</th>
                  <th class="num">Rem. Gain</th>
                  <th class="num">Proj. L11</th>
                  <th class="num">w/ Gifted</th>
                </tr>
              </thead>
              <tbody>${statRows}</tbody>
            </table>
          </div>
          ${proj.traitImpacts.length ? `<div class="trait-impacts">
            ${proj.traitImpacts.map((ti) => `<div class="impact-row ${ti.trait.polarity}">
              <strong>${esc(ti.trait.name)}</strong>${ti.modText ? ` (${esc(ti.modText)})` : ''}: ${esc(ti.buildNote || ti.trait.summary)}
            </div>`).join('')}
          </div>` : ''}
        ` : ''}
      </div>

      <!-- CONNECTED PERK PROGRESSION TIMELINE (CONCEPT 3) -->
      ${perkTimelineHtml}

      <!-- DETAILED PERK PROGRESSION & STAT LEVELING -->
      <div class="section-card">
        <div class="section-header">
          <h3 class="section-title"><span class="step-num">4</span> Perk Progression &amp; Stat Leveling — ${esc(activeBuild.name)}</h3>
          <span class="tag ${isRoleAtk ? 'tag-atk' : 'tag-def'}">${activeBuild.role} · ${plan.pickedCount}/10 picked${plan.offPlanPerks.length ? ` · ${plan.offPlanPerks.length} off-plan` : ''}</span>
        </div>

        <div class="perk-leveling-grid">
          <div>
            ${missingPerksBannerHtml}
            <div class="perk-list">${perkRowsHtml}</div>
            ${offplanHtml}
          </div>

          <div class="leveling-card">
            <div class="lvl-box">
              <div class="lvl-box-title always">▲ Always Level Every Turn</div>
              <div class="stat-chip-row">
                ${activeBuild.statLeveling.always.map((x) => `<span class="stat-chip always">${esc(x)}</span>`).join('')}
              </div>
            </div>
            <div class="lvl-box">
              <div class="lvl-box-title secondary">◆ 3rd Roll / Patch Targets</div>
              <div class="stat-chip-row">
                ${activeBuild.statLeveling.secondary.map((x) => `<span class="stat-chip secondary">${esc(x)}</span>`).join('')}
              </div>
              <p style="margin:8px 0 0; font-size:12px; color:var(--text-dim);">${esc(activeBuild.statLeveling.notes)}</p>
            </div>
            <div class="lvl-box">
              <div class="lvl-box-title avoid">✕ Avoid Leveling</div>
              <div class="stat-chip-row">
                ${activeBuild.statLeveling.avoid.map((x) => `<span class="stat-chip avoid">${esc(x)}</span>`).join('')}
              </div>
            </div>
            <div class="lvl-box">
              <div class="lvl-box-title tip">💡 Tactical Playtip (${esc((activeBuild.credit && activeBuild.credit.label) || activeBuild.source)})</div>
              <p style="margin:0; font-size:12px; color:var(--text-dim);">${esc(activeBuild.klevinduckTip)}</p>
            </div>
            <div class="lvl-box notes-box">
              <div class="lvl-box-title" style="color:var(--text-dim);">📝 Your Campaign Notes (Auto-Saved)</div>
              <textarea id="broNotes" placeholder="Track planned weapon, armor, or Arena wins…">${esc(state.notes[bro.id] || '')}</textarea>
            </div>
          </div>
        </div>
      </div>
    `;

    // Wire detail events
    pane.querySelectorAll('[data-select-build]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('[data-lock-build]') || e.target.closest('[data-credit-link]') || e.target.closest('#btnToggleCompare')) return;
        state.previewBuildId = el.getAttribute('data-select-build');
        renderDetailPane(evaluated);
      });
    });

    pane.querySelectorAll('[data-lock-build]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const bid = btn.getAttribute('data-lock-build');
        if (state.lockedBuilds[bro.id] === bid) {
          delete state.lockedBuilds[bro.id];
          showToast(`Unlocked build for ${bro.name}`);
        } else {
          state.lockedBuilds[bro.id] = bid;
          state.previewBuildId = bid;
          showToast(`Locked ${window.BB_DATA.BUILDS_BY_ID[bid].shortName} for ${bro.name}`);
        }
        saveState();
        renderAll();
      });
    });

    pane.querySelectorAll('[data-dock-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = resolveModeId(btn.getAttribute('data-dock-mode'));
        if (state.buildPack === nextMode) return;
        state.buildPack = nextMode;
        state.buildFilter = null;
        state.previewBuildId = null;
        const ps = $('packSelect');
        if (ps) ps.value = nextMode;
        saveState();
        renderAll();
        const m = getActiveMode();
        showToast(`Switched to ${m.name} (${m.buildIds.length} builds)`);
      });
    });

    const helmBtn = $('btnToggleHelmet');
    if (helmBtn) {
      helmBtn.addEventListener('click', () => {
        state.showHelmet = !state.showHelmet;
        helmBtn.textContent = state.showHelmet ? '🪖 Helmet: ON' : '🧑 Helmet: OFF';
        helmBtn.classList.toggle('helm-on', state.showHelmet);
        helmBtn.classList.toggle('helm-off', !state.showHelmet);
        hydrateVisiblePortraits();
      });
    }

    const hintBtn = $('btnHeroPortraitHint');
    if (hintBtn) {
      hintBtn.addEventListener('click', () => {
        updatePortraitStatusUI();
        openModal('modalPortraits');
      });
    }

    const mastersVerdictBtn = $('btnOpenMastersFromVerdict');
    if (mastersVerdictBtn) {
      mastersVerdictBtn.addEventListener('click', () => openGuideToTab('masters'));
    }

    const fullStatsBtn = $('btnToggleFullStats');
    if (fullStatsBtn) {
      fullStatsBtn.addEventListener('click', () => {
        state.showFullStats = !state.showFullStats;
        renderDetailPane(evaluated);
      });
    }

    const toggleCmp = $('btnToggleCompare');
    if (toggleCmp) {
      toggleCmp.addEventListener('click', (e) => {
        e.stopPropagation();
        state.showCompareAll = !state.showCompareAll;
        renderDetailPane(evaluated);
      });
    }

    const copyBtn = $('btnCopyReport');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        const md = window.BB_ENGINE.formatMarkdownReport(ev, activeBuild.id);
        navigator.clipboard.writeText(md).then(
          () => showToast('Build report copied to clipboard!'),
          () => showToast('Clipboard blocked — copy manually')
        );
      });
    }

    const delBtn = $('btnDeleteManual');
    if (delBtn) {
      delBtn.addEventListener('click', () => {
        state.manualBros = state.manualBros.filter((b) => b.id !== bro.id);
        delete state.lockedBuilds[bro.id];
        delete state.notes[bro.id];
        state.selectedBroId = null;
        saveState();
        renderAll();
        showToast(`Deleted tryout ${bro.name}`);
      });
    }

    const wsBtn = $('btnToggleWaterSkin');
    if (wsBtn) {
      wsBtn.addEventListener('click', () => {
        if (state.waterSkinPreviewIds[bro.id]) {
          delete state.waterSkinPreviewIds[bro.id];
          showToast(`Showing actual injured stats for ${bro.name}`);
        } else {
          state.waterSkinPreviewIds[bro.id] = true;
          showToast(`Previewing ${bro.name} cured with Water Skin`);
        }
        renderAll();
      });
    }

    const notesEl = $('broNotes');
    if (notesEl) {
      notesEl.addEventListener('input', () => {
        state.notes[bro.id] = notesEl.value;
        saveState();
      });
    }

    hydrateVisiblePortraits();
  }

  function renderCompanyPlaque() {
    const plaque = $('companyBannerPlaque');
    if (!plaque) return;
    const dump = getActiveDump();
    const companyName = (dump && dump.companyName) ? String(dump.companyName).trim() : '';
    if (!companyName) {
      plaque.classList.add('hidden');
      plaque.innerHTML = '';
      document.title = 'Battle Brothers — Bro Build Advisor';
      return;
    }

    const originName = (dump && dump.originName) ? String(dump.originName).trim() : '';
    const dayStr = (dump && dump.day != null && dump.day > 0) ? `Day ${dump.day}` : '';
    const subParts = [];
    subParts.push(originName || 'Mercenary Band');
    if (dayStr) subParts.push(dayStr);

    const wordsHtml = companyName
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => `<span class="company-word">${esc(w)}</span>`)
      .join(' ');

    plaque.innerHTML = `
      <div class="company-divider" aria-hidden="true"></div>
      <div class="company-logo-stack">
        <div class="company-logo-title" title="${esc(companyName)}">${wordsHtml}</div>
        <div class="company-logo-rule" aria-hidden="true"></div>
        <div class="company-logo-sub">${esc(subParts.join(' · '))}</div>
      </div>
    `;
    plaque.classList.remove('hidden');
    document.title = `${companyName} — Battle Brothers Build Advisor`;
  }

  function renderAll() {
    renderModeHeader();
    renderCompanyPlaque();
    const evaluated = getEvaluatedRoster();
    renderCompSummary(evaluated);
    const filtered = getFilteredRoster(evaluated);
    renderRosterList(filtered);
    renderDetailPane(evaluated);
  }

  // ==================== MODALS ====================
  function openModal(id) { $(id).classList.remove('hidden'); }
  function closeModal(id) { $(id).classList.add('hidden'); }

  function loadRawText(rawText, sourceName) {
    const parsed = window.BB_PARSER.parseLogContent(rawText);
    if (!parsed.dumps || parsed.dumps.length === 0) {
      showToast('No ROSTER_DUMP blocks found in input');
      return false;
    }
    state.dumps = parsed.dumps;
    state.activeDumpIndex = state.dumps.length - 1;
    state.selectedBroId = null;
    updateDumpSelector();
    renderAll();
    const latest = state.dumps[state.activeDumpIndex];
    showToast(`Loaded ${latest.label} from ${sourceName}`);
    return true;
  }

  // Manual Recruit modal state
  const manualForm = { stars: {}, traitIds: new Set() };

  function initManualModal() {
    const statsGrid = $('manualStatsGrid');
    const defaults = { hp: 58, fat: 98, res: 38, init: 105, matk: 56, ratk: 36, mdef: 5, rdef: 2 };
    statsGrid.innerHTML = window.BB_ENGINE.STAT_KEYS.map((k) => {
      manualForm.stars[k] = 0;
      return `<div class="manual-stat-card">
        <label for="ms_${k}">${window.BB_ENGINE.STAT_LABELS[k]}</label>
        <input id="ms_${k}" type="number" value="${defaults[k]}" />
        <div class="star-btn-row" data-star-stat="${k}">
          ${[0, 1, 2, 3].map((s) => `<button type="button" class="star-btn ${s === 0 ? 'active' : ''}" data-val="${s}">${s === 0 ? '0' : '★'.repeat(s)}</button>`).join('')}
        </div>
      </div>`;
    }).join('');

    statsGrid.querySelectorAll('.star-btn-row').forEach((row) => {
      const k = row.getAttribute('data-star-stat');
      row.querySelectorAll('.star-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          manualForm.stars[k] = parseInt(btn.getAttribute('data-val'), 10);
          row.querySelectorAll('.star-btn').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
        });
      });
    });

    renderTraitPicker('');
    $('mTraitFilter').addEventListener('input', (e) => renderTraitPicker(e.target.value));
  }

  function renderTraitPicker(query) {
    const q = String(query || '').trim().toLowerCase();
    const list = window.BB_DATA.TRAITS.filter((t) =>
      !q || t.name.toLowerCase().includes(q) || t.summary.toLowerCase().includes(q) || t.visualIcon.toLowerCase().includes(q)
    );
    const box = $('manualTraitPicker');
    box.innerHTML = list.map((t) => {
      const active = manualForm.traitIds.has(t.id);
      return `<button type="button" class="trait-pick-btn ${active ? 'active' : ''}" data-trait-id="${t.id}" title="${esc(t.visualIcon + ' — ' + t.summary)}">${esc(t.name)}</button>`;
    }).join('');
    box.querySelectorAll('.trait-pick-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-trait-id');
        if (manualForm.traitIds.has(id)) manualForm.traitIds.delete(id);
        else manualForm.traitIds.add(id);
        btn.classList.toggle('active');
      });
    });
  }

  let guideBuildsFilter = 'all';

  function renderGuideTab(tab) {
    const box = $('guideContent');
    if (tab === 'masters') {
      const activeMode = getActiveMode();
      const groups = [
        { key: 'meta', title: '🏆 Meta Compilations' },
        { key: 'youtube', title: '📺 YouTube Build Masters' },
        { key: 'reddit', title: '💬 Reddit Community Modes (r/BattleBrothers)' }
      ];
      box.innerHTML = groups.map((g) => {
        const list = (window.BB_DATA.MODES || []).filter((m) => m.group === g.key);
        const cards = list.map((m) => {
          const isActive = m.id === activeMode.id;
          const crestSvg = window.BB_CRESTS
            ? window.BB_CRESTS.renderCrest(m.crestId, { size: 'hero', showRibbon: true, label: m.name })
            : '';
          const platLabel = m.platform === 'youtube' ? 'YouTube' : m.platform === 'reddit' ? 'Reddit' : 'Compilation';
          const buildChips = m.buildIds.slice(0, 6).map((bid) => {
            const b = window.BB_DATA.BUILDS_BY_ID[bid];
            return b ? `<span class="master-build-chip">${esc(b.shortName)}</span>` : '';
          }).join('') + (m.buildIds.length > 6 ? `<span class="master-build-chip">+${m.buildIds.length - 6} more</span>` : '');
          const linksHtml = (m.links || []).map((lk) =>
            `<a class="credit-link-pill" href="${esc(lk.url)}" target="_blank" rel="noopener">${esc(lk.label)} ↗</a>`
          ).join('');
          return `<div class="master-card ${isActive ? 'is-active' : ''}" style="--livery:${esc(m.accent || '#e09a3c')}">
            <div class="master-card-head">
              <div class="master-crest-halo">${crestSvg}</div>
              <h3 class="master-card-name">${esc(m.name)}</h3>
              <div class="master-card-meta">
                <span class="platform-badge ${esc(m.platform || 'meta')}">${platLabel}</span>
                ${m.handle ? `<span class="mode-credit-handle">${esc(m.handle)}</span>` : ''}
                <span class="muted" style="font-size:11px;">${m.buildIds.length} builds</span>
              </div>
            </div>
            <p class="master-card-philosophy">${esc(m.philosophy || m.tagline)}</p>
            <div class="master-build-chips">${buildChips}</div>
            ${linksHtml ? `<div class="master-card-links">${linksHtml}</div>` : ''}
            <div class="master-card-footer">
              <button class="btn btn-sm master-activate-btn ${isActive ? 'btn-ghost' : 'btn-amber'}" data-activate-mode="${esc(m.id)}">
                ${isActive ? '✓ Active Mode' : `⚔ Activate ${esc(m.shortName)}`}
              </button>
            </div>
          </div>`;
        }).join('');
        return `<div class="masters-group-title">${g.title}</div><div class="masters-gallery">${cards}</div>`;
      }).join('');

      box.querySelectorAll('[data-activate-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = resolveModeId(btn.getAttribute('data-activate-mode'));
          state.buildPack = id;
          state.buildFilter = null;
          state.previewBuildId = null;
          const sel = $('packSelect');
          if (sel) sel.value = id;
          saveState();
          closeModal('modalGuide');
          renderAll();
          const m = getActiveMode();
          showToast(`Activated ${m.name} (${m.buildIds.length} builds)`);
        });
      });
    } else if (tab === 'traits') {
      box.innerHTML = `<table class="guide-table">
        <thead><tr><th>Trait</th><th>Visual Icon</th><th>Effect &amp; Build Impact</th></tr></thead>
        <tbody>
          ${window.BB_DATA.TRAITS.map((t) => `<tr>
            <td><strong>${esc(t.name)}</strong></td>
            <td class="muted">${esc(t.visualIcon)}</td>
            <td>${esc(t.summary)}</td>
          </tr>`).join('')}
        </tbody>
      </table>`;
    } else if (tab === 'builds') {
      const modeList = window.BB_DATA.MODES || [];
      const filteredBuilds = guideBuildsFilter === 'all'
        ? window.BB_DATA.BUILDS
        : (window.BB_DATA.MODES_BY_ID[guideBuildsFilter]
          ? window.BB_DATA.MODES_BY_ID[guideBuildsFilter].buildIds.map((id) => window.BB_DATA.BUILDS_BY_ID[id]).filter(Boolean)
          : window.BB_DATA.BUILDS);
      const filterBar = `<div class="builds-guide-filter">
        <span class="muted" style="font-size:12px;">Showing <strong>${filteredBuilds.length}</strong> of ${window.BB_DATA.BUILDS.length} archetypes</span>
        <select id="guideBuildsModeFilter" class="control-select control-select-sm">
          <option value="all" ${guideBuildsFilter === 'all' ? 'selected' : ''}>Filter: All 21 Builds</option>
          ${modeList.map((m) => `<option value="${esc(m.id)}" ${guideBuildsFilter === m.id ? 'selected' : ''}>${esc(m.name)} (${m.buildIds.length})</option>`).join('')}
        </select>
      </div>`;
      box.innerHTML = filterBar + filteredBuilds.map((b) => `<div class="guide-build-card">
        <h3 style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
          ${esc(b.name)}
          <span class="tag ${b.role === 'Attack' ? 'tag-atk' : 'tag-def'}">${b.role}</span>
          ${renderBuildCreditChip(b)}
        </h3>
        <div style="font-size:12px; color:var(--text-dim); margin-bottom:4px;"><strong>Thresholds:</strong> ${esc(b.thresholdsText)}</div>
        <div style="font-size:12px; color:var(--text-dim); margin-bottom:4px;"><strong>Leveling:</strong> Always ${esc(b.statLeveling.always.join(', '))} · 3rd roll ${esc(b.statLeveling.secondary.join(', '))}</div>
        <div style="font-size:12px; color:var(--amber-bright);"><strong>Perks:</strong> ${b.perks.map((p) => `Lvl ${p.level} ${esc(p.primary)}${p.alternatives.length ? '/' + esc(p.alternatives.join('/')) : ''}`).join(' → ')}</div>
      </div>`).join('');
      const fSel = $('guideBuildsModeFilter');
      if (fSel) {
        fSel.addEventListener('change', (e) => {
          guideBuildsFilter = e.target.value;
          renderGuideTab('builds');
        });
      }
    } else {
      box.innerHTML = `<div class="guide-build-card">
        <h3>Bro Potential Tier Rubric (S / A / B / C / D)</h3>
        <p style="color:var(--text-dim); font-size:12.5px;">Each bro is graded on his <strong>highest ceiling across 5 tracks</strong> (Frontline Melee, Tank, Ranged DPS, Init Assassin, and Bannerman), factoring Level 11 stat projections, elite traits, and permanent injuries:</p>
        <ul style="color:var(--text-dim); font-size:12.5px; line-height:1.7;">
          <li><strong>👑 S-Tier · God Bro (85+):</strong> Rare late-game carries (e.g., 92+ MAtk &amp; 36+ MDef w/ strong Fat/Iron Lungs, 40+ MDef Tank w/ Tiny/Iron Lungs, or 95+ RAtk).</li>
          <li><strong>⭐ A-Tier · Keeper (68–84):</strong> Core Crisis-2+ roster staples (85+ MAtk &amp; 28+ MDef, 34+ MDef Fat Neutral/Tank/Shield Mace, 88+ RAtk Thrower, 140+ free-Init Qatal).</li>
          <li><strong>◆ B-Tier · Solid (55–67):</strong> Dependable mid-to-late-game contributors, Hybrids, and Bannerman candidates.</li>
          <li><strong>● C-Tier · Tempo (42–54):</strong> Early-to-mid-game bridge bros who carry fights before replacements arrive.</li>
          <li><strong>✕ D-Tier · Fodder (&lt;42):</strong> Low ceiling or crippled by permanent injuries (e.g., Missing Finger, Collapsed Lung, Missing Eye).</li>
        </ul>
      </div>
      <div class="guide-build-card">
        <h3>Level 11 Stat Projection Math (Before Gifted)</h3>
        <p style="color:var(--text-dim); font-size:12.5px;">Remaining levels = <code>11 - currentLevel</code>. Expected average gain per remaining level:</p>
        <ul style="color:var(--text-dim); font-size:12.5px; line-height:1.7;">
          <li><strong>MAtk &amp; MDef (and RDef):</strong> 0★ = +2.0 (+20 over 10 lvls) · 1★ = +2.5 (+25) · 2★ = +3.0 (+30) · 3★ = +3.5 (+35)</li>
          <li><strong>RAtk (and HP / Fatigue / Resolve):</strong> 0★ = +3.0 (+30) · 1★ = +3.5 (+35) · 2★ = +4.0 (+40) · 3★ = +4.5 (+45)</li>
          <li><strong>Initiative:</strong> 0★ = +4.0 (+40) · 1★ = +4.5 (+45) · 2★ = +5.0 (+50) · 3★ = +5.5 (+55)</li>
          <li><strong>Trait handling:</strong> <code>log.html</code> gives naked pre-trait <em>Base</em> and equipped <em>Curr</em>. This app computes <code>Effective Naked = Base + Trait Flat Mods</code> before projecting.</li>
          <li><strong>Strong trait:</strong> Ignores the first 10 gear Fatigue penalty on Initiative (huge for Qatal Dagger hitting 140+ free Init).</li>
        </ul>
      </div>`;
    }
  }

  function renderSkinMenu() {
    const pop = $('skinPopover');
    if (!pop) return;
    pop.innerHTML = `<div class="skin-popover-title">🎨 Equipment Skin</div>` + SKINS.map((sk) => {
      const active = sk.id === state.skin;
      return `<button type="button" class="skin-option ${active ? 'active' : ''}" role="menuitem" data-skin-id="${sk.id}">
        <span class="skin-swatches" aria-hidden="true">
          <span style="background:${sk.swatches[0]}"></span>
          <span style="background:${sk.swatches[1]}"></span>
          <span style="background:${sk.swatches[2]}"></span>
        </span>
        <span class="skin-option-text">
          <span class="skin-option-name">${sk.icon} ${esc(sk.name)}</span>
          <span class="skin-option-sub">${esc(sk.subtitle)}</span>
        </span>
        ${active ? '<span class="skin-option-check">✓</span>' : ''}
      </button>`;
    }).join('');
    pop.querySelectorAll('[data-skin-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        applySkin(btn.getAttribute('data-skin-id'), false);
        closeSkinMenu();
      });
    });
  }

  function closeSkinMenu() {
    const pop = $('skinPopover');
    const btn = $('btnSkinMenu');
    if (pop) pop.classList.add('hidden');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  function applySkin(skinId, silent) {
    const sk = SKINS_BY_ID[skinId] || SKINS_BY_ID.dark_iron;
    state.skin = sk.id;
    document.documentElement.dataset.skin = sk.id;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', sk.themeColor);
    const sw = $('skinTriggerSwatch');
    if (sw) sw.style.background = `linear-gradient(135deg, ${sk.swatches[1]} 0%, ${sk.swatches[0]} 100%)`;
    const lbl = $('skinTriggerLabel');
    if (lbl) lbl.textContent = `${sk.icon} ${sk.name}`;
    try { localStorage.setItem(SKIN_STORAGE_KEY, sk.id); } catch (_) { /* ignore */ }
    renderSkinMenu();
    if (!silent) {
      saveState();
      showToast(`Skin: ${sk.icon} ${sk.name}`);
    }
  }

  // ==================== INIT ====================
  async function init() {
    loadLocalState();
    applySkin(state.skin, true);
    initManualModal();

    // Wire skin switcher popover
    const btnSkin = $('btnSkinMenu');
    const popSkin = $('skinPopover');
    if (btnSkin && popSkin) {
      btnSkin.addEventListener('click', (e) => {
        e.stopPropagation();
        const willOpen = popSkin.classList.contains('hidden');
        popSkin.classList.toggle('hidden', !willOpen);
        btnSkin.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      });
      document.addEventListener('click', (e) => {
        if (!e.target.closest('#skinSwitcher')) closeSkinMenu();
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeSkinMenu();
      });
    }

    // Wire toolbar controls
    $('btnSync').addEventListener('click', () => syncFromServer(true));
    $('chkAutoSync').addEventListener('change', startAutoSync);
    $('dumpSelector').addEventListener('change', (e) => {
      const idx = parseInt(e.target.value, 10);
      if (!isNaN(idx)) {
        state.activeDumpIndex = idx;
        state.selectedBroId = null;
        renderAll();
      }
    });

    populateModeSelect();
    $('packSelect').addEventListener('change', (e) => {
      state.buildPack = resolveModeId(e.target.value);
      state.buildFilter = null;
      state.previewBuildId = null;
      saveState();
      renderAll();
      const m = getActiveMode();
      showToast(`Switched to ${m.name} (${m.buildIds.length} builds)`);
    });

    $('chkRespectPerks').addEventListener('change', (e) => {
      state.respectPerks = e.target.checked;
      renderAll();
    });
    $('sortSelect').addEventListener('change', (e) => {
      state.sort = e.target.value;
      renderAll();
    });
    $('searchInput').addEventListener('input', (e) => {
      state.search = e.target.value;
      renderAll();
    });

    document.querySelectorAll('#filterPills .pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        state.filter = pill.getAttribute('data-filter');
        state.buildFilter = null;
        syncFilterPills();
        renderAll();
      });
    });

    // Modals open/close
    $('btnPaste').addEventListener('click', () => openModal('modalPaste'));
    $('btnAddManual').addEventListener('click', () => openModal('modalManual'));
    $('btnGuide').addEventListener('click', () => {
      openGuideToTab('masters');
    });

    // Real Portraits modal & local data_001.dat loader (GitHub Pages / offline)
    const btnPortraits = $('btnPortraits');
    if (btnPortraits) {
      btnPortraits.addEventListener('click', () => {
        updatePortraitStatusUI();
        openModal('modalPortraits');
      });
    }
    const handleDatFile = async (file) => {
      if (!file || !window.BB_PORTRAITS) return;
      const pWrap = $('datProgressWrap');
      const pBar = $('datProgressBar');
      const pTxt = $('datProgressText');
      if (pWrap) pWrap.classList.remove('hidden');
      try {
        const res = await window.BB_PORTRAITS.importDatFile(file, (pct, msg) => {
          if (pBar) pBar.style.width = `${pct}%`;
          if (pTxt) pTxt.textContent = msg;
        });
        updatePortraitStatusUI();
        renderAll();
        showToast(`Loaded ${res.spriteCount} real Battle Brothers sprites locally!`);
      } catch (err) {
        if (pTxt) pTxt.textContent = `Error: ${err.message || err}`;
        showToast(`Portrait import failed: ${err.message || err}`);
      }
    };
    const datInp = $('datFileInput');
    if (datInp) {
      datInp.addEventListener('change', (e) => {
        if (e.target.files && e.target.files[0]) handleDatFile(e.target.files[0]);
      });
    }
    const datDz = $('datDropZone');
    if (datDz) {
      ['dragenter', 'dragover'].forEach((ev) => datDz.addEventListener(ev, (e) => { e.preventDefault(); datDz.classList.add('dragover'); }));
      ['dragleave', 'drop'].forEach((ev) => datDz.addEventListener(ev, (e) => { e.preventDefault(); datDz.classList.remove('dragover'); }));
      datDz.addEventListener('drop', (e) => {
        if (e.dataTransfer.files && e.dataTransfer.files[0]) handleDatFile(e.dataTransfer.files[0]);
      });
    }
    const btnClearPortraits = $('btnClearPortraitCache');
    if (btnClearPortraits) {
      btnClearPortraits.addEventListener('click', async () => {
        if (!window.BB_PORTRAITS) return;
        await window.BB_PORTRAITS.clearLocalCache();
        updatePortraitStatusUI();
        renderAll();
        showToast('Cleared cached browser portraits');
      });
    }

    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.getAttribute('data-close')));
    });
    document.querySelectorAll('.modal-backdrop').forEach((bg) => {
      bg.addEventListener('click', (e) => {
        if (e.target === bg) bg.classList.add('hidden');
      });
    });

    // Guide tabs
    document.querySelectorAll('[data-guide-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-guide-tab]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        renderGuideTab(btn.getAttribute('data-guide-tab'));
      });
    });

    // Paste / Drag-Drop modal
    $('btnParsePaste').addEventListener('click', () => {
      if (loadRawText($('pasteTextarea').value, 'pasted text')) {
        closeModal('modalPaste');
      }
    });
    $('fileInput').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (loadRawText(reader.result, file.name)) closeModal('modalPaste');
      };
      reader.readAsText(file);
    });
    const dz = $('dropZone');
    ['dragenter', 'dragover'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('dragover'); }));
    ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('dragover'); }));
    dz.addEventListener('drop', (e) => {
      const file = e.dataTransfer.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (loadRawText(reader.result, file.name)) closeModal('modalPaste');
      };
      reader.readAsText(file);
    });

    // Manual Recruit submit
    $('btnSubmitManual').addEventListener('click', () => {
      const input = {
        name: $('mName').value.trim() || 'Recruit Tryout',
        background: $('mBg').value.trim() || 'Tryout',
        level: parseInt($('mLevel').value, 10) || 1,
        statsIncludeTraits: $('mIncludesTraits').checked,
        traitIds: Array.from(manualForm.traitIds)
      };
      window.BB_ENGINE.STAT_KEYS.forEach((k) => {
        input[k] = parseInt($('ms_' + k).value, 10) || 0;
        input[k + 'Stars'] = manualForm.stars[k] || 0;
      });
      const bro = window.BB_PARSER.createManualBro(input);
      state.manualBros.push(bro);
      state.selectedBroId = bro.id;
      state.previewBuildId = null;
      state.filter = 'all';
      state.buildFilter = null;
      syncFilterPills();
      saveState();
      closeModal('modalManual');
      renderAll();
      showToast(`Evaluated ${bro.name}!`);
    });

    // First sync attempt
    // Register Service Worker for installable Android PWA (relative path works on GitHub Pages too!)
    if (isHttp && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      $('btnInstallApp').classList.remove('hidden');
      const mBtn = $('btnInstallAppModal');
      if (mBtn) mBtn.classList.remove('hidden');
    });
    const runInstall = async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      try { await deferredInstallPrompt.userChoice; } catch (_) {}
      deferredInstallPrompt = null;
      $('btnInstallApp').classList.add('hidden');
      const mBtn = $('btnInstallAppModal');
      if (mBtn) mBtn.classList.add('hidden');
    };
    $('btnInstallApp').addEventListener('click', runInstall);
    const modalInstallBtn = $('btnInstallAppModal');
    if (modalInstallBtn) modalInstallBtn.addEventListener('click', runInstall);

    // Connect modal wiring
    $('btnConnect').addEventListener('click', () => {
      $('sourceModeSelect').value = state.sourceMode;
      $('deckUrlInput').value = state.deckUrl;
      renderConnectUrls();
      openModal('modalConnect');
    });
    wireCopyButtons(document);
    $('btnSaveDeckUrl').addEventListener('click', () => {
      state.sourceMode = $('sourceModeSelect').value;
      state.deckUrl = $('deckUrlInput').value.trim().replace(/\/+$/, '');
      state.lastFileSignature = '';
      saveState();
      syncFromServer(true);
      loadServerHealth();
      showToast(state.sourceMode === 'deck' ? 'Switched to Steam Deck source!' : 'Switched to Auto source (PC + Relayed Deck)');
    });

    const lockBtn = $('btnLockDevice');
    if (lockBtn) {
      lockBtn.addEventListener('click', () => {
        savePin('');
        closeModal('modalConnect');
        state.dumps = [];
        renderAll();
        showPinLock('Device locked. Enter your 4-digit PIN to reconnect.');
      });
    }

    // PIN unlock form wiring
    const pinForm = $('pinForm');
    const pinInput = $('pinInput');
    const pinError = $('pinError');
    const submitPin = async () => {
      const val = (pinInput.value || '').trim();
      if (!/^\d{4}$/.test(val)) {
        pinError.textContent = 'Please enter exactly 4 digits.';
        return;
      }
      pinError.textContent = 'Checking PIN…';
      $('btnUnlockPin').disabled = true;
      try {
        const res = await fetch(getApiBase() + '/api/verify-pin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin: val }),
          cache: 'no-store'
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          pinError.textContent = data.error || 'Incorrect 4-digit PIN.';
          pinInput.value = '';
          pinInput.focus();
          return;
        }
        savePin(val);
        hidePinLock();
        const unlockedOk = await syncFromServer(true);
        if (unlockedOk) {
          await loadServerState();
          await loadServerHealth();
          $('packSelect').value = state.buildPack;
        }
        renderAll();
        startAutoSync();
        showToast('Unlocked! PIN saved on this device.');
      } catch (_) {
        pinError.textContent = 'Could not reach server. Try again.';
      } finally {
        $('btnUnlockPin').disabled = false;
      }
    };
    if (pinForm) {
      pinForm.addEventListener('submit', (e) => {
        e.preventDefault();
        submitPin();
      });
    }
    if (pinInput) {
      pinInput.addEventListener('input', () => {
        pinInput.value = pinInput.value.replace(/\D/g, '').slice(0, 4);
        if (pinInput.value.length === 4) submitPin();
      });
    }

    // Wire offline / flight mode Steam Deck banner controls
    applyQuickConnectButtons();
    const hotspotInp = $('offlineHotspotIp');
    const openDeckUrl = (url) => {
      window.location.href = url;
    };
    const btnHotspot = $('btnOpenHotspotDeck');
    if (btnHotspot) {
      btnHotspot.addEventListener('click', () => {
        const ip = ((hotspotInp && hotspotInp.value) || state.hotspotIp || '')
          .trim()
          .replace(/^https?:\/\//i, '')
          .replace(/\/.*$/, '')
          .replace(/:8766$/, '');
        if (!ip) {
          showToast('Enter your Steam Deck hotspot IP first');
          return;
        }
        state.hotspotIp = ip;
        try { localStorage.setItem(HOTSPOT_IP_KEY, ip); } catch (_) {}
        openDeckUrl(`http://${ip}:8766/`);
      });
    }
    const btnPcWifi = $('btnOpenPcWifi');
    if (btnPcWifi) btnPcWifi.addEventListener('click', () => {
      const ip = (state.quickConnect && state.quickConnect.pcWifiIp) || '';
      if (ip) openDeckUrl(`http://${ip}:8766/`);
    });
    const btnHomeDeck = $('btnOpenHomeDeck');
    if (btnHomeDeck) btnHomeDeck.addEventListener('click', () => {
      const ip = (state.quickConnect && state.quickConnect.homeDeckIp) || '';
      if (ip) openDeckUrl(`http://${ip}:8766/`);
    });
    const btnMdnsDeck = $('btnOpenMdnsDeck');
    if (btnMdnsDeck) btnMdnsDeck.addEventListener('click', () => openDeckUrl('http://steamdeck.local:8766/'));
    const btnRetryPc = $('btnRetryPc');
    if (btnRetryPc) btnRetryPc.addEventListener('click', () => syncFromServer(true));

    window.addEventListener('offline', () => {
      if (!state.directMode) {
        updateSyncBadge(false, '✈ Offline (Cached)', 'cached');
        showOfflineBanner();
      }
    });
    window.addEventListener('online', () => {
      syncFromServer(true);
    });

    // Initialize local IndexedDB portrait cache immediately (for GitHub Pages / offline)
    if (window.BB_PORTRAITS) {
      window.BB_PORTRAITS.initLocalCache().then((found) => {
        updatePortraitStatusUI();
        if (found) hydrateVisiblePortraits();
      }).catch(() => {});
    }

    // Show cached roster instantaneously before first network response completes
    if (restoreCachedDumps()) {
      renderAll();
    }

    const ok = await syncFromServer(true);
    if (ok) {
      hidePinLock();
      await loadServerState();
      await loadServerHealth();
      $('packSelect').value = state.buildPack;
      renderAll();
    } else if (!state.authLocked) {
      await loadServerHealth();
      renderAll();
    }
    if (!state.authLocked) startAutoSync();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
