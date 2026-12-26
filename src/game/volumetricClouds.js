import * as THREE from 'three';

export const CLOUD_MIN_Y = 50.0;
export const CLOUD_LID_TOP = 102.0;
export const CLOUD_MAX_Y = 305.0;
const WEATHER_SPAN = 2200.0; // Vast seamless tileable Perlin cloud ocean (meters)
const MAX_RAY_DIST = 1200.0;

// 2x2 Bayer sub-pixel offsets for 4x-faster interleaved volumetric cloud raymarching
const BAYER_2X2 = [
  [0, 0],
  [1, 1],
  [1, 0],
  [0, 1],
];

// ============================================================================
// Pure Seamless Improved Gradient Perlin Noise (2D & 3D, Quintic C2 Smooth)
// Zero circular primitive stamps, zero blocky Worley bubble artifacts!
// ============================================================================

const PERM = new Uint8Array(512);
(() => {
  const base = new Uint8Array(256);
  for (let i = 0; i < 256; i++) base[i] = i;
  let s = 42197;
  for (let i = 255; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = base[i];
    base[i] = base[j];
    base[j] = tmp;
  }
  for (let i = 0; i < 512; i++) PERM[i] = base[i & 255];
})();

function grad3(h, x, y, z) {
  h &= 15;
  const u = h < 8 ? x : y;
  const v = h < 4 ? y : h === 12 || h === 14 ? x : z;
  return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
}

function grad2(h, x, y) {
  switch (h & 7) {
    case 0: return x + y;
    case 1: return -x + y;
    case 2: return x - y;
    case 3: return -x - y;
    case 4: return x * 1.41421356;
    case 5: return -x * 1.41421356;
    case 6: return y * 1.41421356;
    default: return -y * 1.41421356;
  }
}

/**
 * Seamless tileable 2D Gradient Perlin noise (period must be power of 2).
 * Returns smooth values roughly in [-1, 1].
 */
function tileablePerlin2D(u, v, period, offset) {
  const mask = period - 1;
  const px = u * period;
  const py = v * period;
  const ix = px | 0;
  const iy = py | 0;
  const fx = px - ix;
  const fy = py - iy;
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);

  const x0 = ((ix & mask) + offset) & 255;
  const x1 = (((ix + 1) & mask) + offset) & 255;
  const y0 = iy & mask;
  const y1 = (iy + 1) & mask;

  const px0 = PERM[x0];
  const px1 = PERM[x1];
  const a0 = PERM[px0 + y0];
  const b0 = PERM[px1 + y0];
  const a1 = PERM[px0 + y1];
  const b1 = PERM[px1 + y1];

  const n00 = grad2(a0, fx, fy);
  const n10 = grad2(b0, fx - 1, fy);
  const n01 = grad2(a1, fx, fy - 1);
  const n11 = grad2(b1, fx - 1, fy - 1);

  const nx0 = n00 + (n10 - n00) * ux;
  const nx1 = n01 + (n11 - n01) * ux;
  return (nx0 + (nx1 - nx0) * uy) * 0.72;
}

/**
 * Precomputed slice helper for fast 3D Perlin volume generation along X.
 */
function tileablePerlin3D(u, fx, ux, x0, x1, fy, uy, y0, y1, fz, uz, z0, z1) {
  const A = PERM[x0] + y0;
  const B = PERM[x1] + y0;
  const A1 = PERM[x0] + y1;
  const B1 = PERM[x1] + y1;

  const AA = PERM[A] + z0;
  const AB = PERM[A] + z1;
  const BA = PERM[B] + z0;
  const BB = PERM[B] + z1;
  const AA1 = PERM[A1] + z0;
  const AB1 = PERM[A1] + z1;
  const BA1 = PERM[B1] + z0;
  const BB1 = PERM[B1] + z1;

  const fx1 = fx - 1;
  const fy1 = fy - 1;
  const fz1 = fz - 1;

  const gAA = grad3(PERM[AA], fx, fy, fz);
  const gAA1 = grad3(PERM[AA1], fx, fy1, fz);
  const gAB = grad3(PERM[AB], fx, fy, fz1);
  const gAB1 = grad3(PERM[AB1], fx, fy1, fz1);

  const l0 = gAA + (grad3(PERM[BA], fx1, fy, fz) - gAA) * ux;
  const l1 = gAA1 + (grad3(PERM[BA1], fx1, fy1, fz) - gAA1) * ux;
  const l2 = gAB + (grad3(PERM[BB], fx1, fy, fz1) - gAB) * ux;
  const l3 = gAB1 + (grad3(PERM[BB1], fx1, fy1, fz1) - gAB1) * ux;

  const m0 = l0 + (l1 - l0) * uy;
  const m1 = l2 + (l3 - l2) * uy;
  return (m0 + (m1 - m0) * uz) * 0.92;
}

function precompute1DPerlinAxis(size, period, offset) {
  const mask = period - 1;
  const inv = 1.0 / size;
  const f = new Float32Array(size);
  const fade = new Float32Array(size);
  const i0 = new Uint16Array(size);
  const i1 = new Uint16Array(size);
  for (let i = 0; i < size; i++) {
    const p = (i + 0.5) * inv * period;
    const ip = p | 0;
    const fp = p - ip;
    f[i] = fp;
    fade[i] = fp * fp * fp * (fp * (fp * 6 - 15) + 10);
    i0[i] = ((ip & mask) + offset) & 255;
    i1[i] = (((ip + 1) & mask) + offset) & 255;
  }
  return { f, fade, i0, i1 };
}

function perlinFbm2D(u, v, basePeriod, octaves, seedOff) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let p = basePeriod;
  for (let o = 0; o < octaves; o++) {
    sum += (tileablePerlin2D(u, v, p, seedOff + o * 37) * 0.5 + 0.5) * amp;
    norm += amp;
    amp *= 0.5;
    p *= 2;
  }
  return sum / norm;
}

/**
 * Billow Perlin 2D FBM: smooth rounded convex swells & flowing alpine cloud ridges.
 */
function billowPerlin2D(u, v, basePeriod, octaves, seedOff) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let p = basePeriod;
  for (let o = 0; o < octaves; o++) {
    const n = tileablePerlin2D(u, v, p, seedOff + o * 53);
    const b = 1.0 - Math.sqrt(n * n + 0.015);
    sum += b * amp;
    norm += amp;
    amp *= 0.48;
    p *= 2;
  }
  const res = sum / norm;
  return res < 0 ? 0 : res > 1 ? 1 : res;
}

/**
 * Generates a 48x48x48 seamless 3D Pure Gradient Perlin & Billow-Perlin volume texture:
 *   R = Smooth 3-octave Gradient Perlin FBM (flowing cloud body)
 *   G = 3-octave Smooth Billow Perlin (soft convex cumulus swells — zero bubble primitives!)
 *   B = Domain-warp / medium Perlin octave (sweeping asymmetric ledges & overhangs)
 *   A = Fine high-frequency Gradient Perlin (silky feathery cloud wisps)
 */
