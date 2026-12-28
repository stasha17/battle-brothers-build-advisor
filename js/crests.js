/* Battle Brothers Build Advisor — Heraldic Mercenary Standard SVG Crest Engine
 * Generates unique, collision-free medieval-esports shield emblems for every
 * Build Master, compilation mode, and Reddit community creator.
 * Classic global script (works on both http:// and file://).
 */
(function () {
  'use strict';

  let uidCounter = 0;

  const CREST_META = {
    youtube_meta: {
      id: 'youtube_meta',
      name: 'YouTube Meta',
      ribbon: 'YT META',
      monogram: 'YT',
      primary: '#e04838',
      secondary: '#f5b95b',
      fieldDark: '#1c0f10',
      fieldMid: '#3a1617',
      rimA: '#f8d27d',
      rimB: '#b97724',
      rimC: '#f2b852'
    },
    reddit_meta: {
      id: 'reddit_meta',
      name: 'r/BB Meta',
      ribbon: 'r/BB META',
      monogram: 'r/BB',
      primary: '#ff5a26',
      secondary: '#f5b95b',
      fieldDark: '#1d120d',
      fieldMid: '#3e1b10',
      rimA: '#f7c96d',
      rimB: '#b4531b',
      rimC: '#f5a551'
    },
    all_builds: {
      id: 'all_builds',
      name: 'All Builds (21)',
      ribbon: 'ALL 21',
      monogram: 'XXI',
      primary: '#9d6ef5',
      secondary: '#f5b95b',
      fieldDark: '#141022',
      fieldMid: '#2a1f4a',
      rimA: '#f8d98e',
      rimB: '#9e6ed4',
      rimC: '#f2b852'
    },
    ddm: {
      id: 'ddm',
      name: 'Daddy Dont Miss',
      ribbon: 'DADDY DONT MISS',
      monogram: 'DDM',
      primary: '#e09a3c',
      secondary: '#d9483b',
      fieldDark: '#1a120b',
      fieldMid: '#3c2512',
      rimA: '#ffe08d',
      rimB: '#a8651e',
      rimC: '#f3b44d'
    },
    klevinduck: {
      id: 'klevinduck',
      name: 'Klevinduck',
      ribbon: 'KLEVINDUCK',
      monogram: 'KD',
      primary: '#2dd4bf',
      secondary: '#f5b95b',
      fieldDark: '#0b191b',
      fieldMid: '#12383b',
      rimA: '#99f6e4',
      rimB: '#0f766e',
      rimC: '#f5c465'
    },
    feedingfriendly: {
      id: 'feedingfriendly',
      name: 'FeedingFriendly',
      ribbon: 'FEEDINGFRIENDLY',
      monogram: 'FF',
      primary: '#34d399',
      secondary: '#f5b95b',
      fieldDark: '#0b1914',
      fieldMid: '#133a2c',
      rimA: '#a7f3d0',
      rimB: '#15734d',
      rimC: '#f5c058'
    },
    carveahole: {
      id: 'carveahole',
      name: 'CarveaHole',
      ribbon: 'CARVEAHOLE',
      monogram: 'CH',
      primary: '#60a5fa',
      secondary: '#e2e8f0',
      fieldDark: '#0d1522',
      fieldMid: '#1a2f52',
      rimA: '#dbeafe',
      rimB: '#3b6ea5',
      rimC: '#93c5fd'
    },
    filthyrobot: {
      id: 'filthyrobot',
      name: 'FilthyRobot',
      ribbon: 'FILTHYROBOT',
      monogram: 'FR',
      primary: '#94a3b8',
      secondary: '#e09a3c',
      fieldDark: '#121519',
      fieldMid: '#262d36',
      rimA: '#f5c76d',
      rimB: '#64748b',
      rimC: '#d9983a'
    },
    deducter: {
      id: 'deducter',
      name: 'Deducter',
      ribbon: 'DEDUCTER',
      monogram: 'DED',
      primary: '#cbd5e1',
      secondary: '#d4a24c',
      fieldDark: '#0f1013',
      fieldMid: '#23262d',
      rimA: '#e2e8f0',
      rimB: '#525965',
      rimC: '#d4a24c'
    },
    slurgi: {
      id: 'slurgi',
      name: 'Slurgi',
      ribbon: 'SLURGI',
      monogram: 'SL',
      primary: '#f59e0b',
      secondary: '#ef4444',
      fieldDark: '#1b1109',
      fieldMid: '#43220f',
      rimA: '#fde68a',
      rimB: '#b45309',
      rimC: '#f97316'
    },
    reddit_top: {
      id: 'reddit_top',
      name: 'r/BB Top Builds',
      ribbon: 'TOP UPVOTED',
      monogram: '▲',
      primary: '#ff6b35',
      secondary: '#fbbf24',
      fieldDark: '#1d100c',
      fieldMid: '#451e12',
      rimA: '#fde08d',
      rimB: '#c2410c',
      rimC: '#fb923c'
    },
    sins: {
      id: 'sins',
      name: 'SomeWeirdSins',
      ribbon: 'SOMEWEIRDSINS',
      monogram: 'SINS',
      primary: '#f43f5e',
      secondary: '#f5b95b',
      fieldDark: '#1b0d14',
      fieldMid: '#3d1526',
      rimA: '#fecdd3',
      rimB: '#9f1239',
      rimC: '#f5b95b'
    },
    reddit_cult: {
      id: 'reddit_cult',
      name: 'Cult Classics',
      ribbon: 'CULT CLASSICS',
      monogram: 'CC',
      primary: '#d946ef',
      secondary: '#fbbf24',
      fieldDark: '#1a0e22',
      fieldMid: '#3b1549',
      rimA: '#f5d0fe',
      rimB: '#86198f',
      rimC: '#fbbf24'
    }
  };

  function escAttr(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function hashColor(str) {
    let h = 2166136261;
    const s = String(str || 'bb');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const hue = Math.abs(h) % 360;
    return `hsl(${hue}, 72%, 58%)`;
  }

  function getCrestMeta(crestId, fallbackLabel) {
    if (crestId && CREST_META[crestId]) return CREST_META[crestId];
    const lbl = String(fallbackLabel || crestId || 'BB').trim();
    const parts = lbl.replace(/^u\//i, '').split(/[\s_/-]+/).filter(Boolean);
    const mono = (parts.length >= 2 ? parts[0][0] + parts[1][0] : lbl.replace(/^u\//i, '').slice(0, 3)).toUpperCase();
    const col = hashColor(lbl);
    return {
      id: crestId || 'custom',
      name: lbl,
      ribbon: lbl.toUpperCase().slice(0, 15),
      monogram: mono,
      primary: col,
      secondary: '#f5b95b',
      fieldDark: '#141216',
      fieldMid: '#2a2330',
      rimA: '#f5d68a',
      rimB: '#6d5e4e',
      rimC: col
    };
  }

  function shieldPathFor(id) {
    if (id === 'reddit_meta') {
      // Spiked kite shield
      return 'M60 11 L101 23 L106 32 L99 42 C101 76 87 104 60 124 C33 104 19 76 21 42 L14 32 L19 23 Z';
    }
    if (id === 'all_builds') {
      // Grand notched tournament standard
      return 'M60 10 L102 22 L103 64 C103 92 84 112 60 125 C36 112 17 92 17 64 L18 22 Z';
    }
    if (id === 'reddit_top') {
      // Broad tower shield
      return 'M22 18 L98 18 L101 68 C101 94 83 111 60 124 C37 111 19 94 19 68 Z';
    }
    // Classic Battle Brothers heater shield
    return 'M60 12 L99 24 L100 62 C100 90 83 111 60 124 C37 111 20 90 20 62 L21 24 Z';
  }

  function innerShieldPathFor(id) {
    if (id === 'reddit_meta') {
      return 'M60 17 L95 27 L97 34 L93 41 C95 72 83 98 60 116 C37 98 25 72 27 41 L23 34 L25 27 Z';
    }
    if (id === 'reddit_top') {
      return 'M28 24 L92 24 L95 66 C95 89 79 104 60 116 C41 104 25 89 25 66 Z';
    }
    return 'M60 18 L93 28 L94 61 C94 85 79 104 60 116 C41 104 26 85 26 61 L27 28 Z';
  }

  function chargeArtwork(id, meta, p, showRibbon) {
    const c1 = meta.primary;
    const c2 = meta.secondary;
    switch (id) {
      case 'youtube_meta':
        return `
          <!-- Subtle laurel sprigs -->
          <path d="M35 83 C29 68 33 50 43 38 M34 69 L28 65 M33 59 L27 56 M36 49 L31 46" fill="none" stroke="${c2}" stroke-width="2.1" stroke-linecap="round" opacity="0.82"/>
          <path d="M85 83 C91 68 87 50 77 38 M86 69 L92 65 M87 59 L93 56 M84 49 L89 46" fill="none" stroke="${c2}" stroke-width="2.1" stroke-linecap="round" opacity="0.82"/>
          <!-- Crossed greatswords -->
          <g stroke-linecap="round" stroke-linejoin="round">
            <line x1="38" y1="88" x2="82" y2="39" stroke="url(#${p}steel)" stroke-width="4.4"/>
            <line x1="82" y1="88" x2="38" y2="39" stroke="url(#${p}steel)" stroke-width="4.4"/>
            <line x1="35" y1="77" x2="49" y2="88" stroke="${c2}" stroke-width="3.2"/>
            <line x1="85" y1="77" x2="71" y2="88" stroke="${c2}" stroke-width="3.2"/>
          </g>
          <!-- Royal Crown -->
          <path d="M44 37 L42 25 L52 32 L60 21 L68 32 L78 25 L76 37 Z" fill="url(#${p}gold)" stroke="#2b1708" stroke-width="1.4" stroke-linejoin="round"/>
          <!-- Ruby Play Gem -->
          <path d="M47 49 L73 49 C78 49 81 52 81 57 L81 69 C81 74 78 77 73 77 L47 77 C42 77 39 74 39 69 L39 57 C39 52 42 49 47 49 Z" fill="url(#${p}accent)" stroke="${c2}" stroke-width="2.2"/>
          <polygon points="55,55 71,63 55,71" fill="#fff7e6"/>
        `;

      case 'reddit_meta':
        return `
          <!-- Crossed halberd behind helm -->
          <line x1="34" y1="95" x2="86" y2="36" stroke="#c8d0db" stroke-width="3.6" stroke-linecap="round"/>
          <path d="M76 35 L91 29 L86 48 Z" fill="url(#${p}steel)" stroke="#1b120d" stroke-width="1.2"/>
          <!-- Antenna crest glowing ember -->
          <path d="M60 40 L63 26 L75 28" fill="none" stroke="${c2}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="77" cy="28" r="5" fill="${c1}" stroke="#fff1d6" stroke-width="1.5"/>
          <!-- Medieval Knight Helm stylized as Snoo -->
          <ellipse cx="60" cy="64" rx="23" ry="18" fill="url(#${p}steel)" stroke="#2a160c" stroke-width="2"/>
          <circle cx="35" cy="56" r="5.5" fill="url(#${p}steel)" stroke="#2a160c" stroke-width="1.5"/>
          <circle cx="85" cy="56" r="5.5" fill="url(#${p}steel)" stroke="#2a160c" stroke-width="1.5"/>
          <!-- Glowing orange visor slits / eyes -->
          <path d="M43 60 Q60 55 77 60 L75 72 Q60 76 45 72 Z" fill="#18110e"/>
          <circle cx="51" cy="64" r="4.2" fill="${c1}"/>
          <circle cx="69" cy="64" r="4.2" fill="${c1}"/>
          <circle cx="50" cy="63" r="1.3" fill="#fff"/>
          <circle cx="68" cy="63" r="1.3" fill="#fff"/>
          <!-- Visor grin / breathing slits -->
          <path d="M51 73 Q60 77 69 73" fill="none" stroke="${c2}" stroke-width="2" stroke-linecap="round"/>
          <!-- Throat gorget -->
          <path d="M46 82 L60 93 L74 82 L69 78 L51 78 Z" fill="url(#${p}gold)" stroke="#2b160a" stroke-width="1.2"/>
        `;

      case 'all_builds':
        return `
          <!-- Quartered heraldic field -->
          <path d="M60 18 L93 28 L94 61 L60 61 Z" fill="rgba(157,110,245,0.22)"/>
          <path d="M26 61 L60 61 L60 116 C41 104 26 85 26 61 Z" fill="rgba(245,185,91,0.16)"/>
          <line x1="60" y1="20" x2="60" y2="112" stroke="rgba(245,185,91,0.3)" stroke-width="1.5"/>
          <line x1="27" y1="61" x2="93" y2="61" stroke="rgba(245,185,91,0.3)" stroke-width="1.5"/>
          <!-- Dual blades behind star -->
          <line x1="36" y1="88" x2="84" y2="38" stroke="url(#${p}steel)" stroke-width="3.6" stroke-linecap="round"/>
          <line x1="84" y1="88" x2="36" y2="38" stroke="url(#${p}steel)" stroke-width="3.6" stroke-linecap="round"/>
          <!-- 8-point Grand Compass Star -->
          <polygon points="60,29 66,53 90,61 66,69 60,93 54,69 30,61 54,53" fill="url(#${p}gold)" stroke="#241336" stroke-width="1.5"/>
          <polygon points="60,40 64,56 80,61 64,66 60,82 56,66 40,61 56,56" fill="${c1}" opacity="0.9"/>
          <!-- Central amethyst core -->
          <circle cx="60" cy="61" r="10.5" fill="#171026" stroke="url(#${p}gold)" stroke-width="2.2"/>
          <text x="60" y="65" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="9.5" fill="#fff3c4" letter-spacing="0.4">21</text>
          <!-- Crown perched atop -->
          <path d="M47 32 L46 23 L54 28 L60 19 L66 28 L74 23 L73 32 Z" fill="url(#${p}gold)" stroke="#1b1128" stroke-width="1.1"/>
        `;

      case 'ddm':
        return `
          <!-- Concentric gilded bullseye target -->
          <circle cx="60" cy="61" r="29" fill="#2c170e" stroke="url(#${p}gold)" stroke-width="2.6"/>
          <circle cx="60" cy="61" r="21" fill="${c2}" opacity="0.9"/>
          <circle cx="60" cy="61" r="13.5" fill="#f8ecd2"/>
          <circle cx="60" cy="61" r="6.8" fill="${c2}"/>
          <circle cx="60" cy="61" r="2.6" fill="#fff7dd"/>
          <!-- Feathered arrow piercing dead-center -->
          <g transform="rotate(-38 60 61)">
            <line x1="60" y1="61" x2="103" y2="61" stroke="#3b2210" stroke-width="4.2" stroke-linecap="round"/>
            <line x1="60" y1="61" x2="101" y2="61" stroke="#d9a156" stroke-width="2.1" stroke-linecap="round"/>
            <polygon points="88,61 98,53 105,53 96,61 105,69 98,69" fill="${c2}" stroke="#ffe49e" stroke-width="0.9"/>
            <polygon points="56,61 65,57 65,65" fill="url(#${p}steel)"/>
          </g>
          <!-- Heraldic DDM monogram bar -->
          ${showRibbon ? '' : `<rect x="40" y="83" width="40" height="14" rx="3" fill="#181008" stroke="${c1}" stroke-width="1.3"/>
          <text x="60" y="93.5" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="9.5" fill="#ffe29a" letter-spacing="1.1">DDM</text>`}
          ${showRibbon ? `<text x="60" y="97" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="11" fill="#ffe08d" letter-spacing="1.5">DDM</text>` : ''}
        `;

      case 'klevinduck':
        return `
          <!-- Golden initiative lightning bolt -->
          <polygon points="68,21 43,64 59,64 50,99 81,53 63,53" fill="url(#${p}gold)" stroke="#0c2627" stroke-width="1.8" stroke-linejoin="round"/>
          <!-- Charging armored duck head & sweeping teal wings -->
          <path d="M29 58 C34 45 45 40 53 45 L46 53 C39 51 35 55 34 62 Z" fill="${c1}" stroke="#082425" stroke-width="1.3"/>
          <path d="M48 64 C47 47 58 37 70 40 C78 42 82 49 80 57 C78 65 73 74 63 78 C53 81 48 74 48 64 Z" fill="#0f2f32" stroke="${c1}" stroke-width="2.2"/>
          <!-- Fierce winged Viking helm on duck -->
          <path d="M51 48 C53 38 69 36 76 46 L52 50 Z" fill="url(#${p}steel)" stroke="#082425" stroke-width="1.4"/>
          <path d="M53 41 L38 30 L45 45 Z" fill="#e6fffa" stroke="#0f766e" stroke-width="1.1"/>
          <!-- Golden bill pointing right (tempo forward!) -->
          <path d="M77 50 L95 55 L89 62 L75 58 Z" fill="url(#${p}gold)" stroke="#1b1408" stroke-width="1.4" stroke-linejoin="round"/>
          <!-- Glowing tempo eye -->
          <polygon points="65,49 74,47 71,54" fill="#5eead4"/>
          <text x="60" y="96" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="11" fill="#99f6e4" letter-spacing="1.8">KD</text>
        `;

      case 'feedingfriendly':
        return `
          <!-- Subtle emerald spreadsheet ledger lines -->
          <g stroke="${c1}" stroke-width="0.9" opacity="0.28">
            <line x1="30" y1="38" x2="90" y2="38"/>
            <line x1="30" y1="50" x2="90" y2="50"/>
            <line x1="30" y1="62" x2="90" y2="62"/>
            <line x1="30" y1="74" x2="90" y2="74"/>
            <line x1="46" y1="24" x2="46" y2="96"/>
            <line x1="60" y1="20" x2="60" y2="105"/>
            <line x1="74" y1="24" x2="74" y2="96"/>
          </g>
          <!-- Crossed brutal 2H Cleaver blade -->
          <g transform="rotate(-34 60 58)">
            <rect x="57" y="42" width="5.5" height="44" rx="2" fill="#5b3920" stroke="#18120c" stroke-width="1"/>
            <path d="M55 24 L74 28 L72 56 L55 58 Z" fill="url(#${p}steel)" stroke="#0e1f18" stroke-width="1.5"/>
          </g>
          <!-- Gilded goblet chalice -->
          <path d="M46 43 L74 43 L71 62 C69 70 64 73 60 73 C56 73 51 70 49 62 Z" fill="url(#${p}gold)" stroke="#11241b" stroke-width="1.8"/>
          <path d="M52 47 L68 47 L66 56 L54 56 Z" fill="${c1}" opacity="0.92"/>
          <rect x="56" y="72" width="8" height="10" fill="url(#${p}gold)" stroke="#11241b" stroke-width="1.3"/>
          <path d="M48 84 L72 84 L69 79 L51 79 Z" fill="url(#${p}gold)" stroke="#11241b" stroke-width="1.3"/>
          <text x="60" y="99" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="11" fill="#a7f3d0" letter-spacing="1.8">FF</text>
        `;

      case 'carveahole':
        return `
          <!-- Tactical hex grid rings -->
          <g fill="none" stroke="${c1}" stroke-width="1.5" opacity="0.72">
            <polygon points="60,26 84,40 84,68 60,82 36,68 36,40"/>
            <polygon points="60,36 75,45 75,63 60,72 45,63 45,45" opacity="0.7"/>
          </g>
          <!-- Deep glowing diagonal carve slash -->
          <polygon points="27,82 88,24 94,30 33,89" fill="#060c14"/>
          <polygon points="30,83 89,27 92,30 33,86" fill="${c1}"/>
          <line x1="31" y1="84" x2="90" y2="28" stroke="#e0f2fe" stroke-width="2.1" stroke-linecap="round"/>
          <!-- Precision sparks along slash -->
          <polygon points="73,37 76,30 79,37 86,40 79,43 76,50 73,43 66,40" fill="#f8fafc" opacity="0.9"/>
          <circle cx="44" cy="70" r="2.8" fill="#bae6fd"/>
          <circle cx="62" cy="54" r="2.2" fill="#ffffff"/>
          <text x="60" y="98" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="11" fill="#dbeafe" letter-spacing="1.8">CH</text>
        `;

      case 'filthyrobot':
        return `
          <!-- Crossed battleaxes -->
          <g>
            <line x1="36" y1="85" x2="84" y2="35" stroke="#855832" stroke-width="3.6" stroke-linecap="round"/>
            <line x1="84" y1="85" x2="36" y2="35" stroke="#855832" stroke-width="3.6" stroke-linecap="round"/>
            <path d="M72 30 Q89 27 89 45 Q77 45 72 30 Z" fill="url(#${p}steel)" stroke="#181c21" stroke-width="1.2"/>
            <path d="M48 30 Q31 27 31 45 Q43 45 48 30 Z" fill="url(#${p}steel)" stroke="#181c21" stroke-width="1.2"/>
          </g>
          <!-- Brass cogwheel halo -->
          <g fill="url(#${p}gold)" stroke="#1d2228" stroke-width="1.1">
            <circle cx="60" cy="59" r="22"/>
            <rect x="56" y="31" width="8" height="7" rx="1"/>
            <rect x="56" y="80" width="8" height="7" rx="1"/>
            <rect x="32" y="55" width="7" height="8" rx="1"/>
            <rect x="81" y="55" width="7" height="8" rx="1"/>
            <rect x="38" y="38" width="7" height="7" rx="1" transform="rotate(45 41.5 41.5)"/>
            <rect x="75" y="73" width="7" height="7" rx="1" transform="rotate(45 78.5 76.5)"/>
            <rect x="75" y="38" width="7" height="7" rx="1" transform="rotate(45 78.5 41.5)"/>
            <rect x="38" y="73" width="7" height="7" rx="1" transform="rotate(45 41.5 76.5)"/>
          </g>
          <!-- Automaton Knight Visor -->
          <circle cx="60" cy="59" r="16" fill="#1e242c" stroke="#cbd5e1" stroke-width="1.8"/>
          <path d="M47 52 L73 52 L72 68 L60 73 L48 68 Z" fill="url(#${p}steel)" stroke="#14181e" stroke-width="1.2"/>
          <rect x="49" y="56" width="22" height="5" rx="1.5" fill="#101418"/>
          <rect x="51" y="57.3" width="7" height="2.4" rx="1" fill="${c2}"/>
          <rect x="62" y="57.3" width="7" height="2.4" rx="1" fill="${c2}"/>
          <line x1="55" y1="65" x2="55" y2="69" stroke="#1e242c" stroke-width="1.5"/>
          <line x1="60" y1="65" x2="60" y2="70" stroke="#1e242c" stroke-width="1.5"/>
          <line x1="65" y1="65" x2="65" y2="69" stroke="#1e242c" stroke-width="1.5"/>
          <text x="60" y="99" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="10.5" fill="#f5c76d" letter-spacing="1.8">FR</text>
        `;

      case 'deducter':
        return `
          <!-- Heavy Battle Forged Ironman Scales backdrop -->
          <line x1="60" y1="24" x2="60" y2="85" stroke="url(#${p}gold)" stroke-width="2.4"/>
          <line x1="35" y1="36" x2="85" y2="36" stroke="url(#${p}gold)" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M36 36 L30 51 L42 51 Z" fill="none" stroke="${c2}" stroke-width="1.5"/>
          <path d="M84 36 L78 51 L90 51 Z" fill="none" stroke="${c2}" stroke-width="1.5"/>
          <!-- Obsidian Ironman Skull -->
          <path d="M44 55 C44 41 51 34 60 34 C69 34 76 41 76 55 C76 63 72 68 69 70 L68 79 L52 79 L51 70 C48 68 44 63 44 55 Z" fill="#e2e8f0" stroke="#101216" stroke-width="2"/>
          <!-- Heavy BF Steel Brow Helmet -->
          <path d="M41 50 C42 35 50 28 60 28 C70 28 78 35 79 50 L60 45 Z" fill="url(#${p}steel)" stroke="#0e1014" stroke-width="1.6"/>
          <!-- Deep skull sockets -->
          <ellipse cx="52" cy="56" rx="4.8" ry="5.4" fill="#101216"/>
          <ellipse cx="68" cy="56" rx="4.8" ry="5.4" fill="#101216"/>
          <circle cx="52" cy="56" r="1.7" fill="${c2}"/>
          <circle cx="68" cy="56" r="1.7" fill="${c2}"/>
          <polygon points="60,61 57,67 63,67" fill="#101216"/>
          <line x1="56" y1="73" x2="56" y2="79" stroke="#101216" stroke-width="1.6"/>
          <line x1="60" y1="73" x2="60" y2="79" stroke="#101216" stroke-width="1.6"/>
          <line x1="64" y1="73" x2="64" y2="79" stroke="#101216" stroke-width="1.6"/>
          <text x="60" y="98" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="10.5" fill="#e2e8f0" letter-spacing="1.4">DED</text>
        `;

      case 'slurgi':
        return `
          <!-- Triple-Spear Phalanx Rampart -->
          <g stroke-linecap="round">
            <line x1="42" y1="90" x2="42" y2="33" stroke="#92400e" stroke-width="3.6"/>
            <line x1="60" y1="90" x2="60" y2="22" stroke="#92400e" stroke-width="4"/>
            <line x1="78" y1="90" x2="78" y2="33" stroke="#92400e" stroke-width="3.6"/>
          </g>
          <polygon points="42,22 36,38 42,35 48,38" fill="url(#${p}steel)" stroke="#1f1108" stroke-width="1"/>
          <polygon points="60,12 52,32 60,28 68,32" fill="url(#${p}steel)" stroke="#1f1108" stroke-width="1.2"/>
          <polygon points="78,22 72,38 78,35 84,38" fill="url(#${p}steel)" stroke="#1f1108" stroke-width="1"/>
          <!-- Phalanx horizontal crossbar -->
          <rect x="33" y="54" width="54" height="6" rx="2" fill="url(#${p}gold)" stroke="#241106" stroke-width="1.2"/>
          <!-- XV Winstreak Laurel Medallion (15 Origins!) -->
          <circle cx="60" cy="68" r="16" fill="#2c1208" stroke="url(#${p}gold)" stroke-width="2.2"/>
          <text x="60" y="72.5" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="13" fill="#fde68a" letter-spacing="0.8">XV</text>
          <text x="60" y="99" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="10.5" fill="#fde68a" letter-spacing="1.6">SL</text>
        `;

      case 'reddit_top':
        return `
          <!-- Flanked spear & flanged mace -->
          <line x1="34" y1="88" x2="34" y2="34" stroke="#94a3b8" stroke-width="3" stroke-linecap="round"/>
          <polygon points="34,24 29,39 39,39" fill="url(#${p}steel)"/>
          <line x1="86" y1="88" x2="86" y2="39" stroke="#855832" stroke-width="3" stroke-linecap="round"/>
          <polygon points="86,25 91,33 95,38 90,42 86,47 82,42 77,38 81,33" fill="url(#${p}steel)" stroke="#1e110a" stroke-width="1"/>
          <!-- Gilded Upvote Chevron -->
          <polygon points="60,26 83,56 71,56 71,84 49,84 49,56 37,56" fill="url(#${p}accent)" stroke="url(#${p}gold)" stroke-width="2.5" stroke-linejoin="round"/>
          <polygon points="60,36 74,54 66,54 66,77 54,77 54,54 46,54" fill="rgba(255,244,214,0.22)"/>
          <text x="60" y="70" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="11" fill="#fff7e6">TOP</text>
          <text x="60" y="99" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="9" fill="#fde68a" letter-spacing="1.1">r/BB</text>
        `;

      case 'sins':
        return `
          <!-- Checkered Landsknecht field -->
          <g opacity="0.34">
            <rect x="26" y="20" width="17" height="19" fill="${c1}"/>
            <rect x="60" y="20" width="17" height="19" fill="${c1}"/>
            <rect x="43" y="39" width="17" height="19" fill="${c1}"/>
            <rect x="77" y="39" width="17" height="19" fill="${c1}"/>
            <rect x="26" y="58" width="17" height="19" fill="${c1}"/>
            <rect x="60" y="58" width="17" height="19" fill="${c1}"/>
          </g>
          <!-- Crossed 2H War Hammer -->
          <g transform="rotate(34 60 58)">
            <rect x="57.5" y="26" width="5" height="60" rx="2" fill="#5c361d" stroke="#180a10" stroke-width="1"/>
            <rect x="46" y="26" width="28" height="12" rx="2" fill="url(#${p}steel)" stroke="#180a10" stroke-width="1.4"/>
          </g>
          <!-- Speedrun Hourglass -->
          <g>
            <rect x="44" y="35" width="32" height="5" rx="2" fill="url(#${p}gold)" stroke="#230b14" stroke-width="1.2"/>
            <rect x="44" y="79" width="32" height="5" rx="2" fill="url(#${p}gold)" stroke="#230b14" stroke-width="1.2"/>
            <path d="M47 40 L73 40 L61 59 L73 79 L47 79 L59 59 Z" fill="rgba(255,236,240,0.2)" stroke="${c2}" stroke-width="1.8" stroke-linejoin="round"/>
            <polygon points="51,44 69,44 60,56" fill="${c2}"/>
            <polygon points="60,65 70,77 50,77" fill="${c1}"/>
          </g>
          <text x="60" y="99" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="10.2" fill="#fecdd3" letter-spacing="1.4">SINS</text>
        `;

      case 'reddit_cult':
        return `
          <!-- Crescent magenta aura -->
          <path d="M77 33 A27 27 0 1 0 77 82 A21 21 0 1 1 77 33 Z" fill="${c1}" opacity="0.88"/>
          <!-- Gleaming angled rapier / short sword -->
          <line x1="36" y1="88" x2="88" y2="30" stroke="url(#${p}steel)" stroke-width="3.4" stroke-linecap="round"/>
          <path d="M39 74 C44 82 48 86 56 86" fill="none" stroke="url(#${p}gold)" stroke-width="2.6" stroke-linecap="round"/>
          <!-- Bare-headed Nimble-Brow warrior silhouette -->
          <circle cx="59" cy="46" r="10.5" fill="#fdf2f8" stroke="#220c2c" stroke-width="1.6"/>
          <!-- Bold fearless brows (no helm!) -->
          <line x1="52" y1="44" x2="57.5" y2="46" stroke="#220c2c" stroke-width="2.2" stroke-linecap="round"/>
          <line x1="66" y1="44" x2="60.5" y2="46" stroke="#220c2c" stroke-width="2.2" stroke-linecap="round"/>
          <!-- Shoulders / leather scale tunic -->
          <path d="M40 81 C42 64 50 58 59 58 C68 58 76 64 78 81 Z" fill="#2e1038" stroke="${c2}" stroke-width="1.8"/>
          <path d="M51 59 L59 71 L67 59" fill="none" stroke="${c2}" stroke-width="1.6"/>
          <!-- Gleaming glint star -->
          <polygon points="84,30 86,23 88,30 95,32 88,34 86,41 84,34 77,32" fill="#fff"/>
          <text x="60" y="99" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="10" fill="#f5d0fe" letter-spacing="1.4">CULT</text>
        `;

      default:
        return `
          <circle cx="60" cy="58" r="24" fill="rgba(0,0,0,0.28)" stroke="url(#${p}gold)" stroke-width="2.2"/>
          <text x="60" y="64" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="16" fill="#fff3c4" letter-spacing="1">${escAttr(meta.monogram)}</text>
        `;
    }
  }

  function renderCrest(crestId, opts) {
    const o = opts || {};
    const size = o.size || 'md';
    const isWatermark = !!o.watermark;
    const showRibbon = (size === 'sm' || size === 'dock' || isWatermark) ? false : (o.showRibbon !== undefined ? o.showRibbon : true);
    const meta = getCrestMeta(crestId, o.label);
    const p = 'c' + (++uidCounter) + '_';

    const dims = {
      sm: { w: 18, h: 21 },
      md: { w: 32, h: 37 },
      dock: { w: 40, h: 46 },
      lg: { w: 46, h: 54 },
      hero: { w: 78, h: 91 },
      xl: { w: 94, h: 110 }
    }[size] || { w: 32, h: 37 };

    const cls = ['bb-crest-svg', `crest-${size}`, isWatermark ? 'crest-watermark' : '', o.className || ''].filter(Boolean).join(' ');
    const shieldD = shieldPathFor(meta.id);
    const innerD = innerShieldPathFor(meta.id);
    const ribbonText = escAttr(o.ribbonText || meta.ribbon);
    const ribbonFont = ribbonText.length > 12 ? 7.2 : ribbonText.length > 9 ? 8.2 : 9.4;

    const rivets = (size === 'sm' || size === 'dock' || isWatermark) ? '' : `
      <circle cx="29" cy="28" r="1.5" fill="#fff3cf" opacity="0.65"/>
      <circle cx="91" cy="28" r="1.5" fill="#fff3cf" opacity="0.65"/>
      <circle cx="60" cy="18" r="1.5" fill="#fff3cf" opacity="0.7"/>
      <circle cx="26" cy="61" r="1.4" fill="#fff3cf" opacity="0.5"/>
      <circle cx="94" cy="61" r="1.4" fill="#fff3cf" opacity="0.5"/>
    `;

    const ribbonSvg = showRibbon ? `
      <g>
        <path d="M10 107 L22 103 L22 121 L10 125 L15 116 Z" fill="#3a2818" stroke="${meta.rimB}" stroke-width="1"/>
        <path d="M110 107 L98 103 L98 121 L110 125 L105 116 Z" fill="#3a2818" stroke="${meta.rimB}" stroke-width="1"/>
        <path d="M17 104 Q60 112 103 104 L103 123 Q60 131 17 123 Z" fill="url(#${p}ribbon)" stroke="url(#${p}gold)" stroke-width="1.8" stroke-linejoin="round"/>
        <text x="60" y="117.5" text-anchor="middle" font-family="Georgia, serif" font-weight="800" font-size="${ribbonFont}" fill="#241509" letter-spacing="0.75">${ribbonText}</text>
      </g>
    ` : '';

    return `<svg class="${cls}" width="${dims.w}" height="${dims.h}" viewBox="0 0 120 140" role="img" aria-label="${escAttr(meta.name)} Crest" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="${p}gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${meta.rimA}"/>
          <stop offset="48%" stop-color="${meta.rimC}"/>
          <stop offset="100%" stop-color="${meta.rimB}"/>
        </linearGradient>
        <linearGradient id="${p}steel" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#f1f5f9"/>
          <stop offset="50%" stop-color="#94a3b8"/>
          <stop offset="100%" stop-color="#475569"/>
        </linearGradient>
        <linearGradient id="${p}accent" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${meta.primary}"/>
          <stop offset="100%" stop-color="${meta.rimB}"/>
        </linearGradient>
        <radialGradient id="${p}field" cx="50%" cy="38%" r="65%">
          <stop offset="0%" stop-color="${meta.fieldMid}"/>
          <stop offset="58%" stop-color="${meta.fieldDark}"/>
          <stop offset="100%" stop-color="#0b0908"/>
        </radialGradient>
        <linearGradient id="${p}ribbon" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f5e6c8"/>
          <stop offset="100%" stop-color="#d2b482"/>
        </linearGradient>
        <linearGradient id="${p}sheen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.22"/>
          <stop offset="38%" stop-color="#ffffff" stop-opacity="0.04"/>
          <stop offset="42%" stop-color="#ffffff" stop-opacity="0"/>
          <stop offset="100%" stop-color="#000000" stop-opacity="0.22"/>
        </linearGradient>
        <clipPath id="${p}clip">
          <path d="${innerD}"/>
        </clipPath>
      </defs>
      <!-- Outer beveled metallic shield rim -->
      <path d="${shieldD}" fill="url(#${p}gold)" stroke="${isWatermark ? 'none' : '#0d0a08'}" stroke-width="${isWatermark ? '0' : '2.4'}" stroke-linejoin="round"/>
      <!-- Inner recessed enameled field -->
      <path d="${innerD}" fill="url(#${p}field)" stroke="${isWatermark ? 'none' : '#18120c'}" stroke-width="${isWatermark ? '0' : '1.4'}"/>
      <g clip-path="url(#${p}clip)">
        <circle cx="60" cy="48" r="46" fill="${meta.primary}" opacity="${isWatermark ? '0.08' : '0.16'}"/>
        ${chargeArtwork(meta.id, meta, p, showRibbon)}
        <!-- Diagonal metallic specular sheen -->
        ${isWatermark ? '' : `<path d="${innerD}" fill="url(#${p}sheen)"/>`}
      </g>
      ${rivets}
      ${ribbonSvg}
    </svg>`;
  }

  window.BB_CRESTS = {
    CREST_META,
    getCrestMeta,
    renderCrest
  };
})();
