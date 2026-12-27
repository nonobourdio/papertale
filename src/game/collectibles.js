import * as THREE from 'three';
import { createCelMaterial } from './shaders/celMaterial.js';
import {
  CHUNK_SIZE,
  WATER_LEVEL,
  getRiverCenterX,
  getTerrainHeight,
  hash2D,
} from './terrainMath.js';

const GRID_RADIUS = 1;
const MAX_RINGS = 76;
const MAX_THERMALS = 16;
const MAX_PARTICLES = 260;
const AMBIENT_MOTES = 54;

const THERMAL_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const THERMAL_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    // Crisp comic spiraling upward wind ribbons (world-space Y wavelength stays consistent at any height!)
    float spiral1 = sin(vUv.x * 18.8495 + vWorldPos.y * 0.18 - uTime * 3.6);
    float spiral2 = sin(vUv.x * 12.5663 - vWorldPos.y * 0.12 - uTime * 2.4);
    float bandA = smoothstep(0.45, 0.85, spiral1);
    float bandB = smoothstep(0.55, 0.9, spiral2);

    float vFade = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.65, vUv.y);
    float horizDist = length(vWorldPos.xz - cameraPosition.xz);
    float distFade = 1.0 - smoothstep(125.0, 250.0, horizDist);
    vec3 col = mix(uColorA, uColorB, bandB);
    float alpha = (0.04 + bandA * 0.22 + bandB * 0.14) * vFade * distFade;
    if (alpha < 0.008) discard;

    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

