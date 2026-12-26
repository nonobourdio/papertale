import * as THREE from 'three';

/**
 * Four distinct, vibrant storybook-pop biomes inspired by mesq.me's
 * cobalt-to-rose-to-indigo comic palette.
 * Smooth spatial noise transitions seamlessly between biomes as you glide.
 */

export const BIOME_ORDER = ['cobalt', 'sakura', 'mint', 'starlight'];

export const BIOMES = {
  cobalt: {
    id: 'cobalt',
    code: '01',
    name: 'Cobalt Meadow',
    subtitle: 'Sunlit hills, breezy windmills & candy clouds.',
    coinValue: 1,
    unlockMeters: 0,
    accentColor: '#1a6dff',
    skyZenith: new THREE.Color('#1a5cf0'),
    skyMid: new THREE.Color('#53b0ff'),
    skyHorizon: new THREE.Color('#b6e4ff'),
    horizonBlush: new THREE.Color('#ffb8dc'),
    sunColor: new THREE.Color('#fff5b8'),
    sunRingColor: new THREE.Color('#ffd23a'),
    sunDirection: new THREE.Vector3(0.52, 0.56, -0.64).normalize(),
    starVisibility: 0.0,
    fogColor: new THREE.Color('#a4d8ff'),
    fogDensity: 0.0029,
    sunLightColor: new THREE.Color('#fff8e6'),
    shadowTint: new THREE.Color('#4a4fa8'),
    halftoneTint: new THREE.Color('#1f56d9'),
    rimCyan: new THREE.Color('#62e3ff'),
    rimPink: new THREE.Color('#ff4fa6'),
    waterDeep: new THREE.Color('#1672e8'),
    waterShallow: new THREE.Color('#4ed8ff'),
    waterFoam: new THREE.Color('#fffdf6'),
    waterSpec: new THREE.Color('#ffffff'),
    cloudTop: new THREE.Color('#f7f4ff'),
    cloudBelly: new THREE.Color('#f2b3dd'),
    outlineColor: new THREE.Color('#1b1540'),
    windowGlow: new THREE.Color('#ffd23a'),
    windowEmissive: 0.55,
    // Terrain painterly stops
    terrainSand: new THREE.Color('#ffe89e'),
    terrainLow: new THREE.Color('#5ce085'),
    terrainMid: new THREE.Color('#7ee868'),
    terrainHigh: new THREE.Color('#a9ed6f'),
    terrainCliff: new THREE.Color('#8e94e8'),
    // Teleport anchor in world space where this biome dominates
    anchorX: 0,
    anchorZ: 0,
  },

  sakura: {
    id: 'sakura',
    code: '02',
    name: 'Sakura Canyon',
    subtitle: 'Blossom cliffs, warm coral skies & scarlet arches.',
    coinValue: 2,
    unlockMeters: 500,
    accentColor: '#ff4fa6',
    skyZenith: new THREE.Color('#7646d9'),
    skyMid: new THREE.Color('#eb7ec2'),
    skyHorizon: new THREE.Color('#ffd1a8'),
    horizonBlush: new THREE.Color('#ff66b2'),
    sunColor: new THREE.Color('#ffe8a3'),
    sunRingColor: new THREE.Color('#ff4fa6'),
    sunDirection: new THREE.Vector3(0.66, 0.34, -0.67).normalize(),
    starVisibility: 0.25,
    fogColor: new THREE.Color('#f7b5cc'),
    fogDensity: 0.0031,
    sunLightColor: new THREE.Color('#ffe8d6'),
    shadowTint: new THREE.Color('#753b8f'),
    halftoneTint: new THREE.Color('#b8338a'),
    rimCyan: new THREE.Color('#62e3ff'),
    rimPink: new THREE.Color('#ffd23a'),
    waterDeep: new THREE.Color('#2a88c8'),
    waterShallow: new THREE.Color('#7be8e6'),
    waterFoam: new THREE.Color('#fff6f0'),
    waterSpec: new THREE.Color('#ffe499'),
    cloudTop: new THREE.Color('#fff1f5'),
    cloudBelly: new THREE.Color('#e08ad4'),
    outlineColor: new THREE.Color('#26123d'),
    windowGlow: new THREE.Color('#ffd23a'),
    windowEmissive: 0.85,
    terrainSand: new THREE.Color('#ffd9b8'),
    terrainLow: new THREE.Color('#ff9ebb'),
    terrainMid: new THREE.Color('#ff829e'),
    terrainHigh: new THREE.Color('#ffb57a'),
    terrainCliff: new THREE.Color('#c76ab8'),
    anchorX: 520,
    anchorZ: -120,
  },

  mint: {
    id: 'mint',
    code: '03',
    name: 'Mint Archipelago',
    subtitle: 'Soda-turquoise lagoons, striped lighthouses & breeze isles.',
    coinValue: 5,
    unlockMeters: 1200,
    accentColor: '#00bfa6',
    skyZenith: new THREE.Color('#0082f0'),
    skyMid: new THREE.Color('#42d4ff'),
    skyHorizon: new THREE.Color('#d4fff2'),
    horizonBlush: new THREE.Color('#9effdf'),
    sunColor: new THREE.Color('#fffce0'),
    sunRingColor: new THREE.Color('#62e3ff'),
    sunDirection: new THREE.Vector3(-0.46, 0.64, -0.61).normalize(),
    starVisibility: 0.0,
    fogColor: new THREE.Color('#b0f2f0'),
    fogDensity: 0.0028,
    sunLightColor: new THREE.Color('#fffdf0'),
    shadowTint: new THREE.Color('#2a7a9e'),
    halftoneTint: new THREE.Color('#0c8db8'),
    rimCyan: new THREE.Color('#fffdf6'),
    rimPink: new THREE.Color('#ff4fa6'),
    waterDeep: new THREE.Color('#0098d4'),
    waterShallow: new THREE.Color('#5ef5e8'),
    waterFoam: new THREE.Color('#ffffff'),
    waterSpec: new THREE.Color('#fffce0'),
    cloudTop: new THREE.Color('#ffffff'),
    cloudBelly: new THREE.Color('#9be5ff'),
    outlineColor: new THREE.Color('#132347'),
    windowGlow: new THREE.Color('#ffd23a'),
    windowEmissive: 0.5,
    terrainSand: new THREE.Color('#fff0a6'),
    terrainLow: new THREE.Color('#4be3b5'),
    terrainMid: new THREE.Color('#6ef09c'),
    terrainHigh: new THREE.Color('#b3f57a'),
    terrainCliff: new THREE.Color('#6ac2db'),
    anchorX: -520,
    anchorZ: -120,
  },

  starlight: {
    id: 'starlight',
    code: '04',
    name: 'Starlight Indigo',
    subtitle: 'Cosmic twilight, glowing crystal spires & disco stars.',
    coinValue: 10,
    unlockMeters: 2400,
    accentColor: '#7c3ec9',
    skyZenith: new THREE.Color('#140d3b'),
    skyMid: new THREE.Color('#2e1c8a'),
    skyHorizon: new THREE.Color('#7c3ec9'),
    horizonBlush: new THREE.Color('#ff4fa6'),
    sunColor: new THREE.Color('#fff3b0'),
    sunRingColor: new THREE.Color('#62e3ff'),
    sunDirection: new THREE.Vector3(0.42, 0.44, -0.79).normalize(),
    starVisibility: 1.0,
    fogColor: new THREE.Color('#472894'),
    fogDensity: 0.0033,
    sunLightColor: new THREE.Color('#d6d4ff'),
    shadowTint: new THREE.Color('#1a1045'),
    halftoneTint: new THREE.Color('#62e3ff'),
    rimCyan: new THREE.Color('#62e3ff'),
    rimPink: new THREE.Color('#ff4fa6'),
    waterDeep: new THREE.Color('#1c1259'),
    waterShallow: new THREE.Color('#4c36b5'),
    waterFoam: new THREE.Color('#62e3ff'),
    waterSpec: new THREE.Color('#ff79c6'),
    cloudTop: new THREE.Color('#3b289c'),
    cloudBelly: new THREE.Color('#211363'),
    outlineColor: new THREE.Color('#0c0724'),
    windowGlow: new THREE.Color('#ffd23a'),
    windowEmissive: 1.75,
    terrainSand: new THREE.Color('#7a5be0'),
    terrainLow: new THREE.Color('#3e2d9c'),
    terrainMid: new THREE.Color('#5338b8'),
    terrainHigh: new THREE.Color('#7f46d4'),
    terrainCliff: new THREE.Color('#302070'),
    anchorX: 0,
    anchorZ: -640,
  },
};

