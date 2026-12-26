import * as THREE from 'three';
import { getLockedBiome, sampleBiomeWeights } from './biomes.js';
import { createCelMaterial } from './shaders/celMaterial.js';
import {
  CHUNK_SIZE,
  WATER_LEVEL,
  getRiverCenterX,
  getRiverHalfWidth,
  getTerrainColor,
  getTerrainHeight,
  getTerrainNormal,
  hash2D,
} from './terrainMath.js';

const GRID_RADIUS = 1; // 3x3 seamless chunks = 600x600 span
const SEGMENTS = 40;
const CHUNK_STEP = CHUNK_SIZE / SEGMENTS; // 5.0m exact vertex grid spacing
const CHUNK_GRID_STRIDE = SEGMENTS + 3; // 43x43 height buffer (chunk + 1-cell border for seamless normals)
const _chunkHeights = new Float32Array(CHUNK_GRID_STRIDE * CHUNK_GRID_STRIDE);

// Pre-allocated scratch objects
const _normal = new THREE.Vector3();
const _color = new THREE.Color();
const _mat = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _bw = { cobalt: 1, sakura: 0, mint: 0, starlight: 0, dominant: 'cobalt' };

// Biome-curated vibrant pop palettes for foliage, roofs, cottages & flowers
const BIOME_TREE_PALETTES = {
  cobalt: {
    pines: [new THREE.Color('#28b573'), new THREE.Color('#1fa688'), new THREE.Color('#39cc6b'), new THREE.Color('#21966d')],
    rounds: [new THREE.Color('#4be36d'), new THREE.Color('#ffd23a'), new THREE.Color('#ff79b0'), new THREE.Color('#62e3ff')],
    roofs: [new THREE.Color('#ff4fa6'), new THREE.Color('#ffd23a'), new THREE.Color('#1f63f2'), new THREE.Color('#ff7347')],
    walls: [new THREE.Color('#fffdf6'), new THREE.Color('#eaf8ff'), new THREE.Color('#fff4d6')],
    flowers: [new THREE.Color('#ffd23a'), new THREE.Color('#ff4fa6'), new THREE.Color('#62e3ff'), new THREE.Color('#fffdf6')],
  },
  sakura: {
    pines: [new THREE.Color('#e8569c'), new THREE.Color('#c74bc9'), new THREE.Color('#ff7aa8'), new THREE.Color('#9c4bd4')],
    rounds: [new THREE.Color('#ff85b3'), new THREE.Color('#ffb8d2'), new THREE.Color('#ff4fa6'), new THREE.Color('#ffd269')],
    roofs: [new THREE.Color('#d92b6b'), new THREE.Color('#7038d4'), new THREE.Color('#ff6b4a'), new THREE.Color('#ffd23a')],
    walls: [new THREE.Color('#fff7fa'), new THREE.Color('#ffeed9'), new THREE.Color('#f7e8ff')],
    flowers: [new THREE.Color('#fffdf6'), new THREE.Color('#ff4fa6'), new THREE.Color('#ffd23a'), new THREE.Color('#ffb8dc')],
  },
  mint: {
    pines: [new THREE.Color('#00bfa6'), new THREE.Color('#1fd699'), new THREE.Color('#009cd4'), new THREE.Color('#3de683')],
    rounds: [new THREE.Color('#42f59b'), new THREE.Color('#62e3ff'), new THREE.Color('#ffe047'), new THREE.Color('#ff789e')],
    roofs: [new THREE.Color('#ff5964'), new THREE.Color('#1a6dff'), new THREE.Color('#ffd23a'), new THREE.Color('#ff4fa6')],
    walls: [new THREE.Color('#ffffff'), new THREE.Color('#ebfffc'), new THREE.Color('#fff9db')],
    flowers: [new THREE.Color('#ffe047'), new THREE.Color('#ffffff'), new THREE.Color('#ff5964'), new THREE.Color('#62e3ff')],
  },
  starlight: {
    pines: [new THREE.Color('#3b289c'), new THREE.Color('#5a2ec7'), new THREE.Color('#2743b8'), new THREE.Color('#7a32cc')],
    rounds: [new THREE.Color('#62e3ff'), new THREE.Color('#ff4fa6'), new THREE.Color('#9d6bff'), new THREE.Color('#ffd23a')],
    roofs: [new THREE.Color('#ff4fa6'), new THREE.Color('#62e3ff'), new THREE.Color('#ffd23a'), new THREE.Color('#8e4dff')],
    walls: [new THREE.Color('#2c2263'), new THREE.Color('#3b2c82'), new THREE.Color('#231a52')],
    flowers: [new THREE.Color('#62e3ff'), new THREE.Color('#ff4fa6'), new THREE.Color('#ffd23a'), new THREE.Color('#b58cff')],
  },
};

const CRYSTAL_COLORS = [
  new THREE.Color('#62e3ff'),
  new THREE.Color('#ff4fa6'),
  new THREE.Color('#ffd23a'),
  new THREE.Color('#a678ff'),
];

const WATER_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const WATER_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  uniform vec3 uFoamColor;
  uniform vec3 uSpecularColor;
  uniform vec3 uSunDirection;
  uniform vec3 uHorizonFogColor;
  uniform float uFogDensity;
  uniform float uHalftoneGlobal;

  varying vec3 vWorldPos;

  void main() {
    vec3 toCam = cameraPosition - vWorldPos;
    float dist = length(toCam);
    float horizDist = length(toCam.xz);
    vec3 viewDir = toCam / max(dist, 0.0001);

    // Organic rotated multi-wave flow (zero checkerboard artifacts!)
    vec2 p = vWorldPos.xz;
    vec2 p1 = vec2(p.x * 0.86 - p.y * 0.50, p.x * 0.50 + p.y * 0.86);
    vec2 p2 = vec2(p.x * 0.38 + p.y * 0.92, -p.x * 0.92 + p.y * 0.38);

    float w1 = sin(p1.x * 0.21 + uTime * 1.05 + sin(p1.y * 0.14) * 1.5);
    float w2 = sin(p2.x * 0.29 - uTime * 0.78 + cos(p2.y * 0.18) * 1.2);
    float w3 = sin(p.y * 0.38 + uTime * 1.35 + sin(p.x * 0.24) * 1.1);
    float wave = w1 * 0.45 + w2 * 0.35 + w3 * 0.20;

    // Stylized cel-quantized cartoon water bands!
    float band = smoothstep(-0.18, -0.05, wave) * 0.55 + smoothstep(0.32, 0.44, wave) * 0.45;
    vec3 col = mix(uDeepColor, uShallowColor, band);

    // Crisp comic white wave crests / graphic water dashes
    float crest = smoothstep(0.68, 0.78, wave);
    col = mix(col, uFoamColor, crest * 0.46);

    // Subtle halftone texture in deeper water troughs
    if (uHalftoneGlobal > 0.01) {
      float deepMask = 1.0 - smoothstep(-0.25, 0.12, wave);
      if (deepMask > 0.005) {
        vec2 rot = vec2(
          gl_FragCoord.x * 0.88 - gl_FragCoord.y * 0.47,
          gl_FragCoord.x * 0.47 + gl_FragCoord.y * 0.88
        );
        float dotMask = 1.0 - smoothstep(0.16, 0.25, length(fract(rot * 0.125) - 0.5));
        float distFade = exp(-dist * 0.007);
        col = mix(col, uDeepColor * 0.65, dotMask * deepMask * 0.26 * distFade * uHalftoneGlobal);
      }
    }

    // Crisp cel sun reflection band across the water (uSunDirection is pre-normalized)
    vec3 normal = normalize(vec3((w1 + w2 * 0.5) * 0.04, 1.0, (w2 - w3 * 0.5) * 0.04));
    vec3 halfVec = normalize(uSunDirection + viewDir);
    float ndh = max(dot(normal, halfVec), 0.0);
    float s2 = ndh * ndh;
    float s4 = s2 * s2;
    float s8 = s4 * s4;
    float s16 = s8 * s8;
    float spec = (s16 * s16) * s8; // exact ndh^40 without pow()
    float celSpec = smoothstep(0.38, 0.52, spec);
    col = mix(col, uSpecularColor, celSpec * 0.72);

    // Match celMaterial's horizon veil so water melts seamlessly into the sky & terrain vista
    float expFog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
    float veil = smoothstep(740.0, 1040.0, horizDist);
    veil = veil * veil * (3.0 - 2.0 * veil);
    float fogFactor = clamp(max(expFog, veil), 0.0, 1.0);
    col = mix(col, uHorizonFogColor, fogFactor);

    gl_FragColor = vec4(col, mix(0.91, 1.0, fogFactor));
    #include <colorspace_fragment>
  }