function createPerlin3DTexture(size = 48) {
  const data = new Uint8Array(size * size * size * 4);
  let ptr = 0;

  // Precompute 1D Perlin axis coordinates/fades (eliminates repeated floor/fade work in 3D loop)
  const x4_11 = precompute1DPerlinAxis(size, 4, 11);
  const x8_59 = precompute1DPerlinAxis(size, 8, 59);
  const x16_131 = precompute1DPerlinAxis(size, 16, 131);
  const x4_197 = precompute1DPerlinAxis(size, 4, 197);

  const yz4 = precompute1DPerlinAxis(size, 4, 0);
  const yz8 = precompute1DPerlinAxis(size, 8, 0);
  const yz16 = precompute1DPerlinAxis(size, 16, 0);

  for (let z = 0; z < size; z++) {
    const fz4 = yz4.f[z], uz4 = yz4.fade[z], z04 = yz4.i0[z], z14 = yz4.i1[z];
    const fz8 = yz8.f[z], uz8 = yz8.fade[z], z08 = yz8.i0[z], z18 = yz8.i1[z];
    const fz16 = yz16.f[z], uz16 = yz16.fade[z], z016 = yz16.i0[z], z116 = yz16.i1[z];

    for (let y = 0; y < size; y++) {
      const fy4 = yz4.f[y], uy4 = yz4.fade[y], y04 = yz4.i0[y], y14 = yz4.i1[y];
      const fy8 = yz8.f[y], uy8 = yz8.fade[y], y08 = yz8.i0[y], y18 = yz8.i1[y];
      const fy16 = yz16.f[y], uy16 = yz16.fade[y], y016 = yz16.i0[y], y116 = yz16.i1[y];

      for (let x = 0; x < size; x++) {
        const n4 = tileablePerlin3D(
          0, x4_11.f[x], x4_11.fade[x], x4_11.i0[x], x4_11.i1[x],
          fy4, uy4, y04, y14, fz4, uz4, z04, z14
        );
        const n8 = tileablePerlin3D(
          0, x8_59.f[x], x8_59.fade[x], x8_59.i0[x], x8_59.i1[x],
          fy8, uy8, y08, y18, fz8, uz8, z08, z18
        );
        const n16 = tileablePerlin3D(
          0, x16_131.f[x], x16_131.fade[x], x16_131.i0[x], x16_131.i1[x],
          fy16, uy16, y016, y116, fz16, uz16, z016, z116
        );
        const n4b = tileablePerlin3D(
          0, x4_197.f[x], x4_197.fade[x], x4_197.i0[x], x4_197.i1[x],
          fy4, uy4, y04, y14, fz4, uz4, z04, z14
        );

        const fbm = (n4 * 0.56 + n8 * 0.29 + n16 * 0.15) * 0.5 + 0.5;
        const b4 = 1.0 - Math.sqrt(n4 * n4 + 0.02);
        const b8 = 1.0 - Math.sqrt(n8 * n8 + 0.02);
        const b16 = 1.0 - Math.sqrt(n16 * n16 + 0.02);
        const billow = b4 * 0.54 + b8 * 0.30 + b16 * 0.16;
        const flowNorm = (n4b * 0.65 + n8 * 0.35) * 0.5 + 0.5;
        const fine = (n8 * 0.42 + n16 * 0.58) * 0.5 + 0.5;

        data[ptr++] = (fbm <= 0 ? 0 : fbm >= 1 ? 255 : (fbm * 255 + 0.5) | 0);
        data[ptr++] = (billow <= 0 ? 0 : billow >= 1 ? 255 : (billow * 255 + 0.5) | 0);
        data[ptr++] = (flowNorm <= 0 ? 0 : flowNorm >= 1 ? 255 : (flowNorm * 255 + 0.5) | 0);
        data[ptr++] = (fine <= 0 ? 0 : fine >= 1 ? 255 : (fine * 255 + 0.5) | 0);
      }
    }
  }

  const tex = new THREE.Data3DTexture(data, size, size, size);
  tex.format = THREE.RGBAFormat;
  tex.type = THREE.UnsignedByteType;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.wrapR = THREE.RepeatWrapping;
  tex.unpackAlignment = 1;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a 32x32x32 seamless high-frequency 3D Perlin feathering detail texture.
 */
function createPerlinDetail3DTexture(size = 32) {
  const data = new Uint8Array(size * size * size * 4);
  let ptr = 0;

  const x4_73 = precompute1DPerlinAxis(size, 4, 73);
  const x8_163 = precompute1DPerlinAxis(size, 8, 163);
  const x4_223 = precompute1DPerlinAxis(size, 4, 223);
  const yz4 = precompute1DPerlinAxis(size, 4, 0);
  const yz8 = precompute1DPerlinAxis(size, 8, 0);

  for (let z = 0; z < size; z++) {
    const fz4 = yz4.f[z], uz4 = yz4.fade[z], z04 = yz4.i0[z], z14 = yz4.i1[z];
    const fz8 = yz8.f[z], uz8 = yz8.fade[z], z08 = yz8.i0[z], z18 = yz8.i1[z];

    for (let y = 0; y < size; y++) {
      const fy4 = yz4.f[y], uy4 = yz4.fade[y], y04 = yz4.i0[y], y14 = yz4.i1[y];
      const fy8 = yz8.f[y], uy8 = yz8.fade[y], y08 = yz8.i0[y], y18 = yz8.i1[y];

      for (let x = 0; x < size; x++) {
        const n4 = tileablePerlin3D(
          0, x4_73.f[x], x4_73.fade[x], x4_73.i0[x], x4_73.i1[x],
          fy4, uy4, y04, y14, fz4, uz4, z04, z14
        );
        const n8 = tileablePerlin3D(
          0, x8_163.f[x], x8_163.fade[x], x8_163.i0[x], x8_163.i1[x],
          fy8, uy8, y08, y18, fz8, uz8, z08, z18
        );
        const n4w = tileablePerlin3D(
          0, x4_223.f[x], x4_223.fade[x], x4_223.i0[x], x4_223.i1[x],
          fy4, uy4, y04, y14, fz4, uz4, z04, z14
        );
        const fbm = (n4 * 0.62 + n8 * 0.38) * 0.5 + 0.5;
        const billow =
          (1.0 - Math.sqrt(n4 * n4 + 0.02)) * 0.62 +
          (1.0 - Math.sqrt(n8 * n8 + 0.02)) * 0.38;
        const wisp = n4w * 0.5 + 0.5;

        data[ptr++] = (fbm <= 0 ? 0 : fbm >= 1 ? 255 : (fbm * 255 + 0.5) | 0);
        data[ptr++] = (billow <= 0 ? 0 : billow >= 1 ? 255 : (billow * 255 + 0.5) | 0);
        data[ptr++] = (wisp <= 0 ? 0 : wisp >= 1 ? 255 : (wisp * 255 + 0.5) | 0);
        data[ptr++] = 255;
      }
    }
  }

  const tex = new THREE.Data3DTexture(data, size, size, size);
  tex.format = THREE.RGBAFormat;
  tex.type = THREE.UnsignedByteType;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.wrapR = THREE.RepeatWrapping;
  tex.unpackAlignment = 1;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates:
 *  1) 384x384 seamless RGBA8 Pure Multi-Octave Domain-Warped Gradient Perlin Cloud Landscape
 *     R = Cloud Sea Lid coverage (~74% continuous rolling sea of clouds with organic Perlin rifts)
 *     G = Towering Perlin Cumulonimbus Mountain elevation rising out of the cloud sea (0..1)
 *     B = Rolling Cloud Sea swell elevation
 *     A = High-altitude wispy Perlin cirrus ribbons (Y = 215m..295m)
 *  2) 96x96 conservative max-dilated Cloud Bounds Map (`boundsTex`, ±28m footprint > max ±22m flowWarp)
 *     R = max Layer 1 ceiling (normalized), G = max Layer 2 ceiling (normalized),
 *     B = max cirrus coverage, A = max Layer 1/2 combined ceiling (0 if empty rift)
 *     Enables mathematically exact empty-space skipping BEFORE touching expensive 3D Perlin textures!
 */