const RING_HALO_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vTint;
  void main() {
    #ifdef USE_INSTANCING_COLOR
      vTint = instanceColor.rgb;
    #else
      vTint = vec3(1.0);
    #endif
    vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const RING_HALO_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  varying vec3 vWorldPos;
  varying vec3 vTint;
  void main() {
    float horizDist = length(vWorldPos.xz - cameraPosition.xz);
    float distFade = 1.0 - smoothstep(90.0, 188.0, horizDist);
    float alpha = 0.3 * distFade;
    if (alpha < 0.008) discard;
    gl_FragColor = vec4(uColor * vTint, alpha);
    #include <colorspace_fragment>
  }
`;

const _mat = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();

const GOLD_RING_COLOR = new THREE.Color('#ffd23a');
const ROLL_RING_COLOR = new THREE.Color('#ff4fa6');
const GOLD_HALO_COLOR = new THREE.Color('#62e3ff');
const ROLL_HALO_COLOR = new THREE.Color('#ff73c6');

const CONFETTI_COLORS = [
  new THREE.Color('#ffd23a'),
  new THREE.Color('#62e3ff'),
  new THREE.Color('#ff4fa6'),
  new THREE.Color('#fffdf6'),
];

const PETAL_COLORS = [
  new THREE.Color('#fffdf6'),
  new THREE.Color('#ff85b3'),
  new THREE.Color('#ffd23a'),
  new THREE.Color('#62e3ff'),
];

const WATER_SPRAY_COLOR = new THREE.Color('#eefcff');
const MOTE_COLOR = new THREE.Color('#fff7cc');

const BIOME_MOTE_PALETTES = {
  cobalt: [
    new THREE.Color('#fffdf6'),
    new THREE.Color('#ffd23a'),
    new THREE.Color('#62e3ff'),
    new THREE.Color('#fff7cc'),
  ],
  sakura: [
    new THREE.Color('#ffb8dc'),
    new THREE.Color('#ff7eb6'),
    new THREE.Color('#fff4f8'),
    new THREE.Color('#ffd269'),
  ],
  mint: [
    new THREE.Color('#ffffff'),
    new THREE.Color('#62e3ff'),
    new THREE.Color('#7affea'),
    new THREE.Color('#ffe047'),
  ],
  starlight: [
    new THREE.Color('#62e3ff'),
    new THREE.Color('#ff4fa6'),
    new THREE.Color('#ffd23a'),
    new THREE.Color('#c79eff'),
  ],
};

/**
 * Manages cel-shaded golden wind rings (and hot-pink Barrel Roll target rings),
 * comic cyan/cream thermal updrafts, and a high-capacity pooled InstancedMesh particle system.
 * Supports both handcrafted Level Course mode and procedural Endless mode.
 */
export function createCollectiblesSystem(scene, sharedUniforms) {
  const group = new THREE.Group();
  scene.add(group);

  // 1. Pop-Yellow / Hot-Pink Cel-Shaded Wind Rings + Electric Cyan/Pink Inner Halos
  const outerRingGeo = new THREE.TorusGeometry(4.2, 0.24, 7, 22);
  const outerRingMat = createCelMaterial(sharedUniforms, {
    color: '#ffffff',
    emissive: '#ffb81c',
    emissiveIntensity: 0.28,
    rimStrength: 0.65,
    specularStrength: 0.45,
    halftoneScale: 5.0,
    halftoneAmount: 0.3,
  });

  const innerHaloGeo = new THREE.RingGeometry(3.42, 3.98, 22);
  const innerHaloMat = new THREE.ShaderMaterial({
    vertexShader: RING_HALO_VERTEX_SHADER,
    fragmentShader: RING_HALO_FRAGMENT_SHADER,
    uniforms: {
      uColor: { value: new THREE.Color('#ffffff') },
    },
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });

  const outerRingsMesh = new THREE.InstancedMesh(outerRingGeo, outerRingMat, MAX_RINGS);
  const innerHalosMesh = new THREE.InstancedMesh(innerHaloGeo, innerHaloMat, MAX_RINGS);
  outerRingsMesh.frustumCulled = false;
  innerHalosMesh.frustumCulled = false;
  innerHalosMesh.renderOrder = 4;
  innerHalosMesh.layers.set(1);
  // Pre-allocate instanceColor attributes before first render so shaders compile once cleanly
  for (let i = 0; i < MAX_RINGS; i++) {
    outerRingsMesh.setColorAt(i, GOLD_RING_COLOR);
    innerHalosMesh.setColorAt(i, GOLD_HALO_COLOR);
  }
  if (outerRingsMesh.instanceColor) outerRingsMesh.instanceColor.needsUpdate = true;
  if (innerHalosMesh.instanceColor) innerHalosMesh.instanceColor.needsUpdate = true;
  outerRingsMesh.count = 0;
  innerHalosMesh.count = 0;
  group.add(outerRingsMesh);
  group.add(innerHalosMesh);

  // 2. Comic Spiraling Thermal Updrafts (unit-height cylinder scaled dynamically to each thermal's true topY!)
  const thermalGeo = new THREE.CylinderGeometry(7.8, 5.4, 1.0, 16, 1, true);
  thermalGeo.translate(0, 0.5, 0);
  const thermalUniforms = {
    uTime: sharedUniforms.uTime,
    uColorA: { value: new THREE.Color('#fffdf6') },
    uColorB: { value: new THREE.Color('#62e3ff') },
  };
  const thermalMat = new THREE.ShaderMaterial({
    vertexShader: THERMAL_VERTEX_SHADER,
    fragmentShader: THERMAL_FRAGMENT_SHADER,
    uniforms: thermalUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });
  const thermalsMesh = new THREE.InstancedMesh(thermalGeo, thermalMat, MAX_THERMALS);
  thermalsMesh.frustumCulled = false;
  thermalsMesh.count = 0;
  thermalsMesh.renderOrder = 4;
  thermalsMesh.layers.set(1);
  group.add(thermalsMesh);

  // 3. Pooled Comic Confetti / Sparkle / Petal Particles
  const particleGeo = new THREE.OctahedronGeometry(0.32, 0);
  particleGeo.scale(1.25, 0.38, 1.0);
  const particleMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });
  const particlesMesh = new THREE.InstancedMesh(particleGeo, particleMat, MAX_PARTICLES);
  particlesMesh.frustumCulled = false;
  particlesMesh.renderOrder = 4;
  particlesMesh.layers.set(1);
  particlesMesh.count = AMBIENT_MOTES;
  group.add(particlesMesh);

  const particles = [];
  for (let i = 0; i < MAX_PARTICLES; i++) {
    const isMote = i < AMBIENT_MOTES;
    const moteColor = i % 5 === 0 ? CONFETTI_COLORS[1] : i % 7 === 0 ? CONFETTI_COLORS[2] : MOTE_COLOR;
    particles.push({
      active: isMote,
      isMote,
      x: (Math.random() - 0.5) * 95,
      y: 12 + Math.random() * 48,
      z: (Math.random() - 0.5) * 95,
      vx: 0,
      vy: isMote ? 0.5 + Math.random() * 0.9 : 0,
      vz: 0,
      rx: Math.random() * Math.PI * 2,
      ry: Math.random() * Math.PI * 2,
      rz: Math.random() * Math.PI * 2,
      vrx: (Math.random() - 0.5) * 5,
      vry: (Math.random() - 0.5) * 5,
      age: 0,
      life: 1,
      size: isMote ? 0.44 + Math.random() * 0.42 : 1,
      color: isMote ? moteColor.clone() : new THREE.Color('#ffffff'),
    });
    particlesMesh.setColorAt(i, particles[i].color);
  }
  if (particlesMesh.instanceColor) particlesMesh.instanceColor.needsUpdate = true;

  // Compact active burst particles in [AMBIENT_MOTES .. AMBIENT_MOTES + activeBurstCount)
  let activeBurstCount = 0;
  let overflowBurstSlot = AMBIENT_MOTES;
  let particleColorsDirty = false;

  function spawnParticle(x, y, z, vx, vy, vz, life, size, color) {
    let slot;
    if (AMBIENT_MOTES + activeBurstCount < MAX_PARTICLES) {
      slot = AMBIENT_MOTES + activeBurstCount;
      activeBurstCount++;
    } else {
      slot = overflowBurstSlot;
      overflowBurstSlot++;
      if (overflowBurstSlot >= MAX_PARTICLES) overflowBurstSlot = AMBIENT_MOTES;
    }
    const p = particles[slot];

    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.rx = Math.random() * Math.PI * 2;
    p.ry = Math.random() * Math.PI * 2;
    p.rz = Math.random() * Math.PI * 2;
    p.vrx = (Math.random() - 0.5) * 8;
    p.vry = (Math.random() - 0.5) * 8;
    p.age = 0;
    p.life = life;
    p.size = size;
    p.color.copy(color);
    particlesMesh.setColorAt(slot, p.color);
    particleColorsDirty = true;
  }

  function spawnBurst(x, y, z, count = 24, palette = CONFETTI_COLORS, speedMul = 1.0) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.35;
      const spd = (6 + Math.random() * 13) * speedMul;
      const col = palette[i % palette.length];
      spawnParticle(
        x + Math.cos(a) * 1.8,
        y + Math.sin(a) * 1.8,
        z + (Math.random() - 0.5) * 1.6,
        Math.cos(a) * spd,
        Math.sin(a) * spd * 0.72 + 3.4,
        (Math.random() - 0.5) * 10 * speedMul,
        0.9 + Math.random() * 0.75,
        1.2 + Math.random() * 0.8,
        col
      );
    }
  }

  function spawnSkimPuff(x, y, z, isWater, count = 2) {
    for (let i = 0; i < count; i++) {
      const col = isWater
        ? WATER_SPRAY_COLOR
        : PETAL_COLORS[Math.floor(Math.random() * PETAL_COLORS.length)];
      spawnParticle(
        x + (Math.random() - 0.5) * 2.2,
        y - 0.3,
        z + (Math.random() - 0.5) * 2.2,
        (Math.random() - 0.5) * 5.8,
        2.5 + Math.random() * 4.8,
        (Math.random() - 0.5) * 5.8,
        0.65 + Math.random() * 0.55,
        isWater ? 0.78 + Math.random() * 0.45 : 0.95 + Math.random() * 0.55,
        col
      );
    }
  }

  function spawnLeafFlutter(x, y, z, leafColor) {
    for (let i = 0; i < 12; i++) {
      spawnParticle(
        x + (Math.random() - 0.5) * 2.6,
        y + (Math.random() - 0.5) * 1.8,
        z + (Math.random() - 0.5) * 2.6,
        (Math.random() - 0.5) * 8.5,
        2.2 + Math.random() * 4.8,
        (Math.random() - 0.5) * 8.5,
        1.1 + Math.random() * 0.8,
        1.05 + Math.random() * 0.65,
        leafColor
      );
    }
  }

  function spawnBarrelRollBurst(x, y, z, yaw, dir = 1) {
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const spinSign = dir < 0 ? -1 : 1;
    const count = 18;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      // Tangential swirl velocity + radial expansion perpendicular to flight heading
      const tx = -sa * spinSign;
      const ty = ca * spinSign;
      const rad = 1.65;
      const outSpd = 5.5 + Math.random() * 4.5;
      const tanSpd = 4.2 + Math.random() * 2.5;
      const vx = rx * (ca * outSpd + tx * tanSpd);
      const vy = sa * outSpd + ty * tanSpd + 1.2;
      const vz = rz * (ca * outSpd + tx * tanSpd);
      const col = CONFETTI_COLORS[(i + 1) % CONFETTI_COLORS.length];
      spawnParticle(
        x + rx * ca * rad,
        y + sa * rad,
        z + rz * ca * rad,
        vx,
        vy,
        vz,
        0.52 + Math.random() * 0.34,
        0.92 + Math.random() * 0.45,
        col
      );
    }
  }

  function spawnBarrelRollSparkle(x, y, z, accentIdx = 0) {
    const col = CONFETTI_COLORS[accentIdx % CONFETTI_COLORS.length];
    spawnParticle(
      x,
      y,
      z,
      (Math.random() - 0.5) * 3.4,
      (Math.random() - 0.5) * 3.4 + 1.1,
      (Math.random() - 0.5) * 3.4,
      0.42 + Math.random() * 0.25,
      0.72 + Math.random() * 0.36,
      col
    );
  }

  function spawnCrashBurst(x, y, z, isWater) {
    if (isWater) {
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2 + Math.random() * 0.25;
        const spd = 6 + Math.random() * 14;
        const col = i % 3 === 0 ? CONFETTI_COLORS[1] : WATER_SPRAY_COLOR;
        spawnParticle(
          x + Math.cos(a) * 1.4,
          y + 0.3,
          z + Math.sin(a) * 1.4,
          Math.cos(a) * spd,
          6 + Math.random() * 11,
          Math.sin(a) * spd,
          0.95 + Math.random() * 0.65,
          1.05 + Math.random() * 0.75,
          col
        );
      }
    } else {
      spawnBurst(x, y + 0.8, z, 38, CONFETTI_COLORS, 1.25);
    }
  }

  function spawnVictoryBurst(x, y, z) {
    spawnBurst(x, y, z, 46, CONFETTI_COLORS, 1.45);
    spawnBurst(x, y + 2.2, z, 28, CONFETTI_COLORS, 1.15);
  }
  const activeRings = [];
  const starterRings = [];
  const activeThermals = [];
  const collectedIds = new Set();

  // Reusable zero-allocation 3D thermal audio telemetry
  const thermalTelemetry = {
    strength: 0,
    proximity: 0,
    pan: 0,
    heightRatio: 0,
    coreRatio: 0,
  };

  let courseMode = false;
  let currentCenterCX = Infinity;
  let currentCenterCZ = Infinity;
  let skimEmitTimer = 0;
  let ringColorsDirty = true;
  let lastRingVisCount = -1;
  let lastThermalMask = -1;

  function syncThermalMatrices(px = 0, pz = 0, useDistanceCull = false) {
    const maxDistSq = 270.0 * 270.0;
    let visCount = 0;
    for (let i = 0; i < activeThermals.length; i++) {
      const th = activeThermals[i];
      if (useDistanceCull) {
        const dx = px - th.x;
        const dz = pz - th.z;
        if (dx * dx + dz * dz > maxDistSq) continue;
      }
      const h = Math.max(40, (th.topY || th.y + 76) - th.y);
      _pos.set(th.x, th.y, th.z);
      _quat.identity();
      _scale.set(1, h, 1);
      _mat.compose(_pos, _quat, _scale);
      thermalsMesh.setMatrixAt(visCount, _mat);
      visCount++;
    }
    thermalsMesh.count = visCount;
    thermalsMesh.instanceMatrix.needsUpdate = true;
  }

  function setCourseData(courseRings, courseThermals) {
    courseMode = true;
    collectedIds.clear();
    starterRings.length = 0;
    activeRings.length = 0;
    activeThermals.length = 0;

    for (let i = 0; i < courseRings.length && activeRings.length < MAX_RINGS; i++) {
      const r = courseRings[i];
      activeRings.push({
        ...r,
        collected: false,
        collectAnim: 0,
      });
    }
    for (let i = 0; i < courseThermals.length && activeThermals.length < MAX_THERMALS; i++) {
      activeThermals.push({ ...courseThermals[i] });
    }
    ringColorsDirty = true;
    lastRingVisCount = -1;
    lastThermalMask = -1;
    syncThermalMatrices();
  }

  function clearCourseData() {
    courseMode = false;
    collectedIds.clear();
    starterRings.length = 0;
    activeRings.length = 0;
    activeThermals.length = 0;
    currentCenterCX = Infinity;
    currentCenterCZ = Infinity;
    ringColorsDirty = true;
    lastRingVisCount = -1;
    lastThermalMask = -1;
    thermalsMesh.count = 0;
    outerRingsMesh.count = 0;
    innerHalosMesh.count = 0;
  }

  function getNextUncollectedRing() {
    if (!courseMode) return null;
    for (let i = 0; i < activeRings.length; i++) {
      if (!activeRings[i].collected) return activeRings[i];
    }
    return null;
  }

  function setRunStarterRings(startX, startY, startZ) {
    starterRings.length = 0;
    const offsets = [
      { dz: -46, dy: -2.4, dx: 0 },
      { dz: -96, dy: -5.6, dx: 2.0 },
      { dz: -148, dy: -8.8, dx: -2.0 },
    ];
    for (let i = 0; i < offsets.length; i++) {
      const o = offsets[i];
      const wx = startX + o.dx;
      const wz = startZ + o.dz;
      const groundY = Math.max(WATER_LEVEL, getTerrainHeight(wx, wz));
      const wy = Math.max(groundY + 7.5, startY + o.dy);
      starterRings.push({
        id: `starter,${i}`,
        x: wx,
        y: wy,
        z: wz,
        yaw: 0,
        phase: i * 1.1,
        style: 'gold',
        collected: false,
        collectAnim: 0,
      });
    }
    currentCenterCX = Infinity;
    currentCenterCZ = Infinity;
  }

  function rebuildForGrid(centerCX, centerCZ) {
    activeRings.length = 0;
    activeThermals.length = 0;

    for (let i = 0; i < starterRings.length && activeRings.length < MAX_RINGS; i++) {
      const sr = starterRings[i];
      if (!collectedIds.has(sr.id)) {
        activeRings.push(sr);
      }
    }

    for (let dz = -GRID_RADIUS; dz <= GRID_RADIUS; dz++) {
      for (let dx = -GRID_RADIUS; dx <= GRID_RADIUS; dx++) {
        const cx = centerCX + dx;
        const cz = centerCZ + dz;

        const chunkCenterZ = cz * CHUNK_SIZE;
        const riverChunkX = Math.round(getRiverCenterX(chunkCenterZ) / CHUNK_SIZE);
        const isRiverChunk = cx === riverChunkX;
        const isOriginChunk = cx === 0 && cz === 0;

        const ringCount = isRiverChunk ? 4 : 3;
        const baseZ = isOriginChunk
          ? -44
          : chunkCenterZ + 56 + (hash2D(cx, cz, 102) - 0.5) * 28;
        const baseX = cx * CHUNK_SIZE + (hash2D(cx, cz, 103) - 0.5) * 76;
        const headingAngle = (hash2D(cx, cz, 104) - 0.5) * 1.1;
        const curveRate = (hash2D(cx, cz, 105) - 0.5) * 0.22;

        for (let i = 0; i < ringCount && activeRings.length < MAX_RINGS; i++) {
          const id = `${cx},${cz},${i}`;
          if (collectedIds.has(id)) continue;

          let wx;
          let wz;
          let yaw;

          if (isRiverChunk) {
            wz = baseZ - i * 48;
            wx = getRiverCenterX(wz) + Math.sin(i * 1.05 + cz * 0.7) * 7.5;
            const nextZ = wz - 14;
            const nextX = getRiverCenterX(nextZ) + Math.sin((i + 0.3) * 1.05 + cz * 0.7) * 7.5;
            yaw = Math.atan2(nextX - wx, nextZ - wz);
          } else {
            const step = i * 50;
            const ang = headingAngle + i * curveRate;
            wx = baseX + Math.sin(ang) * step;
            wz = baseZ - Math.cos(ang) * step;
            yaw = ang;
          }

          const groundY = Math.max(WATER_LEVEL, getTerrainHeight(wx, wz));
          const waveHeight = isRiverChunk
            ? 14.5 + Math.sin(i * 1.15 + cz) * 4.5
            : 14.0 + hash2D(cx + i, cz - i, 106) * 13.0;
          const wy = groundY + waveHeight;

          activeRings.push({
            id,
            x: wx,
            y: wy,
            z: wz,
            yaw,
            phase: hash2D(cx + i, cz, 107) * Math.PI * 2,
            style: 'gold',
            collected: false,
            collectAnim: 0,
          });
        }

        // Upper-world Cloud Sea sky rings (106m..235m) sweeping over the sunlit cloud swells & sky peaks!
        const skyRingCount = 2;
        const skyBaseX = cx * CHUNK_SIZE + (hash2D(cx, cz, 303) - 0.5) * 90;
        const skyBaseZ = chunkCenterZ + (hash2D(cx, cz, 304) - 0.5) * 80;
        const skyAng = (hash2D(cx, cz, 305) - 0.5) * 1.4;
        const skyStartY = 108 + hash2D(cx, cz, 306) * 96; // 108m..204m right above the cloud sea lid!
        for (let i = 0; i < skyRingCount && activeRings.length < MAX_RINGS; i++) {
          const id = `${cx},${cz},sky,${i}`;
          if (collectedIds.has(id)) continue;
          const step = i * 54;
          const wx = skyBaseX + Math.sin(skyAng) * step;
          const wz = skyBaseZ - Math.cos(skyAng) * step;
          const wy = skyStartY + i * (14 + hash2D(cx + i, cz, 307) * 16);
          activeRings.push({
            id,
            x: wx,
            y: wy,
            z: wz,
            yaw: skyAng,
            phase: hash2D(cx + i, cz, 308) * Math.PI * 2,
            style: i === 1 && hash2D(cx, cz, 309) > 0.55 ? 'roll' : 'gold',
            collected: false,
            collectAnim: 0,
          });
        }

        if (activeThermals.length < MAX_THERMALS) {
          const rx = hash2D(cx * 23 + 1, cz * 47 + 1, 201);
          const rz = hash2D(cx * 47 + 1, cz * 23 + 1, 202);
          const wx = cx * CHUNK_SIZE + (rx - 0.5) * (CHUNK_SIZE - 44);
          const wz = cz * CHUNK_SIZE + (rz - 0.5) * (CHUNK_SIZE - 44);
          const groundY = Math.max(WATER_LEVEL, getTerrainHeight(wx, wz));
          // Towering super-thermals (150m -> 255m) visibly piercing straight through the Cloud Sea Lid!
          const thermalHeight = 150 + hash2D(cx * 13, cz * 29, 205) * 105;

          activeThermals.push({
            x: wx,
            y: groundY - 2,
            z: wz,
            radius: 15.0,
            topY: Math.max(groundY + thermalHeight, 155),
          });
        }
      }
    }

    ringColorsDirty = true;
    lastRingVisCount = -1;
    lastThermalMask = -1;
    syncThermalMatrices();
  }

  function resetCollected() {
    collectedIds.clear();
    starterRings.length = 0;
    currentCenterCX = Infinity;
    currentCenterCZ = Infinity;
    ringColorsDirty = true;
    lastRingVisCount = -1;
    lastThermalMask = -1;
  }

  function update(dt, elapsedTime, planeState, mode, callbacks, ringCatchRadius = 6.0) {
    const px = planeState.position.x;
    const py = planeState.position.y;
    const pz = planeState.position.z;

    if (!courseMode) {
      const cx = Math.round(px / CHUNK_SIZE);
      const cz = Math.round(pz / CHUNK_SIZE);
      if (cx !== currentCenterCX || cz !== currentCenterCZ) {
        currentCenterCX = cx;
        currentCenterCZ = cz;
        rebuildForGrid(cx, cz);
      }
    }

    // Check thermals (strength + spatialized 3D proximity, stereo bearing, core & climb height)
    let thermalStrength = 0;
    let bestProximity = 0;
    let bestPan = 0;
    let bestHeightRatio = 0;
    let bestCoreRatio = 0;
    let visibleThermalMask = 0;
    const thermalVisDistSq = 270.0 * 270.0;
    const rightX = Math.cos(planeState.yaw || 0);
    const rightZ = -Math.sin(planeState.yaw || 0);

    for (let i = 0; i < activeThermals.length; i++) {
      const th = activeThermals[i];
      const dx = px - th.x;
      const dz = pz - th.z;
      const distSq = dx * dx + dz * dz;
      if (distSq <= thermalVisDistSq) {
        visibleThermalMask |= 1 << i;
      }
      const maxListenDist = th.radius + 48.0;
      if (distSq > maxListenDist * maxListenDist) continue;

      const colHeight = Math.max(1, th.topY - th.y);
      const heightRatio = THREE.MathUtils.clamp((py - th.y) / colHeight, 0, 1);

      // Vertical proximity window (hear nearby columns slightly below/above too)
      const vMargin =
        py < th.y
          ? THREE.MathUtils.clamp(1.0 - (th.y - py) / 18.0, 0, 1)
          : py > th.topY
          ? THREE.MathUtils.clamp(1.0 - (py - th.topY) / 16.0, 0, 1)
          : 1.0;

      if (vMargin <= 0) continue;

      const dist = Math.sqrt(distSq);
      const edgeDist = Math.max(0, dist - th.radius);
      const rawProx = THREE.MathUtils.clamp(1.0 - edgeDist / 48.0, 0, 1);
      const prox = rawProx * rawProx * vMargin;

      // Stereo bearing relative to plane's right wing (+1 = thermal to right, -1 = to left)
      const pan = dist > 0.001 ? THREE.MathUtils.clamp((-dx * rightX - dz * rightZ) / dist, -1, 1) : 0;

      if (dist < th.radius && py > th.y && py < th.topY) {
        const radial = 1.0 - dist / th.radius;
        const heightFade = THREE.MathUtils.clamp((th.topY - py) / 14, 0, 1);
        const s = (0.45 + radial * 0.55) * heightFade;
        if (s > thermalStrength) {
          thermalStrength = s;
          bestProximity = 1.0;
          bestPan = pan;
          bestHeightRatio = heightRatio;
          bestCoreRatio = radial;
        }

        if (Math.random() < dt * 16) {
          spawnParticle(
            px + (Math.random() - 0.5) * 9,
            py - 4 + Math.random() * 5,
            pz + (Math.random() - 0.5) * 9,
            (Math.random() - 0.5) * 1.5,
            11 + Math.random() * 7,
            (Math.random() - 0.5) * 1.5,
            1.05,
            0.78,
            Math.random() > 0.45 ? CONFETTI_COLORS[1] : CONFETTI_COLORS[0]
          );
        }
      } else if (thermalStrength === 0 && prox > bestProximity) {
        bestProximity = prox;
        bestPan = pan;
        bestHeightRatio = heightRatio;
        bestCoreRatio = 0;
      }
    }

    if (visibleThermalMask !== lastThermalMask) {
      lastThermalMask = visibleThermalMask;
      syncThermalMatrices(px, pz, true);
    }

    thermalTelemetry.strength = thermalStrength;
    thermalTelemetry.proximity = bestProximity;
    thermalTelemetry.pan = bestPan;
    thermalTelemetry.heightRatio = bestHeightRatio;
    thermalTelemetry.coreRatio = bestCoreRatio;

    // Animate & check golden coin wind rings (respects Ring Magnet upgrade radius!)
    const catchSq = ringCatchRadius * ringCatchRadius;
    const haloVisDistSq = 205.0 * 205.0; // Matches RING_HALO_FRAGMENT_SHADER 188m fade + camera chase offset
    const nextTargetRing = courseMode ? getNextUncollectedRing() : null;
    let visibleRingIdx = 0;
    let visibleHaloIdx = 0;
    let haloColorChanged = false;
    const haloColorArr = innerHalosMesh.instanceColor ? innerHalosMesh.instanceColor.array : null;

    for (let i = 0; i < activeRings.length; i++) {
      const r = activeRings[i];
      let bobY = 0;

      if (r.collected) {
        r.collectAnim += dt * 2.5;
        if (r.collectAnim >= 1.0) {
          ringColorsDirty = true;
          continue;
        }
        bobY = Math.sin(elapsedTime * 1.7 + r.phase) * 0.75;
      } else {
        bobY = Math.sin(elapsedTime * 1.7 + r.phase) * 0.75;
        if (mode === 'playing') {
          const dx = px - r.x;
          const dy = py - (r.y + bobY);
          const dz = pz - r.z;
          if (dx * dx + dy * dy + dz * dz < catchSq) {
            r.collected = true;
            r.collectAnim = 0.01;
            if (!courseMode) {
              collectedIds.add(r.id);
              if (collectedIds.size > 400) {
                const first = collectedIds.values().next().value;
                collectedIds.delete(first);
              }
            }
            const stylish = Boolean(planeState.isBarrelRolling);
            spawnBurst(r.x, r.y + bobY, r.z, stylish ? 36 : 26, CONFETTI_COLORS, stylish ? 1.28 : 1.05);
            if (callbacks.onRingCollect) callbacks.onRingCollect(stylish, r);
          }
        }
      }

      const isNext = nextTargetRing === r && !r.collected;
      const nextPulse = isNext ? 1.08 + Math.sin(elapsedTime * 5.2) * 0.07 : 1.0;
      const scaleVal = r.collected
        ? 1.0 + r.collectAnim * 0.85
        : nextPulse * (1.0 + Math.sin(elapsedTime * 2.8 + r.phase) * 0.04);
      const shrinkFade = r.collected ? Math.max(0.001, 1.0 - r.collectAnim) : 1.0;

      _pos.set(r.x, r.y + bobY, r.z);
      _euler.set(0, r.yaw, elapsedTime * (r.style === 'roll' ? 1.15 : 0.5) + r.phase, 'YXZ');
      _quat.setFromEuler(_euler);
      _scale.set(scaleVal, scaleVal, scaleVal * shrinkFade);
      _mat.compose(_pos, _quat, _scale);

      outerRingsMesh.setMatrixAt(visibleRingIdx, _mat);
      if (ringColorsDirty || visibleRingIdx >= lastRingVisCount) {
        outerRingsMesh.setColorAt(visibleRingIdx, r.style === 'roll' ? ROLL_RING_COLOR : GOLD_RING_COLOR);
      }
      visibleRingIdx++;

      // Skip emitting inner halo instances beyond shader's 188m fade cutoff
      const hdx = px - r.x;
      const hdz = pz - r.z;
      if (hdx * hdx + hdz * hdz <= haloVisDistSq) {
        innerHalosMesh.setMatrixAt(visibleHaloIdx, _mat);
        const hCol = r.style === 'roll' ? ROLL_HALO_COLOR : GOLD_HALO_COLOR;
        const hOff = visibleHaloIdx * 3;
        if (
          haloColorArr &&
          (haloColorArr[hOff] !== hCol.r ||
            haloColorArr[hOff + 1] !== hCol.g ||
            haloColorArr[hOff + 2] !== hCol.b)
        ) {
          haloColorArr[hOff] = hCol.r;
          haloColorArr[hOff + 1] = hCol.g;
          haloColorArr[hOff + 2] = hCol.b;
          haloColorChanged = true;
        }
        visibleHaloIdx++;
      }
    }

    const ringCountChanged = visibleRingIdx !== lastRingVisCount;
    lastRingVisCount = visibleRingIdx;
    outerRingsMesh.count = visibleRingIdx;
    innerHalosMesh.count = visibleHaloIdx;
    if (visibleRingIdx > 0) {
      outerRingsMesh.instanceMatrix.clearUpdateRanges();
      outerRingsMesh.instanceMatrix.addUpdateRange(0, visibleRingIdx * 16);
      outerRingsMesh.instanceMatrix.needsUpdate = true;
    }
    if (visibleHaloIdx > 0) {
      innerHalosMesh.instanceMatrix.clearUpdateRanges();
      innerHalosMesh.instanceMatrix.addUpdateRange(0, visibleHaloIdx * 16);
      innerHalosMesh.instanceMatrix.needsUpdate = true;
    }
    if ((ringColorsDirty || ringCountChanged) && outerRingsMesh.instanceColor) {
      outerRingsMesh.instanceColor.clearUpdateRanges();
      if (visibleRingIdx > 0) outerRingsMesh.instanceColor.addUpdateRange(0, visibleRingIdx * 3);
      outerRingsMesh.instanceColor.needsUpdate = true;
      ringColorsDirty = false;
    }
    if (haloColorChanged && innerHalosMesh.instanceColor && visibleHaloIdx > 0) {
      innerHalosMesh.instanceColor.clearUpdateRanges();
      innerHalosMesh.instanceColor.addUpdateRange(0, visibleHaloIdx * 3);
      innerHalosMesh.instanceColor.needsUpdate = true;
    }

    // Risk-reward ground/water skim spray
    if (planeState.isSkimming && mode === 'playing') {
      skimEmitTimer += dt;
      if (skimEmitTimer > 0.05) {
        skimEmitTimer = 0;
        spawnSkimPuff(px, py - 0.6, pz, planeState.isOverWater, 2);
      }
    }

    // Update compacted active particles (54 biome-adaptive ambient motes + alive burst particles!)
    const moteSpan = 98;
    const halfMoteSpan = moteSpan * 0.5;
    const isSakuraMotes = currentMoteBiome === 'sakura';
    const isMintMotes = currentMoteBiome === 'mint';
    for (let i = 0; i < AMBIENT_MOTES; i++) {
      const p = particles[i];
      if (isSakuraMotes) {
        // Tumbling cherry blossom petals drifting lazily downward & swaying!
        p.y -= (0.9 + (i % 4) * 0.28) * dt;
        p.x += Math.sin(elapsedTime * 1.4 + i * 1.1) * 2.4 * dt;
        p.z += Math.cos(elapsedTime * 1.1 + i * 0.9) * 1.8 * dt;
      } else if (isMintMotes) {
        // Buoyant iridescent sea bubbles rising smoothly on ocean breezes
        p.y += (0.85 + p.vy * 0.7) * dt;
        p.x += Math.sin(elapsedTime * 1.1 + i) * 1.3 * dt;
        p.z += Math.cos(elapsedTime * 0.9 + i) * 1.3 * dt;
      } else {
        p.y += p.vy * dt;
        p.x += Math.sin(elapsedTime * 0.75 + i) * 0.85 * dt;
        p.z += Math.cos(elapsedTime * 0.65 + i) * 0.85 * dt;
      }

      if (p.x - px > halfMoteSpan) p.x -= moteSpan;
      else if (p.x - px < -halfMoteSpan) p.x += moteSpan;
      if (p.z - pz > halfMoteSpan) p.z -= moteSpan;
      else if (p.z - pz < -halfMoteSpan) p.z += moteSpan;
      if (p.y - py > 34) p.y -= 68;
      else if (p.y - py < -34) p.y += 68;

      const twinkle = 0.72 + 0.32 * Math.sin(elapsedTime * (isSakuraMotes ? 3.2 : 2.6) + i * 1.7);
      _pos.set(p.x, p.y, p.z);
      _euler.set(elapsedTime * (isSakuraMotes ? 2.2 : 1.0) + i, elapsedTime * 1.2 + i, isSakuraMotes ? elapsedTime * 1.5 : 0);
      _quat.setFromEuler(_euler);
      _scale.setScalar(p.size * twinkle * (isSakuraMotes ? 1.28 : 1.0));
      _mat.compose(_pos, _quat, _scale);
      particlesMesh.setMatrixAt(i, _mat);
    }

    let burstEnd = AMBIENT_MOTES + activeBurstCount;
    let bi = AMBIENT_MOTES;
    while (bi < burstEnd) {
      const p = particles[bi];
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        burstEnd--;
        activeBurstCount--;
        if (bi < burstEnd) {
          // O(1) swap with last alive burst particle & sync its color slot
          const lastP = particles[burstEnd];
          particles[bi] = lastP;
          particles[burstEnd] = p;
          particlesMesh.setColorAt(bi, lastP.color);
          particleColorsDirty = true;
        }
        continue;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= 4.2 * dt;
      p.vx *= 1 - 1.35 * dt;
      p.vz *= 1 - 1.35 * dt;
      p.rx += p.vrx * dt;
      p.ry += p.vry * dt;

      const lifeRatio = 1.0 - p.age / p.life;
      const s = p.size * Math.sin(lifeRatio * Math.PI * 0.5);
      _pos.set(p.x, p.y, p.z);
      _euler.set(p.rx, p.ry, p.rz);
      _quat.setFromEuler(_euler);
      _scale.setScalar(Math.max(0.01, s));
      _mat.compose(_pos, _quat, _scale);
      particlesMesh.setMatrixAt(bi, _mat);
      bi++;
    }

    const totalActiveParticles = AMBIENT_MOTES + activeBurstCount;
    particlesMesh.count = totalActiveParticles;
    particlesMesh.instanceMatrix.clearUpdateRanges();
    particlesMesh.instanceMatrix.addUpdateRange(0, totalActiveParticles * 16);
    particlesMesh.instanceMatrix.needsUpdate = true;

    if (particleColorsDirty && particlesMesh.instanceColor) {
      particlesMesh.instanceColor.clearUpdateRanges();
      particlesMesh.instanceColor.addUpdateRange(0, totalActiveParticles * 3);
      particlesMesh.instanceColor.needsUpdate = true;
      particleColorsDirty = false;
    }

    return thermalStrength;
  }

  let currentMoteBiome = 'cobalt';
  function setBiomeMotes(biomeId) {
    const key = BIOME_MOTE_PALETTES[biomeId] ? biomeId : 'cobalt';
    if (key === currentMoteBiome) return;
    currentMoteBiome = key;
    const pal = BIOME_MOTE_PALETTES[key];
    for (let i = 0; i < AMBIENT_MOTES; i++) {
      const col = pal[i % pal.length];
      particles[i].color.copy(col);
      particlesMesh.setColorAt(i, col);
    }
    particleColorsDirty = true;
  }

  function dispose() {
    outerRingGeo.dispose();
    outerRingMat.dispose();
    innerHaloGeo.dispose();
    innerHaloMat.dispose();
    thermalGeo.dispose();
    thermalMat.dispose();
    particleGeo.dispose();
    particleMat.dispose();
  }

  return {
    update,
    setBiomeMotes,
    getThermalTelemetry: () => thermalTelemetry,
    resetCollected,
    setRunStarterRings,
    setCourseData,
    clearCourseData,
    getNextUncollectedRing,
    spawnBurst,
    spawnVictoryBurst,
    spawnBarrelRollBurst,
    spawnBarrelRollSparkle,
    spawnCrashBurst,
    spawnParticle,
    spawnLeafFlutter,
    dispose,
  };
}
