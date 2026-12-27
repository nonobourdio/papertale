import * as THREE from 'three';
import { createCelMaterial } from './shaders/celMaterial.js';
import { WATER_LEVEL, getTerrainHeight, getTerrainNormal } from './terrainMath.js';

const MAX_PUFFS = 72;
const MAX_BURSTS = 14;
const WIND_GUST_COUNT = 16;
const WIND_GUST_SPAN = 145;

const _mat = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _up = new THREE.Vector3(0, 1, 0);
const _groundNormal = new THREE.Vector3(0, 1, 0);
const _color = new THREE.Color();

const PUFF_WHITE = new THREE.Color('#fffdf6');
const PUFF_CYAN = new THREE.Color('#62e3ff');
const PUFF_PINK = new THREE.Color('#ff85c0');
const PUFF_GOLD = new THREE.Color('#ffd23a');
const PUFF_SPRAY = new THREE.Color('#e6fcff');

// ============================================================================
// 1. 3D COMIC STARBURST SHOCKWAVE SHADER (Spiked Comic Action Ring)
// ============================================================================

const BURST_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vColor;
  void main() {
    vUv = uv;
    #ifdef USE_INSTANCING_COLOR
      vColor = instanceColor.rgb;
    #else
      vColor = vec3(1.0);
    #endif
    vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const BURST_FRAG = /* glsl */ `
  uniform vec3 uOutlineColor;
  varying vec2 vUv;
  varying vec3 vColor;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    float angle = atan(p.y, p.x);
    // Crisp 10-point comic action starburst ring
    float spikes = 0.72 + 0.22 * abs(sin(angle * 5.0));
    float outerEdge = 1.0 - smoothstep(spikes - 0.06, spikes, r);
    float innerHole = smoothstep(spikes * 0.52, spikes * 0.62, r);
    float ringMask = outerEdge * innerHole;

    // Ink border framing the comic starburst
    float inkOuter = (1.0 - smoothstep(spikes - 0.02, spikes + 0.03, r)) * smoothstep(spikes - 0.10, spikes - 0.04, r);
    float inkInner = smoothstep(spikes * 0.48, spikes * 0.54, r) * (1.0 - smoothstep(spikes * 0.56, spikes * 0.62, r));
    float inkMask = clamp(max(inkOuter, inkInner), 0.0, 1.0);

    vec3 col = mix(vColor, uOutlineColor, inkMask * 0.85);
    float alpha = clamp(max(ringMask * 0.86, inkMask * 0.92), 0.0, 1.0);
    if (alpha < 0.02) discard;

    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

// ============================================================================
// 2. STUDIO-GHIBLI / WIND-WAKER CURLED WIND GUST RIBBONS (3D Sky Streaks)
// ============================================================================

function createWindCurlGeometry() {
  // Sweeping S-curved ribbon with a playful spiral curl at its tail!
  const segs = 28;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs; // 0 = leading tip, 1 = curled tail
    let z = -t * 14.0;
    let y = Math.sin(t * Math.PI * 1.4) * 0.65;
    let x = Math.sin(t * Math.PI * 1.1) * 0.45;

    // Last 30% curls up into a charming Wind-Waker spiral loop!
    if (t > 0.68) {
      const ct = (t - 0.68) / 0.32;
      const a = ct * Math.PI * 1.75;
      const rad = 1.15 * (1.0 - ct * 0.35);
      z = -0.68 * 14.0 - Math.sin(a) * rad;
      y += (1.0 - Math.cos(a)) * rad;
    }

    const halfW = (0.18 + Math.sin(t * Math.PI) * 0.16) * (1.0 - t * 0.45);
    positions.push(x, y - halfW, z, x, y + halfW, z);
    uvs.push(t, 0, t, 1);

    if (i < segs) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

const WIND_CURL_VERT = /* glsl */ `
  attribute float aPhase;
  varying vec2 vUv;
  varying float vPhase;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vPhase = aPhase;
    vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const WIND_CURL_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec2 vUv;
  varying float vPhase;
  varying vec3 vWorldPos;

  void main() {
    // Traveling comic ink-white streak sliding smoothly from head to curled tail & vanishing
    float cycle = fract(uTime * 0.38 + vPhase);
    float head = cycle * 1.45;
    float tail = head - 0.62;
    float reveal = smoothstep(tail, tail + 0.18, vUv.x) * (1.0 - smoothstep(head - 0.12, head, vUv.x));
    float env = sin(cycle * 3.14159265);
    float edgeSoft = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.78, vUv.y);

    float dist = length(vWorldPos - cameraPosition);
    float nearFade = smoothstep(7.0, 18.0, dist);
    float farFade = 1.0 - smoothstep(55.0, 108.0, dist);

    vec3 col = mix(uColorA, uColorB, smoothstep(0.45, 0.95, vUv.x));
    float alpha = reveal * env * edgeSoft * nearFade * farFade * 0.56;
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

// ============================================================================
// 3. DYNAMIC COMIC HALFTONE GROUND/WATER DROP SHADOW UNDER PLANE
// ============================================================================

const SHADOW_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SHADOW_FRAG = /* glsl */ `
  uniform vec3 uOutlineColor;
  uniform float uOpacity;
  uniform float uHalftoneGlobal;
  varying vec2 vUv;

  void main() {
    if (uOpacity < 0.01) discard;
    vec2 p = (vUv - 0.5) * 2.0;
    // Origami dart silhouette approximation (narrow nose at -Y, wide wings at +Y)
    float wingWidth = mix(0.18, 0.96, clamp((p.y + 0.95) * 0.52, 0.0, 1.0));
    float inDart = 1.0 - smoothstep(wingWidth - 0.25, wingWidth + 0.12, abs(p.x));
    float lenMask = smoothstep(-1.0, -0.75, p.y) * (1.0 - smoothstep(0.65, 0.98, p.y));
    float softDisc = 1.0 - smoothstep(0.25, 0.98, length(p * vec2(1.05, 0.95)));
    float shape = mix(softDisc, inDart * lenMask, 0.55);

    // Optional comic halftone dot fringe around shadow edge
    float fringe = shape;
    if (uHalftoneGlobal > 0.01) {
      vec2 cell = fract(gl_FragCoord.xy * 0.16) - 0.5;
      float dots = 1.0 - smoothstep(0.18, 0.34, length(cell));
      fringe = mix(shape, clamp(shape * 1.15 + dots * smoothstep(0.08, 0.55, shape) * 0.28, 0.0, 1.0), 0.5 * uHalftoneGlobal);
    }

    float alpha = fringe * uOpacity;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(uOutlineColor, alpha);
    #include <colorspace_fragment>
  }
`;

function seededHash(n) {
  let x = Math.imul(n, 374761393) + 1442695041;
  x = (x ^ (x >>> 13)) | 0;
  x = Math.imul(x, 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

/**
 * 3D Cartoon VFX System:
 * - Pooled cel-shaded billowing Toon Puff clouds (boost, skim spray, brush, updraft)
 * - Pooled expanding 3D Comic Starburst action rings (ring catch, barrel roll, thread, crash)
 * - Sweeping Studio-Ghibli / Wind-Waker curled wind ribbons floating through the sky
 * - Dynamic comic halftone ground/water drop shadow directly under the paper plane
 */
export function createCartoonFxSystem(scene, sharedUniforms) {
  const group = new THREE.Group();
  scene.add(group);

  // 1. Pooled Cel-Shaded Toon Puff Clouds (Layer 0 so they even get crisp comic ink outlines!)
  const puffGeo = new THREE.IcosahedronGeometry(0.62, 1);
  const puffMat = createCelMaterial(sharedUniforms, {
    color: '#ffffff',
    rimStrength: 0.52,
    halftoneScale: 5.5,
    halftoneAmount: 0.32,
  });
  const puffsMesh = new THREE.InstancedMesh(puffGeo, puffMat, MAX_PUFFS);
  puffsMesh.frustumCulled = false;
  puffsMesh.count = 0;
  for (let i = 0; i < MAX_PUFFS; i++) {
    puffsMesh.setColorAt(i, PUFF_WHITE);
  }
  if (puffsMesh.instanceColor) puffsMesh.instanceColor.needsUpdate = true;
  group.add(puffsMesh);

  const puffs = [];
  for (let i = 0; i < MAX_PUFFS; i++) {
    puffs.push({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      age: 0,
      life: 0.6,
      maxScale: 1.0,
      rot: 0,
      vrot: 0,
      color: PUFF_WHITE.clone(),
    });
  }
  let puffCursor = 0;
  let puffColorsDirty = false;

  // 2. Pooled 3D Comic Starburst Action Rings (Layer 1 transparent FX)
  const burstGeo = new THREE.PlaneGeometry(2.0, 2.0, 1, 1);
  const burstMat = new THREE.ShaderMaterial({
    vertexShader: BURST_VERT,
    fragmentShader: BURST_FRAG,
    uniforms: {
      uOutlineColor: sharedUniforms.uOutlineColor,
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
  const burstsMesh = new THREE.InstancedMesh(burstGeo, burstMat, MAX_BURSTS);
  burstsMesh.frustumCulled = false;
  burstsMesh.count = 0;
  burstsMesh.renderOrder = 6;
  burstsMesh.layers.set(1);
  for (let i = 0; i < MAX_BURSTS; i++) {
    burstsMesh.setColorAt(i, PUFF_GOLD);
  }
  if (burstsMesh.instanceColor) burstsMesh.instanceColor.needsUpdate = true;
  group.add(burstsMesh);

  const bursts = [];
  for (let i = 0; i < MAX_BURSTS; i++) {
    bursts.push({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      age: 0,
      life: 0.42,
      startScale: 1.2,
      endScale: 6.0,
      spin: 0,
      color: PUFF_GOLD.clone(),
    });
  }
  let burstCursor = 0;

  // 3. Sweeping 3D Curled Wind Gust Ribbons (Layer 1)
  const windCurlGeo = createWindCurlGeometry();
  const windPhases = new Float32Array(WIND_GUST_COUNT);
  for (let i = 0; i < WIND_GUST_COUNT; i++) {
    windPhases[i] = i / WIND_GUST_COUNT;
  }
  windCurlGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(windPhases, 1));
  const windCurlMat = new THREE.ShaderMaterial({
    vertexShader: WIND_CURL_VERT,
    fragmentShader: WIND_CURL_FRAG,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uColorA: { value: new THREE.Color('#fffdf6') },
      uColorB: { value: new THREE.Color('#62e3ff') },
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
  const windCurlsMesh = new THREE.InstancedMesh(windCurlGeo, windCurlMat, WIND_GUST_COUNT);
  windCurlsMesh.frustumCulled = false;
  windCurlsMesh.renderOrder = 4;
  windCurlsMesh.layers.set(1);
  group.add(windCurlsMesh);

  const windGusts = [];
  for (let i = 0; i < WIND_GUST_COUNT; i++) {
    windGusts.push({
      x: (seededHash(i * 19 + 5) - 0.5) * WIND_GUST_SPAN,
      y: 12 + seededHash(i * 31 + 11) * 44,
      z: (seededHash(i * 47 + 17) - 0.5) * WIND_GUST_SPAN,
      yaw: (seededHash(i * 61 + 23) - 0.5) * 0.6,
      scale: 0.8 + seededHash(i * 73 + 29) * 0.65,
      speed: 7.0 + seededHash(i * 89 + 37) * 6.0,
    });
  }

  // 4. Dynamic Comic Ground/Water Drop Shadow Under Paper Plane (Layer 1)
  const shadowGeo = new THREE.PlaneGeometry(4.2, 4.8, 1, 1);
  shadowGeo.rotateX(-Math.PI * 0.5);
  const shadowMat = new THREE.ShaderMaterial({
    vertexShader: SHADOW_VERT,
    fragmentShader: SHADOW_FRAG,
    uniforms: {
      uOutlineColor: sharedUniforms.uOutlineColor,
      uOpacity: { value: 0.0 },
      uHalftoneGlobal: sharedUniforms.uHalftoneGlobal,
    },
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.renderOrder = 3;
  shadowMesh.layers.set(1);
  shadowMesh.frustumCulled = false;
  group.add(shadowMesh);

  let boostPuffTimer = 0;
  let skimPuffTimer = 0;

  function spawnPuff(x, y, z, vx, vy, vz, maxScale = 1.0, life = 0.55, color = PUFF_WHITE) {
    const p = puffs[puffCursor];
    puffCursor = (puffCursor + 1) % MAX_PUFFS;
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.age = 0;
    p.life = life;
    p.maxScale = maxScale;
    p.rot = Math.random() * Math.PI * 2;
    p.vrot = (Math.random() - 0.5) * 5.0;
    p.color.copy(color);
    puffColorsDirty = true;
  }

  function spawnPuffCluster(x, y, z, count = 6, color = PUFF_WHITE, spread = 4.5, size = 1.05) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const spd = spread * (0.55 + Math.random() * 0.65);
      spawnPuff(
        x + Math.cos(a) * 0.8,
        y + (Math.random() - 0.5) * 0.6,
        z + Math.sin(a) * 0.8,
        Math.cos(a) * spd,
        1.2 + Math.random() * 2.8,
        Math.sin(a) * spd,
        size * (0.75 + Math.random() * 0.55),
        0.48 + Math.random() * 0.32,
        color
      );
    }
  }

  function spawnStarburst(x, y, z, colorHex = '#ffd23a', endScale = 6.2, life = 0.42) {
    const b = bursts[burstCursor];
    burstCursor = (burstCursor + 1) % MAX_BURSTS;
    b.active = true;
    b.x = x;
    b.y = y;
    b.z = z;
    b.age = 0;
    b.life = life;
    b.startScale = 0.9;
    b.endScale = endScale;
    b.spin = Math.random() * Math.PI * 2;
    b.color.set(colorHex);
  }

  function update(dt, elapsedTime, planeState, camera, mode, currentAtmo) {
    const px = planeState.position.x;
    const py = planeState.position.y;
    const pz = planeState.position.z;

    // Tint wind curl accent to match biome rim cyan
    windCurlMat.uniforms.uColorB.value.copy(currentAtmo.rimCyan);

    // 1. Emit playful cartoon puffs when boosting or skimming low over water/meadow
    if (mode === 'playing' && !planeState.crashed) {
      if (planeState.isBoosting || planeState.surgeTimer > 0.25) {
        boostPuffTimer += dt;
        if (boostPuffTimer >= 0.065) {
          boostPuffTimer = 0;
          const fx = -Math.sin(planeState.yaw);
          const fz = -Math.cos(planeState.yaw);
          const col = Math.random() > 0.4 ? PUFF_WHITE : Math.random() > 0.5 ? PUFF_CYAN : PUFF_PINK;
          spawnPuff(
            px - fx * 1.9 + (Math.random() - 0.5) * 0.9,
            py + (Math.random() - 0.5) * 0.5,
            pz - fz * 1.9 + (Math.random() - 0.5) * 0.9,
            -fx * 3.5 + (Math.random() - 0.5) * 2.2,
            0.8 + Math.random() * 1.4,
            -fz * 3.5 + (Math.random() - 0.5) * 2.2,
            0.78 + Math.random() * 0.48,
            0.46,
            col
          );
        }
      }

      if (planeState.isSkimming) {
        skimPuffTimer += dt;
        if (skimPuffTimer >= 0.055) {
          skimPuffTimer = 0;
          const rx = Math.cos(planeState.yaw);
          const rz = -Math.sin(planeState.yaw);
          const sprayCol = planeState.isOverWater ? PUFF_SPRAY : PUFF_WHITE;
          // Twin cartoon wing-wake rooster-tail puffs!
          for (const side of [-1, 1]) {
            spawnPuff(
              px + rx * side * 1.35,
              py - 0.85,
              pz + rz * side * 1.35,
              rx * side * (3.2 + Math.random() * 2.4),
              2.6 + Math.random() * 2.2,
              rz * side * (3.2 + Math.random() * 2.4),
              0.72 + Math.random() * 0.42,
              0.48,
              sprayCol
            );
          }
        }
      }
    }

    // 2. Update & compact active Toon Puffs
    let visPuffs = 0;
    for (let i = 0; i < MAX_PUFFS; i++) {
      const p = puffs[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vx *= 1 - 2.6 * dt;
      p.vy *= 1 - 2.1 * dt;
      p.vz *= 1 - 2.6 * dt;
      p.rot += p.vrot * dt;

      const t = p.age / p.life;
      // Snappy cartoon pop-in (0..0.22), plump hold, swift shrink-out!
      const popScale =
        t < 0.22
          ? (t / 0.22) * (1.15 - 0.15 * (t / 0.22))
          : Math.pow(1.0 - (t - 0.22) / 0.78, 1.35);
      const s = Math.max(0.01, p.maxScale * popScale);

      _pos.set(p.x, p.y, p.z);
      _euler.set(p.rot, p.rot * 0.7, 0);
      _quat.setFromEuler(_euler);
      _scale.setScalar(s);
      _mat.compose(_pos, _quat, _scale);
      puffsMesh.setMatrixAt(visPuffs, _mat);
      puffsMesh.setColorAt(visPuffs, p.color);
      visPuffs++;
    }
    puffsMesh.count = visPuffs;
    if (visPuffs > 0) {
      puffsMesh.instanceMatrix.needsUpdate = true;
      if (puffsMesh.instanceColor) puffsMesh.instanceColor.needsUpdate = true;
    }

    // 3. Update billboarded 3D Comic Starburst Shockwaves
    let visBursts = 0;
    for (let i = 0; i < MAX_BURSTS; i++) {
      const b = bursts[i];
      if (!b.active) continue;
      b.age += dt;
      if (b.age >= b.life) {
        b.active = false;
        continue;
      }
      const t = b.age / b.life;
      const eased = 1.0 - Math.pow(1.0 - t, 2.8);
      // Scale expands quickly then pops away cleanly on the last 18%
      const shrinkOut = t > 0.78 ? 1.0 - (t - 0.78) / 0.22 : 1.0;
      const s = (b.startScale + (b.endScale - b.startScale) * eased) * Math.max(0.01, shrinkOut);

      _pos.set(b.x, b.y, b.z);
      _quat.copy(camera.quaternion);
      _euler.set(0, 0, b.spin + t * 1.4);
      // Spin in billboard plane
      _scale.setScalar(s);
      _mat.compose(_pos, _quat, _scale);
      // Apply local Z spin
      _mat.multiply(_matSpin.makeRotationZ(b.spin + t * 1.6));
      burstsMesh.setMatrixAt(visBursts, _mat);
      burstsMesh.setColorAt(visBursts, b.color);
      visBursts++;
    }
    burstsMesh.count = visBursts;
    if (visBursts > 0) {
      burstsMesh.instanceMatrix.needsUpdate = true;
      if (burstsMesh.instanceColor) burstsMesh.instanceColor.needsUpdate = true;
    }

    // 4. Update sweeping 3D Curled Wind Gust Ribbons wrapping around player
    const halfSpan = WIND_GUST_SPAN * 0.5;
    for (let i = 0; i < WIND_GUST_COUNT; i++) {
      const w = windGusts[i];
      w.z += w.speed * dt;
      w.x += Math.sin(elapsedTime * 0.6 + i) * 1.5 * dt;

      if (w.x - px > halfSpan) w.x -= WIND_GUST_SPAN;
      else if (w.x - px < -halfSpan) w.x += WIND_GUST_SPAN;
      if (w.z - pz > halfSpan) w.z -= WIND_GUST_SPAN;
      else if (w.z - pz < -halfSpan) w.z += WIND_GUST_SPAN;
      if (w.y - py > 34) w.y -= 68;
      else if (w.y - py < -34) w.y += 68;

      const minFloor = Math.max(WATER_LEVEL, getTerrainHeight(w.x, w.z)) + 4.5;
      const wy = Math.max(minFloor, w.y);

      _pos.set(w.x, wy, w.z);
      _euler.set(0, w.yaw, Math.sin(elapsedTime * 0.9 + i) * 0.14, 'YXZ');
      _quat.setFromEuler(_euler);
      _scale.setScalar(w.scale);
      _mat.compose(_pos, _quat, _scale);
      windCurlsMesh.setMatrixAt(i, _mat);
    }
    windCurlsMesh.instanceMatrix.needsUpdate = true;

    // 5. Dynamic Comic Ground/Water Drop Shadow right below the paper plane
    const terrainY = getTerrainHeight(px, pz);
    const overWater = terrainY <= WATER_LEVEL + 0.12;
    const surfY = overWater ? WATER_LEVEL : terrainY;
    const alt = Math.max(0, py - surfY);
    const shadowVis = THREE.MathUtils.clamp(1.0 - (alt - 2.0) / 36.0, 0, 1);

    if (shadowVis > 0.01) {
      shadowMesh.visible = true;
      shadowMesh.position.set(px, surfY + 0.16, pz);
      if (overWater) {
        _groundNormal.set(0, 1, 0);
      } else {
        getTerrainNormal(px, pz, _groundNormal, 1.5);
      }
      // Align shadow plane to terrain slope, then yaw to plane heading
      _quat.setFromUnitVectors(_up, _groundNormal);
      _euler.set(0, planeState.yaw, 0);
      _quatYaw.setFromEuler(_euler);
      shadowMesh.quaternion.copy(_quat).multiply(_quatYaw);

      const s = 0.85 + alt * 0.042;
      shadowMesh.scale.set(s, 1.0, s);
      shadowMat.uniforms.uOpacity.value = shadowVis * shadowVis * (overWater ? 0.34 : 0.44);
    } else {
      shadowMesh.visible = false;
      shadowMat.uniforms.uOpacity.value = 0.0;
    }
  }

  function dispose() {
    scene.remove(group);
    puffGeo.dispose();
    puffMat.dispose();
    burstGeo.dispose();
    burstMat.dispose();
    windCurlGeo.dispose();
    windCurlMat.dispose();
    shadowGeo.dispose();
    shadowMat.dispose();
  }

  return {
    update,
    spawnPuff,
    spawnPuffCluster,
    spawnStarburst,
    dispose,
  };
}

// Module-level scratch matrices/quaternions for burst spin & shadow yaw (zero allocations)
const _matSpin = new THREE.Matrix4();
const _quatYaw = new THREE.Quaternion();
