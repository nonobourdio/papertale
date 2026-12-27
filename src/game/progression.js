import { BIOMES, BIOME_ORDER } from './biomes.js';
import { LEVELS, LEVEL_MAP, getNextLevel } from './levels.js';

const PROGRESS_STORAGE_KEY = 'papertale_progression_v1';

/**
 * Unlockable origami planes available in the Paper Hangar shop.
 * Each plane has a distinct 3D fold silhouette, colorway, trail palette, and flight perks.
 */
export const PLANE_ORDER = ['classic', 'dart', 'crane', 'glider', 'comet', 'starlight'];

export const PLANES = {
  classic: {
    id: 'classic',
    code: '01',
    name: 'Classic Fold',
    tagline: 'Crisp cotton paper fold. Balanced starter glider.',
    cost: 0,
    shape: 'classic',
    colors: {
      wing: '#fffdf6',
      keel: '#e8e0ff',
      leftStripe: '#ff4fa6',
      rightStripe: '#62e3ff',
      nose: '#ffd23a',
      ink: '#1b1540',
      trailCore: '#fffdf6',
      trailLeft: '#62e3ff',
      trailRight: '#ff4fa6',
    },
    bonuses: {
      speed: 0,
      glide: 0,
      breeze: 0,
      handling: 0,
      coinBonus: 0,
    },
    statBadges: ['BALANCED', 'STARTER'],
  },

  dart: {
    id: 'dart',
    code: '02',
    name: 'Sakura Dart',
    tagline: 'Sleek needle delta fold with swift cruise speed & sharp agility.',
    cost: 35,
    shape: 'dart',
    colors: {
      wing: '#ffe8f2',
      keel: '#f4bdd8',
      leftStripe: '#ff2f8e',
      rightStripe: '#ffd23a',
      nose: '#ff4fa6',
      ink: '#26123d',
      trailCore: '#fff6fa',
      trailLeft: '#ff4fa6',
      trailRight: '#ffd23a',
    },
    bonuses: {
      speed: 3.5,
      glide: 0.14,
      breeze: 0.12,
      handling: 0.18,
      coinBonus: 0,
    },
    statBadges: ['+SPEED', '+AGILITY'],
  },

  crane: {
    id: 'crane',
    code: '03',
    name: 'Festival Crane',
    tagline: 'Graceful gull-wing origami crane with high-crest balance & buoyant glide.',
    cost: 75,
    shape: 'crane',
    colors: {
      wing: '#fff7e0',
      keel: '#ffe099',
      leftStripe: '#ff5964',
      rightStripe: '#1a6dff',
      nose: '#ff4fa6',
      ink: '#1b1540',
      trailCore: '#fffdf6',
      trailLeft: '#ffd23a',
      trailRight: '#ff5964',
    },
    bonuses: {
      speed: 2.6,
      glide: 0.26,
      breeze: 0.2,
      handling: 0.22,
      coinBonus: 0,
    },
    statBadges: ['+GLIDE', '++HANDLING'],
  },

  glider: {
    id: 'glider',
    code: '04',
    name: 'Mint Albatross',
    tagline: 'Wide soaring wings cut sink rate & lift higher in thermals.',
    cost: 110,
    shape: 'glider',
    colors: {
      wing: '#eafffa',
      keel: '#b2f0e6',
      leftStripe: '#00bfa6',
      rightStripe: '#62e3ff',
      nose: '#ffd23a',
      ink: '#132347',
      trailCore: '#ffffff',
      trailLeft: '#00e5c3',
      trailRight: '#62e3ff',
    },
    bonuses: {
      speed: 2.0,
      glide: 0.34,
      breeze: 0.24,
      handling: 0.1,
      coinBonus: 0,
    },
    statBadges: ['++GLIDE', '+THERMALS'],
  },

  comet: {
    id: 'comet',
    code: '05',
    name: 'Comet Canard',
    tagline: 'Twin-canard supersonic fold built for lightning dives & rapid boost tanks.',
    cost: 185,
    shape: 'comet',
    colors: {
      wing: '#1f63f2',
      keel: '#133b9e',
      leftStripe: '#ffd23a',
      rightStripe: '#62e3ff',
      nose: '#ff4fa6',
      ink: '#fffdf6',
      trailCore: '#62e3ff',
      trailLeft: '#ffd23a',
      trailRight: '#ff4fa6',
    },
    bonuses: {
      speed: 4.6,
      glide: 0.30,
      breeze: 0.34,
      handling: 0.24,
      coinBonus: 0,
    },
    statBadges: ['++SPEED', '++BOOST'],
  },

  starlight: {
    id: 'starlight',
    code: '06',
    name: 'Starlight Nova',
    tagline: 'Twin-tail cosmic fold. Elite reach +1 bonus coin on every ring!',
    cost: 280,
    shape: 'nova',
    colors: {
      wing: '#2c1d70',
      keel: '#1a1045',
      leftStripe: '#62e3ff',
      rightStripe: '#ff4fa6',
      nose: '#ffd23a',
      ink: '#62e3ff',
      trailCore: '#ffd23a',
      trailLeft: '#62e3ff',
      trailRight: '#ff4fa6',
    },
    bonuses: {
      speed: 5.0,
      glide: 0.42,
      breeze: 0.38,
      handling: 0.24,
      coinBonus: 1,
    },
    statBadges: ['++DISTANCE', '+1 COIN/RING'],
  },
};

