import * as THREE from 'three';

export const CLOUD_MIN_Y = 50.0;
export const CLOUD_LID_TOP = 102.0;
export const CLOUD_MAX_Y = 305.0;
const WEATHER_SPAN = 2200.0; // Vast seamless tileable Perlin cloud ocean (meters)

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
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  const fx = px - ix;
  const fy = py - iy;
  // Quintic C2 fade curve: 6t^5 - 15t^4 + 10t^3
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);

  const x0 = ((ix & mask) + offset) & 255;
  const x1 = (((ix + 1) & mask) + offset) & 255;
  const y0 = iy & mask;
  const y1 = (iy + 1) & mask;

  const a0 = PERM[PERM[x0] + y0];
  const b0 = PERM[PERM[x1] + y0];
  const a1 = PERM[PERM[x0] + y1];
  const b1 = PERM[PERM[x1] + y1];

  const n00 = grad2(a0, fx, fy);
  const n10 = grad2(b0, fx - 1, fy);
  const n01 = grad2(a1, fx, fy - 1);
  const n11 = grad2(b1, fx - 1, fy - 1);

  const nx0 = n00 + (n10 - n00) * ux;
  const nx1 = n01 + (n11 - n01) * ux;
  return (nx0 + (nx1 - nx0) * uy) * 0.72;
}

/**
 * Seamless tileable 3D Gradient Perlin noise (period must be power of 2).
 * Returns smooth values roughly in [-1, 1].
 */
