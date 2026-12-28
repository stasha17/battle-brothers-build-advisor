/* Battle Brothers Build Advisor — Real In-Game Bro Portrait Engine (Option P1)
 * Supports three seamless zero-copyright-leak portrait backends:
 *   1. PC Server PNG     (/api/portrait?layers=...)
 *   2. Steam Deck Atlas  (/api/brush-index + /api/atlas/entity_N.png -> local canvas)
 *   3. GitHub Pages / Browser Local data_001.dat Extractor (IndexedDB cached, 100% client-side)
 * Plus a crisp stylized dark-fantasy fallback medallion when game sprites aren't connected yet.
 */
(function () {
  'use strict';

  const IDB_NAME = 'bb_advisor_portraits_v1';
  const IDB_VERSION = 1;
  const STORE_META = 'meta';
  const STORE_ATLAS = 'atlases';
  const CANVAS_W = 140;
  const CANVAS_H = 164;
  const CENTER_X = 70;
  const CENTER_Y = 114;

  let mode = 'none'; // 'pc' | 'atlas' | 'local' | 'none'
  let brushIndex = null; // { id: [sheetIdx, sx, sy, sw, sh, l, b, offX, offY] }
  let atlasBlobs = {};   // sheetIdx -> Blob
  let atlasImages = {};  // sheetIdx -> HTMLImageElement
  let atlasLoading = {}; // sheetIdx -> Promise<HTMLImageElement>
  let urlCache = new Map();     // cacheKey -> objectURL | dataURL
  let inflight = new Map();     // cacheKey -> Promise<string|null>
  let apiFetchFn = null;
  let localCacheReady = false;
  let localSpriteCount = 0;

  // ==================== HELPER: LAYER ORDER + HELMET TOGGLE ====================
  function buildLayerIds(bro, showHelmet) {
    if (!bro || !Array.isArray(bro.sprites) || bro.sprites.length === 0) return [];
    const ids = [];
    let hasSocket = false;
    for (let i = 0; i < bro.sprites.length; i++) {
      const s = bro.sprites[i];
      if (!s || !s.id) continue;
      if (!/^[a-zA-Z0-9_\-]+$/.test(s.id)) continue;
      const isHelmetSlot = s.slot === 'helmet' || s.slot === 'helmet_damage';
      if (showHelmet) {
        if (s.hiddenByHelmet) continue;
      } else {
        if (isHelmetSlot) continue;
        // Include hair/beard/beard_top even if hiddenByHelmet when helmet is OFF
      }
      if (s.slot === 'socket') hasSocket = true;
      ids.push(s.id);
    }
    if (!ids.length) return [];
    if (!hasSocket) ids.unshift('bust_base_player');
    return ids;
  }

  function hasSprites(bro) {
    return !!(bro && Array.isArray(bro.sprites) && bro.sprites.length > 0);
  }

  function hasHelmet(bro) {
    return !!(bro && Array.isArray(bro.sprites) && bro.sprites.some((s) => s.slot === 'helmet' && s.id));
  }

  // ==================== INDEXEDDB LOCAL CACHE (FOR GITHUB PAGES USERS) ====================
  function openIdb() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_META)) db.createObjectStore(STORE_META);
        if (!db.objectStoreNames.contains(STORE_ATLAS)) db.createObjectStore(STORE_ATLAS);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
    });
  }

  function idbGet(db, store, key) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readonly');
      const req = tx.objectStore(store).get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  function idbPut(db, store, key, val) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).put(val, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  function idbClearAll(db) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction([STORE_META, STORE_ATLAS], 'readwrite');
      tx.objectStore(STORE_META).clear();
      tx.objectStore(STORE_ATLAS).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function initLocalCache() {
    try {
      const db = await openIdb();
      const idx = await idbGet(db, STORE_META, 'brushIndex');
      if (idx && typeof idx === 'object' && Object.keys(idx).length > 0) {
        const loadedBlobs = {};
        for (let bi = 0; bi <= 7; bi++) {
          const b = await idbGet(db, STORE_ATLAS, 'entity_' + bi);
          if (b) loadedBlobs[bi] = b;
        }
        if (Object.keys(loadedBlobs).length > 0) {
          brushIndex = idx;
          atlasBlobs = loadedBlobs;
          localCacheReady = true;
          localSpriteCount = Object.keys(idx).length;
          if (mode === 'none') mode = 'local';
          db.close();
          return true;
        }
      }
      db.close();
    } catch (_) {
      /* ignore */
    }
    return false;
  }

  async function clearLocalCache() {
    try {
      const db = await openIdb();
      await idbClearAll(db);
      db.close();
    } catch (_) { /* ignore */ }
    atlasBlobs = {};
    atlasImages = {};
    atlasLoading = {};
    brushIndex = null;
    localCacheReady = false;
    localSpriteCount = 0;
    urlCache.clear();
    if (mode === 'local') mode = 'none';
  }

  // ==================== BINARY .BRUSH PARSER (JS DataView) ====================
  function parseBrushArrayBuffer(buf, sheetIdx) {
    const out = {};
    const dv = new DataView(buf);
    const bytes = new Uint8Array(buf);
    const len = bytes.length;
    if (len < 34) return out;
    let pos = 0;
    const magic = dv.getUint32(pos, true); pos += 4;
    if (magic !== 0xBAADFAAD) return out;
    pos += 2; // version (17)
    const sheetLen = dv.getUint16(pos, true); pos += 2;
    pos += sheetLen;
    const sheetW = dv.getUint16(pos, true); pos += 2;
    const sheetH = dv.getUint16(pos, true); pos += 2;
    pos += 12;
    const count = dv.getUint32(pos, true); pos += 4;
    pos += 6;

    const decoder = new TextDecoder('ascii');
    for (let i = 0; i < count; i++) {
      if (pos + 10 > len) break;
      pos += 8; // hash
      const idLen = dv.getUint16(pos, true); pos += 2;
      if (pos + idLen + 47 > len) break;
      const sid = decoder.decode(bytes.subarray(pos, pos + idLen));
      pos += idLen;
      pos += 8; // hash/unknown
      pos += 8; // w, h (int32 x2)
      const offX = dv.getInt16(pos, true); pos += 2;
      const offY = dv.getInt16(pos, true); pos += 2;
      pos += 33;
      const fc = dv.getUint16(pos, true); pos += 2;
      let u0 = 0, u1 = 0, v0 = 0, v1 = 0, l = 0, b = 0;
      for (let fi = 0; fi < fc; fi++) {
        if (pos + 2 > len) break;
        const srcLen = dv.getUint16(pos, true); pos += 2 + srcLen;
        if (pos + 32 > len) break;
        const fu0 = dv.getFloat32(pos, true);
        const fu1 = dv.getFloat32(pos + 4, true);
        const fv0 = dv.getFloat32(pos + 8, true);
        const fv1 = dv.getFloat32(pos + 12, true);
        const fl = dv.getFloat32(pos + 16, true);
        const fb = dv.getFloat32(pos + 28, true);
        pos += 32;
        if (fi === 0) { u0 = fu0; u1 = fu1; v0 = fv0; v1 = fv1; l = fl; b = fb; }
      }
      if (pos + 3 <= len) pos += 3;
      const sx = Math.round(u0 * sheetW);
      const sy = Math.round(v0 * sheetH);
      const sw = Math.round((u1 - u0) * sheetW);
      const sh = Math.round((v1 - v0) * sheetH);
      if (sw > 0 && sh > 0 && sid && !out[sid]) {
        out[sid] = [sheetIdx, sx, sy, sw, sh, Math.round(l * 10) / 10, Math.round(b * 10) / 10, offX, offY];
      }
    }
    return out;
  }

  // ==================== CLIENT-SIDE ZIP READER FOR data_001.dat ====================
  async function inflateRaw(uint8) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Your browser does not support DecompressionStream. Please use Chrome, Edge, or Firefox.');
    }
    const ds = new DecompressionStream('deflate-raw');
    const stream = new Blob([uint8]).stream().pipeThrough(ds);
    const resp = new Response(stream);
    return await resp.arrayBuffer();
  }

  async function importDatFile(file, onProgress) {
    const report = (pct, msg) => {
      if (typeof onProgress === 'function') onProgress(pct, msg);
    };
    if (!file) throw new Error('No file selected.');
    report(5, 'Reading data_001.dat directory…');

    // Read last 65KB (+22) to locate End Of Central Directory (EOCD)
    const tailSize = Math.min(file.size, 65557);
    const tailBuf = await file.slice(file.size - tailSize, file.size).arrayBuffer();
    const tailDv = new DataView(tailBuf);
    let eocdOffset = -1;
    for (let i = tailBuf.byteLength - 22; i >= 0; i--) {
      if (tailDv.getUint32(i, true) === 0x06054b50) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset < 0) throw new Error('Not a valid Battle Brothers data_001.dat (ZIP EOCD not found).');

    const cdSize = tailDv.getUint32(eocdOffset + 12, true);
    const cdOffset = tailDv.getUint32(eocdOffset + 16, true);
    if (cdOffset === 0xFFFFFFFF || cdSize === 0xFFFFFFFF) {
      throw new Error('ZIP64 archives are not supported directly in browser mode.');
    }

    const cdBuf = await file.slice(cdOffset, cdOffset + cdSize).arrayBuffer();
    const cdDv = new DataView(cdBuf);
    const cdBytes = new Uint8Array(cdBuf);
    const decoder = new TextDecoder('utf-8');

    const wanted = new Set();
    for (let bi = 0; bi <= 7; bi++) {
      wanted.add(`brushes/entity_${bi}.brush`);
      wanted.add(`gfx/entity_${bi}.png`);
    }

    const entries = {};
    let pos = 0;
    while (pos + 46 <= cdBuf.byteLength) {
      if (cdDv.getUint32(pos, true) !== 0x02014b50) break;
      const method = cdDv.getUint16(pos + 10, true);
      const compSize = cdDv.getUint32(pos + 20, true);
      const nameLen = cdDv.getUint16(pos + 28, true);
      const extraLen = cdDv.getUint16(pos + 30, true);
      const commentLen = cdDv.getUint16(pos + 32, true);
      const localHeaderOff = cdDv.getUint32(pos + 42, true);
      const name = decoder.decode(cdBytes.subarray(pos + 46, pos + 46 + nameLen));
      if (wanted.has(name)) {
        entries[name] = { name, method, compSize, localHeaderOff };
      }
      pos += 46 + nameLen + extraLen + commentLen;
    }

    const foundNames = Object.keys(entries);
    if (!foundNames.some((n) => n.startsWith('brushes/entity_'))) {
      throw new Error('No entity brushes found inside that file. Make sure you chose data_001.dat.');
    }

    async function readEntryBuffer(entry) {
      const lhBuf = await file.slice(entry.localHeaderOff, entry.localHeaderOff + 30).arrayBuffer();
      const lhDv = new DataView(lhBuf);
      const lNameLen = lhDv.getUint16(26, true);
      const lExtraLen = lhDv.getUint16(28, true);
      const dataStart = entry.localHeaderOff + 30 + lNameLen + lExtraLen;
      const compBuf = await file.slice(dataStart, dataStart + entry.compSize).arrayBuffer();
      if (entry.method === 0) return compBuf;
      if (entry.method === 8) return await inflateRaw(new Uint8Array(compBuf));
      throw new Error(`Unsupported ZIP compression method ${entry.method} on ${entry.name}`);
    }

    const newIndex = {};
    const newBlobs = {};
    const totalSteps = 16;
    let doneSteps = 0;

    for (let bi = 0; bi <= 7; bi++) {
      const bEntry = entries[`brushes/entity_${bi}.brush`];
      if (bEntry) {
        report(10 + Math.round((doneSteps / totalSteps) * 78), `Parsing brush entity_${bi}…`);
        const bBuf = await readEntryBuffer(bEntry);
        const parsed = parseBrushArrayBuffer(bBuf, bi);
        Object.keys(parsed).forEach((k) => { if (!newIndex[k]) newIndex[k] = parsed[k]; });
      }
      doneSteps++;
      const pEntry = entries[`gfx/entity_${bi}.png`];
      if (pEntry) {
        report(10 + Math.round((doneSteps / totalSteps) * 78), `Extracting sprite sheet entity_${bi}.png…`);
        const pBuf = await readEntryBuffer(pEntry);
        newBlobs[bi] = new Blob([pBuf], { type: 'image/png' });
      }
      doneSteps++;
    }

    report(92, 'Saving portraits to local browser cache…');
    const db = await openIdb();
    await idbPut(db, STORE_META, 'brushIndex', newIndex);
    for (let bi = 0; bi <= 7; bi++) {
      if (newBlobs[bi]) await idbPut(db, STORE_ATLAS, 'entity_' + bi, newBlobs[bi]);
    }
    db.close();

    brushIndex = newIndex;
    atlasBlobs = newBlobs;
    atlasImages = {};
    atlasLoading = {};
    urlCache.clear();
    localCacheReady = true;
    localSpriteCount = Object.keys(newIndex).length;
    mode = 'local';
    report(100, `Cached ${localSpriteCount} sprites locally!`);
    return { spriteCount: localSpriteCount, sheets: Object.keys(newBlobs).length };
  }

  // ==================== ATLAS COMPOSITOR (DECK & LOCAL) ====================
  function loadBlobToImage(blob) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = (err) => {
        URL.revokeObjectURL(url);
        reject(err || new Error('Atlas image decode failed'));
      };
      img.src = url;
    });
  }

  function getAtlasImage(sheetIdx) {
    if (atlasImages[sheetIdx]) return Promise.resolve(atlasImages[sheetIdx]);
    if (atlasLoading[sheetIdx]) return atlasLoading[sheetIdx];

    const p = (async () => {
      if (mode === 'local' && atlasBlobs[sheetIdx]) {
        const img = await loadBlobToImage(atlasBlobs[sheetIdx]);
        atlasImages[sheetIdx] = img;
        return img;
      }
      if (mode === 'atlas' && apiFetchFn) {
        const res = await apiFetchFn(`/api/atlas/entity_${sheetIdx}.png`, { timeoutMs: 15000 });
        if (!res.ok) throw new Error(`Atlas ${sheetIdx} HTTP ${res.status}`);
        const blob = await res.blob();
        const img = await loadBlobToImage(blob);
        atlasImages[sheetIdx] = img;
        return img;
      }
      throw new Error(`Atlas ${sheetIdx} unavailable`);
    })();

    atlasLoading[sheetIdx] = p;
    p.catch(() => { delete atlasLoading[sheetIdx]; });
    return p;
  }

  async function ensureBrushIndex() {
    if (brushIndex) return true;
    if (mode === 'atlas' && apiFetchFn) {
      try {
        const res = await apiFetchFn('/api/brush-index', { timeoutMs: 12000 });
        if (!res.ok) return false;
        const data = await res.json();
        if (data && data.ok && data.sprites) {
          brushIndex = data.sprites;
          return true;
        }
      } catch (_) {
        return false;
      }
    }
    return false;
  }

  async function compositeFromAtlas(layerIds) {
    const ok = await ensureBrushIndex();
    if (!ok || !brushIndex) return null;

    const needed = [];
    const sheetSet = new Set();
    for (let i = 0; i < layerIds.length; i++) {
      const sp = brushIndex[layerIds[i]];
      if (!sp) continue;
      needed.push(sp);
      sheetSet.add(sp[0]);
    }
    if (!needed.length) return null;

    await Promise.all(Array.from(sheetSet).map((si) => getAtlasImage(si)));

    const canvas = document.createElement('canvas');
    canvas.width = CANVAS_W;
    canvas.height = CANVAS_H;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    for (let i = 0; i < needed.length; i++) {
      const [sheetIdx, sx, sy, sw, sh, l, b, offX, offY] = needed[i];
      const img = atlasImages[sheetIdx];
      if (!img) continue;
      const dx = Math.round(CENTER_X + l + offX);
      const dy = Math.round(CENTER_Y - b - offY);
      // Flip vertically from OpenGL atlas origin
      ctx.save();
      ctx.translate(dx, dy + sh);
      ctx.scale(1, -1);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      ctx.restore();
    }

    return canvas.toDataURL('image/png');
  }

  // ==================== PUBLIC API ====================
  function configure(opts) {
    const o = opts || {};
    if (typeof o.apiFetch === 'function') apiFetchFn = o.apiFetch;
    if (o.portraitMode === 'pc' || o.portraitMode === 'atlas') {
      mode = o.portraitMode;
    } else if (o.portraitsAvailable === true && o.portraitMode !== 'atlas') {
      mode = 'pc';
    } else if (localCacheReady) {
      mode = 'local';
    } else {
      mode = 'none';
    }
  }

  function getStatus() {
    return {
      mode,
      ready: mode !== 'none',
      localCacheReady,
      localSpriteCount
    };
  }

  function resolvePortraitUrl(bro, showHelmet) {
    if (!hasSprites(bro) || mode === 'none') return Promise.resolve(null);
    const layerIds = buildLayerIds(bro, showHelmet);
    if (!layerIds.length) return Promise.resolve(null);
    const key = `${mode}:${layerIds.join(',')}`;
    if (urlCache.has(key)) return Promise.resolve(urlCache.get(key));
    if (inflight.has(key)) return inflight.get(key);

    const p = (async () => {
      try {
        if (mode === 'pc' && apiFetchFn) {
          const qs = encodeURIComponent(layerIds.join(','));
          const res = await apiFetchFn(`/api/portrait?layers=${qs}`, { timeoutMs: 8000 });
          if (!res.ok) return null;
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          urlCache.set(key, url);
          return url;
        }
        if (mode === 'atlas' || mode === 'local') {
          const dataUrl = await compositeFromAtlas(layerIds);
          if (dataUrl) urlCache.set(key, dataUrl);
          return dataUrl;
        }
      } catch (_) {
        return null;
      } finally {
        inflight.delete(key);
      }
      return null;
    })();

    inflight.set(key, p);
    return p;
  }

  function getCachedPortraitUrl(bro, showHelmet) {
    if (!hasSprites(bro) || mode === 'none') return null;
    const layerIds = buildLayerIds(bro, showHelmet);
    if (!layerIds.length) return null;
    return urlCache.get(`${mode}:${layerIds.join(',')}`) || null;
  }

  let pfUid = 0;

  // Stylized dark-fantasy mercenary silhouette fallback (zero copyright assets)
  function renderFallbackPortrait(bro, tierCssClass, role) {
    const gid = 'pf' + (++pfUid);
    const isAtk = role === 'Attack';
    const hasInj = bro && Array.isArray(bro.injuries) && bro.injuries.some((i) => i.permanent && i.severity !== 'beneficial');
    const accent = isAtk ? '#e05a47' : '#4f9be0';
    const helmTint = tierCssClass === 'tier-s' ? '#f6c453'
      : tierCssClass === 'tier-a' ? '#5ab878'
      : tierCssClass === 'tier-b' ? '#60a5fa'
      : tierCssClass === 'tier-c' ? '#e6b34c' : '#8b7d6b';
    const initials = String((bro && bro.name) || 'BB')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('');

    return `<svg class="portrait-fallback-svg" viewBox="0 0 140 164" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${initials}">
      <defs>
        <radialGradient id="${gid}Bg" cx="50%" cy="42%" r="60%">
          <stop offset="0%" stop-color="${helmTint}" stop-opacity="0.22"/>
          <stop offset="65%" stop-color="#1e1712" stop-opacity="0.9"/>
          <stop offset="100%" stop-color="#0d0a08" stop-opacity="1"/>
        </radialGradient>
        <linearGradient id="${gid}Steel" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#a89e90"/>
          <stop offset="50%" stop-color="#5d5347"/>
          <stop offset="100%" stop-color="#2c2620"/>
        </linearGradient>
      </defs>
      <!-- Plinth socket -->
      <ellipse cx="70" cy="134" rx="50" ry="18" fill="#1b1612" stroke="${helmTint}" stroke-width="2" opacity="0.88"/>
      <ellipse cx="70" cy="130" rx="46" ry="14" fill="url(#${gid}Bg)"/>
      <!-- Shoulders / mail -->
      <path d="M26 128 C28 96 45 84 70 84 C95 84 112 96 114 128 Z" fill="url(#${gid}Steel)" stroke="#120e0b" stroke-width="2.5"/>
      <path d="M40 94 Q70 112 100 94" fill="none" stroke="${accent}" stroke-width="3" opacity="0.72"/>
      <!-- Hood / Kettle silhouette -->
      <path d="M48 66 C48 40 92 40 92 66 L94 82 C85 90 55 90 46 82 Z" fill="#2d241d" stroke="#120e0b" stroke-width="2"/>
      <path d="M40 62 C44 34 96 34 100 62 L106 66 Q70 72 34 66 Z" fill="url(#${gid}Steel)" stroke="#120e0b" stroke-width="2.2"/>
      <!-- Monogram mark -->
      <text x="70" y="118" text-anchor="middle" font-family="Georgia, serif" font-weight="800" font-size="18" fill="#efe6d5" opacity="0.78" letter-spacing="1">${initials}</text>
      ${hasInj ? `<path d="M62 72 L78 86" stroke="#ef4444" stroke-width="2.8" stroke-linecap="round" opacity="0.85"/>` : ''}
    </svg>`;
  }

  window.BB_PORTRAITS = {
    configure,
    getStatus,
    hasSprites,
    hasHelmet,
    buildLayerIds,
    resolvePortraitUrl,
    getCachedPortraitUrl,
    initLocalCache,
    importDatFile,
    clearLocalCache,
    renderFallbackPortrait
  };
})();
