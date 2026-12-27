import * as THREE from 'three';
import { createCelMaterial } from './shaders/celMaterial.js';
import { mergeGeometriesWithShade } from './props3d.js';
import { WATER_LEVEL, getTerrainHeight } from './terrainMath.js';

const BALLOON_COUNT = 12;
const BALLOON_SPAN = 500;
const ISLAND_COUNT = 8;
const ISLAND_SPAN = 560;
const FLOCK_COUNT = 6;
const BIRDS_PER_FLOCK = 6;
const TOTAL_BIRDS = FLOCK_COUNT * BIRDS_PER_FLOCK;
const FLOCK_SPAN = 420;

const _mat = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _tmpCol = new THREE.Color();

const BALLOON_PALETTES = [
  new THREE.Color('#ff4fa6'),
  new THREE.Color('#62e3ff'),
  new THREE.Color('#ffd23a'),
  new THREE.Color('#1f63f2'),
  new THREE.Color('#ff7347'),
  new THREE.Color('#42f59b'),
];

const BIRD_COLORS = [
  new THREE.Color('#fffdf6'),
  new THREE.Color('#62e3ff'),
  new THREE.Color('#ff85b3'),
  new THREE.Color('#ffd23a'),
];

const ISLAND_BIOME_PALETTES = {
  cobalt: {
    top: new THREE.Color('#5ce085'),
    rock: new THREE.Color('#8e94e8'),
    foliage: new THREE.Color('#ffd23a'),
  },
  sakura: {
    top: new THREE.Color('#ff9ebb'),
    rock: new THREE.Color('#c76ab8'),
    foliage: new THREE.Color('#ff4fa6'),
  },
  mint: {
    top: new THREE.Color('#4be3b5'),
    rock: new THREE.Color('#6ac2db'),
    foliage: new THREE.Color('#ffe047'),
  },
  starlight: {
    top: new THREE.Color('#5338b8'),
    rock: new THREE.Color('#302070'),
    foliage: new THREE.Color('#62e3ff'),
  },
};

