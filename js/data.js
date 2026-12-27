/* Battle Brothers Bro Builder — Domain Data (Daddy Dont Miss + Klevinduck)
 * Classic global script so it works over both http:// and file://
 */
(function () {
  'use strict';

  const ZERO_MODS = () => ({ hp: 0, fat: 0, res: 0, init: 0, matk: 0, ratk: 0, mdef: 0, rdef: 0 });

  function trait(id, name, polarity, visualIcon, summary, mods, specialEffects) {
    return {
      id,
      name,
      polarity, // 'good' | 'bad' | 'mixed' | 'neutral'
      visualIcon,
      summary,
      mods: Object.assign(ZERO_MODS(), mods || {}),
      specialEffects: specialEffects || []
    };
  }

  // Complete Part 3 traits + common vanilla Battle Brothers traits
  const TRAIT_LIST = [
    // --- Part 3 Core Traits ---
    trait('trait.fat', 'Fat', 'mixed',
      'Round double-chin face / belly',
      '+10 HP, -10 Fat, -10 Init',
      { hp: 10, fat: -10, init: -10 },
      ['hurts_dodge_init', 'hurts_bf_fat']),

    trait('trait.tough', 'Tough', 'good',
      'Reddish muscular torso / shoulder',
      '+10 HP',
      { hp: 10 }),

    trait('trait.fragile', 'Fragile', 'bad',
      'Cracked eggshell / thin figure',
      '-10 HP',
      { hp: -10 }),

    trait('trait.strong', 'Strong', 'good',
      'Flexing arm',
      '+10 Fat, ignores first 10 gear Init penalty',
      { fat: 10 },
      ['ignore_10_init_penalty']),

    trait('trait.athletic', 'Athletic', 'good',
      'Running figure / winged boot',
      '-2 Fat per tile moved',
      {},
      ['athletic_move']),

    trait('trait.iron_lungs', 'Iron Lungs', 'good',
      'Glowing lungs',
      '+5 Fat recovery per turn (+20 total instead of +15)',
      {},
      ['iron_lungs']),

    trait('trait.asthmatic', 'Asthmatic', 'bad',
      'Dark lungs',
      '-5 Fat recovery per turn (+10 total instead of +15)',
      {},
      ['asthmatic']),

    trait('trait.paranoid', 'Paranoid', 'mixed',
      'Wide-eyed fearful face looking sideways',
      '+5 MDef, +5 RDef, -30 Init (kills Qatal/Dodge builds)',
      { mdef: 5, rdef: 5, init: -30 },
      ['kills_dodge_init']),

    trait('trait.sure_footing', 'Sure Footing', 'good',
      'Planted boot',
      '+5 MDef',
      { mdef: 5 }),

    trait('trait.cocky', 'Cocky', 'bad',
      'Smug chin-up face',
      '+5 Res, -5 MDef, -5 RDef',
      { res: 5, mdef: -5, rdef: -5 },
      ['hurts_mdef']),

    trait('trait.tiny', 'Tiny', 'mixed',
      'Small silhouette',
      '+5 MDef, +5 RDef, -15% Melee Dmg (Tank only)',
      { mdef: 5, rdef: 5 },
      ['tiny_tank_only']),

    trait('trait.huge', 'Huge', 'mixed',
      'Giant silhouette',
      '+10% Melee Dmg, -5 MDef, -5 RDef',
      { mdef: -5, rdef: -5 },
      ['huge_dmg']),

    trait('trait.dexterous', 'Dexterous', 'good',
      'Agile hand',
      '+5 MAtk',
      { matk: 5 }),

    trait('trait.clumsy', 'Clumsy', 'bad',
      'Tripping / fumbling figure',
      '-5 MAtk',
      { matk: -5 }),

    trait('trait.brute', 'Brute', 'mixed',
      'Club / fist on head',
      '+15% Headshot Dmg, -5 MAtk (fine on Pure Thrower)',
      { matk: -5 },
      ['brute_headshot']),

    trait('trait.brave', 'Brave', 'good',
      'Lion',
      '+5 Res',
      { res: 5 }),

    trait('trait.fearless', 'Fearless', 'good',
      'Raised fist',
      '+10 Res',
      { res: 10 }),

    trait('trait.craven', 'Craven', 'bad',
      'Cowering face',
      '-10 Res',
      { res: -10 }),

    trait('trait.fainthearted', 'Fainthearted', 'bad',
      'Yellow face',
      '-5 Res',
      { res: -5 }),

    trait('trait.irrational', 'Irrational', 'mixed',
      'Green manic / grinning face',
      '±10 Res randomly per morale check',
      {},
      ['irrational_res']),

    trait('trait.determined', 'Determined', 'good',
      'Stern confident brow',
      'Starts battles Confident (+10% MAtk/RAtk/MDef/RDef/Res)',
      {},
      ['starts_confident']),

    trait('trait.quick', 'Quick', 'good',
      'Lightning bolt',
      '+10 Init',
      { init: 10 }),

    trait('trait.hesitant', 'Hesitant', 'bad',
      'Question mark',
      '-10 Init, always acts last in Round 1',
      { init: -10 },
      ['hesitant_last_r1']),

    trait('trait.impatient', 'Impatient', 'good',
      'Hourglass',
      '+20% Init Round 1 (acts first in Round 1)',
      {},
      ['impatient_first_r1']),

    trait('trait.deathwish', 'Deathwish', 'good',
      'Grinning skull',
      'No morale checks from taking HP damage',
      {},
      ['deathwish']),

    trait('trait.iron_jaw', 'Iron Jaw', 'good',
      'Armored jaw',
      '+25% injury threshold (harder to injure)',
      {},
      ['iron_jaw']),

    trait('trait.survivor', 'Survivor', 'good',
      'Bandaged head',
      '90% chance to survive lethal knockdown with permanent injury',
      {},
      ['survivor']),

    trait('trait.bright', 'Bright', 'good',
      'Lightbulb',
      '+10% XP gain',
      {},
      ['xp_bonus']),

    trait('trait.dumb', 'Dumb', 'bad',
      'Dim face',
      '-15% XP gain',
      {},
      ['xp_penalty']),

    // --- Common Vanilla Traits Seen in log.html ---
    trait('trait.drunkard', 'Drunkard', 'mixed',
      'Flushed face / mug',
      '+10% Dmg, +5 Res, -5 MAtk, -10 RAtk (can lose items in town)',
      { res: 5, matk: -5, ratk: -10 },
      ['drunkard_dmg', 'hurts_ranged']),

    trait('trait.short_sighted', 'Short Sighted', 'bad',
      'Squinting eye',
      '-1 Vision (does not reduce RAtk directly; hurts range flexibility)',
      {},
      ['short_sighted']),

    trait('trait.eagle_eyes', 'Eagle Eyes', 'good',
      'Hawk eye',
      '+1 Vision',
      {}),

    trait('trait.pit_fighter', 'Pit Fighter', 'neutral',
      'Arena badge',
      'Origin perk: can fight in the Arena for bonuses (no base stat mod)',
      {}),

    trait('trait.arena_fighter', 'Arena Fighter', 'good',
      'Arena laurel',
      '+5 Res (5+ Arena wins)',
      { res: 5 }),

    trait('trait.arena_veteran', 'Arena Veteran', 'good',
      'Golden Arena crest',
      '+10 Res, 50% chance to survive lethal knockdown (12+ Arena wins)',
      { res: 10 },
      ['survivor']),

    trait('trait.pessimist', 'Pessimist', 'neutral',
      'Frowning face',
      'Mood drops faster after bad events',
      {}),

    trait('trait.optimist', 'Optimist', 'good',
      'Smiling face',
      'Mood stays higher longer',
      {}),

    trait('trait.spartan', 'Spartan', 'good',
      'Bread / simple bowl',
      'Consumes 30% less provisions',
      {}),

    trait('trait.gluttonous', 'Gluttonous', 'bad',
      'Meat leg',
      'Consumes 50% more provisions',
      {}),

    trait('trait.ailing', 'Ailing', 'bad',
      'Sickly drop',
      'Higher chance to get sick from events/swamps',
      {}),

    trait('trait.greedy', 'Greedy', 'neutral',
      'Gold coin',
      'Demands slightly higher wages',
      {}),

    trait('trait.loyal', 'Loyal', 'good',
      'Shaking hands',
      'Harder to desert when mood is low',
      {}),

    trait('trait.disloyal', 'Disloyal', 'bad',
      'Turned back',
      'Easier to desert when mood is low',
      {}),

    trait('trait.dastard', 'Dastard', 'bad',
      'Running coward',
      'Starts battles Wavering morale (-10% stats)',
      {},
      ['starts_wavering']),

    trait('trait.insecure', 'Insecure', 'bad',
      'Nervous brow',
      'Cannot become Confident in battle',
      {},
      ['cannot_confident']),

    trait('trait.clubfooted', 'Clubfooted', 'bad',
      'Twisted foot',
      '+2 Fat per tile moved',
      {},
      ['clubfooted']),

    trait('trait.night_blind', 'Night Blind', 'bad',
      'Dark moon',
      'Extra Vision penalty at night',
      {}),

    trait('trait.night_owl', 'Night Owl', 'good',
      'Owl',
      'No Vision penalty at night',
      {}),

    trait('trait.teamplayer', 'Teamplayer', 'good',
      'Paired shields',
      'Less chance to hit allies with stray ranged attacks',
      {}),

    trait('trait.weasel', 'Weasel', 'good',
      'Weasel / arrow',
      '+25 MDef when disengaging (leaving Zone of Control)',
      {}),

    trait('trait.bloodthirsty', 'Bloodthirsty', 'good',
      'Bloody axe',
      'Kills always trigger fatalities (stops Wiedergangers resurrecting)',
      {}),

    trait('trait.lucky', 'Lucky', 'good',
      'Horseshoe',
      '10% chance to turn enemy hit into miss (reroll)',
      {}),

    trait('trait.superstitious', 'Superstitious', 'bad',
      'Ghost',
      '-10 Res vs undead / alps / hexen',
      {}),

    trait('trait.bleeder', 'Bleeder', 'bad',
      'Red drop',
      'Takes +5 bleed damage per turn',
      {}),

    trait('trait.addict', 'Addict', 'bad',
      'Potion vial',
      'Event trait: addicted to potions',
      {}),

    trait('trait.hate_beasts', 'Hate for Beasts', 'good',
      'Slashed claw',
      '+10 Res vs Beasts',
      {}),

    trait('trait.hate_greenskins', 'Hate for Greenskins', 'good',
      'Slashed orc tusk',
      '+10 Res vs Greenskins',
      {}),

    trait('trait.hate_undead', 'Hate for Undead', 'good',
      'Slashed skull',
      '+10 Res vs Undead',
      {}),

    trait('trait.fear_beasts', 'Fear of Beasts', 'bad',
      'Scared claw',
      '-10 Res vs Beasts',
      {}),

    trait('trait.fear_greenskins', 'Fear of Greenskins', 'bad',
      'Scared orc tusk',
      '-10 Res vs Greenskins',
      {}),

    trait('trait.fear_undead', 'Fear of Undead', 'bad',
      'Scared skull',
      '-10 Res vs Undead',
      {}),

    trait('trait.fear_nobles', 'Fear of Nobles', 'bad',
      'Crown',
      '-10 Res vs Noble Houses',
      {}),

    trait('trait.hate_nobles', 'Hate for Nobles', 'good',
      'Slashed crown',
      '+10 Res vs Noble Houses',
      {}),

    trait('trait.dl_swift', 'Swift', 'good',
      'Winged foot',
      '+20% Init (legend/mod variant)',
      {})
  ];

  const TRAITS_BY_ID = {};
  const TRAITS_BY_NAME = {};
  TRAIT_LIST.forEach((t) => {
    TRAITS_BY_ID[t.id] = t;
    TRAITS_BY_NAME[t.name.toLowerCase()] = t;
  });

  // Complete list of all 11 official Battle Brothers permanent injuries (+ ID aliases)
  // severity: 'crippling' | 'severe' | 'mild' | 'beneficial'
  const INJURIES = {
    'injury.broken_elbow_joint': {
      id: 'injury.broken_elbow_joint',
      name: 'Broken Elbow Joint',
      permanent: true,
      severity: 'crippling',
      mults: { matk: 0.8, ratk: 0.8, mdef: 0.7 },
      special: ['content_reserve'],
      effect: '-20% MAtk, -20% RAtk, -30% MDef; content in reserve',
      verdict: 'Career-ending on frontline & ranged. Demote to Fodder/Reserve or dismiss (only curable with the legendary Water Skin).'
    },
    'injury.broken_elbow_joint_perm': {
      id: 'injury.broken_elbow_joint_perm',
      name: 'Broken Elbow Joint',
      permanent: true,
      severity: 'crippling',
      mults: { matk: 0.8, ratk: 0.8, mdef: 0.7 },
      special: ['content_reserve'],
      effect: '-20% MAtk, -20% RAtk, -30% MDef; content in reserve',
      verdict: 'Career-ending on frontline & ranged. Demote to Fodder/Reserve or dismiss (only curable with the legendary Water Skin).'
    },
    'injury.broken_knee': {
      id: 'injury.broken_knee',
      name: 'Broken Knee',
      permanent: true,
      severity: 'crippling',
      mults: { mdef: 0.6, rdef: 0.6, init: 0.6 },
      special: ['content_reserve'],
      effect: '-40% MDef, -40% RDef, -40% Init; content in reserve',
      verdict: 'Career-ending on frontline & Dodge/Init builds. Only viable as sheltered backline Thrower/Bannerman, otherwise dismiss.'
    },
    'injury.collapsed_lung_part': {
      id: 'injury.collapsed_lung_part',
      name: 'Partly Collapsed Lung',
      permanent: true,
      severity: 'severe',
      mults: { fat: 0.6 },
      special: ['content_reserve'],
      effect: '-40% Max Fatigue; content in reserve',
      verdict: 'Kills Battle Forged, Fatigue Neutral, Tank, Berserker & Cleaver builds. Usable only as low-Fatigue Nimble tempo or reserve filler.'
    },
    'injury.collapsed_lung': {
      id: 'injury.collapsed_lung',
      name: 'Partly Collapsed Lung',
      permanent: true,
      severity: 'severe',
      mults: { fat: 0.6 },
      special: ['content_reserve'],
      effect: '-40% Max Fatigue; content in reserve',
      verdict: 'Kills Battle Forged, Fatigue Neutral, Tank, Berserker & Cleaver builds. Usable only as low-Fatigue Nimble tempo or reserve filler.'
    },
    'injury.weakened_heart': {
      id: 'injury.weakened_heart',
      name: 'Weakened Heart',
      permanent: true,
      severity: 'severe',
      mults: { hp: 0.7 },
      special: ['content_reserve'],
      effect: '-30% Max HP; content in reserve',
      verdict: 'Too fragile for frontline Nimble/Tank/Fat Neutral. Keep strictly in backline (Thrower/Bannerman) or dismiss.'
    },
    'injury.maimed_foot': {
      id: 'injury.maimed_foot',
      name: 'Maimed Foot',
      permanent: true,
      severity: 'severe',
      mults: { init: 0.8 },
      special: ['plus_1_ap_move', 'content_reserve'],
      effect: '+1 AP per tile moved, -20% Init; content in reserve',
      verdict: 'Kills mobile builds (Qatal, Fencer, Relentless 2H). Still viable as stationary Pure Tank or backline Bannerman/Thrower.'
    },
    'injury.traumatized': {
      id: 'injury.traumatized',
      name: 'Traumatized',
      permanent: true,
      severity: 'severe',
      mults: { res: 0.6, init: 0.7 },
      special: [],
      effect: '-40% Resolve, -30% Init',
      verdict: 'Kills Bannerman, Tank, Qatal, Relentless 2H & Fearsome. Liability vs Geists/Orcs — demote to Tempo/Fodder or sheltered Thrower.'
    },
    'injury.missing_eye': {
      id: 'injury.missing_eye',
      name: 'Missing Eye',
      permanent: true,
      severity: 'severe',
      mults: { ratk: 0.5 },
      special: ['minus_2_vision'],
      effect: '-50% RAtk, -2 Vision',
      verdict: 'Kills ALL Ranged builds (Thrower/Gunner). Barely impacts Melee Frontline or Pure Tank!'
    },
    'injury.missing_finger': {
      id: 'injury.missing_finger',
      name: 'Missing Finger',
      permanent: true,
      severity: 'mild',
      mults: { matk: 0.95, ratk: 0.95 },
      special: [],
      effect: '-5% MAtk, -5% RAtk',
      verdict: 'Mild permanent injury (-5% hit skill). Harmless on Pure Tanks and totally playable on strong veterans.'
    },
    'injury.missing_ear': {
      id: 'injury.missing_ear',
      name: 'Missing Ear',
      permanent: true,
      severity: 'mild',
      mults: { init: 0.9 },
      special: [],
      effect: '-10% Initiative',
      verdict: 'Mild permanent injury (-10% Init). Negligible on Fat Neutral, Tank, Thrower & Bannerman.'
    },
    'injury.missing_nose': {
      id: 'injury.missing_nose',
      name: 'Missing Nose',
      permanent: true,
      severity: 'mild',
      mults: { fat: 0.9 },
      special: [],
      effect: '-10% Max Fatigue',
      verdict: 'Mild permanent injury (-10% Fat). Barely impacts Fat Neutral, Relentless 2H, or Qatal builds.'
    },
    'injury.damaged_face': {
      id: 'injury.damaged_face',
      name: 'Missing Nose',
      permanent: true,
      severity: 'mild',
      mults: { fat: 0.9 },
      special: [],
      effect: '-10% Max Fatigue',
      verdict: 'Mild permanent injury (-10% Fat). Barely impacts Fat Neutral, Relentless 2H, or Qatal builds.'
    },
    'injury.brain_damage': {
      id: 'injury.brain_damage',
      name: 'Brain Damage',
      permanent: true,
      severity: 'beneficial',
      mults: { res: 1.15, init: 0.75 },
      special: ['minus_25_xp'],
      effect: '+15% Resolve, -25% Init, -25% XP',
      verdict: 'Often a net BUFF! Huge +15% Resolve bonus for Tanks, Bannermen & Fatigue Neutrals (only hurts Dodge/Qatal/Fencer).'
    }
  };

  function lookupInjury(id, rawLabel) {
    if (id && INJURIES[id]) {
      return Object.assign({}, INJURIES[id], { rawName: rawLabel || INJURIES[id].name });
    }
    const key = String(rawLabel || id || '').trim().toLowerCase();
    for (const k of Object.keys(INJURIES)) {
      if (INJURIES[k].name.toLowerCase() === key) {
        return Object.assign({}, INJURIES[k], { rawName: rawLabel || INJURIES[k].name });
      }
    }
    return {
      id: id || ('injury.unknown_' + key.replace(/[^a-z0-9]+/g, '_')),
      name: rawLabel || id || 'Unknown Injury',
      rawName: rawLabel || id || 'Unknown Injury',
      permanent: false,
      severity: 'temp',
      mults: {},
      special: [],
      effect: 'Temporary injury: heals over time in camp/temple',
      verdict: ''
    };
  }

  // Canonical perk aliases for matching log.html perk strings to build timelines
  const PERK_ALIASES = {
    'bags & belts': 'Bags and Belts',
    'bags and belts': 'Bags & Belts',
    'battle forged': 'Battle Forged',
    'battleforged': 'Battle Forged',
    'bf': 'Battle Forged',
    'weapon mastery': 'Weapon Mastery',
    'mace mastery': 'Weapon Mastery',
    'axe mastery': 'Weapon Mastery',
    'hammer mastery': 'Weapon Mastery',
    'sword mastery': 'Weapon Mastery',
    'cleaver mastery': 'Weapon Mastery',
    'flail mastery': 'Weapon Mastery',
    'spear mastery': 'Weapon Mastery',
    'polearm mastery': 'Weapon Mastery',
    'throwing mastery': 'Throwing Mastery',
    'dagger mastery': 'Dagger Mastery',
    'crossbow mastery': 'Crossbow Mastery',
    'bow mastery': 'Bow Mastery',
    'shield expert': 'Shield Expert',
    'shield mastery': 'Shield Expert',
    'nine lives': 'Nine Lives',
    'fast adaptation': 'Fast Adaptation',
    'quick hands': 'Quick Hands',
    'fortified mind': 'Fortified Mind',
    'steel brow': 'Steel Brow',
    'head hunter': 'Head Hunter',
    'killing frenzy': 'Killing Frenzy',
    'reach advantage': 'Reach Advantage'
  };

  const WEAPON_MASTERIES = [
    'Mace Mastery', 'Axe Mastery', 'Hammer Mastery', 'Sword Mastery',
    'Cleaver Mastery', 'Flail Mastery', 'Spear Mastery', 'Polearm Mastery',
    'Dagger Mastery', 'Throwing Mastery', 'Crossbow Mastery', 'Firearms Mastery',
    'Crossbow & Firearms Mastery', 'Bow Mastery'
  ];

  // 8 Core Archetypes from Daddy Dont Miss's Entry 2 + 5 Expanded Meta Archetypes (FeedingFriendly / CarveaHole / FilthyRobot)
  const BUILDS = [
    // ==================== ATTACK BUILDS ====================
    {
      id: 'fodder_tempo',
      pack: 'ddm',
      source: 'Daddy Dont Miss',
      credit: { label: 'Daddy Dont Miss', handle: '@DaddydontmissYT', crestId: 'ddm', platform: 'youtube', url: 'https://www.youtube.com/@DaddydontmissYT' },
      name: 'Fodder / Tempo',
      shortName: 'Fodder / Tempo',
      role: 'Attack',
      tierLabel: 'Tempo / Early Carry',
      tagline: 'Low-commitment frontline tempo bro that punches above his stats and protects future stars.',
      goldenRule: 'Never take Underdog; rarely level Fatigue.',
      thresholdsText: 'Low MDef (<25), mediocre MAtk (<80). Target 80+ HP, 40+ Resolve.',
      statLeveling: {
        always: ['MAtk', 'MDef'],
        secondary: ['HP (target 80+)', 'Resolve (target 40+)'],
        avoid: ['Fatigue', 'RAtk', 'RDef'],
        notes: 'Take every MAtk and MDef roll. Use the 3rd roll on HP until 80+ and Resolve until 40+, skipping 1s for Init if you want more Dodge value.'
      },
      perks: [
        { level: 2, primary: 'Fast Adaptation', alternatives: ['Nine Lives'], note: 'Immediate hit reliability on mediocre MAtk.' },
        { level: 3, primary: 'Nine Lives', alternatives: ['Colossus'], note: 'Cheats death once and buys huge early-game tempo.' },
        { level: 4, primary: 'Gifted', alternatives: [], note: 'Best value stat boost for low-potential recruits (+3 MAtk/+3 MDef/+4 HP or Res).' },
        { level: 5, primary: 'Dodge', alternatives: [], note: 'Free early MDef/RDef before gear drains Init.' },
        { level: 6, primary: 'Relentless', alternatives: [], note: 'Locks in Dodge value as Fatigue accumulates.' },
        { level: 7, primary: 'Nimble', alternatives: [], note: 'Core survival multiplier with raider/light armor.' },
        { level: 8, primary: 'Pathfinder', alternatives: [], note: '1-tile movement on rough terrain + fatigue savings.' },
        { level: 9, primary: 'Fearsome', alternatives: ['Weapon Mastery', 'Head Hunter', 'Executioner'], note: 'Forces morale checks on almost any hit.' },
        { level: 10, primary: 'Weapon Mastery', alternatives: ['Head Hunter', 'Executioner', 'Backstabber'], note: 'Match whatever best early weapon (mace/spear/flail) he carries.' },
        { level: 11, primary: 'Executioner', alternatives: ['Head Hunter', 'Colossus', 'Duelist'], note: 'Flexible capstone — do NOT waste Underdog here.' }
      ],
      klevinduckTip: 'Klevinduck tempo mindset: early game stats matter now, not at Level 11. Dodge + Relentless + Nine Lives lets cheap bros take risky flank fights and farm gear safely.'
    },
    {
      id: 'hybrid_thrower',
      pack: 'ddm',
      source: 'Daddy Dont Miss',
      credit: { label: 'Daddy Dont Miss', handle: '@DaddydontmissYT', crestId: 'ddm', platform: 'youtube', url: 'https://www.youtube.com/@DaddydontmissYT' },
      name: 'Hybrid Thrower',
      shortName: 'Hybrid Thrower',
      role: 'Attack',
      tierLabel: 'High-DPS Flexible',
      tagline: 'Backline-to-flank monster that deletes targets with Javelins/Axes and punishes chargers in melee.',
      goldenRule: 'Never take Underdog; rarely level Fatigue (unless hybrid needs throw stamina).',
      thresholdsText: '70+ MAtk, 70+ RAtk, 20+ MDef, good Fatigue (100+).',
      statLeveling: {
        always: ['MAtk', 'RAtk'],
        secondary: ['MDef (target 20+)', 'Fatigue / HP as needed'],
        avoid: ['RDef', 'Init'],
        notes: 'Prioritize RAtk and MAtk every level, weaving in good MDef rolls (2–3s) so he can safely take flank contact with a 1H weapon or step in with Duelist.'
      },
      perks: [
        { level: 2, primary: 'Fast Adaptation', alternatives: ['Colossus'], note: 'Turns early throws and backup swings into reliable hits.' },
        { level: 3, primary: 'Quick Hands', alternatives: [], note: 'Free swap between throwing weapons and melee/reach weapon.' },
        { level: 4, primary: 'Bags & Belts', alternatives: [], note: 'Carries extra Javelin/Axe stacks + smoke/net/melee weapon with zero fat cost.' },
        { level: 5, primary: 'Throwing Mastery', alternatives: [], note: 'Massive +30%/+20% damage spike at 2–3 tiles.' },
        { level: 6, primary: 'Pathfinder', alternatives: ['Colossus'], note: 'Huge AP/Fat economy for repositioning to the 2-tile sweet spot.' },
        { level: 7, primary: 'Nimble', alternatives: [], note: 'Light armor preserves Fatigue for double-throw turns.' },
        { level: 8, primary: 'Duelist', alternatives: [], note: '+25% armor penetration applies to BOTH throwing weapons and 1H melee!' },
        { level: 9, primary: 'Berserk', alternatives: ['Killing Frenzy', 'Executioner', 'Colossus'], note: 'Snowball kills when Fatigue supports triple throws.' },
        { level: 10, primary: 'Killing Frenzy', alternatives: ['Executioner', 'Colossus'], note: '+25% damage turns Javelins into armor-piercing cannons.' },
        { level: 11, primary: 'Colossus', alternatives: ['Executioner', 'Fearsome', 'Nine Lives'], note: 'Safety net against enemy archers and ambushers.' }
      ],
      klevinduckTip: 'Always fight at 2-tile range with Heavy Javelins for peak damage, then swap with Quick Hands to a 1H weapon or pocket axe when enemies close in.'
    },
    {
      id: 'pure_thrower',
      pack: 'ddm',
      source: 'Daddy Dont Miss',
      credit: { label: 'Daddy Dont Miss', handle: '@DaddydontmissYT', crestId: 'ddm', platform: 'youtube', url: 'https://www.youtube.com/@DaddydontmissYT' },
      name: 'Pure Thrower',
      shortName: 'Pure Thrower',
      role: 'Attack',
      tierLabel: 'Premier Backline DPS',
      tagline: 'Highest reliable single-target DPS in Battle Brothers. Melts Chosen, Warriors, and Leaders at 2 tiles.',
      goldenRule: 'Never take Underdog; rarely level Fatigue unless going Berserk.',
      thresholdsText: '42+ base RAtk / good RAtk stars (75–85+ proj), low MAtk (<75).',
      statLeveling: {
        always: ['RAtk'],
        secondary: ['Fatigue (for Berserk/throws)', 'HP (target 65–75+)', 'Resolve (40+)'],
        avoid: ['MAtk', 'MDef (only take high rolls if safe)', 'RDef'],
        notes: 'Take every single RAtk roll. Level Fatigue if aiming for Berserk + Killing Frenzy; otherwise patch HP to ~70 and Resolve to 40+.'
      },
      perks: [
        { level: 2, primary: 'Fast Adaptation', alternatives: [], note: 'Carry perk early game when RAtk is still under 70.' },
        { level: 3, primary: 'Nine Lives', alternatives: ['Colossus'], note: 'Anti-snipe insurance for fragile backliners.' },
        { level: 4, primary: 'Quick Hands', alternatives: [], note: 'Swap freely between fresh Javelin/Axe stacks and nets/smoke.' },
        { level: 5, primary: 'Bags & Belts', alternatives: [], note: 'Holds 4+ weapon stacks + utility with zero fatigue drag.' },
        { level: 6, primary: 'Throwing Mastery', alternatives: [], note: 'Mandatory core damage spike at 2 tiles.' },
        { level: 7, primary: 'Nimble', alternatives: [], note: 'Best survival ratio for backline Fatigue needs.' },
        { level: 8, primary: 'Duelist', alternatives: [], note: '+25% armor penetration on all thrown weapons.' },
        { level: 9, primary: 'Fearsome', alternatives: ['Berserk'], note: 'Pick Fearsome on average Fat; swap to Berserk if high Fat.' },
        { level: 10, primary: 'Executioner', alternatives: ['Killing Frenzy'], note: 'Chains wounds on high-HP targets; take Killing Frenzy with Berserk.' },
        { level: 11, primary: 'Colossus', alternatives: ['Pathfinder', 'Recover', 'Gifted'], note: 'Pathfinder/Recover if heavy Fat use; Gifted if RAtk needs help.' }
      ],
      klevinduckTip: 'Brute and Tiny do NOT penalize Throwing Weapons! Even a Tiny or Brute recruit with good RAtk stars becomes an S-tier Pure Thrower.'
    },
    {
      id: 'relentless_2h',
      pack: 'ddm',
      source: 'Daddy Dont Miss',
      credit: { label: 'Daddy Dont Miss', handle: '@DaddydontmissYT', crestId: 'ddm', platform: 'youtube', url: 'https://www.youtube.com/@DaddydontmissYT' },
      name: 'Relentless 2H',
      shortName: 'Relentless 2H',
      role: 'Attack',
      tierLabel: 'Meta Offense Core',
      tagline: 'High-Init Nimble 2-Hander using Dodge + Relentless to act out of turn order and delete threats.',
      goldenRule: 'Never take Underdog; rarely level Fatigue.',
      thresholdsText: '85+ MAtk, 15+ MDef, 120–130+ Init, ~75 HP.',
      statLeveling: {
        always: ['MAtk', 'MDef', 'Init'],
        secondary: ['HP (~75)', 'Resolve (40–45 if low)'],
        avoid: ['Fatigue', 'RAtk', 'RDef'],
        notes: 'Level MAtk, MDef, and Init. Dip into HP whenever you need to reach ~75 HP (or ~60 base with Colossus). Never waste rolls on Fatigue.'
      },
      perks: [
        { level: 2, primary: 'Nine Lives', alternatives: ['Fast Adaptation'], note: 'Pick Nine Lives if HP is fragile; Fast Adaptation if early MAtk needs help.' },
        { level: 3, primary: 'Dodge', alternatives: [], note: 'Instant +18–22 MDef from high Initiative.' },
        { level: 4, primary: 'Relentless', alternatives: [], mandatory: true, note: 'Exact timing: Relentless at Lvl 4 locks in Initiative turn order & Dodge.' },
        { level: 5, primary: 'Gifted', alternatives: [], note: '+3 MAtk, +3 MDef, and +5 Init (or +4 HP).' },
        { level: 6, primary: 'Colossus', alternatives: [], note: 'Safely pushes effective HP past 75+ for Nimble.' },
        { level: 7, primary: 'Nimble', alternatives: [], note: 'Core defense layer — light armor keeps Initiative sky-high.' },
        { level: 8, primary: 'Fearsome', alternatives: [], note: '2H hits easily cross HP threshold and shatter enemy morale.' },
        { level: 9, primary: 'Berserk', alternatives: ['Killing Frenzy', 'Head Hunter', 'Executioner'], note: 'Double-swing turn bursts down priority targets.' },
        { level: 10, primary: 'Killing Frenzy', alternatives: ['Head Hunter', 'Executioner'], note: 'Massive synergy with 2H Mace/Axe/Hammer damage.' },
        { level: 11, primary: 'Executioner', alternatives: ['Head Hunter', 'Pathfinder', 'Quick Hands'], note: 'Flexible finisher; Head Hunter shines on flails/axes, Pathfinder for mobility.' }
      ],
      klevinduckTip: 'Klevinduck signature tempo move: Wait at the end of Round 1 with high Init + Relentless, step in & smash, then act FIRST in Round 2 for a "double turn" burst before the enemy can respond.'
    },
    {
      id: 'qatal_dagger',
      pack: 'ddm',
      source: 'Daddy Dont Miss',
      credit: { label: 'Daddy Dont Miss', handle: '@DaddydontmissYT', crestId: 'ddm', platform: 'youtube', url: 'https://www.youtube.com/@DaddydontmissYT' },
      name: 'Qatal Dagger',
      shortName: 'Qatal Dagger',
      role: 'Attack',
      tierLabel: 'Burst Assassin',
      tagline: '140+ free-Init executioner chaining Wait → step in → triple Deathblow on Dazed/Netted targets.',
      goldenRule: 'Never take Underdog; rarely level Fatigue.',
      thresholdsText: '140+ free Init post-gear, 75+ MAtk, decent MDef (15+), ~70 HP.',
      statLeveling: {
        always: ['MAtk', 'MDef', 'Init (until 140 free post-gear)'],
        secondary: ['HP (~70)', 'Resolve (40+)'],
        avoid: ['Fatigue', 'RAtk', 'RDef'],
        notes: 'Push Init every level until hitting 140+ FREE Initiative AFTER gear (~155–160 naked Init without Strong, ~148+ with Strong). Then put spare rolls into HP/Res.'
      },
      perks: [
        { level: 2, primary: 'Nine Lives', alternatives: ['Fast Adaptation'], note: 'Saves light-armor assassins from sudden focus fire.' },
        { level: 3, primary: 'Dodge', alternatives: [], note: 'Huge passive MDef/RDef (+21+ at 140 Init).' },
        { level: 4, primary: 'Relentless', alternatives: [], note: 'Mandatory engine for double-turn Deathblow combos.' },
        { level: 5, primary: 'Dagger Mastery', alternatives: [], note: '3 AP attacks = 3 Deathblows per turn at 140+ Init.' },
        { level: 6, primary: 'Colossus', alternatives: ['Fast Adaptation'], note: 'Colossus to hit ~70 HP; Fast Adaptation if MAtk is closer to 75.' },
        { level: 7, primary: 'Nimble', alternatives: [], note: 'Light armor is mandatory to preserve 140+ free Init.' },
        { level: 8, primary: 'Fearsome', alternatives: [], note: '3 hits/turn = 3 morale checks per turn.' },
        { level: 9, primary: 'Duelist', alternatives: [], note: '+25% armor ignore makes Deathblow melt heavily armored foes.' },
        { level: 10, primary: 'Gifted', alternatives: ['Berserk', 'Killing Frenzy', 'Executioner'], note: 'Gifted locks in stat thresholds; Berserk/KF for maximum snowball.' },
        { level: 11, primary: 'Killing Frenzy', alternatives: ['Berserk', 'Executioner', 'Overwhelm'], note: 'Optional Klevinduck tech: Overwhelm if acting before champions.' }
      ],
      klevinduckTip: 'Pair Qatal bros right behind a Mace or Net user: Wait in Round 1, let your ally Daze/Stun/Net, then take two consecutive turns of triple Deathblows.'
    },

    // ==================== DEFENSE BUILDS ====================
    {
      id: 'pure_tank',
      pack: 'ddm',
      source: 'Daddy Dont Miss',
      credit: { label: 'Daddy Dont Miss', handle: '@DaddydontmissYT', crestId: 'ddm', platform: 'youtube', url: 'https://www.youtube.com/@DaddydontmissYT' },
      name: 'Pure Tank',
      shortName: 'Pure Tank',
      role: 'Defense',
      tierLabel: 'Anchor / Indom Wall',
      tagline: 'Unkillable anchor holding flanks against Chosen, Orc Warriors, and Unholds with Indomitable + Shieldwall.',
      goldenRule: 'Always take Underdog at Level 6.',
      thresholdsText: '<70 MAtk, 35–40+ MDef, high Fat, 80+ HP, 70–80+ Res.',
      statLeveling: {
        always: ['MDef', 'Fatigue'],
        secondary: ['Resolve (70–80+)', 'HP (80+)'],
        avoid: ['MAtk (NEVER level MAtk!)', 'RAtk', 'Init'],
        notes: 'NEVER level MAtk. Level MDef and Fatigue every turn, using the 3rd roll to push Resolve to 70–80+ (with Fortified Mind) and HP to 80+.'
      },
      perks: [
        { level: 2, primary: 'Colossus', alternatives: ['Nine Lives'], note: 'Builds the 80–100+ HP foundation.' },
        { level: 3, primary: 'Gifted', alternatives: [], note: '+3 MDef, +4 Fat, +4 Res/HP — pure tank perfection.' },
        { level: 4, primary: 'Shield Expert', alternatives: [], note: '+25% shield defense + protects against shield splits.' },
        { level: 5, primary: 'Fortified Mind', alternatives: [], note: 'Crucial for holding Resolve checks when surrounded by 4–6 enemies.' },
        { level: 6, primary: 'Underdog', alternatives: [], mandatory: true, note: 'Golden Rule: ALWAYS take Underdog at Lvl 6 on Defense builds!' },
        { level: 7, primary: 'Nimble', alternatives: ['Battle Forged'], note: 'Nimble if ~65 free Fat; Battle Forged if godlike Fat (130+ base / Iron Lungs).' },
        { level: 8, primary: 'Indomitable', alternatives: [], note: '50% damage reduction + immune to stun/knockback/grab.' },
        { level: 9, primary: 'Recover', alternatives: [], note: 'Resets Fatigue pool to loop Indomitable + Shieldwall.' },
        { level: 10, primary: 'Bags & Belts', alternatives: [], note: 'Holds spare shields against Orc Axes and Unholds.' },
        { level: 11, primary: 'Pathfinder', alternatives: ['Brawny', 'Steel Brow'], note: 'Pathfinder for positioning; Brawny/Steel Brow for BF tanks.' }
      ],
      klevinduckTip: 'Tiny is actually BIS for Pure Tanks (+5 MDef, +5 RDef, and the -15% Melee Dmg penalty is totally irrelevant since you never swing!).'
    },
    {
      id: 'shield_mace',
      pack: 'ddm',
      source: 'Daddy Dont Miss',
      credit: { label: 'Daddy Dont Miss', handle: '@DaddydontmissYT', crestId: 'ddm', platform: 'youtube', url: 'https://www.youtube.com/@DaddydontmissYT' },
      name: 'Shield Mace',
      shortName: 'Shield Mace',
      role: 'Defense',
      tierLabel: 'CC Frontline Control',
      tagline: 'Stun/Daze control specialist who locks down dangerous enemies and sets up Qatal Deathblows.',
      goldenRule: 'Always take Underdog at Level 6.',
      thresholdsText: '~25+ MDef, decent MAtk (70+), good Fat (100+).',
      statLeveling: {
        always: ['MAtk', 'MDef'],
        secondary: ['Fatigue', 'HP (75–85+)'],
        avoid: ['RAtk', 'RDef', 'Init'],
        notes: 'Take MAtk and MDef every turn. Split 3rd rolls between Fatigue (for Stuns) and HP so he stays upright through contact.'
      },
      perks: [
        { level: 2, primary: 'Colossus', alternatives: ['Nine Lives'], note: 'Solid frontline durability.' },
        { level: 3, primary: 'Gifted', alternatives: [], note: 'High-impact boost to MAtk, MDef, and Fat/HP.' },
        { level: 4, primary: 'Shield Expert', alternatives: [], note: 'Compensates for mid-tier MDef so he can safely stand in the line.' },
        { level: 5, primary: 'Fast Adaptation', alternatives: [], note: 'Ensures stuns land on high-MDef champions.' },
        { level: 5, primary: 'Mace Mastery', alternatives: [], mandatory: true, note: 'Exact timing: Mace Mastery at Lvl 5 guarantees 100% Stun proc on hit.' },
        { level: 6, primary: 'Underdog', alternatives: [], mandatory: true, note: 'Golden Rule: ALWAYS take Underdog at Lvl 6 on Defense builds!' },
        { level: 7, primary: 'Nimble', alternatives: ['Battle Forged'], note: 'Nimble by default; Battle Forged ONLY if godlike Fat.' },
        { level: 8, primary: 'Recover', alternatives: [], note: 'Refuels Fatigue after back-to-back Stun turns.' },
        { level: 9, primary: 'Pathfinder', alternatives: [], note: 'Step and Stun without draining stamina on bad terrain.' },
        { level: 11, primary: 'Brawny', alternatives: ['Indomitable', 'Steel Brow'], note: 'Indomitable for emergency survival; Brawny if running heavier armor.' }
      ],
      klevinduckTip: 'Shield Mace + Qatal Dagger is one of the deadliest combos in Battle Brothers: a 1-turn Stun guarantees Deathblow bonus damage even on tough Chosen.'
    },
    {
      id: 'fatigue_neutral',
      pack: 'ddm',
      source: 'Daddy Dont Miss',
      credit: { label: 'Daddy Dont Miss', handle: '@DaddydontmissYT', crestId: 'ddm', platform: 'youtube', url: 'https://www.youtube.com/@DaddydontmissYT' },
      name: 'Fatigue Neutral (Premium)',
      shortName: 'Fatigue Neutral',
      role: 'Defense',
      tierLabel: 'Late-Game S-Tier',
      tagline: 'Heavy Battle Forged anchor swinging a 2H weapon every single turn on exactly 15 free Fatigue.',
      goldenRule: 'Always take Underdog at Level 6.',
      thresholdsText: '35+ MDef, 75+ MAtk, high HP, 15 free Fat post-gear.',
      statLeveling: {
        always: ['MAtk', 'MDef'],
        secondary: ['HP (target 90–100+ w/ Colossus)', 'Resolve (50–60+)'],
        avoid: ['Fatigue (only fix if below 15 free post-gear)', 'Init', 'RAtk', 'RDef'],
        notes: 'Max MAtk and MDef every level. Dump 3rd rolls into HP and Resolve (50+ base before Fortified Mind). Only take Fatigue if armor leaves under 15 free Fat.'
      },
      perks: [
        { level: 2, primary: 'Colossus', alternatives: ['Nine Lives'], note: 'Pushes HP toward 95–105 to survive armor-piercing crits.' },
        { level: 3, primary: 'Gifted', alternatives: [], note: 'Mandatory on premium anchors (+3 MAtk/+3 MDef/+4 HP or Res).' },
        { level: 4, primary: 'Pathfinder', alternatives: [], note: 'Enables 1-tile move + 2H swing every turn on any terrain.' },
        { level: 5, primary: 'Fortified Mind', alternatives: [], note: 'Unbreakable Resolve on the frontmost contact tiles.' },
        { level: 6, primary: 'Underdog', alternatives: [], mandatory: true, note: 'Golden Rule: ALWAYS take Underdog at Lvl 6 on Defense builds!' },
        { level: 7, primary: 'Battle Forged', alternatives: [], note: 'Core heavy-armor mitigation (300/300 coats).' },
        { level: 8, primary: 'Steel Brow', alternatives: [], note: 'Eliminates unlucky lethal headshot crits from Chosen/Crossbows.' },
        { level: 9, primary: 'Fearsome', alternatives: [], note: 'Heavy 2H hits trigger high-penalty Resolve checks every turn.' },
        { level: 10, primary: 'Weapon Mastery', alternatives: [], mandatory: true, note: 'Exact timing: SAVE Weapon Mastery for Lvl 10–11 to lock in your best famed 2H weapon!' },
        { level: 11, primary: 'Brawny', alternatives: ['Executioner', 'Reach Advantage'], note: 'Brawny ONLY if needed to reach 15 free Fat; otherwise Executioner or Reach Advantage.' }
      ],
      klevinduckTip: 'With 2H Axe or 2H Mace + Pathfinder + Weapon Mastery, you recover 15 Fat/turn and spend at most 15 Fat/turn (3 move + 12 swing). You NEVER gas out!'
    },

    // ==================== EXPANDED META BUILDS (TOP YOUTUBE GUIDES) ====================
    {
      id: 'bannerman',
      pack: 'meta',
      source: 'FeedingFriendly / CarveaHole / FilthyRobot',
      credit: { label: 'FeedingFriendly / CarveaHole', handle: '@feediefood', crestId: 'feedingfriendly', platform: 'youtube', url: 'https://www.youtube.com/@feediefood' },
      name: 'Bannerman / Sergeant',
      shortName: 'Bannerman',
      role: 'Defense',
      tierLabel: 'Morale & Rally Anchor',
      tagline: 'Dedicated company morale engine using Rally the Troops to shatter Geists, Hexen, and Orc Warlords.',
      goldenRule: 'Rally the Troops is mandatory; backline support (skip Underdog unless frontlining).',
      thresholdsText: '45+ base Res w/ stars (72–85+ proj), 100+ Fat, optional 70+ MAtk for Whip Disarm.',
      statLeveling: {
        always: ['Resolve', 'Fatigue'],
        secondary: ['MAtk (for Whip Disarm)', 'HP (75+)'],
        avoid: ['RAtk', 'RDef', 'Init'],
        notes: 'Take every Resolve roll to push 100–130+ post-Fortified Mind + Sash. Level Fatigue for Rally + Disarm spam, weaving in good MAtk rolls for Whip Disarms.'
      },
      perks: [
        { level: 2, primary: 'Colossus', alternatives: ['Nine Lives'], note: 'Keeps your irreplaceable morale anchor alive against snipers.' },
        { level: 3, primary: 'Gifted', alternatives: [], note: '+4 Resolve, +4 Fatigue, +3 MAtk or +4 HP.' },
        { level: 4, primary: 'Fortified Mind', alternatives: [], mandatory: true, note: 'Core multiplier: +25% Resolve powers both the Banner aura and Rally.' },
        { level: 5, primary: 'Rally the Troops', alternatives: [], mandatory: true, note: 'Signature perk — rescues wavering/fleeing bros in clutch fights.' },
        { level: 6, primary: 'Quick Hands', alternatives: [], note: 'Free swap between Warbanner and pocket Whip for Disarms.' },
        { level: 7, primary: 'Bags & Belts', alternatives: [], note: 'Carries Banner, Whip, Nets, and Smoke with zero Fatigue drag.' },
        { level: 8, primary: 'Nimble', alternatives: [], note: 'Light armor preserves max Fatigue for repeated Rallies.' },
        { level: 9, primary: 'Cleaver Mastery', alternatives: ['Polearm Mastery'], note: 'Whip Disarm costs less Fat and gains flexibility; Polearm if banner-focused.' },
        { level: 10, primary: 'Recover', alternatives: [], note: 'Resets stamina during long Geist and Undead sieges.' },
        { level: 11, primary: 'Pathfinder', alternatives: ['Fearsome'], note: 'Pathfinder repositions the aura; Fearsome turns Banner pokes into morale breaks.' }
      ],
      klevinduckTip: 'Every company needs ONE dedicated Bannerman. With a pocket Whip + Quick Hands, he stays productive even on turns nobody needs Rally!'
    },
    {
      id: 'bf_berserker',
      pack: 'meta',
      source: 'FeedingFriendly / CarveaHole / FilthyRobot',
      credit: { label: 'FeedingFriendly / FilthyRobot', handle: '@feediefood', crestId: 'feedingfriendly', platform: 'youtube', url: 'https://www.youtube.com/@feediefood' },
      name: 'BF 2H Berserker (God Bro)',
      shortName: 'BF Berserker',
      role: 'Defense',
      tierLabel: 'God-Bro Heavy Carry',
      tagline: 'Rare heavy-armor flank god swinging AoE 2H Hammer/Axe twice a turn in 300/300 Battle Forged gear.',
      goldenRule: 'Always take Underdog at Level 6; requires S-tier Fatigue (125+ or Iron Lungs).',
      thresholdsText: '88+ MAtk, 35+ MDef, 125+ Fat (or Iron Lungs), 85+ HP, 50+ Res.',
      statLeveling: {
        always: ['MAtk', 'MDef'],
        secondary: ['Fatigue (125+)', 'HP (85+)', 'Resolve (50+)'],
        avoid: ['Init', 'RAtk', 'RDef'],
        notes: 'Max MAtk and MDef every level. Only God Bros can afford heavy armor + high Fatigue + 85 HP — dump 3rd rolls heavily into Fatigue & HP.'
      },
      perks: [
        { level: 2, primary: 'Colossus', alternatives: [], note: 'Locks in 85–100+ HP under heavy armor.' },
        { level: 3, primary: 'Gifted', alternatives: ['Pathfinder'], note: 'Pushes MAtk/MDef/Fat into true endgame territory.' },
        { level: 4, primary: 'Brawny', alternatives: [], note: 'Saves ~18–22 Fatigue in 300/300 coats so Berserk stays online.' },
        { level: 5, primary: 'Weapon Mastery', alternatives: ['Hammer Mastery', 'Axe Mastery'], note: '2H Hammer Shatter or 2H Axe Round Swing AoE power.' },
        { level: 6, primary: 'Underdog', alternatives: [], mandatory: true, note: 'Golden Rule: ALWAYS take Underdog at Lvl 6 on Defense builds!' },
        { level: 7, primary: 'Battle Forged', alternatives: [], note: 'Core heavy-armor mitigation for holding dangerous flanks.' },
        { level: 8, primary: 'Berserk', alternatives: [], note: 'Extra 4 AP on kill — double 2H swings turn fights instantly.' },
        { level: 9, primary: 'Killing Frenzy', alternatives: [], note: '+25% damage turns AoE Shatters into team wipes.' },
        { level: 10, primary: 'Recover', alternatives: [], note: 'Resets stamina after chains of Berserk swings.' },
        { level: 11, primary: 'Steel Brow', alternatives: ['Reach Advantage'], note: 'Steel Brow prevents lucky headshot crits; Reach Advantage stacks MDef on AoE.' }
      ],
      klevinduckTip: 'Don\'t force BF Berserker on average bros — if Fatigue falls short of ~125 (without Iron Lungs), Fatigue Neutral outperforms it every fight. Save this for true S-tier studs! (Also pairs great with Nimbleforged famed armor.)'
    },
    {
      id: 'cleaver_whip',
      pack: 'meta',
      source: 'FeedingFriendly / CarveaHole / Sins',
      credit: { label: 'FeedingFriendly / Sins', handle: '@feediefood', crestId: 'feedingfriendly', platform: 'youtube', url: 'https://docs.google.com/spreadsheets/d/11vT3h3BPWoSoEz_8k66n7C59ICDq2sxoftMnRR2gjHY' },
      name: '2H Cleaver / Whip',
      shortName: '2H Cleaver/Whip',
      role: 'Attack',
      tierLabel: 'High-Fat DPS + Disarm',
      tagline: 'Two-attacks-per-turn shredder wielding a Barbarian/Named 2H Cleaver with pocket Whip Disarm.',
      goldenRule: 'High-Fatigue shredder — pair 2H Cleaver with pocket Whip Disarm.',
      thresholdsText: '85+ MAtk, 25+ MDef, 115+ Fat (or Iron Lungs), 80+ HP.',
      statLeveling: {
        always: ['MAtk', 'MDef', 'Fatigue'],
        secondary: ['HP (80+)', 'Resolve (45+)'],
        avoid: ['Init', 'RAtk', 'RDef'],
        notes: 'Take MAtk and MDef every turn. Feed high 3rd rolls into Fatigue to sustain 4-AP double swings + Disarms, dipping into HP until ~80+.'
      },
      perks: [
        { level: 2, primary: 'Colossus', alternatives: [], note: 'Strong health base for aggressive mid-line DPS.' },
        { level: 3, primary: 'Recover', alternatives: [], note: 'Pairs directly with 4-AP attacks (swing + Recover on kill via Berserk!).' },
        { level: 4, primary: 'Quick Hands', alternatives: [], note: 'Free swap between 2H Cleaver and pocket Whip for Disarms.' },
        { level: 5, primary: 'Cleaver Mastery', alternatives: [], mandatory: true, note: 'Boosts Bleed, lowers 2H Cleaver AP/Fat, and enables reliable Disarms.' },
        { level: 6, primary: 'Gifted', alternatives: ['Pathfinder'], note: 'Gifted rounds out MAtk/MDef/Fat; Pathfinder if heavy terrain mobility is preferred.' },
        { level: 7, primary: 'Nimble', alternatives: ['Battle Forged'], note: 'Nimble for max Fatigue; Battle Forged only on ultra-high Fat/famed armor.' },
        { level: 8, primary: 'Berserk', alternatives: [], note: 'Huge synergy with 4-AP Cleaver swings (up to 3 attacks or Kill → Recover).' },
        { level: 9, primary: 'Killing Frenzy', alternatives: [], note: '+25% Decapitate damage executes Chosen & Orc Warriors cleanly.' },
        { level: 10, primary: 'Reach Advantage', alternatives: ['Underdog'], note: '2–3 hits/turn stacks +10–15 MDef automatically with Reach Advantage!' },
        { level: 11, primary: 'Executioner', alternatives: ['Steel Brow'], note: 'Executioner melts injured targets; Steel Brow if wearing BF armor.' }
      ],
      klevinduckTip: 'With Berserk + 4-AP Cleaver + Recover, you can execute a wounded enemy (4 AP), gain +4 AP from Berserk, and IMMEDIATELY hit Recover to end the turn with a fresh stamina bar.'
    },
    {
      id: 'fearsome_gunner',
      pack: 'meta',
      source: 'FeedingFriendly / CarveaHole / Sins',
      credit: { label: 'CarveaHole / FeedingFriendly', handle: '@CarveaHole', crestId: 'carveahole', platform: 'youtube', url: 'https://www.youtube.com/@CarveaHole' },
      name: 'Fearsome Gunner / Thrower',
      shortName: 'Fearsome Gunner',
      role: 'Attack',
      tierLabel: 'AoE Morale Breaker',
      tagline: 'Double-Handgonne artillery that blasts packed lines with Fearsome morale checks, then cleans up with Javelins.',
      goldenRule: 'Never take Underdog; double-Gunner + Fearsome breaks entire enemy lines.',
      thresholdsText: '85+ RAtk, 45–55+ Res, 100+ Fat, 70+ HP.',
      statLeveling: {
        always: ['RAtk'],
        secondary: ['Resolve (50+ for Fearsome)', 'Fatigue (100+)', 'HP (70+)'],
        avoid: ['MAtk', 'MDef', 'RDef'],
        notes: 'Max RAtk every level. Push Resolve to ~50+ to amplify Fearsome morale penalties on 4–6 targets per shot, while keeping Fatigue healthy for double-gun swaps.'
      },
      perks: [
        { level: 2, primary: 'Fast Adaptation', alternatives: ['Colossus'], note: 'Helps early-game throws/shots connect before RAtk hits 80+.' },
        { level: 3, primary: 'Quick Hands', alternatives: [], note: 'Swap between two loaded Handgonnes or a Handgonne + Heavy Javelins.' },
        { level: 4, primary: 'Bags & Belts', alternatives: [], note: 'Holds spare guns, Javelins, and nets with zero Fatigue penalty.' },
        { level: 5, primary: 'Crossbow & Firearms Mastery', alternatives: ['Crossbow Mastery', 'Firearms Mastery'], mandatory: true, note: 'Reload + shoot Handgonne in a single turn — mandatory engine.' },
        { level: 6, primary: 'Pathfinder', alternatives: [], note: 'Move to high ground / AoE cone angle and still fire.' },
        { level: 7, primary: 'Nimble', alternatives: [], note: 'Light backline armor protects Fatigue and stops snipes.' },
        { level: 8, primary: 'Fearsome', alternatives: [], mandatory: true, note: 'Every Handgonne pellet forces a heavy Resolve check across up to 6 tiles!' },
        { level: 9, primary: 'Throwing Mastery', alternatives: ['Duelist'], note: 'Quick Hands into Javelins after the opening double-gun volley.' },
        { level: 10, primary: 'Berserk', alternatives: [], note: 'Chains extra reloads or Javelin kills once enemy morale collapses.' },
        { level: 11, primary: 'Killing Frenzy', alternatives: ['Overwhelm'], note: 'Killing Frenzy for raw wipeout damage; Overwhelm to cripple Orc/Chosen lines.' }
      ],
      klevinduckTip: 'Pre-load TWO Handgonnes before combat: Round 1 step forward & fire Gun 1 → Quick Hands → swap to Gun 2, Wait/Reload next turn, and blast 5–6 enemies twice to trigger mass cascading morale routs.'
    },
    {
      id: 'fencer',
      pack: 'meta',
      source: 'FeedingFriendly / FilthyRobot / Sins',
      credit: { label: 'SomeWeirdSins / FeedingFriendly', handle: 'twitch.tv/someweirdsins', crestId: 'sins', platform: 'reddit', url: 'https://www.twitch.tv/someweirdsins' },
      name: 'Fencer (Specialist)',
      shortName: 'Fencer',
      role: 'Attack',
      tierLabel: 'Ultra-Init Lunge Assassin',
      tagline: 'Lightning-fast duelist whose Fencing Sword Lunge scales directly off Initiative to one-shot backliners.',
      goldenRule: 'Never take Underdog; max Initiative every turn for Lunge scaling.',
      thresholdsText: '165+ naked Init, 85+ MAtk, 20+ MDef, 105+ Fat, 70+ HP.',
      statLeveling: {
        always: ['Init', 'MAtk', 'MDef'],
        secondary: ['HP (70+)', 'Fatigue (105+)'],
        avoid: ['RAtk', 'RDef'],
        notes: 'Max Initiative on EVERY level up — Lunge damage scales directly with current Init (caps at 175 free post-gear!). Keep gear ultra-light (Hyena Pelt).'
      },
      perks: [
        { level: 2, primary: 'Colossus', alternatives: ['Nine Lives'], note: 'Survives stray arrows/counterattacks in paper-light armor.' },
        { level: 3, primary: 'Dodge', alternatives: [], note: 'Massive +24–26 MDef/RDef from 165+ Initiative.' },
        { level: 4, primary: 'Relentless', alternatives: [], note: 'Keeps Lunge damage & Dodge near peak throughout long fights.' },
        { level: 5, primary: 'Sword Mastery', alternatives: [], mandatory: true, note: 'Lowers Lunge Fatigue cost from 25 down to 19 — required to chain kills.' },
        { level: 6, primary: 'Recover', alternatives: [], note: 'Mandatory stamina reset after Lunge → Berserk → Lunge bursts.' },
        { level: 7, primary: 'Nimble', alternatives: [], note: 'Hyena Mantle light armor keeps Init sky-high and mitigates HP hits.' },
        { level: 8, primary: 'Duelist', alternatives: [], note: '+25% armor ignore makes Lunge delete necromancers, goblins & backliners.' },
        { level: 9, primary: 'Berserk', alternatives: [], note: 'Core kill-chain engine: Lunge-kill → Lunge-kill → reposition or Recover.' },
        { level: 10, primary: 'Killing Frenzy', alternatives: [], note: '+25% damage pushes Lunge into absurd one-shot territory.' },
        { level: 11, primary: 'Footwork', alternatives: ['Underdog'], note: 'Footwork escapes sticky engagements cleanly (skip Underdog unless flanking).' }
      ],
      klevinduckTip: 'Only build a Fencer on true Initiative freaks (typically Assassins or Oathtakers with 2–3★ Init). Below ~155 free Init, Qatal Dagger is strictly stronger and safer.'
    },

    // ==================== YOUTUBE PERSONALITIES & REDDIT COMMUNITY BUILDS (14–21) ====================
    {
      id: 'fast_nimbleforged',
      pack: 'meta',
      source: 'Klevinduck',
      credit: { label: 'Klevinduck', handle: 'Klevinduck', crestId: 'klevinduck', platform: 'youtube', url: 'https://www.youtube.com/watch?v=EdXxQgf2hCQ' },
      name: 'Fast Nimble-Forged Generalist',
      shortName: 'Fast NF Generalist',
      role: 'Attack',
      tierLabel: 'Tempo Double-Turn Meta',
      tagline: 'Klevinduck\'s signature Init-pumping hybrid combining Relentless + Overwhelm + Nimble + Battle Forged in famed medium armor.',
      goldenRule: 'Pump Initiative EVERY level; lock down champions via double-turns & Overwhelm.',
      thresholdsText: '75+ MAtk, 20+ MDef, 125+ Init (pumped every level), famed medium armor, works on 55–65 HP.',
      statLeveling: {
        always: ['Init', 'MAtk'],
        secondary: ['MDef (target 20+)', 'HP (55–65 sufficient in NF)'],
        avoid: ['Fatigue (keep gear light/famed)', 'RAtk', 'RDef'],
        notes: 'Take Initiative every single level to outspeed Chosen, Orcs, and Brigands. Pair light famed armor (around -22 to -30 total Fat) to double-dip Nimble AND Battle Forged mitigation.'
      },
      perks: [
        { level: 2, primary: 'Student', alternatives: ['Fast Adaptation'], note: 'Accelerates tempo into Relentless + Overwhelm + NF core.' },
        { level: 3, primary: 'Dodge', alternatives: [], note: 'Massive passive MDef/RDef fueled by pumping Initiative every level.' },
        { level: 4, primary: 'Relentless', alternatives: [], mandatory: true, note: 'Signature tempo engine: enables Wait → strike → act FIRST next turn double-turns.' },
        { level: 5, primary: 'Pathfinder', alternatives: ['Quick Hands'], note: 'Smooth positioning and AP/Fatigue economy across rough ground.' },
        { level: 6, primary: 'Overwhelm', alternatives: [], mandatory: true, note: 'Debuffs dangerous targets before they swing — huge team survival boost.' },
        { level: 7, primary: 'Nimble', alternatives: [], mandatory: true, note: 'First layer of dual armor mitigation in famed medium sets.' },
        { level: 8, primary: 'Battle Forged', alternatives: [], mandatory: true, note: 'Second mitigation layer — crushes armor penetration even with 55–65 HP.' },
        { level: 9, primary: 'Berserk', alternatives: ['Fearsome'], note: 'Turns double-turns into relentless kill chains.' },
        { level: 10, primary: 'Killing Frenzy', alternatives: ['Weapon Mastery'], note: '+25% damage snowballs once Overwhelm controls the contact tile.' },
        { level: 11, primary: 'Weapon Mastery', alternatives: ['Steel Brow', 'Gifted'], note: 'Pick your favorite famed weapon mastery last — or Steel Brow/Gifted to shore up stats.' }
      ],
      klevinduckTip: 'Klevinduck signature: Play like an MTG tempo deck! Even humble Peasant recruits become monsters when they act first, apply Overwhelm, and double-turn threats with famed Nimble-Forged gear.'
    },
    {
      id: 'dodgeforged_fatneut',
      pack: 'meta',
      source: 'Deducter / r/BattleBrothers',
      credit: { label: 'Deducter / r/BattleBrothers', handle: '@deducter', crestId: 'deducter', platform: 'youtube', url: 'https://www.youtube.com/@deducter' },
      name: 'Dodge-Forged Fat Neutral',
      shortName: 'Dodge-Forged FN',
      role: 'Defense',
      tierLabel: 'Expert Ironman Anchor',
      tagline: 'Classic Fatigue Neutral supercharged with Dodge on bros whose base Init exceeds Fatigue by 20+ for permanent free MDef.',
      goldenRule: 'Always take Underdog at Level 6; never level Init or Fatigue.',
      thresholdsText: '32+ MDef, 80+ MAtk, base Init ≥ base Fat + 20 (permanent +6 to +10 MDef floor!).',
      statLeveling: {
        always: ['MAtk', 'MDef'],
        secondary: ['HP (90–100+ w/ Colossus)', 'Resolve (50–60+)'],
        avoid: ['Fatigue', 'Init (rely on starting Init−Fat gap)', 'RAtk', 'RDef'],
        notes: 'Max MAtk and MDef every turn, putting 3rd rolls into HP and Resolve. Because a Fat Neutral sits exhausted at 15 free Fat, your effective Init floor equals max(0, baseInit - maxFat), giving PERMANENT Dodge MDef!'
      },
      perks: [
        { level: 2, primary: 'Colossus', alternatives: ['Nine Lives'], note: 'Builds the 95–105 HP cushion beneath 300/300 coats.' },
        { level: 3, primary: 'Dodge', alternatives: [], mandatory: true, note: 'Converts your permanent Init − Fat gap into +6 to +10+ FREE MDef all fight!' },
        { level: 4, primary: 'Pathfinder', alternatives: [], note: '1-tile move + 2H swing every turn on any terrain.' },
        { level: 5, primary: 'Gifted', alternatives: ['Quick Hands'], note: '+3 MAtk / +3 MDef / +4 HP or Res locks in Ironman reliability.' },
        { level: 6, primary: 'Underdog', alternatives: [], mandatory: true, note: 'Mandatory Defense anchor perk at Level 6.' },
        { level: 7, primary: 'Battle Forged', alternatives: [], note: '300/300 heavy armor keeps this anchor standing for 15+ turns.' },
        { level: 8, primary: 'Steel Brow', alternatives: [], note: 'Eliminates brutal headshot RNG in Ironman.' },
        { level: 9, primary: 'Fortified Mind', alternatives: [], note: 'Rock-solid Resolve on the hardest corner tiles.' },
        { level: 10, primary: 'Weapon Mastery', alternatives: [], mandatory: true, note: 'Lock in your best famed 2H Mace or 2H Axe.' },
        { level: 11, primary: 'Fearsome', alternatives: ['Quick Hands', 'Executioner'], note: 'Fearsome crushes morale every turn; Quick Hands adds 2-tile reach weapon flexibility.' }
      ],
      klevinduckTip: 'Check the math: if naked Init minus naked Fatigue is +25 (common on Assassins, Oathtakers, Ratcatchers, Nomads), Dodge gives a permanent ~+4 MDef even at ZERO stamina — and +7 to +10 MDef early in combat!'
    },
    {
      id: 'duelist_1h',
      pack: 'meta',
      source: 'FilthyRobot / FeedingFriendly / Sins',
      credit: { label: 'FilthyRobot / FeedingFriendly', handle: '@FilthyRobotChannel', crestId: 'filthyrobot', platform: 'youtube', url: 'https://www.youtube.com/@FilthyRobotChannel' },
      name: '1H Weapon Duelist',
      shortName: '1H Duelist',
      role: 'Attack',
      tierLabel: 'Armor-Piercing Closer',
      tagline: 'High-Fatigue single-target executioner wielding a famed 1H Mace, Cleaver, or Orc Axe with +25% armor ignore.',
      goldenRule: 'Needs huge Fatigue + MAtk to swing twice every turn and trigger Berserk chains.',
      thresholdsText: '88+ MAtk, 25+ MDef, 115+ Fat (or Iron Lungs), 80+ HP.',
      statLeveling: {
        always: ['MAtk', 'MDef', 'Fatigue'],
        secondary: ['HP (80+)', 'Resolve (45+)'],
        avoid: ['Init', 'RAtk', 'RDef'],
        notes: 'Take MAtk and MDef every turn. Feed strong 3rd rolls into Fatigue to sustain double swings + Berserk + Recover.'
      },
      perks: [
        { level: 2, primary: 'Colossus', alternatives: ['Nine Lives'], note: 'Essential health buffer for mid-line contact.' },
        { level: 3, primary: 'Gifted', alternatives: ['Pathfinder'], note: 'Refines elite offensive stats even further.' },
        { level: 4, primary: 'Recover', alternatives: [], note: 'Resets stamina cleanly after kill → Berserk → Recover.' },
        { level: 5, primary: 'Weapon Mastery', alternatives: ['Mace Mastery', 'Cleaver Mastery', 'Axe Mastery'], note: 'Match your best famed 1H weapon (Mace/Cleaver/Orc Axe).' },
        { level: 6, primary: 'Quick Hands', alternatives: ['Underdog'], note: 'Pocket net, whip, or secondary 1H weapon on demand.' },
        { level: 7, primary: 'Nimble', alternatives: ['Battle Forged'], note: 'Nimble for max Fatigue; Battle Forged only on Iron Lungs gods.' },
        { level: 8, primary: 'Duelist', alternatives: [], mandatory: true, note: 'Core spike: +25% armor penetration shreds Chosen and Warriors.' },
        { level: 9, primary: 'Berserk', alternatives: [], note: '4-AP attacks + Berserk = up to 3 lethal strikes in one turn.' },
        { level: 10, primary: 'Killing Frenzy', alternatives: [], note: '+25% raw damage deletes priority targets through heavy armor.' },
        { level: 11, primary: 'Fearsome', alternatives: ['Executioner', 'Brawny'], note: 'Fearsome chains morale checks on every double-tap; Brawny if BF.' }
      ],
      klevinduckTip: 'FilthyRobot classic math: a well-rolled famed 1H Mace or Orc Cleaver in a Duelist\'s hand out-DPSes standard 2-handers against high-armor targets and finishes wounded foes with zero wasted AP.'
    },
    {
      id: 'spearwall_flank',
      pack: 'meta',
      source: 'Slurgi / u/The_UV_Catastrophe (411⬆)',
      credit: { label: 'Slurgi & u/The_UV_Catastrophe', handle: '@theoriginalslurgi', crestId: 'slurgi', platform: 'youtube', url: 'https://www.reddit.com/r/BattleBrothers/comments/1qxbi2w/spears_are_still_an_stier_lategame_weapon/' },
      name: 'Late-Game Spearwaller',
      shortName: 'Spearwaller',
      role: 'Defense',
      tierLabel: 'Area Denial Specialist',
      tagline: 'Slurgi\'s 15-Origin Winstreak & r/BB favorite: high-MAtk flank controller who zones Chosen, Orcs, and Beasts out of the fight.',
      goldenRule: 'MAtk & Fatigue FIRST — hitting Spearwall IS your defense.',
      thresholdsText: '85+ MAtk, 115+ Fat, 20+ MDef, 80+ HP.',
      statLeveling: {
        always: ['MAtk', 'Fatigue'],
        secondary: ['MDef (20+)', 'HP (80+)', 'Resolve (45+)'],
        avoid: ['RAtk', 'RDef', 'Init'],
        notes: 'High MAtk keeps Spearwall firing repeatedly without breaking! Level Fatigue alongside MAtk so you can hold choke points turn after turn.'
      },
      perks: [
        { level: 2, primary: 'Colossus', alternatives: [], note: 'Protects against the occasional enemy who breaks through Spearwall.' },
        { level: 3, primary: 'Gifted', alternatives: [], note: '+3 MAtk / +4 Fat / +3 MDef is pure Spearwall gold.' },
        { level: 4, primary: 'Pathfinder', alternatives: [], note: 'Reach high ground and choke points early.' },
        { level: 5, primary: 'Spear Mastery', alternatives: [], mandatory: true, note: 'Core engine: Spearwall stays active on misses!' },
        { level: 6, primary: 'Footwork', alternatives: ['Underdog', 'Rotation'], note: 'Escape cleanly to reset Spearwall if an Orc Warrior closes in.' },
        { level: 7, primary: 'Nimble', alternatives: ['Battle Forged'], note: 'Nimble preserves the huge Fatigue pool Spearwall demands.' },
        { level: 8, primary: 'Recover', alternatives: [], note: 'Refuels stamina during prolonged Orc and Undead waves.' },
        { level: 9, primary: 'Fearsome', alternatives: ['Duelist'], note: 'Every Spearwall jab forces morale checks while stalling movement.' },
        { level: 10, primary: 'Berserk', alternatives: ['Indomitable'], note: 'Kill → re-establish Spearwall in the same turn!' },
        { level: 11, primary: 'Killing Frenzy', alternatives: ['Underdog', 'Fortified Mind'], note: 'Turns Fighting Spear thrusts into lethal finishing damage.' }
      ],
      klevinduckTip: 'Slurgi (15-Origin No-Death Winstreak): Don\'t measure a Spearwaller by raw damage charts. Forcing 4–6 enemies to detour for 2 full rounds while your company dismantles the center wins zero-loss Monolith runs.'
    },
    {
      id: 'control_bro',
      pack: 'reddit',
      source: 'u/Boboddy9000 · r/BattleBrothers (179⬆)',
      credit: { label: 'u/Boboddy9000 (179⬆)', handle: 'r/BattleBrothers', crestId: 'reddit_top', platform: 'reddit', url: 'https://www.reddit.com/r/BattleBrothers/comments/1rhs0a0/the_control_bro/' },
      name: 'The Control Bro',
      shortName: 'Control Bro',
      role: 'Defense',
      tierLabel: 'Swiss-Army CC Utility',
      tagline: 'Budget-friendly Reddit Guide (99.4% upvoted): fuses Stun, Spearwall, Nets, and Smoke Bombs into one tactical controller.',
      goldenRule: 'Maximize utility per tile — swap seamlessly between Mace Stuns, Spearwall, and Nets/Smoke.',
      thresholdsText: '78+ MAtk, 105+ Fat, 20+ MDef, 75+ HP — thrives on mid-tier backgrounds!',
      statLeveling: {
        always: ['MAtk', 'Fatigue'],
        secondary: ['MDef (20+)', 'HP (75+)', 'Resolve (45+)'],
        avoid: ['RAtk', 'RDef', 'Init'],
        notes: 'Doesn\'t need a pricey Hedge Knight! Hit 78+ MAtk for reliable stuns and Spearwall, pump Fatigue for utility spam, and patch HP/MDef.'
      },
      perks: [
        { level: 2, primary: 'Colossus', alternatives: ['Nine Lives'], note: 'Reliable durability for affordable mid-tier bros.' },
        { level: 3, primary: 'Pathfinder', alternatives: [], note: 'Get into Stun or Spearwall position without draining stamina.' },
        { level: 4, primary: 'Quick Hands', alternatives: [], mandatory: true, note: 'Free swap between Mace, Spear, Nets, and Smoke Bombs.' },
        { level: 5, primary: 'Bags & Belts', alternatives: [], mandatory: true, note: 'Carries backup Goblin Spear, Mace, Nets & Smoke with zero Fat drag.' },
        { level: 6, primary: 'Mace Mastery', alternatives: [], mandatory: true, note: '100% Stun proc on hit against Chosen, Necrosavants & Leaders.' },
        { level: 7, primary: 'Nimble', alternatives: ['Battle Forged'], note: 'Nimble keeps Fatigue huge (or Nimble-Forged with famed light armor).' },
        { level: 8, primary: 'Spear Mastery', alternatives: [], mandatory: true, note: 'Dual mastery: Spearwall holds flanks when stuns aren\'t the play.' },
        { level: 9, primary: 'Gifted', alternatives: ['Dodge', 'Shield Expert'], note: 'Rounds out MAtk/Fat/MDef cleanly.' },
        { level: 10, primary: 'Recover', alternatives: ['Resilient'], note: 'Resets stamina after heavy Stun + Spearwall + Bomb turns.' },
        { level: 11, primary: 'Resilient', alternatives: ['Fearsome', 'Underdog', 'Cleaver Mastery'], note: 'Shrugs off Charm, Bleed & Poison — or Cleaver Mastery for pocket Whip!' }
      ],
      klevinduckTip: 'r/BattleBrothers u/Boboddy9000: One Control Bro replaces two narrow utility specialists! Against Orc Warriors (stun-immune), throw a Smoke Bomb and reposition your Spearwall.'
    },
    {
      id: 'swordlance_reap',
      pack: 'reddit',
      source: 'u/HildebertTheCraven · r/BattleBrothers (159⬆)',
      credit: { label: 'u/HildebertTheCraven (159⬆)', handle: 'r/BattleBrothers', crestId: 'reddit_top', platform: 'reddit', url: 'https://www.reddit.com/r/BattleBrothers/comments/1cv6a04/how_hard_is_it_to_win_with_shield_bros/' },
      name: 'Fearsome Swordlance / Reap',
      shortName: 'Swordlance Reap',
      role: 'Attack',
      tierLabel: 'Backline AoE Morale Shredder',
      tagline: '2-tile reach artillery spamming 5-AP Reap sweeps to trigger 3–6 Fearsome morale checks every single turn.',
      goldenRule: 'Stay on the safe backline; skip Underdog and spam Reap + Fearsome.',
      thresholdsText: '82+ MAtk, 110+ Fat, 50+ Res, low MDef OK (backline reach).',
      statLeveling: {
        always: ['MAtk', 'Fatigue'],
        secondary: ['Resolve (50+ for Fearsome)', 'HP (65–75+)'],
        avoid: ['MDef (only high rolls)', 'RAtk', 'RDef'],
        notes: 'Perfect home for high-MAtk, high-Fat recruits with terrible MDef! Push Resolve to 50+ so every Reap sweep shatters enemy morale.'
      },
      perks: [
        { level: 2, primary: 'Colossus', alternatives: ['Fast Adaptation'], note: 'Stops stray arrows and flank leaps.' },
        { level: 3, primary: 'Pathfinder', alternatives: ['Gifted'], note: 'Move + Reap seamlessly with Polearm Mastery (5 AP).' },
        { level: 4, primary: 'Quick Hands', alternatives: [], note: 'Swap into a Billhook, Whip, or Smoke when facing heavy armor.' },
        { level: 5, primary: 'Polearm Mastery', alternatives: [], mandatory: true, note: 'Drops Reap to 5 AP — move 2 tiles AND swing, or double Reap w/ Berserk!' },
        { level: 6, primary: 'Fortified Mind', alternatives: ['Recover'], note: 'Amplifies Fearsome morale break penalty across 3 tiles.' },
        { level: 7, primary: 'Nimble', alternatives: [], note: 'Preserves massive Fatigue pool for nonstop Reap turns.' },
        { level: 8, primary: 'Fearsome', alternatives: [], mandatory: true, note: 'Core payoff: up to 3–6 morale checks per turn from safety!' },
        { level: 9, primary: 'Berserk', alternatives: [], note: 'Double Reap sweep on kill collapses entire enemy flanks.' },
        { level: 10, primary: 'Killing Frenzy', alternatives: [], note: '+25% AoE cleave damage shreds Noble lines, Brigands & Beasts.' },
        { level: 11, primary: 'Overwhelm', alternatives: ['Executioner', 'Footwork'], note: 'AoE Overwhelm cripples dangerous enemies across 3 tiles simultaneously.' }
      ],
      klevinduckTip: 'r/BattleBrothers favorite for brothers with great MAtk/Fat but zero MDef: pair a Swordlance Reap bro behind your Shield/Tank line to trigger mass cascading morale routs.'
    },
    {
      id: 'bf_gunner_axe',
      pack: 'reddit',
      source: 'u/GRAVEBEES · r/BattleBrothers',
      credit: { label: 'u/GRAVEBEES · r/BattleBrothers', handle: 'r/BattleBrothers', crestId: 'reddit_cult', platform: 'reddit', url: 'https://www.reddit.com/r/BattleBrothers/comments/pi1wwt/bf_gunner2h_axe_hybrid_is_the_best_build_you/' },
      name: 'BF Gunner / 2H Axe Hybrid',
      shortName: 'BF Gunner/Axe',
      role: 'Defense',
      tierLabel: 'Frontline Siege Artillery',
      tagline: 'Heavy Battle Forged mid-liner who marches uphill to blast Fearsome Handgonnes, then follows up with 2H Axe Split Man.',
      goldenRule: 'Stand inside the frontline! Fire Handgonne → Quick Hands → Split Man.',
      thresholdsText: '78+ MAtk, 75+ RAtk, 28+ MDef, 50+ Res, 105+ Fat.',
      statLeveling: {
        always: ['MAtk', 'RAtk'],
        secondary: ['MDef (28+)', 'Resolve (50+ for Fearsome)', 'Fatigue (105+)'],
        avoid: ['Init', 'RDef'],
        notes: 'Rare dual-stat veteran build: needs solid MAtk, RAtk, and frontline MDef. Heavy BF armor lets him ignore Goblin skirmishers and Orc shoves to fire ideal gun cones.'
      },
      perks: [
        { level: 2, primary: 'Colossus', alternatives: [], note: 'Frontline durability under heavy armor.' },
        { level: 3, primary: 'Gifted', alternatives: [], note: 'Crucial stat boost across MAtk, RAtk, and MDef.' },
        { level: 4, primary: 'Quick Hands', alternatives: [], mandatory: true, note: 'Instant swap between Handgonne and 2H Axe / Longaxe.' },
        { level: 5, primary: 'Crossbow & Firearms Mastery', alternatives: ['Crossbow Mastery', 'Firearms Mastery'], mandatory: true, note: 'Enables reload + blast inside melee pressure.' },
        { level: 6, primary: 'Underdog', alternatives: ['Bags & Belts'], note: 'Classic frontline anchor protection at Level 6.' },
        { level: 7, primary: 'Battle Forged', alternatives: [], mandatory: true, note: 'Lets your gunner march straight up Goblin hills unfazed.' },
        { level: 8, primary: 'Fearsome', alternatives: [], mandatory: true, note: 'Every Handgonne pellet and Split Man hit forces brutal Resolve checks!' },
        { level: 9, primary: 'Axe Mastery', alternatives: ['Brawny'], note: 'Drops 2H Axe/Longaxe Fat cost for smooth gun-to-axe turns.' },
        { level: 10, primary: 'Brawny', alternatives: ['Pathfinder'], note: 'Frees Fatigue in heavy BF coats.' },
        { level: 11, primary: 'Steel Brow', alternatives: ['Bags & Belts'], note: 'Headshot immunity in the thick of the frontline.' }
      ],
      klevinduckTip: 'u/GRAVEBEES: Solves the #1 weakness of backline gunners (bad angles & Orc shoves). Starting in the center frontline means enemies end Round 1 directly inside your cone!'
    },
    {
      id: 'nimble_brow',
      pack: 'reddit',
      source: 'u/Suitable-Bass-1279 · r/BattleBrothers (774⬆)',
      credit: { label: 'u/Suitable-Bass-1279 (774⬆)', handle: 'r/BattleBrothers', crestId: 'reddit_cult', platform: 'reddit', url: 'https://www.reddit.com/r/BattleBrothers/comments/1go3unr/nimblebrow/' },
      name: 'Nimble-Brow (No-Helm Sword)',
      shortName: 'Nimble-Brow',
      role: 'Attack',
      tierLabel: 'Cult Classic · 99.7% Upvoted',
      tagline: 'Fashion-over-armor off-tank & cleanup specialist: NO helmet, Steel Brow + Nimble, massive HP, and zero-fatigue Short Sword.',
      goldenRule: 'Skip the helm! Steel Brow + 90+ HP + Nimble shrugs off crits while keeping Fat endless.',
      thresholdsText: '72–85 MAtk (sword +10% hit compensates), 30+ MDef, 90+ HP, low Fatigue OK!',
      statLeveling: {
        always: ['MDef', 'HP (90–105+)'],
        secondary: ['MAtk (72–85 OK w/ sword)', 'Resolve (45+)'],
        avoid: ['Fatigue (no helm = never gasses out!)', 'RAtk', 'RDef'],
        notes: 'Perfect cult build for low-Fatigue, high-HP, high-MDef bros with mediocre MAtk! Running helmetless saves ~15–20 Fat for maximum Nimble reduction & endless swings.'
      },
      perks: [
        { level: 2, primary: 'Colossus', alternatives: [], mandatory: true, note: 'Mandatory HP pool to tank bare-headed hits cleanly.' },
        { level: 3, primary: 'Steel Brow', alternatives: [], mandatory: true, note: 'Signature combo: neutralizes headshot crit multiplier without wearing a helm!' },
        { level: 4, primary: 'Gifted', alternatives: ['Dodge'], note: '+3 MDef / +3 MAtk / +4 HP or Dodge for extra defense.' },
        { level: 5, primary: 'Sword Mastery', alternatives: [], mandatory: true, note: '+10% hit chance & dirt-cheap Fatigue — literally never tires out.' },
        { level: 6, primary: 'Anticipation', alternatives: ['Quick Hands', 'Underdog'], note: 'Shrugs off arrows & carries a pocket shield for emergency off-tanking.' },
        { level: 7, primary: 'Nimble', alternatives: [], mandatory: true, note: 'Peak 40% damage reduction paired with leather scale / famed noble mail.' },
        { level: 8, primary: 'Duelist', alternatives: [], note: 'Turns humble Noble/Short Sword into dangerous cleanup burst.' },
        { level: 9, primary: 'Resilient', alternatives: ['Relentless'], note: 'Hard-counters bleeds, poisons & charmed status.' },
        { level: 10, primary: 'Fearsome', alternatives: ['Berserk'], note: 'Two cheap swings/turn trigger constant morale checks.' },
        { level: 11, primary: 'Killing Frenzy', alternatives: ['Executioner', 'Underdog'], note: 'Pure cleanup-crew & backline-hunter aura!' }
      ],
      klevinduckTip: 'r/BattleBrothers Cult Legend (774⬆, 99.7% upvoted): "Fashion over armor, the Space Marine way." Amazing for stylish veterans with low Fatigue and high MDef.'
    }
  ];

  // 13 Grouped Build Modes / Personalities (Meta Compilations + YouTube Build Masters + Reddit Community)
  const MODES = [
    // --- Group 1: Meta Compilations ---
    {
      id: 'youtube_meta',
      group: 'meta',
      groupLabel: 'Meta Compilations',
      name: 'YouTube Meta (All Creators)',
      shortName: 'YouTube Meta',
      handle: '7 YouTube Masters',
      platform: 'meta',
      crestId: 'youtube_meta',
      accent: '#e04838',
      tagline: 'Curated best-of lineup combining every top Battle Brothers YouTube build master.',
      philosophy: 'Unites Daddy Dont Miss, Klevinduck, FeedingFriendly, CarveaHole, FilthyRobot, Deducter & Slurgi into one balanced 17-archetype meta.',
      links: [
        { label: 'Daddy Dont Miss', url: 'https://www.youtube.com/@DaddydontmissYT' },
        { label: 'FeedingFriendly', url: 'https://www.youtube.com/@feediefood' },
        { label: 'CarveaHole', url: 'https://www.youtube.com/@CarveaHole' }
      ],
      buildIds: [
        'fodder_tempo', 'hybrid_thrower', 'pure_thrower', 'relentless_2h',
        'qatal_dagger', 'pure_tank', 'shield_mace', 'fatigue_neutral',
        'bannerman', 'bf_berserker', 'cleaver_whip', 'fearsome_gunner',
        'fencer', 'fast_nimbleforged', 'dodgeforged_fatneut', 'duelist_1h',
        'spearwall_flank'
      ],
      bias: {}
    },
    {
      id: 'reddit_meta',
      group: 'meta',
      groupLabel: 'Meta Compilations',
      name: 'Reddit Meta (r/BattleBrothers)',
      shortName: 'Reddit Meta',
      handle: 'r/BattleBrothers',
      platform: 'reddit',
      crestId: 'reddit_meta',
      accent: '#ff5a26',
      tagline: 'Community-voted meta blending Fat Neutral / Thrower staples with top-upvoted Reddit tactics.',
      philosophy: 'Draws directly from high-upvoted r/BattleBrothers guides: Dodge-Forged FN, Control Bro, Late-Game Spearwall, and Swordlance Fearsome Reap.',
      links: [
        { label: 'r/BattleBrothers', url: 'https://www.reddit.com/r/BattleBrothers/' },
        { label: 'Strategy Index', url: 'https://www.reddit.com/r/BattleBrothers/comments/11zu4d6/summary_of_recommendations_play_strategies/' }
      ],
      buildIds: [
        'dodgeforged_fatneut', 'fatigue_neutral', 'pure_thrower', 'hybrid_thrower',
        'fearsome_gunner', 'qatal_dagger', 'pure_tank', 'bannerman',
        'cleaver_whip', 'spearwall_flank', 'control_bro', 'swordlance_reap',
        'fodder_tempo'
      ],
      bias: { dodgeforged_fatneut: 5, control_bro: 4, spearwall_flank: 4, swordlance_reap: 4 }
    },
    {
      id: 'all_builds',
      group: 'meta',
      groupLabel: 'Meta Compilations',
      name: 'All Builds Combined',
      shortName: 'All 21 Builds',
      handle: 'YouTube + Reddit',
      platform: 'meta',
      crestId: 'all_builds',
      accent: '#9d6ef5',
      tagline: 'Unlocks every single YouTube Master and r/BattleBrothers build archetype simultaneously.',
      philosophy: 'Complete encyclopedia of 21 builds — from strict DDM fundamentals to off-meta cult classics like Nimble-Brow.',
      links: [
        { label: 'r/BattleBrothers', url: 'https://www.reddit.com/r/BattleBrothers/' },
        { label: 'FeedingFriendly Sheet', url: 'https://docs.google.com/spreadsheets/d/11vT3h3BPWoSoEz_8k66n7C59ICDq2sxoftMnRR2gjHY' }
      ],
      buildIds: [
        'fodder_tempo', 'hybrid_thrower', 'pure_thrower', 'relentless_2h',
        'qatal_dagger', 'pure_tank', 'shield_mace', 'fatigue_neutral',
        'bannerman', 'bf_berserker', 'cleaver_whip', 'fearsome_gunner',
        'fencer', 'fast_nimbleforged', 'dodgeforged_fatneut', 'duelist_1h',
        'spearwall_flank', 'control_bro', 'swordlance_reap', 'bf_gunner_axe',
        'nimble_brow'
      ],
      bias: {}
    },

    // --- Group 2: YouTube Build Masters ---
    {
      id: 'ddm',
      group: 'youtube',
      groupLabel: 'YouTube Build Masters',
      name: 'Daddy Dont Miss',
      shortName: 'Daddy Dont Miss',
      handle: '@DaddydontmissYT',
      platform: 'youtube',
      crestId: 'ddm',
      accent: '#e09a3c',
      tagline: 'Strict 8-build Attack vs Defense framework — zero dilution, exact Golden Rules.',
      philosophy: 'Attack builds NEVER take Underdog and rarely level Fatigue; Defense builds ALWAYS take Underdog at Level 6. Exact Lvl 11 projections before Gifted.',
      links: [
        { label: 'YouTube', url: 'https://www.youtube.com/@DaddydontmissYT' }
      ],
      buildIds: [
        'fodder_tempo', 'hybrid_thrower', 'pure_thrower', 'relentless_2h',
        'qatal_dagger', 'pure_tank', 'shield_mace', 'fatigue_neutral'
      ],
      bias: {}
    },
    {
      id: 'klevinduck',
      group: 'youtube',
      groupLabel: 'YouTube Build Masters',
      name: 'Klevinduck',
      shortName: 'Klevinduck',
      handle: 'Klevinduck',
      platform: 'youtube',
      crestId: 'klevinduck',
      accent: '#2dd4bf',
      tagline: 'High-Initiative tempo, Overwhelm, double-turns & the Fast Nimble-Forged Generalist.',
      philosophy: 'Pump Initiative to act first, apply Overwhelm, and execute Wait → strike → act FIRST double-turns. Turns ordinary recruits into tempo carries.',
      links: [
        { label: 'Fast NF Guide', url: 'https://www.youtube.com/watch?v=EdXxQgf2hCQ' },
        { label: 'Reddit Discussion', url: 'https://www.reddit.com/r/BattleBrothers/comments/1q5gb2x/' }
      ],
      buildIds: [
        'fast_nimbleforged', 'relentless_2h', 'qatal_dagger', 'hybrid_thrower',
        'pure_thrower', 'fatigue_neutral', 'pure_tank', 'bannerman',
        'fodder_tempo'
      ],
      bias: { fast_nimbleforged: 8, relentless_2h: 5, qatal_dagger: 4 }
    },
    {
      id: 'feedingfriendly',
      group: 'youtube',
      groupLabel: 'YouTube Build Masters',
      name: 'FeedingFriendly',
      shortName: 'FeedingFriendly',
      handle: '@feediefood',
      platform: 'youtube',
      crestId: 'feedingfriendly',
      accent: '#34d399',
      tagline: 'Flesh & Faith endgame spreadsheet meta built for late-game camps & legendary clears.',
      philosophy: 'Optimizes peak action economy and late-game synergies: BF 2H Berserker, 2H Cleaver/Whip, Qatal/Mace duos, Fearsome Gunners & Fencers.',
      links: [
        { label: 'YouTube', url: 'https://www.youtube.com/@feediefood' },
        { label: 'Spreadsheet', url: 'https://docs.google.com/spreadsheets/d/11vT3h3BPWoSoEz_8k66n7C59ICDq2sxoftMnRR2gjHY' }
      ],
      buildIds: [
        'bf_berserker', 'cleaver_whip', 'fatigue_neutral', 'duelist_1h',
        'qatal_dagger', 'shield_mace', 'hybrid_thrower', 'pure_thrower',
        'fearsome_gunner', 'pure_tank', 'bannerman', 'fencer'
      ],
      bias: { cleaver_whip: 4, bf_berserker: 4, fearsome_gunner: 3 }
    },
    {
      id: 'carveahole',
      group: 'youtube',
      groupLabel: 'YouTube Build Masters',
      name: 'CarveaHole',
      shortName: 'CarveaHole',
      handle: '@CarveaHole',
      platform: 'youtube',
      crestId: 'carveahole',
      accent: '#60a5fa',
      tagline: 'Crisp tactical mechanics, positioning discipline, and high-efficiency perk value.',
      philosophy: 'Teaches the underlying "rules" of Battle Brothers: ruthless early tempo, strong Fearsome Gunners, Fatigue Neutrals & practical Whip Banners.',
      links: [
        { label: 'YouTube', url: 'https://www.youtube.com/@CarveaHole' }
      ],
      buildIds: [
        'fodder_tempo', 'fatigue_neutral', 'fearsome_gunner', 'hybrid_thrower',
        'qatal_dagger', 'shield_mace', 'pure_tank', 'bannerman',
        'cleaver_whip'
      ],
      bias: { fodder_tempo: 3, fearsome_gunner: 4, fatigue_neutral: 3 }
    },
    {
      id: 'filthyrobot',
      group: 'youtube',
      groupLabel: 'YouTube Build Masters',
      name: 'FilthyRobot',
      shortName: 'FilthyRobot',
      handle: '@FilthyRobotChannel',
      platform: 'youtube',
      crestId: 'filthyrobot',
      accent: '#94a3b8',
      tagline: 'Foundational probability & math-driven archetype lineup (BF Berserkers, Duelists & Mega Tanks).',
      philosophy: 'Pioneer of analytical BB perk evaluation — emphasizes clean stat thresholds, reliable 1H Duelists, BF 2H Berserkers, and dedicated Sergeants.',
      links: [
        { label: 'YouTube', url: 'https://www.youtube.com/@FilthyRobotChannel' }
      ],
      buildIds: [
        'bf_berserker', 'duelist_1h', 'pure_tank', 'hybrid_thrower',
        'pure_thrower', 'bannerman', 'relentless_2h', 'fodder_tempo'
      ],
      bias: { bf_berserker: 5, duelist_1h: 5, pure_tank: 3 }
    },
    {
      id: 'deducter',
      group: 'youtube',
      groupLabel: 'YouTube Build Masters',
      name: 'Deducter',
      shortName: 'Deducter',
      handle: '@deducter',
      platform: 'youtube',
      crestId: 'deducter',
      accent: '#cbd5e1',
      tagline: 'Hardcore Expert/Ironman efficiency — home of Dodge-Forged Fat Neutral mastery.',
      philosophy: 'Zero-waste survival math for maximum-difficulty campaigns: extracts free MDef from Dodge-Forged anchors, early tempo, and Fearsome mass routs.',
      links: [
        { label: 'YouTube', url: 'https://www.youtube.com/@deducter' }
      ],
      buildIds: [
        'dodgeforged_fatneut', 'fatigue_neutral', 'fodder_tempo', 'shield_mace',
        'hybrid_thrower', 'pure_thrower', 'fearsome_gunner', 'pure_tank',
        'bannerman', 'cleaver_whip'
      ],
      bias: { dodgeforged_fatneut: 7, fatigue_neutral: 4, fearsome_gunner: 3 }
    },
    {
      id: 'slurgi',
      group: 'youtube',
      groupLabel: 'YouTube Build Masters',
      name: 'Slurgi',
      shortName: 'Slurgi',
      handle: '@theoriginalslurgi',
      platform: 'youtube',
      crestId: 'slurgi',
      accent: '#f59e0b',
      tagline: 'All 15 Origins No-Death, No-Cheese Winstreak — champions late-game Spearwall control.',
      philosophy: 'Proves natural, repeatable Expert Ironman play wins without cheese: area denial with Spears, disciplined Shield Maces, and reliable Fat Neutrals.',
      links: [
        { label: 'YouTube', url: 'https://www.youtube.com/@theoriginalslurgi' },
        { label: '15-Origin Post (311⬆)', url: 'https://www.reddit.com/r/BattleBrothers/comments/1jtmzm5/' }
      ],
      buildIds: [
        'spearwall_flank', 'fodder_tempo', 'shield_mace', 'fatigue_neutral',
        'hybrid_thrower', 'pure_thrower', 'pure_tank', 'bannerman',
        'relentless_2h'
      ],
      bias: { spearwall_flank: 8, shield_mace: 4, fodder_tempo: 3 }
    },

    // --- Group 3: Reddit Community Modes ---
    {
      id: 'reddit_top',
      group: 'reddit',
      groupLabel: 'Reddit Community',
      name: 'r/BattleBrothers Top Builds',
      shortName: 'r/BB Top Builds',
      handle: 'Top Upvoted Guides',
      platform: 'reddit',
      crestId: 'reddit_top',
      accent: '#ff6b35',
      tagline: 'Highest-upvoted build guides directly from r/BattleBrothers (Control Bro, Spearwall, Swordlance).',
      philosophy: 'Celebrates creative, high-performing community guides validated by thousands of veterans on Expert campaigns.',
      links: [
        { label: 'Control Bro (179⬆)', url: 'https://www.reddit.com/r/BattleBrothers/comments/1rhs0a0/the_control_bro/' },
        { label: 'Spears S-Tier (411⬆)', url: 'https://www.reddit.com/r/BattleBrothers/comments/1qxbi2w/spears_are_still_an_stier_lategame_weapon/' },
        { label: 'Swordlance (159⬆)', url: 'https://www.reddit.com/r/BattleBrothers/comments/1cv6a04/how_hard_is_it_to_win_with_shield_bros/' }
      ],
      buildIds: [
        'dodgeforged_fatneut', 'control_bro', 'spearwall_flank', 'swordlance_reap',
        'bf_gunner_axe', 'pure_thrower', 'hybrid_thrower', 'pure_tank',
        'bannerman', 'fodder_tempo'
      ],
      bias: { control_bro: 6, spearwall_flank: 5, swordlance_reap: 5, dodgeforged_fatneut: 5 }
    },
    {
      id: 'sins',
      group: 'reddit',
      groupLabel: 'Reddit Community',
      name: 'SomeWeirdSins (Sins\' Sheet)',
      shortName: 'SomeWeirdSins',
      handle: 'u/WeWantEverything',
      platform: 'reddit',
      crestId: 'sins',
      accent: '#f43f5e',
      tagline: 'The legendary community-tested simulator spreadsheet — Hammers, Cleavers, Duelists & Speed builds.',
      philosophy: 'Science-tested across debug simulators & speedruns: pairs clean archetype thresholds with aggressive breakneck pace.',
      links: [
        { label: 'Twitch', url: 'https://www.twitch.tv/someweirdsins' },
        { label: 'Reddit Thread', url: 'https://www.reddit.com/r/BattleBrothers/comments/hlsl1u/sins_bb_guide_sheets/' },
        { label: 'Spreadsheet', url: 'https://docs.google.com/spreadsheets/d/1tjn1r5tq9tCEf_Ix18dryr8_1bVAmSGnx28NC-yM8IQ/edit' }
      ],
      buildIds: [
        'bf_berserker', 'cleaver_whip', 'duelist_1h', 'fatigue_neutral',
        'fencer', 'hybrid_thrower', 'pure_thrower', 'bannerman',
        'pure_tank', 'swordlance_reap'
      ],
      bias: { bf_berserker: 4, duelist_1h: 4, cleaver_whip: 4 }
    },
    {
      id: 'reddit_cult',
      group: 'reddit',
      groupLabel: 'Reddit Community',
      name: 'r/BattleBrothers Cult Classics',
      shortName: 'Cult Classics',
      handle: 'Fan-Favorite Off-Meta',
      platform: 'reddit',
      crestId: 'reddit_cult',
      accent: '#d946ef',
      tagline: 'Iconic flair & off-meta legends: Nimble-Brow (774⬆), Control Bro, BF Gunner/2H Axe & Fencer.',
      philosophy: 'Because winning with style matters: high-aura, creative builds loved by the r/BattleBrothers community.',
      links: [
        { label: 'Nimble-Brow (774⬆)', url: 'https://www.reddit.com/r/BattleBrothers/comments/1go3unr/nimblebrow/' },
        { label: 'BF Gunner/Axe', url: 'https://www.reddit.com/r/BattleBrothers/comments/pi1wwt/bf_gunner2h_axe_hybrid_is_the_best_build_you/' }
      ],
      buildIds: [
        'nimble_brow', 'control_bro', 'bf_gunner_axe', 'swordlance_reap',
        'spearwall_flank', 'fencer', 'fast_nimbleforged', 'qatal_dagger'
      ],
      bias: { nimble_brow: 7, control_bro: 5, bf_gunner_axe: 5, swordlance_reap: 4 }
    }
  ];

  const MODES_BY_ID = {};
  MODES.forEach((m) => {
    MODES_BY_ID[m.id] = m;
  });

  // Fix Shield Mace perk array to be strictly 10 distinct slots (Lvl 2 -> 11)
  // Note: Daddy Dont Miss lists 10 perks with Mace Mastery at lvl 5 and Underdog at lvl 6.
  const shieldMace = BUILDS.find((b) => b.id === 'shield_mace');
  if (shieldMace) {
    shieldMace.perks = [
      { level: 2, primary: 'Colossus', alternatives: ['Nine Lives'], note: 'Solid frontline durability.' },
      { level: 3, primary: 'Gifted', alternatives: [], note: 'High-impact boost to MAtk, MDef, and Fat/HP.' },
      { level: 4, primary: 'Shield Expert', alternatives: [], note: 'Compensates for mid-tier MDef so he can safely stand in the line.' },
      { level: 5, primary: 'Mace Mastery', alternatives: [], mandatory: true, note: 'Exact timing: Mace Mastery at Lvl 5 guarantees 100% Stun & lowers Fat cost.' },
      { level: 6, primary: 'Underdog', alternatives: [], mandatory: true, note: 'Golden Rule: ALWAYS take Underdog at Lvl 6 on Defense builds!' },
      { level: 7, primary: 'Nimble', alternatives: ['Battle Forged'], note: 'Nimble by default; Battle Forged ONLY if godlike Fat.' },
      { level: 8, primary: 'Fast Adaptation', alternatives: ['Recover'], note: 'Boosts Stun hit consistency vs tough enemies.' },
      { level: 9, primary: 'Recover', alternatives: ['Pathfinder'], note: 'Refuels Fatigue after back-to-back Stun turns.' },
      { level: 10, primary: 'Pathfinder', alternatives: ['Brawny'], note: 'Step and Stun without draining stamina on bad terrain.' },
      { level: 11, primary: 'Brawny', alternatives: ['Indomitable', 'Steel Brow'], note: 'Indomitable for emergency survival; Brawny if running heavier armor.' }
    ];
  }

  const BUILDS_BY_ID = {};
  BUILDS.forEach((b) => {
    BUILDS_BY_ID[b.id] = b;
  });

  // Canonical perk catalog for display/reference
  const PERK_CANONICAL = [
    'Fast Adaptation', 'Crippling Strikes', 'Colossus', 'Nine Lives', 'Bags & Belts',
    'Pathfinder', 'Adrenaline', 'Recover', 'Student', 'Executioner', 'Bullseye',
    'Dodge', 'Fortified Mind', 'Hold Out', 'Steel Brow', 'Quick Hands', 'Gifted',
    'Backstabber', 'Anticipation', 'Shield Expert', 'Brawny', 'Relentless', 'Rotation',
    'Rally the Troops', 'Taunt', 'Weapon Mastery', 'Mace Mastery', 'Axe Mastery',
    'Hammer Mastery', 'Sword Mastery', 'Cleaver Mastery', 'Flail Mastery',
    'Spear Mastery', 'Polearm Mastery', 'Dagger Mastery', 'Throwing Mastery',
    'Crossbow Mastery', 'Firearms Mastery', 'Crossbow & Firearms Mastery', 'Bow Mastery',
    'Reach Advantage', 'Overwhelm', 'Lone Wolf', 'Resilient',
    'Underdog', 'Footwork', 'Berserk', 'Head Hunter', 'Nimble', 'Battle Forged',
    'Fearsome', 'Duelist', 'Killing Frenzy', 'Indomitable'
  ];

  function normalizePerkName(name) {
    if (!name) return '';
    const cleaned = String(name).trim().toLowerCase().replace(/\s+/g, ' ');
    if (cleaned === 'bags and belts' || cleaned === 'bags & belts') return 'Bags & Belts';
    if (cleaned === 'battleforged' || cleaned === 'battle forged' || cleaned === 'bf') return 'Battle Forged';
    if (cleaned === 'shield mastery' || cleaned === 'shield expert') return 'Shield Expert';
    if (cleaned === 'ninelives' || cleaned === 'nine lives') return 'Nine Lives';
    if (cleaned === 'fast adaptation') return 'Fast Adaptation';
    if (cleaned === 'quick hands') return 'Quick Hands';
    if (cleaned === 'fortified mind') return 'Fortified Mind';
    if (cleaned === 'steel brow') return 'Steel Brow';
    if (cleaned === 'head hunter') return 'Head Hunter';
    if (cleaned === 'killing frenzy') return 'Killing Frenzy';
    if (cleaned === 'reach advantage') return 'Reach Advantage';
    if (cleaned === 'resilient') return 'Resilient';
    // Preserve exact weapon mastery names when already specific
    const match = PERK_CANONICAL.find((p) => p.toLowerCase() === cleaned);
    return match || String(name).trim();
  }

  function isWeaponMastery(perkName) {
    const n = normalizePerkName(perkName);
    return n === 'Weapon Mastery' || WEAPON_MASTERIES.includes(n);
  }

  function perksMatch(broPerk, slotPerk) {
    const a = normalizePerkName(broPerk);
    const b = normalizePerkName(slotPerk);
    if (!a || !b) return false;
    if (a.toLowerCase() === b.toLowerCase()) return true;
    // Generic "Weapon Mastery" slot matches any melee/weapon mastery
    if (b === 'Weapon Mastery' && WEAPON_MASTERIES.includes(a)) return true;
    // Combined Crossbow & Firearms Mastery matches either name
    if (
      b === 'Crossbow & Firearms Mastery' &&
      (a === 'Crossbow Mastery' || a === 'Firearms Mastery' || a === 'Crossbow/Firearms Mastery')
    ) return true;
    return false;
  }

  function lookupTrait(idOrName, rawNameFallback) {
    if (idOrName && TRAITS_BY_ID[idOrName]) return TRAITS_BY_ID[idOrName];
    const key = String(rawNameFallback || idOrName || '').trim().toLowerCase();
    if (TRAITS_BY_NAME[key]) return TRAITS_BY_NAME[key];
    return trait(
      idOrName || ('trait.unknown_' + key.replace(/[^a-z0-9]+/g, '_')),
      rawNameFallback || idOrName || 'Unknown Trait',
      'neutral',
      'Unrecognized icon',
      'No known flat stat modifier (verify in-game tooltip)',
      {},
      []
    );
  }

  window.BB_DATA = {
    TRAITS: TRAIT_LIST,
    TRAITS_BY_ID,
    TRAITS_BY_NAME,
    INJURIES,
    PERK_ALIASES,
    WEAPON_MASTERIES,
    BUILDS,
    BUILDS_BY_ID,
    MODES,
    MODES_BY_ID,
    PERK_CANONICAL,
    normalizePerkName,
    isWeaponMastery,
    perksMatch,
    lookupTrait,
    lookupInjury
  };
})();