/**
 * Active locked biome for dedicated biome runs selected from the Home Menu.
 * When set, the entire procedural world renders purely in that biome so its
 * scenery, topography, landmarks, and coin-per-ring rate stay consistent.
 */
let lockedBiomeId = 'cobalt';

export function setLockedBiome(biomeId) {
  lockedBiomeId = BIOMES[biomeId] ? biomeId : null;
}

export function getLockedBiome() {
  return lockedBiomeId;
}

/**
 * Smooth spatial biome weight calculator.
 * Returns a reusable weights object `{ cobalt, sakura, mint, starlight, dominant }`.
 */
const _weightsScratch = {
  cobalt: 1,
  sakura: 0,
  mint: 0,
  starlight: 0,
  dominant: 'cobalt',
};

export function sampleBiomeWeights(x, z, out = _weightsScratch) {
  if (lockedBiomeId) {
    out.cobalt = lockedBiomeId === 'cobalt' ? 1 : 0;
    out.sakura = lockedBiomeId === 'sakura' ? 1 : 0;
    out.mint = lockedBiomeId === 'mint' ? 1 : 0;
    out.starlight = lockedBiomeId === 'starlight' ? 1 : 0;
    out.dominant = lockedBiomeId;
    return out;
  }

  // Organic domain warp so biome borders curve playfully like painted map regions
  const wx = x + Math.sin(z * 0.0031 + 0.7) * 95 + Math.cos(x * 0.0022) * 55;
  const wz = z + Math.cos(x * 0.0029 - 0.5) * 95 + Math.sin(z * 0.0024) * 55;

  // Periodic smooth axes creating rich tiled quadrants (~620 units per biome region)
  const u = Math.sin(wx * 0.00305); // -1 (west=mint) .. 0 (center) .. +1 (east=sakura)
  const v = Math.cos(wz * 0.0049);  // +1 (z≈0 cobalt) .. -1 (z≈-640 starlight)

  // Compute raw affinity scores centered nicely around each biome's anchor
  const sCobalt = Math.max(0.001, (v + 0.65) * (1.0 - Math.abs(u) * 0.72));
  const sStarlight = Math.max(0.001, (-v + 0.55) * (1.0 - Math.abs(u) * 0.45));
  const sSakura = Math.max(0.001, u + 0.28);
  const sMint = Math.max(0.001, -u + 0.28);

  // Sharpen softly with power 3.2 so biomes feel distinct inside their heartlands
  // while still blending smoothly over ~120-unit borders
  const p = 3.2;
  const wC = Math.pow(sCobalt, p);
  const wS = Math.pow(sSakura, p);
  const wM = Math.pow(sMint, p);
  const wN = Math.pow(sStarlight, p);
  const sum = wC + wS + wM + wN;

  out.cobalt = wC / sum;
  out.sakura = wS / sum;
  out.mint = wM / sum;
  out.starlight = wN / sum;

  let dom = 'cobalt';
  let best = out.cobalt;
  if (out.sakura > best) {
    best = out.sakura;
    dom = 'sakura';
  }
  if (out.mint > best) {
    best = out.mint;
    dom = 'mint';
  }
  if (out.starlight > best) {
    dom = 'starlight';
  }
  out.dominant = dom;

  return out;
}

