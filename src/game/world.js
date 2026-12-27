import * as THREE from 'three';
import { getLockedBiome, sampleBiomeWeights } from './biomes.js';
import { createCelMaterial } from './shaders/celMaterial.js';
import { createWaterSystem } from './water.js';
import {
  createBeachUmbrellaCanopyGeo,
  createBeachUmbrellaPoleGeo,
  createBridgeAccentGeometry,
  createBridgeDeckGeometry,
  createBuoyBeaconGeo,
  createBuoyBodyGeo,
  createCrystalClusterGeometry,
  createDetailedCottageRoofGeo,
  createDetailedCottageWallGeo,
  createDetailedCottageWindowGeo,
  createLighthouseBeamGeo,
  createLilyPadGeo,
  createLotusBloomGeo,
  createMonolithArchGeo,
  createMonolithRingGeo,
  createMushroomCapGeo,
  createMushroomStemGeo,
  createObservatoryBaseGeo,
  createObservatoryDomeGeo,
  createObservatoryGlowGeo,
  createOrigamiBoatHullGeo,
  createOrigamiBoatSailGeo,
  createPagodaBodyGeo,
  createPagodaGlowGeo,
  createPagodaRoofGeo,
  createPalmCrownGeo,
  createPalmTrunkGeo,
  createRockClusterGeo,
  createStoneLanternCoreGeo,
  createStoneLanternGeo,
  createToriiGateGeometry,
  createWindmillBladesGeometry,
  createWoodenPierGeo,
  fillUniformVertexColors,
  mergeGeometriesWithShade,
} from './props3d.js';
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

// Pre-allocated scratch objects (zero per-frame heap allocations)
const _normal = new THREE.Vector3();
const _color = new THREE.Color();
const _mat = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _bw = { cobalt: 1, sakura: 0, mint: 0, starlight: 0, dominant: 'cobalt' };

// Biome-curated vibrant pop palettes for foliage, roofs, cottages, sails, umbrellas & mushrooms
const BIOME_TREE_PALETTES = {
  cobalt: {
    pines: [new THREE.Color('#28b573'), new THREE.Color('#1fa688'), new THREE.Color('#39cc6b'), new THREE.Color('#21966d')],
    rounds: [new THREE.Color('#4be36d'), new THREE.Color('#ffd23a'), new THREE.Color('#ff79b0'), new THREE.Color('#62e3ff')],
    roofs: [new THREE.Color('#ff4fa6'), new THREE.Color('#ffd23a'), new THREE.Color('#1f63f2'), new THREE.Color('#ff7347')],
    walls: [new THREE.Color('#fffdf6'), new THREE.Color('#eaf8ff'), new THREE.Color('#fff4d6')],
    flowers: [new THREE.Color('#ffd23a'), new THREE.Color('#ff4fa6'), new THREE.Color('#62e3ff'), new THREE.Color('#fffdf6')],
    sails: [new THREE.Color('#ff4fa6'), new THREE.Color('#ffd23a'), new THREE.Color('#1f63f2'), new THREE.Color('#fffdf6')],
    mushrooms: [new THREE.Color('#ff4fa6'), new THREE.Color('#ff6b4a'), new THREE.Color('#ffd23a')],
  },
  sakura: {
    pines: [new THREE.Color('#e8569c'), new THREE.Color('#c74bc9'), new THREE.Color('#ff7aa8'), new THREE.Color('#9c4bd4')],
    rounds: [new THREE.Color('#ff85b3'), new THREE.Color('#ffb8d2'), new THREE.Color('#ff4fa6'), new THREE.Color('#ffd269')],
    roofs: [new THREE.Color('#d92b6b'), new THREE.Color('#7038d4'), new THREE.Color('#ff6b4a'), new THREE.Color('#ffd23a')],
    walls: [new THREE.Color('#fff7fa'), new THREE.Color('#ffeed9'), new THREE.Color('#f7e8ff')],
    flowers: [new THREE.Color('#fffdf6'), new THREE.Color('#ff4fa6'), new THREE.Color('#ffd23a'), new THREE.Color('#ffb8dc')],
    sails: [new THREE.Color('#fffdf6'), new THREE.Color('#ff4fa6'), new THREE.Color('#ffd23a'), new THREE.Color('#ff85b3')],
    mushrooms: [new THREE.Color('#ff4fa6'), new THREE.Color('#ffb8d2'), new THREE.Color('#ffd23a')],
  },
  mint: {
    pines: [new THREE.Color('#00bfa6'), new THREE.Color('#1fd699'), new THREE.Color('#009cd4'), new THREE.Color('#3de683')],
    rounds: [new THREE.Color('#42f59b'), new THREE.Color('#62e3ff'), new THREE.Color('#ffe047'), new THREE.Color('#ff789e')],
    roofs: [new THREE.Color('#ff5964'), new THREE.Color('#1a6dff'), new THREE.Color('#ffd23a'), new THREE.Color('#ff4fa6')],
    walls: [new THREE.Color('#ffffff'), new THREE.Color('#ebfffc'), new THREE.Color('#fff9db')],
    flowers: [new THREE.Color('#ffe047'), new THREE.Color('#ffffff'), new THREE.Color('#ff5964'), new THREE.Color('#62e3ff')],
    sails: [new THREE.Color('#ff5964'), new THREE.Color('#ffd23a'), new THREE.Color('#fffdf6'), new THREE.Color('#1a6dff')],
    mushrooms: [new THREE.Color('#ff5964'), new THREE.Color('#62e3ff'), new THREE.Color('#ffd23a')],
  },
  starlight: {
    pines: [new THREE.Color('#3b289c'), new THREE.Color('#5a2ec7'), new THREE.Color('#2743b8'), new THREE.Color('#7a32cc')],
    rounds: [new THREE.Color('#62e3ff'), new THREE.Color('#ff4fa6'), new THREE.Color('#9d6bff'), new THREE.Color('#ffd23a')],
    roofs: [new THREE.Color('#ff4fa6'), new THREE.Color('#62e3ff'), new THREE.Color('#ffd23a'), new THREE.Color('#8e4dff')],
    walls: [new THREE.Color('#2c2263'), new THREE.Color('#3b2c82'), new THREE.Color('#231a52')],
    flowers: [new THREE.Color('#62e3ff'), new THREE.Color('#ff4fa6'), new THREE.Color('#ffd23a'), new THREE.Color('#b58cff')],
    sails: [new THREE.Color('#62e3ff'), new THREE.Color('#ff4fa6'), new THREE.Color('#ffd23a'), new THREE.Color('#b58cff')],
    mushrooms: [new THREE.Color('#62e3ff'), new THREE.Color('#ff4fa6'), new THREE.Color('#b58cff')],
  },
};

const CRYSTAL_COLORS = [
  new THREE.Color('#62e3ff'),
  new THREE.Color('#ff4fa6'),
  new THREE.Color('#ffd23a'),
  new THREE.Color('#a678ff'),
];

const PALM_COLORS = [
  new THREE.Color('#22d99b'),
  new THREE.Color('#3ee87e'),
  new THREE.Color('#00c49a'),
  new THREE.Color('#5ce085'),
];

const UMBRELLA_COLORS = [
  new THREE.Color('#ff4fa6'),
  new THREE.Color('#ffd23a'),
  new THREE.Color('#1a6dff'),
  new THREE.Color('#ff5964'),
  new THREE.Color('#62e3ff'),
];

const LOTUS_COLORS = [
  new THREE.Color('#ff73b3'),
  new THREE.Color('#fffdf6'),
  new THREE.Color('#ffd23a'),
];

const LIGHTHOUSE_BEAM_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const LIGHTHOUSE_BEAM_FRAG = /* glsl */ `
  uniform vec3 uColor;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    // vUv.y = 1 at tip (beacon), 0 at far open mouth of ConeGeometry
    float lengthFade = smoothstep(0.02, 0.88, vUv.y) * smoothstep(1.0, 0.90, vUv.y);
    float horizDist = length(vWorldPos.xz - cameraPosition.xz);
    float distFade = 1.0 - smoothstep(130.0, 220.0, horizDist);
    float alpha = 0.24 * lengthFade * distFade;
    if (alpha < 0.005) discard;
    gl_FragColor = vec4(uColor, alpha);
    #include <colorspace_fragment>
  }
`;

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
 * Endless 4-biome cel-shaded + halftone comic world with reworked interactive cartoon water
 * and 15+ unique 3D landmarks & props (detailed cottages, arched river bridges, origami sailboats,
 * lily pads & lotuses, piers & channel buoys, windmills, sakura torii gates, multi-tier pagodas,
 * stone lanterns, palm trees, beach parasols, striped lighthouses with sweeping beams, toadstool
 * mushrooms, layered rock cairns, crystal spires, floating rune arches, and star observatories).
 */
