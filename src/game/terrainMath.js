import * as THREE from 'three';
import { BIOMES, getLockedBiome, sampleBiomeWeights } from './biomes.js';

export const WATER_LEVEL = 0.0;
export const CHUNK_SIZE = 200;

/**
 * Deterministic 2D hash returning a float in [0, 1).
 */
export function hash2D(ix, iz, salt = 0) {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(salt, 1442695041);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  n = (n ^ (n >>> 16)) >>> 0;
  return n / 4294967296;
}

export function getRiverCenterX(z) {
  return (
    Math.sin(z * 0.0062) * 46.0 +
    Math.sin(z * 0.0148 + 1.4) * 16.0 +
    Math.cos(z * 0.0026 - 0.5) * 26.0
  );
}

export function getRiverHalfWidth(z) {
  return 17.0 + Math.sin(z * 0.011 + 0.8) * 4.5;
}

function smoothstep(edge0, edge1, x) {
  const t = x <= edge0 ? 0 : x >= edge1 ? 1 : (x - edge0) / (edge1 - edge0);
  return t * t * (3 - 2 * t);
}

const _biomeW = { cobalt: 1, sakura: 0, mint: 0, starlight: 0, dominant: 'cobalt' };

function applyRiverCarve(x, z, h, detail, mintWeight) {
  const riverX = getRiverCenterX(z);
  const distRiver = Math.abs(x - riverX);
  const halfW = getRiverHalfWidth(z);
  const landRiverFactor = 1.0 - mintWeight * 0.7;

  // Fast skip when safely outside the river valley corridor (saves 2 smoothsteps + sin!)
  const valleyOuter = halfW + 56.0;
  if (distRiver >= valleyOuter) return h;

  const valleyBlend = smoothstep(halfW * 0.75, valleyOuter, distRiver);
  const channelBlend = smoothstep(halfW * 0.45, halfW * 1.55, distRiver);

  const meadowElevation = 3.2 + detail * 0.35 + Math.sin(z * 0.018) * 0.8;
  const withValley = meadowElevation * (1.0 - valleyBlend) + h * valleyBlend;
  const withChannel = -3.8 * (1.0 - channelBlend) + withValley * channelBlend;

  return h * (1.0 - landRiverFactor) + withChannel * landRiverFactor;
}

/**
 * Continuous analytic height function sculpted uniquely per biome:
 * - Cobalt Meadow: gentle rolling pastoral hills & winding river valley
 * - Sakura Canyon: playful terraced mesa plateaus & scenic blossom ridges
 * - Mint Archipelago: wide sparkling turquoise lagoons & sandy atoll islands
 * - Starlight Indigo: sweeping cosmic ridges & tranquil star-mirror lakes
 */