export function createAtmosphereState(initialId = 'cobalt') {
  const b = BIOMES[initialId] || BIOMES.cobalt;
  return {
    skyZenith: b.skyZenith.clone(),
    skyMid: b.skyMid.clone(),
    skyHorizon: b.skyHorizon.clone(),
    horizonBlush: b.horizonBlush.clone(),
    sunColor: b.sunColor.clone(),
    sunRingColor: b.sunRingColor.clone(),
    sunDirection: b.sunDirection.clone(),
    starVisibility: b.starVisibility,
    fogColor: b.fogColor.clone(),
    fogDensity: b.fogDensity,
    sunLightColor: b.sunLightColor.clone(),
    shadowTint: b.shadowTint.clone(),
    halftoneTint: b.halftoneTint.clone(),
    rimCyan: b.rimCyan.clone(),
    rimPink: b.rimPink.clone(),
    waterDeep: b.waterDeep.clone(),
    waterShallow: b.waterShallow.clone(),
    waterFoam: b.waterFoam.clone(),
    waterSpec: b.waterSpec.clone(),
    cloudTop: b.cloudTop.clone(),
    cloudBelly: b.cloudBelly.clone(),
    outlineColor: b.outlineColor.clone(),
    windowGlow: b.windowGlow.clone(),
    windowEmissive: b.windowEmissive,
  };
}

const _tmpColor = new THREE.Color();
const _tmpVec = new THREE.Vector3();

function blendFourColors(out, key, weights) {
  const bC = BIOMES.cobalt[key];
  const bS = BIOMES.sakura[key];
  const bM = BIOMES.mint[key];
  const bN = BIOMES.starlight[key];
  out.r = bC.r * weights.cobalt + bS.r * weights.sakura + bM.r * weights.mint + bN.r * weights.starlight;
  out.g = bC.g * weights.cobalt + bS.g * weights.sakura + bM.g * weights.mint + bN.g * weights.starlight;
  out.b = bC.b * weights.cobalt + bS.b * weights.sakura + bM.b * weights.mint + bN.b * weights.starlight;
  return out;
}