export function createWorld(scene, atmosphere, sharedUniforms) {
  const group = new THREE.Group();
  scene.add(group);

  // 1. Pooled 3x3 Cel-Shaded Terrain Chunks + Outer Vista Terrain Skirt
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

  const outerSkirt = createOuterTerrainSkirt(terrainMat);
  group.add(outerSkirt.mesh);

  // 2. Reworked Interactive Comic Water System (Bathymetry + Shore Foam + Caustics + Wake)
  const water = createWaterSystem(group, atmosphere, sharedUniforms);

  // 3. Shared Cel-Halftone Materials for Instanced Props & Landmarks
  const trunkMat = createCelMaterial(sharedUniforms, {
    color: '#784e5e',
    vertexColors: true,
    rimStrength: 0.18,
    halftoneScale: 5.5,
    halftoneAmount: 0.35,
    propFade: true,
  });
  const woodMat = createCelMaterial(sharedUniforms, {
    color: '#c98256',
    vertexColors: true,
    rimStrength: 0.24,
    halftoneScale: 6.0,
    halftoneAmount: 0.36,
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
    vertexColors: true,
    rimStrength: 0.42,
    specularStrength: 0.24,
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
    color: '#ffffff',
    vertexColors: true,
    rimStrength: 0.40,
    specularStrength: 0.16,
    halftoneScale: 6.0,
    halftoneAmount: 0.30,
    propFade: true,
  });
  const boatHullMat = createCelMaterial(sharedUniforms, {
    color: '#fffdf6',
    rimStrength: 0.44,
    specularStrength: 0.18,
    halftoneScale: 5.5,
    halftoneAmount: 0.32,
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
    vertexColors: true,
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
    vertexColors: true,
    rimStrength: 0.24,
    halftoneScale: 6.5,
    halftoneAmount: 0.42,
    propFade: true,
  });
  const darkStoneMat = createCelMaterial(sharedUniforms, {
    color: '#3f3185',
    vertexColors: true,
    rimStrength: 0.45,
    halftoneScale: 6.0,
    halftoneAmount: 0.42,
    propFade: true,
  });
  const domeBrassMat = createCelMaterial(sharedUniforms, {
    color: '#ffd23a',
    vertexColors: true,
    rimStrength: 0.58,
    specularStrength: 0.6,
    halftoneScale: 5.5,
    halftoneAmount: 0.32,
    propFade: true,
  });
  const lilyMat = createCelMaterial(sharedUniforms, {
    color: '#2dd684',
    rimStrength: 0.32,
    halftoneScale: 6.5,
    halftoneAmount: 0.32,
    propFade: true,
  });
  const creamStemMat = createCelMaterial(sharedUniforms, {
    color: '#fff6e0',
    vertexColors: true,
    rimStrength: 0.28,
    halftoneScale: 6.0,
    halftoneAmount: 0.34,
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
  const lighthouseBeamMat = new THREE.ShaderMaterial({
    vertexShader: LIGHTHOUSE_BEAM_VERT,
    fragmentShader: LIGHTHOUSE_BEAM_FRAG,
    uniforms: {
      uColor: { value: new THREE.Color('#fff199') },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });

  // 4. Procedural 3D Geometries
  const pineTrunkGeo = fillUniformVertexColors(
    new THREE.CylinderGeometry(0.24, 0.44, 2.8, 6).translate(0, 1.4, 0),
    1.0
  );
  const pineLowerPart = new THREE.ConeGeometry(2.45, 5.5, 7);
  pineLowerPart.translate(0, 4.7, 0);
  const pineUpperPart = new THREE.ConeGeometry(1.75, 4.6, 7);
  pineUpperPart.translate(0, 7.5, 0);
  const pineFoliageGeo = mergeGeometriesWithShade(
    [
      { geo: pineLowerPart, shade: 1.0 },
      { geo: pineUpperPart, shade: 1.12 },
    ],
    true
  );

  const roundTrunkGeo = fillUniformVertexColors(
    new THREE.CylinderGeometry(0.24, 0.42, 3.0, 6).translate(0, 1.5, 0),
    1.0
  );
  const roundCrownGeo = fillUniformVertexColors(
    new THREE.IcosahedronGeometry(2.45, 1).translate(0, 4.7, 0),
    1.0
  );

  const palmTrunkGeo = createPalmTrunkGeo();
  const palmCrownGeo = createPalmCrownGeo();

  const cottageWallGeo = createDetailedCottageWallGeo();
  const cottageRoofGeo = fillUniformVertexColors(createDetailedCottageRoofGeo(), 1.0);
  const cottageWinGeo = createDetailedCottageWindowGeo();

  const millTowerGeo = new THREE.CylinderGeometry(1.3, 2.15, 8.8, 8);
  millTowerGeo.translate(0, 4.4, 0);
  const millCapGeo = fillUniformVertexColors(
    new THREE.ConeGeometry(1.8, 2.2, 8).translate(0, 9.8, 0),
    1.0
  );
  const millBladesGeo = fillUniformVertexColors(createWindmillBladesGeometry(), 1.0);

  const toriiGeo = createToriiGateGeometry();
  const pagodaBodyGeo = createPagodaBodyGeo();
  const pagodaRoofGeo = createPagodaRoofGeo();
  const pagodaGlowGeo = createPagodaGlowGeo();
  const lanternBodyGeo = createStoneLanternGeo();
  const lanternCoreGeo = createStoneLanternCoreGeo();

  const lhTowerGeo = new THREE.CylinderGeometry(1.45, 2.3, 12.0, 10);
  lhTowerGeo.translate(0, 6.0, 0);
  const lhStripePart = new THREE.CylinderGeometry(1.88, 2.12, 3.2, 10);
  lhStripePart.translate(0, 4.2, 0);
  const lhCapPart = new THREE.ConeGeometry(1.85, 2.1, 10);
  lhCapPart.translate(0, 15.0, 0);
  const lhAccentGeo = mergeGeometriesWithShade([{ geo: lhStripePart }, { geo: lhCapPart }], false);
  const lhBeaconGeo = new THREE.CylinderGeometry(1.3, 1.3, 2.1, 10);
  lhBeaconGeo.translate(0, 13.0, 0);
  const lhBeamGeo = createLighthouseBeamGeo();

  const crystalGeo = createCrystalClusterGeometry();
  const monolithArchGeo = createMonolithArchGeo();
  const monolithRingGeo = fillUniformVertexColors(createMonolithRingGeo(), 1.0);
  const obsBaseGeo = createObservatoryBaseGeo();
  const obsDomeGeo = createObservatoryDomeGeo();
  const obsGlowGeo = createObservatoryGlowGeo();

  const bridgeDeckGeo = createBridgeDeckGeometry();
  const bridgeAccentGeo = createBridgeAccentGeometry();
  const boatHullGeo = createOrigamiBoatHullGeo();
  const boatSailGeo = createOrigamiBoatSailGeo();
  const lilyPadGeo = createLilyPadGeo();
  const lotusGeo = createLotusBloomGeo();
  const pierGeo = createWoodenPierGeo();
  const buoyBodyGeo = createBuoyBodyGeo();
  const buoyBeaconGeo = createBuoyBeaconGeo();

  const umbrellaPoleGeo = fillUniformVertexColors(createBeachUmbrellaPoleGeo(), 1.0);
  const umbrellaCanopyGeo = fillUniformVertexColors(createBeachUmbrellaCanopyGeo(), 1.0);
  const mushroomStemGeo = createMushroomStemGeo();
  const mushroomCapGeo = createMushroomCapGeo();
  const rockClusterGeo = createRockClusterGeo();

  const flowerGeo = new THREE.DodecahedronGeometry(0.56, 0);
  flowerGeo.scale(1.25, 0.65, 1.25);
  flowerGeo.translate(0, 0.25, 0);

  const _whiteInit = new THREE.Color('#ffffff');
  const makeInstanced = (geo, mat, max, hasColor = false, layer = 0) => {
    const im = new THREE.InstancedMesh(geo, mat, max);
    if (hasColor) {
      im.setColorAt(0, _whiteInit);
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
    im.count = 0;
    im.frustumCulled = false;
    if (layer !== 0) {
      im.layers.set(layer);
      im.renderOrder = 4;
    }
    group.add(im);
    return im;
  };

  // Pre-allocated InstancedMesh Pools
  const MAX_PINES = 440;
  const MAX_ROUNDS = 340;
  const MAX_PALMS = 160;
  const MAX_COTTAGES = 48;
  const MAX_LANDMARKS = 18;
  const MAX_PAGODAS = 12;
  const MAX_LANTERNS = 72;
  const MAX_BRIDGES = 12;
  const MAX_BOATS = 36;
  const MAX_LILIES = 140;
  const MAX_PIERS = 24;
  const MAX_BUOYS = 32;
  const MAX_UMBRELLAS = 48;
  const MAX_MUSHROOMS = 84;
  const MAX_MONOLITHS = 14;
  const MAX_OBSERVATORIES = 12;
  const MAX_FLOWERS = 500;
  const MAX_STONES = 150;

  const pineTrunks = makeInstanced(pineTrunkGeo, trunkMat, MAX_PINES);
  const pineFoliage = makeInstanced(pineFoliageGeo, foliageMat, MAX_PINES, true);

  const roundTrunks = makeInstanced(roundTrunkGeo, trunkMat, MAX_ROUNDS);
  const roundCrowns = makeInstanced(roundCrownGeo, foliageMat, MAX_ROUNDS, true);

  const palmTrunks = makeInstanced(palmTrunkGeo, trunkMat, MAX_PALMS);
  const palmCrowns = makeInstanced(palmCrownGeo, foliageMat, MAX_PALMS, true);

  const cottageWalls = makeInstanced(cottageWallGeo, wallMat, MAX_COTTAGES, true);
  const cottageRoofs = makeInstanced(cottageRoofGeo, roofMat, MAX_COTTAGES, true);
  const cottageWins = makeInstanced(cottageWinGeo, windowMat, MAX_COTTAGES);

  // Biome-specific hero landmarks
  const millTowers = makeInstanced(millTowerGeo, wallMat, MAX_LANDMARKS, true);
  const millCaps = makeInstanced(millCapGeo, roofMat, MAX_LANDMARKS, true);
  const millBlades = makeInstanced(millBladesGeo, sailMat, MAX_LANDMARKS);

  const toriiGates = makeInstanced(toriiGeo, toriiMat, MAX_LANDMARKS);
  const pagodaBodies = makeInstanced(pagodaBodyGeo, wallMat, MAX_PAGODAS, true);
  const pagodaRoofs = makeInstanced(pagodaRoofGeo, roofMat, MAX_PAGODAS, true);
  const pagodaGlows = makeInstanced(pagodaGlowGeo, windowMat, MAX_PAGODAS);
  const lanternBodies = makeInstanced(lanternBodyGeo, stoneMat, MAX_LANTERNS);
  const lanternCores = makeInstanced(lanternCoreGeo, windowMat, MAX_LANTERNS);

  const lhTowers = makeInstanced(lhTowerGeo, wallMat, MAX_LANDMARKS, true);
  const lhAccents = makeInstanced(lhAccentGeo, lighthouseStripeMat, MAX_LANDMARKS);
  const lhBeacons = makeInstanced(lhBeaconGeo, beaconMat, MAX_LANDMARKS);
  const lhBeams = makeInstanced(lhBeamGeo, lighthouseBeamMat, MAX_LANDMARKS, false, 1);

  const crystalSpires = makeInstanced(crystalGeo, crystalMat, MAX_LANDMARKS * 2, true);
  const monolithArches = makeInstanced(monolithArchGeo, darkStoneMat, MAX_MONOLITHS);
  const monolithRings = makeInstanced(monolithRingGeo, crystalMat, MAX_MONOLITHS, true);
  const obsBases = makeInstanced(obsBaseGeo, darkStoneMat, MAX_OBSERVATORIES);
  const obsDomes = makeInstanced(obsDomeGeo, domeBrassMat, MAX_OBSERVATORIES);
  const obsGlows = makeInstanced(obsGlowGeo, beaconMat, MAX_OBSERVATORIES);

  // Water & coastal models
  const bridgeDecks = makeInstanced(bridgeDeckGeo, woodMat, MAX_BRIDGES);
  const bridgeAccents = makeInstanced(bridgeAccentGeo, beaconMat, MAX_BRIDGES);
  const boatHulls = makeInstanced(boatHullGeo, boatHullMat, MAX_BOATS);
  const boatSails = makeInstanced(boatSailGeo, sailMat, MAX_BOATS, true);
  const lilyPads = makeInstanced(lilyPadGeo, lilyMat, MAX_LILIES);
  const lotusBlooms = makeInstanced(lotusGeo, foliageMat, MAX_LILIES, true);
  const piers = makeInstanced(pierGeo, woodMat, MAX_PIERS);
  const buoyBodies = makeInstanced(buoyBodyGeo, roofMat, MAX_BUOYS, true);
  const buoyBeacons = makeInstanced(buoyBeaconGeo, beaconMat, MAX_BUOYS);

  // Beach, glade & natural details
  const umbrellaPoles = makeInstanced(umbrellaPoleGeo, trunkMat, MAX_UMBRELLAS);
  const umbrellaCanopies = makeInstanced(umbrellaCanopyGeo, roofMat, MAX_UMBRELLAS, true);
  const mushroomStems = makeInstanced(mushroomStemGeo, creamStemMat, MAX_MUSHROOMS);
  const mushroomCaps = makeInstanced(mushroomCapGeo, roofMat, MAX_MUSHROOMS, true);
  const flowers = makeInstanced(flowerGeo, flowerMat, MAX_FLOWERS, true);
  const stones = makeInstanced(rockClusterGeo, stoneMat, MAX_STONES);

  // Live animated & interactive landmark registries
  const activeWindmills = [];
  const activeLighthouses = [];
  const activeBoats = [];
  const activeBuoys = [];
  const activeMonolithRings = [];
  const activeTreeTops = [];
  const activeThreadGates = []; // Arched bridges, Torii gates & Starlight rune arches!
  const activeCloseCallTargets = []; // Windmills, Lighthouses, Pagodas, Observatories!

  // Deterministic per-chunk prop cache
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
    const palmsMats = [];
    const palmsCols = [];
    const treeTops = [];
    const cottageMats = [];
    const cottageWallCols = [];
    const cottageRoofCols = [];
    const millMats = [];
    const millInfos = [];
    const toriiMats = [];
    const pagodaMats = [];
    const pagodaWallCols = [];
    const pagodaRoofCols = [];
    const lanternMats = [];
    const lhMats = [];
    const lhInfos = [];
    const crystalMats = [];
    const crystalCols = [];
    const monolithMats = [];
    const monolithRingInfos = [];
    const obsMats = [];
    const bridgeMats = [];
    const boatInfos = [];
    const boatSailCols = [];
    const lilyMats = [];
    const lotusCols = [];
    const pierMats = [];
    const buoyInfos = [];
    const buoyCols = [];
    const umbrellaMats = [];
    const umbrellaCols = [];
    const mushroomMats = [];
    const mushroomCols = [];
    const flowerMats = [];
    const flowerCols = [];
    const stoneMats = [];
    const threadGates = [];
    const closeCallTargets = [];

    const pushMat = (arr, m) => {
      const e = m.elements;
      for (let k = 0; k < 16; k++) arr.push(e[k]);
    };
    const pushCol = (arr, c) => {
      arr.push(c.r, c.g, c.b);
    };

    // ------------------------------------------------------------------------
    // A. Arched Wooden River Bridges (Cobalt & Sakura river corridors!)
    // ------------------------------------------------------------------------
    const bridgePositions = [];
    const bridgeSampleZ = baseZ + (0.28 + hash2D(cx, cz, 311) * 0.44) * CHUNK_SIZE;
    const rcBridge = getRiverCenterX(bridgeSampleZ);
    if (rcBridge >= baseX + 24 && rcBridge <= baseX + CHUNK_SIZE - 24) {
      sampleBiomeWeights(rcBridge, bridgeSampleZ, _bw);
      if (
        (_bw.dominant === 'cobalt' || _bw.dominant === 'sakura') &&
        hash2D(cx * 13, cz * 29, 312) < 0.72
      ) {
        const halfW = getRiverHalfWidth(bridgeSampleZ);
        const rcPrev = getRiverCenterX(bridgeSampleZ + 10);
        const rcNext = getRiverCenterX(bridgeSampleZ - 10);
        // River flows roughly -Z; bridge local X spans across river perpendicular to flow
        const riverAngle = Math.atan2(rcNext - rcPrev, -20);
        const spanScale = (halfW * 1.48) / 18.0;
        const heightScale = 1.0 + Math.max(0, spanScale - 1.0) * 0.25;

        _pos.set(rcBridge, WATER_LEVEL, bridgeSampleZ);
        _euler.set(0, riverAngle, 0);
        _quat.setFromEuler(_euler);
        _scale.set(spanScale, heightScale, 1.05);
        _mat.compose(_pos, _quat, _scale);
        pushMat(bridgeMats, _mat);
        bridgePositions.push({ x: rcBridge, z: bridgeSampleZ });

        // Register fly-under arch trigger!
        threadGates.push({
          id: `bridge,${cx},${cz}`,
          kind: 'bridge',
          x: rcBridge,
          y: WATER_LEVEL + 5.2 * heightScale,
          z: bridgeSampleZ,
          radius: 9.2,
          maxY: WATER_LEVEL + 10.6 * heightScale,
        });
      }
    }

    // ------------------------------------------------------------------------
    // B. Trees (Pines, Round Crowns & Mint Tropical Curved Palms!)
    // ------------------------------------------------------------------------
    const treeAttempts = 104;
    for (let i = 0; i < treeAttempts; i++) {
      const rx = hash2D(cx * 97 + i, cz * 53 + i, 1);
      const rz = hash2D(cx * 53 + i, cz * 97 + i, 2);
      const wx = baseX + rx * CHUNK_SIZE;
      const wz = baseZ + rz * CHUNK_SIZE;
      const wy = getTerrainHeight(wx, wz);

      if (wy < WATER_LEVEL + 1.0 || wy > 31.0) continue;

      const distRiver = Math.abs(wx - getRiverCenterX(wz));
      if (distRiver < getRiverHalfWidth(wz) + 5.0) continue;

      getTerrainNormal(wx, wz, _normal);
      if (_normal.y < 0.82) continue;

      sampleBiomeWeights(wx, wz, _bw);
      const pal = BIOME_TREE_PALETTES[_bw.dominant];

      // Coastal curved palm trees along sandy Mint Archipelago beaches!
      if (_bw.dominant === 'mint' && wy < WATER_LEVEL + 6.5 && hash2D(cx + i, cz - i, 14) < 0.62) {
        const yaw = hash2D(cx + i, cz + i, 15) * Math.PI * 2;
        const s = 0.88 + hash2D(cx - i, cz, 16) * 0.52;
        _pos.set(wx, wy - 0.3, wz);
        _euler.set(0, yaw, 0);
        _quat.setFromEuler(_euler);
        _scale.set(s, s, s);
        _mat.compose(_pos, _quat, _scale);
        const pCol = PALM_COLORS[Math.floor(hash2D(cx + i, cz + i, 17) * PALM_COLORS.length)];
        pushMat(palmsMats, _mat);
        pushCol(palmsCols, pCol);
        treeTops.push({ x: wx + Math.cos(yaw) * 1.8 * s, y: wy + 7.2 * s, z: wz - Math.sin(yaw) * 1.8 * s, r: 3.1 * s, color: pCol });
        continue;
      }

      if (wy < WATER_LEVEL + 1.4) continue;
      const grove = Math.sin(wx * 0.032) * Math.cos(wz * 0.029);
      if (grove < -0.25 && hash2D(cx, cz, i + 77) > 0.28) continue;

      const yaw = hash2D(cx + i, cz - i, 3) * Math.PI * 2;
      const s = 0.82 + hash2D(cx - i, cz + i, 4) * 0.68;

      const pineChance = _bw.dominant === 'sakura' ? 0.24 : _bw.dominant === 'mint' ? 0.30 : 0.56;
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

    // ------------------------------------------------------------------------
    // C. Detailed Colorful Pop Cottages (with Chimneys & Porches)
    // ------------------------------------------------------------------------
    for (let i = 0; i < 9; i++) {
      const rx = hash2D(cx * 31 + i, cz * 71 + i, 21);
      const rz = hash2D(cx * 71 + i, cz * 31 + i, 22);
      const wx = baseX + 16 + rx * (CHUNK_SIZE - 32);
      const wz = baseZ + 16 + rz * (CHUNK_SIZE - 32);
      const wy = getTerrainHeight(wx, wz);
      if (wy < WATER_LEVEL + 2.2 || wy > 20.0) continue;

      const distRiver = Math.abs(wx - getRiverCenterX(wz));
      if (distRiver < getRiverHalfWidth(wz) + 10.0) continue;

      getTerrainNormal(wx, wz, _normal);
      if (_normal.y < 0.92) continue;

      sampleBiomeWeights(wx, wz, _bw);
      const pal = BIOME_TREE_PALETTES[_bw.dominant];

      const yaw = hash2D(cx + i, cz + i, 23) * Math.PI * 2;
      const s = 0.9 + hash2D(cx - i, cz, 24) * 0.34;

      _pos.set(wx, wy - 0.3, wz);
      _euler.set(0, yaw, 0);
      _quat.setFromEuler(_euler);
      _scale.set(s, s, s);
      _mat.compose(_pos, _quat, _scale);

      pushMat(cottageMats, _mat);
      pushCol(cottageWallCols, pal.walls[Math.floor(hash2D(cx + i, cz, 25) * pal.walls.length)]);
      pushCol(cottageRoofCols, pal.roofs[Math.floor(hash2D(cx, cz + i, 26) * pal.roofs.length)]);
    }

    // ------------------------------------------------------------------------
    // D. Biome-Signature Hero Landmarks (Windmills, Pagodas, Torii, Lighthouses,
    //    Crystal Spires, Floating Rune Monolith Arches, Star Observatories!)
    // ------------------------------------------------------------------------
    let placedWindmill = false;
    let placedPagoda = false;
    let placedLighthouse = false;
    let placedObs = false;
    let placedMonolith = false;

    for (let i = 0; i < 8; i++) {
      const rx = hash2D(cx * 17 + i, cz * 43 + i, 41);
      const rz = hash2D(cx * 43 + i, cz * 17 + i, 42);
      const wx = baseX + 22 + rx * (CHUNK_SIZE - 44);
      const wz = baseZ + 22 + rz * (CHUNK_SIZE - 44);
      const wy = getTerrainHeight(wx, wz);

      sampleBiomeWeights(wx, wz, _bw);
      const dom = _bw.dominant;

      if (dom === 'cobalt' && !placedWindmill) {
        if (wy < 10.0 || wy > 32.0) continue;
        getTerrainNormal(wx, wz, _normal);
        if (_normal.y < 0.89) continue;

        const yaw = hash2D(cx + i, cz, 43) * Math.PI * 2;
        const s = 1.0 + hash2D(cx, cz + i, 44) * 0.25;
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
        closeCallTargets.push({
          id: `mill,${cx},${cz}`,
          x: wx,
          y: wy + 8.5 * s,
          z: wz,
          radius: 13.5 * s,
        });
        placedWindmill = true;
      } else if (dom === 'sakura') {
        if (wy < 5.0 || wy > 30.0) continue;
        getTerrainNormal(wx, wz, _normal);
        if (_normal.y < 0.88) continue;

        const yaw = hash2D(cx + i, cz, 43) * Math.PI * 2;
        if (!placedPagoda && wy > 11.5 && _normal.y > 0.91) {
          const s = 0.95 + hash2D(cx, cz + i, 49) * 0.25;
          _pos.set(wx, wy - 0.5, wz);
          _euler.set(0, yaw, 0);
          _quat.setFromEuler(_euler);
          _scale.set(s, s, s);
          _mat.compose(_pos, _quat, _scale);
          pushMat(pagodaMats, _mat);
          pushCol(pagodaWallCols, BIOME_TREE_PALETTES.sakura.walls[0]);
          pushCol(pagodaRoofCols, BIOME_TREE_PALETTES.sakura.roofs[i % 2]);
          closeCallTargets.push({
            id: `pagoda,${cx},${cz}`,
            x: wx,
            y: wy + 9.0 * s,
            z: wz,
            radius: 14.0 * s,
          });
          placedPagoda = true;
        } else if (toriiMats.length < 32) {
          const s = 1.0 + hash2D(cx, cz + i, 44) * 0.35;
          _pos.set(wx, wy - 0.5, wz);
          _euler.set(0, yaw, 0);
          _quat.setFromEuler(_euler);
          _scale.set(s, s, s);
          _mat.compose(_pos, _quat, _scale);
          pushMat(toriiMats, _mat);
          threadGates.push({
            id: `torii,${cx},${cz},${i}`,
            kind: 'torii',
            x: wx,
            y: wy + 5.6 * s,
            z: wz,
            radius: 5.5 * s,
            maxY: wy + 10.6 * s,
          });
        }
      } else if (dom === 'mint' && !placedLighthouse) {
        if (wy < 2.0 || wy > 22.0) continue;
        getTerrainNormal(wx, wz, _normal);
        if (_normal.y < 0.88) continue;

        const yaw = hash2D(cx + i, cz, 43) * Math.PI * 2;
        const s = 0.98 + hash2D(cx, cz + i, 44) * 0.26;
        _pos.set(wx, wy - 0.4, wz);
        _euler.set(0, yaw, 0);
        _quat.setFromEuler(_euler);
        _scale.set(s, s, s);
        _mat.compose(_pos, _quat, _scale);

        pushMat(lhMats, _mat);
        lhInfos.push({
          x: wx,
          y: wy + 12.6 * s,
          z: wz,
          scale: s,
          phase: hash2D(cx + i, cz, 52) * Math.PI * 2,
          speed: 0.65 + hash2D(cx, cz + i, 53) * 0.35,
        });
        closeCallTargets.push({
          id: `lh,${cx},${cz}`,
          x: wx,
          y: wy + 11.5 * s,
          z: wz,
          radius: 13.5 * s,
        });
        placedLighthouse = true;
      } else if (dom === 'starlight') {
        if (wy < 2.5 || wy > 30.0) continue;
        getTerrainNormal(wx, wz, _normal);
        const yaw = hash2D(cx + i, cz, 43) * Math.PI * 2;

        if (!placedObs && wy > 11.0 && _normal.y > 0.9) {
          const s = 0.95 + hash2D(cx, cz + i, 54) * 0.28;
          _pos.set(wx, wy - 0.5, wz);
          _euler.set(0, yaw, 0);
          _quat.setFromEuler(_euler);
          _scale.set(s, s, s);
          _mat.compose(_pos, _quat, _scale);
          pushMat(obsMats, _mat);
          closeCallTargets.push({
            id: `obs,${cx},${cz}`,
            x: wx,
            y: wy + 8.5 * s,
            z: wz,
            radius: 13.5 * s,
          });
          placedObs = true;
        } else if (!placedMonolith && _normal.y > 0.86) {
          const s = 1.0 + hash2D(cx + i, cz, 55) * 0.26;
          _pos.set(wx, wy - 0.5, wz);
          _euler.set(0, yaw, 0);
          _quat.setFromEuler(_euler);
          _scale.set(s, s, s);
          _mat.compose(_pos, _quat, _scale);
          pushMat(monolithMats, _mat);
          const rCol = CRYSTAL_COLORS[Math.floor(hash2D(cx, cz + i, 56) * CRYSTAL_COLORS.length)];
          monolithRingInfos.push({
            x: wx,
            y: wy + 9.4 * s,
            z: wz,
            yaw,
            scale: s,
            phase: hash2D(cx + i, cz - i, 57) * Math.PI * 2,
            color: rCol,
          });
          threadGates.push({
            id: `monolith,${cx},${cz}`,
            kind: 'monolith',
            x: wx,
            y: wy + 9.4 * s,
            z: wz,
            radius: 6.2 * s,
            maxY: wy + 15.0 * s,
          });
          placedMonolith = true;
        } else {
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
    }

    // ------------------------------------------------------------------------
    // E. Sakura Stone Lanterns (Tōrō) & Giant Toadstool Mushrooms
    // ------------------------------------------------------------------------
    for (let i = 0; i < 16; i++) {
      const rx = hash2D(cx * 37 + i, cz * 59 + i, 71);
      const rz = hash2D(cx * 59 + i, cz * 37 + i, 72);
      const wx = baseX + 12 + rx * (CHUNK_SIZE - 24);
      const wz = baseZ + 12 + rz * (CHUNK_SIZE - 24);
      const wy = getTerrainHeight(wx, wz);
      if (wy < WATER_LEVEL + 1.5 || wy > 25.0) continue;

      getTerrainNormal(wx, wz, _normal);
      if (_normal.y < 0.9) continue;

      sampleBiomeWeights(wx, wz, _bw);
      const dom = _bw.dominant;
      const yaw = hash2D(cx + i, cz + i, 73) * Math.PI * 2;

      if (dom === 'sakura' && i < 10) {
        const s = 0.85 + hash2D(cx - i, cz, 74) * 0.4;
        _pos.set(wx, wy - 0.15, wz);
        _euler.set(0, yaw, 0);
        _quat.setFromEuler(_euler);
        _scale.set(s, s, s);
        _mat.compose(_pos, _quat, _scale);
        pushMat(lanternMats, _mat);
      } else if ((dom === 'cobalt' || dom === 'starlight' || dom === 'sakura') && i >= 6) {
        const pal = BIOME_TREE_PALETTES[dom];
        const s = 0.72 + hash2D(cx + i, cz - i, 75) * 0.65;
        _pos.set(wx, wy - 0.1, wz);
        _euler.set(0, yaw, 0);
        _quat.setFromEuler(_euler);
        _scale.set(s, s, s);
        _mat.compose(_pos, _quat, _scale);
        pushMat(mushroomMats, _mat);
        pushCol(
          mushroomCols,
          pal.mushrooms[Math.floor(hash2D(cx + i, cz, 76) * pal.mushrooms.length)]
        );
      }
    }

    // ------------------------------------------------------------------------
    // F. Origami Paper Sailboats, Floating Lily Pads, Wooden Piers, Buoys & Beach Parasols!
    // ------------------------------------------------------------------------
    // 1) Origami Paper Sailboats bobbing & gliding in rivers and Mint lagoons
    for (let i = 0; i < 10; i++) {
      const rx = hash2D(cx * 41 + i, cz * 67 + i, 91);
      const rz = hash2D(cx * 67 + i, cz * 41 + i, 92);
      const wz = baseZ + 14 + rz * (CHUNK_SIZE - 28);
      sampleBiomeWeights(baseX + rx * CHUNK_SIZE, wz, _bw);

      // In Cobalt/Sakura/Starlight, bias boats toward the river; in Mint, scatter across lagoons!
      let wx;
      if (_bw.dominant === 'mint') {
        wx = baseX + 14 + rx * (CHUNK_SIZE - 28);
      } else {
        if (i >= 4) continue;
        wx = getRiverCenterX(wz) + (rx - 0.5) * getRiverHalfWidth(wz) * 1.1;
        if (wx < baseX + 8 || wx > baseX + CHUNK_SIZE - 8) continue;
      }

      const wy = getTerrainHeight(wx, wz);
      if (wy > WATER_LEVEL - 1.45) continue;

      // Keep clear of bridges
      let nearBridge = false;
      for (let b = 0; b < bridgePositions.length; b++) {
        if (Math.hypot(wx - bridgePositions[b].x, wz - bridgePositions[b].z) < 22) {
          nearBridge = true;
          break;
        }
      }
      if (nearBridge) continue;

      const pal = BIOME_TREE_PALETTES[_bw.dominant];
      const yaw = hash2D(cx + i, cz - i, 93) * Math.PI * 2;
      const s = 0.85 + hash2D(cx - i, cz, 94) * 0.45;
      boatInfos.push({
        x: wx,
        z: wz,
        yaw,
        scale: s,
        phase: hash2D(cx + i, cz + i, 95) * Math.PI * 2,
      });
      pushCol(boatSailCols, pal.sails[Math.floor(hash2D(cx, cz + i, 96) * pal.sails.length)]);
    }

    // 2) Floating Giant Lily Pads & Lotus Blooms along calm shallow coves
    for (let i = 0; i < 24; i++) {
      const rx = hash2D(cx * 29 + i, cz * 73 + i, 111);
      const rz = hash2D(cx * 73 + i, cz * 29 + i, 112);
      const wz = baseZ + 8 + rz * (CHUNK_SIZE - 16);
      const side = hash2D(cx + i, cz, 113) > 0.5 ? 1 : -1;
      const wx =
        _bw.dominant === 'mint'
          ? baseX + 8 + rx * (CHUNK_SIZE - 16)
          : getRiverCenterX(wz) + side * getRiverHalfWidth(wz) * (0.58 + rx * 0.35);

      if (wx < baseX + 6 || wx > baseX + CHUNK_SIZE - 6) continue;
      const wy = getTerrainHeight(wx, wz);
      if (wy > WATER_LEVEL - 0.35 || wy < WATER_LEVEL - 3.2) continue;

      const yaw = hash2D(cx + i, cz - i, 114) * Math.PI * 2;
      const s = 0.72 + hash2D(cx - i, cz + i, 115) * 0.65;
      _pos.set(wx, WATER_LEVEL + 0.04, wz);
      _euler.set(0, yaw, 0);
      _quat.setFromEuler(_euler);
      _scale.set(s, 1.0, s);
      _mat.compose(_pos, _quat, _scale);
      pushMat(lilyMats, _mat);
      pushCol(lotusCols, LOTUS_COLORS[Math.floor(hash2D(cx + i, cz + i, 116) * LOTUS_COLORS.length)]);
    }

    // 3) Wooden Jetties / Piers & Striped Channel Buoys
    for (let i = 0; i < 8; i++) {
      const rx = hash2D(cx * 53 + i, cz * 31 + i, 121);
      const rz = hash2D(cx * 31 + i, cz * 53 + i, 122);
      const wx = baseX + 14 + rx * (CHUNK_SIZE - 28);
      const wz = baseZ + 14 + rz * (CHUNK_SIZE - 28);
      const wy = getTerrainHeight(wx, wz);

      // Piers anchor right on gentle beaches facing downhill into deeper water
      if (wy >= WATER_LEVEL + 0.05 && wy <= WATER_LEVEL + 1.1 && pierMats.length < 32) {
        getTerrainNormal(wx, wz, _normal);
        const slopeLen = Math.hypot(_normal.x, _normal.z);
        if (slopeLen > 0.06 && _normal.y > 0.85) {
          // Point pier outward into water along downhill horizontal normal (+x, +z)
          const yaw = Math.atan2(_normal.x, _normal.z);
          const tipX = wx + Math.sin(yaw) * 8.5;
          const tipZ = wz + Math.cos(yaw) * 8.5;
          if (getTerrainHeight(tipX, tipZ) < WATER_LEVEL - 0.7) {
            _pos.set(wx, WATER_LEVEL + 0.05, wz);
            _euler.set(0, yaw, 0);
            _quat.setFromEuler(_euler);
            _scale.set(1.0, 1.0, 1.0);
            _mat.compose(_pos, _quat, _scale);
            pushMat(pierMats, _mat);
          }
        }
      } else if (wy < WATER_LEVEL - 2.2 && buoyInfos.length < 4) {
        // Bobbing channel buoys in deep water
        buoyInfos.push({
          x: wx,
          z: wz,
          phase: hash2D(cx + i, cz - i, 124) * Math.PI * 2,
        });
        pushCol(buoyCols, i % 2 === 0 ? UMBRELLA_COLORS[3] : UMBRELLA_COLORS[1]);
      }
    }

    // 4) Striped Beach Umbrellas / Parasols on sandy Mint beaches
    for (let i = 0; i < 12; i++) {
      const rx = hash2D(cx * 47 + i, cz * 23 + i, 131);
      const rz = hash2D(cx * 23 + i, cz * 47 + i, 132);
      const wx = baseX + 14 + rx * (CHUNK_SIZE - 28);
      const wz = baseZ + 14 + rz * (CHUNK_SIZE - 28);
      const wy = getTerrainHeight(wx, wz);
      if (wy < WATER_LEVEL + 0.45 || wy > WATER_LEVEL + 2.5) continue;

      sampleBiomeWeights(wx, wz, _bw);
      if (_bw.dominant !== 'mint' && _bw.dominant !== 'cobalt') continue;
      if (_bw.dominant === 'cobalt' && i >= 3) continue;

      getTerrainNormal(wx, wz, _normal);
      if (_normal.y < 0.92) continue;

      const yaw = hash2D(cx + i, cz + i, 133) * Math.PI * 2;
      const s = 0.88 + hash2D(cx - i, cz, 134) * 0.34;
      _pos.set(wx, wy - 0.1, wz);
      _euler.set(0, yaw, 0);
      _quat.setFromEuler(_euler);
      _scale.set(s, s, s);
      _mat.compose(_pos, _quat, _scale);
      pushMat(umbrellaMats, _mat);
      pushCol(umbrellaCols, UMBRELLA_COLORS[Math.floor(hash2D(cx + i, cz, 135) * UMBRELLA_COLORS.length)]);
    }

    // ------------------------------------------------------------------------
    // G. Biome-Tinted Wildflowers & Layered Rock Cairns
    // ------------------------------------------------------------------------
    for (let i = 0; i < 50; i++) {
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

    for (let i = 0; i < 18; i++) {
      const rz = hash2D(cx * 19 + i, cz * 83 + i, 81);
      const wz = baseZ + rz * CHUNK_SIZE;
      const side = hash2D(cx + i, cz, 82) > 0.5 ? 1 : -1;
      const offset = getRiverHalfWidth(wz) * (0.95 + hash2D(cx, cz + i, 83) * 0.55);
      const wx = getRiverCenterX(wz) + side * offset;
      if (wx < baseX || wx > baseX + CHUNK_SIZE) continue;
      const wy = getTerrainHeight(wx, wz);
      if (wy < WATER_LEVEL - 0.4 || wy > WATER_LEVEL + 2.6) continue;

      const s = 0.65 + hash2D(cx + i, cz - i, 84) * 1.15;
      _pos.set(wx, wy - 0.2, wz);
      _euler.set(0, hash2D(cx, cz, 85 + i) * Math.PI * 2, 0);
      _quat.setFromEuler(_euler);
      _scale.set(s, s * 0.82, s);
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
      palmsMats: new Float32Array(palmsMats),
      palmsCols: new Float32Array(palmsCols),
      palmsCount: palmsMats.length / 16,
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
      pagodaMats: new Float32Array(pagodaMats),
      pagodaWallCols: new Float32Array(pagodaWallCols),
      pagodaRoofCols: new Float32Array(pagodaRoofCols),
      pagodaCount: pagodaMats.length / 16,
      lanternMats: new Float32Array(lanternMats),
      lanternCount: lanternMats.length / 16,
      lhMats: new Float32Array(lhMats),
      lhInfos,
      lhCount: lhMats.length / 16,
      crystalMats: new Float32Array(crystalMats),
      crystalCols: new Float32Array(crystalCols),
      crystalCount: crystalMats.length / 16,
      monolithMats: new Float32Array(monolithMats),
      monolithRingInfos,
      monolithCount: monolithMats.length / 16,
      obsMats: new Float32Array(obsMats),
      obsCount: obsMats.length / 16,
      bridgeMats: new Float32Array(bridgeMats),
      bridgeCount: bridgeMats.length / 16,
      boatInfos,
      boatSailCols: new Float32Array(boatSailCols),
      lilyMats: new Float32Array(lilyMats),
      lotusCols: new Float32Array(lotusCols),
      lilyCount: lilyMats.length / 16,
      pierMats: new Float32Array(pierMats),
      pierCount: pierMats.length / 16,
      buoyInfos,
      buoyCols: new Float32Array(buoyCols),
      umbrellaMats: new Float32Array(umbrellaMats),
      umbrellaCols: new Float32Array(umbrellaCols),
      umbrellaCount: umbrellaMats.length / 16,
      mushroomMats: new Float32Array(mushroomMats),
      mushroomCols: new Float32Array(mushroomCols),
      mushroomCount: mushroomMats.length / 16,
      flowerMats: new Float32Array(flowerMats),
      flowerCols: new Float32Array(flowerCols),
      flowerCount: flowerMats.length / 16,
      stoneMats: new Float32Array(stoneMats),
      stoneCount: stoneMats.length / 16,
      threadGates,
      closeCallTargets,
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
    let palmIdx = 0;
    let cottageIdx = 0;
    let millIdx = 0;
    let toriiIdx = 0;
    let pagodaIdx = 0;
    let lanternIdx = 0;
    let lhIdx = 0;
    let crystalIdx = 0;
    let monolithIdx = 0;
    let obsIdx = 0;
    let bridgeIdx = 0;
    let boatIdx = 0;
    let lilyIdx = 0;
    let pierIdx = 0;
    let buoyIdx = 0;
    let umbrellaIdx = 0;
    let mushroomIdx = 0;
    let flowerIdx = 0;
    let stoneIdx = 0;

    activeWindmills.length = 0;
    activeLighthouses.length = 0;
    activeBoats.length = 0;
    activeBuoys.length = 0;
    activeMonolithRings.length = 0;
    activeTreeTops.length = 0;
    activeThreadGates.length = 0;
    activeCloseCallTargets.length = 0;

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

        const pan = copyMats(palmTrunks, cp.palmsMats, cp.palmsCount, palmIdx, MAX_PALMS);
        if (pan > 0) {
          copyMats(palmCrowns, cp.palmsMats, pan, palmIdx, MAX_PALMS);
          copyCols(palmCrowns, cp.palmsCols, pan, palmIdx);
          palmIdx += pan;
        }

        for (let i = 0; i < cp.treeTops.length; i++) activeTreeTops.push(cp.treeTops[i]);
        for (let i = 0; i < cp.threadGates.length; i++) activeThreadGates.push(cp.threadGates[i]);
        for (let i = 0; i < cp.closeCallTargets.length; i++) activeCloseCallTargets.push(cp.closeCallTargets[i]);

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
            activeWindmills.push({ index: millIdx + i, ...cp.millInfos[i] });
          }
          millIdx += mn;
        }

        toriiIdx += copyMats(toriiGates, cp.toriiMats, cp.toriiCount, toriiIdx, MAX_LANDMARKS);

        const pgn = copyMats(pagodaBodies, cp.pagodaMats, cp.pagodaCount, pagodaIdx, MAX_PAGODAS);
        if (pgn > 0) {
          copyMats(pagodaRoofs, cp.pagodaMats, pgn, pagodaIdx, MAX_PAGODAS);
          copyMats(pagodaGlows, cp.pagodaMats, pgn, pagodaIdx, MAX_PAGODAS);
          copyCols(pagodaBodies, cp.pagodaWallCols, pgn, pagodaIdx);
          copyCols(pagodaRoofs, cp.pagodaRoofCols, pgn, pagodaIdx);
          pagodaIdx += pgn;
        }

        const ltn = copyMats(lanternBodies, cp.lanternMats, cp.lanternCount, lanternIdx, MAX_LANTERNS);
        if (ltn > 0) {
          copyMats(lanternCores, cp.lanternMats, ltn, lanternIdx, MAX_LANTERNS);
          lanternIdx += ltn;
        }

        const ln = copyMats(lhTowers, cp.lhMats, cp.lhCount, lhIdx, MAX_LANDMARKS);
        if (ln > 0) {
          copyMats(lhAccents, cp.lhMats, ln, lhIdx, MAX_LANDMARKS);
          copyMats(lhBeacons, cp.lhMats, ln, lhIdx, MAX_LANDMARKS);
          for (let i = 0; i < ln; i++) {
            lhTowers.setColorAt(lhIdx + i, lhWallCol);
            activeLighthouses.push({ index: lhIdx + i, ...cp.lhInfos[i] });
          }
          lhIdx += ln;
        }

        const crn = copyMats(crystalSpires, cp.crystalMats, cp.crystalCount, crystalIdx, MAX_LANDMARKS * 2);
        if (crn > 0) {
          copyCols(crystalSpires, cp.crystalCols, crn, crystalIdx);
          crystalIdx += crn;
        }

        const mon = copyMats(monolithArches, cp.monolithMats, cp.monolithCount, monolithIdx, MAX_MONOLITHS);
        if (mon > 0) {
          for (let i = 0; i < mon; i++) {
            const info = cp.monolithRingInfos[i];
            monolithRings.setColorAt(monolithIdx + i, info.color);
            activeMonolithRings.push({ index: monolithIdx + i, ...info });
          }
          monolithIdx += mon;
        }

        const obn = copyMats(obsBases, cp.obsMats, cp.obsCount, obsIdx, MAX_OBSERVATORIES);
        if (obn > 0) {
          copyMats(obsDomes, cp.obsMats, obn, obsIdx, MAX_OBSERVATORIES);
          copyMats(obsGlows, cp.obsMats, obn, obsIdx, MAX_OBSERVATORIES);
          obsIdx += obn;
        }

        const brn = copyMats(bridgeDecks, cp.bridgeMats, cp.bridgeCount, bridgeIdx, MAX_BRIDGES);
        if (brn > 0) {
          copyMats(bridgeAccents, cp.bridgeMats, brn, bridgeIdx, MAX_BRIDGES);
          bridgeIdx += brn;
        }

        const bCount = Math.min(cp.boatInfos.length, MAX_BOATS - boatIdx);
        if (bCount > 0) {
          copyCols(boatSails, cp.boatSailCols, bCount, boatIdx);
          for (let i = 0; i < bCount; i++) {
            activeBoats.push({ index: boatIdx + i, ...cp.boatInfos[i] });
          }
          boatIdx += bCount;
        }

        const lln = copyMats(lilyPads, cp.lilyMats, cp.lilyCount, lilyIdx, MAX_LILIES);
        if (lln > 0) {
          copyMats(lotusBlooms, cp.lilyMats, lln, lilyIdx, MAX_LILIES);
          copyCols(lotusBlooms, cp.lotusCols, lln, lilyIdx);
          lilyIdx += lln;
        }

        pierIdx += copyMats(piers, cp.pierMats, cp.pierCount, pierIdx, MAX_PIERS);

        const buCount = Math.min(cp.buoyInfos.length, MAX_BUOYS - buoyIdx);
        if (buCount > 0) {
          copyCols(buoyBodies, cp.buoyCols, buCount, buoyIdx);
          for (let i = 0; i < buCount; i++) {
            activeBuoys.push({ index: buoyIdx + i, ...cp.buoyInfos[i] });
          }
          buoyIdx += buCount;
        }

        const umn = copyMats(umbrellaPoles, cp.umbrellaMats, cp.umbrellaCount, umbrellaIdx, MAX_UMBRELLAS);
        if (umn > 0) {
          copyMats(umbrellaCanopies, cp.umbrellaMats, umn, umbrellaIdx, MAX_UMBRELLAS);
          copyCols(umbrellaCanopies, cp.umbrellaCols, umn, umbrellaIdx);
          umbrellaIdx += umn;
        }

        const mshn = copyMats(mushroomStems, cp.mushroomMats, cp.mushroomCount, mushroomIdx, MAX_MUSHROOMS);
        if (mshn > 0) {
          copyMats(mushroomCaps, cp.mushroomMats, mshn, mushroomIdx, MAX_MUSHROOMS);
          copyCols(mushroomCaps, cp.mushroomCols, mshn, mushroomIdx);
          mushroomIdx += mshn;
        }

        const fn = copyMats(flowers, cp.flowerMats, cp.flowerCount, flowerIdx, MAX_FLOWERS);
        if (fn > 0) {
          copyCols(flowers, cp.flowerCols, fn, flowerIdx);
          flowerIdx += fn;
        }

        stoneIdx += copyMats(stones, cp.stoneMats, cp.stoneCount, stoneIdx, MAX_STONES);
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
    finalize(palmTrunks, palmIdx);
    finalize(palmCrowns, palmIdx, true);
    finalize(cottageWalls, cottageIdx, true);
    finalize(cottageRoofs, cottageIdx, true);
    finalize(cottageWins, cottageIdx);
    finalize(millTowers, millIdx, true);
    finalize(millCaps, millIdx, true);
    millBlades.count = millIdx;
    finalize(toriiGates, toriiIdx);
    finalize(pagodaBodies, pagodaIdx, true);
    finalize(pagodaRoofs, pagodaIdx, true);
    finalize(pagodaGlows, pagodaIdx);
    finalize(lanternBodies, lanternIdx);
    finalize(lanternCores, lanternIdx);
    finalize(lhTowers, lhIdx, true);
    finalize(lhAccents, lhIdx);
    finalize(lhBeacons, lhIdx);
    lhBeams.count = lhIdx;
    finalize(crystalSpires, crystalIdx, true);
    finalize(monolithArches, monolithIdx);
    monolithRings.count = monolithIdx;
    if (monolithRings.instanceColor) monolithRings.instanceColor.needsUpdate = true;
    finalize(obsBases, obsIdx);
    finalize(obsDomes, obsIdx);
    finalize(obsGlows, obsIdx);
    finalize(bridgeDecks, bridgeIdx);
    finalize(bridgeAccents, bridgeIdx);
    boatHulls.count = boatIdx;
    boatSails.count = boatIdx;
    if (boatSails.instanceColor) boatSails.instanceColor.needsUpdate = true;
    finalize(lilyPads, lilyIdx);
    finalize(lotusBlooms, lilyIdx, true);
    finalize(piers, pierIdx);
    buoyBodies.count = buoyIdx;
    buoyBeacons.count = buoyIdx;
    if (buoyBodies.instanceColor) buoyBodies.instanceColor.needsUpdate = true;
    finalize(umbrellaPoles, umbrellaIdx);
    finalize(umbrellaCanopies, umbrellaIdx, true);
    finalize(mushroomStems, mushroomIdx);
    finalize(mushroomCaps, mushroomIdx, true);
    finalize(flowers, flowerIdx, true);
    finalize(stones, stoneIdx);
  }

  function updateChunksAround(playerPos) {
    const cx = Math.round(playerPos.x / CHUNK_SIZE);
    const cz = Math.round(playerPos.z / CHUNK_SIZE);

    if (cx === currentCenterCX && cz === currentCenterCZ) return;
    currentCenterCX = cx;
    currentCenterCZ = cz;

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
    water.rebuildBathymetry(cx, cz);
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

  function update(dt, elapsedTime, playerPos, currentAtmo, planeState = null) {
    updateChunksAround(playerPos);
    water.update(dt, currentAtmo, planeState);

    windowMat.uniforms.uEmissive.value.copy(currentAtmo.windowGlow);
    windowMat.uniforms.uEmissiveIntensity.value = currentAtmo.windowEmissive;

    // 1. Spin hilltop windmill sails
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

    // 2. Sweep Mint Archipelago lighthouse golden light beams
    if (activeLighthouses.length > 0) {
      for (let i = 0; i < activeLighthouses.length; i++) {
        const lh = activeLighthouses[i];
        _pos.set(lh.x, lh.y, lh.z);
        _euler.set(0.08, elapsedTime * lh.speed + lh.phase, 0, 'YXZ');
        _quat.setFromEuler(_euler);
        _scale.set(lh.scale, lh.scale, lh.scale);
        _mat.compose(_pos, _quat, _scale);
        lhBeams.setMatrixAt(lh.index, _mat);
      }
      lhBeams.instanceMatrix.needsUpdate = true;
    }

    // 3. Gently bob & rock origami paper sailboats on the water waves
    if (activeBoats.length > 0) {
      for (let i = 0; i < activeBoats.length; i++) {
        const b = activeBoats[i];
        const bob = Math.sin(elapsedTime * 1.65 + b.phase) * 0.18;
        const pitch = Math.sin(elapsedTime * 1.45 + b.phase * 1.3) * 0.065;
        const roll = Math.cos(elapsedTime * 1.25 + b.phase * 0.9) * 0.085;
        const drift = Math.sin(elapsedTime * 0.35 + b.phase) * 2.2;
        _pos.set(
          b.x + Math.sin(b.yaw) * drift,
          WATER_LEVEL + bob,
          b.z + Math.cos(b.yaw) * drift
        );
        _euler.set(pitch, b.yaw, roll, 'YXZ');
        _quat.setFromEuler(_euler);
        _scale.setScalar(b.scale);
        _mat.compose(_pos, _quat, _scale);
        boatHulls.setMatrixAt(b.index, _mat);
        boatSails.setMatrixAt(b.index, _mat);
      }
      boatHulls.instanceMatrix.needsUpdate = true;
      boatSails.instanceMatrix.needsUpdate = true;
    }

    // 4. Bob channel buoys
    if (activeBuoys.length > 0) {
      for (let i = 0; i < activeBuoys.length; i++) {
        const bu = activeBuoys[i];
        const bob = Math.sin(elapsedTime * 2.1 + bu.phase) * 0.22;
        const tiltX = Math.sin(elapsedTime * 1.7 + bu.phase) * 0.14;
        const tiltZ = Math.cos(elapsedTime * 1.5 + bu.phase * 1.2) * 0.14;
        _pos.set(bu.x, WATER_LEVEL + bob, bu.z);
        _euler.set(tiltX, bu.phase, tiltZ, 'YXZ');
        _quat.setFromEuler(_euler);
        _scale.setScalar(1.0);
        _mat.compose(_pos, _quat, _scale);
        buoyBodies.setMatrixAt(bu.index, _mat);
        buoyBeacons.setMatrixAt(bu.index, _mat);
      }
      buoyBodies.instanceMatrix.needsUpdate = true;
      buoyBeacons.instanceMatrix.needsUpdate = true;
    }

    // 5. Spin & levitate Starlight monolith energy rings
    if (activeMonolithRings.length > 0) {
      for (let i = 0; i < activeMonolithRings.length; i++) {
        const mr = activeMonolithRings[i];
        const bob = Math.sin(elapsedTime * 1.8 + mr.phase) * 0.75;
        _pos.set(mr.x, mr.y + bob, mr.z);
        _euler.set(
          Math.sin(elapsedTime * 0.9 + mr.phase) * 0.16,
          mr.yaw + elapsedTime * 0.45,
          elapsedTime * 0.85 + mr.phase,
          'YXZ'
        );
        _quat.setFromEuler(_euler);
        _scale.setScalar(mr.scale);
        _mat.compose(_pos, _quat, _scale);
        monolithRings.setMatrixAt(mr.index, _mat);
      }
      monolithRings.instanceMatrix.needsUpdate = true;
    }
  }

  function dispose() {
    chunkPropCache.clear();
    chunks.forEach((c) => c.mesh.geometry.dispose());
    outerSkirt.mesh.geometry.dispose();
    terrainMat.dispose();
    water.dispose();
    [
      pineTrunkGeo,
      pineFoliageGeo,
      roundTrunkGeo,
      roundCrownGeo,
      palmTrunkGeo,
      palmCrownGeo,
      cottageWallGeo,
      cottageRoofGeo,
      cottageWinGeo,
      millTowerGeo,
      millCapGeo,
      millBladesGeo,
      toriiGeo,
      pagodaBodyGeo,
      pagodaRoofGeo,
      pagodaGlowGeo,
      lanternBodyGeo,
      lanternCoreGeo,
      lhTowerGeo,
      lhAccentGeo,
      lhBeaconGeo,
      lhBeamGeo,
      crystalGeo,
      monolithArchGeo,
      monolithRingGeo,
      obsBaseGeo,
      obsDomeGeo,
      obsGlowGeo,
      bridgeDeckGeo,
      bridgeAccentGeo,
      boatHullGeo,
      boatSailGeo,
      lilyPadGeo,
      lotusGeo,
      pierGeo,
      buoyBodyGeo,
      buoyBeaconGeo,
      umbrellaPoleGeo,
      umbrellaCanopyGeo,
      mushroomStemGeo,
      mushroomCapGeo,
      rockClusterGeo,
      flowerGeo,
    ].forEach((g) => g.dispose());
    [
      trunkMat,
      woodMat,
      foliageMat,
      wallMat,
      roofMat,
      windowMat,
      sailMat,
      boatHullMat,
      toriiMat,
      lighthouseStripeMat,
      beaconMat,
      crystalMat,
      stoneMat,
      darkStoneMat,
      domeBrassMat,
      lilyMat,
      creamStemMat,
      flowerMat,
      lighthouseBeamMat,
    ].forEach((m) => m.dispose());
  }

  return {
    update,
    forceRebuild,
    spawnWaterRipple: water.spawnRipple,
    dispose,
    activeTreeTops,
    activeThreadGates,
    activeCloseCallTargets,
  };
}
