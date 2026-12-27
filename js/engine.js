/* Battle Brothers Bro Builder — Stat Projection & Recommendation Engine
 * Strictly implements Daddy Dont Miss's 4-part framework + Klevinduck tempo notes.
 */
(function () {
  'use strict';

  const STAT_KEYS = ['hp', 'fat', 'res', 'init', 'matk', 'ratk', 'mdef', 'rdef'];
  const STAT_LABELS = {
    hp: 'HP',
    fat: 'Fatigue',
    res: 'Resolve',
    init: 'Initiative',
    matk: 'MAtk',
    ratk: 'RAtk',
    mdef: 'MDef',
    rdef: 'RDef'
  };

  // Exact per-level average gains (over 10 levels = +20/+25/+30/+35 for MAtk/MDef, +30/+35/+40/+45 for RAtk)
  const GAIN_PER_LEVEL = {
    matk: [2.0, 2.5, 3.0, 3.5],
    mdef: [2.0, 2.5, 3.0, 3.5],
    rdef: [2.0, 2.5, 3.0, 3.5],
    ratk: [3.0, 3.5, 4.0, 4.5],
    hp:   [3.0, 3.5, 4.0, 4.5],
    fat:  [3.0, 3.5, 4.0, 4.5],
    res:  [3.0, 3.5, 4.0, 4.5],
    init: [4.0, 4.5, 5.0, 5.5]
  };

  const GIFTED_BONUS = {
    hp: 4, fat: 4, res: 4, init: 5, matk: 3, ratk: 4, mdef: 3, rdef: 3
  };

  function hasPerk(bro, target) {
    const data = window.BB_DATA;
    return (bro.perks || []).some((p) => data.perksMatch(p, target));
  }

  function hasTrait(bro, traitId) {
    return (bro.traits || []).some((t) => t.id === traitId);
  }

  function hasSpecial(bro, effectKey) {
    return (bro.traits || []).some((t) => (t.specialEffects || []).includes(effectKey));
  }

  function round1(n) {
    return Math.round(n * 10) / 10;
  }

  function fmt(n) {
    return Number.isInteger(n) ? String(n) : n.toFixed(1);
  }

  function projectStats(bro, options) {
    const waterSkinPreview = !!(options && options.waterSkinPreview);
    const remainingLevels = Math.max(0, 11 - (bro.level || 1));
    const hasGifted = hasPerk(bro, 'Gifted');
    const hasColossus = hasPerk(bro, 'Colossus');

    // Detect permanent vs temporary injuries
    const data = window.BB_DATA;
    const allInjuries = (bro.injuries || []).map((inj) =>
      inj && inj.mults ? inj : (data && data.lookupInjury ? data.lookupInjury(inj.id, inj.rawName || inj.name) : inj)
    );
    const permInjuries = allInjuries.filter((inj) => inj.permanent);
    const tempInjuries = allInjuries.filter((inj) => !inj.permanent);
    const activePermInjuries = waterSkinPreview ? [] : permInjuries;

    // Worst permanent injury severity for badge/banner styling
    const sevRank = { crippling: 4, severe: 3, mild: 2, beneficial: 1 };
    let worstInjurySeverity = null;
    permInjuries.forEach((inj) => {
      if (!worstInjurySeverity || (sevRank[inj.severity] || 0) > (sevRank[worstInjurySeverity] || 0)) {
        worstInjurySeverity = inj.severity || 'severe';
      }
    });

    // Sum flat trait modifiers
    const traitMods = { hp: 0, fat: 0, res: 0, init: 0, matk: 0, ratk: 0, mdef: 0, rdef: 0 };
    (bro.traits || []).forEach((t) => {
      STAT_KEYS.forEach((k) => {
        if (t.mods && t.mods[k]) traitMods[k] += t.mods[k];
      });
    });

    // Multiply permanent injury % modifiers (applied unless Water Skin preview is active)
    const injuryMult = { hp: 1, fat: 1, res: 1, init: 1, matk: 1, ratk: 1, mdef: 1, rdef: 1 };
    activePermInjuries.forEach((inj) => {
      if (!inj.mults) return;
      STAT_KEYS.forEach((k) => {
        if (inj.mults[k] != null) injuryMult[k] *= inj.mults[k];
      });
    });

    const stats = {};
    STAT_KEYS.forEach((k) => {
      const s = bro.stats[k] || { base: 0, curr: 0, stars: 0 };
      const rawEffective = s.base + traitMods[k];
      const mult = injuryMult[k];
      const effective = mult !== 1 ? round1(rawEffective * mult) : rawEffective;
      const gainPerLvl = GAIN_PER_LEVEL[k][Math.min(3, Math.max(0, s.stars))];
      const projectedGain = round1(gainPerLvl * remainingLevels);
      const rawProjected = round1(rawEffective + projectedGain);
      const projected = mult !== 1 ? round1(rawProjected * mult) : rawProjected;
      const withGifted = hasGifted ? projected : round1((rawProjected + GIFTED_BONUS[k]) * mult);
      const gearDelta = s.curr - rawEffective;

      stats[k] = {
        key: k,
        label: STAT_LABELS[k],
        base: s.base,
        curr: s.curr,
        stars: s.stars,
        traitMod: traitMods[k],
        rawEffective,
        effective,
        gearDelta,
        gainPerLvl,
        projectedGain,
        rawProjected,
        projected,         // Level 11 projection BEFORE Gifted, WITH active permanent injury %
        withGifted,
        injuryMult: mult,
        injuryPct: Math.round((mult - 1) * 100)
      };
    });

    // Special calculations
    const gearFatPenalty = Math.max(0, (bro.stats.fat ? bro.stats.fat.base : 0) - (bro.stats.fat ? bro.stats.fat.curr : 0));
    const hasStrong = hasSpecial(bro, 'ignore_10_init_penalty');
    const hasParanoid = hasSpecial(bro, 'kills_dodge_init');
    const hasHesitant = hasSpecial(bro, 'hesitant_last_r1');
    const hasTiny = hasSpecial(bro, 'tiny_tank_only');
    const hasHuge = hasSpecial(bro, 'huge_dmg');
    const hasIronLungs = hasSpecial(bro, 'iron_lungs');
    const hasAsthmatic = hasSpecial(bro, 'asthmatic');
    const hasDrunkard = hasTrait(bro, 'trait.drunkard');
    const hasBrute = hasTrait(bro, 'trait.brute');
    const hasQuick = hasTrait(bro, 'trait.quick');
    const hasImpatient = hasSpecial(bro, 'impatient_first_r1');
    const hasDetermined = hasSpecial(bro, 'starts_confident');

    // Light Nimble + Qatal gear penalty estimate (~15-18 Fat)
    const qatalGearPenalty = 16;
    const effectiveQatalPenalty = Math.max(0, qatalGearPenalty - (hasStrong ? 10 : 0));
    const estimatedFreeInitQatal = round1(stats.init.projected - effectiveQatalPenalty);

    // Nimble 2H gear penalty estimate (~16-20 Fat)
    const relGearPenalty = 16;
    const effectiveRelPenalty = Math.max(0, relGearPenalty - (hasStrong ? 10 : 0));
    const estimatedFreeInitRel = round1(stats.init.projected - effectiveRelPenalty);

    // Realistic HP projection with ~40% of remaining 3rd rolls (or ~100% if Colossus)
    const realisticSecondaryRolls = Math.max(0, remainingLevels);
    const estHpWith3Rolls = round1(stats.hp.effective + Math.min(3, realisticSecondaryRolls) * GAIN_PER_LEVEL.hp[stats.hp.stars]);
    const estHpWithColossus = Math.round(estHpWith3Rolls * 1.25);

    // Shield detection (equipped MDef significantly above raw trait-adjusted base)
    const equippedMDefBonus = stats.mdef.curr - stats.mdef.rawEffective;
    const likelyWearingShield = equippedMDefBonus >= 12;

    // Trait impact notes for Part 2
    const traitImpacts = [];
    (bro.traits || []).forEach((t) => {
      const modParts = [];
      STAT_KEYS.forEach((k) => {
        if (t.mods && t.mods[k]) {
          modParts.push((t.mods[k] > 0 ? '+' : '') + t.mods[k] + ' ' + STAT_LABELS[k]);
        }
      });
      let buildNote = '';
      if (t.id === 'trait.paranoid') buildNote = 'Kills Qatal Dagger & Dodge builds; massive buff for Fat Neutral & Pure Tank.';
      else if (t.id === 'trait.tiny') buildNote = 'Tank (or Pure Thrower) only — -15% Melee Dmg ruins melee DPS builds.';
      else if (t.id === 'trait.huge') buildNote = 'Huge DPS boost on Relentless 2H / Qatal; avoid Pure Tank.';
      else if (t.id === 'trait.hesitant') buildNote = 'Acts last Round 1 — severely hurts Qatal Dagger & Relentless 2H tempo.';
      else if (t.id === 'trait.strong') buildNote = 'Ignores first 10 gear Init penalty — makes Qatal 140+ free Init far easier!';
      else if (t.id === 'trait.iron_lungs') buildNote = '+5 Fat recovery/turn — godlike for Tanks, Shield Mace, and 2H Orc weapons.';
      else if (t.id === 'trait.asthmatic') buildNote = '-5 Fat recovery/turn — hurts Tanks & high-Fat builds heavily.';
      else if (t.id === 'trait.brute') buildNote = '-5 MAtk hurt melee accuracy, but +15% headshot dmg is great on flail/axe & harmless on Pure Thrower.';
      else if (t.id === 'trait.drunkard') buildNote = '+10% dmg & +5 Res, but -5 MAtk / -10 RAtk hurts Hybrid/Pure Thrower.';
      else if (t.id === 'trait.sure_footing') buildNote = 'Free +5 MDef — pushes borderline bros into Fat Neutral / Relentless 2H.';
      else if (t.id === 'trait.cocky') buildNote = '-5 MDef hurts Tanks & Fat Neutrals heavily.';
      else if (t.id === 'trait.quick') buildNote = '+10 Init helps Qatal Dagger hit 140+ free Init easily.';
      else if (t.id === 'trait.impatient') buildNote = 'Acts first Round 1 — awesome for Throwers & alpha-strike assassins.';
      else if (t.id === 'trait.determined') buildNote = 'Starts Confident (+10% MAtk/MDef/RAtk/Res) — huge early tempo.';
      else if (t.id === 'trait.bright') buildNote = '+10% XP — hits Level 11 faster.';
      else if (t.id === 'trait.dumb') buildNote = '-15% XP — slower leveling.';
      else if (t.id === 'trait.athletic') buildNote = '-2 Fat/tile moved — great on mobile Relentless 2H & Fat Neutral.';

      if (modParts.length > 0 || buildNote) {
        traitImpacts.push({
          trait: t,
          modText: modParts.join(', '),
          buildNote
        });
      }
    });

    return {
      remainingLevels,
      hasGifted,
      hasColossus,
      stats,
      gearFatPenalty,
      effectiveQatalPenalty,
      estimatedFreeInitQatal,
      estimatedFreeInitRel,
      estHpWith3Rolls,
      estHpWithColossus,
      permInjuries,
      tempInjuries,
      activePermInjuries,
      worstInjurySeverity,
      waterSkinPreview,
      equippedMDefBonus,
      likelyWearingShield,
      flags: {
        hasStrong, hasParanoid, hasHesitant, hasTiny, hasHuge,
        hasIronLungs, hasAsthmatic, hasDrunkard, hasBrute,
        hasQuick, hasImpatient, hasDetermined
      },
      traitImpacts
    };
  }

  function chk(label, status, detail) {
    return { label, status, detail }; // status: 'pass' | 'warn' | 'fail'
  }

  function computePotential(bro, proj) {
    const s = proj.stats;
    const f = proj.flags;

    const pMA = s.matk.projected;
    const pMD = s.mdef.projected;
    const pRA = s.ratk.projected;
    const pRes = s.res.projected;
    const baseHP = s.hp.effective;
    const baseFat = s.fat.effective;
    const baseRes = s.res.effective;
    const freeInit = proj.estimatedFreeInitQatal;

    const hasSureFooting = hasTrait(bro, 'trait.sure_footing');
    const hasDexterous = hasTrait(bro, 'trait.dexterous');
    const hasClumsy = hasTrait(bro, 'trait.clumsy');
    const hasTough = hasTrait(bro, 'trait.tough');
    const hasFragile = hasTrait(bro, 'trait.fragile');
    const hasBrave = hasTrait(bro, 'trait.brave');
    const hasFearless = hasTrait(bro, 'trait.fearless');
    const hasCraven = hasTrait(bro, 'trait.craven');
    const hasFainthearted = hasTrait(bro, 'trait.fainthearted');
    const hasDastard = hasTrait(bro, 'trait.dastard');
    const hasCocky = hasTrait(bro, 'trait.cocky');
    const hasAthletic = hasTrait(bro, 'trait.athletic');

    const activeInj = proj.activePermInjuries || [];
    const hasInjName = (nm) => activeInj.some((i) => i.name === nm);
    const hasBrokenElbow = hasInjName('Broken Elbow Joint');
    const hasBrokenKnee = hasInjName('Broken Knee');
    const hasCollapsedLung = hasInjName('Partly Collapsed Lung');
    const hasWeakHeart = hasInjName('Weakened Heart');
    const hasMaimedFoot = hasInjName('Maimed Foot');
    const hasTraumatized = hasInjName('Traumatized');
    const hasMissingEye = hasInjName('Missing Eye');
    const hasBrainDamage = hasInjName('Brain Damage');

    const clamp = (v) => Math.max(0, Math.min(105, Math.round(v)));

    // 1. Frontline Melee Ceiling (Relentless 2H / Fat Neutral / BF Berserker / Cleaver)
    let meleeScore = 0;
    meleeScore += Math.max(0, (pMA - 62) * 1.25);     // 80 -> 22.5, 87 -> 31, 92 -> 37.5, 96 -> 42.5
    meleeScore += Math.max(0, (pMD - 12) * 1.45);     // 24 -> 17.4, 30 -> 26, 35 -> 33.3, 40 -> 40.6
    if (baseHP >= 64) meleeScore += 7;
    else if (baseHP >= 58) meleeScore += 4;
    if (baseFat >= 115) meleeScore += 8;
    else if (baseFat >= 105) meleeScore += 5;
    if (f.hasIronLungs) meleeScore += 12;
    if (f.hasHuge) meleeScore += 6;
    if (f.hasStrong) meleeScore += 4;
    if (hasSureFooting) meleeScore += 3;
    if (hasDexterous) meleeScore += 3;
    if (hasTough) meleeScore += 3;
    if (f.hasDetermined) meleeScore += 5;
    if (hasAthletic) meleeScore += 3;
    if (f.hasTiny) meleeScore -= 25;
    if (f.hasAsthmatic) meleeScore -= 14;
    if (hasClumsy) meleeScore -= 5;
    if (hasFragile) meleeScore -= 5;
    if (hasCocky) meleeScore -= 4;

    // 2. Pure Tank Ceiling
    let tankScore = 0;
    tankScore += Math.max(0, (pMD - 15) * 2.15);      // 30 -> 32, 35 -> 43, 40 -> 53.7, 45 -> 64.5
    tankScore += Math.max(0, (baseFat - 90) * 0.65);  // 105 -> 9.8, 118 -> 18.2
    tankScore += Math.max(0, (baseRes - 32) * 0.65);  // 42 -> 6.5, 50 -> 11.7
    if (baseHP >= 62) tankScore += 6;
    if (f.hasTiny) tankScore += 14;
    if (f.hasParanoid) tankScore += 12;
    if (f.hasIronLungs) tankScore += 14;
    if (f.hasStrong) tankScore += 5;
    if (hasFearless) tankScore += 6;
    else if (hasBrave) tankScore += 3;
    if (f.hasAsthmatic) tankScore -= 18;
    if (f.hasHuge) tankScore -= 12;

    // 3. Ranged / Thrower / Gunner Ceiling
    let rangedScore = 0;
    rangedScore += Math.max(0, (pRA - 56) * 1.75);    // 75 -> 33, 83 -> 47, 90 -> 59.5, 96 -> 70
    if (pMA >= 76) rangedScore += 8;                  // Hybrid versatility bonus
    if (baseFat >= 106) rangedScore += 7;
    else if (baseFat >= 98) rangedScore += 4;
    if (baseRes >= 44) rangedScore += 4;              // Fearsome Gunner bonus
    if (f.hasIronLungs) rangedScore += 8;
    if (f.hasImpatient) rangedScore += 5;
    if (f.hasDrunkard) rangedScore -= 12;
    if (proj.permInjuries.some((i) => i.id === 'injury.missing_eye')) rangedScore -= 45;

    // 4. Initiative Assassin Ceiling (Qatal Dagger / Fencer)
    let initScore = 0;
    initScore += Math.max(0, (freeInit - 115) * 0.95); // 135 -> 19, 145 -> 28.5, 152 -> 35, 165 -> 47.5
    initScore += Math.max(0, (pMA - 64) * 1.15);       // 78 -> 16, 85 -> 24, 90 -> 30
    initScore += Math.max(0, (pMD - 12) * 0.95);       // 24 -> 11.4, 30 -> 17
    if (f.hasStrong) initScore += 6;
    if (f.hasQuick) initScore += 5;
    if (f.hasHuge) initScore += 7;
    if (f.hasImpatient) initScore += 5;
    if (f.hasParanoid) initScore -= 45;
    if (f.hasHesitant) initScore -= 40;
    if (f.hasTiny) initScore -= 22;

    // 5. Bannerman / Sergeant Ceiling
    let bannerScore = 0;
    bannerScore += Math.max(0, (pRes - 52) * 1.6);     // 70 -> 28.8, 80 -> 44.8, 90 -> 60.8
    if (baseFat >= 102) bannerScore += 9;
    else if (baseFat >= 95) bannerScore += 5;
    if (pMA >= 70) bannerScore += 6;
    if (hasFearless) bannerScore += 10;
    else if (hasBrave) bannerScore += 5;
    if (f.hasDetermined) bannerScore += 5;
    if (f.hasIronLungs) bannerScore += 8;
    if (hasCraven || hasDastard) bannerScore -= 25;
    if (hasFainthearted) bannerScore -= 12;

    if (hasMaimedFoot) { meleeScore -= 22; initScore -= 28; }
    if (hasCollapsedLung) { meleeScore -= 16; tankScore -= 20; }
    if (hasMissingEye) rangedScore = Math.min(rangedScore, 30);

    // Role-specific permanent injury caps (only active when not previewing Water Skin)
    if (hasBrokenElbow) {
      meleeScore = Math.min(meleeScore, 39);
      tankScore = Math.min(tankScore, 39);
      initScore = Math.min(initScore, 39);
      rangedScore = Math.min(rangedScore, 39);
    }
    if (hasBrokenKnee) {
      meleeScore = Math.min(meleeScore, 39);
      tankScore = Math.min(tankScore, 39);
      initScore = Math.min(initScore, 39);
    }
    if (hasCollapsedLung) {
      meleeScore = Math.min(meleeScore, 54);
      tankScore = Math.min(tankScore, 50);
    }
    if (hasWeakHeart) {
      meleeScore = Math.min(meleeScore, 52);
      tankScore = Math.min(tankScore, 50);
    }
    if (hasTraumatized) {
      meleeScore = Math.min(meleeScore, 52);
      tankScore = Math.min(tankScore, 50);
      bannerScore = Math.min(bannerScore, 52);
    }

    const tracks = [
      { key: 'Melee Frontline', score: meleeScore },
      { key: 'Tank', score: tankScore },
      { key: 'Ranged DPS', score: rangedScore },
      { key: 'Init Assassin', score: initScore },
      { key: 'Bannerman', score: bannerScore }
    ].sort((a, b) => b.score - a.score);

    const best = tracks[0];
    const finalScore = clamp(best.score);

    let tier = 'D';
    let rankValue = 1;
    let label = 'D-Tier · Fodder';
    let icon = '✕';
    let cssClass = 'tier-d';
    if (finalScore >= 85) {
      tier = 'S'; rankValue = 5; label = 'S-Tier · God Bro'; icon = '👑'; cssClass = 'tier-s';
    } else if (finalScore >= 68) {
      tier = 'A'; rankValue = 4; label = 'A-Tier · Keeper'; icon = '⭐'; cssClass = 'tier-a';
    } else if (finalScore >= 55) {
      tier = 'B'; rankValue = 3; label = 'B-Tier · Solid'; icon = '◆'; cssClass = 'tier-b';
    } else if (finalScore >= 42) {
      tier = 'C'; rankValue = 2; label = 'C-Tier · Tempo'; icon = '●'; cssClass = 'tier-c';
    }

    // Build crisp 1-line headline explaining WHY
    const highlights = [];
    if (best.key === 'Melee Frontline') highlights.push(`${fmt(pMA)} MAtk`, `${fmt(pMD)} MDef`);
    else if (best.key === 'Tank') highlights.push(`${fmt(pMD)} MDef`, `${baseFat} Fat`, `${baseRes} Res`);
    else if (best.key === 'Ranged DPS') {
      highlights.push(`${fmt(pRA)} RAtk`);
      if (pMA >= 76) highlights.push(`${fmt(pMA)} MAtk`);
      highlights.push(`${baseFat} Fat`);
    } else if (best.key === 'Init Assassin') {
      highlights.push(`${fmt(freeInit)} free Init`, `${fmt(pMA)} MAtk`, `${fmt(pMD)} MDef`);
    } else if (best.key === 'Bannerman') {
      highlights.push(`${fmt(pRes)} proj Res (${s.res.stars}★)`, `${baseFat} Fat`);
    }

    const eliteTraits = [];
    if (f.hasIronLungs) eliteTraits.push('Iron Lungs');
    if (f.hasHuge && best.key !== 'Tank') eliteTraits.push('Huge');
    if (f.hasTiny && best.key === 'Tank') eliteTraits.push('Tiny');
    if (f.hasParanoid && best.key === 'Tank') eliteTraits.push('Paranoid');
    if (hasSureFooting) eliteTraits.push('Sure Footing');
    if (f.hasStrong) eliteTraits.push('Strong');
    if (hasFearless) eliteTraits.push('Fearless');
    if (f.hasDetermined) eliteTraits.push('Determined');
    if (f.hasQuick && best.key === 'Init Assassin') eliteTraits.push('Quick');
    if (hasDexterous) eliteTraits.push('Dexterous');

    if (eliteTraits.length) highlights.push(eliteTraits.slice(0, 2).join(' + '));
    if (proj.waterSkinPreview && proj.permInjuries.length) {
      highlights.push(`🧪 Water Skin Preview (${proj.permInjuries.map((i) => i.name).join(', ')} cured)`);
    } else if (activeInj.length) {
      highlights.push(`Perm: ${activeInj.map((i) => i.name).join(', ')}`);
    }

    return {
      tier,
      rankValue,
      score: finalScore,
      label,
      icon,
      cssClass,
      bestTrack: best.key,
      headline: `${highlights.join(' · ')} (${best.key})`
    };
  }

  function scoreAllBuilds(bro, proj, options) {
    const respectPerks = !options || options.respectPerks !== false;
    const rawPack = (options && options.buildPack) || 'youtube_meta';
    const packId = rawPack === 'expanded' ? 'youtube_meta' : rawPack;
    const modesMap = (window.BB_DATA && window.BB_DATA.MODES_BY_ID) || {};
    const modeObj = modesMap[packId] || modesMap.youtube_meta || { buildIds: window.BB_DATA.BUILDS.map((b) => b.id), bias: {} };
    const allowedIds = new Set(modeObj.buildIds || []);
    const modeBias = modeObj.bias || {};
    const s = proj.stats;
    const f = proj.flags;

    const pMA = s.matk.projected;
    const pMD = s.mdef.projected;
    const pRA = s.ratk.projected;
    const pHP = s.hp.projected;
    const pFat = s.fat.projected;
    const pRes = s.res.projected;
    const pInit = s.init.projected;
    const baseHP = s.hp.effective;
    const baseFat = s.fat.effective;
    const baseRes = s.res.effective;
    const baseRA = s.ratk.effective;
    const baseInit = s.init.effective;

    const hasUnderdog = hasPerk(bro, 'Underdog');
    const hasShieldExp = hasPerk(bro, 'Shield Expert');
    const hasThrowing = hasPerk(bro, 'Throwing Mastery');
    const hasDagger = hasPerk(bro, 'Dagger Mastery');
    const hasMace = hasPerk(bro, 'Mace Mastery');
    const hasCleaver = hasPerk(bro, 'Cleaver Mastery');
    const hasSword = hasPerk(bro, 'Sword Mastery');
    const hasCrossbow = hasPerk(bro, 'Crossbow Mastery') || hasPerk(bro, 'Firearms Mastery');
    const hasSpear = hasPerk(bro, 'Spear Mastery');
    const hasPolearm = hasPerk(bro, 'Polearm Mastery');
    const hasAxe = hasPerk(bro, 'Axe Mastery');
    const hasRally = hasPerk(bro, 'Rally the Troops');
    const hasRecover = hasPerk(bro, 'Recover');
    const hasFearsome = hasPerk(bro, 'Fearsome');
    const hasDodge = hasPerk(bro, 'Dodge');
    const hasRelentless = hasPerk(bro, 'Relentless');
    const hasBF = hasPerk(bro, 'Battle Forged');
    const hasNimble = hasPerk(bro, 'Nimble');
    const hasQuickHands = hasPerk(bro, 'Quick Hands');
    const hasBags = hasPerk(bro, 'Bags & Belts');
    const hasFortMind = hasPerk(bro, 'Fortified Mind');
    const hasSteelBrow = hasPerk(bro, 'Steel Brow');
    const hasOverwhelm = hasPerk(bro, 'Overwhelm');
    const hasResilient = hasPerk(bro, 'Resilient');
    const hasDuelist = hasPerk(bro, 'Duelist');
    const hasAnticipation = hasPerk(bro, 'Anticipation');
    const hasFootwork = hasPerk(bro, 'Footwork');
    const hasStudent = hasPerk(bro, 'Student');
    const hasPathfinder = hasPerk(bro, 'Pathfinder');

    // Also include +3/+4/+5 Gifted bonus hint when Gifted not yet taken
    const gMA = proj.hasGifted ? 0 : 3;
    const gMD = proj.hasGifted ? 0 : 3;
    const gRA = proj.hasGifted ? 0 : 4;
    const effMA = pMA + gMA;
    const effMD = pMD + gMD;

    const activeInj = proj.activePermInjuries || [];
    const hasInjName = (nm) => activeInj.some((i) => i.name === nm);
    const hasBrokenElbow = hasInjName('Broken Elbow Joint');
    const hasBrokenKnee = hasInjName('Broken Knee');
    const hasCollapsedLung = hasInjName('Partly Collapsed Lung');
    const hasWeakHeart = hasInjName('Weakened Heart');
    const hasMaimedFoot = hasInjName('Maimed Foot');
    const hasTraumatized = hasInjName('Traumatized');
    const hasMissingEye = hasInjName('Missing Eye');
    const hasBrainDamage = hasInjName('Brain Damage');

    const hasPermDamagePenalty = hasInjName('Missing Finger') || hasMissingEye || hasBrokenElbow;
    const hasPermFatPenalty = hasCollapsedLung || hasInjName('Missing Nose');

    const results = [];

    function pushResult(buildId, score, checks, notes) {
      if (!allowedIds.has(buildId)) return;
      const build = window.BB_DATA.BUILDS_BY_ID[buildId];
      if (!build) return;
      let finalScore = score;
      const allNotes = notes.slice();

      // Subtle per-mode philosophy bias (Daddy Dont Miss mode has empty bias = 100% pure)
      if (modeBias[buildId]) {
        finalScore += modeBias[buildId];
      }

      // Active permanent injury build-compatibility adjustments (real % stats are already applied!)
      if (hasBrokenElbow) {
        if (buildId === 'fodder_tempo') {
          finalScore += 22;
          allNotes.push('Broken Elbow Joint (-20% MA/RA, -30% MD): best used as disposable Fodder/Reserve.');
        } else {
          finalScore -= 25;
          allNotes.push('CRIPPLING: Broken Elbow Joint (-20% MA/RA, -30% MD) ruins combat viability.');
        }
      }
      if (hasBrokenKnee && [
        'fatigue_neutral', 'bf_berserker', 'pure_tank', 'shield_mace', 'relentless_2h',
        'qatal_dagger', 'fencer', 'cleaver_whip', 'fast_nimbleforged', 'dodgeforged_fatneut',
        'duelist_1h', 'spearwall_flank', 'control_bro', 'bf_gunner_axe', 'nimble_brow'
      ].includes(buildId)) {
        finalScore -= 40;
        allNotes.push('CRIPPLING: Broken Knee (-40% MDef/RDef/Init) kills frontline & Dodge builds.');
      }
      if (hasCollapsedLung) {
        if (buildId === 'bf_berserker') { finalScore -= 55; allNotes.push('Partly Collapsed Lung (-40% Max Fat) breaks BF Berserker.'); }
        else if (buildId === 'fatigue_neutral' || buildId === 'dodgeforged_fatneut') { finalScore -= 50; allNotes.push('Partly Collapsed Lung (-40% Max Fat) breaks heavy armor & Fatigue Neutral loop.'); }
        else if (buildId === 'pure_tank') { finalScore -= 45; allNotes.push('Partly Collapsed Lung (-40% Max Fat) ruins Indomitable + Shieldwall tanking.'); }
        else if (buildId === 'cleaver_whip' || buildId === 'duelist_1h') { finalScore -= 45; allNotes.push('Partly Collapsed Lung (-40% Max Fat) kills high-Fatigue DPS chains.'); }
        else if (buildId === 'spearwall_flank' || buildId === 'bf_gunner_axe') { finalScore -= 40; allNotes.push('Partly Collapsed Lung (-40% Max Fat) breaks sustained stamina use.'); }
        else if (buildId === 'shield_mace' || buildId === 'control_bro' || buildId === 'swordlance_reap') { finalScore -= 35; allNotes.push('Partly Collapsed Lung (-40% Max Fat) ruins Stun/Reap stamina.'); }
        else if (buildId === 'relentless_2h' || buildId === 'fast_nimbleforged') { finalScore -= 18; allNotes.push('Partly Collapsed Lung (-40% Max Fat) limits armor & swing turns.'); }
        else if (buildId === 'fodder_tempo') { finalScore += 14; }
      }
      if (hasMaimedFoot && ['qatal_dagger', 'fencer', 'relentless_2h', 'cleaver_whip', 'fast_nimbleforged', 'duelist_1h', 'nimble_brow'].includes(buildId)) {
        finalScore -= 35;
        allNotes.push('Maimed Foot (+1 AP/tile moved, -20% Init) ruins mobile builds.');
      }
      if (hasWeakHeart && [
        'fatigue_neutral', 'dodgeforged_fatneut', 'bf_berserker', 'pure_tank', 'shield_mace',
        'relentless_2h', 'qatal_dagger', 'fencer', 'cleaver_whip', 'duelist_1h',
        'spearwall_flank', 'control_bro', 'bf_gunner_axe', 'nimble_brow'
      ].includes(buildId)) {
        finalScore -= 30;
        allNotes.push('Weakened Heart (-30% Max HP) makes frontline contact too dangerous.');
      }
      if (hasTraumatized) {
        if (buildId === 'bannerman') { finalScore -= 45; allNotes.push('Traumatized (-40% Res) kills Bannerman.'); }
        else if (buildId === 'pure_tank') { finalScore -= 35; allNotes.push('Traumatized (-40% Res) ruins Tank morale.'); }
        else if (['qatal_dagger', 'relentless_2h', 'fencer', 'fearsome_gunner', 'fast_nimbleforged', 'swordlance_reap', 'bf_gunner_axe'].includes(buildId)) {
          finalScore -= 30;
          allNotes.push('Traumatized (-40% Res, -30% Init) severely hurts Init & Fearsome.');
        }
      }
      if (hasMissingEye && ['pure_thrower', 'hybrid_thrower', 'fearsome_gunner', 'bf_gunner_axe'].includes(buildId)) {
        finalScore -= 60;
        allNotes.push('Missing Eye (-50% RAtk, -2 Vision) kills ranged builds.');
      }
      if (hasBrainDamage) {
        if (['pure_tank', 'bannerman', 'fatigue_neutral'].includes(buildId)) {
          finalScore += 12;
          allNotes.push('Brain Damage (+15% Res) is a net BUFF on this build!');
        } else if (['qatal_dagger', 'fencer', 'relentless_2h', 'fast_nimbleforged'].includes(buildId)) {
          finalScore -= 30;
          allNotes.push('Brain Damage (-25% Init) hurts Dodge/Init builds.');
        } else if (buildId === 'dodgeforged_fatneut') {
          finalScore -= 18;
          allNotes.push('Brain Damage (-25% Init) shrinks the Dodge-Forged Init−Fat gap.');
        }
      }

      if (respectPerks) {
        if (build.role === 'Attack' && hasUnderdog && buildId !== 'fast_nimbleforged' && buildId !== 'nimble_brow') {
          finalScore -= 45;
          allNotes.push('Already took Underdog (breaks Attack Golden Rule).');
        }
        if (build.role === 'Defense' && hasDodge && hasRelentless && buildId !== 'control_bro' && buildId !== 'dodgeforged_fatneut') {
          finalScore -= 30;
          allNotes.push('Already invested in Dodge + Relentless (Attack tempo perks).');
        }
        if (build.role === 'Defense' && hasThrowing) {
          finalScore -= 40;
          allNotes.push('Already took Throwing Mastery.');
        }
        if (build.role === 'Defense' && hasDagger) {
          finalScore -= 40;
          allNotes.push('Already took Dagger Mastery.');
        }
      }

      let fitTier = 'Poor Fit';
      if (finalScore >= 85) fitTier = 'Prime Fit';
      else if (finalScore >= 68) fitTier = 'Strong Fit';
      else if (finalScore >= 52) fitTier = 'Viable';
      else if (finalScore >= 36) fitTier = 'Stretch';

      results.push({
        build,
        score: Math.round(finalScore),
        fitTier,
        checks,
        notes: allNotes
      });
    }

    // 1. FATIGUE NEUTRAL (PREMIUM) — Defense
    {
      let sc = 10;
      const checks = [];
      const notes = [];

      if (pMD >= 35) { sc += 42; checks.push(chk('35+ MDef', 'pass', `Proj ${fmt(pMD)} (before Gifted)`)); }
      else if (effMD >= 35) { sc += 32; checks.push(chk('35+ MDef', 'warn', `Proj ${fmt(pMD)}, hits ${fmt(effMD)} w/ Gifted`)); }
      else if (pMD >= 30) { sc += 16; checks.push(chk('35+ MDef', 'warn', `Proj ${fmt(pMD)} (slightly short)`)); }
      else { sc -= 28; checks.push(chk('35+ MDef', 'fail', `Proj ${fmt(pMD)} — too low for anchor`)); }

      if (pMA >= 80) { sc += 30; checks.push(chk('75+ MAtk', 'pass', `Proj ${fmt(pMA)} (great)`)); }
      else if (pMA >= 75) { sc += 24; checks.push(chk('75+ MAtk', 'pass', `Proj ${fmt(pMA)}`)); }
      else if (effMA >= 75) { sc += 14; checks.push(chk('75+ MAtk', 'warn', `Proj ${fmt(pMA)}, hits ${fmt(effMA)} w/ Gifted`)); }
      else { sc -= 22; checks.push(chk('75+ MAtk', 'fail', `Proj ${fmt(pMA)} — misses too often`)); }

      if (baseHP >= 60 || s.hp.stars >= 1) { sc += 10; checks.push(chk('High HP', 'pass', `Eff HP ${baseHP} (${s.hp.stars}★)`)); }
      else if (baseHP >= 55) { sc += 5; checks.push(chk('High HP', 'warn', `Eff HP ${baseHP} — take Colossus`)); }
      else { sc -= 5; checks.push(chk('High HP', 'fail', `Eff HP ${baseHP} — fragile`)); }

      if (baseFat >= 95 || f.hasIronLungs) { sc += 8; checks.push(chk('15 Free Fat', 'pass', `Eff Fat ${baseFat}${f.hasIronLungs ? ' + Iron Lungs!' : ' (use Brawny if tight)'}`)); }
      else { sc -= 2; checks.push(chk('15 Free Fat', 'warn', `Eff Fat ${baseFat} — likely needs Brawny`)); }

      if (f.hasParanoid) { sc += 14; notes.push('Paranoid (+5 MDef) is HUGE on Fat Neutral since Init doesn\'t matter.'); }
      if (f.hasIronLungs) { sc += 12; notes.push('Iron Lungs (+5 Fat/turn) enables Orc 2H / AoE Fat Neutral!'); }
      if (f.hasStrong) sc += 5;
      if (hasTrait(bro, 'trait.sure_footing')) sc += 6;
      if (f.hasTiny) { sc -= 35; notes.push('Tiny (-15% Melee Dmg) ruins 2H damage — make him Pure Tank.'); }
      if (f.hasAsthmatic) { sc -= 20; notes.push('Asthmatic (-5 Fat recovery/turn) breaks Fatigue Neutral loop.'); }
      if (hasPermFatPenalty) { sc -= 30; notes.push('Collapsed Lung cripples heavy armor Fatigue.'); }
      if (respectPerks) {
        if (hasBF) { sc += 25; notes.push('Already Battle Forged.'); }
        if (hasNimble) { sc -= 30; notes.push('Already took Nimble.'); }
        if (hasShieldExp) { sc -= 22; notes.push('Already took Shield Expert (fits Shield Mace/Tank better).'); }
      }
      pushResult('fatigue_neutral', sc, checks, notes);
    }

    // 2. PURE TANK — Defense
    {
      let sc = 8;
      const checks = [];
      const notes = [];

      if (pMD >= 35) { sc += 40; checks.push(chk('35–40+ MDef', 'pass', `Proj ${fmt(pMD)}`)); }
      else if (effMD >= 35) { sc += 28; checks.push(chk('35–40+ MDef', 'warn', `Proj ${fmt(pMD)} (${fmt(effMD)} w/ Gifted)`)); }
      else if (pMD >= 29) { sc += 12; checks.push(chk('35–40+ MDef', 'warn', `Proj ${fmt(pMD)} — workable early tank`)); }
      else { sc -= 30; checks.push(chk('35–40+ MDef', 'fail', `Proj ${fmt(pMD)} — too low`)); }

      if (pMA < 70) { sc += 18; checks.push(chk('<70 MAtk', 'pass', `Proj ${fmt(pMA)} — ideal tank (never waste MAtk)`)); }
      else if (pMA < 76) { sc += 4; checks.push(chk('<70 MAtk', 'warn', `Proj ${fmt(pMA)} — borderline Shield Mace/DPS`)); }
      else { sc -= 22; checks.push(chk('<70 MAtk', 'fail', `Proj ${fmt(pMA)} — wasted offense on Pure Tank`)); }

      if (baseFat >= 105 || s.fat.stars >= 2) { sc += 18; checks.push(chk('High Fat', 'pass', `Eff Fat ${baseFat} (${s.fat.stars}★)`)); }
      else if (baseFat >= 96 || s.fat.stars >= 1) { sc += 9; checks.push(chk('High Fat', 'warn', `Eff Fat ${baseFat} — Nimble Tank preferred`)); }
      else { sc -= 10; checks.push(chk('High Fat', 'fail', `Eff Fat ${baseFat} — low stamina for Indom`)); }

      if (baseRes >= 42 || s.res.stars >= 2) { sc += 10; checks.push(chk('70–80+ Res', 'pass', `Eff Res ${baseRes} (${s.res.stars}★) w/ Fortified Mind`)); }
      else if (baseRes >= 35 || s.res.stars >= 1) { sc += 5; checks.push(chk('70–80+ Res', 'warn', `Eff Res ${baseRes} — pump Res`)); }
      else { sc -= 5; checks.push(chk('70–80+ Res', 'fail', `Eff Res ${baseRes} — shaky morale`)); }

      if (f.hasTiny) { sc += 26; notes.push('Tiny (+5 MDef/+5 RDef, -15% Melee Dmg) is S-tier on Pure Tank!'); }
      if (f.hasParanoid) { sc += 16; notes.push('Paranoid (+5 MDef/+5 RDef) is pure upside on a Tank.'); }
      if (f.hasIronLungs) { sc += 16; notes.push('Iron Lungs fuels relentless Indomitable + Shieldwall!'); }
      if (f.hasHuge) { sc -= 20; notes.push('Huge (-5 MDef, +10% dmg) is wasted on a Pure Tank.'); }
      if (f.hasAsthmatic) { sc -= 24; notes.push('Asthmatic ruins Indomitable Fatigue cycling.'); }
      if (hasPermFatPenalty) sc -= 25;
      if (respectPerks) {
        if (hasShieldExp && pMA < 73) { sc += 22; notes.push('Already took Shield Expert.'); }
        if (hasFortMind) sc += 8;
        if (hasUnderdog) sc += 10;
      }
      pushResult('pure_tank', sc, checks, notes);
    }

    // 3. SHIELD MACE — Defense
    {
      let sc = 12;
      const checks = [];
      const notes = [];

      if (pMD >= 28) { sc += 28; checks.push(chk('~25+ MDef', 'pass', `Proj ${fmt(pMD)}`)); }
      else if (pMD >= 24) { sc += 20; checks.push(chk('~25+ MDef', 'pass', `Proj ${fmt(pMD)} (good w/ Shield Expert)`)); }
      else if (effMD >= 24) { sc += 12; checks.push(chk('~25+ MDef', 'warn', `Proj ${fmt(pMD)} (${fmt(effMD)} w/ Gifted)`)); }
      else { sc -= 18; checks.push(chk('~25+ MDef', 'fail', `Proj ${fmt(pMD)} — too low`)); }

      if (pMA >= 74 && pMA <= 86) { sc += 24; checks.push(chk('Decent MAtk', 'pass', `Proj ${fmt(pMA)} — great Stun reliability`)); }
      else if (pMA >= 68) { sc += 16; checks.push(chk('Decent MAtk', 'warn', `Proj ${fmt(pMA)} — pair w/ Fast Adaptation`)); }
      else { sc -= 12; checks.push(chk('Decent MAtk', 'fail', `Proj ${fmt(pMA)} — too inaccurate to Stun`)); }

      if (baseFat >= 105 || s.fat.stars >= 2) { sc += 16; checks.push(chk('Good Fat', 'pass', `Eff Fat ${baseFat} (${s.fat.stars}★)`)); }
      else if (baseFat >= 96 || s.fat.stars >= 1) { sc += 8; checks.push(chk('Good Fat', 'warn', `Eff Fat ${baseFat} — Nimble Shield Mace`)); }
      else { sc -= 6; checks.push(chk('Good Fat', 'fail', `Eff Fat ${baseFat} — tight for Stun spam`)); }

      if (f.hasTiny) { sc -= 8; notes.push('Tiny hurts Mace damage, though Stuns still work.'); }
      if (f.hasIronLungs) { sc += 12; notes.push('Iron Lungs lets him Stun almost every turn.'); }
      if (f.hasStrong) sc += 6;
      if (f.hasParanoid) { sc += 8; notes.push('Paranoid helps front-line Shield Mace tankiness.'); }
      if (respectPerks) {
        if (hasShieldExp) { sc += 32; notes.push('Already took Shield Expert — locked into Shield role.'); }
        if (hasMace) { sc += 25; notes.push('Already took Mace Mastery.'); }
        if (hasUnderdog) sc += 10;
      }
      pushResult('shield_mace', sc, checks, notes);
    }

    // 4. QATAL DAGGER — Attack
    {
      let sc = 6;
      const checks = [];
      const notes = [];
      const freeInit = proj.estimatedFreeInitQatal;

      if (freeInit >= 140) { sc += 40; checks.push(chk('140+ free Init', 'pass', `Est. ${fmt(freeInit)} post-gear (${fmt(pInit)} naked${f.hasStrong ? ', Strong saves 10' : ''})`)); }
      else if (freeInit >= 132) { sc += 20; checks.push(chk('140+ free Init', 'warn', `Est. ${fmt(freeInit)} post-gear — slightly shy, needs hyena/light gear`)); }
      else { sc -= 30; checks.push(chk('140+ free Init', 'fail', `Est. ${fmt(freeInit)} post-gear — too slow for Qatal`)); }

      if (pMA >= 78) { sc += 28; checks.push(chk('75+ MAtk', 'pass', `Proj ${fmt(pMA)}`)); }
      else if (pMA >= 75) { sc += 22; checks.push(chk('75+ MAtk', 'pass', `Proj ${fmt(pMA)} (pair w/ Fast Adaptation if needed)`)); }
      else if (effMA >= 75) { sc += 10; checks.push(chk('75+ MAtk', 'warn', `Proj ${fmt(pMA)} (${fmt(effMA)} w/ Gifted)`)); }
      else { sc -= 22; checks.push(chk('75+ MAtk', 'fail', `Proj ${fmt(pMA)} — misses Deathblows`)); }

      if (pMD >= 22) { sc += 16; checks.push(chk('Decent MDef', 'pass', `Proj ${fmt(pMD)}`)); }
      else if (pMD >= 15) { sc += 10; checks.push(chk('Decent MDef', 'warn', `Proj ${fmt(pMD)} — relies heavily on Dodge`)); }
      else { sc -= 12; checks.push(chk('Decent MDef', 'fail', `Proj ${fmt(pMD)} — very squishy`)); }

      if (baseHP >= 56 || proj.hasColossus) { sc += 6; checks.push(chk('~70 HP', 'pass', `Eff HP ${baseHP} (hits ~70 w/ Colossus)`)); }
      else { sc -= 2; checks.push(chk('~70 HP', 'warn', `Eff HP ${baseHP} — needs HP rolls + Colossus`)); }

      if (f.hasParanoid) { sc -= 60; notes.push('DISQUALIFIER: Paranoid (-30 Init) kills Qatal Dagger.'); }
      if (f.hasHesitant) { sc -= 45; notes.push('DISQUALIFIER: Hesitant (acts last R1) breaks Qatal turn-order combo.'); }
      if (f.hasTiny) { sc -= 35; notes.push('Tiny (-15% Melee Dmg) ruins Qatal Deathblow burst.'); }
      if (f.hasStrong) { sc += 12; notes.push('Strong ignores first 10 gear Init penalty — huge Qatal trait!'); }
      if (f.hasQuick) { sc += 8; notes.push('Quick (+10 Init) eases the 140 free-Init target.'); }
      if (f.hasImpatient) { sc += 8; notes.push('Impatient guarantees early Round 1 burst.'); }
      if (f.hasHuge) { sc += 10; notes.push('Huge (+10% Melee Dmg) makes triple Deathblow devastating.'); }
      if (respectPerks) {
        if (hasDagger) { sc += 35; notes.push('Already took Dagger Mastery.'); }
        if (hasDodge && hasRelentless) { sc += 14; notes.push('Already has Dodge + Relentless core.'); }
        if (hasBF) sc -= 40;
      }
      pushResult('qatal_dagger', sc, checks, notes);
    }

    // 5. RELENTLESS 2H — Attack
    {
      let sc = 10;
      const checks = [];
      const notes = [];

      if (pMA >= 85) { sc += 34; checks.push(chk('85+ MAtk', 'pass', `Proj ${fmt(pMA)}`)); }
      else if (effMA >= 85) { sc += 25; checks.push(chk('85+ MAtk', 'pass', `Proj ${fmt(pMA)} (${fmt(effMA)} w/ Gifted)`)); }
      else if (pMA >= 79) { sc += 15; checks.push(chk('85+ MAtk', 'warn', `Proj ${fmt(pMA)} — workable tempo 2H`)); }
      else { sc -= 22; checks.push(chk('85+ MAtk', 'fail', `Proj ${fmt(pMA)} — low for 2H DPS`)); }

      if (pMD >= 22) { sc += 22; checks.push(chk('15+ MDef', 'pass', `Proj ${fmt(pMD)} (plus Dodge!)`)); }
      else if (pMD >= 15) { sc += 15; checks.push(chk('15+ MDef', 'pass', `Proj ${fmt(pMD)} (relies on Dodge)`)); }
      else { sc -= 18; checks.push(chk('15+ MDef', 'fail', `Proj ${fmt(pMD)} — too risky on frontline`)); }

      if (pInit >= 130) { sc += 22; checks.push(chk('120–130+ Init', 'pass', `Proj ${fmt(pInit)} naked (~${fmt(proj.estimatedFreeInitRel)} post-gear)`)); }
      else if (pInit >= 120) { sc += 16; checks.push(chk('120–130+ Init', 'pass', `Proj ${fmt(pInit)} naked`)); }
      else if (baseInit >= 103 && s.init.stars >= 1) { sc += 8; checks.push(chk('120–130+ Init', 'warn', `Proj ${fmt(pInit)} — invest Init`)); }
      else { sc -= 18; checks.push(chk('120–130+ Init', 'fail', `Proj ${fmt(pInit)} — weak Dodge/Relentless value`)); }

      if (baseHP >= 60 || s.hp.stars >= 1) { sc += 8; checks.push(chk('~75 HP', 'pass', `Eff HP ${baseHP} (hits 75+ w/ Colossus)`)); }
      else { sc -= 2; checks.push(chk('~75 HP', 'warn', `Eff HP ${baseHP} — take Colossus + spare HP rolls`)); }

      if (f.hasParanoid) { sc -= 55; notes.push('DISQUALIFIER: Paranoid (-30 Init) kills Dodge/Relentless 2H.'); }
      if (f.hasHesitant) { sc -= 40; notes.push('DISQUALIFIER: Hesitant breaks Relentless double-turn tempo.'); }
      if (f.hasTiny) { sc -= 35; notes.push('Tiny (-15% Melee Dmg) ruins 2H carry potential.'); }
      if (f.hasHuge) { sc += 12; notes.push('Huge (+10% Melee Dmg) is lethal on a 2H Nimble carry.'); }
      if (f.hasStrong) sc += 6;
      if (f.hasQuick) sc += 5;
      if (hasTrait(bro, 'trait.athletic')) sc += 5;
      if (f.hasDetermined) sc += 6;
      if (respectPerks) {
        if (hasDodge && hasRelentless) { sc += 22; notes.push('Already has Dodge + Relentless core!'); }
        if (hasBF) sc -= 35;
      }
      // Subtle tie-break preference so true 140+ Qatal monsters favor Qatal when MAtk is 75-83
      if (proj.estimatedFreeInitQatal >= 148 && pMA < 84) sc -= 6;
      pushResult('relentless_2h', sc, checks, notes);
    }

    // 6. HYBRID THROWER — Attack
    {
      let sc = 6;
      const checks = [];
      const notes = [];

      if (pRA >= 78) { sc += 32; checks.push(chk('70+ RAtk', 'pass', `Proj ${fmt(pRA)}`)); }
      else if (pRA >= 70) { sc += 25; checks.push(chk('70+ RAtk', 'pass', `Proj ${fmt(pRA)}`)); }
      else if (pRA + gRA >= 70) { sc += 12; checks.push(chk('70+ RAtk', 'warn', `Proj ${fmt(pRA)} (${fmt(pRA + gRA)} w/ Gifted)`)); }
      else { sc -= 28; checks.push(chk('70+ RAtk', 'fail', `Proj ${fmt(pRA)} — too low to throw reliably`)); }

      if (pMA >= 76) { sc += 26; checks.push(chk('70+ MAtk', 'pass', `Proj ${fmt(pMA)}`)); }
      else if (pMA >= 70) { sc += 18; checks.push(chk('70+ MAtk', 'pass', `Proj ${fmt(pMA)}`)); }
      else { sc -= 24; checks.push(chk('70+ MAtk', 'fail', `Proj ${fmt(pMA)} — stick to Pure Thrower`)); }

      if (pMD >= 20) { sc += 14; checks.push(chk('20+ MDef', 'pass', `Proj ${fmt(pMD)}`)); }
      else if (pMD >= 15) { sc += 6; checks.push(chk('20+ MDef', 'warn', `Proj ${fmt(pMD)} — keep protected`)); }
      else { sc -= 10; checks.push(chk('20+ MDef', 'fail', `Proj ${fmt(pMD)} — melee contact dangerous`)); }

      if (baseFat >= 100 || s.fat.stars >= 1) { sc += 12; checks.push(chk('Good Fat', 'pass', `Eff Fat ${baseFat} (${s.fat.stars}★)`)); }
      else { sc -= 4; checks.push(chk('Good Fat', 'warn', `Eff Fat ${baseFat} — skip Berserk if tight`)); }

      if (f.hasDrunkard) { sc -= 22; notes.push('Drunkard (-10 RAtk, -5 MAtk) severely taxes dual-stat Hybrid.'); }
      if (f.hasTiny) { sc -= 12; notes.push('Tiny hurts backup melee damage — prefer Pure Thrower.'); }
      if (hasPermDamagePenalty) sc -= 15;
      if (respectPerks) {
        if (hasThrowing && pMA >= 74) { sc += 26; notes.push('Already took Throwing Mastery + strong MAtk.'); }
        if (hasQuickHands) sc += 12;
        if (hasBags) sc += 12;
        if (hasBF) sc -= 30;
      }
      pushResult('hybrid_thrower', sc, checks, notes);
    }

    // 7. PURE THROWER — Attack
    {
      let sc = 6;
      const checks = [];
      const notes = [];

      if (pRA >= 82) { sc += 44; checks.push(chk('42+ base RAtk / stars', 'pass', `Eff RAtk ${baseRA} (${s.ratk.stars}★) → Proj ${fmt(pRA)}`)); }
      else if (pRA >= 74) { sc += 32; checks.push(chk('42+ base RAtk / stars', 'pass', `Eff RAtk ${baseRA} (${s.ratk.stars}★) → Proj ${fmt(pRA)}`)); }
      else if (baseRA >= 42 || s.ratk.stars >= 2) { sc += 16; checks.push(chk('42+ base RAtk / stars', 'warn', `Eff RAtk ${baseRA} (${s.ratk.stars}★) → Proj ${fmt(pRA)} (needs FA)`)); }
      else { sc -= 32; checks.push(chk('42+ base RAtk / stars', 'fail', `Eff RAtk ${baseRA} (${s.ratk.stars}★) → Proj ${fmt(pRA)}`)); }

      if (pMA < 75) { sc += 18; checks.push(chk('Low MAtk', 'pass', `Proj ${fmt(pMA)} — ideal Pure Thrower (no wasted MAtk)`)); }
      else { sc += 2; checks.push(chk('Low MAtk', 'warn', `Proj ${fmt(pMA)} — consider Hybrid Thrower too`)); }

      if (baseFat >= 100 || s.fat.stars >= 1) { sc += 10; checks.push(chk('Fat for throws', 'pass', `Eff Fat ${baseFat} (${s.fat.stars}★)`)); }
      else { sc += 2; checks.push(chk('Fat for throws', 'warn', `Eff Fat ${baseFat} — take Fearsome/Executioner over Berserk`)); }

      if (f.hasDrunkard) { sc -= 26; notes.push('Drunkard (-10 RAtk) hits ranged accuracy hard.'); }
      if (f.hasBrute) { sc += 6; notes.push('Brute\'s -5 MAtk doesn\'t hurt Pure Thrower at all!'); }
      if (f.hasTiny) { sc += 6; notes.push('Tiny\'s -15% Melee Dmg does NOT penalize Throwing Weapons!'); }
      if (f.hasImpatient) { sc += 8; notes.push('Impatient lets you alpha-strike priority targets Round 1.'); }
      if (hasTrait(bro, 'trait.short_sighted')) { notes.push('Short Sighted (-1 Vision) rarely hurts 2-tile Javelin range.'); }
      if (hasMissingEye) {
        sc -= 40;
        notes.push('Missing Eye (-50% RAtk) cripples ranged builds.');
      }
      if (respectPerks) {
        if (hasThrowing) { sc += 38; notes.push('Already took Throwing Mastery!'); }
        if (hasQuickHands) sc += 10;
        if (hasBags) sc += 10;
        if (hasBF) sc -= 30;
      }
      pushResult('pure_thrower', sc, checks, notes);
    }

    // 8. FODDER / TEMPO — Attack (Reliable fallback for mediocre / injured bros)
    {
      // Base sits comfortably at ~54 so mediocre bros land here cleanly,
      // while genuine premium specialists (68–100+) comfortably beat it.
      let sc = 54;
      const checks = [];
      const notes = [];

      if (pMD < 24) { sc += 8; checks.push(chk('Low MDef', 'pass', `Proj ${fmt(pMD)} — not worth premium armor`)); }
      else { sc -= 8; checks.push(chk('Low MDef', 'warn', `Proj ${fmt(pMD)} — may deserve a higher-tier build`)); }

      if (pMA < 78) { sc += 8; checks.push(chk('Mediocre MAtk', 'pass', `Proj ${fmt(pMA)} — ideal Fast Adaptation tempo`)); }
      else if (pMA >= 84) { sc -= 6; checks.push(chk('Mediocre MAtk', 'warn', `Proj ${fmt(pMA)} — strong enough for 2H carry`)); }
      else { sc += 2; checks.push(chk('Mediocre MAtk', 'pass', `Proj ${fmt(pMA)}`)); }

      if (baseHP >= 55) { sc += 2; checks.push(chk('80+ HP target', 'pass', `Eff HP ${baseHP} (patch to 80+)`)); }
      else { checks.push(chk('80+ HP target', 'warn', `Eff HP ${baseHP} — take Nine Lives + Colossus/HP`)); }

      if (baseRes >= 35) { checks.push(chk('40+ Res target', 'pass', `Eff Res ${baseRes}`)); }
      else { checks.push(chk('40+ Res target', 'warn', `Eff Res ${baseRes} — patch Res to 40+`)); }

      if (proj.activePermInjuries.length > 0) {
        sc += 18;
        notes.push('Has permanent injury — strong candidate for disposable Fodder / Tempo role.');
      }
      if (f.hasHesitant) { sc += 4; notes.push('Still functional on tempo line (skip Relentless if desired).'); }
      if (respectPerks) {
        if (hasPerk(bro, 'Fast Adaptation')) sc += 8;
        if (hasPerk(bro, 'Nine Lives') && pMD < 25) sc += 4;
        if (hasBF) sc -= 30;
        if (hasShieldExp) sc -= 12;
        if (hasThrowing) sc -= 35;
        if (hasDagger) sc -= 28;
      }
      pushResult('fodder_tempo', sc, checks, notes);
    }

    // ==================== EXPANDED YOUTUBE & REDDIT ARCHETYPES (9–21) ====================
    {
      // 9. BANNERMAN / SERGEANT — Defense / Support
      {
        let sc = 4;
        const checks = [];
        const notes = [];

        if (baseRes >= 46 && s.res.stars >= 2) { sc += 48; checks.push(chk('45+ Res w/ stars', 'pass', `Eff Res ${baseRes} (${s.res.stars}★) → Proj ${fmt(pRes)} base!`)); }
        else if (pRes >= 76) { sc += 42; checks.push(chk('72–85+ proj Res', 'pass', `Proj ${fmt(pRes)} (${s.res.stars}★)`)); }
        else if (baseRes >= 44 && s.res.stars >= 1) { sc += 26; checks.push(chk('45+ Res w/ stars', 'warn', `Eff Res ${baseRes} (${s.res.stars}★) → Proj ${fmt(pRes)}`)); }
        else { sc -= 32; checks.push(chk('45+ Res w/ stars', 'fail', `Eff Res ${baseRes} (${s.res.stars}★) → Proj ${fmt(pRes)} too low for Banner`)); }

        if (baseFat >= 102 || s.fat.stars >= 1) { sc += 16; checks.push(chk('100+ Fat', 'pass', `Eff Fat ${baseFat} (${s.fat.stars}★)`)); }
        else if (baseFat >= 95) { sc += 8; checks.push(chk('100+ Fat', 'warn', `Eff Fat ${baseFat} — patch Fat for Rally`)); }
        else { sc -= 8; checks.push(chk('100+ Fat', 'fail', `Eff Fat ${baseFat} — gases out rallying`)); }

        if (pMA >= 70) { sc += 10; checks.push(chk('70+ MAtk (Whip)', 'pass', `Proj ${fmt(pMA)} — great Whip Disarm backup`)); }
        else { checks.push(chk('70+ MAtk (Whip)', 'warn', `Proj ${fmt(pMA)} — pure Banner/Rally focus`)); }

        // Don't waste an S-tier ranged god or frontline star as Bannerman unless stars say so
        if (pMA >= 86 && pMD >= 32) { sc -= 18; notes.push('Too strong on the frontline to lock on Banner unless you lack a sergeant.'); }
        if (pRA >= 84) { sc -= 20; notes.push('Stronger as Thrower/Gunner.'); }

        if (hasTrait(bro, 'trait.fearless')) { sc += 16; notes.push('Fearless (+10 Res) makes him an elite Bannerman.'); }
        if (hasTrait(bro, 'trait.brave')) { sc += 8; notes.push('Brave (+5 Res) boosts Banner aura.'); }
        if (f.hasDetermined) sc += 6;
        if (f.hasIronLungs) sc += 8;
        if (hasTrait(bro, 'trait.craven') || hasTrait(bro, 'trait.dastard')) { sc -= 40; notes.push('Craven/Dastard ruins Bannerman.'); }
        if (respectPerks) {
          if (hasRally) { sc += 45; notes.push('Already took Rally the Troops!'); }
          if (hasFortMind) sc += 10;
          if (hasShieldExp) sc -= 20;
          if (hasThrowing) sc -= 30;
        }
        pushResult('bannerman', sc, checks, notes);
      }

      // 10. BF 2H BERSERKER (GOD BRO) — Defense
      {
        let sc = 4;
        const checks = [];
        const notes = [];

        if (pMA >= 88) { sc += 32; checks.push(chk('88+ MAtk', 'pass', `Proj ${fmt(pMA)}`)); }
        else if (pMA >= 84) { sc += 16; checks.push(chk('88+ MAtk', 'warn', `Proj ${fmt(pMA)} — slightly shy of God-Bro`)); }
        else { sc -= 26; checks.push(chk('88+ MAtk', 'fail', `Proj ${fmt(pMA)} — stick to Fat Neutral`)); }

        if (pMD >= 35) { sc += 30; checks.push(chk('35+ MDef', 'pass', `Proj ${fmt(pMD)}`)); }
        else if (effMD >= 33) { sc += 16; checks.push(chk('35+ MDef', 'warn', `Proj ${fmt(pMD)} (${fmt(effMD)} w/ Gifted)`)); }
        else { sc -= 26; checks.push(chk('35+ MDef', 'fail', `Proj ${fmt(pMD)} — too low for heavy flank`)); }

        const godFat = f.hasIronLungs || baseFat >= 120 || (baseFat >= 112 && s.fat.stars >= 2) || (baseFat >= 106 && s.fat.stars >= 3);
        if (godFat) { sc += 26; checks.push(chk('125+ Fat / IL', 'pass', `Eff Fat ${baseFat} (${s.fat.stars}★)${f.hasIronLungs ? ' + Iron Lungs!' : ''}`)); }
        else if (baseFat >= 110 || (baseFat >= 102 && s.fat.stars >= 2)) { sc += 6; checks.push(chk('125+ Fat / IL', 'warn', `Eff Fat ${baseFat} (${s.fat.stars}★) — Fat Neutral likely safer`)); }
        else { sc -= 28; checks.push(chk('125+ Fat / IL', 'fail', `Eff Fat ${baseFat} (${s.fat.stars}★) — use Fatigue Neutral instead`)); }

        if (baseHP >= 62 || s.hp.stars >= 1) { sc += 8; checks.push(chk('85+ HP', 'pass', `Eff HP ${baseHP} (${s.hp.stars}★)`)); }
        else { sc -= 4; checks.push(chk('85+ HP', 'warn', `Eff HP ${baseHP} — needs Colossus + HP rolls`)); }

        if (f.hasIronLungs) { sc += 16; notes.push('Iron Lungs fuels relentless AoE 2H Berserk swings!'); }
        if (f.hasHuge) sc += 8;
        if (f.hasStrong) sc += 6;
        if (f.hasTiny) { sc -= 40; notes.push('Tiny ruins 2H carry damage.'); }
        if (f.hasAsthmatic) { sc -= 35; notes.push('Asthmatic kills BF Berserker.'); }
        if (hasPermFatPenalty) sc -= 35;
        if (respectPerks) {
          if (hasBF) sc += 24;
          if (hasNimble) sc -= 35;
          if (hasShieldExp) sc -= 28;
        }
        pushResult('bf_berserker', sc, checks, notes);
      }

      // 11. 2H CLEAVER / WHIP — Attack
      {
        let sc = 4;
        const checks = [];
        const notes = [];

        if (pMA >= 85) { sc += 34; checks.push(chk('85+ MAtk', 'pass', `Proj ${fmt(pMA)}`)); }
        else if (effMA >= 85) { sc += 22; checks.push(chk('85+ MAtk', 'warn', `Proj ${fmt(pMA)} (${fmt(effMA)} w/ Gifted)`)); }
        else { sc -= 24; checks.push(chk('85+ MAtk', 'fail', `Proj ${fmt(pMA)} — misses Decapitates`)); }

        if (pMD >= 25) { sc += 20; checks.push(chk('25+ MDef', 'pass', `Proj ${fmt(pMD)}`)); }
        else if (pMD >= 20) { sc += 10; checks.push(chk('25+ MDef', 'warn', `Proj ${fmt(pMD)} — relies on Reach Advantage`)); }
        else { sc -= 18; checks.push(chk('25+ MDef', 'fail', `Proj ${fmt(pMD)} — too fragile`)); }

        if (f.hasIronLungs || baseFat >= 114 || (baseFat >= 106 && s.fat.stars >= 1)) {
          sc += 22;
          checks.push(chk('115+ Fat / IL', 'pass', `Eff Fat ${baseFat} (${s.fat.stars}★)${f.hasIronLungs ? ' + Iron Lungs!' : ''}`));
        } else if (baseFat >= 102) {
          sc += 4;
          checks.push(chk('115+ Fat / IL', 'warn', `Eff Fat ${baseFat} — tight for double Cleaver swings`));
        } else {
          sc -= 20;
          checks.push(chk('115+ Fat / IL', 'fail', `Eff Fat ${baseFat} — too low for Cleaver/Whip`));
        }

        if (baseHP >= 60 || s.hp.stars >= 1) { sc += 6; checks.push(chk('80+ HP', 'pass', `Eff HP ${baseHP} (${s.hp.stars}★)`)); }
        else { checks.push(chk('80+ HP', 'warn', `Eff HP ${baseHP} — take Colossus`)); }

        if (f.hasHuge) { sc += 12; notes.push('Huge makes 2H Cleaver Decapitates terrifying.'); }
        if (f.hasIronLungs) { sc += 10; notes.push('Iron Lungs sustains 3-hit Berserk chains.'); }
        if (f.hasTiny) sc -= 35;
        if (f.hasAsthmatic) sc -= 28;
        if (hasPermFatPenalty) sc -= 28;
        if (respectPerks) {
          if (hasCleaver) { sc += 32; notes.push('Already took Cleaver Mastery!'); }
          if (hasRecover) sc += 8;
          if (hasQuickHands) sc += 6;
          if (hasDodge && hasRelentless) { sc -= 22; notes.push('Already invested in Dodge + Relentless (fits Relentless 2H better).'); }
        }
        pushResult('cleaver_whip', sc, checks, notes);
      }

      // 12. FEARSOME GUNNER / THROWER — Attack
      {
        let sc = 2;
        const checks = [];
        const notes = [];

        if (pRA >= 85) { sc += 38; checks.push(chk('85+ RAtk', 'pass', `Proj ${fmt(pRA)}`)); }
        else if (pRA >= 78) { sc += 24; checks.push(chk('85+ RAtk', 'warn', `Proj ${fmt(pRA)} — workable w/ FA`)); }
        else { sc -= 30; checks.push(chk('85+ RAtk', 'fail', `Proj ${fmt(pRA)} — too inaccurate for Handgonne`)); }

        if (baseRes >= 45 || (baseRes >= 40 && s.res.stars >= 1)) {
          sc += 18;
          checks.push(chk('45–55+ Res', 'pass', `Eff Res ${baseRes} (${s.res.stars}★) — strong Fearsome penalties`));
        } else if (baseRes >= 38) {
          sc += 6;
          checks.push(chk('45–55+ Res', 'warn', `Eff Res ${baseRes} — pump Res to 50+`));
        } else {
          sc -= 8;
          checks.push(chk('45–55+ Res', 'fail', `Eff Res ${baseRes} — weak Fearsome debuff`));
        }

        if (baseFat >= 102 || s.fat.stars >= 1) { sc += 12; checks.push(chk('100+ Fat', 'pass', `Eff Fat ${baseFat} (${s.fat.stars}★)`)); }
        else { sc -= 4; checks.push(chk('100+ Fat', 'warn', `Eff Fat ${baseFat} — watch stamina`)); }

        if (f.hasDrunkard) { sc -= 28; notes.push('Drunkard (-10 RAtk) hurts AoE gun consistency.'); }
        if (f.hasBrute) sc += 4;
        if (f.hasTiny) sc += 5;
        if (hasTrait(bro, 'trait.short_sighted')) notes.push('Short Sighted (-1 Vision) rarely hurts close-range Handgonne cones.');
        if (hasMissingEye) sc -= 45;
        if (respectPerks) {
          if (hasCrossbow) { sc += 34; notes.push('Already took Crossbow/Firearms Mastery!'); }
          if (hasFearsome) sc += 14;
          if (hasThrowing) sc += 8;
          if (hasBF) sc -= 35;
        }
        pushResult('fearsome_gunner', sc, checks, notes);
      }

      // 13. FENCER (SPECIALIST) — Attack
      {
        let sc = 0;
        const checks = [];
        const notes = [];

        if (pInit >= 165) { sc += 44; checks.push(chk('165+ naked Init', 'pass', `Proj ${fmt(pInit)} naked — true Fencer speed!`)); }
        else if (pInit >= 156) { sc += 18; checks.push(chk('165+ naked Init', 'warn', `Proj ${fmt(pInit)} — borderline (Qatal usually stronger)`)); }
        else { sc -= 40; checks.push(chk('165+ naked Init', 'fail', `Proj ${fmt(pInit)} — too slow for Lunge scaling`)); }

        if (pMA >= 85) { sc += 26; checks.push(chk('85+ MAtk', 'pass', `Proj ${fmt(pMA)}`)); }
        else if (pMA >= 78) { sc += 12; checks.push(chk('85+ MAtk', 'warn', `Proj ${fmt(pMA)} — misses Lunges`)); }
        else { sc -= 24; checks.push(chk('85+ MAtk', 'fail', `Proj ${fmt(pMA)}`)); }

        if (pMD >= 22) { sc += 14; checks.push(chk('20+ MDef', 'pass', `Proj ${fmt(pMD)}`)); }
        else { sc -= 8; checks.push(chk('20+ MDef', 'warn', `Proj ${fmt(pMD)} — relies heavily on Dodge`)); }

        if (baseFat >= 104 || s.fat.stars >= 2) { sc += 12; checks.push(chk('105+ Fat', 'pass', `Eff Fat ${baseFat} (${s.fat.stars}★)`)); }
        else { sc -= 10; checks.push(chk('105+ Fat', 'warn', `Eff Fat ${baseFat} — low for Lunge chains`)); }

        if (f.hasParanoid) { sc -= 65; notes.push('DISQUALIFIER: Paranoid (-30 Init) kills Fencer.'); }
        if (f.hasHesitant) { sc -= 50; notes.push('DISQUALIFIER: Hesitant ruins Fencer tempo.'); }
        if (f.hasTiny) { sc -= 35; notes.push('Tiny ruins Lunge damage.'); }
        if (f.hasStrong) sc += 10;
        if (f.hasQuick) sc += 10;
        if (f.hasHuge) sc += 12;
        if (respectPerks) {
          if (hasSword) { sc += 32; notes.push('Already took Sword Mastery!'); }
          if (hasDodge && hasRelentless) sc += 12;
          if (hasDagger) sc -= 35;
          if (hasBF) sc -= 45;
        }
        pushResult('fencer', sc, checks, notes);
      }

      // 14. FAST NIMBLE-FORGED GENERALIST (Klevinduck) — Attack
      {
        let sc = 8;
        const checks = [];
        const notes = [];

        if (pInit >= 135) { sc += 32; checks.push(chk('125+ Init (pumped)', 'pass', `Proj ${fmt(pInit)} naked — strong double-turn tempo!`)); }
        else if (pInit >= 122) { sc += 24; checks.push(chk('125+ Init (pumped)', 'pass', `Proj ${fmt(pInit)} naked`)); }
        else if (baseInit >= 102 && s.init.stars >= 1) { sc += 12; checks.push(chk('125+ Init (pumped)', 'warn', `Proj ${fmt(pInit)} — pump Init every level`)); }
        else { sc -= 20; checks.push(chk('125+ Init (pumped)', 'fail', `Proj ${fmt(pInit)} — too slow for tempo engine`)); }

        if (pMA >= 80) { sc += 24; checks.push(chk('75+ MAtk', 'pass', `Proj ${fmt(pMA)}`)); }
        else if (pMA >= 74) { sc += 18; checks.push(chk('75+ MAtk', 'pass', `Proj ${fmt(pMA)} (works on budget bros!)`)); }
        else { sc -= 14; checks.push(chk('75+ MAtk', 'warn', `Proj ${fmt(pMA)} — take Fast Adaptation`)); }

        if (pMD >= 24) { sc += 20; checks.push(chk('20+ MDef', 'pass', `Proj ${fmt(pMD)} (+ Dodge & Overwhelm!)`)); }
        else if (pMD >= 18) { sc += 12; checks.push(chk('20+ MDef', 'pass', `Proj ${fmt(pMD)} (patched by NF + Overwhelm)`)); }
        else { sc -= 12; checks.push(chk('20+ MDef', 'fail', `Proj ${fmt(pMD)} — very squishy even in NF`)); }

        checks.push(chk('55–65 HP OK', baseHP >= 55 ? 'pass' : 'warn', `Eff HP ${baseHP} (NF cuts armor-pen damage!)`));

        if (f.hasParanoid) { sc -= 55; notes.push('DISQUALIFIER: Paranoid (-30 Init) breaks Fast NF tempo.'); }
        if (f.hasHesitant) { sc -= 40; notes.push('DISQUALIFIER: Hesitant ruins double-turn tempo.'); }
        if (f.hasTiny) { sc -= 30; notes.push('Tiny hurts generalist DPS.'); }
        if (f.hasStrong) { sc += 10; notes.push('Strong ignores 10 gear Init penalty — ideal for medium famed armor!'); }
        if (f.hasQuick) sc += 8;
        if (f.hasImpatient) sc += 6;
        if (f.hasHuge) sc += 8;
        if (respectPerks) {
          if (hasOverwhelm) { sc += 22; notes.push('Already took Overwhelm!'); }
          if (hasRelentless && hasDodge) { sc += 16; notes.push('Already has Dodge + Relentless tempo core.'); }
          if (hasNimble && hasBF) { sc += 32; notes.push('Already locked into Nimble-Forged dual defense!'); }
          if (hasStudent) sc += 6;
          if (hasShieldExp) sc -= 20;
        }
        pushResult('fast_nimbleforged', sc, checks, notes);
      }

      // 15. DODGE-FORGED FAT NEUTRAL (Deducter / r/BattleBrothers) — Defense
      {
        const initFatGap = Math.round(baseInit - baseFat);
        let sc = 8;
        const checks = [];
        const notes = [];

        if (pMD >= 34) { sc += 36; checks.push(chk('32+ MDef', 'pass', `Proj ${fmt(pMD)} (+ free Dodge MDef!)`)); }
        else if (effMD >= 32) { sc += 26; checks.push(chk('32+ MDef', 'pass', `Proj ${fmt(pMD)} (${fmt(effMD)} w/ Gifted)`)); }
        else if (pMD >= 28) { sc += 10; checks.push(chk('32+ MDef', 'warn', `Proj ${fmt(pMD)} — relies on Dodge gap`)); }
        else { sc -= 28; checks.push(chk('32+ MDef', 'fail', `Proj ${fmt(pMD)} — too low for anchor`)); }

        if (pMA >= 80) { sc += 24; checks.push(chk('80+ MAtk', 'pass', `Proj ${fmt(pMA)}`)); }
        else if (effMA >= 77) { sc += 16; checks.push(chk('80+ MAtk', 'warn', `Proj ${fmt(pMA)} (${fmt(effMA)} w/ Gifted)`)); }
        else { sc -= 20; checks.push(chk('80+ MAtk', 'fail', `Proj ${fmt(pMA)} — misses too often`)); }

        const permDodgeFloor = initFatGap > 0 ? round1(initFatGap * 0.15) : 0;
        if (initFatGap >= 20) {
          sc += 26;
          checks.push(chk('Init ≥ Fat + 20', 'pass', `Gap +${initFatGap} (${baseInit} IN − ${baseFat} Fat) → +${permDodgeFloor} MDef floor!`));
          notes.push(`Permanent Dodge-Forged synergy: +${permDodgeFloor} free MDef even when completely exhausted!`);
        } else if (initFatGap >= 10) {
          sc += 10;
          checks.push(chk('Init ≥ Fat + 20', 'warn', `Gap +${initFatGap} (${baseInit} IN − ${baseFat} Fat) → +${permDodgeFloor} MDef floor`));
        } else {
          sc -= 18;
          checks.push(chk('Init ≥ Fat + 20', 'fail', `Gap ${initFatGap >= 0 ? '+' : ''}${initFatGap} — standard Fat Neutral is stronger`));
        }

        if (f.hasParanoid) { sc -= 22; notes.push('Paranoid (-30 Init) erases the Dodge-Forged Init−Fat gap (use standard Fat Neutral).'); }
        if (f.hasIronLungs) sc += 8;
        if (f.hasStrong) sc += 6;
        if (f.hasTiny) { sc -= 35; notes.push('Tiny ruins 2H damage.'); }
        if (f.hasAsthmatic) sc -= 20;
        if (respectPerks) {
          if (hasBF && hasDodge) { sc += 32; notes.push('Already built Dodge + Battle Forged!'); }
          if (hasBF) sc += 14;
          if (hasNimble) sc -= 30;
          if (hasShieldExp) sc -= 22;
        }
        pushResult('dodgeforged_fatneut', sc, checks, notes);
      }

      // 16. 1H WEAPON DUELIST (FilthyRobot / FeedingFriendly / Sins) — Attack
      {
        let sc = 4;
        const checks = [];
        const notes = [];

        if (pMA >= 88) { sc += 34; checks.push(chk('88+ MAtk', 'pass', `Proj ${fmt(pMA)}`)); }
        else if (effMA >= 86) { sc += 22; checks.push(chk('88+ MAtk', 'warn', `Proj ${fmt(pMA)} (${fmt(effMA)} w/ Gifted)`)); }
        else if (pMA >= 80) { sc += 8; checks.push(chk('88+ MAtk', 'warn', `Proj ${fmt(pMA)} — misses Duelist strikes`)); }
        else { sc -= 26; checks.push(chk('88+ MAtk', 'fail', `Proj ${fmt(pMA)}`)); }

        if (pMD >= 25) { sc += 20; checks.push(chk('25+ MDef', 'pass', `Proj ${fmt(pMD)}`)); }
        else if (pMD >= 20) { sc += 10; checks.push(chk('25+ MDef', 'warn', `Proj ${fmt(pMD)} — mid-line positioning`)); }
        else { sc -= 18; checks.push(chk('25+ MDef', 'fail', `Proj ${fmt(pMD)} — too fragile`)); }

        if (f.hasIronLungs || baseFat >= 114 || (baseFat >= 106 && s.fat.stars >= 2)) {
          sc += 24;
          checks.push(chk('115+ Fat / IL', 'pass', `Eff Fat ${baseFat} (${s.fat.stars}★)${f.hasIronLungs ? ' + Iron Lungs!' : ''}`));
        } else if (baseFat >= 104 || s.fat.stars >= 1) {
          sc += 6;
          checks.push(chk('115+ Fat / IL', 'warn', `Eff Fat ${baseFat} — tight for double swings`));
        } else {
          sc -= 22;
          checks.push(chk('115+ Fat / IL', 'fail', `Eff Fat ${baseFat} — not enough stamina`));
        }

        if (f.hasHuge) { sc += 12; notes.push('Huge (+10% Melee Dmg) melts Chosen through armor.'); }
        if (f.hasIronLungs) { sc += 12; notes.push('Iron Lungs unlocks Orc Weapon Duelist!'); }
        if (f.hasTiny) { sc -= 35; notes.push('Tiny ruins Duelist burst.'); }
        if (f.hasAsthmatic) sc -= 28;
        if (respectPerks) {
          if (hasDuelist && !hasThrowing && !hasDagger) { sc += 32; notes.push('Already took Duelist!'); }
          if (hasRecover) sc += 8;
          if (hasShieldExp) sc -= 25;
        }
        pushResult('duelist_1h', sc, checks, notes);
      }

      // 17. LATE-GAME SPEARWALLER (Slurgi & u/The_UV_Catastrophe) — Defense
      {
        let sc = 4;
        const checks = [];
        const notes = [];

        if (pMA >= 85) { sc += 32; checks.push(chk('85+ MAtk', 'pass', `Proj ${fmt(pMA)} — Spearwall holds firm!`)); }
        else if (effMA >= 82) { sc += 20; checks.push(chk('85+ MAtk', 'warn', `Proj ${fmt(pMA)} (${fmt(effMA)} w/ Gifted)`)); }
        else if (pMA >= 74) { sc += 8; checks.push(chk('85+ MAtk', 'warn', `Proj ${fmt(pMA)} — spear +20% hit helps`)); }
        else { sc -= 20; checks.push(chk('85+ MAtk', 'fail', `Proj ${fmt(pMA)} — misses break Spearwall`)); }

        if (f.hasIronLungs || baseFat >= 114 || (baseFat >= 106 && s.fat.stars >= 2)) {
          sc += 28;
          checks.push(chk('115+ Fat / IL', 'pass', `Eff Fat ${baseFat} (${s.fat.stars}★)${f.hasIronLungs ? ' + Iron Lungs!' : ''}`));
        } else if (baseFat >= 103 || s.fat.stars >= 1) {
          sc += 12;
          checks.push(chk('115+ Fat / IL', 'warn', `Eff Fat ${baseFat} — watch stamina`));
        } else {
          sc -= 20;
          checks.push(chk('115+ Fat / IL', 'fail', `Eff Fat ${baseFat} — gases out spearwalling`));
        }

        if (pMD >= 22) { sc += 16; checks.push(chk('20+ MDef', 'pass', `Proj ${fmt(pMD)}`)); }
        else if (pMD >= 16) { sc += 8; checks.push(chk('20+ MDef', 'warn', `Proj ${fmt(pMD)} — relies on Spearwall + Footwork`)); }
        else { sc -= 8; checks.push(chk('20+ MDef', 'fail', `Proj ${fmt(pMD)} — risky if breached`)); }

        if (f.hasIronLungs) { sc += 14; notes.push('Iron Lungs sustains marathon Spearwall waves!'); }
        if (hasTrait(bro, 'trait.athletic')) sc += 5;
        if (f.hasAsthmatic) sc -= 28;
        if (f.hasTiny) { sc -= 12; notes.push('Tiny lowers thrust threat, though zone control still works.'); }
        if (respectPerks) {
          if (hasSpear) { sc += 36; notes.push('Already took Spear Mastery!'); }
          if (hasFootwork) sc += 12;
          if (hasRecover) sc += 6;
        }
        pushResult('spearwall_flank', sc, checks, notes);
      }

      // 18. THE CONTROL BRO (u/Boboddy9000 · r/BattleBrothers) — Defense
      {
        let sc = 6;
        const checks = [];
        const notes = [];

        if (pMA >= 78) { sc += 26; checks.push(chk('78+ MAtk', 'pass', `Proj ${fmt(pMA)} — reliable Stuns & Spearwall`)); }
        else if (pMA >= 72) { sc += 18; checks.push(chk('78+ MAtk', 'warn', `Proj ${fmt(pMA)} — usable budget CC`)); }
        else { sc -= 14; checks.push(chk('78+ MAtk', 'fail', `Proj ${fmt(pMA)} — misses too many Stuns`)); }

        if (baseFat >= 105 || s.fat.stars >= 2) { sc += 24; checks.push(chk('105+ Fat', 'pass', `Eff Fat ${baseFat} (${s.fat.stars}★)`)); }
        else if (baseFat >= 98 || s.fat.stars >= 1) { sc += 12; checks.push(chk('105+ Fat', 'warn', `Eff Fat ${baseFat} — use Goblin gear`)); }
        else { sc -= 12; checks.push(chk('105+ Fat', 'fail', `Eff Fat ${baseFat} — tight for utility spam`)); }

        if (pMD >= 20 && pMD <= 32) { sc += 18; checks.push(chk('20+ MDef (mid-tier)', 'pass', `Proj ${fmt(pMD)} — ideal affordable Control Bro`)); }
        else if (pMD > 32) { sc += 8; checks.push(chk('20+ MDef', 'pass', `Proj ${fmt(pMD)} (also qualifies for Fat Neutral!)`)); }
        else { sc -= 8; checks.push(chk('20+ MDef', 'warn', `Proj ${fmt(pMD)} — keep behind smoke/spearwall`)); }

        if (baseHP >= 56) { sc += 6; checks.push(chk('75+ HP', 'pass', `Eff HP ${baseHP} (w/ Colossus)`)); }
        else { checks.push(chk('75+ HP', 'warn', `Eff HP ${baseHP} — patch HP`)); }

        if (f.hasIronLungs) { sc += 12; notes.push('Iron Lungs fuels endless Stun + Spearwall + Nets!'); }
        if (f.hasStrong) sc += 6;
        if (respectPerks) {
          if (hasMace && hasSpear) { sc += 44; notes.push('Already locked into Mace + Spear dual mastery!'); }
          else if (hasMace || hasSpear) { sc += 18; }
          if (hasBags) sc += 12;
          if (hasQuickHands) sc += 12;
          if (hasResilient) sc += 10;
        }
        pushResult('control_bro', sc, checks, notes);
      }

      // 19. FEARSOME SWORDLANCE / REAP (u/HildebertTheCraven) — Attack
      {
        let sc = 4;
        const checks = [];
        const notes = [];

        if (pMA >= 82) { sc += 30; checks.push(chk('82+ MAtk', 'pass', `Proj ${fmt(pMA)}`)); }
        else if (pMA >= 76) { sc += 16; checks.push(chk('82+ MAtk', 'warn', `Proj ${fmt(pMA)} — misses Reap tiles`)); }
        else { sc -= 22; checks.push(chk('82+ MAtk', 'fail', `Proj ${fmt(pMA)} — low for backline AoE`)); }

        if (f.hasIronLungs || baseFat >= 110 || (baseFat >= 102 && s.fat.stars >= 2)) {
          sc += 24;
          checks.push(chk('110+ Fat', 'pass', `Eff Fat ${baseFat} (${s.fat.stars}★)${f.hasIronLungs ? ' + Iron Lungs!' : ''}`));
        } else if (baseFat >= 100 || s.fat.stars >= 1) {
          sc += 10;
          checks.push(chk('110+ Fat', 'warn', `Eff Fat ${baseFat} — grab Recover`));
        } else {
          sc -= 16;
          checks.push(chk('110+ Fat', 'fail', `Eff Fat ${baseFat} — too low for double Reap`));
        }

        if (baseRes >= 45 || (baseRes >= 40 && s.res.stars >= 1)) {
          sc += 16;
          checks.push(chk('50+ Res (Fearsome)', 'pass', `Eff Res ${baseRes} (${s.res.stars}★) w/ Fortified Mind`));
        } else {
          sc += 2;
          checks.push(chk('50+ Res (Fearsome)', 'warn', `Eff Res ${baseRes} — pump Res for Fearsome`));
        }

        // Rewards great MAtk/Fat bros with LOW MDef who can't survive frontline!
        if (pMD < 22) { sc += 16; checks.push(chk('Low MDef OK (Reach)', 'pass', `Proj ${fmt(pMD)} — ideal backline reach home!`)); }
        else { sc -= 12; checks.push(chk('Low MDef OK (Reach)', 'warn', `Proj ${fmt(pMD)} — strong enough for frontline`)); }

        if (f.hasHuge) { sc += 10; notes.push('Huge makes 3-tile Reap sweeps terrifying!'); }
        if (f.hasIronLungs) sc += 10;
        if (hasTrait(bro, 'trait.fearless') || hasTrait(bro, 'trait.brave')) sc += 8;
        if (f.hasTiny) sc -= 30;
        if (respectPerks) {
          if (hasPolearm) { sc += 36; notes.push('Already took Polearm Mastery!'); }
          if (hasFearsome) sc += 14;
          if (hasOverwhelm) sc += 10;
          if (hasBF) sc -= 28;
        }
        pushResult('swordlance_reap', sc, checks, notes);
      }

      // 20. BF FRONTLINE GUNNER / 2H AXE HYBRID (u/GRAVEBEES) — Defense
      {
        let sc = 0;
        const checks = [];
        const notes = [];

        if (pMA >= 78) { sc += 24; checks.push(chk('78+ MAtk', 'pass', `Proj ${fmt(pMA)}`)); }
        else { sc -= 22; checks.push(chk('78+ MAtk', 'fail', `Proj ${fmt(pMA)} — weak 2H Axe`)); }

        if (pRA >= 75) { sc += 28; checks.push(chk('75+ RAtk', 'pass', `Proj ${fmt(pRA)}`)); }
        else if (pRA >= 68) { sc += 12; checks.push(chk('75+ RAtk', 'warn', `Proj ${fmt(pRA)} — borderline Handgonne`)); }
        else { sc -= 30; checks.push(chk('75+ RAtk', 'fail', `Proj ${fmt(pRA)} — skip gun hybrid`)); }

        if (pMD >= 28) { sc += 22; checks.push(chk('28+ MDef', 'pass', `Proj ${fmt(pMD)} — frontline ready!`)); }
        else if (pMD >= 23) { sc += 8; checks.push(chk('28+ MDef', 'warn', `Proj ${fmt(pMD)} — risky in center line`)); }
        else { sc -= 22; checks.push(chk('28+ MDef', 'fail', `Proj ${fmt(pMD)} — stick to backline Gunner`)); }

        if (baseRes >= 44 || s.res.stars >= 1) { sc += 10; checks.push(chk('50+ Res', 'pass', `Eff Res ${baseRes} (${s.res.stars}★)`)); }
        else { checks.push(chk('50+ Res', 'warn', `Eff Res ${baseRes} — pump Res for Fearsome`)); }

        if (baseFat >= 105 || s.fat.stars >= 1) { sc += 10; checks.push(chk('105+ Fat', 'pass', `Eff Fat ${baseFat} (${s.fat.stars}★)`)); }
        else { sc -= 8; checks.push(chk('105+ Fat', 'warn', `Eff Fat ${baseFat} — heavy gear tight`)); }

        if (f.hasDrunkard) sc -= 22;
        if (f.hasTiny) sc -= 25;
        if (respectPerks) {
          if (hasCrossbow && hasBF) { sc += 36; notes.push('Already locked into BF Gunner hybrid!'); }
          else if (hasCrossbow && hasAxe) { sc += 34; }
          if (hasFearsome) sc += 12;
          if (hasQuickHands) sc += 10;
          if (hasNimble) sc -= 25;
        }
        pushResult('bf_gunner_axe', sc, checks, notes);
      }

      // 21. NIMBLE-BROW NO-HELM SWORD DUELIST (u/Suitable-Bass-1279 · 774⬆) — Attack
      {
        let sc = 4;
        const checks = [];
        const notes = [];

        if (pMD >= 30) { sc += 30; checks.push(chk('30+ MDef', 'pass', `Proj ${fmt(pMD)} — safe bare-headed off-tank!`)); }
        else if (pMD >= 25) { sc += 16; checks.push(chk('30+ MDef', 'warn', `Proj ${fmt(pMD)} — watch headshots`)); }
        else { sc -= 20; checks.push(chk('30+ MDef', 'fail', `Proj ${fmt(pMD)} — too low without a helmet`)); }

        if (baseHP >= 66 || (baseHP >= 58 && s.hp.stars >= 2)) {
          sc += 24;
          checks.push(chk('90+ HP target', 'pass', `Eff HP ${baseHP} (${s.hp.stars}★) — thrives w/ Colossus + Steel Brow!`));
        } else if (baseHP >= 58 || s.hp.stars >= 1) {
          sc += 12;
          checks.push(chk('90+ HP target', 'warn', `Eff HP ${baseHP} — pump HP aggressively`));
        } else {
          sc -= 16;
          checks.push(chk('90+ HP target', 'fail', `Eff HP ${baseHP} — risky bare-headed`));
        }

        if (pMA >= 72 && pMA <= 86) { sc += 20; checks.push(chk('72–85 MAtk (Sword)', 'pass', `Proj ${fmt(pMA)} (+10% sword hit bonus!)`)); }
        else if (pMA > 86) { sc += 10; checks.push(chk('72–85 MAtk (Sword)', 'pass', `Proj ${fmt(pMA)} — elite Duelist accuracy`)); }
        else { sc -= 12; checks.push(chk('72–85 MAtk (Sword)', 'warn', `Proj ${fmt(pMA)} — borderline`)); }

        // Shines specifically on LOW Fatigue bros because no helm + short sword!
        if (baseFat <= 102) { sc += 12; checks.push(chk('Low Fat OK (No Helm)', 'pass', `Eff Fat ${baseFat} — helmetless saves 15+ Fat!`)); }
        else { sc += 4; checks.push(chk('Low Fat OK (No Helm)', 'pass', `Eff Fat ${baseFat}`)); }

        if (f.hasTiny) sc -= 28;
        if (hasTrait(bro, 'trait.tough')) { sc += 10; notes.push('Tough (+10 HP) is prime Nimble-Brow fuel!'); }
        if (hasTrait(bro, 'trait.fat')) { sc += 8; notes.push('Fat (+10 HP, -10 Fat) actually shines with no helm!'); }
        if (respectPerks) {
          if (hasSteelBrow && hasNimble) { sc += 36; notes.push('Already built Nimble + Steel Brow!'); }
          if (hasSword) { sc += 24; notes.push('Already took Sword Mastery!'); }
          if (hasAnticipation) sc += 10;
          if (hasResilient) sc += 10;
          if (hasBF) sc -= 35;
        }
        pushResult('nimble_brow', sc, checks, notes);
      }
    }

    // Sort descending by score
    results.sort((a, b) => b.score - a.score);
    return results;
  }

  function reconcilePerks(bro, build) {
    const broPerks = (bro.perks || []).slice();
    const matchedBroIndices = new Set();
    const data = window.BB_DATA;

    const slotMatches = build.perks.map(() => ({ matchedPerk: null, matchedViaAlt: false }));

    // Pass 1: Match exact primary perks FIRST so an earlier slot's alt never steals a later slot's primary
    build.perks.forEach((slot, sIdx) => {
      const idx = broPerks.findIndex((bp, bIdx) => !matchedBroIndices.has(bIdx) && data.perksMatch(bp, slot.primary));
      if (idx !== -1) {
        matchedBroIndices.add(idx);
        slotMatches[sIdx] = { matchedPerk: broPerks[idx], matchedViaAlt: false };
      }
    });

    // Pass 2: Match remaining unmatched slots against alternatives
    build.perks.forEach((slot, sIdx) => {
      if (slotMatches[sIdx].matchedPerk) return;
      if (slot.alternatives && slot.alternatives.length) {
        for (const alt of slot.alternatives) {
          const ai = broPerks.findIndex((bp, bIdx) => !matchedBroIndices.has(bIdx) && data.perksMatch(bp, alt));
          if (ai !== -1) {
            matchedBroIndices.add(ai);
            slotMatches[sIdx] = { matchedPerk: broPerks[ai], matchedViaAlt: true };
            break;
          }
        }
      }
    });

    // Pass 3: Assign status and compute clear unpickedOptions
    let nextAssigned = false;
    const slots = build.perks.map((slot, sIdx) => {
      const match = slotMatches[sIdx];
      let status = 'planned';
      let unpickedOptions = [];

      if (match.matchedPerk) {
        status = 'picked';
        const allOptions = [slot.primary].concat(slot.alternatives || []);
        const seen = new Set();
        unpickedOptions = allOptions.filter((opt) => {
          const key = data.normalizePerkName(opt).toLowerCase();
          if (seen.has(key)) return false;
          seen.add(key);
          return !data.perksMatch(match.matchedPerk, opt);
        });
      } else if (!nextAssigned) {
        status = 'next';
        nextAssigned = true;
      }

      return Object.assign({}, slot, {
        status,
        matchedPerk: match.matchedPerk,
        matchedViaAlt: match.matchedViaAlt,
        unpickedOptions
      });
    });

    const offPlanPerks = broPerks.filter((_, idx) => !matchedBroIndices.has(idx));
    return {
      slots,
      offPlanPerks,
      pickedCount: broPerks.length,
      matchedCount: matchedBroIndices.size,
      remainingSlots: Math.max(0, 10 - broPerks.length)
    };
  }

  function evaluateBro(bro, options) {
    const proj = projectStats(bro, options);
    const potential = computePotential(bro, proj);
    const ranked = scoreAllBuilds(bro, proj, options);
    const primary = ranked[0];
    const secondary = ranked[1];

    const roleRationale = buildRoleRationale(bro, proj, primary);
    const perkPlans = {};
    ranked.forEach((r) => {
      perkPlans[r.build.id] = reconcilePerks(bro, r.build);
    });

    return {
      bro,
      projection: proj,
      potential,
      ranked,
      primary,
      secondary,
      role: primary.build.role,
      roleRationale,
      perkPlans
    };
  }

  function buildRoleRationale(bro, proj, primary) {
    const s = proj.stats;
    if (primary.build.role === 'Defense') {
      if (primary.build.id === 'bannerman') {
        return `High Resolve projection (${fmt(s.res.projected)} base) makes him an ideal company Bannerman / Rally anchor.`;
      }
      if (primary.build.id === 'bf_berserker') {
        return `Rare God-Bro ceiling: ${fmt(s.matk.projected)} MAtk, ${fmt(s.mdef.projected)} MDef, and huge Fatigue justify heavy BF 2H Berserker.`;
      }
      if (primary.build.id === 'dodgeforged_fatneut') {
        const gap = Math.round(s.init.effective - s.fat.effective);
        return `Init−Fat gap (+${gap}) converts Dodge into permanent free MDef inside heavy Battle Forged armor — peak Expert Ironman Fat Neutral.`;
      }
      if (primary.build.id === 'spearwall_flank') {
        return `High MAtk (${fmt(s.matk.projected)}) + strong Fatigue (${s.fat.effective}) lets him lock down entire flanks with Slurgi-style Spearwall.`;
      }
      if (primary.build.id === 'control_bro') {
        return `Achievable MAtk (${fmt(s.matk.projected)}) + Fatigue (${s.fat.effective}) makes him a Swiss-army Control Bro (Stuns, Spearwall, Nets & Smoke).`;
      }
      if (primary.build.id === 'bf_gunner_axe') {
        return `Rare triple-threat (${fmt(s.matk.projected)} MA / ${fmt(s.ratk.projected)} RA / ${fmt(s.mdef.projected)} MD) unlocks frontline BF Gunner + 2H Axe Split Man.`;
      }
      if (primary.build.id === 'pure_tank') {
        return `Projected MDef (${fmt(s.mdef.projected)}) and survivability strongly outweigh low MAtk (${fmt(s.matk.projected)}). Anchor flanks and NEVER waste rolls on MAtk.`;
      }
      if (primary.build.id === 'shield_mace') {
        return `Mid-to-high MDef (${fmt(s.mdef.projected)}) with solid MAtk (${fmt(s.matk.projected)}) and Fatigue makes him ideal for Shield + Mace stun control.`;
      }
      return `Premium MDef (${fmt(s.mdef.projected)}) and MAtk (${fmt(s.matk.projected)}) justify heavy Battle Forged armor + Underdog at Level 6.`;
    }
    if (primary.build.id === 'fast_nimbleforged') {
      return `Strong Init tempo (${fmt(s.init.projected)} naked) fits Klevinduck's Fast Nimble-Forged Generalist (Relentless + Overwhelm + NF armor).`;
    }
    if (primary.build.id === 'duelist_1h') {
      return `Elite MAtk (${fmt(s.matk.projected)}) + Fatigue (${s.fat.effective}) screams high-armor-pen 1H Weapon Duelist.`;
    }
    if (primary.build.id === 'swordlance_reap') {
      return `High MAtk (${fmt(s.matk.projected)}) + Fatigue (${s.fat.effective}) with low MDef (${fmt(s.mdef.projected)}) shines on backline Fearsome Swordlance Reap.`;
    }
    if (primary.build.id === 'nimble_brow') {
      return `High MDef (${fmt(s.mdef.projected)}) + HP (${s.hp.effective}) on modest Fatigue unlocks r/BB's legendary helmetless Nimble-Brow Sword Duelist!`;
    }
    if (primary.build.id === 'fencer') {
      return `Ultra-rare Init freak (${fmt(s.init.projected)} naked) + ${fmt(s.matk.projected)} MAtk unlocks Fencing Sword Lunge bursts.`;
    }
    if (primary.build.id === 'cleaver_whip') {
      return `High MAtk (${fmt(s.matk.projected)}) + strong Fatigue (${s.fat.effective}) makes him a deadly 2H Cleaver + Whip Disarm shredder.`;
    }
    if (primary.build.id === 'fearsome_gunner') {
      return `Elite RAtk (${fmt(s.ratk.projected)}) with strong Resolve (${s.res.effective}) turns Handgonne + Fearsome into mass morale breaks.`;
    }
    if (primary.build.id === 'qatal_dagger') {
      return `Elite Init (${fmt(proj.estimatedFreeInitQatal)} est. free post-gear) + ${fmt(s.matk.projected)} MAtk unlocks triple-Deathblow burst.`;
    }
    if (primary.build.id === 'relentless_2h') {
      return `Strong MAtk (${fmt(s.matk.projected)}), usable MDef (${fmt(s.mdef.projected)}), and high Init (${fmt(s.init.projected)}) scream Nimble Relentless 2H tempo offense.`;
    }
    if (primary.build.id === 'hybrid_thrower') {
      return `Dual-threat MAtk (${fmt(s.matk.projected)}) + RAtk (${fmt(s.ratk.projected)}) hits both Hybrid Thrower benchmarks.`;
    }
    if (primary.build.id === 'pure_thrower') {
      return `Strong RAtk projection (${fmt(s.ratk.projected)}) with low MAtk (${fmt(s.matk.projected)}) — pure 2-tile Javelin/Axe DPS.`;
    }
    return `Low MDef (${fmt(s.mdef.projected)}) and/or modest MAtk (${fmt(s.matk.projected)}) fits Attack Tempo/Fodder — extract maximum early value without Underdog.`;
  }

  function formatMarkdownReport(evaluation, activeBuildId) {
    const { bro, projection: p, potential: pot, ranked, primary, secondary } = evaluation;
    const chosen = ranked.find((r) => r.build.id === activeBuildId) || primary;
    const plan = evaluation.perkPlans[chosen.build.id];
    const s = p.stats;

    const lines = [];
    lines.push(`## ${bro.name} (Lvl ${bro.level} ${bro.background}) — ${pot.icon} ${pot.label} (${pot.score})`);
    lines.push(`> *Potential:* ${pot.headline}`);
    lines.push('');
    lines.push(`### 1. Primary Role: **${chosen.build.role.toUpperCase()} (${chosen.build.role === 'Attack' ? 'Offense' : 'Defense'})**`);
    lines.push(`- Golden Rule: *${chosen.build.goldenRule}*`);
    lines.push(`- Reason: ${evaluation.roleRationale}`);
    lines.push('');
    lines.push(`### 2. Level 11 Stat Projection (Before Gifted)`);
    lines.push(`| Stat | Base | Trait | Eff | Stars | Rem Gain (${p.remainingLevels} lvls) | Proj L11 | w/ Gifted |`);
    lines.push(`|---|---:|---:|---:|---:|---:|---:|---:|`);
    STAT_KEYS.forEach((k) => {
      const st = s[k];
      lines.push(`| ${st.label} | ${st.base} | ${st.traitMod > 0 ? '+' + st.traitMod : st.traitMod} | ${st.effective} | ${st.stars}★ | +${fmt(st.projectedGain)} | **${fmt(st.projected)}** | ${fmt(st.withGifted)} |`);
    });
    if (p.traitImpacts.length) {
      lines.push('');
      lines.push('**Trait Impacts:**');
      p.traitImpacts.forEach((ti) => {
        lines.push(`- **${ti.trait.name}** (${ti.modText || 'special'}): ${ti.buildNote || ti.trait.summary}`);
      });
    }
    lines.push('');
    lines.push(`### 3. Recommended Build Archetype`);
    lines.push(`- **#1 Best Build:** **${primary.build.name}** (${primary.fitTier}, score ${primary.score})`);
    lines.push(`- **#2 Alternative:** **${secondary.build.name}** (${secondary.fitTier}, score ${secondary.score})`);
    lines.push('');
    lines.push(`### 4. Perk Progression & Stat Leveling (${chosen.build.name})`);
    if (plan.offPlanPerks && plan.offPlanPerks.length) {
      lines.push(`- **Off-plan perks already picked:** ${plan.offPlanPerks.join(', ')} *(counts toward 10 total perks)*`);
    }
    plan.slots.forEach((sl) => {
      if (sl.status === 'picked') {
        const unpicked = sl.unpickedOptions && sl.unpickedOptions.length ? ` *(not picked: ${sl.unpickedOptions.join(' / ')})*` : '';
        lines.push(`${sl.level - 1}. Lvl ${sl.level} [PICKED] **Picked: ${sl.matchedPerk}**${unpicked} — ${sl.note}`);
      } else {
        const alts = sl.alternatives && sl.alternatives.length ? ` *(alt: ${sl.alternatives.join(' / ')})*` : '';
        const status = sl.status === 'next' ? '[NEXT]' : '[ ]';
        lines.push(`${sl.level - 1}. Lvl ${sl.level} ${status} **${sl.primary}**${alts} — ${sl.note}`);
      }
    });
    lines.push('');
    lines.push(`- **Always Level:** ${chosen.build.statLeveling.always.join(', ')}`);
    lines.push(`- **Secondary / 3rd Roll:** ${chosen.build.statLeveling.secondary.join(', ')}`);
    lines.push(`- **Avoid:** ${chosen.build.statLeveling.avoid.join(', ')}`);
    return lines.join('\n');
  }

  window.BB_ENGINE = {
    STAT_KEYS,
    STAT_LABELS,
    GAIN_PER_LEVEL,
    projectStats,
    computePotential,
    evaluateBro,
    reconcilePerks,
    formatMarkdownReport
  };
})();