function createPerlinCloudLandscape(size = 384) {
  const data = new Uint8Array(size * size * 4);
  const cpuLid = new Float32Array(size * size);
  const cpuTower = new Float32Array(size * size);
  const cpuWave = new Float32Array(size * size);

  // Per-texel exact ceilings & cirrus for fast separable conservative dilation
  const lidCeil = new Float32Array(size * size);
  const towerCeil = new Float32Array(size * size);
  const cirrusArr = new Float32Array(size * size);

  const inv = 1.0 / size;
  let ptr = 0;

  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) * inv;
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) * inv;

      const qx = tileablePerlin2D(u, v, 4, 17) * 0.085 + tileablePerlin2D(u, v, 8, 41) * 0.032;
      const qy = tileablePerlin2D(u, v, 4, 79) * 0.085 + tileablePerlin2D(u, v, 8, 107) * 0.032;
      const wu = (u + qx + 2.0) % 1.0;
      const wv = (v + qy + 2.0) % 1.0;

      const rx = tileablePerlin2D(wu, wv, 4, 149) * 0.065;
      const ry = tileablePerlin2D(wu, wv, 4, 181) * 0.065;
      const mu = (wu + rx + 2.0) % 1.0;
      const mv = (wv + ry + 2.0) % 1.0;

      const lidRaw = perlinFbm2D(wu, wv, 4, 4, 23);
      const riftDetail = perlinFbm2D(u, v, 8, 3, 97);
      const lidField = lidRaw * 0.74 + riftDetail * 0.26;
      const lidT = Math.max(0, Math.min(1, (lidField - 0.385) / 0.21));
      const lidCov = lidT * lidT * (3.0 - 2.0 * lidT);

      const macroMass = perlinFbm2D(mu, mv, 4, 3, 131);
      const billowRidge = billowPerlin2D(mu, mv, 4, 4, 173);
      const finePeaks = billowPerlin2D(wu, wv, 8, 3, 211);

      const mountainSignal = macroMass * 0.42 + billowRidge * 0.40 + finePeaks * 0.18;
      const mNorm = Math.max(0, Math.min(1, (mountainSignal - 0.47) / 0.33));
      const towerElev = Math.pow(mNorm, 1.18) * Math.min(1.0, lidCov * 1.25);

      const waveA = billowPerlin2D(wu, wv, 8, 3, 59);
      const waveB = perlinFbm2D(u, v, 16, 2, 113);
      const swell = Math.max(0, Math.min(1, waveA * 0.68 + waveB * 0.32));

      const cirrusU = (u * 2.0 + qx * 1.4 + 2.0) % 1.0;
      const cirrusRaw = perlinFbm2D(cirrusU, wv, 4, 4, 229);
      const cirrus = Math.max(0, Math.min(1, (cirrusRaw - 0.56) / 0.28));

      const idx = y * size + x;
      cpuLid[idx] = lidCov;
      cpuTower[idx] = towerElev;
      cpuWave[idx] = swell;
      cirrusArr[idx] = cirrus;

      lidCeil[idx] = lidCov > 0.015 ? 76.0 + swell * 25.0 + towerElev * 16.0 + 3.0 : 0.0;
      towerCeil[idx] =
        towerElev > 0.025
          ? Math.min(CLOUD_MAX_Y, 68.0 + (1.0 - swell) * 8.0 + 32.0 + Math.pow(towerElev, 1.02) * 204.0 + 3.0)
          : 0.0;

      data[ptr++] = (lidCov * 255 + 0.5) | 0;
      data[ptr++] = (towerElev * 255 + 0.5) | 0;
      data[ptr++] = (swell * 255 + 0.5) | 0;
      data[ptr++] = (cirrus * 255 + 0.5) | 0;
    }
  }

  // Separable conservative max-dilation into 96x96 (block=4, pad=5 => ±28.6m > ±22m max flowWarp)
  const bSize = 96;
  const block = size / bSize; // 4
  const pad = 5;
  const hLid = new Float32Array(bSize * size);
  const hTower = new Float32Array(bSize * size);
  const hCirrus = new Float32Array(bSize * size);

  for (let y = 0; y < size; y++) {
    const rowOff = y * size;
    const hRowOff = y * bSize;
    for (let bx = 0; bx < bSize; bx++) {
      let mL = 0;
      let mT = 0;
      let mC = 0;
      const xStart = bx * block - pad;
      const xEnd = xStart + block + pad * 2;
      for (let sx = xStart; sx < xEnd; sx++) {
        const wx = ((sx % size) + size) % size;
        const i = rowOff + wx;
        if (lidCeil[i] > mL) mL = lidCeil[i];
        if (towerCeil[i] > mT) mT = towerCeil[i];
        if (cirrusArr[i] > mC) mC = cirrusArr[i];
      }
      hLid[hRowOff + bx] = mL;
      hTower[hRowOff + bx] = mT;
      hCirrus[hRowOff + bx] = mC;
    }
  }

  const boundsData = new Uint8Array(bSize * bSize * 4);
  const invSpanY = 1.0 / (CLOUD_MAX_Y - CLOUD_MIN_Y);
  let bPtr = 0;
  for (let by = 0; by < bSize; by++) {
    const yStart = by * block - pad;
    const yEnd = yStart + block + pad * 2;
    for (let bx = 0; bx < bSize; bx++) {
      let mL = 0;
      let mT = 0;
      let mC = 0;
      for (let sy = yStart; sy < yEnd; sy++) {
        const wy = ((sy % size) + size) % size;
        const i = wy * bSize + bx;
        if (hLid[i] > mL) mL = hLid[i];
        if (hTower[i] > mT) mT = hTower[i];
        if (hCirrus[i] > mC) mC = hCirrus[i];
      }
      const mAll = mL > mT ? mL : mT;
      boundsData[bPtr++] = mL > 0 ? Math.min(255, Math.ceil(Math.max(0, mL - CLOUD_MIN_Y) * invSpanY * 255)) : 0;
      boundsData[bPtr++] = mT > 0 ? Math.min(255, Math.ceil(Math.max(0, mT - CLOUD_MIN_Y) * invSpanY * 255)) : 0;
      boundsData[bPtr++] = Math.min(255, Math.ceil(mC * 255));
      boundsData[bPtr++] = mAll > 0 ? Math.min(255, Math.ceil(Math.max(0, mAll - CLOUD_MIN_Y) * invSpanY * 255)) : 0;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;

  const boundsTex = new THREE.DataTexture(boundsData, bSize, bSize, THREE.RGBAFormat, THREE.UnsignedByteType);
  boundsTex.minFilter = THREE.NearestFilter;
  boundsTex.magFilter = THREE.NearestFilter;
  boundsTex.wrapS = THREE.RepeatWrapping;
  boundsTex.wrapT = THREE.RepeatWrapping;
  boundsTex.needsUpdate = true;

  return { tex, boundsTex, size, cpuLid, cpuTower, cpuWave };
}

// ============================================================================
// GLSL ES 3.00 Pure Perlin Cloud-Sea Lid & Towering Cloud-World Raymarcher
// Optimized with:
//   - Vertex-interpolated world ray directions (zero per-pixel mat4 multiplies)
//   - Conservative 96x96 L1-cached empty-space skipping before 3D Perlin fetches
//   - CPU-precomputed per-frame lighting palette uniforms
//   - 2x2 interleaved quarter-pixel raymarching + depth-guarded temporal resolve
//   - Analytical hardware scissor culling across all cloud passes
// ============================================================================

const FULLSCREEN_VERT_GLSL3 = /* glsl */ `
  out vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const RAY_VERT_GLSL3 = /* glsl */ `
  uniform vec3 uCamForward;
  uniform vec3 uCamRightTan;
  uniform vec3 uCamUpTan;
  uniform vec2 uSubpixelUvOffset;

  out vec2 vUv;
  out vec3 vRayDir;

  void main() {
    vec2 exactUv = uv + uSubpixelUvOffset;
    vec2 ndc = exactUv * 2.0 - 1.0;
    vUv = exactUv;
    vRayDir = uCamForward + ndc.x * uCamRightTan + ndc.y * uCamUpTan;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const RAYMARCH_FRAG_GLSL3 = /* glsl */ `
  precision highp float;
  precision highp sampler3D;

  #include <packing>

  layout(location = 0) out vec4 pc_fragColor;
  layout(location = 1) out vec4 pc_fragDepth;

  uniform sampler2D tSceneDepth;
  uniform sampler2D uCloudMap;
  uniform sampler2D uCloudBounds;
  uniform sampler3D uPerlin3D;
  uniform sampler3D uDetail3D;

  uniform vec3 uCameraPos;
  uniform vec3 uCamForward;
  uniform float uCameraNear;
  uniform float uCameraFar;
  uniform float uTime;
  uniform float uQualitySteps;
  uniform float uAboveClouds;
  uniform float uTemporalJitter;

  // CPU-precomputed live biome atmosphere & cloud lighting uniforms
  uniform vec3 uSunDirection;
  uniform vec3 uSunCol;
  uniform vec3 uDeepShadowCol;
  uniform vec3 uUpperAmbientCol;
  uniform vec3 uWarmBounceCol;
  uniform vec3 uZenithColor;
  uniform vec3 uMidColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uHorizonBlush;
  uniform vec3 uHorizonFogColor;

  in vec2 vUv;
  in vec3 vRayDir;

  const float CLOUD_MIN_Y = ${CLOUD_MIN_Y.toFixed(1)};
  const float CLOUD_MAX_Y = ${CLOUD_MAX_Y.toFixed(1)};
  const float CLOUD_SPAN_Y = ${(CLOUD_MAX_Y - CLOUD_MIN_Y).toFixed(1)};
  const float INV_CLOUD_SPAN_Y = ${(1.0 / (CLOUD_MAX_Y - CLOUD_MIN_Y)).toFixed(8)};
  const float INV_WEATHER_SPAN = ${(1.0 / WEATHER_SPAN).toFixed(8)};
  const float MAX_RAY_DIST = ${MAX_RAY_DIST.toFixed(1)};

  float remap(float v, float lo, float hi, float nLo, float nHi) {
    return nLo + (v - lo) * (nHi - nLo) / max(hi - lo, 0.0001);
  }

  float ign(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
  }

  float hgPhase(float cosTheta, float g) {
    float g2 = g * g;
    float denom = max(1.0 + g2 - 2.0 * g * cosTheta, 0.032);
    return (1.0 - g2) / (4.0 * 3.14159265 * denom * sqrt(denom));
  }

  // Pure multi-octave 3D Gradient Perlin cloud density with conservative empty-space skip:
  //   Layer 1: Vast rolling Cloud-Sea Lid (Y ~ 52m -> 96m) with organic Perlin sky rifts
  //   Layer 2: Sweeping Perlin Cloud Mountains & Towering Cumulonimbus rising out of the sea (up to 290m!)
  //   Layer 3: High-altitude ethereal wispy Perlin cirrus ribbons (Y ~ 215m -> 295m)
  float sampleCloudDensity(
    vec3 p,
    vec2 windDrift,
    float lodBias,
    bool doDetail,
    out float outHeightFrac,
    out float outIsLid,
    out float outEmptyClearance
  ) {
    outHeightFrac = 0.5;
    outIsLid = 0.0;
    outEmptyClearance = 0.0;
    if (p.y < CLOUD_MIN_Y || p.y > CLOUD_MAX_Y) return 0.0;

    float slabH = clamp((p.y - CLOUD_MIN_Y) * INV_CLOUD_SPAN_Y, 0.0, 1.0);
    float slabH2 = slabH * slabH;
    vec2 leanOffset = vec2(slabH2 * 36.0, -slabH2 * 16.0);
    vec2 basePosXZ = p.xz - windDrift - leanOffset;

    // Conservative 96x96 L1-cached empty-space reject BEFORE touching 3D Perlin textures!
    vec4 bounds = texture(uCloudBounds, basePosXZ * INV_WEATHER_SPAN);
    bool inCirrusBand = bounds.b > 0.095 && p.y > 212.0 && p.y < 296.0;
    float maxLowY = bounds.a > 0.0 ? (CLOUD_MIN_Y + bounds.a * CLOUD_SPAN_Y) : 0.0;

    if (p.y > maxLowY && !inCirrusBand) {
      outEmptyClearance = maxLowY > 0.0 ? (p.y - maxLowY) : 40.0;
      return 0.0;
    }

    vec3 pCoord = (p - vec3(windDrift.x, uTime * 0.18, windDrift.y)) * 0.0052;
    vec4 perlin = texture(uPerlin3D, pCoord);
    vec2 flowWarp = (vec2(perlin.b, perlin.r) - 0.5) * mix(14.0, 44.0, slabH);

    vec2 wUv = (basePosXZ + flowWarp) * INV_WEATHER_SPAN;
    vec4 map = texture(uCloudMap, wUv);

    float lidCov = map.r;
    float towerElev = map.g;
    float swell = map.b;
    float cirrus = map.a;

    float density = 0.0;

    // LAYER 1: THE ROLLING SEA-OF-CLOUDS LID (Y ~ 52m -> 102m)
    if (lidCov > 0.02 && p.y < 114.0) {
      float lidBase = CLOUD_MIN_Y + (1.0 - swell) * 11.0;
      float lidTop = 76.0 + swell * 25.0 + towerElev * 16.0;

      if (p.y >= lidBase && p.y <= lidTop) {
        float lh = clamp((p.y - lidBase) / max(lidTop - lidBase, 8.0), 0.0, 1.0);
        float botSoft = smoothstep(0.0, 0.24, lh + (0.5 - perlin.g) * 0.26);
        float topWave = 1.0 - smoothstep(0.50, 1.0, lh + (0.5 - perlin.g) * 0.38);
        float lidProfile = botSoft * topWave;

        float seaPerlin = mix(perlin.r, perlin.g, 0.58);
        float lidField = clamp(remap(seaPerlin * lidProfile, 1.0 - lidCov * 0.96, 1.0, 0.0, 1.0), 0.0, 1.0);

        if (doDetail && lidField > 0.008) {
          vec3 dCoord = (p - vec3(windDrift.x * 1.2, uTime * 0.35, windDrift.y * 1.2)) * 0.017;
          vec2 det = texture(uDetail3D, dCoord).rg;
          float detSmooth = mix(det.r, det.g, 0.55);
          float skin = mix(1.0, 0.22, smoothstep(0.24, 0.72, lidField));
          lidField = clamp(remap(lidField, (1.0 - detSmooth) * mix(0.32, 0.14, lodBias) * skin, 1.0, 0.0, 1.0), 0.0, 1.0);
        }

        float lidDens = pow(lidField, 0.88) * 0.145;
        if (lidDens > density) {
          density = lidDens;
          outHeightFrac = lh * 0.52 + 0.14;
          outIsLid = 1.0;
        }
      }
    }

    // LAYER 2: TOWERING PERLIN CLOUD MOUNTAINS & CUMULONIMBUS PEAKS (Y ~ 72m -> 295m)
    if (towerElev > 0.03 && p.y >= 68.0) {
      float tBase = 68.0 + (1.0 - swell) * 8.0;
      float tHeight = 32.0 + pow(towerElev, 1.02) * 204.0;
      float tTop = min(CLOUD_MAX_Y - 6.0, tBase + tHeight);

      if (p.y >= tBase && p.y <= tTop) {
        float th = clamp((p.y - tBase) / max(tTop - tBase, 12.0), 0.0, 1.0);
        float riseGrad = smoothstep(0.0, 0.12, th);
        float crownGrad = 1.0 - smoothstep(0.70, 1.0, th);

        float isPeak = smoothstep(0.42, 0.86, towerElev);
        float anvilShelf = isPeak * smoothstep(0.62, 0.85, th) * (1.0 - smoothstep(0.87, 1.0, th)) * 0.28;
        float ridgeTaper = mix(1.0, 0.62, smoothstep(0.18, 0.76, th)) + anvilShelf;
        float effCov = clamp((0.36 + towerElev * 0.66) * ridgeTaper, 0.0, 1.0);

        float pShape = perlin.r * 0.46 + perlin.g * 0.42 + perlin.a * 0.12;
        float carved = clamp(remap(pShape, (1.0 - perlin.g) * 0.34, 1.0, 0.0, 1.0), 0.0, 1.0);
        carved *= riseGrad * crownGrad;

        float tField = clamp(remap(carved, 1.0 - effCov * 0.96, 1.0, 0.0, 1.0), 0.0, 1.0);

        if (doDetail && tField > 0.008) {
          vec3 dCoord = (p - vec3(windDrift.x * 1.25, uTime * 0.45, windDrift.y * 1.25)) * 0.020;
          vec2 det = texture(uDetail3D, dCoord).rg;
          float detMix = mix(det.r, det.g, clamp(th * 1.35, 0.0, 1.0));
          float skin = mix(1.0, 0.26, smoothstep(0.26, 0.74, tField));
          tField = clamp(remap(tField, (1.0 - detMix) * mix(0.36, 0.15, lodBias) * skin, 1.0, 0.0, 1.0), 0.0, 1.0);
        }

        float tDens = pow(tField, 0.86) * mix(0.11, 0.19, towerElev);
        if (tDens > density) {
          density = tDens;
          outHeightFrac = 0.25 + th * 0.75;
          outIsLid = 0.0;
        }
      }
    }

    // LAYER 3: HIGH STRATOSPHERIC PERLIN CIRRUS VEILS (Y ~ 215m -> 295m)
    if (cirrus > 0.10 && p.y > 212.0 && p.y < 296.0) {
      float cd = (p.y - 252.0) * (1.0 / 18.0);
      float band = exp(-(cd * cd));
      if (band > 0.05) {
        vec3 cCoord = (p - vec3(windDrift.x * 1.8, 0.0, windDrift.y * 1.8)) * vec3(0.0055, 0.030, 0.009);
        float cPerlin = texture(uPerlin3D, cCoord).r;
        float cDens = clamp(remap(cPerlin * band, 1.0 - cirrus * 0.72, 1.0, 0.0, 1.0), 0.0, 1.0) * 0.032;
        if (cDens > density) {
          density = cDens;
          outHeightFrac = 0.92;
          outIsLid = 0.0;
        }
      }
    }

    return density;
  }

  // 4-step exponentially-spaced sun shadow march (accelerated by uCloudBounds empty-space skip!)
  float marchSunLight(vec3 pos, vec3 sunDir, vec2 windDrift, float lodBias, float rayDist) {
    float opticalDepth = 0.0;
    float dh, dl, dc;

    vec3 sp0 = pos + sunDir * 5.0;
    if (sp0.y <= CLOUD_MAX_Y) {
      // Micro-detail shadow relief is only >0.5px on screen inside 240m
      opticalDepth += sampleCloudDensity(sp0, windDrift, lodBias, rayDist < 240.0, dh, dl, dc) * 6.0;
    }

    vec3 sp1 = pos + sunDir * 17.0;
    if (sp1.y <= CLOUD_MAX_Y) {
      opticalDepth += sampleCloudDensity(sp1, windDrift, 1.0, false, dh, dl, dc) * 13.0;
    }

    vec3 sp2 = pos + sunDir * 44.0;
    if (sp2.y <= CLOUD_MAX_Y) {
      opticalDepth += sampleCloudDensity(sp2, windDrift, 1.0, false, dh, dl, dc) * 25.0;
    }

    // Beyond 680m, aerial perspective already blends 70-92% skyHaze; skip 4th 96m deep shadow tap
    if (rayDist < 680.0) {
      vec3 sp3 = pos + sunDir * 96.0;
      if (sp3.y <= CLOUD_MAX_Y) {
        opticalDepth += sampleCloudDensity(sp3, windDrift, 1.0, false, dh, dl, dc) * 44.0;
      }
    }
    return opticalDepth;
  }

  void main() {
    // 1. Vertex-interpolated world ray (zero mat4 multiplies in fragment!)
    vec3 rayDir = normalize(vRayDir);
    vec3 rayOrigin = uCameraPos;

    // 2. Opaque scene depth (plane, terrain, trees, gold rings stop cloud rays cleanly!)
    float rawDepth = texture(tSceneDepth, clamp(vUv, 0.0, 1.0)).r;
    float sceneLinearZ = -perspectiveDepthToViewZ(rawDepth, uCameraNear, uCameraFar);
    float cosFwd = max(dot(rayDir, uCamForward), 0.05);
    float sceneRayDist = rawDepth >= 0.9999 ? MAX_RAY_DIST : (sceneLinearZ / cosFwd);

    // 3. Analytical horizontal slab intersection with [CLOUD_MIN_Y, CLOUD_MAX_Y]
    float tStart = 0.0;
    float tEnd = min(sceneRayDist, MAX_RAY_DIST);

    if (abs(rayDir.y) < 0.0005) {
      if (rayOrigin.y < CLOUD_MIN_Y || rayOrigin.y > CLOUD_MAX_Y) {
        pc_fragColor = vec4(0.0);
        pc_fragDepth = packDepthToRGBA(1.0);
        return;
      }
    } else {
      float invDirY = 1.0 / rayDir.y;
      float tMinY = (CLOUD_MIN_Y - rayOrigin.y) * invDirY;
      float tMaxY = (CLOUD_MAX_Y - rayOrigin.y) * invDirY;
      float tNear = min(tMinY, tMaxY);
      float tFar = max(tMinY, tMaxY);
      if (tFar < 0.0 || tNear > tEnd) {
        pc_fragColor = vec4(0.0);
        pc_fragDepth = packDepthToRGBA(1.0);
        return;
      }
      tStart = max(0.0, tNear);
      tEnd = min(tEnd, tFar);
    }

    if (tEnd <= tStart + 0.25) {
      pc_fragColor = vec4(0.0);
      pc_fragDepth = packDepthToRGBA(1.0);
      return;
    }

    // 4. Phase function & horizon aerial perspective haze
    float cosTheta = dot(rayDir, uSunDirection);
    float phase = mix(hgPhase(cosTheta, 0.72), hgPhase(cosTheta, -0.25), 0.30);

    float rayH = clamp(rayDir.y, -0.25, 1.0);
    vec3 skyHaze = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, rayH));
    skyHaze = mix(skyHaze, uZenithColor, smoothstep(0.20, 0.78, rayH));
    float blushD = (rayH - 0.11) * 4.8;
    skyHaze = mix(skyHaze, uHorizonBlush, exp(-(blushD * blushD)) * 0.40);
    float hVeil = 1.0 - smoothstep(-0.01, 0.11, rayH);
    hVeil = hVeil * hVeil * (3.0 - 2.0 * hVeil);
    skyHaze = mix(skyHaze, uHorizonFogColor, hVeil);

    // 5. Adaptive surface-refining raymarcher with empty-space acceleration
    vec2 windDrift = vec2(uTime * 1.10, uTime * 0.34);
    int maxSteps = int(uQualitySteps);
    float jitter = fract(ign(gl_FragCoord.xy) + uTemporalJitter);
    float marchRange = tEnd - tStart;

    float fineBase = max(2.8, min(8.0, marchRange / max(uQualitySteps * 0.95, 18.0)));
    float t = tStart + jitter * fineBase * 0.7;

    vec3 accumLight = vec3(0.0);
    float transmittance = 1.0;

    float weightedDistSum = 0.0;
    float weightSum = 0.0;
    float opaqueDist = -1.0;
    bool inCloud = false;

    float powderBlend = clamp(1.0 - cosTheta, 0.0, 1.0) * 0.42;
    float phaseMul = 0.56 + phase * 1.42;
    float canyonCos = 0.5 + 0.5 * clamp(cosTheta, 0.0, 1.0);
    float belowLidFactor = 1.0 - uAboveClouds;

    for (int i = 0; i < 64; i++) {
      if (i >= maxSteps || t >= tEnd || transmittance < 0.02) break;

      float distScale = 1.0 + t * 0.0034;
      float stepLen = (inCloud ? fineBase : fineBase * 1.9) * distScale;
      if (t + stepLen > tEnd) stepLen = tEnd - t;

      vec3 pos = rayOrigin + rayDir * (t + stepLen * 0.5);
      float lodBias = smoothstep(180.0, 760.0, t);
      float hFrac;
      float isLid;
      float emptyClearance;
      float density = sampleCloudDensity(pos, windDrift, lodBias, t < 440.0, hFrac, isLid, emptyClearance);

      // Surface refinement: when coarse cruise hits a cloud boundary, step back & switch to fine!
      if (!inCloud && density > 0.0008) {
        inCloud = true;
        t = max(tStart, t - stepLen * 0.45);
        continue;
      }
      if (inCloud && density <= 0.0004) {
        inCloud = false;
      }

      if (density > 0.0006) {
        float nearThin = mix(0.14, 1.0, smoothstep(2.5, 24.0, t));
        float effDensity = density * nearThin;

        float sunDepth = marchSunLight(pos, uSunDirection, windDrift, lodBias, t);
        float beerDirect = exp(-sunDepth * 1.15);
        float beerMulti = exp(-sunDepth * 0.28) * 0.42;
        float energy = max(beerDirect, beerMulti);

        float underBounce = isLid * (1.0 - smoothstep(0.0, 0.36, hFrac)) * belowLidFactor * 0.34;
        float powder = 1.0 - 0.65 * exp(-effDensity * stepLen * 2.4);
        float sunScatter = (energy + underBounce) * mix(1.0, powder * 1.38, powderBlend) * phaseMul;

        float seaTopGleam = isLid * smoothstep(0.32, 0.68, hFrac) * uAboveClouds * (0.08 + 0.16 * energy);

        vec3 ambient = mix(uDeepShadowCol, uUpperAmbientCol, smoothstep(0.04, 0.84, hFrac));
        float canyonGlow = (1.0 - smoothstep(0.06, 0.70, hFrac)) * (0.28 + 0.72 * energy) * canyonCos;
        ambient = mix(ambient, uWarmBounceCol, canyonGlow * 0.38);

        vec3 sampleColor = ambient * mix(0.54, 0.86, hFrac) + uSunCol * (sunScatter + seaTopGleam);

        float aerial = smoothstep(260.0, 1120.0, t);
        aerial = aerial * aerial * (3.0 - 2.0 * aerial);
        sampleColor = mix(sampleColor, skyHaze, aerial * 0.92);

        float farFade = 1.0 - smoothstep(900.0, MAX_RAY_DIST, t);
        effDensity *= farFade;

        float stepTrans = exp(-effDensity * stepLen);
        float stepAlpha = 1.0 - stepTrans;
        accumLight += transmittance * sampleColor * stepAlpha;

        float w = transmittance * stepAlpha;
        weightedDistSum += (t + stepLen * 0.5) * w;
        weightSum += w;

        transmittance *= stepTrans;
        if (opaqueDist < 0.0 && transmittance < 0.40) {
          opaqueDist = t + stepLen * 0.5;
        }
      } else if (!inCloud && emptyClearance > 14.0) {
        // Guaranteed empty sky well above local cloud ceiling: stride 1.45x faster!
        t += stepLen * 0.45;
      }

      t += stepLen;
    }

    float opacity = clamp(1.0 - transmittance, 0.0, 1.0);

    float ndcDepth = 1.0;
    if (opacity > 0.01 && weightSum > 0.0001) {
      float repDist = opaqueDist > 0.0 ? opaqueDist : (weightedDistSum / weightSum);
      float repViewZ = -(repDist * cosFwd);
      ndcDepth = clamp(viewZToPerspectiveDepth(repViewZ, uCameraNear, uCameraFar), 0.0, 1.0);
    }

    vec3 unpremul = opacity > 0.002 ? (accumLight / opacity) : vec3(0.0);
    vec3 toned = unpremul / (vec3(1.0) + max(unpremul - vec3(0.65), vec3(0.0)) * 0.75);
    vec3 srgbCol = pow(clamp(toned, 0.0, 1.0), vec3(1.0 / 2.2));
    pc_fragColor = vec4(srgbCol * opacity, opacity);
    pc_fragDepth = packDepthToRGBA(ndcDepth);
  }
`;

// Pass 2B: 2x2 Temporal Reprojection & Spatial Denoise Resolve (at 0.60x cloudRT resolution)
// Reconstructs crisp noise-free Perlin clouds from 1/4-pixel raymarched samples using exact
// camera-motion reprojection, wind compensation, 3x3 neighborhood clamping, and scissor/depth guards.
const TEMPORAL_RESOLVE_FRAG_GLSL3 = /* glsl */ `
  precision highp float;
  #include <packing>

  layout(location = 0) out vec4 pc_fragColor;
  layout(location = 1) out vec4 pc_fragDepth;

  uniform sampler2D tQuarterColor;
  uniform sampler2D tQuarterDepth;
  uniform sampler2D tPrevColor;
  uniform sampler2D tPrevDepth;

  uniform ivec2 uQuarterSize;
  uniform ivec2 uQuarterValidY;
  uniform vec2 uQuarterValidV;
  uniform ivec2 uSubpixelOffset;
  uniform vec2 uPrevValidV;
  uniform float uHistoryValid;
  uniform vec3 uCameraPos;
  uniform vec3 uCamForward;
  uniform float uCameraNear;
  uniform float uCameraFar;
  uniform mat4 uPrevViewProj;
  uniform vec3 uWindDelta;

  in vec2 vUv;
  in vec3 vRayDir;

  void main() {
    ivec2 pix = ivec2(gl_FragCoord.xy);
    ivec2 sub = pix & 1;
    ivec2 qMin = ivec2(0, uQuarterValidY.x);
    ivec2 qMax = ivec2(uQuarterSize.x - 1, uQuarterValidY.y);
    ivec2 qPix = clamp(pix >> 1, qMin, qMax);
    bool isFresh = (sub.x == uSubpixelOffset.x) && (sub.y == uSubpixelOffset.y);

    // Sample fresh 3x3 neighborhood in the compact quarter-res buffer for tight anti-ghosting clamp
    vec4 centerQ = texelFetch(tQuarterColor, qPix, 0);
    float centerDepth = unpackRGBAToDepth(texelFetch(tQuarterDepth, qPix, 0));

    vec4 cMin = centerQ;
    vec4 cMax = centerQ;
    float minDepth = centerDepth;

    for (int oy = -1; oy <= 1; oy++) {
      for (int ox = -1; ox <= 1; ox++) {
        if (ox == 0 && oy == 0) continue;
        ivec2 np = clamp(qPix + ivec2(ox, oy), qMin, qMax);
        vec4 nc = texelFetch(tQuarterColor, np, 0);
        cMin = min(cMin, nc);
        cMax = max(cMax, nc);
        if (abs(ox) + abs(oy) == 1) {
          float nd = unpackRGBAToDepth(texelFetch(tQuarterDepth, np, 0));
          minDepth = min(minDepth, nd);
        }
      }
    }

    // Smooth spatial bilinear fallback for disoccluded / first-frame pixels
    vec2 qUv = vec2(vUv.x, clamp(vUv.y, uQuarterValidV.x, uQuarterValidV.y));
    vec4 spatialCol = texture(tQuarterColor, qUv);
    float outDepth = centerDepth < 0.999 ? centerDepth : minDepth;

    if (uHistoryValid < 0.5) {
      vec4 initCol = isFresh ? centerQ : spatialCol;
      pc_fragColor = initCol;
      pc_fragDepth = packDepthToRGBA(initCol.a >= 0.006 ? outDepth : 1.0);
      return;
    }

    // Reproject cloud world position (accounting for slow wind drift) into previous frame
    vec3 rayDir = normalize(vRayDir);
    float cosFwd = max(dot(rayDir, uCamForward), 0.05);
    float repDist = 900.0;
    if (outDepth < 0.999) {
      float linZ = -perspectiveDepthToViewZ(outDepth, uCameraNear, uCameraFar);
      repDist = clamp(linZ / cosFwd, 12.0, 1200.0);
    }

    vec3 prevWorldPos = uCameraPos + rayDir * repDist - uWindDelta;
    vec4 prevClip = uPrevViewProj * vec4(prevWorldPos, 1.0);
    vec2 prevUv = (prevClip.xy / max(prevClip.w, 0.0001)) * 0.5 + 0.5;

    bool inPrevBounds =
      prevClip.w > 0.0 &&
      prevUv.x >= 0.0 && prevUv.x <= 1.0 &&
      prevUv.y >= uPrevValidV.x && prevUv.y <= uPrevValidV.y;

    if (!inPrevBounds) {
      vec4 fallbackCol = isFresh ? centerQ : spatialCol;
      pc_fragColor = fallbackCol;
      pc_fragDepth = packDepthToRGBA(fallbackCol.a >= 0.006 ? outDepth : 1.0);
      return;
    }

    vec4 prevCol = texture(tPrevColor, prevUv);
    float prevDepth = unpackRGBAToDepth(texture(tPrevDepth, prevUv));

    // Clamp history tightly to fresh 3x3 neighborhood to eliminate ghosting & plane-wake trails
    vec4 clampedPrev = clamp(prevCol, cMin, cMax);

    vec4 resolvedCol;
    float resolvedDepth;
    if (isFresh) {
      // Freshly raymarched sub-pixel: blend smoothly to eliminate IGN grain, snap on fast disocclusion
      float alphaJump = abs(centerQ.a - prevCol.a);
      float blendFresh = mix(0.42, 0.92, smoothstep(0.10, 0.35, alphaJump));
      resolvedCol = mix(clampedPrev, centerQ, blendFresh);
      resolvedDepth = centerDepth < 0.999 ? centerDepth : outDepth;
    } else {
      // Non-updated sub-pixel: preserve high-res reprojected detail unless strongly disoccluded
      float disocc = abs(prevCol.a - spatialCol.a);
      float fallbackMix = smoothstep(0.28, 0.58, disocc);
      resolvedCol = mix(clampedPrev, spatialCol, fallbackMix);
      resolvedDepth = (fallbackMix < 0.5 && prevDepth < 0.999) ? prevDepth : outDepth;
    }

    // Pre-dilated depth guarantee so single-tap Pass 3A never needs a 4-tap depth fallback!
    if (resolvedCol.a >= 0.006 && resolvedDepth >= 0.999) {
      resolvedDepth = minDepth;
    }

    pc_fragColor = resolvedCol;
    pc_fragDepth = packDepthToRGBA(resolvedCol.a >= 0.006 ? resolvedDepth : 1.0);
  }
`;

// Pass 3A: Single-Tap Bilinear Cloud Composite onto sceneRT (depth-tested against opaque world!)
const COMPOSITE_COLOR_FRAG_GLSL3 = /* glsl */ `
  precision highp float;
  #include <packing>

  layout(location = 0) out vec4 pc_fragColor;

  uniform sampler2D tCloudColor;
  uniform sampler2D tCloudDepth;
  uniform vec2 uValidV;
  in vec2 vUv;

  void main() {
    vec2 uv = vec2(vUv.x, clamp(vUv.y, uValidV.x, uValidV.y));
    vec4 cloud = texture(tCloudColor, uv);
    if (cloud.a < 0.006) discard;

    gl_FragDepth = unpackRGBAToDepth(texture(tCloudDepth, uv));
    pc_fragColor = cloud;
  }
`;

// Pass 3B: Single-Tap Dense Cloud Depth Injection into sceneRT.depthTexture
// Uses identical threshold (0.62) so Pass 3A's outA (<= 0.38 < 0.5) ALWAYS suppresses dark ink dots!
const COMPOSITE_DEPTH_FRAG_GLSL3 = /* glsl */ `
  precision highp float;
  #include <packing>

  layout(location = 0) out vec4 pc_fragColor;

  uniform sampler2D tCloudColor;
  uniform sampler2D tCloudDepth;
  uniform vec2 uValidV;
  in vec2 vUv;

  void main() {
    vec2 uv = vec2(vUv.x, clamp(vUv.y, uValidV.x, uValidV.y));
    float d = unpackRGBAToDepth(texture(tCloudDepth, uv));
    if (d >= 0.9999) discard;

    float a = texture(tCloudColor, uv).a;
    if (a < 0.62) discard;

    gl_FragDepth = d;
    pc_fragColor = vec4(0.0);
  }
`;

/**
 * Pure Perlin-noise volumetric Cloud-Sea Lid + Towering Cloud-World renderer.
 * - Continuous rolling sea of clouds (~52m–102m) with organic Perlin sky rifts
 * - Sweeping Perlin cloud mountain ranges & cumulonimbus peaks rising up to ~295m
 * - True see-through volumetric interior when breaking through the cloud lid
 * - Depth-accurate occlusion across both opaque world and transparent sky FX
 */
export function createVolumetricCloudSystem(renderer, atmosphere, sharedUniforms, isSoftwareGpu = false) {
  const perlinTex = createPerlin3DTexture(48);
  const detailTex = createPerlinDetail3DTexture(32);
  const landscape = createPerlinCloudLandscape(384);

  const cloudScale = isSoftwareGpu ? 0.45 : 0.60;
  const qualitySteps = isSoftwareGpu ? 38.0 : 52.0;

  const size = new THREE.Vector2();
  renderer.getDrawingBufferSize(size);
  let cw = Math.max(2, Math.floor(size.x * cloudScale) & ~1);
  let ch = Math.max(2, Math.floor(size.y * cloudScale) & ~1);
  let qw = Math.max(1, cw >> 1);
  let qh = Math.max(1, ch >> 1);

  function createCloudMRT(w, h) {
    const rt = new THREE.WebGLRenderTarget(w, h, {
      count: 2,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: false,
      stencilBuffer: false,
    });
    rt.textures[1].minFilter = THREE.NearestFilter;
    rt.textures[1].magFilter = THREE.NearestFilter;
    return rt;
  }

  // Quarter-pixel raymarch target (1/4 pixel count of cloudRT!) + ping-pong resolved history targets
  const quarterRT = createCloudMRT(qw, qh);
  const historyRTs = [createCloudMRT(cw, ch), createCloudMRT(cw, ch)];
  let historyIdx = 0;
  let frameIndex = 0;
  let historyValid = false;
  let prevValidVMin = 2.0;
  let prevValidVMax = -1.0;
  let lastCloudTime = 0;

  const prevCamPos = new THREE.Vector3();
  const prevViewProj = new THREE.Matrix4();
  const currViewProj = new THREE.Matrix4();

  const fsGeo = new THREE.BufferGeometry();
  fsGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)
  );
  fsGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));

  const fsCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const camForward = new THREE.Vector3(0, 0, -1);
  const camRight = new THREE.Vector3(1, 0, 0);
  const camUp = new THREE.Vector3(0, 1, 0);
  const camRightTan = new THREE.Vector3(1, 0, 0);
  const camUpTan = new THREE.Vector3(0, 1, 0);
  const camPosScratch = new THREE.Vector3();

  // CPU-precomputed per-frame lighting colors (zero per-pixel recomputation!)
  const preSunCol = new THREE.Color();
  const preDeepShadowCol = new THREE.Color();
  const preUpperAmbientCol = new THREE.Color();
  const preWarmBounceCol = new THREE.Color();

  const raymarchUniforms = {
    tSceneDepth: { value: null },
    uCloudMap: { value: landscape.tex },
    uCloudBounds: { value: landscape.boundsTex },
    uPerlin3D: { value: perlinTex },
    uDetail3D: { value: detailTex },
    uCameraPos: { value: camPosScratch },
    uCamForward: { value: camForward },
    uCamRightTan: { value: camRightTan },
    uCamUpTan: { value: camUpTan },
    uSubpixelUvOffset: { value: new THREE.Vector2(0, 0) },
    uCameraNear: { value: 0.6 },
    uCameraFar: { value: 1800.0 },
    uTime: sharedUniforms.uTime,
    uQualitySteps: { value: qualitySteps },
    uAboveClouds: sharedUniforms.uAboveClouds,
    uTemporalJitter: { value: 0.0 },
    uSunDirection: { value: atmosphere.sunDirection.clone() },
    uSunCol: { value: preSunCol },
    uDeepShadowCol: { value: preDeepShadowCol },
    uUpperAmbientCol: { value: preUpperAmbientCol },
    uWarmBounceCol: { value: preWarmBounceCol },
    uZenithColor: { value: atmosphere.skyZenith.clone() },
    uMidColor: { value: atmosphere.skyMid.clone() },
    uHorizonColor: { value: atmosphere.skyHorizon.clone() },
    uHorizonBlush: { value: atmosphere.horizonBlush.clone() },
    uHorizonFogColor: sharedUniforms.uHorizonFogColor,
  };

  const raymarchMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: RAY_VERT_GLSL3,
    fragmentShader: RAYMARCH_FRAG_GLSL3,
    uniforms: raymarchUniforms,
    depthTest: false,
    depthWrite: false,
  });
  const raymarchScene = new THREE.Scene();
  const raymarchMesh = new THREE.Mesh(fsGeo, raymarchMat);
  raymarchMesh.frustumCulled = false;
  raymarchScene.add(raymarchMesh);

  const resolveUniforms = {
    tQuarterColor: { value: quarterRT.textures[0] },
    tQuarterDepth: { value: quarterRT.textures[1] },
    tPrevColor: { value: historyRTs[0].textures[0] },
    tPrevDepth: { value: historyRTs[0].textures[1] },
    uQuarterSize: { value: new THREE.Vector2(qw, qh) },
    uQuarterValidY: { value: new THREE.Vector2(0, qh - 1) },
    uQuarterValidV: { value: new THREE.Vector2(0.0, 1.0) },
    uSubpixelOffset: { value: new THREE.Vector2(0, 0) },
    uPrevValidV: { value: new THREE.Vector2(2.0, -1.0) },
    uHistoryValid: { value: 0.0 },
    uCameraPos: { value: camPosScratch },
    uCamForward: { value: camForward },
    uCamRightTan: { value: camRightTan },
    uCamUpTan: { value: camUpTan },
    uSubpixelUvOffset: { value: new THREE.Vector2(0, 0) },
    uCameraNear: { value: 0.6 },
    uCameraFar: { value: 1800.0 },
    uPrevViewProj: { value: prevViewProj },
    uWindDelta: { value: new THREE.Vector3(0, 0, 0) },
  };
  const resolveMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: RAY_VERT_GLSL3,
    fragmentShader: TEMPORAL_RESOLVE_FRAG_GLSL3,
    uniforms: resolveUniforms,
    depthTest: false,
    depthWrite: false,
  });
  const resolveScene = new THREE.Scene();
  const resolveMesh = new THREE.Mesh(fsGeo, resolveMat);
  resolveMesh.frustumCulled = false;
  resolveScene.add(resolveMesh);

  const compositeUniforms = {
    tCloudColor: { value: historyRTs[0].textures[0] },
    tCloudDepth: { value: historyRTs[0].textures[1] },
    uValidV: { value: new THREE.Vector2(0.0, 1.0) },
  };
  const compositeColorMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: FULLSCREEN_VERT_GLSL3,
    fragmentShader: COMPOSITE_COLOR_FRAG_GLSL3,
    uniforms: compositeUniforms,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    depthFunc: THREE.LessEqualDepth,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  const compositeColorScene = new THREE.Scene();
  const compositeColorMesh = new THREE.Mesh(fsGeo, compositeColorMat);
  compositeColorMesh.frustumCulled = false;
  compositeColorScene.add(compositeColorMesh);

  const compositeDepthMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: FULLSCREEN_VERT_GLSL3,
    fragmentShader: COMPOSITE_DEPTH_FRAG_GLSL3,
    uniforms: compositeUniforms,
    transparent: false,
    colorWrite: false,
    depthTest: true,
    depthWrite: true,
    depthFunc: THREE.LessEqualDepth,
  });
  const compositeDepthScene = new THREE.Scene();
  const compositeDepthMesh = new THREE.Mesh(fsGeo, compositeDepthMat);
  compositeDepthMesh.frustumCulled = false;
  compositeDepthScene.add(compositeDepthMesh);

  const mistColorScratch = new THREE.Color('#ffffff');
  const _sampleCamOut = { inside: 0, lift: 0 };
  const _samplePlaneOut = { inside: 0, lift: 0 };
  let smoothImmersion = 0;

  const cloudFieldState = {
    immersion: 0,
    lift: 0,
    aboveClouds: 0,
    mistColor: mistColorScratch,
  };

  function sampleLandscapeCPU(wx, wy, wz, elapsedTime, out) {
    if (wy < CLOUD_MIN_Y - 12 || wy > CLOUD_MAX_Y + 12) {
      out.inside = 0;
      out.lift = 0;
      return out;
    }
    const slabH = Math.max(0, Math.min(1, (wy - CLOUD_MIN_Y) / (CLOUD_MAX_Y - CLOUD_MIN_Y)));
    const windX = elapsedTime * 1.10 + slabH * slabH * 36.0;
    const windZ = elapsedTime * 0.34 - slabH * slabH * 16.0;
    let u = ((wx - windX) / WEATHER_SPAN) % 1.0;
    let v = ((wz - windZ) / WEATHER_SPAN) % 1.0;
    if (u < 0) u += 1.0;
    if (v < 0) v += 1.0;

    const sx = Math.floor(u * landscape.size) % landscape.size;
    const sy = Math.floor(v * landscape.size) % landscape.size;
    const idx = sy * landscape.size + sx;
    const lid = landscape.cpuLid[idx];
    const tower = landscape.cpuTower[idx];
    const swell = landscape.cpuWave[idx];

    const lidBase = CLOUD_MIN_Y + (1.0 - swell) * 11.0;
    const lidTop = 76.0 + swell * 25.0 + tower * 16.0;

    let inside = 0;
    let lift = 0;

    if (lid > 0.08 && wy >= lidBase && wy <= lidTop) {
      const lh = (wy - lidBase) / Math.max(8, lidTop - lidBase);
      const env = Math.sin(Math.max(0, Math.min(1, lh)) * Math.PI);
      inside = Math.max(inside, lid * Math.pow(env, 0.55));
      lift = Math.max(lift, lid * 0.42);
    }

    if (lid > 0.18 && wy > lidTop - 6 && wy < lidTop + 26) {
      const prox = 1.0 - Math.max(0, wy - lidTop) / 26.0;
      lift = Math.max(lift, lid * prox * 0.48);
    }

    if (tower > 0.06 && wy >= 68) {
      const tTop = Math.min(CLOUD_MAX_Y - 6, 72 + 32 + Math.pow(tower, 1.02) * 204.0);
      if (wy <= tTop + 14) {
        const th = Math.max(0, Math.min(1, (wy - 68) / Math.max(12, tTop - 68)));
        const env = Math.sin(th * Math.PI);
        inside = Math.max(inside, tower * Math.pow(env, 0.5) * 0.9);
        lift = Math.max(lift, Math.min(1.0, (0.45 + 0.65 * tower) * (0.4 + 0.6 * env)));
      }
    }

    out.inside = inside;
    out.lift = lift;
    return out;
  }

  function syncLightingPalette(currentAtmo, aboveSmooth) {
    const ct = currentAtmo.cloudTop;
    const cb = currentAtmo.cloudBelly;
    const mid = currentAtmo.skyMid;
    const sh = currentAtmo.shadowTint;
    const sl = currentAtmo.sunLightColor;
    const sc = currentAtmo.sunColor;
    const hb = currentAtmo.horizonBlush;

    const ctLum = ct.r * 0.299 + ct.g * 0.587 + ct.b * 0.114;
    const nightT = Math.max(0, Math.min(1, (0.55 - ctLum) / (0.55 - 0.22)));
    const isNight = nightT * nightT * (3.0 - 2.0 * nightT);

    // sunCol
    const sunMul = 1.18 + (1.32 - 1.18) * aboveSmooth;
    const dayR = sl.r * sunMul + 0.08;
    const dayG = sl.g * sunMul + 0.08;
    const dayB = sl.b * sunMul + 0.06;
    const nightMix = isNight * 0.72;
    preSunCol.setRGB(
      dayR + (sc.r * 0.92 - dayR) * nightMix,
      dayG + (sc.g * 0.92 - dayG) * nightMix,
      dayB + (sc.b * 0.92 - dayB) * nightMix
    );

    // deepShadowCol
    const dsR = mid.r * 0.64 * 0.66 + sh.r * 0.56 * 0.34;
    const dsG = mid.g * 0.64 * 0.66 + sh.g * 0.56 * 0.34;
    const dsB = mid.b * 0.64 * 0.66 + sh.b * 0.56 * 0.34;
    preDeepShadowCol.setRGB(
      dsR * 0.76 + cb.r * 0.72 * 0.24,
      dsG * 0.76 + cb.g * 0.72 * 0.24,
      dsB * 0.76 + cb.b * 0.72 * 0.24
    );

    // upperAmbientCol
    const uaR = mid.r * 0.78 * 0.38 + ct.r * 0.92 * 0.62;
    const uaG = mid.g * 0.78 * 0.38 + ct.g * 0.92 * 0.62;
    const uaB = mid.b * 0.78 * 0.38 + ct.b * 0.92 * 0.62;
    preUpperAmbientCol.setRGB(
      uaR * 0.84 + cb.r * 0.84 * 0.16,
      uaG * 0.84 + cb.g * 0.84 * 0.16,
      uaB * 0.84 + cb.b * 0.84 * 0.16
    );

    // warmBounceCol
    const wbMul = 1.18 + (0.45 - 1.18) * isNight;
    preWarmBounceCol.setRGB(
      (hb.r * 0.42 + sc.r * 0.58) * wbMul,
      (hb.g * 0.42 + sc.g * 0.58) * wbMul,
      (hb.b * 0.42 + sc.b * 0.58) * wbMul
    );
  }

  function update(dt, playerPos, currentAtmo, cameraPos = playerPos) {
    raymarchUniforms.uSunDirection.value.copy(currentAtmo.sunDirection);
    raymarchUniforms.uZenithColor.value.copy(currentAtmo.skyZenith);
    raymarchUniforms.uMidColor.value.copy(currentAtmo.skyMid);
    raymarchUniforms.uHorizonColor.value.copy(currentAtmo.skyHorizon);
    raymarchUniforms.uHorizonBlush.value.copy(currentAtmo.horizonBlush);

    const tNow = sharedUniforms.uTime.value;
    const refPos = cameraPos || playerPos;
    const aboveSmooth = sharedUniforms.uAboveClouds.value;

    syncLightingPalette(currentAtmo, aboveSmooth);

    sampleLandscapeCPU(refPos.x, refPos.y, refPos.z, tNow, _sampleCamOut);
    sampleLandscapeCPU(playerPos.x, playerPos.y, playerPos.z, tNow, _samplePlaneOut);

    const immBlend = dt > 0 ? 1 - Math.exp(-4.5 * dt) : 1.0;
    smoothImmersion += (_sampleCamOut.inside * 0.44 - smoothImmersion) * immBlend;
    cloudFieldState.immersion = smoothImmersion;
    cloudFieldState.lift = _samplePlaneOut.lift;
    cloudFieldState.aboveClouds = aboveSmooth;
    mistColorScratch.copy(currentAtmo.cloudTop).lerp(currentAtmo.sunLightColor, 0.28);

    return cloudFieldState;
  }

  function invalidateHistory() {
    historyValid = false;
    prevValidVMin = 2.0;
    prevValidVMax = -1.0;
  }

  function resize(fullW, fullH) {
    cw = Math.max(2, Math.floor(fullW * cloudScale) & ~1);
    ch = Math.max(2, Math.floor(fullH * cloudScale) & ~1);
    qw = Math.max(1, cw >> 1);
    qh = Math.max(1, ch >> 1);

    quarterRT.setSize(qw, qh);
    historyRTs[0].setSize(cw, ch);
    historyRTs[1].setSize(cw, ch);
    resolveUniforms.uQuarterSize.value.set(qw, qh);
    invalidateHistory();
  }

  /**
   * Computes exact vertical UV range [vMin, vMax] where world rays can reach [CLOUD_MIN_Y, CLOUD_MAX_Y]
   * within MAX_RAY_DIST. Clips 45–85% of viewport pixels during normal valley/horizon flight!
   */
  const _scissorOut = { vMin: 0, vMax: 1, skip: false };
  function computeCloudVerticalBounds(camY, fwdY, rightTanY, upTanY) {
    _scissorOut.vMin = 0;
    _scissorOut.vMax = 1;
    _scissorOut.skip = false;

    if (upTanY <= 0.001) return _scissorOut;

    if (camY < CLOUD_MIN_Y) {
      const minRayY = (CLOUD_MIN_Y - camY) / MAX_RAY_DIST;
      const nyMin = (minRayY - fwdY - Math.abs(rightTanY)) / upTanY;
      if (nyMin >= 1.0) {
        _scissorOut.skip = true;
        return _scissorOut;
      }
      if (nyMin > -1.0) {
        _scissorOut.vMin = (nyMin + 1.0) * 0.5;
      }
    } else if (camY > CLOUD_MAX_Y) {
      const maxRayY = (CLOUD_MAX_Y - camY) / MAX_RAY_DIST;
      const nyMax = (maxRayY - fwdY + Math.abs(rightTanY)) / upTanY;
      if (nyMax <= -1.0) {
        _scissorOut.skip = true;
        return _scissorOut;
      }
      if (nyMax < 1.0) {
        _scissorOut.vMax = (nyMax + 1.0) * 0.5;
      }
    }
    return _scissorOut;
  }

  function renderIntoSceneRT(sceneRT, activeCamera) {
    const fullW = sceneRT.width;
    const fullH = sceneRT.height;

    // Extract camera basis directly from matrixWorld (zero extra allocations)
    const me = activeCamera.matrixWorld.elements;
    camRight.set(me[0], me[1], me[2]);
    camUp.set(me[4], me[5], me[6]);
    camForward.set(-me[8], -me[9], -me[10]);
    camPosScratch.set(me[12], me[13], me[14]);

    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(activeCamera.fov * 0.5));
    camRightTan.copy(camRight).multiplyScalar(tanHalfFov * activeCamera.aspect);
    camUpTan.copy(camUp).multiplyScalar(tanHalfFov);

    // Analytical vertical viewport scissor bounds for [CLOUD_MIN_Y, CLOUD_MAX_Y]
    const bounds = computeCloudVerticalBounds(camPosScratch.y, camForward.y, camRightTan.y, camUpTan.y);

    // Current view-projection matrix for next frame's reprojection
    currViewProj.multiplyMatrices(activeCamera.projectionMatrix, activeCamera.matrixWorldInverse);
    const tNow = sharedUniforms.uTime.value;
    const dtCloud = Math.max(0, Math.min(0.1, tNow - lastCloudTime));

    if (bounds.skip) {
      prevViewProj.copy(currViewProj);
      prevCamPos.copy(camPosScratch);
      lastCloudTime = tNow;
      prevValidVMin = 2.0;
      prevValidVMax = -1.0;
      return;
    }

    // Invalidate temporal history if camera teleported (biome/level reset)
    if (historyValid && camPosScratch.distanceToSquared(prevCamPos) > 625.0) {
      historyValid = false;
    }

    // Compute scissor rectangles with a 2-quarter-texel (= 4-cloud-texel) safety border
    const qy0 = Math.max(0, Math.floor(bounds.vMin * qh) - 2);
    const qy1 = Math.min(qh, Math.ceil(bounds.vMax * qh) + 2);
    const qHeight = qy1 - qy0;

    const cy0 = qy0 * 2;
    const cy1 = qy1 * 2;
    const cHeight = cy1 - cy0;

    const fy0 = Math.max(0, Math.floor((cy0 / ch) * fullH));
    const fy1 = Math.min(fullH, Math.ceil((cy1 / ch) * fullH));
    const fHeight = fy1 - fy0;

    if (qHeight <= 0 || cHeight <= 0 || fHeight <= 0) {
      prevViewProj.copy(currViewProj);
      prevCamPos.copy(camPosScratch);
      lastCloudTime = tNow;
      prevValidVMin = 2.0;
      prevValidVMax = -1.0;
      return;
    }

    const phase = frameIndex & 3;
    const ox = BAYER_2X2[phase][0];
    const oy = BAYER_2X2[phase][1];

    raymarchUniforms.tSceneDepth.value = sceneRT.depthTexture;
    raymarchUniforms.uCameraNear.value = activeCamera.near;
    raymarchUniforms.uCameraFar.value = activeCamera.far;
    raymarchUniforms.uSubpixelUvOffset.value.set((ox - 0.5) / cw, (oy - 0.5) / ch);
    raymarchUniforms.uTemporalJitter.value = ((frameIndex & 31) * 0.61803399) % 1.0;

    const prevRT = historyRTs[historyIdx];
    const currRT = historyRTs[1 - historyIdx];

    resolveUniforms.tPrevColor.value = prevRT.textures[0];
    resolveUniforms.tPrevDepth.value = prevRT.textures[1];
    resolveUniforms.uQuarterValidY.value.set(qy0, qy1 - 1);
    resolveUniforms.uQuarterValidV.value.set((qy0 + 0.5) / qh, (qy1 - 0.5) / qh);
    resolveUniforms.uSubpixelOffset.value.set(ox, oy);
    resolveUniforms.uPrevValidV.value.set(prevValidVMin, prevValidVMax);
    resolveUniforms.uHistoryValid.value = historyValid ? 1.0 : 0.0;
    resolveUniforms.uCameraNear.value = activeCamera.near;
    resolveUniforms.uCameraFar.value = activeCamera.far;
    resolveUniforms.uWindDelta.value.set(dtCloud * 1.10, 0.0, dtCloud * 0.34);

    const currValidVMin = (cy0 + 0.5) / ch;
    const currValidVMax = (cy1 - 0.5) / ch;
    compositeUniforms.tCloudColor.value = currRT.textures[0];
    compositeUniforms.tCloudDepth.value = currRT.textures[1];
    compositeUniforms.uValidV.value.set(currValidVMin, currValidVMax);

    const prevAutoClear = renderer.autoClear;
    renderer.autoClear = false;

    // Pass 2A: 2x2 Interleaved Quarter-Pixel Cloud Raymarching (scissored BEFORE setRenderTarget!)
    quarterRT.scissor.set(0, qy0, qw, qHeight);
    quarterRT.scissorTest = qHeight < qh;
    renderer.setRenderTarget(quarterRT);
    renderer.render(raymarchScene, fsCamera);
    quarterRT.scissorTest = false;

    // Pass 2B: Temporal Reprojection & Anti-Ghosting Resolve into 0.60x currRT (scissored!)
    currRT.scissor.set(0, cy0, cw, cHeight);
    currRT.scissorTest = cHeight < ch;
    renderer.setRenderTarget(currRT);
    renderer.render(resolveScene, fsCamera);
    currRT.scissorTest = false;

    // Pass 3A + 3B: Single-Tap Bilinear Composite + Depth Injection onto sceneRT (scissored!)
    sceneRT.scissor.set(0, fy0, fullW, fHeight);
    sceneRT.scissorTest = fHeight < fullH;
    renderer.setRenderTarget(sceneRT);
    renderer.render(compositeColorScene, fsCamera);
    renderer.render(compositeDepthScene, fsCamera);

    // Restore full-viewport scissor on sceneRT immediately so Pass 4 (Layer 1 FX) is unclipped
    sceneRT.scissor.set(0, 0, fullW, fullH);
    sceneRT.scissorTest = false;
    renderer.setScissorTest(false);
    renderer.autoClear = prevAutoClear;

    // Advance temporal state for next frame
    historyIdx = 1 - historyIdx;
    historyValid = true;
    prevValidVMin = currValidVMin;
    prevValidVMax = currValidVMax;
    prevViewProj.copy(currViewProj);
    prevCamPos.copy(camPosScratch);
    lastCloudTime = tNow;
    frameIndex++;
  }

  function getCloudFieldState() {
    return cloudFieldState;
  }

  function dispose() {
    perlinTex.dispose();
    detailTex.dispose();
    landscape.tex.dispose();
    landscape.boundsTex.dispose();
    quarterRT.dispose();
    historyRTs[0].dispose();
    historyRTs[1].dispose();
    fsGeo.dispose();
    raymarchMat.dispose();
    resolveMat.dispose();
    compositeColorMat.dispose();
    compositeDepthMat.dispose();
  }

  return {
    update,
    resize,
    renderIntoSceneRT,
    getCloudFieldState,
    invalidateHistory,
    dispose,
  };
}