/**
 * Smoothly blends current atmosphere toward weighted biome mix (+ optional event mood override).
 */
export function updateAtmosphereFromWeights(current, weights, alpha, eventMood = null) {
  // Fast O(1) exit when locked to a single biome with no event mood and already snapped
  if (lockedBiomeId && !eventMood) {
    if (current._convergedBiome === lockedBiomeId) return;
    if (alpha >= 0.999) {
      const b = BIOMES[lockedBiomeId];
      current.skyZenith.copy(b.skyZenith);
      current.skyMid.copy(b.skyMid);
      current.skyHorizon.copy(b.skyHorizon);
      current.horizonBlush.copy(b.horizonBlush);
      current.sunColor.copy(b.sunColor);
      current.sunRingColor.copy(b.sunRingColor);
      current.fogColor.copy(b.fogColor);
      current.sunLightColor.copy(b.sunLightColor);
      current.shadowTint.copy(b.shadowTint);
      current.halftoneTint.copy(b.halftoneTint);
      current.rimCyan.copy(b.rimCyan);
      current.rimPink.copy(b.rimPink);
      current.waterDeep.copy(b.waterDeep);
      current.waterShallow.copy(b.waterShallow);
      current.waterFoam.copy(b.waterFoam);
      current.waterSpec.copy(b.waterSpec);
      current.cloudTop.copy(b.cloudTop);
      current.cloudBelly.copy(b.cloudBelly);
      current.outlineColor.copy(b.outlineColor);
      current.windowGlow.copy(b.windowGlow);
      current.sunDirection.copy(b.sunDirection);
      current.starVisibility = b.starVisibility;
      current.fogDensity = b.fogDensity;
      current.windowEmissive = b.windowEmissive;
      current._convergedBiome = lockedBiomeId;
      return;
    }
  }
  current._convergedBiome = null;

  const stepColor = (key) => {
    blendFourColors(_tmpColor, key, weights);
    if (eventMood && eventMood[key]) {
      _tmpColor.lerp(eventMood[key], eventMood.strength || 0);
    }
    current[key].lerp(_tmpColor, alpha);
  };

  stepColor('skyZenith');
  stepColor('skyMid');
  stepColor('skyHorizon');
  stepColor('horizonBlush');
  stepColor('sunColor');
  stepColor('sunRingColor');
  stepColor('fogColor');
  stepColor('sunLightColor');
  stepColor('shadowTint');
  stepColor('halftoneTint');
  stepColor('rimCyan');
  stepColor('rimPink');
  stepColor('waterDeep');
  stepColor('waterShallow');
  stepColor('waterFoam');
  stepColor('waterSpec');
  stepColor('cloudTop');
  stepColor('cloudBelly');
  stepColor('outlineColor');
  stepColor('windowGlow');

  // Sun direction blend
  _tmpVec
    .set(0, 0, 0)
    .addScaledVector(BIOMES.cobalt.sunDirection, weights.cobalt)
    .addScaledVector(BIOMES.sakura.sunDirection, weights.sakura)
    .addScaledVector(BIOMES.mint.sunDirection, weights.mint)
    .addScaledVector(BIOMES.starlight.sunDirection, weights.starlight)
    .normalize();
  current.sunDirection.lerp(_tmpVec, alpha).normalize();

  const targetStars =
    BIOMES.cobalt.starVisibility * weights.cobalt +
    BIOMES.sakura.starVisibility * weights.sakura +
    BIOMES.mint.starVisibility * weights.mint +
    BIOMES.starlight.starVisibility * weights.starlight +
    (eventMood && eventMood.starBoost ? eventMood.starBoost * (eventMood.strength || 0) : 0);
  current.starVisibility += (Math.min(1, targetStars) - current.starVisibility) * alpha;

  const targetFog =
    BIOMES.cobalt.fogDensity * weights.cobalt +
    BIOMES.sakura.fogDensity * weights.sakura +
    BIOMES.mint.fogDensity * weights.mint +
    BIOMES.starlight.fogDensity * weights.starlight;
  current.fogDensity += (targetFog - current.fogDensity) * alpha;

  const targetWin =
    BIOMES.cobalt.windowEmissive * weights.cobalt +
    BIOMES.sakura.windowEmissive * weights.sakura +
    BIOMES.mint.windowEmissive * weights.mint +
    BIOMES.starlight.windowEmissive * weights.starlight +
    (eventMood && eventMood.windowBoost ? eventMood.windowBoost * (eventMood.strength || 0) : 0);
  current.windowEmissive += (targetWin - current.windowEmissive) * alpha;
}
