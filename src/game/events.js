import * as THREE from 'three';
import { createCelMaterial } from './shaders/celMaterial.js';
import { WATER_LEVEL, getTerrainHeight } from './terrainMath.js';

export const EVENT_ORDER = ['starfall', 'lanterns', 'windrush', 'bubbles'];

export const EVENT_DEFS = {
  starfall: {
    id: 'starfall',
    code: 'EV-01',
    name: 'Starfall Shower',
    speaker: 'COSMOS',
    message: 'Shooting stars incoming! Catch falling Star Orbs for +3 chimes!',
    duration: 21,
    mood: {
      skyZenith: new THREE.Color('#130c3a'),
      skyMid: new THREE.Color('#341f91'),
      skyHorizon: new THREE.Color('#9c47cf'),
      horizonBlush: new THREE.Color('#ff4fa6'),
      fogColor: new THREE.Color('#5a32a8'),
      starBoost: 1.0,
      windowBoost: 1.1,
    },
  },
  lanterns: {
    id: 'lanterns',
    code: 'EV-02',
    name: 'Lantern Festival',
    speaker: 'VALLEY',
    message: 'Floating paper lanterns are rising! Drift through them for warm chimes.',
    duration: 22,
    mood: {
      skyZenith: new THREE.Color('#3b288f'),
      skyMid: new THREE.Color('#d66cb8'),
      skyHorizon: new THREE.Color('#ffbe99'),
      horizonBlush: new THREE.Color('#ff79b0'),
      fogColor: new THREE.Color('#e69bc2'),
      starBoost: 0.45,
      windowBoost: 1.3,
    },
  },
  windrush: {
    id: 'windrush',
    code: 'EV-03',
    name: 'Chromatic Wind Rush',
    speaker: 'JETSTREAM',
    message: 'Tailwind surge! Unlimited Breeze Boost & 2× chimes on wind rings!',
    duration: 18,
    mood: {
      skyZenith: new THREE.Color('#0c4ef0'),
      skyMid: new THREE.Color('#42c8ff'),
      horizonBlush: new THREE.Color('#ff4fa6'),
      starBoost: 0.0,
      windowBoost: 0.0,
    },
  },
  bubbles: {
    id: 'bubbles',
    code: 'EV-04',
    name: 'Bubble Bloom',
    speaker: 'BREEZE',
    message: 'Giant iridescent bubbles! Pop them mid-air for bouncy hops & chimes.',
    duration: 21,
    mood: {
      skyMid: new THREE.Color('#62d8ff'),
      horizonBlush: new THREE.Color('#ff9ad0'),
      starBoost: 0.0,
      windowBoost: 0.0,
    },
  },
};

const BUBBLE_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  void main() {
    vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const BUBBLE_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uSunDir;
  uniform float uTime;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uSunDir);

    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.2);
    // Iridescent mesq.me comic soap-bubble rim: cyan <-> pink <-> pop-yellow
    float irid = 0.5 + 0.5 * sin(N.y * 5.0 + N.x * 3.0 + uTime * 2.2);
    vec3 col = mix(vec3(0.38, 0.89, 1.0), vec3(1.0, 0.31, 0.65), irid);
    col = mix(col, vec3(1.0, 0.83, 0.23), smoothstep(0.6, 1.0, N.y) * 0.45);

    // Crisp cartoon glossy white specular highlight spot
    vec3 H = normalize(L + V);
    float spec = smoothstep(0.93, 0.965, dot(N, H));
    col = mix(col, vec3(1.0, 0.995, 0.98), spec);

    float alpha = clamp(0.16 + fresnel * 0.72 + spec * 0.85, 0.0, 0.95);
    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

const _mat = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _zUnit = new THREE.Vector3(0, 0, 1);
const _velDir = new THREE.Vector3();

const STAR_COLORS = [
  new THREE.Color('#ffd23a'),
  new THREE.Color('#62e3ff'),
  new THREE.Color('#ff4fa6'),
  new THREE.Color('#fffdf6'),
];

