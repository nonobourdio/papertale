import { BIOMES, BIOME_ORDER } from './biomes.js';

const PROGRESS_STORAGE_KEY = 'papertale_progression_v1';

/**
 * Unlockable origami planes available in the Paper Hangar shop.
 * Each plane has a distinct 3D fold silhouette, colorway, trail palette, and flight perks.
 */
export const PLANE_ORDER = ['classic', 'dart', 'glider', 'starlight'];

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

  glider: {
    id: 'glider',
    code: '03',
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

  starlight: {
    id: 'starlight',
    code: '04',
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
 * Upgrading lets the player glide further in a single run to unlock higher biomes.
 */
export const UPGRADE_ORDER = ['glide', 'speed', 'breeze', 'magnet'];

export const UPGRADES = {
  glide: {
    id: 'glide',
    name: 'Glide Wings',
    shortDesc: 'Lower sink rate, stronger thermals & less climb energy drain.',
    maxLevel: 5,
    costs: [8, 18, 36, 68, 120],
    formatBonus: (lvl) => (lvl === 0 ? 'Base lift' : `-${lvl * 12}% sink · +${lvl * 14}% thermal`),
  },
  speed: {
    id: 'speed',
    name: 'Paper Fold',
    shortDesc: 'Higher launch altitude & faster cruise speed to cover more meters.',
    maxLevel: 5,
    costs: [8, 18, 36, 68, 120],
    formatBonus: (lvl) => (lvl === 0 ? 'Base speed' : `+${(lvl * 2.2).toFixed(1)} spd · +${lvl * 3}m launch`),
  },
  breeze: {
    id: 'breeze',
    name: 'Breeze Tank',
    shortDesc: 'Longer boost, quicker recharge & bigger golden circle energy refills.',
    maxLevel: 5,
    costs: [10, 22, 44, 80, 140],
    formatBonus: (lvl) => (lvl === 0 ? 'Base tank' : `+${lvl * 18}% boost · +${lvl * 4}% ring energy`),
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
    // Reconcile biome unlocks in case bestMeters already exceeds a milestone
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

    return {
      coins: Math.max(0, Math.floor(Number(parsed.coins) || 0)),
      bestMeters,
      totalRuns: Math.max(0, Math.floor(Number(parsed.totalRuns) || 0)),
      totalRings: Math.max(0, Math.floor(Number(parsed.totalRings) || 0)),
      selectedBiome,
      unlockedBiomes,
      equippedPlane,
      ownedPlanes,
      upgrades,
    };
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

export function getUpgradeCost(upgradeId, currentLevel) {
  const def = UPGRADES[upgradeId];
  if (!def || currentLevel >= def.maxLevel) return null;
  return def.costs[currentLevel];
}

export function isBiomeUnlocked(progress, biomeId) {
  return progress.unlockedBiomes.includes(biomeId);
}

export function getNextLockedBiome(progress) {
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
 * Base (Lv 0 Classic) glides comfortably ~300-450m; upgrades & planes push runs to 2,500m+.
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

  // Flight energy: lets player steer upward; drains on climb & gently in flight; refilled by golden circles
  const energyEfficiency =
    1.0 + uGlide * 0.08 + uBreeze * 0.06 + plane.bonuses.glide * 0.25 + plane.bonuses.breeze * 0.2;
  const energyPassiveDrain = 0.028 / energyEfficiency;
  const energyDiveDrain = 0.01 / energyEfficiency;
  const energyUpInputDrain = 0.23 / energyEfficiency;
  const energyPitchHoldDrain = 0.12 / energyEfficiency;
  const energyBoostDrain = 0.04 / energyEfficiency;
  const ringEnergyRefill = Math.min(0.75, 0.48 + uBreeze * 0.04 + plane.bonuses.breeze * 0.18);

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
    energyPassiveDrain,
    energyDiveDrain,
    energyUpInputDrain,
    energyPitchHoldDrain,
    energyBoostDrain,
    ringEnergyRefill,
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