function tileablePerlin3D(u, v, w, period, offset) {
  const mask = period - 1;
  const px = u * period;
  const py = v * period;
  const pz = w * period;
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  const iz = Math.floor(pz);
  const fx = px - ix;
  const fy = py - iy;
  const fz = pz - iz;

  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const uz = fz * fz * fz * (fz * (fz * 6 - 15) + 10);

  const x0 = ((ix & mask) + offset) & 255;
  const x1 = (((ix + 1) & mask) + offset) & 255;
  const y0 = iy & mask;
  const y1 = (iy + 1) & mask;
  const z0 = iz & mask;
  const z1 = (iz + 1) & mask;

  const A = PERM[x0] + y0;
  const AA = PERM[A] + z0;
  const AB = PERM[A] + z1;
  const B = PERM[x1] + y0;
  const BA = PERM[B] + z0;
  const BB = PERM[B] + z1;
  const A1 = PERM[x0] + y1;
  const AA1 = PERM[A1] + z0;
  const AB1 = PERM[A1] + z1;
  const B1 = PERM[x1] + y1;
  const BA1 = PERM[B1] + z0;
  const BB1 = PERM[B1] + z1;

  const l0 = grad3(PERM[AA], fx, fy, fz) + (grad3(PERM[BA], fx - 1, fy, fz) - grad3(PERM[AA], fx, fy, fz)) * ux;
  const l1 = grad3(PERM[AA1], fx, fy - 1, fz) + (grad3(PERM[BA1], fx - 1, fy - 1, fz) - grad3(PERM[AA1], fx, fy - 1, fz)) * ux;
  const l2 = grad3(PERM[AB], fx, fy, fz - 1) + (grad3(PERM[BB], fx - 1, fy, fz - 1) - grad3(PERM[AB], fx, fy, fz - 1)) * ux;
  const l3 = grad3(PERM[AB1], fx, fy - 1, fz - 1) + (grad3(PERM[BB1], fx - 1, fy - 1, fz - 1) - grad3(PERM[AB1], fx, fy - 1, fz - 1)) * ux;

  const m0 = l0 + (l1 - l0) * uy;
  const m1 = l2 + (l3 - l2) * uy;
  return (m0 + (m1 - m0) * uz) * 0.92;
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
    // Smooth convex billow dome: 1 - |n| with C1-softened fold
    const b = 1.0 - Math.sqrt(n * n + 0.015);
    sum += b * amp;
    norm += amp;
    amp *= 0.48;
    p *= 2;
  }
  return Math.max(0, Math.min(1, sum / norm));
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
  const inv = 1.0 / size;

  for (let z = 0; z < size; z++) {
    const w = (z + 0.5) * inv;
    for (let y = 0; y < size; y++) {
      const v = (y + 0.5) * inv;
      for (let x = 0; x < size; x++) {
        const u = (x + 0.5) * inv;

        const n4 = tileablePerlin3D(u, v, w, 4, 11);
        const n8 = tileablePerlin3D(u, v, w, 8, 59);
        const n16 = tileablePerlin3D(u, v, w, 16, 131);

        // R: Pure smooth multi-octave Perlin FBM
        const fbm = (n4 * 0.56 + n8 * 0.29 + n16 * 0.15) * 0.5 + 0.5;

        // G: Soft convex billow Perlin (1 - sqrt(n^2 + eps) avoids sharp creases!)
        const b4 = 1.0 - Math.sqrt(n4 * n4 + 0.02);
        const b8 = 1.0 - Math.sqrt(n8 * n8 + 0.02);
        const b16 = 1.0 - Math.sqrt(n16 * n16 + 0.02);
        const billow = b4 * 0.54 + b8 * 0.30 + b16 * 0.16;

        // B: Offset medium Perlin for organic lateral flow & domain-warped shelves
        const flow = tileablePerlin3D(u, v, w, 4, 197) * 0.65 + n8 * 0.35;
        const flowNorm = flow * 0.5 + 0.5;

        // A: High-frequency Perlin micro-texture
        const fine = (n8 * 0.42 + n16 * 0.58) * 0.5 + 0.5;

        data[ptr++] = Math.round(Math.max(0, Math.min(1, fbm)) * 255);
        data[ptr++] = Math.round(Math.max(0, Math.min(1, billow)) * 255);
        data[ptr++] = Math.round(Math.max(0, Math.min(1, flowNorm)) * 255);
        data[ptr++] = Math.round(Math.max(0, Math.min(1, fine)) * 255);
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
  const inv = 1.0 / size;

  for (let z = 0; z < size; z++) {
    const w = (z + 0.5) * inv;
    for (let y = 0; y < size; y++) {
      const v = (y + 0.5) * inv;
      for (let x = 0; x < size; x++) {
        const u = (x + 0.5) * inv;
        const n4 = tileablePerlin3D(u, v, w, 4, 73);
        const n8 = tileablePerlin3D(u, v, w, 8, 163);
        const fbm = (n4 * 0.62 + n8 * 0.38) * 0.5 + 0.5;
        const billow = (1.0 - Math.sqrt(n4 * n4 + 0.02)) * 0.62 + (1.0 - Math.sqrt(n8 * n8 + 0.02)) * 0.38;
        const wisp = tileablePerlin3D(u, v, w, 4, 223) * 0.5 + 0.5;

        data[ptr++] = Math.round(Math.max(0, Math.min(1, fbm)) * 255);
        data[ptr++] = Math.round(Math.max(0, Math.min(1, billow)) * 255);
        data[ptr++] = Math.round(Math.max(0, Math.min(1, wisp)) * 255);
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
 * Generates a 384x384 seamless RGBA8 Pure Multi-Octave Domain-Warped Gradient Perlin
 * Cloud-Sea Lid & Towering Cloud-Mountain Heightfield (ZERO circular primitive stamps!):
 *
 *   R = Cloud Sea Lid coverage (~80% continuous rolling sea of clouds with ~20% organic Perlin sky rifts!)
 *   G = Towering Perlin Cumulonimbus Mountain elevation rising organically right out of the cloud sea (0..1)
 *   B = Rolling Cloud Sea swell elevation (undulates both ceiling underside & sunlit ocean waves!)
 *   A = High-altitude wispy Perlin cirrus ribbons (Y = 215m..295m)
 */
function createPerlinCloudLandscape(size = 384) {
  const data = new Uint8Array(size * size * 4);
  const cpuLid = new Float32Array(size * size);
  const cpuTower = new Float32Array(size * size);
  const cpuWave = new Float32Array(size * size);

  const inv = 1.0 / size;
  let ptr = 0;

  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) * inv;
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) * inv;

      // 1. Smooth two-stage Perlin domain warp (creates sweeping jet-stream curves & organic rifts!)
      const qx = tileablePerlin2D(u, v, 4, 17) * 0.085 + tileablePerlin2D(u, v, 8, 41) * 0.032;
      const qy = tileablePerlin2D(u, v, 4, 79) * 0.085 + tileablePerlin2D(u, v, 8, 107) * 0.032;
      const wu = (u + qx + 2.0) % 1.0;
      const wv = (v + qy + 2.0) % 1.0;

      // Secondary deeper warp for sinuous towering cloud mountain ranges
      const rx = tileablePerlin2D(wu, wv, 4, 149) * 0.065;
      const ry = tileablePerlin2D(wu, wv, 4, 181) * 0.065;
      const mu = (wu + rx + 2.0) % 1.0;
      const mv = (wv + ry + 2.0) % 1.0;

      // 2. THE CLOUD SEA LID (R): Continuous rolling blanket (~74% sky cover) with dramatic sinuous Perlin rifts!
      //    Leaves luminous sky breaks visible from the valley below while forming an endless cloud ocean from above.
      const lidRaw = perlinFbm2D(wu, wv, 4, 4, 23);
      const riftDetail = perlinFbm2D(u, v, 8, 3, 97);
      const lidField = lidRaw * 0.74 + riftDetail * 0.26;
      const lidT = Math.max(0, Math.min(1, (lidField - 0.385) / 0.21));
      const lidCov = lidT * lidT * (3.0 - 2.0 * lidT);

      // 3. TOWERING PERLIN CLOUD MOUNTAINS (G): Rising dramatically right out of the cloud sea!
      const macroMass = perlinFbm2D(mu, mv, 4, 3, 131);
      const billowRidge = billowPerlin2D(mu, mv, 4, 4, 173);
      const finePeaks = billowPerlin2D(wu, wv, 8, 3, 211);

      const mountainSignal = macroMass * 0.42 + billowRidge * 0.40 + finePeaks * 0.18;
      const mNorm = Math.max(0, Math.min(1, (mountainSignal - 0.47) / 0.33));
      const towerElev = Math.pow(mNorm, 1.18) * Math.min(1.0, lidCov * 1.25);

      // 4. ROLLING CLOUD-SEA SWELLS (B): Undulating waves across the entire ocean of clouds!
      const waveA = billowPerlin2D(wu, wv, 8, 3, 59);
      const waveB = perlinFbm2D(u, v, 16, 2, 113);
      const swell = Math.max(0, Math.min(1, waveA * 0.68 + waveB * 0.32));

      // 5. HIGH-ALTITUDE STRATOSPHERIC CIRRUS RIBBONS (A): Wind-stretched feathery wisps!
      const cirrusU = (u * 2.0 + qx * 1.4 + 2.0) % 1.0;
      const cirrusRaw = perlinFbm2D(cirrusU, wv, 4, 4, 229);
      const cirrus = Math.max(0, Math.min(1, (cirrusRaw - 0.56) / 0.28));

      const idx = y * size + x;
      cpuLid[idx] = lidCov;
      cpuTower[idx] = towerElev;
      cpuWave[idx] = swell;

      data[ptr++] = Math.round(lidCov * 255);
      data[ptr++] = Math.round(towerElev * 255);
      data[ptr++] = Math.round(swell * 255);
      data[ptr++] = Math.round(cirrus * 255);
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;

  return { tex, size, cpuLid, cpuTower, cpuWave };
}

// ============================================================================
// GLSL ES 3.00 Pure Perlin Cloud-Sea Lid & Towering Cloud-World Raymarcher
// ============================================================================

const FULLSCREEN_VERT_GLSL3 = /* glsl */ `
  out vec2 vUv;
  void main() {
    vUv = uv;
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
  uniform sampler3D uPerlin3D;
  uniform sampler3D uDetail3D;

  uniform mat4 uInvProjection;
  uniform mat4 uCameraWorld;
  uniform vec3 uCameraForward;
  uniform float uCameraNear;
  uniform float uCameraFar;
  uniform vec2 uCloudResolution;
  uniform float uTime;
  uniform float uQualitySteps;
  uniform float uAboveClouds; // 0 below lid -> 1 soaring above the cloud sea!

  // Live biome atmosphere uniforms
  uniform vec3 uSunDirection;
  uniform vec3 uSunColor;
  uniform vec3 uSunLightColor;
  uniform vec3 uZenithColor;
  uniform vec3 uMidColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uHorizonBlush;
  uniform vec3 uFogColor;
  uniform vec3 uShadowTint;
  uniform vec3 uCloudTop;
  uniform vec3 uCloudBelly;

  in vec2 vUv;

  const float CLOUD_MIN_Y = ${CLOUD_MIN_Y.toFixed(1)};
  const float CLOUD_MAX_Y = ${CLOUD_MAX_Y.toFixed(1)};
  const float INV_WEATHER_SPAN = ${(1.0 / WEATHER_SPAN).toFixed(8)};
  const float MAX_RAY_DIST = 1200.0;

  float remap(float v, float lo, float hi, float nLo, float nHi) {
    return nLo + (v - lo) * (nHi - nLo) / max(hi - lo, 0.0001);
  }

  float ign(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
  }

  float hgPhase(float cosTheta, float g) {
    float g2 = g * g;
    float denom = max(1.0 + g2 - 2.0 * g * cosTheta, 0.032);
    return (1.0 - g2) / (4.0 * 3.14159265 * pow(denom, 1.5));
  }

  // Pure multi-octave 3D Gradient Perlin cloud density:
  //   Layer 1: Vast rolling Cloud-Sea Lid (Y ~ 52m -> 96m) with organic Perlin sky rifts
  //   Layer 2: Sweeping Perlin Cloud Mountains & Towering Cumulonimbus rising out of the sea (up to 290m!)
  //   Layer 3: High-altitude ethereal wispy Perlin cirrus ribbons (Y ~ 215m -> 295m)
  float sampleCloudDensity(vec3 p, float lodBias, bool doDetail, out float outHeightFrac, out float outIsLid) {
    outHeightFrac = 0.5;
    outIsLid = 0.0;
    if (p.y < CLOUD_MIN_Y || p.y > CLOUD_MAX_Y) return 0.0;

    float slabH = clamp((p.y - CLOUD_MIN_Y) / (CLOUD_MAX_Y - CLOUD_MIN_Y), 0.0, 1.0);
    vec2 windDrift = vec2(uTime * 1.10, uTime * 0.34);

    // Smooth 3D Perlin lateral flow creates organic wind-sculpted curves & overhangs (ZERO chunky primitives!)
    vec3 pCoord = (p - vec3(windDrift.x, uTime * 0.18, windDrift.y)) * 0.0052;
    vec4 perlin = texture(uPerlin3D, pCoord);
    vec2 flowWarp = (vec2(perlin.b, perlin.r) - 0.5) * mix(14.0, 44.0, slabH);
    vec2 leanOffset = vec2(slabH * slabH * 36.0, -slabH * slabH * 16.0);

    vec2 wUv = (p.xz - windDrift - leanOffset + flowWarp) * INV_WEATHER_SPAN;
    vec4 map = texture(uCloudMap, wUv);

    float lidCov = map.r;      // Continuous rolling Cloud Sea Lid (~80% coverage, ~20% organic sky rifts)
    float towerElev = map.g;   // Sweeping Perlin cloud mountain ridges & cumulonimbus towers (0..1)
    float swell = map.b;       // Rolling ocean swell height across the cloud sea (0..1)
    float cirrus = map.a;      // High stratospheric wispy Perlin cirrus ribbons

    float density = 0.0;

    // -------------------------------------------------------------------------
    // LAYER 1: THE ROLLING SEA-OF-CLOUDS LID (Y ~ 52m -> 102m)
    //   Acts as a true atmospheric ceiling from below & an endless sunlit cloud ocean from above!
    // -------------------------------------------------------------------------
    if (lidCov > 0.02 && p.y < 114.0) {
      float lidBase = CLOUD_MIN_Y + (1.0 - swell) * 11.0;
      float lidTop = 76.0 + swell * 25.0 + towerElev * 16.0;

      if (p.y >= lidBase && p.y <= lidTop) {
        float lh = clamp((p.y - lidBase) / max(lidTop - lidBase, 8.0), 0.0, 1.0);

        // Smooth rolling cloud wave profile (sculpted underside billows + sunlit ocean swells on top!)
        float botSoft = smoothstep(0.0, 0.24, lh + (0.5 - perlin.g) * 0.26);
        float topWave = 1.0 - smoothstep(0.50, 1.0, lh + (0.5 - perlin.g) * 0.38);
        float lidProfile = botSoft * topWave;

        // Smooth Perlin-Billow sculpting across the cloud sea (silky rolling waves, never blocky!)
        float seaPerlin = mix(perlin.r, perlin.g, 0.58);
        float lidField = clamp(remap(seaPerlin * lidProfile, 1.0 - lidCov * 0.96, 1.0, 0.0, 1.0), 0.0, 1.0);

        if (doDetail && lidField > 0.008) {
          vec3 dCoord = (p - vec3(windDrift.x * 1.2, uTime * 0.35, windDrift.y * 1.2)) * 0.017;
          vec3 det = texture(uDetail3D, dCoord).rgb;
          float detSmooth = mix(det.r, det.g, 0.55);
          // Feathery wisps at rift rims, smooth rolling billows on top swells!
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

    // -------------------------------------------------------------------------
    // LAYER 2: TOWERING PERLIN CLOUD MOUNTAINS & CUMULONIMBUS PEAKS (Y ~ 72m -> 295m)
    //   Rises organically out of the Cloud Sea Lid like sunlit alpine peaks above the ocean!
    // -------------------------------------------------------------------------
    if (towerElev > 0.03 && p.y >= 68.0) {
      float tBase = 68.0 + (1.0 - swell) * 8.0;
      float tHeight = 32.0 + pow(towerElev, 1.02) * 204.0;
      float tTop = min(CLOUD_MAX_Y - 6.0, tBase + tHeight);

      if (p.y >= tBase && p.y <= tTop) {
        float th = clamp((p.y - tBase) / max(tTop - tBase, 12.0), 0.0, 1.0);

        // Smooth mountain rise from the sea -> tapering billowy cliffs -> overhanging anvil crown on tall peaks!
        float riseGrad = smoothstep(0.0, 0.12, th);
        float crownGrad = 1.0 - smoothstep(0.70, 1.0, th);

        // Sweeping anvil shelf flare at the top of colossal Perlin peaks (towerElev > 0.55)
        float isPeak = smoothstep(0.42, 0.86, towerElev);
        float anvilShelf = isPeak * smoothstep(0.62, 0.85, th) * (1.0 - smoothstep(0.87, 1.0, th)) * 0.28;
        // Organic taper up the ridge so towering peaks feel majestic & vertical
        float ridgeTaper = mix(1.0, 0.62, smoothstep(0.18, 0.76, th)) + anvilShelf;

        float effCov = clamp((0.36 + towerElev * 0.66) * ridgeTaper, 0.0, 1.0);

        // Pure 3D Perlin + Billow-Perlin sculpting (flowing sculptural ridges & soft convex billows!)
        float pShape = perlin.r * 0.46 + perlin.g * 0.42 + perlin.a * 0.12;
        float carved = clamp(remap(pShape, (1.0 - perlin.g) * 0.34, 1.0, 0.0, 1.0), 0.0, 1.0);
        carved *= riseGrad * crownGrad;

        float tField = clamp(remap(carved, 1.0 - effCov * 0.96, 1.0, 0.0, 1.0), 0.0, 1.0);

        if (doDetail && tField > 0.008) {
          vec3 dCoord = (p - vec3(windDrift.x * 1.25, uTime * 0.45, windDrift.y * 1.25)) * 0.020;
          vec3 det = texture(uDetail3D, dCoord).rgb;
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

    // -------------------------------------------------------------------------
    // LAYER 3: HIGH STRATOSPHERIC PERLIN CIRRUS VEILS (Y ~ 215m -> 295m)
    //   Delicate, wind-swept feathery wisps floating high over the upper cloud world!
    // -------------------------------------------------------------------------
    if (cirrus > 0.10 && p.y > 212.0 && p.y < 296.0) {
      float band = exp(-pow((p.y - 252.0) / 18.0, 2.0));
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

  // 4-step exponentially-spaced sun shadow march (tight 5m surface wave relief + deep tower overhangs!)
  float marchSunLight(vec3 pos, vec3 sunDir, float lodBias) {
    float opticalDepth = 0.0;
    float dh, dl;

    vec3 sp0 = pos + sunDir * 5.0;
    if (sp0.y <= CLOUD_MAX_Y) {
      opticalDepth += sampleCloudDensity(sp0, lodBias, lodBias < 0.65, dh, dl) * 6.0;
    }

    float steps[3];
    steps[0] = 17.0;
    steps[1] = 44.0;
    steps[2] = 96.0;

    float weights[3];
    weights[0] = 13.0;
    weights[1] = 25.0;
    weights[2] = 44.0;

    for (int i = 0; i < 3; i++) {
      vec3 sp = pos + sunDir * steps[i];
      if (sp.y > CLOUD_MAX_Y) break;
      opticalDepth += sampleCloudDensity(sp, 1.0, false, dh, dl) * weights[i];
    }
    return opticalDepth;
  }

  void main() {
    // 1. Reconstruct world ray
    vec4 ndc = vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
    vec4 viewPos = uInvProjection * ndc;
    vec3 viewDir = normalize(viewPos.xyz / viewPos.w);
    vec3 rayDir = normalize((uCameraWorld * vec4(viewDir, 0.0)).xyz);
    vec3 rayOrigin = uCameraWorld[3].xyz;

    // 2. Opaque scene depth (plane, terrain, trees, gold rings stop cloud rays cleanly!)
    float rawDepth = texture(tSceneDepth, vUv).r;
    float sceneLinearZ = -perspectiveDepthToViewZ(rawDepth, uCameraNear, uCameraFar);
    float cosFwd = max(dot(rayDir, uCameraForward), 0.05);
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
      float tMinY = (CLOUD_MIN_Y - rayOrigin.y) / rayDir.y;
      float tMaxY = (CLOUD_MAX_Y - rayOrigin.y) / rayDir.y;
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

    // 4. Radiant dual-world lighting palette:
    //    - Inviting luminous silver-white/pastel underside when viewed from the valley below
    //    - Blazing snow-white & golden sunlit cloud-ocean swells + crisp azure/violet cloud-mountain
    //      shadows when soaring in the new world ABOVE the cloud lid!
    vec3 sunDir = normalize(uSunDirection);
    float cosTheta = dot(rayDir, sunDir);
    float phase = mix(hgPhase(cosTheta, 0.72), hgPhase(cosTheta, -0.25), 0.30);

    float isNight = smoothstep(0.55, 0.22, dot(uCloudTop, vec3(0.299, 0.587, 0.114)));

    // Brilliant sunlit snow-white & warm gold crests (balanced with soft highlight shoulder so swells never blow out!)
    vec3 sunCol = mix(
      uSunLightColor * mix(1.18, 1.32, uAboveClouds) + vec3(0.08, 0.08, 0.06),
      uSunColor * 0.92,
      isNight * 0.72
    );

    // Clean luminous atmospheric shadows (airy cerulean/periwinkle troughs, inviting silvery underside!)
    vec3 deepShadowCol = mix(
      mix(uMidColor * 0.64, uShadowTint * 0.56, 0.34),
      uCloudBelly * 0.72,
      0.24
    );
    vec3 upperAmbientCol = mix(
      mix(uMidColor * 0.78, uCloudTop * 0.92, 0.62),
      uCloudBelly * 0.84,
      0.16
    );
    // Warm sunlit horizon rim glow skimming the cloud sea & lower ridges
    vec3 warmBounceCol = mix(uHorizonBlush, uSunColor, 0.58) * mix(1.18, 0.45, isNight);

    // Match upper sky horizon seamlessly (including above-clouds golden cloud-sea horizon!)
    float rayH = clamp(rayDir.y, -0.25, 1.0);
    vec3 skyHaze = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, rayH));
    skyHaze = mix(skyHaze, uZenithColor, smoothstep(0.20, 0.78, rayH));
    skyHaze = mix(skyHaze, uHorizonBlush, exp(-pow((rayH - 0.11) * 4.8, 2.0)) * 0.40);
    float hVeil = 1.0 - smoothstep(-0.01, 0.11, rayH);
    hVeil = hVeil * hVeil * (3.0 - 2.0 * hVeil);
    vec3 aboveSeaHorizon = mix(uCloudTop, uSunLightColor, 0.28);
    vec3 effectiveFog = mix(uFogColor, mix(uFogColor, aboveSeaHorizon, 0.58), uAboveClouds);
    skyHaze = mix(skyHaze, effectiveFog, hVeil);

    // 5. Two-level adaptive surface-refining raymarcher:
    //    Coarse cruise steps fly across clear sky -> snaps back & refines tightly upon hitting cloud surface!
    int maxSteps = int(uQualitySteps);
    float jitter = ign(gl_FragCoord.xy);
    float marchRange = tEnd - tStart;

    float fineBase = max(2.8, min(8.0, marchRange / max(uQualitySteps * 0.95, 18.0)));
    float t = tStart + jitter * fineBase * 0.7;

    vec3 accumLight = vec3(0.0);
    float transmittance = 1.0;

    float weightedDistSum = 0.0;
    float weightSum = 0.0;
    float opaqueDist = -1.0;
    bool inCloud = false;

    for (int i = 0; i < 64; i++) {
      if (i >= maxSteps || t >= tEnd || transmittance < 0.02) break;

      float distScale = 1.0 + t * 0.0034;
      float stepLen = (inCloud ? fineBase : fineBase * 1.9) * distScale;
      if (t + stepLen > tEnd) stepLen = tEnd - t;

      vec3 pos = rayOrigin + rayDir * (t + stepLen * 0.5);
      float lodBias = smoothstep(180.0, 760.0, t);
      float hFrac;
      float isLid;
      float density = sampleCloudDensity(pos, lodBias, t < 580.0, hFrac, isLid);

      // Surface refinement: when coarse cruise hits a cloud boundary, step back half a step & switch to fine!
      if (!inCloud && density > 0.0008) {
        inCloud = true;
        t = max(tStart, t - stepLen * 0.45);
        continue;
      }
      if (inCloud && density <= 0.0004) {
        inCloud = false;
      }

      if (density > 0.0006) {
        // Soft see-through thinning right around camera & plane when plunging THROUGH the cloud lid!
        float nearThin = mix(0.14, 1.0, smoothstep(2.5, 24.0, t));
        float effDensity = density * nearThin;

        // 4-step sun shadow march + multi-scattering + Beer-powder wave contrast
        float sunDepth = marchSunLight(pos, sunDir, lodBias);
        float beerDirect = exp(-sunDepth * 1.15);
        float beerMulti = exp(-sunDepth * 0.28) * 0.42;
        float energy = max(beerDirect, beerMulti);

        // Luminous sky-bounce on cloud lid underside (keeps valley bright, crisp & inviting looking up!)
        float underBounce = isLid * (1.0 - smoothstep(0.0, 0.36, hFrac)) * (1.0 - uAboveClouds) * 0.34;
        float powder = 1.0 - 0.65 * exp(-effDensity * stepLen * 2.4);
        float sunScatter = (energy + underBounce) * mix(1.0, powder * 1.38, clamp(1.0 - cosTheta, 0.0, 1.0) * 0.42);
        sunScatter *= (0.56 + phase * 1.42);

        // Sculptural sunlit wave sheen on top of the Cloud Sea when viewing from ABOVE
        float seaTopGleam = isLid * smoothstep(0.32, 0.68, hFrac) * uAboveClouds * (0.08 + 0.16 * energy);

        vec3 ambient = mix(deepShadowCol, upperAmbientCol, smoothstep(0.04, 0.84, hFrac));
        float canyonGlow = (1.0 - smoothstep(0.06, 0.70, hFrac)) * (0.28 + 0.72 * energy) * (0.5 + 0.5 * clamp(cosTheta, 0.0, 1.0));
        ambient = mix(ambient, warmBounceCol, canyonGlow * 0.38);

        vec3 sampleColor = ambient * mix(0.54, 0.86, hFrac) + sunCol * (sunScatter + seaTopGleam);

        // Seamless distant aerial perspective out to 1200m (endless sea of clouds to the horizon!)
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

    // Soft highlight shoulder prevents blazing sunlit cloud swells from clipping to flat white,
    // preserving crisp sculptural Perlin wave detail everywhere before sRGB encoding!
    vec3 unpremul = opacity > 0.002 ? (accumLight / opacity) : vec3(0.0);
    vec3 toned = unpremul / (vec3(1.0) + max(unpremul - vec3(0.65), vec3(0.0)) * 0.75);
    vec3 srgbCol = pow(clamp(toned, 0.0, 1.0), vec3(1.0 / 2.2));
    pc_fragColor = vec4(srgbCol * opacity, opacity);
    pc_fragDepth = packDepthToRGBA(ndcDepth);
  }
`;

// Pass 3A: Crisp 5-Tap Sub-Texel Cloud Composite onto sceneRT (sharp Perlin swells, zero IGN grain!)
const COMPOSITE_COLOR_FRAG_GLSL3 = /* glsl */ `
  precision highp float;
  #include <packing>

  layout(location = 0) out vec4 pc_fragColor;

  uniform sampler2D tCloudColor;
  uniform sampler2D tCloudDepth;
  uniform vec2 uCloudTexel;
  in vec2 vUv;

  vec4 sampleCleanCloud(vec2 uv) {
    vec2 h = uCloudTexel * 0.62;
    vec4 c0 = texture(tCloudColor, uv);
    vec4 c1 = texture(tCloudColor, uv + vec2(h.x, h.y));
    vec4 c2 = texture(tCloudColor, uv + vec2(-h.x, h.y));
    vec4 c3 = texture(tCloudColor, uv + vec2(h.x, -h.y));
    vec4 c4 = texture(tCloudColor, uv + vec2(-h.x, -h.y));
    return c0 * 0.36 + (c1 + c2 + c3 + c4) * 0.16;
  }

  void main() {
    vec4 cloud = sampleCleanCloud(vUv);
    if (cloud.a < 0.006) discard;

    float cloudNdcZ = unpackRGBAToDepth(texture(tCloudDepth, vUv));
    if (cloudNdcZ >= 0.999) {
      float dR = unpackRGBAToDepth(texture(tCloudDepth, vUv + vec2(uCloudTexel.x, 0.0)));
      float dL = unpackRGBAToDepth(texture(tCloudDepth, vUv - vec2(uCloudTexel.x, 0.0)));
      float dU = unpackRGBAToDepth(texture(tCloudDepth, vUv + vec2(0.0, uCloudTexel.y)));
      float dD = unpackRGBAToDepth(texture(tCloudDepth, vUv - vec2(0.0, uCloudTexel.y)));
      cloudNdcZ = min(min(dR, dL), min(dU, dD));
    }
    gl_FragDepth = cloudNdcZ;

    pc_fragColor = cloud;
  }
`;

// Pass 3B: Dense Cloud Depth Injection into sceneRT.depthTexture (occludes Pass 4 FX behind cloud lid & peaks!)
// Uses the exact same 5-tap opacity with threshold 0.62 so Pass 3A's outA (<= 0.38 < 0.5) ALWAYS suppresses dark ink dots!
const COMPOSITE_DEPTH_FRAG_GLSL3 = /* glsl */ `
  precision highp float;
  #include <packing>

  layout(location = 0) out vec4 pc_fragColor;

  uniform sampler2D tCloudColor;
  uniform sampler2D tCloudDepth;
  uniform vec2 uCloudTexel;
  in vec2 vUv;

  void main() {
    vec2 h = uCloudTexel * 0.62;
    float a = texture(tCloudColor, vUv).a * 0.36
            + (texture(tCloudColor, vUv + vec2(h.x, h.y)).a +
               texture(tCloudColor, vUv + vec2(-h.x, h.y)).a +
               texture(tCloudColor, vUv + vec2(h.x, -h.y)).a +
               texture(tCloudColor, vUv + vec2(-h.x, -h.y)).a) * 0.16;
    if (a < 0.62) discard;

    gl_FragDepth = unpackRGBAToDepth(texture(tCloudDepth, vUv));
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

  // Sharper resolution (0.60x hardware / 0.45x software) + two-level surface refinement for crisp, non-chunky Perlin swells!
  const cloudScale = isSoftwareGpu ? 0.45 : 0.60;
  const qualitySteps = isSoftwareGpu ? 38.0 : 52.0;

  const size = new THREE.Vector2();
  renderer.getDrawingBufferSize(size);
  const cw = Math.max(2, Math.floor(size.x * cloudScale));
  const ch = Math.max(2, Math.floor(size.y * cloudScale));

  const cloudRT = new THREE.WebGLRenderTarget(cw, ch, {
    count: 2,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
    depthBuffer: false,
    stencilBuffer: false,
  });
  cloudRT.textures[1].minFilter = THREE.NearestFilter;
  cloudRT.textures[1].magFilter = THREE.NearestFilter;

  const fsGeo = new THREE.BufferGeometry();
  fsGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)
  );
  fsGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));

  const fsCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const raymarchUniforms = {
    tSceneDepth: { value: null },
    uCloudMap: { value: landscape.tex },
    uPerlin3D: { value: perlinTex },
    uDetail3D: { value: detailTex },
    uInvProjection: { value: new THREE.Matrix4() },
    uCameraWorld: { value: new THREE.Matrix4() },
    uCameraForward: { value: new THREE.Vector3(0, 0, -1) },
    uCameraNear: { value: 0.6 },
    uCameraFar: { value: 1500.0 },
    uCloudResolution: { value: new THREE.Vector2(cw, ch) },
    uTime: sharedUniforms.uTime,
    uQualitySteps: { value: qualitySteps },
    uAboveClouds: { value: 0.0 },
    uSunDirection: { value: atmosphere.sunDirection.clone() },
    uSunColor: { value: atmosphere.sunColor.clone() },
    uSunLightColor: sharedUniforms.uSunColor,
    uZenithColor: { value: atmosphere.skyZenith.clone() },
    uMidColor: { value: atmosphere.skyMid.clone() },
    uHorizonColor: { value: atmosphere.skyHorizon.clone() },
    uHorizonBlush: { value: atmosphere.horizonBlush.clone() },
    uFogColor: sharedUniforms.uFogColor,
    uShadowTint: sharedUniforms.uShadowTint,
    uCloudTop: { value: atmosphere.cloudTop.clone() },
    uCloudBelly: { value: atmosphere.cloudBelly.clone() },
  };

  const raymarchMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: FULLSCREEN_VERT_GLSL3,
    fragmentShader: RAYMARCH_FRAG_GLSL3,
    uniforms: raymarchUniforms,
    depthTest: false,
    depthWrite: false,
  });
  const raymarchScene = new THREE.Scene();
  const raymarchMesh = new THREE.Mesh(fsGeo, raymarchMat);
  raymarchMesh.frustumCulled = false;
  raymarchScene.add(raymarchMesh);

  const compositeColorUniforms = {
    tCloudColor: { value: cloudRT.textures[0] },
    tCloudDepth: { value: cloudRT.textures[1] },
    uCloudTexel: { value: new THREE.Vector2(1 / cw, 1 / ch) },
  };
  const compositeColorMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: FULLSCREEN_VERT_GLSL3,
    fragmentShader: COMPOSITE_COLOR_FRAG_GLSL3,
    uniforms: compositeColorUniforms,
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
    uniforms: compositeColorUniforms,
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

  const _camForward = new THREE.Vector3();
  const mistColorScratch = new THREE.Color('#ffffff');
  let smoothImmersion = 0;

  const cloudFieldState = {
    immersion: 0,
    lift: 0,
    aboveClouds: 0,
    mistColor: mistColorScratch,
  };

  function sampleLandscapeCPU(wx, wy, wz, elapsedTime) {
    if (wy < CLOUD_MIN_Y - 12 || wy > CLOUD_MAX_Y + 12) {
      return { inside: 0, lift: 0 };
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

    // 1. Inside the Cloud Sea Lid (soft vapor immersion + gentle upward cushion!)
    if (lid > 0.08 && wy >= lidBase && wy <= lidTop) {
      const lh = (wy - lidBase) / Math.max(8, lidTop - lidBase);
      const env = Math.sin(Math.max(0, Math.min(1, lh)) * Math.PI);
      inside = Math.max(inside, lid * Math.pow(env, 0.55));
      lift = Math.max(lift, lid * 0.42);
    }

    // 2. Cloud-Sea Wave Surfing Cushion right above the rolling ocean of clouds!
    if (lid > 0.18 && wy > lidTop - 6 && wy < lidTop + 26) {
      const prox = 1.0 - Math.max(0, wy - lidTop) / 26.0;
      lift = Math.max(lift, lid * prox * 0.48);
    }

    // 3. Towering Perlin Cloud Mountains (strong buoyant convective updrafts for vertical sky play!)
    if (tower > 0.06 && wy >= 68) {
      const tTop = Math.min(CLOUD_MAX_Y - 6, 72 + 32 + Math.pow(tower, 1.02) * 204.0);
      if (wy <= tTop + 14) {
        const th = Math.max(0, Math.min(1, (wy - 68) / Math.max(12, tTop - 68)));
        const env = Math.sin(th * Math.PI);
        inside = Math.max(inside, tower * Math.pow(env, 0.5) * 0.9);
        lift = Math.max(lift, Math.min(1.0, (0.45 + 0.65 * tower) * (0.4 + 0.6 * env)));
      }
    }

    return { inside, lift };
  }

  function update(dt, playerPos, currentAtmo, cameraPos = playerPos) {
    raymarchUniforms.uSunDirection.value.copy(currentAtmo.sunDirection);
    raymarchUniforms.uSunColor.value.copy(currentAtmo.sunColor);
    raymarchUniforms.uZenithColor.value.copy(currentAtmo.skyZenith);
    raymarchUniforms.uMidColor.value.copy(currentAtmo.skyMid);
    raymarchUniforms.uHorizonColor.value.copy(currentAtmo.skyHorizon);
    raymarchUniforms.uHorizonBlush.value.copy(currentAtmo.horizonBlush);
    raymarchUniforms.uCloudTop.value.copy(currentAtmo.cloudTop);
    raymarchUniforms.uCloudBelly.value.copy(currentAtmo.cloudBelly);

    const tNow = sharedUniforms.uTime.value;
    const refPos = cameraPos || playerPos;

    // Smooth "above the cloud lid" world transition factor (74m -> 118m)
    const aboveT = Math.max(0, Math.min(1, (refPos.y - 74.0) / (118.0 - 74.0)));
    const aboveSmooth = aboveT * aboveT * (3.0 - 2.0 * aboveT);
    raymarchUniforms.uAboveClouds.value = aboveSmooth;

    const camSample = sampleLandscapeCPU(refPos.x, refPos.y, refPos.z, tNow);
    const planeSample = sampleLandscapeCPU(playerPos.x, playerPos.y, playerPos.z, tNow);

    const immBlend = dt > 0 ? 1 - Math.exp(-4.5 * dt) : 1.0;
    smoothImmersion += (camSample.inside * 0.44 - smoothImmersion) * immBlend;
    cloudFieldState.immersion = smoothImmersion;
    cloudFieldState.lift = planeSample.lift;
    cloudFieldState.aboveClouds = aboveSmooth;
    mistColorScratch.copy(currentAtmo.cloudTop).lerp(currentAtmo.sunLightColor, 0.28);

    return cloudFieldState;
  }

  function resize(fullW, fullH) {
    const w = Math.max(2, Math.floor(fullW * cloudScale));
    const h = Math.max(2, Math.floor(fullH * cloudScale));
    cloudRT.setSize(w, h);
    raymarchUniforms.uCloudResolution.value.set(w, h);
    compositeColorUniforms.uCloudTexel.value.set(1 / w, 1 / h);
  }

  function renderIntoSceneRT(sceneRT, activeCamera) {
    raymarchUniforms.tSceneDepth.value = sceneRT.depthTexture;
    raymarchUniforms.uInvProjection.value.copy(activeCamera.projectionMatrixInverse);
    raymarchUniforms.uCameraWorld.value.copy(activeCamera.matrixWorld);
    activeCamera.getWorldDirection(_camForward);
    raymarchUniforms.uCameraForward.value.copy(_camForward);
    raymarchUniforms.uCameraNear.value = activeCamera.near;
    raymarchUniforms.uCameraFar.value = activeCamera.far;

    // Pass 2: Volumetric Perlin Cloud-Sea & Mountain Raymarching -> cloudRT
    renderer.setRenderTarget(cloudRT);
    renderer.render(raymarchScene, fsCamera);

    // Pass 3A + 3B: Crisp Composite onto sceneRT + Dense Cloud Depth Injection
    const prevAutoClear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(sceneRT);
    renderer.render(compositeColorScene, fsCamera);
    renderer.render(compositeDepthScene, fsCamera);
    renderer.autoClear = prevAutoClear;
  }

  function getCloudFieldState() {
    return cloudFieldState;
  }

  function dispose() {
    perlinTex.dispose();
    detailTex.dispose();
    landscape.tex.dispose();
    cloudRT.dispose();
    fsGeo.dispose();
    raymarchMat.dispose();
    compositeColorMat.dispose();
    compositeDepthMat.dispose();
  }

  return {
    update,
    resize,
    renderIntoSceneRT,
    getCloudFieldState,
    dispose,
  };
}