export function getTerrainHeight(x, z) {
  const locked = getLockedBiome();
  const detail = Math.sin(x * 0.048 + z * 0.031) * 1.35 + Math.cos(x * 0.037 - z * 0.052) * 1.05;

  if (locked === 'cobalt') {
    const swell1 = Math.sin(x * 0.0085 + 0.3) * Math.cos(z * 0.008 - 0.2) * 15.5;
    const swell2 = Math.sin((x * 0.72 + z * 0.69) * 0.0145 + 1.1) * 9.0;
    const swell3 = Math.cos((x * 0.58 - z * 0.81) * 0.022 - 0.7) * 5.0;
    const macro = Math.sin(x * 0.0034 - 0.6) * Math.sin(z * 0.0031 + 0.4) * 13.0;
    let h = 12.0 + swell1 + swell2 + swell3 + detail + macro * 0.85;
    if (h > 23.0) h = 23.0 + (h - 23.0) * 0.72;
    return applyRiverCarve(x, z, h, detail, 0);
  }

  if (locked === 'sakura') {
    const swell1 = Math.sin(x * 0.0085 + 0.3) * Math.cos(z * 0.008 - 0.2) * 15.5;
    const swell2 = Math.sin((x * 0.72 + z * 0.69) * 0.0145 + 1.1) * 9.0;
    const macro = Math.sin(x * 0.0034 - 0.6) * Math.sin(z * 0.0031 + 0.4) * 13.0;
    const rawSakura = 15.0 + swell1 * 1.15 + swell2 * 1.1 + macro * 0.9;
    const stepUnit = 8.5;
    const terracePhase = rawSakura / stepUnit;
    const floorPhase = Math.floor(terracePhase);
    const terraced = (floorPhase + smoothstep(0.22, 0.78, terracePhase - floorPhase)) * stepUnit;
    const h = terraced * 0.62 + rawSakura * 0.38 + detail * 0.6;
    return applyRiverCarve(x, z, h, detail, 0);
  }

  if (locked === 'mint') {
    const swell3 = Math.cos((x * 0.58 - z * 0.81) * 0.022 - 0.7) * 5.0;
    const islandField =
      Math.sin(x * 0.0155 + 0.8) * Math.cos(z * 0.0145 - 0.6) + Math.sin((x - z) * 0.009) * 0.45;
    const h = -4.5 + smoothstep(-0.35, 0.65, islandField) * 21.0 + swell3 * 0.55 + detail * 0.55;
    return applyRiverCarve(x, z, h, detail, 1);
  }

  if (locked === 'starlight') {
    const swell2 = Math.sin((x * 0.72 + z * 0.69) * 0.0145 + 1.1) * 9.0;
    const ridge = (1.0 - Math.abs(Math.sin(x * 0.0092 + z * 0.0074))) * 24.0;
    const h = -1.5 + ridge + swell2 * 0.75 + detail * 0.85;
    return applyRiverCarve(x, z, h, detail, 0);
  }

  // Unlocked / multi-biome blend mode (only computes biomes with non-zero weight)
  sampleBiomeWeights(x, z, _biomeW);

  const wC = _biomeW.cobalt;
  const wS = _biomeW.sakura;
  const wM = _biomeW.mint;
  const wN = _biomeW.starlight;

  const needSwell1 = wC > 1e-4 || wS > 1e-4;
  const needSwell2 = wC > 1e-4 || wS > 1e-4 || wN > 1e-4;
  const needSwell3 = wC > 1e-4 || wM > 1e-4;

  const swell1 = needSwell1 ? Math.sin(x * 0.0085 + 0.3) * Math.cos(z * 0.008 - 0.2) * 15.5 : 0;
  const swell2 = needSwell2 ? Math.sin((x * 0.72 + z * 0.69) * 0.0145 + 1.1) * 9.0 : 0;
  const swell3 = needSwell3 ? Math.cos((x * 0.58 - z * 0.81) * 0.022 - 0.7) * 5.0 : 0;
  const macro = needSwell1 ? Math.sin(x * 0.0034 - 0.6) * Math.sin(z * 0.0031 + 0.4) * 13.0 : 0;

  let h = 0;
  if (wC > 1e-4) {
    let hCobalt = 12.0 + swell1 + swell2 + swell3 + detail + macro * 0.85;
    if (hCobalt > 23.0) hCobalt = 23.0 + (hCobalt - 23.0) * 0.72;
    h += hCobalt * wC;
  }
  if (wS > 1e-4) {
    const rawSakura = 15.0 + swell1 * 1.15 + swell2 * 1.1 + macro * 0.9;
    const stepUnit = 8.5;
    const terracePhase = rawSakura / stepUnit;
    const floorPhase = Math.floor(terracePhase);
    const terraced = (floorPhase + smoothstep(0.22, 0.78, terracePhase - floorPhase)) * stepUnit;
    h += (terraced * 0.62 + rawSakura * 0.38 + detail * 0.6) * wS;
  }
  if (wM > 1e-4) {
    const islandField =
      Math.sin(x * 0.0155 + 0.8) * Math.cos(z * 0.0145 - 0.6) + Math.sin((x - z) * 0.009) * 0.45;
    h += (-4.5 + smoothstep(-0.35, 0.65, islandField) * 21.0 + swell3 * 0.55 + detail * 0.55) * wM;
  }
  if (wN > 1e-4) {
    const ridge = (1.0 - Math.abs(Math.sin(x * 0.0092 + z * 0.0074))) * 24.0;
    h += (-1.5 + ridge + swell2 * 0.75 + detail * 0.85) * wN;
  }

  return applyRiverCarve(x, z, h, detail, wM);
}