`;

function mergeGeometriesWithShade(parts, withVertexColors = false) {
  const geo = new THREE.BufferGeometry();
  const positions = [];
  const normals = [];
  const uvs = [];
  const colors = withVertexColors ? [] : null;
  for (let s = 0; s < parts.length; s++) {
    const { geo: src, shade = 1.0 } = parts[s];
    const ni = src.index ? src.toNonIndexed() : src;
    const p = ni.attributes.position.array;
    const n = ni.attributes.normal.array;
    const u = ni.attributes.uv ? ni.attributes.uv.array : null;
    for (let i = 0; i < p.length; i++) positions.push(p[i]);
    for (let i = 0; i < n.length; i++) normals.push(n[i]);
    if (u) {
      for (let i = 0; i < u.length; i++) uvs.push(u[i]);
    } else {
      for (let i = 0; i < (p.length / 3) * 2; i++) uvs.push(0);
    }
    if (colors) {
      for (let i = 0; i < p.length; i++) colors.push(shade);
    }
    if (ni !== src) ni.dispose();
    src.dispose();
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (colors) {
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }
  return geo;
}

function fillUniformVertexColors(geo, shade = 1.0) {
  const count = geo.attributes.position.count;
  const arr = new Float32Array(count * 3);
  arr.fill(shade);
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

function mergeBoxes(specs) {
  const geo = new THREE.BufferGeometry();
  const positions = [];
  const normals = [];
  const uvs = [];
  for (let s = 0; s < specs.length; s++) {
    const [cx, cy, cz, sx, sy, sz] = specs[s];
    const b = new THREE.BoxGeometry(sx, sy, sz);
    b.translate(cx, cy, cz);
    const ni = b.toNonIndexed();
    const p = ni.attributes.position.array;
    const n = ni.attributes.normal.array;
    const u = ni.attributes.uv.array;
    for (let i = 0; i < p.length; i++) positions.push(p[i]);
    for (let i = 0; i < n.length; i++) normals.push(n[i]);
    for (let i = 0; i < u.length; i++) uvs.push(u[i]);
    b.dispose();
    ni.dispose();
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

function createWindmillBladesGeometry() {
  return mergeBoxes([
    [0, 0, 0, 0.85, 0.85, 0.65],
    [0, 2.9, 0, 0.24, 5.2, 0.16],
    [0.5, 3.2, 0.06, 0.95, 3.9, 0.08],
    [0, -2.9, 0, 0.24, 5.2, 0.16],
    [-0.5, -3.2, 0.06, 0.95, 3.9, 0.08],
    [2.9, 0, 0, 5.2, 0.24, 0.16],
    [3.2, -0.5, 0.06, 3.9, 0.95, 0.08],
    [-2.9, 0, 0, 5.2, 0.24, 0.16],
    [-3.2, 0.5, 0.06, 3.9, 0.95, 0.08],
  ]);
}

function createToriiGateGeometry() {
  return mergeBoxes([
    // Two tall vermilion pillars
    [-4.2, 5.6, 0, 1.05, 11.2, 1.05],
    [4.2, 5.6, 0, 1.05, 11.2, 1.05],
    // Lower tie beam (nuki)
    [0, 8.6, 0, 11.0, 0.85, 0.95],
    // Upper sweeping lintel (kasagi)
    [0, 11.1, 0, 13.4, 1.15, 1.35],
    // Center tablet strut
    [0, 9.8, 0, 0.9, 1.6, 0.9],
  ]);
}

function createCrystalClusterGeometry() {
  const geo = new THREE.BufferGeometry();
  const positions = [];
  const normals = [];
  const uvs = [];
  const pushSpire = (ox, oy, oz, rx, rz, rad, h) => {
    const c = new THREE.CylinderGeometry(0.15, rad, h, 6);
    c.translate(0, h * 0.5, 0);
    c.rotateX(rx);
    c.rotateZ(rz);
    c.translate(ox, oy, oz);
    const ni = c.toNonIndexed();
    const p = ni.attributes.position.array;
    const n = ni.attributes.normal.array;
    const u = ni.attributes.uv.array;
    for (let i = 0; i < p.length; i++) positions.push(p[i]);
    for (let i = 0; i < n.length; i++) normals.push(n[i]);
    for (let i = 0; i < u.length; i++) uvs.push(u[i]);
    c.dispose();
    ni.dispose();
  };
  pushSpire(0, 0, 0, 0, 0, 1.65, 11.5);
  pushSpire(-1.5, 0, 0.7, 0.12, 0.28, 1.05, 6.8);
  pushSpire(1.4, 0, -0.6, -0.15, -0.25, 1.1, 7.6);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

// Concentric square-to-circle far-vista terrain skirt rings outside the 3x3 chunk grid
// Ring 0 matches the exact ±300m boundary & 5m vertex spacing (n=120/side) for zero cracks!
const SKIRT_RINGS = [
  { r: (GRID_RADIUS + 0.5) * CHUNK_SIZE, round: 0.0, perSide: (GRID_RADIUS * 2 + 1) * SEGMENTS },
  { r: 350, round: 0.2, perSide: 60 },
  { r: 425, round: 0.45, perSide: 60 },
  { r: 540, round: 0.7, perSide: 30 },
  { r: 700, round: 0.88, perSide: 30 },
  { r: 930, round: 0.96, perSide: 30 },
  { r: 1220, round: 1.0, perSide: 30 },
];

function createOuterTerrainSkirt(material) {
  const localXZ = [];
  const ringStarts = [];
  const ringCounts = [];

  for (let ri = 0; ri < SKIRT_RINGS.length; ri++) {
    const { r, round, perSide } = SKIRT_RINGS[ri];
    ringStarts.push(localXZ.length / 2);
    ringCounts.push(perSide * 4);

    // Clockwise walk when viewed from +Y: North (-Z), East (+X), South (+Z), West (-X)
    for (let side = 0; side < 4; side++) {
      for (let i = 0; i < perSide; i++) {
        const t = -1 + (2 * i) / perSide;
        let sx = 0;
        let sz = 0;
        if (side === 0) {
          sx = t;
          sz = -1;
        } else if (side === 1) {
          sx = 1;
          sz = t;
        } else if (side === 2) {
          sx = -t;
          sz = 1;
        } else {
          sx = -1;
          sz = -t;
        }
        const len = Math.hypot(sx, sz) || 1;
        const cx = sx / len;
        const cz = sz / len;
        localXZ.push(
          r * (sx * (1 - round) + cx * round),
          r * (sz * (1 - round) + cz * round)
        );
      }
    }
  }

  const indices = [];
  for (let ri = 0; ri < SKIRT_RINGS.length - 1; ri++) {
    const inStart = ringStarts[ri];
    const inCount = ringCounts[ri];
    const outStart = ringStarts[ri + 1];
    const outCount = ringCounts[ri + 1];

    if (inCount === outCount) {
      for (let k = 0; k < inCount; k++) {
        const k1 = (k + 1) % inCount;
        const i0 = inStart + k;
        const i1 = inStart + k1;
        const o0 = outStart + k;
        const o1 = outStart + k1;
        indices.push(i0, i1, o0, i1, o1, o0);
      }
    } else {
      // Exact 2:1 transition stitch (zero T-junctions, +Y upward winding)
      for (let k = 0; k < outCount; k++) {
        const k1 = (k + 1) % outCount;
        const i0 = inStart + k * 2;
        const i1 = inStart + k * 2 + 1;
        const i2 = inStart + ((k * 2 + 2) % inCount);
        const o0 = outStart + k;
        const o1 = outStart + k1;
        indices.push(i0, i1, o0, i1, o1, o0, i1, i2, o1);
      }
    }
  }

  const vertCount = localXZ.length / 2;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const colors = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  for (let i = 0; i < vertCount; i++) {
    positions[i * 3] = localXZ[i * 2];
    positions[i * 3 + 2] = localXZ[i * 2 + 1];
    normals[i * 3 + 1] = 1;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);

  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return { mesh };
}

function populateOuterSkirt(skirt, centerCX, centerCZ) {
  const originX = centerCX * CHUNK_SIZE;
  const originZ = centerCZ * CHUNK_SIZE;
  skirt.mesh.position.set(originX, 0, originZ);

  const geo = skirt.mesh.geometry;
  const posAttr = geo.attributes.position;
  const normAttr = geo.attributes.normal;
  const colAttr = geo.attributes.color;
  const posArr = posAttr.array;
  const normArr = normAttr.array;
  const colArr = colAttr.array;
  const count = posAttr.count;

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const wx = originX + posArr[i3];
    const wz = originZ + posArr[i3 + 2];

    const wy = getTerrainHeight(wx, wz);
    posArr[i3 + 1] = wy;

    // Match chunk grid spacing (5m) so Ring 0 seam normals match 3x3 chunk edges seamlessly
    getTerrainNormal(wx, wz, _normal, CHUNK_STEP);
    normArr[i3] = _normal.x;
    normArr[i3 + 1] = _normal.y;
    normArr[i3 + 2] = _normal.z;

    getTerrainColor(wx, wy, wz, _normal.y, _color);
    colArr[i3] = _color.r;
    colArr[i3 + 1] = _color.g;
    colArr[i3 + 2] = _color.b;
  }

  posAttr.needsUpdate = true;
  normAttr.needsUpdate = true;
  colAttr.needsUpdate = true;
  geo.computeBoundingSphere();
}

function createTerrainChunkMesh(material) {
  const geo = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, SEGMENTS, SEGMENTS);
  geo.rotateX(-Math.PI / 2);

  const count = geo.attributes.position.count;
  const colors = new Float32Array(count * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mesh = new THREE.Mesh(geo, material);
  return { mesh, cx: Infinity, cz: Infinity };
}

function populateChunkGeometry(chunk, cx, cz) {
  chunk.cx = cx;
  chunk.cz = cz;
  const originX = cx * CHUNK_SIZE;
  const originZ = cz * CHUNK_SIZE;
  chunk.mesh.position.set(originX, 0, originZ);

  const geo = chunk.mesh.geometry;
  const posAttr = geo.attributes.position;
  const normAttr = geo.attributes.normal;
  const colAttr = geo.attributes.color;
  const posArr = posAttr.array;
  const normArr = normAttr.array;
  const colArr = colAttr.array;

  // Evaluate height grid once across (SEGMENTS + 3)^2 = 1,849 samples instead of 5 * 1,681 = 8,405!
  const halfChunk = CHUNK_SIZE * 0.5;
  const baseX = originX - halfChunk - CHUNK_STEP;
  const baseZ = originZ - halfChunk - CHUNK_STEP;
  for (let gz = 0; gz < CHUNK_GRID_STRIDE; gz++) {
    const wz = baseZ + gz * CHUNK_STEP;
    const rowOff = gz * CHUNK_GRID_STRIDE;
    for (let gx = 0; gx < CHUNK_GRID_STRIDE; gx++) {
      _chunkHeights[rowOff + gx] = getTerrainHeight(baseX + gx * CHUNK_STEP, wz);
    }
  }

  const twoStep = CHUNK_STEP * 2.0;
  const vertsPerSide = SEGMENTS + 1;
  let vi = 0;
  for (let iz = 0; iz < vertsPerSide; iz++) {
    const gz = iz + 1;
    const rowOff = gz * CHUNK_GRID_STRIDE;
    const prevRow = (gz - 1) * CHUNK_GRID_STRIDE;
    const nextRow = (gz + 1) * CHUNK_GRID_STRIDE;
    const wz = originZ - halfChunk + iz * CHUNK_STEP;

    for (let ix = 0; ix < vertsPerSide; ix++) {
      const gx = ix + 1;
      const i3 = vi * 3;
      const wx = originX - halfChunk + ix * CHUNK_STEP;
      const wy = _chunkHeights[rowOff + gx];

      const dx = _chunkHeights[rowOff + gx - 1] - _chunkHeights[rowOff + gx + 1];
      const dz = _chunkHeights[prevRow + gx] - _chunkHeights[nextRow + gx];
      const invLen = 1.0 / Math.hypot(dx, twoStep, dz);
      const nx = dx * invLen;
      const ny = twoStep * invLen;
      const nz = dz * invLen;

      posArr[i3 + 1] = wy;
      normArr[i3] = nx;
      normArr[i3 + 1] = ny;
      normArr[i3 + 2] = nz;

      getTerrainColor(wx, wy, wz, ny, _color);
      colArr[i3] = _color.r;
      colArr[i3 + 1] = _color.g;
      colArr[i3 + 2] = _color.b;
      vi++;
    }
  }

  posAttr.needsUpdate = true;
  normAttr.needsUpdate = true;
  colAttr.needsUpdate = true;
  geo.computeBoundingSphere();
}

/**
 * Endless 4-biome cel-shaded + halftone comic world with unique biome landmarks
 * (windmills, sakura torii gates, coastal striped lighthouses, glowing neon crystal spires).
 */
export function createWorld(scene, atmosphere, sharedUniforms) {
  const group = new THREE.Group();
  scene.add(group);

  // 1. Pooled 3x3 Cel-Shaded Terrain Chunks
  const terrainMat = createCelMaterial(sharedUniforms, {
    color: '#ffffff',
    vertexColors: true,
    flatShading: false,
    rimStrength: 0.16,
    halftoneScale: 7.5,
    halftoneAmount: 0.44,
  });

  const chunks = [];
  for (let i = 0; i < (GRID_RADIUS * 2 + 1) ** 2; i++) {
    const chunk = createTerrainChunkMesh(terrainMat);
    group.add(chunk.mesh);
    chunks.push(chunk);
  }

  // Seamless low-LOD outer vista terrain skirt extending past the 3x3 chunk grid to 1220m
  const outerSkirt = createOuterTerrainSkirt(terrainMat);
  group.add(outerSkirt.mesh);

  // 2. Cel-Cartoon Water Plane (circular far-vista ocean matching the 1220m outer skirt)
  const waterGeo = new THREE.CircleGeometry(1240, 48);
  waterGeo.rotateX(-Math.PI / 2);
  const waterUniforms = {
    uTime: sharedUniforms.uTime,
    uDeepColor: { value: atmosphere.waterDeep.clone() },
    uShallowColor: { value: atmosphere.waterShallow.clone() },
    uFoamColor: { value: atmosphere.waterFoam.clone() },
    uSpecularColor: { value: atmosphere.waterSpec.clone() },
    uSunDirection: sharedUniforms.uSunDir,
    uHorizonFogColor: sharedUniforms.uHorizonFogColor,
    uFogDensity: sharedUniforms.uFogDensity,
    uHalftoneGlobal: sharedUniforms.uHalftoneGlobal,
  };
  const waterMat = new THREE.ShaderMaterial({
    vertexShader: WATER_VERTEX_SHADER,
    fragmentShader: WATER_FRAGMENT_SHADER,
    uniforms: waterUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = WATER_LEVEL;
  waterMesh.renderOrder = 1;
  group.add(waterMesh);

  // 3. Shared Cel-Halftone Materials for Instanced Props & Landmarks (dissolve cleanly before chunk edge)
  const trunkMat = createCelMaterial(sharedUniforms, {
    color: '#734b5c',
    rimStrength: 0.18,
    halftoneScale: 5.5,
    halftoneAmount: 0.35,
    propFade: true,
  });
  const foliageMat = createCelMaterial(sharedUniforms, {
    color: '#ffffff',
    vertexColors: true,
    rimStrength: 0.38,
    halftoneScale: 6.0,
    halftoneAmount: 0.48,
    propFade: true,
  });
  const wallMat = createCelMaterial(sharedUniforms, {
    color: '#ffffff',
    rimStrength: 0.25,
    halftoneScale: 6.0,
    halftoneAmount: 0.36,
    propFade: true,
  });
  const roofMat = createCelMaterial(sharedUniforms, {
    color: '#ffffff',
    rimStrength: 0.42,
    specularStrength: 0.22,
    halftoneScale: 5.5,
    halftoneAmount: 0.45,
    propFade: true,
  });
  const windowMat = createCelMaterial(sharedUniforms, {
    color: '#ffd23a',
    emissive: '#ffd23a',
    emissiveIntensity: 0.85,
    rimStrength: 0.1,
    halftoneAmount: 0.0,
    propFade: true,
  });
  const sailMat = createCelMaterial(sharedUniforms, {
    color: '#fffdf6',
    rimStrength: 0.35,
    halftoneScale: 6.0,
    halftoneAmount: 0.3,
    propFade: true,
  });
  const toriiMat = createCelMaterial(sharedUniforms, {
    color: '#ff3b77',
    rimStrength: 0.52,
    specularStrength: 0.28,
    halftoneScale: 5.5,
    halftoneAmount: 0.42,
    propFade: true,
  });
  const lighthouseStripeMat = createCelMaterial(sharedUniforms, {
    color: '#ff4f6d',
    rimStrength: 0.42,
    halftoneScale: 6.0,
    halftoneAmount: 0.35,
    propFade: true,
  });
  const beaconMat = createCelMaterial(sharedUniforms, {
    color: '#ffd23a',
    emissive: '#ffd23a',
    emissiveIntensity: 1.4,
    rimStrength: 0.4,
    halftoneAmount: 0.0,
    propFade: true,
  });
  const crystalMat = createCelMaterial(sharedUniforms, {
    color: '#ffffff',
    emissive: '#62e3ff',
    emissiveIntensity: 0.55,
    rimStrength: 0.72,
    specularStrength: 0.65,
    halftoneScale: 5.0,
    halftoneAmount: 0.38,
    propFade: true,
  });
  const stoneMat = createCelMaterial(sharedUniforms, {
    color: '#a8b5d6',
    rimStrength: 0.24,
    halftoneScale: 6.5,
    halftoneAmount: 0.42,
    propFade: true,
  });
  const flowerMat = createCelMaterial(sharedUniforms, {
    color: '#ffffff',
    emissive: '#ffffff',
    emissiveIntensity: 0.14,
    rimStrength: 0.3,
    halftoneAmount: 0.0,
    propFade: true,
  });

  // Geometries (merge multi-part same-material props to halve draw calls & instance uploads)
  const pineTrunkGeo = new THREE.CylinderGeometry(0.24, 0.44, 2.8, 6);
  pineTrunkGeo.translate(0, 1.4, 0);
  const pineLowerPart = new THREE.ConeGeometry(2.45, 5.5, 7);
  pineLowerPart.translate(0, 4.7, 0);
  const pineUpperPart = new THREE.ConeGeometry(1.75, 4.6, 7);
  pineUpperPart.translate(0, 7.5, 0);
  // Bake exact 1.0 lower / 1.12 upper vertex shade into one merged pine foliage mesh
  const pineFoliageGeo = mergeGeometriesWithShade(
    [
      { geo: pineLowerPart, shade: 1.0 },
      { geo: pineUpperPart, shade: 1.12 },
    ],
    true
  );

  const roundTrunkGeo = new THREE.CylinderGeometry(0.24, 0.42, 3.0, 6);
  roundTrunkGeo.translate(0, 1.5, 0);
  const roundCrownGeo = new THREE.IcosahedronGeometry(2.45, 1);
  roundCrownGeo.translate(0, 4.7, 0);
  fillUniformVertexColors(roundCrownGeo, 1.0);

  const cottageWallGeo = new THREE.BoxGeometry(5.0, 3.3, 4.2);
  cottageWallGeo.translate(0, 1.65, 0);
  const cottageRoofGeo = new THREE.ConeGeometry(4.0, 2.55, 4);
  cottageRoofGeo.rotateY(Math.PI / 4);
  cottageRoofGeo.scale(1.06, 1.0, 0.92);
  cottageRoofGeo.translate(0, 4.45, 0);
  const cottageWinGeo = new THREE.BoxGeometry(5.2, 0.95, 1.15);
  cottageWinGeo.translate(0, 1.75, 0.5);

  const millTowerGeo = new THREE.CylinderGeometry(1.3, 2.15, 8.8, 8);
  millTowerGeo.translate(0, 4.4, 0);
  const millCapGeo = new THREE.ConeGeometry(1.8, 2.2, 8);
  millCapGeo.translate(0, 9.8, 0);
  const millBladesGeo = createWindmillBladesGeometry();

  const toriiGeo = createToriiGateGeometry();

  const lhTowerGeo = new THREE.CylinderGeometry(1.45, 2.3, 12.0, 10);
  lhTowerGeo.translate(0, 6.0, 0);
  const lhStripePart = new THREE.CylinderGeometry(1.88, 2.12, 3.2, 10);
  lhStripePart.translate(0, 4.2, 0);
  const lhCapPart = new THREE.ConeGeometry(1.85, 2.1, 10);
  lhCapPart.translate(0, 15.0, 0);
  const lhAccentGeo = mergeGeometriesWithShade(
    [{ geo: lhStripePart }, { geo: lhCapPart }],
    false
  );
  const lhBeaconGeo = new THREE.CylinderGeometry(1.3, 1.3, 2.1, 10);
  lhBeaconGeo.translate(0, 13.0, 0);

  const crystalGeo = createCrystalClusterGeometry();

  const flowerGeo = new THREE.DodecahedronGeometry(0.56, 0);
  flowerGeo.scale(1.25, 0.65, 1.25);
  flowerGeo.translate(0, 0.25, 0);

  const stoneGeo = new THREE.DodecahedronGeometry(1.2, 0);
  stoneGeo.scale(1.3, 0.6, 1.0);
  stoneGeo.translate(0, 0.25, 0);

  const _whiteInit = new THREE.Color('#ffffff');
  const makeInstanced = (geo, mat, max, hasColor = false) => {
    const im = new THREE.InstancedMesh(geo, mat, max);
    if (hasColor) {
      im.setColorAt(0, _whiteInit);
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
    im.count = 0;
    im.frustumCulled = false;
    group.add(im);
    return im;
  };

  const MAX_PINES = 460;
  const MAX_ROUNDS = 360;
  const MAX_COTTAGES = 50;
  const MAX_LANDMARKS = 18;
  const MAX_FLOWERS = 520;
  const MAX_STONES = 160;

  const pineTrunks = makeInstanced(pineTrunkGeo, trunkMat, MAX_PINES);
  const pineFoliage = makeInstanced(pineFoliageGeo, foliageMat, MAX_PINES, true);

  const roundTrunks = makeInstanced(roundTrunkGeo, trunkMat, MAX_ROUNDS);
  const roundCrowns = makeInstanced(roundCrownGeo, foliageMat, MAX_ROUNDS, true);

  const cottageWalls = makeInstanced(cottageWallGeo, wallMat, MAX_COTTAGES, true);
  const cottageRoofs = makeInstanced(cottageRoofGeo, roofMat, MAX_COTTAGES, true);
  const cottageWins = makeInstanced(cottageWinGeo, windowMat, MAX_COTTAGES);

  // Biome-specific hero landmarks
  const millTowers = makeInstanced(millTowerGeo, wallMat, MAX_LANDMARKS, true);
  const millCaps = makeInstanced(millCapGeo, roofMat, MAX_LANDMARKS, true);
  const millBlades = makeInstanced(millBladesGeo, sailMat, MAX_LANDMARKS);

  const toriiGates = makeInstanced(toriiGeo, toriiMat, MAX_LANDMARKS);

  const lhTowers = makeInstanced(lhTowerGeo, wallMat, MAX_LANDMARKS, true);
  const lhAccents = makeInstanced(lhAccentGeo, lighthouseStripeMat, MAX_LANDMARKS);
  const lhBeacons = makeInstanced(lhBeaconGeo, beaconMat, MAX_LANDMARKS);

  const crystalSpires = makeInstanced(crystalGeo, crystalMat, MAX_LANDMARKS * 2, true);

  const flowers = makeInstanced(flowerGeo, flowerMat, MAX_FLOWERS, true);
  const stones = makeInstanced(stoneGeo, stoneMat, MAX_STONES);

  const activeWindmills = [];
  const activeTreeTops = [];

  // Deterministic per-chunk prop cache (crossing a chunk border only computes 3 new chunks instead of all 9!)
  const chunkPropCache = new Map();
  let cachedBiomeKey = null;

  let currentCenterCX = Infinity;
  let currentCenterCZ = Infinity;

  function buildChunkProps(cx, cz) {
    const baseX = cx * CHUNK_SIZE - CHUNK_SIZE * 0.5;
    const baseZ = cz * CHUNK_SIZE - CHUNK_SIZE * 0.5;

    const pinesMats = [];
    const pinesCols = [];
    const roundsMats = [];
    const roundsCols = [];
    const treeTops = [];
    const cottageMats = [];
    const cottageWallCols = [];
    const cottageRoofCols = [];
    const millMats = [];
    const millInfos = [];
    const toriiMats = [];
    const lhMats = [];
    const crystalMats = [];
    const crystalCols = [];
    const flowerMats = [];
    const flowerCols = [];
    const stoneMats = [];

    const pushMat = (arr, m) => {
      const e = m.elements;
      for (let k = 0; k < 16; k++) arr.push(e[k]);
    };
    const pushCol = (arr, c) => {
      arr.push(c.r, c.g, c.b);
    };

    // Trees (biome-colored pines & round blossom/candy crowns)
    const treeAttempts = 105;
    for (let i = 0; i < treeAttempts; i++) {
      const rx = hash2D(cx * 97 + i, cz * 53 + i, 1);
      const rz = hash2D(cx * 53 + i, cz * 97 + i, 2);
      const wx = baseX + rx * CHUNK_SIZE;
      const wz = baseZ + rz * CHUNK_SIZE;
      const wy = getTerrainHeight(wx, wz);

      if (wy < WATER_LEVEL + 1.4 || wy > 31.0) continue;

      const distRiver = Math.abs(wx - getRiverCenterX(wz));
      if (distRiver < getRiverHalfWidth(wz) + 5.0) continue;

      getTerrainNormal(wx, wz, _normal);
      if (_normal.y < 0.82) continue;

      const grove = Math.sin(wx * 0.032) * Math.cos(wz * 0.029);
      if (grove < -0.25 && hash2D(cx, cz, i + 77) > 0.28) continue;

      sampleBiomeWeights(wx, wz, _bw);
      const pal = BIOME_TREE_PALETTES[_bw.dominant];

      const yaw = hash2D(cx + i, cz - i, 3) * Math.PI * 2;
      const s = 0.82 + hash2D(cx - i, cz + i, 4) * 0.68;

      const pineChance = _bw.dominant === 'sakura' ? 0.25 : _bw.dominant === 'mint' ? 0.32 : 0.56;
      const isPine = hash2D(cx + i * 3, cz + i, 5) < pineChance;

      _pos.set(wx, wy - 0.35, wz);
      _euler.set(0, yaw, 0);
      _quat.setFromEuler(_euler);
      _scale.set(s, s * (0.92 + hash2D(i, cx, 6) * 0.25), s);
      _mat.compose(_pos, _quat, _scale);

      if (isPine) {
        const cPick = pal.pines[Math.floor(hash2D(cx + i, cz, 7) * pal.pines.length)];
        pushMat(pinesMats, _mat);
        pushCol(pinesCols, cPick);
        treeTops.push({ x: wx, y: wy + 5.8 * s, z: wz, r: 2.7 * s, color: cPick });
      } else {
        const cPick = pal.rounds[Math.floor(hash2D(cx, cz + i, 8) * pal.rounds.length)];
        pushMat(roundsMats, _mat);
        pushCol(roundsCols, cPick);
        treeTops.push({ x: wx, y: wy + 4.8 * s, z: wz, r: 2.8 * s, color: cPick });
      }
    }

    // Colorful pop cottages
    for (let i = 0; i < 9; i++) {
      const rx = hash2D(cx * 31 + i, cz * 71 + i, 21);
      const rz = hash2D(cx * 71 + i, cz * 31 + i, 22);
      const wx = baseX + 16 + rx * (CHUNK_SIZE - 32);
      const wz = baseZ + 16 + rz * (CHUNK_SIZE - 32);
      const wy = getTerrainHeight(wx, wz);
      if (wy < WATER_LEVEL + 2.2 || wy > 20.0) continue;

      const distRiver = Math.abs(wx - getRiverCenterX(wz));
      if (distRiver < getRiverHalfWidth(wz) + 9.0) continue;

      getTerrainNormal(wx, wz, _normal);
      if (_normal.y < 0.92) continue;

      sampleBiomeWeights(wx, wz, _bw);
      const pal = BIOME_TREE_PALETTES[_bw.dominant];

      const yaw = hash2D(cx + i, cz + i, 23) * Math.PI * 2;
      const s = 0.9 + hash2D(cx - i, cz, 24) * 0.32;

      _pos.set(wx, wy - 0.3, wz);
      _euler.set(0, yaw, 0);
      _quat.setFromEuler(_euler);
      _scale.set(s, s, s);
      _mat.compose(_pos, _quat, _scale);

      pushMat(cottageMats, _mat);
      pushCol(cottageWallCols, pal.walls[Math.floor(hash2D(cx + i, cz, 25) * pal.walls.length)]);
      pushCol(cottageRoofCols, pal.roofs[Math.floor(hash2D(cx, cz + i, 26) * pal.roofs.length)]);
    }

    // Biome-Signature Hero Landmarks (1-2 per chunk!)
    for (let i = 0; i < 5; i++) {
      const rx = hash2D(cx * 17 + i, cz * 43 + i, 41);
      const rz = hash2D(cx * 43 + i, cz * 17 + i, 42);
      const wx = baseX + 22 + rx * (CHUNK_SIZE - 44);
      const wz = baseZ + 22 + rz * (CHUNK_SIZE - 44);
      const wy = getTerrainHeight(wx, wz);

      sampleBiomeWeights(wx, wz, _bw);
      const dom = _bw.dominant;

      if (dom === 'cobalt') {
        if (wy < 10.5 || wy > 32.0) continue;
        getTerrainNormal(wx, wz, _normal);
        if (_normal.y < 0.9) continue;

        const yaw = hash2D(cx + i, cz, 43) * Math.PI * 2;
        const s = 1.0 + hash2D(cx, cz + i, 44) * 0.22;
        _pos.set(wx, wy - 0.4, wz);
        _euler.set(0, yaw, 0);
        _quat.setFromEuler(_euler);
        _scale.set(s, s, s);
        _mat.compose(_pos, _quat, _scale);

        pushMat(millMats, _mat);
        millInfos.push({
          x: wx + Math.sin(yaw) * 1.75 * s,
          y: wy + 7.6 * s,
          z: wz + Math.cos(yaw) * 1.75 * s,
          yaw,
          scale: s,
          phase: hash2D(cx + i, cz - i, 45) * Math.PI * 2,
          speed: 0.8 + hash2D(cx, cz, 46 + i) * 0.5,
        });
        break;
      } else if (dom === 'sakura') {
        if (wy < 5.0 || wy > 30.0) continue;
        getTerrainNormal(wx, wz, _normal);
        if (_normal.y < 0.88) continue;

        const yaw = hash2D(cx + i, cz, 43) * Math.PI * 2;
        const s = 0.95 + hash2D(cx, cz + i, 44) * 0.35;
        _pos.set(wx, wy - 0.5, wz);
        _euler.set(0, yaw, 0);
        _quat.setFromEuler(_euler);
        _scale.set(s, s, s);
        _mat.compose(_pos, _quat, _scale);

        pushMat(toriiMats, _mat);
      } else if (dom === 'mint') {
        if (wy < 2.0 || wy > 22.0) continue;
        getTerrainNormal(wx, wz, _normal);
        if (_normal.y < 0.88) continue;

        const yaw = hash2D(cx + i, cz, 43) * Math.PI * 2;
        const s = 0.95 + hash2D(cx, cz + i, 44) * 0.25;
        _pos.set(wx, wy - 0.4, wz);
        _euler.set(0, yaw, 0);
        _quat.setFromEuler(_euler);
        _scale.set(s, s, s);
        _mat.compose(_pos, _quat, _scale);

        pushMat(lhMats, _mat);
        break;
      } else if (dom === 'starlight') {
        if (wy < 2.5 || wy > 30.0) continue;

        const yaw = hash2D(cx + i, cz, 43) * Math.PI * 2;
        const s = 0.85 + hash2D(cx, cz + i, 44) * 0.65;
        _pos.set(wx, wy - 0.5, wz);
        _euler.set(0, yaw, 0);
        _quat.setFromEuler(_euler);
        _scale.set(s, s, s);
        _mat.compose(_pos, _quat, _scale);

        pushMat(crystalMats, _mat);
        pushCol(
          crystalCols,
          CRYSTAL_COLORS[Math.floor(hash2D(cx + i, cz - i, 48) * CRYSTAL_COLORS.length)]
        );
      }
    }

    // Biome-tinted wildflowers
    for (let i = 0; i < 52; i++) {
      const rx = hash2D(cx * 61 + i, cz * 29 + i, 61);
      const rz = hash2D(cx * 29 + i, cz * 61 + i, 62);
      const wx = baseX + rx * CHUNK_SIZE;
      const wz = baseZ + rz * CHUNK_SIZE;
      const wy = getTerrainHeight(wx, wz);
      if (wy < WATER_LEVEL + 1.0 || wy > 18.0) continue;

      sampleBiomeWeights(wx, wz, _bw);
      const pal = BIOME_TREE_PALETTES[_bw.dominant];

      const s = 0.65 + hash2D(cx + i, cz, 63) * 0.9;
      _pos.set(wx, wy - 0.05, wz);
      _euler.set(0, hash2D(cx, cz + i, 64) * Math.PI * 2, 0);
      _quat.setFromEuler(_euler);
      _scale.set(s, s, s);
      _mat.compose(_pos, _quat, _scale);

      pushMat(flowerMats, _mat);
      pushCol(flowerCols, pal.flowers[Math.floor(hash2D(cx + i, cz + i, 65) * pal.flowers.length)]);
    }

    // Smooth shoreline stones
    for (let i = 0; i < 18; i++) {
      const rz = hash2D(cx * 19 + i, cz * 83 + i, 81);
      const wz = baseZ + rz * CHUNK_SIZE;
      const side = hash2D(cx + i, cz, 82) > 0.5 ? 1 : -1;
      const offset = getRiverHalfWidth(wz) * (0.95 + hash2D(cx, cz + i, 83) * 0.55);
      const wx = getRiverCenterX(wz) + side * offset;
      if (wx < baseX || wx > baseX + CHUNK_SIZE) continue;
      const wy = getTerrainHeight(wx, wz);
      if (wy < WATER_LEVEL - 0.5 || wy > WATER_LEVEL + 2.4) continue;

      const s = 0.65 + hash2D(cx + i, cz - i, 84) * 1.1;
      _pos.set(wx, wy - 0.15, wz);
      _euler.set(0, hash2D(cx, cz, 85 + i) * Math.PI * 2, 0);
      _quat.setFromEuler(_euler);
      _scale.set(s, s * 0.75, s);
      _mat.compose(_pos, _quat, _scale);
      pushMat(stoneMats, _mat);
    }

    return {
      cx,
      cz,
      pinesMats: new Float32Array(pinesMats),
      pinesCols: new Float32Array(pinesCols),
      pinesCount: pinesMats.length / 16,
      roundsMats: new Float32Array(roundsMats),
      roundsCols: new Float32Array(roundsCols),
      roundsCount: roundsMats.length / 16,
      treeTops,
      cottageMats: new Float32Array(cottageMats),
      cottageWallCols: new Float32Array(cottageWallCols),
      cottageRoofCols: new Float32Array(cottageRoofCols),
      cottageCount: cottageMats.length / 16,
      millMats: new Float32Array(millMats),
      millInfos,
      millCount: millMats.length / 16,
      toriiMats: new Float32Array(toriiMats),
      toriiCount: toriiMats.length / 16,
      lhMats: new Float32Array(lhMats),
      lhCount: lhMats.length / 16,
      crystalMats: new Float32Array(crystalMats),
      crystalCols: new Float32Array(crystalCols),
      crystalCount: crystalMats.length / 16,
      flowerMats: new Float32Array(flowerMats),
      flowerCols: new Float32Array(flowerCols),
      flowerCount: flowerMats.length / 16,
      stoneMats: new Float32Array(stoneMats),
      stoneCount: stoneMats.length / 16,
    };
  }

  function rebuildPropsForGrid(centerCX, centerCZ) {
    const biomeKey = getLockedBiome() || 'blend';
    if (biomeKey !== cachedBiomeKey) {
      chunkPropCache.clear();
      cachedBiomeKey = biomeKey;
    }

    let pineIdx = 0;
    let roundIdx = 0;
    let cottageIdx = 0;
    let millIdx = 0;
    let toriiIdx = 0;
    let lhIdx = 0;
    let crystalIdx = 0;
    let flowerIdx = 0;
    let stoneIdx = 0;

    activeWindmills.length = 0;
    activeTreeTops.length = 0;

    const copyMats = (im, src, srcCount, dstStart, maxCount) => {
      const n = Math.min(srcCount, maxCount - dstStart);
      if (n <= 0) return 0;
      im.instanceMatrix.array.set(
        n * 16 === src.length ? src : src.subarray(0, n * 16),
        dstStart * 16
      );
      return n;
    };
    const copyCols = (im, src, n, dstStart) => {
      if (n <= 0 || !im.instanceColor) return;
      im.instanceColor.array.set(
        n * 3 === src.length ? src : src.subarray(0, n * 3),
        dstStart * 3
      );
    };

    const millWallCol = BIOME_TREE_PALETTES.cobalt.walls[0];
    const millRoofCol = BIOME_TREE_PALETTES.cobalt.roofs[0];
    const lhWallCol = BIOME_TREE_PALETTES.mint.walls[0];

    for (let dz = -GRID_RADIUS; dz <= GRID_RADIUS; dz++) {
      for (let dx = -GRID_RADIUS; dx <= GRID_RADIUS; dx++) {
        const cx = centerCX + dx;
        const cz = centerCZ + dz;
        const key = `${cx},${cz}`;
        let cp = chunkPropCache.get(key);
        if (!cp) {
          cp = buildChunkProps(cx, cz);
          chunkPropCache.set(key, cp);
        }

        const pn = copyMats(pineTrunks, cp.pinesMats, cp.pinesCount, pineIdx, MAX_PINES);
        if (pn > 0) {
          copyMats(pineFoliage, cp.pinesMats, pn, pineIdx, MAX_PINES);
          copyCols(pineFoliage, cp.pinesCols, pn, pineIdx);
          pineIdx += pn;
        }

        const rn = copyMats(roundTrunks, cp.roundsMats, cp.roundsCount, roundIdx, MAX_ROUNDS);
        if (rn > 0) {
          copyMats(roundCrowns, cp.roundsMats, rn, roundIdx, MAX_ROUNDS);
          copyCols(roundCrowns, cp.roundsCols, rn, roundIdx);
          roundIdx += rn;
        }

        for (let i = 0; i < cp.treeTops.length; i++) {
          activeTreeTops.push(cp.treeTops[i]);
        }

        const cn = copyMats(cottageWalls, cp.cottageMats, cp.cottageCount, cottageIdx, MAX_COTTAGES);
        if (cn > 0) {
          copyMats(cottageRoofs, cp.cottageMats, cn, cottageIdx, MAX_COTTAGES);
          copyMats(cottageWins, cp.cottageMats, cn, cottageIdx, MAX_COTTAGES);
          copyCols(cottageWalls, cp.cottageWallCols, cn, cottageIdx);
          copyCols(cottageRoofs, cp.cottageRoofCols, cn, cottageIdx);
          cottageIdx += cn;
        }

        const mn = copyMats(millTowers, cp.millMats, cp.millCount, millIdx, MAX_LANDMARKS);
        if (mn > 0) {
          copyMats(millCaps, cp.millMats, mn, millIdx, MAX_LANDMARKS);
          for (let i = 0; i < mn; i++) {
            millTowers.setColorAt(millIdx + i, millWallCol);
            millCaps.setColorAt(millIdx + i, millRoofCol);
            const info = cp.millInfos[i];
            activeWindmills.push({
              index: millIdx + i,
              x: info.x,
              y: info.y,
              z: info.z,
              yaw: info.yaw,
              scale: info.scale,
              phase: info.phase,
              speed: info.speed,
            });
          }
          millIdx += mn;
        }

        const tn = copyMats(toriiGates, cp.toriiMats, cp.toriiCount, toriiIdx, MAX_LANDMARKS);
        toriiIdx += tn;

        const ln = copyMats(lhTowers, cp.lhMats, cp.lhCount, lhIdx, MAX_LANDMARKS);
        if (ln > 0) {
          copyMats(lhAccents, cp.lhMats, ln, lhIdx, MAX_LANDMARKS);
          copyMats(lhBeacons, cp.lhMats, ln, lhIdx, MAX_LANDMARKS);
          for (let i = 0; i < ln; i++) {
            lhTowers.setColorAt(lhIdx + i, lhWallCol);
          }
          lhIdx += ln;
        }

        const crn = copyMats(
          crystalSpires,
          cp.crystalMats,
          cp.crystalCount,
          crystalIdx,
          MAX_LANDMARKS * 2
        );
        if (crn > 0) {
          copyCols(crystalSpires, cp.crystalCols, crn, crystalIdx);
          crystalIdx += crn;
        }

        const fn = copyMats(flowers, cp.flowerMats, cp.flowerCount, flowerIdx, MAX_FLOWERS);
        if (fn > 0) {
          copyCols(flowers, cp.flowerCols, fn, flowerIdx);
          flowerIdx += fn;
        }

        const sn = copyMats(stones, cp.stoneMats, cp.stoneCount, stoneIdx, MAX_STONES);
        stoneIdx += sn;
      }
    }

    // Evict distant cached chunks to keep memory tiny
    if (chunkPropCache.size > 16) {
      for (const [k, v] of chunkPropCache) {
        if (Math.abs(v.cx - centerCX) > 2 || Math.abs(v.cz - centerCZ) > 2) {
          chunkPropCache.delete(k);
        }
      }
    }

    const finalize = (im, count, hasColor = false) => {
      im.count = count;
      im.instanceMatrix.needsUpdate = true;
      if (hasColor && im.instanceColor) im.instanceColor.needsUpdate = true;
    };

    finalize(pineTrunks, pineIdx);
    finalize(pineFoliage, pineIdx, true);
    finalize(roundTrunks, roundIdx);
    finalize(roundCrowns, roundIdx, true);
    finalize(cottageWalls, cottageIdx, true);
    finalize(cottageRoofs, cottageIdx, true);
    finalize(cottageWins, cottageIdx);
    finalize(millTowers, millIdx, true);
    finalize(millCaps, millIdx, true);
    millBlades.count = millIdx;
    finalize(toriiGates, toriiIdx);
    finalize(lhTowers, lhIdx, true);
    finalize(lhAccents, lhIdx);
    finalize(lhBeacons, lhIdx);
    finalize(crystalSpires, crystalIdx, true);
    finalize(flowers, flowerIdx, true);
    finalize(stones, stoneIdx);
  }

  function updateChunksAround(playerPos) {
    const cx = Math.round(playerPos.x / CHUNK_SIZE);
    const cz = Math.round(playerPos.z / CHUNK_SIZE);

    if (cx === currentCenterCX && cz === currentCenterCZ) return;
    currentCenterCX = cx;
    currentCenterCZ = cz;

    waterMesh.position.x = cx * CHUNK_SIZE;
    waterMesh.position.z = cz * CHUNK_SIZE;

    const needed = [];
    for (let dz = -GRID_RADIUS; dz <= GRID_RADIUS; dz++) {
      for (let dx = -GRID_RADIUS; dx <= GRID_RADIUS; dx++) {
        needed.push({ cx: cx + dx, cz: cz + dz });
      }
    }

    const freeChunks = [];
    const missingCoords = [];
    for (let i = 0; i < chunks.length; i++) {
      const ch = chunks[i];
      if (Math.abs(ch.cx - cx) > GRID_RADIUS || Math.abs(ch.cz - cz) > GRID_RADIUS) {
        freeChunks.push(ch);
      }
    }
    for (let i = 0; i < needed.length; i++) {
      const n = needed[i];
      if (!chunks.some((ch) => ch.cx === n.cx && ch.cz === n.cz)) {
        missingCoords.push(n);
      }
    }
    for (let i = 0; i < missingCoords.length; i++) {
      populateChunkGeometry(freeChunks[i], missingCoords[i].cx, missingCoords[i].cz);
    }

    populateOuterSkirt(outerSkirt, cx, cz);
    rebuildPropsForGrid(cx, cz);
  }

  function forceRebuild(playerPos) {
    currentCenterCX = Infinity;
    currentCenterCZ = Infinity;
    chunkPropCache.clear();
    cachedBiomeKey = null;
    chunks.forEach((c) => {
      c.cx = Infinity;
      c.cz = Infinity;
    });
    updateChunksAround(playerPos);
  }

  function update(elapsedTime, playerPos, currentAtmo) {
    updateChunksAround(playerPos);

    waterUniforms.uDeepColor.value.copy(currentAtmo.waterDeep);
    waterUniforms.uShallowColor.value.copy(currentAtmo.waterShallow);
    waterUniforms.uFoamColor.value.copy(currentAtmo.waterFoam);
    waterUniforms.uSpecularColor.value.copy(currentAtmo.waterSpec);

    windowMat.uniforms.uEmissive.value.copy(currentAtmo.windowGlow);
    windowMat.uniforms.uEmissiveIntensity.value = currentAtmo.windowEmissive;

    // Spin hilltop windmills
    if (activeWindmills.length > 0) {
      for (let i = 0; i < activeWindmills.length; i++) {
        const m = activeWindmills[i];
        _pos.set(m.x, m.y, m.z);
        _euler.set(0, m.yaw, elapsedTime * m.speed + m.phase, 'YXZ');
        _quat.setFromEuler(_euler);
        _scale.set(m.scale, m.scale, m.scale);
        _mat.compose(_pos, _quat, _scale);
        millBlades.setMatrixAt(m.index, _mat);
      }
      millBlades.instanceMatrix.needsUpdate = true;
    }
  }

  function dispose() {
    chunkPropCache.clear();
    chunks.forEach((c) => c.mesh.geometry.dispose());
    outerSkirt.mesh.geometry.dispose();
    terrainMat.dispose();
    waterGeo.dispose();
    waterMat.dispose();
    [
      pineTrunkGeo,
      pineFoliageGeo,
      roundTrunkGeo,
      roundCrownGeo,
      cottageWallGeo,
      cottageRoofGeo,
      cottageWinGeo,
      millTowerGeo,
      millCapGeo,
      millBladesGeo,
      toriiGeo,
      lhTowerGeo,
      lhAccentGeo,
      lhBeaconGeo,
      crystalGeo,
      flowerGeo,
      stoneGeo,
    ].forEach((g) => g.dispose());
    [
      trunkMat,
      foliageMat,
      wallMat,
      roofMat,
      windowMat,
      sailMat,
      toriiMat,
      lighthouseStripeMat,
      beaconMat,
      crystalMat,
      stoneMat,
      flowerMat,
    ].forEach((m) => m.dispose());
  }

  return {
    update,
    forceRebuild,
    dispose,
    activeTreeTops,
  };
}