/**
 * Persistent stat upgrades available in the shop.
 * Upgrading makes clearing harder levels & earning 3 stars much smoother.
 */
export const UPGRADE_ORDER = ['glide', 'speed', 'breeze', 'magnet'];

export const UPGRADES = {
  glide: {
    id: 'glide',
    name: 'Glide Wings',
    shortDesc: 'Lower sink rate & stronger thermal lift so every run flies further.',
    maxLevel: 5,
    costs: [8, 18, 36, 68, 120],
    formatBonus: (lvl) => (lvl === 0 ? 'Base lift' : `-${lvl * 12}% sink · +${lvl * 14}% thermal`),
  },
  speed: {
    id: 'speed',
    name: 'Paper Fold',
    shortDesc: 'Higher launch altitude & faster cruise speed through every course.',
    maxLevel: 5,
    costs: [8, 18, 36, 68, 120],
    formatBonus: (lvl) => (lvl === 0 ? 'Base speed' : `+${(lvl * 2.2).toFixed(1)} spd · +${lvl * 3}m launch`),
  },
  breeze: {
    id: 'breeze',
    name: 'Breeze Tank',
    shortDesc: 'Longer boost duration, stronger climb thrust & quicker recharge.',
    maxLevel: 5,
    costs: [10, 22, 44, 80, 140],
    formatBonus: (lvl) => (lvl === 0 ? 'Base tank' : `+${lvl * 18}% boost · +${lvl * 16}% regen`),
  },
  magnet: {
    id: 'magnet',
    name: 'Ring Magnet',
    shortDesc: 'Wider circle capture radius to snag coins at high speed.',
    maxLevel: 5,
    costs: [12, 26, 52, 95, 165],
    formatBonus: (lvl) => (lvl === 0 ? '6.0m radius' : `${(6.0 + lvl * 0.85).toFixed(1)}m ring catch`),
  },
};

export function createDefaultProgress() {
  return {
    coins: 0,
    bestMeters: 0,
    totalRuns: 0,
    totalRings: 0,
    playMode: 'level', // 'level' | 'endless'
    selectedLevelId: LEVELS[0].id,
    highestUnlockedLevel: 1,
    unlockAllPreview: false,
    levelStats: {},
    selectedBiome: 'cobalt',
    unlockedBiomes: ['cobalt'],
    equippedPlane: 'classic',
    ownedPlanes: ['classic'],
    upgrades: {
      glide: 0,
      speed: 0,
      breeze: 0,
      magnet: 0,
    },
  };
}

export function isLevelUnlocked(progress, level) {
  if (!level) return false;
  if (progress.unlockAllPreview) return true;
  return level.number <= (progress.highestUnlockedLevel || 1);
}

export function getLevelRecord(progress, levelId) {
  const rec = progress.levelStats && progress.levelStats[levelId];
  return (
    rec || {
      completed: false,
      stars: 0,
      bestRings: 0,
      bestRollCatches: 0,
      attempts: 0,
    }
  );
}

export function getTotalStars(progress) {
  let sum = 0;
  if (!progress.levelStats) return 0;
  for (const lvl of LEVELS) {
    const rec = progress.levelStats[lvl.id];
    if (rec && rec.stars) sum += Math.min(3, Math.max(0, rec.stars));
  }
  return sum;
}

export function getMaxStars() {
  return LEVELS.length * 3;
}

export function getCompletedLevelCount(progress) {
  let count = 0;
  if (!progress.levelStats) return 0;
  for (const lvl of LEVELS) {
    if (progress.levelStats[lvl.id]?.completed) count++;
  }
  return count;
}

export function syncBiomesFromLevels(progress) {
  const newlyUnlocked = [];
  for (const lvl of LEVELS) {
    if (lvl.number <= (progress.highestUnlockedLevel || 1)) {
      if (BIOMES[lvl.biome] && !progress.unlockedBiomes.includes(lvl.biome)) {
        progress.unlockedBiomes.push(lvl.biome);
        newlyUnlocked.push(BIOMES[lvl.biome]);
      }
    }
  }
  return newlyUnlocked;
}