/**
 * Seamless analytic-equivalent central-difference normal across chunk boundaries.
 */
export function getTerrainNormal(x, z, out, eps = 0.75) {
  const hL = getTerrainHeight(x - eps, z);
  const hR = getTerrainHeight(x + eps, z);
  const hD = getTerrainHeight(x, z - eps);
  const hU = getTerrainHeight(x, z + eps);

  out.set(hL - hR, 2.0 * eps, hD - hU).normalize();
  return out;
}

const _cSand = new THREE.Color();
const _cLow = new THREE.Color();
const _cMid = new THREE.Color();
const _cHigh = new THREE.Color();
const _cCliff = new THREE.Color();

function blendBiomeColor(out, key, w) {
  const bC = BIOMES.cobalt[key];
  const bS = BIOMES.sakura[key];
  const bM = BIOMES.mint[key];
  const bN = BIOMES.starlight[key];
  out.r = bC.r * w.cobalt + bS.r * w.sakura + bM.r * w.mint + bN.r * w.starlight;
  out.g = bC.g * w.cobalt + bS.g * w.sakura + bM.g * w.mint + bN.g * w.starlight;
  out.b = bC.b * w.cobalt + bS.b * w.sakura + bM.b * w.mint + bN.b * w.starlight;
}

/**
 * Computes vivid multi-biome cel-ready vertex colors.
 */
export function getTerrainColor(x, y, z, normalY, out) {
  const locked = getLockedBiome();
  let cSand;
  let cLow;
  let cMid;
  let cHigh;
  let cCliff;

  if (locked) {
    const b = BIOMES[locked];
    cSand = b.terrainSand;
    cLow = b.terrainLow;
    cMid = b.terrainMid;
    cHigh = b.terrainHigh;
    cCliff = b.terrainCliff;
  } else {
    sampleBiomeWeights(x, z, _biomeW);
    blendBiomeColor(_cSand, 'terrainSand', _biomeW);
    blendBiomeColor(_cLow, 'terrainLow', _biomeW);
    blendBiomeColor(_cMid, 'terrainMid', _biomeW);
    blendBiomeColor(_cHigh, 'terrainHigh', _biomeW);
    blendBiomeColor(_cCliff, 'terrainCliff', _biomeW);
    cSand = _cSand;
    cLow = _cLow;
    cMid = _cMid;
    cHigh = _cHigh;
    cCliff = _cCliff;
  }

  if (y < WATER_LEVEL + 0.9) {
    out.copy(cSand);
  } else if (y < WATER_LEVEL + 2.6) {
    const t = smoothstep(WATER_LEVEL + 0.9, WATER_LEVEL + 2.6, y);
    out.copy(cSand).lerp(cLow, t);
  } else if (y < 14.5) {
    const patch = 0.5 + 0.5 * Math.sin(x * 0.025 + z * 0.021) * Math.cos(x * 0.015 - z * 0.029);
    const t = smoothstep(2.6, 14.5, y);
    const mixAmt = t * 0.72 + patch * 0.35;
    out.copy(cLow).lerp(cMid, mixAmt > 1 ? 1 : mixAmt);
  } else {
    const t = smoothstep(14.5, 29.0, y);
    out.copy(cMid).lerp(cHigh, t * 0.85);
  }

  // Stylized colored cliff faces on steeper slopes (lavender / plum / turquoise / coral)
  if (normalY < 0.87 && y > WATER_LEVEL + 1.0) {
    const slopeT = smoothstep(0.87, 0.66, normalY);
    out.lerp(cCliff, slopeT * 0.82);
  }

  return out;
}
