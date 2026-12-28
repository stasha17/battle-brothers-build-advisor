/* Battle Brothers Bro Builder — Roster Dump & log.html Parser
 * Supports full log.html files, raw pasted ROSTER_DUMP blocks, and manual recruits.
 */
(function () {
  'use strict';

  function decodeHtmlEntities(str) {
    return String(str || '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&nbsp;/g, ' ');
  }

  function slugify(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'bro';
  }

  function parseStatCell(cell) {
    // Expected format: "65(65) [0*]" or "74(74) [2*]"
    const s = String(cell || '').trim();
    const m = s.match(/(-?\d+)\s*\(\s*(-?\d+)\s*\)\s*\[\s*(\d+)\s*\*?\s*\]/);
    if (m) {
      return {
        base: parseInt(m[1], 10),
        curr: parseInt(m[2], 10),
        stars: Math.min(3, Math.max(0, parseInt(m[3], 10)))
      };
    }
    // Fallback: single number
    const num = parseInt(s, 10);
    return { base: isNaN(num) ? 0 : num, curr: isNaN(num) ? 0 : num, stars: 0 };
  }

  function parseTraitsCell(cell) {
    const raw = String(cell || '').trim();
    const traits = [];
    const injuries = [];
    let moodCheck = null;

    if (!raw || raw.toLowerCase() === 'none') {
      return { traits, injuries, moodCheck };
    }

    // Items separated by comma, each usually "Label [id]"
    const parts = raw.split(',').map((p) => p.trim()).filter(Boolean);
    const data = window.BB_DATA;

    parts.forEach((part) => {
      const m = part.match(/^(.*?)\s*\[([^\]]+)\]\s*$/);
      const label = m ? m[1].trim() : part;
      const id = m ? m[2].trim() : '';

      if (id.startsWith('special.mood_check') || id.startsWith('special.')) {
        moodCheck = { id, label };
      } else if (id.startsWith('injury.')) {
        const inj = data && data.lookupInjury
          ? data.lookupInjury(id, label)
          : {
              id,
              name: label,
              rawName: label,
              permanent: false,
              severity: 'temp',
              mults: {},
              special: [],
              effect: 'Injury (verify permanent vs temporary in-game)',
              verdict: ''
            };
        injuries.push(inj);
      } else {
        const t = data ? data.lookupTrait(id, label) : { id, name: label, mods: {}, polarity: 'neutral', summary: '' };
        traits.push(Object.assign({}, t, { rawName: label }));
      }
    });

    return { traits, injuries, moodCheck };
  }

  function parsePerksCell(cell) {
    const raw = String(cell || '').trim();
    if (!raw || raw.toLowerCase() === 'none') return [];
    const data = window.BB_DATA;
    return raw
      .split(',')
      .map((p) => p.trim())
      .filter((p) => p && p.toLowerCase() !== 'none')
      .map((p) => (data ? data.normalizePerkName(p) : p));
  }

  function parseSpritesCell(cell) {
    const raw = String(cell || '').trim();
    if (!raw || raw.toLowerCase() === 'none') return [];
    const entries = [];
    raw.split(',').forEach((part) => {
      const p = part.trim();
      if (!p) return;
      const eq = p.indexOf('=');
      if (eq <= 0) return;
      const slot = p.slice(0, eq).trim();
      let rest = p.slice(eq + 1).trim();
      let hiddenByHelmet = false;
      if (rest.endsWith(':h')) {
        hiddenByHelmet = true;
        rest = rest.slice(0, -2).trim();
      }
      if (!slot || !rest) return;
      if (!/^[a-zA-Z0-9_\-]+$/.test(rest)) return;
      entries.push({ slot, id: rest, hiddenByHelmet });
    });
    return entries;
  }

  function parseBroRow(line, index) {
    const cols = line.split('|').map((c) => c.trim());
    if (cols.length < 13) return null;

    const name = cols[0] || ('Bro ' + (index + 1));
    const lvlMatch = (cols[1] || '').match(/(\d+)/);
    const level = lvlMatch ? parseInt(lvlMatch[1], 10) : 1;

    const ppMatch = (cols[2] || '').match(/(\d+)/);
    const perkPts = ppMatch ? parseInt(ppMatch[1], 10) : 0;

    const bgRaw = cols[3] || '';
    const bgMatch = bgRaw.match(/Background:\s*(.*?)(?:\s*\[([^\]]+)\])?$/i);
    const background = bgMatch ? bgMatch[1].trim() : bgRaw.trim();
    const backgroundId = bgMatch && bgMatch[2] ? bgMatch[2].trim() : '';

    const moodMatch = (cols[4] || '').match(/(\d+)/);
    const mood = moodMatch ? parseInt(moodMatch[1], 10) : 3;

    const stats = {
      hp: parseStatCell(cols[5]),
      fat: parseStatCell(cols[6]),
      res: parseStatCell(cols[7]),
      init: parseStatCell(cols[8]),
      matk: parseStatCell(cols[9]),
      ratk: parseStatCell(cols[10]),
      mdef: parseStatCell(cols[11]),
      rdef: parseStatCell(cols[12])
    };

    const parsedMeta = parseTraitsCell(cols[13] || '');
    const perks = parsePerksCell(cols[14] || '');
    const sprites = parseSpritesCell(cols[15] || '');

    const id = slugify(name) + '__' + slugify(background || 'bg');

    return {
      id,
      name,
      level,
      perkPts,
      background: background || 'Unknown',
      backgroundId,
      mood,
      stats,
      traits: parsedMeta.traits,
      injuries: parsedMeta.injuries,
      moodCheck: parsedMeta.moodCheck,
      perks,
      sprites,
      source: 'dump',
      rawLine: line
    };
  }

  function parseDumpBlock(blockText, meta) {
    const cleaned = decodeHtmlEntities(
      String(blockText || '')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/?[^>]+>/g, '')
    );

    const lines = cleaned
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const bros = [];
    let day = meta && meta.day != null ? meta.day : null;
    let reportedCount = meta && meta.reportedCount != null ? meta.reportedCount : null;
    let companyName = (meta && meta.companyName) ? String(meta.companyName).trim() : '';
    let originName = (meta && meta.originName) ? String(meta.originName).trim() : '';

    lines.forEach((line) => {
      const startMatch = line.match(/=== ROSTER_DUMP_START\s*\(Day\s*(\d+),\s*Bros:\s*(\d+)\)\s*===/i);
      if (startMatch) {
        day = parseInt(startMatch[1], 10);
        reportedCount = parseInt(startMatch[2], 10);
        return;
      }
      const companyMatch = line.match(/^Company:\s*(.+)$/i);
      if (companyMatch) {
        companyName = companyMatch[1].trim();
        return;
      }
      const originMatch = line.match(/^Origin:\s*(.+)$/i);
      if (originMatch) {
        originName = originMatch[1].trim();
        return;
      }
      if (line.indexOf('=== ROSTER_DUMP_END') !== -1) return;
      if (/^Name\s*\|\s*Lvl\s*\|/i.test(line)) return;

      const bro = parseBroRow(line, bros.length);
      if (bro) bros.push(bro);
    });

    const prefix = companyName ? `${companyName} • ` : '';
    return {
      index: meta && meta.index != null ? meta.index : 0,
      day: day != null ? day : 0,
      reportedCount: reportedCount != null ? reportedCount : bros.length,
      companyName,
      originName,
      timestamp: (meta && meta.timestamp) || '',
      label: `${prefix}Day ${day != null ? day : '?'} • ${bros.length} bros${meta && meta.timestamp ? ' • ' + meta.timestamp : ''}`,
      bros
    };
  }

  function parseLogContent(rawText) {
    const text = String(rawText || '');
    const dumps = [];

    // Regex captures timestamp (if HTML log row precedes it) + full dump block
    const blockRegex = /=== ROSTER_DUMP_START\s*\(Day\s*(\d+),\s*Bros:\s*(\d+)\)\s*===([\s\S]*?)=== ROSTER_DUMP_END ===/gi;
    let match;
    while ((match = blockRegex.exec(text)) !== null) {
      const startIdx = match.index;
      // Look backward slightly for <div class="time">HH:MM:SS</div>
      const before = text.slice(Math.max(0, startIdx - 220), startIdx);
      const timeMatches = before.match(/<div class="time">([^<]+)<\/div>/gi);
      let timestamp = '';
      if (timeMatches && timeMatches.length) {
        const lastTime = timeMatches[timeMatches.length - 1];
        const tm = lastTime.match(/>([^<]+)</);
        if (tm) timestamp = tm[1].trim();
      }

      const dump = parseDumpBlock(match[0], {
        index: dumps.length,
        day: parseInt(match[1], 10),
        reportedCount: parseInt(match[2], 10),
        timestamp
      });
      dumps.push(dump);
    }

    // Fallback: user pasted raw rows without START/END markers
    if (dumps.length === 0 && text.indexOf('|') !== -1) {
      const dump = parseDumpBlock(text, { index: 0, day: 0, timestamp: '' });
      if (dump.bros.length > 0) {
        dump.label = `Pasted Dump • ${dump.bros.length} bros`;
        dumps.push(dump);
      }
    }

    return {
      dumps,
      latestDump: dumps.length > 0 ? dumps[dumps.length - 1] : null
    };
  }

  function createManualBro(input) {
    const data = window.BB_DATA;
    const name = (input.name || 'New Recruit').trim();
    const background = (input.background || 'Manual Tryout').trim();
    const level = Math.max(1, Math.min(11, parseInt(input.level, 10) || 1));
    const statKeys = ['hp', 'fat', 'res', 'init', 'matk', 'ratk', 'mdef', 'rdef'];
    const stats = {};

    const traits = (input.traitIds || [])
      .map((id) => (data ? data.TRAITS_BY_ID[id] : null))
      .filter(Boolean)
      .map((t) => Object.assign({}, t, { rawName: t.name }));

    // User enters displayed stats (or naked effective). If they mark "Stats already include traits",
    // we subtract trait mods to store canonical base stats.
    const includesTraits = !!input.statsIncludeTraits;
    statKeys.forEach((k) => {
      const rawVal = parseInt(input[k], 10) || 0;
      const stars = Math.min(3, Math.max(0, parseInt(input[k + 'Stars'], 10) || 0));
      let traitSum = 0;
      traits.forEach((t) => {
        if (t.mods && t.mods[k]) traitSum += t.mods[k];
      });
      const base = includesTraits ? rawVal - traitSum : rawVal;
      const curr = includesTraits ? rawVal : rawVal + traitSum;
      stats[k] = { base, curr, stars };
    });

    return {
      id: 'manual__' + slugify(name) + '__' + Date.now(),
      name,
      level,
      perkPts: Math.max(0, parseInt(input.perkPts, 10) || 0),
      background,
      backgroundId: 'manual',
      mood: 3,
      stats,
      traits,
      injuries: [],
      moodCheck: null,
      perks: (input.perks || []).map((p) => (data ? data.normalizePerkName(p) : p)),
      sprites: [],
      source: 'manual'
    };
  }

  window.BB_PARSER = {
    parseLogContent,
    parseDumpBlock,
    createManualBro
  };
})();