function seededHash(n) {
  let x = Math.imul(n, 374761393) + 668265263;
  x = (x ^ (x >>> 13)) | 0;
  x = Math.imul(x, 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function wrapCoord(val, center, span) {
  const half = span * 0.5;
  let d = val - center;
  while (d > half) d -= span;
  while (d < -half) d += span;
  return center + d;
}

// ============================================================================
// 1. MULTI-GORE STRIPED HOT AIR BALLOON GEOMETRY
// ============================================================================

function createBalloonEnvelopeGeo() {
  // Bottom-to-top profile so Three.js LatheGeometry generates crisp OUTWARD-facing normals!
  const profile = [
    new THREE.Vector2(0.95, 1.65),
    new THREE.Vector2(1.18, 1.95),
    new THREE.Vector2(2.02, 2.9),
    new THREE.Vector2(3.05, 4.4),
    new THREE.Vector2(3.62, 6.0),
    new THREE.Vector2(3.55, 7.6),
    new THREE.Vector2(2.75, 9.2),
    new THREE.Vector2(1.45, 10.2),
    new THREE.Vector2(0.01, 10.6),
  ];
  const raw = new THREE.LatheGeometry(profile, 12);
  const ni = raw.toNonIndexed();
  raw.dispose();
  ni.computeVertexNormals();

  // Bake crisp comic alternating gore stripes + bright sunlit equatorial band into vertex colors!
  const posAttr = ni.attributes.position;
  const count = posAttr.count;
  const cols = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 3) {
    const cx = (posAttr.getX(i) + posAttr.getX(i + 1) + posAttr.getX(i + 2)) / 3;
    const cy = (posAttr.getY(i) + posAttr.getY(i + 1) + posAttr.getY(i + 2)) / 3;
    const cz = (posAttr.getZ(i) + posAttr.getZ(i + 1) + posAttr.getZ(i + 2)) / 3;
    const gore = Math.floor(((Math.atan2(cz, cx) + Math.PI) / (Math.PI * 2)) * 12) & 1;
    const isBand = cy > 5.4 && cy < 7.2;
    const r = isBand ? 1.28 : gore === 0 ? 1.08 : 0.78;
    const g = isBand ? 1.26 : gore === 0 ? 1.08 : 0.84;
    const b = isBand ? 1.22 : gore === 0 ? 1.08 : 0.96;
    for (let k = 0; k < 3; k++) {
      cols[(i + k) * 3] = r;
      cols[(i + k) * 3 + 1] = g;
      cols[(i + k) * 3 + 2] = b;
    }
  }
  ni.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return ni;
}

function createBalloonBasketGeo() {
  const parts = [];
  // Wicker gondola basket
  const basket = new THREE.BoxGeometry(1.7, 1.35, 1.7);
  basket.translate(0, -0.55, 0);
  parts.push({ geo: basket, shade: 0.92 });

  // Basket rim lip
  const rim = new THREE.BoxGeometry(1.9, 0.24, 1.9);
  rim.translate(0, 0.12, 0);
  parts.push({ geo: rim, shade: 1.08 });

  // 4 suspension ropes connecting basket to balloon skirt
  for (const sx of [-0.75, 0.75]) {
    for (const sz of [-0.75, 0.75]) {
      const rope = new THREE.CylinderGeometry(0.05, 0.05, 1.75, 4);
      rope.translate(sx, 0.95, sz);
      parts.push({ geo: rope, shade: 0.75 });
    }
  }
  return mergeGeometriesWithShade(parts, true);
}

function createBalloonBurnerGeo() {
  const flame = new THREE.OctahedronGeometry(0.52, 0);
  flame.scale(0.85, 1.25, 0.85);
  flame.translate(0, 1.45, 0);
  return flame;
}

// ============================================================================
// 2. FLAPPING ORIGAMI PAPER BIRDS (Single-Draw-Call Vertex Shader Flap!)
// ============================================================================

function createOrigamiBirdGeo() {
  // Forward is -Z, wings along ±X. Vertex attribute aWingWeight = |x| weight for smooth GPU wing flap!
  const verts = [
    // Left inner wing
    0.0, 0.05, -0.85,   -0.95, 0.16, 0.15,   0.0, 0.0, 0.35,
    // Left outer swept wingtip
    -0.95, 0.16, 0.15,  -1.65, 0.05, 0.55,   -0.35, 0.02, 0.42,
    // Right inner wing
    0.0, 0.05, -0.85,   0.0, 0.0, 0.35,      0.95, 0.16, 0.15,
    // Right outer swept wingtip
    0.95, 0.16, 0.15,   0.35, 0.02, 0.42,    1.65, 0.05, 0.55,
    // Origami pointed beak / neck crest
    0.0, 0.05, -0.85,   -0.14, 0.02, -0.35,  0.0, 0.24, -1.25,
    0.0, 0.05, -0.85,   0.0, 0.24, -1.25,    0.14, 0.02, -0.35,
    // Forked origami tail fan
    0.0, 0.0, 0.35,     -0.36, 0.18, 1.05,   0.0, 0.08, 0.72,
    0.0, 0.0, 0.35,     0.0, 0.08, 0.72,     0.36, 0.18, 1.05,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  return geo;
}

const BIRD_VERTEX_SHADER = /* glsl */ `
  attribute float aFlapPhase;
  uniform float uTime;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vColorMix;

  void main() {
    vec3 baseCol = vec3(1.0);
    #ifdef USE_INSTANCING_COLOR
      baseCol *= instanceColor.rgb;
    #endif
    vColorMix = baseCol;

    float wingWeight = smoothstep(0.18, 1.55, abs(position.x));
    float flap = sin(uTime * 7.2 + aFlapPhase) * 0.62 * wingWeight;

    vec3 localPos = position;
    localPos.y += flap;
    localPos.x *= 1.0 - abs(flap) * 0.16;

    vec4 worldPos = modelMatrix * instanceMatrix * vec4(localPos, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const BIRD_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uShadowTint;
  uniform vec3 uRimCyan;
  uniform vec3 uRimPink;
  uniform vec3 uHorizonFogColor;
  uniform float uFogDensity;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vColorMix;

  void main() {
    vec3 toCam = cameraPosition - vWorldPos;
    float horizDist = length(toCam.xz);
    if (horizDist > 215.0) discard;

    float dist = length(toCam);
    vec3 V = toCam / max(dist, 0.0001);
    vec3 N = normalize(vWorldNormal);
    if (!gl_FrontFacing) N = -N;

    float ndl = dot(N, uSunDir);
    float band = smoothstep(-0.08, 0.25, ndl);
    vec3 col = mix(vColorMix * uShadowTint * 1.25, vColorMix * uSunColor * 1.06, band);

    float fres = pow(1.0 - max(dot(N, V), 0.0), 2.5);
    col += mix(uRimPink, uRimCyan, 0.5) * smoothstep(0.35, 0.72, fres) * 0.42;

    float expFog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
    float veil = smoothstep(145.0, 215.0, horizDist);
    col = mix(col, uHorizonFogColor, clamp(max(expFog, veil), 0.0, 1.0));

    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

// ============================================================================
// 3. FLOATING MINI SKY-ISLANDS (Hovering near the Cloud Deck!)
// ============================================================================

function createSkyIslandRockGeo() {
  const parts = [];
  // Sculpted inverted rocky spire underside
  const mainSpire = new THREE.ConeGeometry(6.8, 12.0, 7);
  mainSpire.rotateX(Math.PI);
  mainSpire.translate(0, -6.0, 0);
  parts.push({ geo: mainSpire, shade: 0.94 });

  // Secondary jutting side rock shard
  const sideRock = new THREE.ConeGeometry(3.2, 6.8, 6);
  sideRock.rotateX(Math.PI);
  sideRock.rotateZ(0.22);
  sideRock.translate(4.6, -4.6, 1.8);
  parts.push({ geo: sideRock, shade: 0.84 });

  // Floating orbital mini boulders hanging beneath the spire
  const pebble1 = new THREE.DodecahedronGeometry(1.15, 0);
  pebble1.translate(-3.4, -10.2, 2.2);
  parts.push({ geo: pebble1, shade: 1.02 });

  const pebble2 = new THREE.DodecahedronGeometry(0.85, 0);
  pebble2.translate(2.8, -12.6, -1.9);
  parts.push({ geo: pebble2, shade: 0.9 });

  return mergeGeometriesWithShade(parts, true);
}

function createSkyIslandTopGeo() {
  const parts = [];
  // Plump meadow turf cap
  const turf = new THREE.CylinderGeometry(7.2, 6.7, 1.5, 7);
  turf.translate(0, 0.6, 0);
  parts.push({ geo: turf, shade: 1.02 });

  const mound = new THREE.CylinderGeometry(4.6, 5.8, 0.9, 7);
  mound.translate(-0.8, 1.55, 0.4);
  parts.push({ geo: mound, shade: 1.08 });

  return mergeGeometriesWithShade(parts, true);
}

function createSkyIslandTreeGeo() {
  const parts = [];
  // Charming twin stylized trees + tiny floating shard atop the sky-island!
  const crown1 = new THREE.IcosahedronGeometry(2.8, 1);
  crown1.translate(-1.2, 5.4, 0.2);
  parts.push({ geo: crown1, shade: 1.05 });

  const crown2 = new THREE.ConeGeometry(1.9, 4.8, 7);
  crown2.translate(2.4, 4.4, -1.3);
  parts.push({ geo: crown2, shade: 0.95 });

  const bush = new THREE.DodecahedronGeometry(1.3, 0);
  bush.translate(0.9, 2.4, 2.1);
  parts.push({ geo: bush, shade: 1.12 });

  return mergeGeometriesWithShade(parts, true);
}

function createSkyIslandTrunkGeo() {
  const parts = [];
  const t1 = new THREE.CylinderGeometry(0.32, 0.48, 3.2, 6);
  t1.translate(-1.2, 2.8, 0.2);
  parts.push({ geo: t1, shade: 0.95 });

  const t2 = new THREE.CylinderGeometry(0.24, 0.36, 2.4, 6);
  t2.translate(2.4, 2.2, -1.3);
  parts.push({ geo: t2, shade: 0.9 });

  return mergeGeometriesWithShade(parts, true);
}

/**
 * Living 3D Sky Ecosystem wrapping seamlessly around the player:
 * - Multi-gore striped Hot Air Balloons drifting gently through the air
 * - Flapping Origami Paper Bird Flocks (GPU vertex-animated in a single draw call)
 * - Magical Floating Mini Sky-Islands hovering near the Cloud Sea Deck
 */
export function createSkyLifeSystem(scene, sharedUniforms) {
  const group = new THREE.Group();
  scene.add(group);

  // 1. Hot Air Balloons
  const balloonEnvGeo = createBalloonEnvelopeGeo();
  const balloonBasketGeo = createBalloonBasketGeo();
  const balloonBurnerGeo = createBalloonBurnerGeo();

  const balloonEnvMat = createCelMaterial(sharedUniforms, {
    color: '#ffffff',
    emissive: '#ff9d52',
    emissiveIntensity: 0.28,
    vertexColors: true,
    rimStrength: 0.68,
    specularStrength: 0.28,
    halftoneScale: 5.5,
    halftoneAmount: 0.26,
    propFade: true,
  });
  const balloonBasketMat = createCelMaterial(sharedUniforms, {
    color: '#b87246',
    vertexColors: true,
    rimStrength: 0.22,
    halftoneScale: 6.0,
    halftoneAmount: 0.32,
    propFade: true,
  });
  const balloonBurnerMat = createCelMaterial(sharedUniforms, {
    color: '#ffd23a',
    emissive: '#ff8533',
    emissiveIntensity: 1.5,
    rimStrength: 0.2,
    halftoneAmount: 0.0,
    propFade: true,
  });

  const balloonEnvs = new THREE.InstancedMesh(balloonEnvGeo, balloonEnvMat, BALLOON_COUNT);
  const balloonBaskets = new THREE.InstancedMesh(balloonBasketGeo, balloonBasketMat, BALLOON_COUNT);
  const balloonBurners = new THREE.InstancedMesh(balloonBurnerGeo, balloonBurnerMat, BALLOON_COUNT);
  balloonEnvs.frustumCulled = false;
  balloonBaskets.frustumCulled = false;
  balloonBurners.frustumCulled = false;
  group.add(balloonEnvs, balloonBaskets, balloonBurners);

  const balloons = [];
  for (let i = 0; i < BALLOON_COUNT; i++) {
    const col = BALLOON_PALETTES[i % BALLOON_PALETTES.length];
    balloonEnvs.setColorAt(i, col);
    balloons.push({
      id: `balloon,${i}`,
      x: (seededHash(i * 17 + 3) - 0.5) * BALLOON_SPAN,
      z: (seededHash(i * 31 + 7) - 0.5) * BALLOON_SPAN,
      baseY: 36 + seededHash(i * 43 + 11) * 52,
      worldY: 50,
      scale: 0.92 + seededHash(i * 59 + 13) * 0.55,
      driftX: (seededHash(i * 71 + 5) - 0.5) * 2.2,
      driftZ: -1.2 - seededHash(i * 83 + 9) * 1.8,
      phase: seededHash(i * 97 + 19) * Math.PI * 2,
      yaw: seededHash(i * 101 + 2) * Math.PI * 2,
    });
  }
  if (balloonEnvs.instanceColor) balloonEnvs.instanceColor.needsUpdate = true;

  // 2. Flapping Origami Paper Bird Flocks
  const birdGeo = createOrigamiBirdGeo();
  const flapPhases = new Float32Array(TOTAL_BIRDS);
  for (let i = 0; i < TOTAL_BIRDS; i++) {
    flapPhases[i] = seededHash(i * 43 + 17) * Math.PI * 2;
  }
  birdGeo.setAttribute('aFlapPhase', new THREE.InstancedBufferAttribute(flapPhases, 1));
  const birdMat = new THREE.ShaderMaterial({
    vertexShader: BIRD_VERTEX_SHADER,
    fragmentShader: BIRD_FRAGMENT_SHADER,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uSunDir: sharedUniforms.uSunDir,
      uSunColor: sharedUniforms.uSunColor,
      uShadowTint: sharedUniforms.uShadowTint,
      uRimCyan: sharedUniforms.uRimCyan,
      uRimPink: sharedUniforms.uRimPink,
      uHorizonFogColor: sharedUniforms.uHorizonFogColor,
      uFogDensity: sharedUniforms.uFogDensity,
    },
    side: THREE.DoubleSide,
  });
  const birdsMesh = new THREE.InstancedMesh(birdGeo, birdMat, TOTAL_BIRDS);
  birdsMesh.frustumCulled = false;
  group.add(birdsMesh);

  const flocks = [];
  for (let f = 0; f < FLOCK_COUNT; f++) {
    flocks.push({
      id: `flock,${f}`,
      cx: (seededHash(f * 37 + 101) - 0.5) * FLOCK_SPAN,
      cz: (seededHash(f * 53 + 203) - 0.5) * FLOCK_SPAN,
      baseY: 26 + seededHash(f * 67 + 307) * 44,
      worldX: 0,
      worldY: 36,
      worldZ: 0,
      orbitRadius: 24 + seededHash(f * 79 + 409) * 32,
      orbitSpeed: (0.22 + seededHash(f * 89 + 503) * 0.16) * (f % 2 === 0 ? 1 : -1),
      phase: seededHash(f * 113 + 601) * Math.PI * 2,
    });
    for (let b = 0; b < BIRDS_PER_FLOCK; b++) {
      const idx = f * BIRDS_PER_FLOCK + b;
      birdsMesh.setColorAt(idx, BIRD_COLORS[(f + b) % BIRD_COLORS.length]);
    }
  }
  if (birdsMesh.instanceColor) birdsMesh.instanceColor.needsUpdate = true;

  // 3. Magical Floating Mini Sky-Islands
  const islandRockGeo = createSkyIslandRockGeo();
  const islandTopGeo = createSkyIslandTopGeo();
  const islandTreeGeo = createSkyIslandTreeGeo();
  const islandTrunkGeo = createSkyIslandTrunkGeo();

  const islandRockMat = createCelMaterial(sharedUniforms, {
    color: '#8e94e8',
    vertexColors: true,
    rimStrength: 0.34,
    halftoneScale: 6.5,
    halftoneAmount: 0.42,
    propFade: true,
  });
  const islandTopMat = createCelMaterial(sharedUniforms, {
    color: '#5ce085',
    vertexColors: true,
    rimStrength: 0.28,
    halftoneScale: 6.0,
    halftoneAmount: 0.38,
    propFade: true,
  });
  const islandTreeMat = createCelMaterial(sharedUniforms, {
    color: '#ffd23a',
    vertexColors: true,
    rimStrength: 0.44,
    halftoneScale: 5.5,
    halftoneAmount: 0.4,
    propFade: true,
  });
  const islandTrunkMat = createCelMaterial(sharedUniforms, {
    color: '#784e5e',
    vertexColors: true,
    rimStrength: 0.2,
    halftoneScale: 6.0,
    halftoneAmount: 0.32,
    propFade: true,
  });

  const islandRocks = new THREE.InstancedMesh(islandRockGeo, islandRockMat, ISLAND_COUNT);
  const islandTops = new THREE.InstancedMesh(islandTopGeo, islandTopMat, ISLAND_COUNT);
  const islandTrees = new THREE.InstancedMesh(islandTreeGeo, islandTreeMat, ISLAND_COUNT);
  const islandTrunks = new THREE.InstancedMesh(islandTrunkGeo, islandTrunkMat, ISLAND_COUNT);
  islandRocks.frustumCulled = false;
  islandTops.frustumCulled = false;
  islandTrees.frustumCulled = false;
  islandTrunks.frustumCulled = false;
  group.add(islandRocks, islandTops, islandTrees, islandTrunks);

  const islands = [];
  for (let i = 0; i < ISLAND_COUNT; i++) {
    islands.push({
      x: (seededHash(i * 41 + 701) - 0.5) * ISLAND_SPAN,
      z: (seededHash(i * 61 + 809) - 0.5) * ISLAND_SPAN,
      baseY: 58 + seededHash(i * 73 + 907) * 58,
      scale: 0.85 + seededHash(i * 89 + 1009) * 0.65,
      yaw: seededHash(i * 107 + 1103) * Math.PI * 2,
      phase: seededHash(i * 127 + 1201) * Math.PI * 2,
    });
  }

  function update(dt, elapsedTime, playerPos, biomeId = 'cobalt') {
    const px = playerPos.x;
    const pz = playerPos.z;

    // Tint floating sky-islands smoothly to match current biome palette
    const pal = ISLAND_BIOME_PALETTES[biomeId] || ISLAND_BIOME_PALETTES.cobalt;
    const tintAlpha = 1 - Math.exp(-3.0 * dt);
    islandTopMat.uniforms.uBaseColor.value.lerp(pal.top, tintAlpha);
    islandRockMat.uniforms.uBaseColor.value.lerp(pal.rock, tintAlpha);
    islandTreeMat.uniforms.uBaseColor.value.lerp(pal.foliage, tintAlpha);

    // 1. Update drifting Hot Air Balloons
    for (let i = 0; i < BALLOON_COUNT; i++) {
      const b = balloons[i];
      b.x = wrapCoord(b.x + b.driftX * dt, px, BALLOON_SPAN);
      b.z = wrapCoord(b.z + b.driftZ * dt, pz, BALLOON_SPAN);
      const groundY = Math.max(WATER_LEVEL, getTerrainHeight(b.x, b.z));
      const bob = Math.sin(elapsedTime * 0.65 + b.phase) * 3.2;
      b.worldY = Math.max(groundY + 18.0, b.baseY + bob);

      const swayX = Math.sin(elapsedTime * 0.8 + b.phase) * 0.055;
      const swayZ = Math.cos(elapsedTime * 0.7 + b.phase * 1.3) * 0.055;
      _pos.set(b.x, b.worldY, b.z);
      _euler.set(swayX, b.yaw + elapsedTime * 0.08, swayZ, 'YXZ');
      _quat.setFromEuler(_euler);
      _scale.setScalar(b.scale);
      _mat.compose(_pos, _quat, _scale);
      balloonEnvs.setMatrixAt(i, _mat);
      balloonBaskets.setMatrixAt(i, _mat);

      // Gentle flickering burner pulse
      const flamePulse = 0.85 + 0.35 * Math.max(0, Math.sin(elapsedTime * 4.5 + b.phase * 3.0));
      _scale.set(b.scale, b.scale * flamePulse, b.scale);
      _mat.compose(_pos, _quat, _scale);
      balloonBurners.setMatrixAt(i, _mat);
    }
    balloonEnvs.instanceMatrix.needsUpdate = true;
    balloonBaskets.instanceMatrix.needsUpdate = true;
    balloonBurners.instanceMatrix.needsUpdate = true;

    // 2. Update Flapping Origami Paper Bird Flocks
    let birdIdx = 0;
    for (let f = 0; f < FLOCK_COUNT; f++) {
      const fl = flocks[f];
      fl.cx = wrapCoord(fl.cx, px, FLOCK_SPAN);
      fl.cz = wrapCoord(fl.cz, pz, FLOCK_SPAN);

      const ang = elapsedTime * fl.orbitSpeed + fl.phase;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const leadX = fl.cx + cosA * fl.orbitRadius;
      const leadZ = fl.cz + sinA * fl.orbitRadius;
      const groundY = Math.max(WATER_LEVEL, getTerrainHeight(leadX, leadZ));
      const leadY = Math.max(groundY + 12.0, fl.baseY + Math.sin(ang * 2.0) * 5.5);

      // Velocity tangent along circle
      const vx = -sinA * fl.orbitSpeed;
      const vz = cosA * fl.orbitSpeed;
      const yaw = Math.atan2(-vx, -vz);
      const bank = fl.orbitSpeed > 0 ? -0.34 : 0.34;
      const rightX = Math.cos(yaw);
      const rightZ = -Math.sin(yaw);
      const fwdX = -Math.sin(yaw);
      const fwdZ = -Math.cos(yaw);

      fl.worldX = leadX;
      fl.worldY = leadY;
      fl.worldZ = leadZ;

      for (let b = 0; b < BIRDS_PER_FLOCK; b++) {
        const rank = Math.ceil(b * 0.5);
        const side = b === 0 ? 0 : b % 2 === 1 ? -1 : 1;
        const backOff = rank * 3.4;
        const sideOff = side * rank * 3.1;
        const vertOff = Math.sin(elapsedTime * 2.1 + b * 1.4 + fl.phase) * 0.85 + rank * 0.35;

        const bx = leadX - fwdX * backOff + rightX * sideOff;
        const by = leadY + vertOff;
        const bz = leadZ - fwdZ * backOff + rightZ * sideOff;

        _pos.set(bx, by, bz);
        _euler.set(Math.sin(elapsedTime * 1.8 + b) * 0.08, yaw, bank, 'YXZ');
        _quat.setFromEuler(_euler);
        _scale.setScalar(0.95 + (b === 0 ? 0.16 : 0));
        _mat.compose(_pos, _quat, _scale);
        birdsMesh.setMatrixAt(birdIdx++, _mat);
      }
    }
    birdsMesh.instanceMatrix.needsUpdate = true;

    // 3. Update Floating Mini Sky-Islands
    for (let i = 0; i < ISLAND_COUNT; i++) {
      const isl = islands[i];
      isl.x = wrapCoord(isl.x, px, ISLAND_SPAN);
      isl.z = wrapCoord(isl.z, pz, ISLAND_SPAN);
      const bob = Math.sin(elapsedTime * 0.55 + isl.phase) * 2.4;

      _pos.set(isl.x, isl.baseY + bob, isl.z);
      _euler.set(0, isl.yaw + elapsedTime * 0.035, 0, 'YXZ');
      _quat.setFromEuler(_euler);
      _scale.setScalar(isl.scale);
      _mat.compose(_pos, _quat, _scale);
      islandRocks.setMatrixAt(i, _mat);
      islandTops.setMatrixAt(i, _mat);
      islandTrees.setMatrixAt(i, _mat);
      islandTrunks.setMatrixAt(i, _mat);
    }
    islandRocks.instanceMatrix.needsUpdate = true;
    islandTops.instanceMatrix.needsUpdate = true;
    islandTrees.instanceMatrix.needsUpdate = true;
    islandTrunks.instanceMatrix.needsUpdate = true;
  }

  function dispose() {
    scene.remove(group);
    balloonEnvGeo.dispose();
    balloonBasketGeo.dispose();
    balloonBurnerGeo.dispose();
    balloonEnvMat.dispose();
    balloonBasketMat.dispose();
    balloonBurnerMat.dispose();
    birdGeo.dispose();
    birdMat.dispose();
    islandRockGeo.dispose();
    islandTopGeo.dispose();
    islandTreeGeo.dispose();
    islandTrunkGeo.dispose();
    islandRockMat.dispose();
    islandTopMat.dispose();
    islandTreeMat.dispose();
    islandTrunkMat.dispose();
  }

  return {
    update,
    balloons,
    flocks,
    dispose,
  };
}