export function loadProgress() {
  const def = createDefaultProgress();
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw);

    const unlockedBiomes = Array.isArray(parsed.unlockedBiomes)
      ? Array.from(new Set(['cobalt', ...parsed.unlockedBiomes.filter((id) => Boolean(BIOMES[id]))]))
      : ['cobalt'];

    const bestMeters = Math.max(0, Math.floor(Number(parsed.bestMeters) || 0));
    for (const id of BIOME_ORDER) {
      if (bestMeters >= BIOMES[id].unlockMeters && !unlockedBiomes.includes(id)) {
        unlockedBiomes.push(id);
      }
    }

    const ownedPlanes = Array.isArray(parsed.ownedPlanes)
      ? Array.from(new Set(['classic', ...parsed.ownedPlanes.filter((id) => Boolean(PLANES[id]))]))
      : ['classic'];

    const selectedBiome =
      BIOMES[parsed.selectedBiome] && unlockedBiomes.includes(parsed.selectedBiome)
        ? parsed.selectedBiome
        : 'cobalt';

    const equippedPlane =
      PLANES[parsed.equippedPlane] && ownedPlanes.includes(parsed.equippedPlane)
        ? parsed.equippedPlane
        : 'classic';

    const upgrades = { ...def.upgrades };
    if (parsed.upgrades && typeof parsed.upgrades === 'object') {
      for (const id of UPGRADE_ORDER) {
        const val = Math.floor(Number(parsed.upgrades[id]) || 0);
        upgrades[id] = Math.max(0, Math.min(UPGRADES[id].maxLevel, val));
      }
    }

    // Sanitize level campaign stats
    const levelStats = {};
    let highestUnlockedLevel = Math.max(
      1,
      Math.min(LEVELS.length, Math.floor(Number(parsed.highestUnlockedLevel) || 1))
    );
    if (parsed.levelStats && typeof parsed.levelStats === 'object') {
      for (const lvl of LEVELS) {
        const rawRec = parsed.levelStats[lvl.id];
        if (!rawRec || typeof rawRec !== 'object') continue;
        const completed = Boolean(rawRec.completed);
        const stars = completed ? Math.max(1, Math.min(3, Math.floor(Number(rawRec.stars) || 1))) : 0;
        levelStats[lvl.id] = {
          completed,
          stars,
          bestRings: Math.max(0, Math.floor(Number(rawRec.bestRings) || 0)),
          bestRollCatches: Math.max(0, Math.floor(Number(rawRec.bestRollCatches) || 0)),
          attempts: Math.max(0, Math.floor(Number(rawRec.attempts) || 0)),
        };
        if (completed && lvl.number + 1 > highestUnlockedLevel) {
          highestUnlockedLevel = Math.min(LEVELS.length, lvl.number + 1);
        }
      }
    }

    const unlockAllPreview = Boolean(parsed.unlockAllPreview);
    const candidateLevel = LEVEL_MAP[parsed.selectedLevelId];
    const selectedLevelId =
      candidateLevel && (unlockAllPreview || candidateLevel.number <= highestUnlockedLevel)
        ? candidateLevel.id
        : LEVELS[0].id;

    const progress = {
      coins: Math.max(0, Math.floor(Number(parsed.coins) || 0)),
      bestMeters,
      totalRuns: Math.max(0, Math.floor(Number(parsed.totalRuns) || 0)),
      totalRings: Math.max(0, Math.floor(Number(parsed.totalRings) || 0)),
      playMode: parsed.playMode === 'endless' ? 'endless' : 'level',
      selectedLevelId,
      highestUnlockedLevel,
      unlockAllPreview,
      levelStats,
      selectedBiome,
      unlockedBiomes,
      equippedPlane,
      ownedPlanes,
      upgrades,
    };

    syncBiomesFromLevels(progress);
    return progress;
  } catch {
    return def;
  }
}

