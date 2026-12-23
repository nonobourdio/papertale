import * as THREE from 'three';
import { BIOMES, sampleBiomeWeights } from './biomes.js';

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
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

const _biomeW = { cobalt: 1, sakura: 0, mint: 0, starlight: 0, dominant: 'cobalt' };

/**
 * Continuous analytic height function sculpted uniquely per biome:
 * - Cobalt Meadow: gentle rolling pastoral hills & winding river valley
 * - Sakura Canyon: playful terraced mesa plateaus & scenic blossom ridges
 * - Mint Archipelago: wide sparkling turquoise lagoons & sandy atoll islands
 * - Starlight Indigo: sweeping cosmic ridges & tranquil star-mirror lakes
 */
export function getTerrainHeight(x, z) {
  sampleBiomeWeights(x, z, _biomeW);

  // Shared organic base swells
  const swell1 = Math.sin(x * 0.0085 + 0.3) * Math.cos(z * 0.008 - 0.2) * 15.5;
  const swell2 = Math.sin((x * 0.72 + z * 0.69) * 0.0145 + 1.1) * 9.0;
  const swell3 = Math.cos((x * 0.58 - z * 0.81) * 0.022 - 0.7) * 5.0;
  const detail = Math.sin(x * 0.048 + z * 0.031) * 1.35 + Math.cos(x * 0.037 - z * 0.052) * 1.05;
  const macro = Math.sin(x * 0.0034 - 0.6) * Math.sin(z * 0.0031 + 0.4) * 13.0;

  // 1. Cobalt Meadow rolling hills
  let hCobalt = 12.0 + swell1 + swell2 + swell3 + detail + macro * 0.85;
  if (hCobalt > 23.0) hCobalt = 23.0 + (hCobalt - 23.0) * 0.72;

  // 2. Sakura Canyon softly terraced storybook plateaus
  const rawSakura = 15.0 + swell1 * 1.15 + swell2 * 1.1 + macro * 0.9;
  const stepUnit = 8.5;
  const terracePhase = rawSakura / stepUnit;
  const terraced = (Math.floor(terracePhase) + smoothstep(0.22, 0.78, terracePhase - Math.floor(terracePhase))) * stepUnit;
  const hSakura = terraced * 0.62 + rawSakura * 0.38 + detail * 0.6;

  // 3. Mint Archipelago sparkling lagoons & rounded islands
  const islandField = Math.sin(x * 0.0155 + 0.8) * Math.cos(z * 0.0145 - 0.6) + Math.sin((x - z) * 0.009) * 0.45;
  const hMint = -4.5 + smoothstep(-0.35, 0.65, islandField) * 21.0 + swell3 * 0.55 + detail * 0.55;

  // 4. Starlight Indigo dramatic smooth cosmic ridges & dark basins
  const ridge = (1.0 - Math.abs(Math.sin(x * 0.0092 + z * 0.0074))) * 24.0;
  const hStarlight = -1.5 + ridge + swell2 * 0.75 + detail * 0.85;

  let h =
    hCobalt * _biomeW.cobalt +
    hSakura * _biomeW.sakura +
    hMint * _biomeW.mint +
    hStarlight * _biomeW.starlight;

  // Carve the winding central river corridor cleanly through land-heavy biomes
  const riverX = getRiverCenterX(z);
  const distRiver = Math.abs(x - riverX);
  const halfW = getRiverHalfWidth(z);
  const landRiverFactor = 1.0 - _biomeW.mint * 0.7;

  const valleyBlend = smoothstep(halfW * 0.75, halfW + 56.0, distRiver);
  const channelBlend = smoothstep(halfW * 0.45, halfW * 1.55, distRiver);

  const meadowElevation = 3.2 + detail * 0.35 + Math.sin(z * 0.018) * 0.8;
  const withValley = meadowElevation * (1.0 - valleyBlend) + h * valleyBlend;
  const withChannel = -3.8 * (1.0 - channelBlend) + withValley * channelBlend;

  h = h * (1.0 - landRiverFactor) + withChannel * landRiverFactor;

  return h;
}

/**
 * Seamless analytic-equivalent central-difference normal across chunk boundaries.
 */
export function getTerrainNormal(x, z, out) {
  const eps = 0.75;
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
  sampleBiomeWeights(x, z, _biomeW);

  blendBiomeColor(_cSand, 'terrainSand', _biomeW);
  blendBiomeColor(_cLow, 'terrainLow', _biomeW);
  blendBiomeColor(_cMid, 'terrainMid', _biomeW);
  blendBiomeColor(_cHigh, 'terrainHigh', _biomeW);
  blendBiomeColor(_cCliff, 'terrainCliff', _biomeW);

  // Subtle playful meadow patchwork
  const patch = 0.5 + 0.5 * Math.sin(x * 0.025 + z * 0.021) * Math.cos(x * 0.015 - z * 0.029);

  if (y < WATER_LEVEL + 0.9) {
    out.copy(_cSand);
  } else if (y < WATER_LEVEL + 2.6) {
    const t = smoothstep(WATER_LEVEL + 0.9, WATER_LEVEL + 2.6, y);
    out.copy(_cSand).lerp(_cLow, t);
  } else if (y < 14.5) {
    const t = smoothstep(2.6, 14.5, y);
    out.copy(_cLow).lerp(_cMid, Math.min(1, t * 0.72 + patch * 0.35));
  } else {
    const t = smoothstep(14.5, 29.0, y);
    out.copy(_cMid).lerp(_cHigh, t * 0.85);
  }

  // Stylized colored cliff faces on steeper slopes (lavender / plum / turquoise / coral)
  if (normalY < 0.87 && y > WATER_LEVEL + 1.0) {
    const slopeT = smoothstep(0.87, 0.66, normalY);
    out.lerp(_cCliff, slopeT * 0.82);
  }

  return out;
}