const LANTERN_COLORS = [
  new THREE.Color('#ffd23a'),
  new THREE.Color('#ff4fa6'),
  new THREE.Color('#ff7a45'),
  new THREE.Color('#62e3ff'),
];

const BUBBLE_POP_COLORS = [
  new THREE.Color('#62e3ff'),
  new THREE.Color('#ff4fa6'),
  new THREE.Color('#fffdf6'),
  new THREE.Color('#ffd23a'),
];

/**
 * Manages 4 stylized dynamic world events with instanced 3D visuals,
 * live sky/mood shifts, interactive collectibles, and post-process effects.
 */
export function createEventsSystem(scene, sharedUniforms, collectibles) {
  const group = new THREE.Group();
  scene.add(group);

  // 1. Starfall Shower: 22 shooting star streaks + 14 collectible spinning Star Orbs
  const MAX_METEORS = 22;
  const meteorGeo = new THREE.BoxGeometry(0.24, 0.24, 14.0);
  const meteorMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.92,
  });
  const meteorsMesh = new THREE.InstancedMesh(meteorGeo, meteorMat, MAX_METEORS);
  meteorsMesh.frustumCulled = false;
  meteorsMesh.count = 0;
  for (let i = 0; i < MAX_METEORS; i++) {
    meteorsMesh.setColorAt(i, STAR_COLORS[i % STAR_COLORS.length]);
  }
  if (meteorsMesh.instanceColor) meteorsMesh.instanceColor.needsUpdate = true;
  group.add(meteorsMesh);

  const MAX_ORBS = 14;
  const orbGeo = new THREE.OctahedronGeometry(2.1, 0);
  const orbMat = createCelMaterial(sharedUniforms, {
    color: '#ffd23a',
    emissive: '#ffd23a',
    emissiveIntensity: 0.72,
    rimStrength: 0.85,
    specularStrength: 0.65,
    halftoneAmount: 0.2,
  });
  const orbsMesh = new THREE.InstancedMesh(orbGeo, orbMat, MAX_ORBS);
  orbsMesh.frustumCulled = false;
  orbsMesh.count = 0;
  group.add(orbsMesh);

  // 2. Lantern Festival: 42 warm glowing floating paper lanterns
  const MAX_LANTERNS = 42;
  const lanternGeo = new THREE.CylinderGeometry(1.15, 0.85, 2.5, 8);
  const lanternMat = createCelMaterial(sharedUniforms, {
    color: '#ffffff',
    emissive: '#ffaa44',
    emissiveIntensity: 0.55,
    rimStrength: 0.45,
    halftoneScale: 5.0,
    halftoneAmount: 0.28,
  });
  const lanternsMesh = new THREE.InstancedMesh(lanternGeo, lanternMat, MAX_LANTERNS);
  lanternsMesh.frustumCulled = false;
  lanternsMesh.count = 0;
  for (let i = 0; i < MAX_LANTERNS; i++) {
    lanternsMesh.setColorAt(i, LANTERN_COLORS[i % LANTERN_COLORS.length]);
  }
  if (lanternsMesh.instanceColor) lanternsMesh.instanceColor.needsUpdate = true;
  group.add(lanternsMesh);

  // 3. Chromatic Wind Rush: 28 zipping cyan/pink comic wind ribbons
  const MAX_GUSTS = 28;
  const gustGeo = new THREE.BoxGeometry(0.28, 0.12, 16.0);
  const gustMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.75,
  });
  const gustsMesh = new THREE.InstancedMesh(gustGeo, gustMat, MAX_GUSTS);
  gustsMesh.frustumCulled = false;
  gustsMesh.count = 0;
  for (let i = 0; i < MAX_GUSTS; i++) {
    gustsMesh.setColorAt(i, i % 3 === 0 ? STAR_COLORS[2] : i % 3 === 1 ? STAR_COLORS[1] : STAR_COLORS[3]);
  }
  if (gustsMesh.instanceColor) gustsMesh.instanceColor.needsUpdate = true;
  group.add(gustsMesh);

  // 4. Bubble Bloom: 36 giant glossy iridescent cartoon bubbles
  const MAX_BUBBLES = 36;
  const bubbleGeo = new THREE.IcosahedronGeometry(2.85, 2);
  const bubbleMat = new THREE.ShaderMaterial({
    vertexShader: BUBBLE_VERTEX_SHADER,
    fragmentShader: BUBBLE_FRAGMENT_SHADER,
    uniforms: {
      uSunDir: sharedUniforms.uSunDir,
      uTime: sharedUniforms.uTime,
    },
    transparent: true,
    depthWrite: false,
  });
  const bubblesMesh = new THREE.InstancedMesh(bubbleGeo, bubbleMat, MAX_BUBBLES);
  bubblesMesh.frustumCulled = false;
  bubblesMesh.count = 0;
  bubblesMesh.renderOrder = 4;
  group.add(bubblesMesh);

  // Simulation pools
  const meteors = [];
  const orbs = [];
  const lanterns = [];
  const gusts = [];
  const bubbles = [];

  let activeEvent = null; // EVENT_DEFS[id] or null
  let eventTimer = 0;
  let eventDuration = 20;
  let cooldownTimer = 16; // First spontaneous event arrives ~16s into flight!
  let nextEventIndex = 0;
  let moodStrength = 0;

  const liveMood = {
    strength: 0,
    skyZenith: null,
    skyMid: null,
    skyHorizon: null,
    horizonBlush: null,
    fogColor: null,
    starBoost: 0,
    windowBoost: 0,
  };

  function getForwardAndRight(planeState) {
    _euler.set(0, planeState.yaw, 0, 'YXZ');
    _forward.set(0, 0, -1).applyEuler(_euler).normalize();
    _right.set(1, 0, 0).applyEuler(_euler).normalize();
  }

  function spawnEventEntities(eventId, planeState) {
    meteors.length = 0;
    orbs.length = 0;
    lanterns.length = 0;
    gusts.length = 0;
    bubbles.length = 0;

    const px = planeState.position.x;
    const py = planeState.position.y;
    const pz = planeState.position.z;
    getForwardAndRight(planeState);

    if (eventId === 'starfall') {
      for (let i = 0; i < MAX_METEORS; i++) {
        meteors.push({
          x: px + (Math.random() - 0.5) * 260,
          y: py + 35 + Math.random() * 80,
          z: pz + (Math.random() - 0.5) * 260,
          vx: -26 - Math.random() * 18,
          vy: -32 - Math.random() * 20,
          vz: -18 - Math.random() * 22,
        });
      }
      for (let i = 0; i < MAX_ORBS; i++) {
        const ahead = 48 + i * 28 + Math.random() * 14;
        const lateral = (Math.random() - 0.5) * 58;
        const wx = px + _forward.x * ahead + _right.x * lateral;
        const wz = pz + _forward.z * ahead + _right.z * lateral;
        const gy = Math.max(WATER_LEVEL, getTerrainHeight(wx, wz));
        orbs.push({
          x: wx,
          y: Math.max(gy + 16, py + (Math.random() - 0.35) * 24),
          z: wz,
          phase: Math.random() * Math.PI * 2,
          collected: false,
        });
      }
    } else if (eventId === 'lanterns') {
      for (let i = 0; i < MAX_LANTERNS; i++) {
        const ahead = 24 + Math.random() * 240;
        const lateral = (Math.random() - 0.5) * 110;
        const wx = px + _forward.x * ahead + _right.x * lateral;
        const wz = pz + _forward.z * ahead + _right.z * lateral;
        const gy = Math.max(WATER_LEVEL, getTerrainHeight(wx, wz));
        lanterns.push({
          x: wx,
          y: gy + 5 + Math.random() * 34,
          z: wz,
          riseSpeed: 2.2 + Math.random() * 2.4,
          swayPhase: Math.random() * Math.PI * 2,
          scale: 0.85 + Math.random() * 0.65,
          collected: false,
        });
      }
    } else if (eventId === 'windrush') {
      for (let i = 0; i < MAX_GUSTS; i++) {
        const ahead = -20 + Math.random() * 160;
        const lateral = (Math.random() - 0.5) * 76;
        gusts.push({
          x: px + _forward.x * ahead + _right.x * lateral,
          y: py + (Math.random() - 0.5) * 38,
          z: pz + _forward.z * ahead + _right.z * lateral,
          speed: 55 + Math.random() * 45,
        });
      }
    } else if (eventId === 'bubbles') {
      for (let i = 0; i < MAX_BUBBLES; i++) {
        const ahead = 26 + Math.random() * 230;
        const lateral = (Math.random() - 0.5) * 95;
        const wx = px + _forward.x * ahead + _right.x * lateral;
        const wz = pz + _forward.z * ahead + _right.z * lateral;
        const gy = Math.max(WATER_LEVEL, getTerrainHeight(wx, wz));
        bubbles.push({
          x: wx,
          y: gy + 6 + Math.random() * 32,
          z: wz,
          riseSpeed: 1.8 + Math.random() * 2.2,
          phase: Math.random() * Math.PI * 2,
          scale: 0.75 + Math.random() * 0.75,
          popped: false,
        });
      }
    }
  }

  function startEvent(eventId, planeState, onEventStart) {
    const def = EVENT_DEFS[eventId];
    if (!def) return null;
    activeEvent = def;
    eventDuration = def.duration;
    eventTimer = def.duration;
    cooldownTimer = 26;
    spawnEventEntities(eventId, planeState);
    if (onEventStart) onEventStart(def);
    return def;
  }

  function triggerNextEvent(planeState, onEventStart) {
    const id = EVENT_ORDER[nextEventIndex % EVENT_ORDER.length];
    nextEventIndex++;
    return startEvent(id, planeState, onEventStart);
  }

  function clearEvent() {
    activeEvent = null;
    eventTimer = 0;
    meteorsMesh.count = 0;
    orbsMesh.count = 0;
    lanternsMesh.count = 0;
    gustsMesh.count = 0;
    bubblesMesh.count = 0;
  }

  function update(dt, elapsedTime, planeState, mode, callbacks) {
    let tailwindBoost = 0;
    let chromaticBoost = 0;
    let speedLineBoost = 0;
    let scoreMultiplier = 1;

    // Auto-trigger events periodically during active flight
    if (mode === 'playing') {
      if (!activeEvent) {
        cooldownTimer -= dt;
        if (cooldownTimer <= 0) {
          triggerNextEvent(planeState, callbacks.onEventStart);
        }
      } else {
        eventTimer -= dt;
        if (eventTimer <= 0) {
          const ended = activeEvent;
          clearEvent();
          if (callbacks.onEventEnd) callbacks.onEventEnd(ended);
        }
      }
    }

    // Smooth atmospheric event mood envelope (fades in first 2.5s, fades out last 3s)
    if (activeEvent) {
      const elapsedInEvent = eventDuration - eventTimer;
      const fadeIn = THREE.MathUtils.clamp(elapsedInEvent / 2.5, 0, 1);
      const fadeOut = THREE.MathUtils.clamp(eventTimer / 3.0, 0, 1);
      const targetStrength = Math.min(fadeIn, fadeOut) * 0.78;
      moodStrength += (targetStrength - moodStrength) * (1 - Math.exp(-3.5 * dt));

      liveMood.strength = moodStrength;
      liveMood.skyZenith = activeEvent.mood.skyZenith || null;
      liveMood.skyMid = activeEvent.mood.skyMid || null;
      liveMood.skyHorizon = activeEvent.mood.skyHorizon || null;
      liveMood.horizonBlush = activeEvent.mood.horizonBlush || null;
      liveMood.fogColor = activeEvent.mood.fogColor || null;
      liveMood.starBoost = activeEvent.mood.starBoost || 0;
      liveMood.windowBoost = activeEvent.mood.windowBoost || 0;
    } else {
      moodStrength += (0 - moodStrength) * (1 - Math.exp(-2.8 * dt));
      liveMood.strength = moodStrength;
      if (moodStrength < 0.005) {
        liveMood.skyZenith = null;
        liveMood.skyMid = null;
        liveMood.skyHorizon = null;
        liveMood.horizonBlush = null;
        liveMood.fogColor = null;
        liveMood.starBoost = 0;
        liveMood.windowBoost = 0;
      }
    }

    const px = planeState.position.x;
    const py = planeState.position.y;
    const pz = planeState.position.z;
    getForwardAndRight(planeState);

    // Hide inactive event meshes cleanly
    meteorsMesh.count = 0;
    orbsMesh.count = 0;
    lanternsMesh.count = 0;
    gustsMesh.count = 0;
    bubblesMesh.count = 0;

    if (!activeEvent) {
      return {
        activeEvent: null,
        timeRemaining: 0,
        progress: 0,
        mood: liveMood,
        tailwindBoost,
        chromaticBoost,
        speedLineBoost,
        scoreMultiplier,
      };
    }

    const evId = activeEvent.id;

    if (evId === 'starfall') {
      chromaticBoost = 0.2 * moodStrength;
      // Update shooting stars
      for (let i = 0; i < meteors.length; i++) {
        const m = meteors[i];
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.z += m.vz * dt;
        if (m.y < py - 24 || Math.hypot(m.x - px, m.z - pz) > 220) {
          m.x = px + _forward.x * (40 + Math.random() * 140) + (Math.random() - 0.5) * 180;
          m.y = py + 55 + Math.random() * 65;
          m.z = pz + _forward.z * (40 + Math.random() * 140) + (Math.random() - 0.5) * 180;
        }
        _pos.set(m.x, m.y, m.z);
        _velDir.set(m.vx, m.vy, m.vz).normalize();
        _quat.setFromUnitVectors(_zUnit, _velDir);
        _scale.set(1, 1, 1);
        _mat.compose(_pos, _quat, _scale);
        meteorsMesh.setMatrixAt(i, _mat);
      }
      meteorsMesh.count = meteors.length;
      meteorsMesh.instanceMatrix.needsUpdate = true;

      // Update collectible Star Orbs
      let orbVisible = 0;
      for (let i = 0; i < orbs.length; i++) {
        const o = orbs[i];
        if (o.collected) continue;
        const bob = Math.sin(elapsedTime * 3.0 + o.phase) * 1.1;
        const dx = px - o.x;
        const dy = py - (o.y + bob);
        const dz = pz - o.z;
        if (mode === 'playing' && dx * dx + dy * dy + dz * dz < 6.4 * 6.4) {
          o.collected = true;
          collectibles.spawnBurst(o.x, o.y + bob, o.z, 30, STAR_COLORS, 1.3);
          if (callbacks.onStarCollect) callbacks.onStarCollect();
          continue;
        }
        _pos.set(o.x, o.y + bob, o.z);
        _euler.set(elapsedTime * 1.6 + o.phase, elapsedTime * 2.2, o.phase);
        _quat.setFromEuler(_euler);
        const pulse = 1.0 + Math.sin(elapsedTime * 5 + o.phase) * 0.12;
        _scale.setScalar(pulse);
        _mat.compose(_pos, _quat, _scale);
        orbsMesh.setMatrixAt(orbVisible++, _mat);
      }
      orbsMesh.count = orbVisible;
      orbsMesh.instanceMatrix.needsUpdate = true;
    } else if (evId === 'lanterns') {
      let vis = 0;
      for (let i = 0; i < lanterns.length; i++) {
        const l = lanterns[i];
        if (l.collected) continue;
        l.y += l.riseSpeed * dt;
        const swayX = Math.sin(elapsedTime * 1.3 + l.swayPhase) * 1.4;
        const swayZ = Math.cos(elapsedTime * 1.1 + l.swayPhase) * 1.4;
        const lx = l.x + swayX;
        const lz = l.z + swayZ;

        if (mode === 'playing') {
          const dx = px - lx;
          const dy = py - l.y;
          const dz = pz - lz;
          if (dx * dx + dy * dy + dz * dz < 5.6 * 5.6) {
            l.collected = true;
            collectibles.spawnBurst(lx, l.y, lz, 20, LANTERN_COLORS, 1.05);
            if (callbacks.onLanternCollect) callbacks.onLanternCollect();
            continue;
          }
        }

        _pos.set(lx, l.y, lz);
        _euler.set(Math.sin(elapsedTime + l.swayPhase) * 0.1, elapsedTime * 0.6 + l.swayPhase, 0);
        _quat.setFromEuler(_euler);
        _scale.setScalar(l.scale);
        _mat.compose(_pos, _quat, _scale);
        lanternsMesh.setMatrixAt(vis++, _mat);
      }
      lanternsMesh.count = vis;
      lanternsMesh.instanceMatrix.needsUpdate = true;
    } else if (evId === 'windrush') {
      tailwindBoost = 0.95 * Math.min(1, moodStrength * 1.4);
      chromaticBoost = 0.42 * Math.min(1, moodStrength * 1.4);
      speedLineBoost = 0.68 * Math.min(1, moodStrength * 1.4);
      scoreMultiplier = 2;

      for (let i = 0; i < gusts.length; i++) {
        const g = gusts[i];
        g.x -= _forward.x * g.speed * dt;
        g.z -= _forward.z * g.speed * dt;
        const relAhead = (g.x - px) * _forward.x + (g.z - pz) * _forward.z;
        if (relAhead < -28) {
          const ahead = 85 + Math.random() * 80;
          const lat = (Math.random() - 0.5) * 70;
          g.x = px + _forward.x * ahead + _right.x * lat;
          g.y = py + (Math.random() - 0.5) * 36;
          g.z = pz + _forward.z * ahead + _right.z * lat;
        }
        _pos.set(g.x, g.y, g.z);
        _euler.set(0, planeState.yaw, 0);
        _quat.setFromEuler(_euler);
        _scale.set(1, 1, 1);
        _mat.compose(_pos, _quat, _scale);
        gustsMesh.setMatrixAt(i, _mat);
      }
      gustsMesh.count = gusts.length;
      gustsMesh.instanceMatrix.needsUpdate = true;
    } else if (evId === 'bubbles') {
      chromaticBoost = 0.18 * moodStrength;
      let vis = 0;
      for (let i = 0; i < bubbles.length; i++) {
        const b = bubbles[i];
        if (b.popped) continue;
        b.y += b.riseSpeed * dt;
        const bx = b.x + Math.sin(elapsedTime * 1.4 + b.phase) * 1.6;
        const bz = b.z + Math.cos(elapsedTime * 1.2 + b.phase) * 1.6;

        if (mode === 'playing') {
          const dx = px - bx;
          const dy = py - b.y;
          const dz = pz - bz;
          const hitR = 3.2 * b.scale + 2.4;
          if (dx * dx + dy * dy + dz * dz < hitR * hitR) {
            b.popped = true;
            collectibles.spawnBurst(bx, b.y, bz, 22, BUBBLE_POP_COLORS, 1.15);
            if (callbacks.onBubblePop) callbacks.onBubblePop();
            continue;
          }
        }

        const squash = 1.0 + Math.sin(elapsedTime * 3.4 + b.phase) * 0.08;
        _pos.set(bx, b.y, bz);
        _quat.identity();
        _scale.set(b.scale * squash, b.scale / Math.sqrt(squash), b.scale * squash);
        _mat.compose(_pos, _quat, _scale);
        bubblesMesh.setMatrixAt(vis++, _mat);
      }
      bubblesMesh.count = vis;
      bubblesMesh.instanceMatrix.needsUpdate = true;
    }

    return {
      activeEvent,
      timeRemaining: Math.max(0, eventTimer),
      progress: Math.max(0, Math.min(1, eventTimer / eventDuration)),
      mood: liveMood,
      tailwindBoost,
      chromaticBoost,
      speedLineBoost,
      scoreMultiplier,
    };
  }

  function dispose() {
    [meteorGeo, orbGeo, lanternGeo, gustGeo, bubbleGeo].forEach((g) => g.dispose());
    [meteorMat, orbMat, lanternMat, gustMat, bubbleMat].forEach((m) => m.dispose());
  }

  return {
    update,
    startEvent,
    triggerNextEvent,
    clearEvent,
    getActiveEvent: () => activeEvent,
    dispose,
  };
}