export function saveProgress(progress) {
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

/**
 * Records a successful level clear, awards first-clear & new-star bonus coins,
 * unlocks the next level & its biome, and returns reward details for the Victory UI.
 */
export function recordLevelCompletion(progress, level, stats, starResult) {
  const prev = getLevelRecord(progress, level.id);
  const isFirstClear = !prev.completed;
  const prevStars = prev.stars || 0;
  const newStars = Math.max(prevStars, starResult.stars);
  const starsGained = Math.max(0, newStars - prevStars);

  const firstClearBonus = isFirstClear ? level.clearReward : 0;
  const starBonus = starsGained * level.starReward;
  const totalBonusCoins = firstClearBonus + starBonus;

  progress.levelStats[level.id] = {
    completed: true,
    stars: newStars,
    bestRings: Math.max(prev.bestRings || 0, stats.rings),
    bestRollCatches: Math.max(prev.bestRollCatches || 0, stats.rollCatches),
    attempts: (prev.attempts || 0) + 1,
  };

  progress.coins += totalBonusCoins;

  const nextLevel = getNextLevel(level.id);
  let unlockedNextLevel = null;
  if (nextLevel && nextLevel.number > (progress.highestUnlockedLevel || 1)) {
    progress.highestUnlockedLevel = nextLevel.number;
    unlockedNextLevel = nextLevel;
  }

  const unlockedBiomes = syncBiomesFromLevels(progress);

  return {
    isFirstClear,
    prevStars,
    earnedStars: starResult.stars,
    bestStars: newStars,
    starsGained,
    firstClearBonus,
    starBonus,
    totalBonusCoins,
    unlockedNextLevel,
    unlockedBiomes,
  };
}

export function getUpgradeCost(upgradeId, currentLevel) {
  const def = UPGRADES[upgradeId];
  if (!def || currentLevel >= def.maxLevel) return null;
  return def.costs[currentLevel];
}

export function isBiomeUnlocked(progress, biomeId) {
  return Boolean(progress.unlockAllPreview) || progress.unlockedBiomes.includes(biomeId);
}

export function getNextLockedBiome(progress) {
  if (progress.unlockAllPreview) return null;
  for (const id of BIOME_ORDER) {
    if (!progress.unlockedBiomes.includes(id)) {
      return BIOMES[id];
    }
  }
  return null;
}

/**
 * Checks if current single-run meters unlocks any locked biomes.
 * Mutates progress.unlockedBiomes and returns an array of newly unlocked biome defs.
 */
export function checkBiomeUnlocksForMeters(meters, progress) {
  const newlyUnlocked = [];
  for (const id of BIOME_ORDER) {
    const b = BIOMES[id];
    if (!progress.unlockedBiomes.includes(id) && meters >= b.unlockMeters) {
      progress.unlockedBiomes.push(id);
      newlyUnlocked.push(b);
    }
  }
  return newlyUnlocked;
}

/**
 * Computes live physics & collection stats from equipped plane + upgrade levels.
 */
export function computeFlightStats(progress) {
  const plane = PLANES[progress.equippedPlane] || PLANES.classic;
  const uGlide = progress.upgrades.glide || 0;
  const uSpeed = progress.upgrades.speed || 0;
  const uBreeze = progress.upgrades.breeze || 0;
  const uMagnet = progress.upgrades.magnet || 0;

  // Glide efficiency reduces sink smoothly from 2.15 m/s down to ~0.48 m/s at max build
  const glideFactor = Math.min(0.78, uGlide * 0.115 + plane.bonuses.glide * 0.55);
  const sinkRate = 2.15 * (1.0 - glideFactor);
  const thermalLiftMul = 1.0 + uGlide * 0.14 + plane.bonuses.glide * 0.45;

  const cruiseSpeed = 24.5 + uSpeed * 2.2 + plane.bonuses.speed;
  const maxSpeed = 48.0 + uSpeed * 3.0 + plane.bonuses.speed * 1.4;
  const launchHeight = 25.0 + uSpeed * 3.0 + uGlide * 1.5;
  const launchSpeed = cruiseSpeed + 3.0;

  // Boost drain slows down & thrust/lift/regen scale up with Breeze Tank + plane bonus
  const breezeBonus = uBreeze * 0.16 + plane.bonuses.breeze;
  const boostDrainRate = 0.42 / (1.0 + breezeBonus);
  const boostRegenRate = 0.068 * (1.0 + uBreeze * 0.16 + plane.bonuses.breeze * 0.7);
  const boostThrust = 16.5 + uBreeze * 2.0 + plane.bonuses.speed * 0.6;
  const boostLift = 3.6 + uBreeze * 0.85 + plane.bonuses.glide * 2.0;

  const ringSurgeSpeed = 5.5 + uSpeed * 0.6;
  const ringBreezeRefill = 0.28 + uBreeze * 0.045;

  const handlingMul = 1.0 + plane.bonuses.handling;
  const ringCatchRadius = 6.0 + uMagnet * 0.85;

  return {
    planeId: plane.id,
    cruiseSpeed,
    maxSpeed,
    minSpeed: 15.5,
    launchHeight,
    launchSpeed,
    sinkRate,
    thermalLiftMul,
    boostDrainRate,
    boostRegenRate,
    boostThrust,
    boostLift,
    ringSurgeSpeed,
    ringBreezeRefill,
    handlingMul,
    ringCatchRadius,
    bonusCoinsPerRing: plane.bonuses.coinBonus || 0,
  };
}

export function canAffordAnyShopItem(progress) {
  for (const id of UPGRADE_ORDER) {
    const cost = getUpgradeCost(id, progress.upgrades[id] || 0);
    if (cost !== null && progress.coins >= cost) return true;
  }
  for (const id of PLANE_ORDER) {
    if (!progress.ownedPlanes.includes(id) && progress.coins >= PLANES[id].cost) {
      return true;
    }
  }
  return false;
}
