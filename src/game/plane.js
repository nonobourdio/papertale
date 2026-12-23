import * as THREE from 'three';
import { createPaperTexture } from './textures.js';
import { createCelMaterial } from './shaders/celMaterial.js';
import { WATER_LEVEL, getRiverCenterX, getTerrainHeight } from './terrainMath.js';

const TRAIL_POINTS = 42;

const TRAIL_VERTEX_SHADER = /* glsl */ `
  attribute float aProgress;
  attribute float aSide;
  varying float vProgress;
  varying float vSide;
  void main() {
    vProgress = aProgress;
    vSide = aSide;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * Iconic mesq.me chromatic comic contrail shader:
 * Crisp white ribbon core flanked by electric cyan (#62e3ff) on one edge
 * and hot pop-pink (#ff4fa6) on the opposite edge!
 */
const TRAIL_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uCoreColor;
  uniform vec3 uCyanColor;
  uniform vec3 uPinkColor;
  uniform float uOpacity;
  varying float vProgress;
  varying float vSide;

  void main() {
    float headFade = smoothstep(0.0, 0.06, vProgress);
    float tailFade = pow(1.0 - vProgress, 1.65);

    // Chromatic print-edge split across ribbon width (cyan left edge -> cream core -> hot pink right edge)
    vec3 col = uCoreColor;
    float cyanEdge = smoothstep(0.32, 0.08, vSide);
    float pinkEdge = smoothstep(0.68, 0.92, vSide);
    col = mix(col, uCyanColor, cyanEdge);
    col = mix(col, uPinkColor, pinkEdge);

    // Subtle crisp edge softness
    float edgeSoft = smoothstep(0.0, 0.08, vSide) * smoothstep(1.0, 0.92, vSide);
    float alpha = headFade * tailFade * edgeSoft * uOpacity;
    if (alpha < 0.005) discard;

    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

/**
 * Builds the comic cel-shaded origami paper plane with crisp indigo ink fold creases
 * and playful cyan / hot-pink / pop-yellow craft racing accents.
 */
function buildOrigamiPlaneMesh(sharedUniforms) {
  const root = new THREE.Group();
  const paperTex = createPaperTexture();

  // Main bright cream folded wings
  const wingGeo = new THREE.BufferGeometry();
  const wingPositions = new Float32Array([
    // Left main wing
    0.0, 0.0, -1.8,
    -1.48, 0.26, 1.4,
    -0.16, 0.06, 1.26,

    // Right main wing
    0.0, 0.0, -1.8,
    0.16, 0.06, 1.26,
    1.48, 0.26, 1.4,

    // Left upturned winglet fold
    -1.05, 0.18, 0.45,
    -1.56, 0.39, 1.32,
    -1.48, 0.26, 1.4,

    // Right upturned winglet fold
    1.05, 0.18, 0.45,
    1.48, 0.26, 1.4,
    1.56, 0.39, 1.32,
  ]);
  const wingUVs = new Float32Array([
    0.5, 0.0, 0.0, 1.0, 0.45, 0.95,
    0.5, 0.0, 0.55, 0.95, 1.0, 1.0,
    0.12, 0.65, 0.0, 0.98, 0.04, 1.0,
    0.88, 0.65, 0.96, 1.0, 1.0, 0.98,
  ]);
  wingGeo.setAttribute('position', new THREE.BufferAttribute(wingPositions, 3));
  wingGeo.setAttribute('uv', new THREE.BufferAttribute(wingUVs, 2));
  wingGeo.computeVertexNormals();

  const wingMat = createCelMaterial(sharedUniforms, {
    color: '#fffdf6',
    map: paperTex,
    rimStrength: 0.48,
    specularStrength: 0.18,
    halftoneScale: 5.0,
    halftoneAmount: 0.32,
    side: THREE.DoubleSide,
  });
  const wingsMesh = new THREE.Mesh(wingGeo, wingMat);
  root.add(wingsMesh);

  // Center folded belly keel (slightly cool lavender-cream shadow tint)
  const keelGeo = new THREE.BufferGeometry();
  const keelPositions = new Float32Array([
    0.0, 0.0, -1.8,
    -0.16, 0.06, 1.26,
    0.0, -0.48, 0.96,

    0.0, 0.0, -1.8,
    0.0, -0.48, 0.96,
    0.16, 0.06, 1.26,
  ]);
  keelGeo.setAttribute('position', new THREE.BufferAttribute(keelPositions, 3));
  keelGeo.computeVertexNormals();

  const keelMat = createCelMaterial(sharedUniforms, {
    color: '#e8e0ff',
    rimStrength: 0.42,
    halftoneScale: 5.0,
    halftoneAmount: 0.44,
    side: THREE.DoubleSide,
  });
  const keelMesh = new THREE.Mesh(keelGeo, keelMat);
  root.add(keelMesh);

  // Signature mesq.me playful sticker stripes: Hot Pink on left wing, Electric Cyan on right wing!
  const leftStripeGeo = new THREE.BufferGeometry();
  leftStripeGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(
      new Float32Array([
        -0.6, 0.15, 0.88,
        -1.3, 0.265, 1.18,
        -1.42, 0.282, 1.36,
        -0.6, 0.15, 0.88,
        -1.42, 0.282, 1.36,
        -0.66, 0.156, 1.18,
      ]),
      3
    )
  );
  leftStripeGeo.computeVertexNormals();
  const pinkMat = createCelMaterial(sharedUniforms, {
    color: '#ff4fa6',
    emissive: '#ff4fa6',
    emissiveIntensity: 0.18,
    rimStrength: 0.2,
    halftoneAmount: 0.0,
    side: THREE.DoubleSide,
  });
  root.add(new THREE.Mesh(leftStripeGeo, pinkMat));

  const rightStripeGeo = new THREE.BufferGeometry();
  rightStripeGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(
      new Float32Array([
        0.6, 0.15, 0.88,
        1.42, 0.282, 1.36,
        1.3, 0.265, 1.18,
        0.6, 0.15, 0.88,
        0.66, 0.156, 1.18,
        1.42, 0.282, 1.36,
      ]),
      3
    )
  );
  rightStripeGeo.computeVertexNormals();
  const cyanMat = createCelMaterial(sharedUniforms, {
    color: '#62e3ff',
    emissive: '#62e3ff',
    emissiveIntensity: 0.18,
    rimStrength: 0.2,
    halftoneAmount: 0.0,
    side: THREE.DoubleSide,
  });
  root.add(new THREE.Mesh(rightStripeGeo, cyanMat));

  // Pop-yellow nose tip accent sticker!
  const noseAccentGeo = new THREE.BufferGeometry();
  noseAccentGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(
      new Float32Array([
        0.0, 0.025, -1.78,
        -0.34, 0.085, -1.04,
        -0.06, 0.042, -1.08,

        0.0, 0.025, -1.78,
        0.06, 0.042, -1.08,
        0.34, 0.085, -1.04,
      ]),
      3
    )
  );
  noseAccentGeo.computeVertexNormals();
  const yellowMat = createCelMaterial(sharedUniforms, {
    color: '#ffd23a',
    emissive: '#ffd23a',
    emissiveIntensity: 0.16,
    rimStrength: 0.15,
    halftoneAmount: 0.0,
    side: THREE.DoubleSide,
  });
  root.add(new THREE.Mesh(noseAccentGeo, yellowMat));

  // Crisp hand-inked #1b1540 outline & fold crease lines along every paper fold!
  const inkLinesGeo = new THREE.BufferGeometry();
  inkLinesGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(
      new Float32Array([
        // Left leading & trailing edges + spine crease
        0.0, 0.01, -1.81,   -1.49, 0.27, 1.41,
        -1.49, 0.27, 1.41,  -0.16, 0.07, 1.27,
        0.0, 0.01, -1.81,   -0.16, 0.07, 1.27,
        // Right leading & trailing edges + spine crease
        0.0, 0.01, -1.81,   1.49, 0.27, 1.41,
        1.49, 0.27, 1.41,   0.16, 0.07, 1.27,
        0.0, 0.01, -1.81,   0.16, 0.07, 1.27,
        // Belly keel ridge & rear notch
        0.0, 0.0, -1.81,    0.0, -0.49, 0.96,
        -0.16, 0.06, 1.27,  0.0, -0.49, 0.96,
        0.16, 0.06, 1.27,   0.0, -0.49, 0.96,
        // Winglet creases
        -1.05, 0.19, 0.45,  -1.57, 0.4, 1.32,
        -1.57, 0.4, 1.32,   -1.49, 0.27, 1.41,
        1.05, 0.19, 0.45,   1.57, 0.4, 1.32,
        1.57, 0.4, 1.32,    1.49, 0.27, 1.41,
      ]),
      3
    )
  );
  const inkLineMat = new THREE.LineBasicMaterial({
    color: '#1b1540',
    transparent: true,
    opacity: 0.92,
  });
  const inkLines = new THREE.LineSegments(inkLinesGeo, inkLineMat);
  root.add(inkLines);

  const dispose = () => {
    [wingGeo, keelGeo, leftStripeGeo, rightStripeGeo, noseAccentGeo, inkLinesGeo].forEach((g) => g.dispose());
    [wingMat, keelMat, pinkMat, cyanMat, yellowMat, inkLineMat].forEach((m) => m.dispose());
    paperTex.dispose();
  };

  return { root, dispose };
}

/**
 * Zero-allocation mesq.me chromatic wingtip wind ribbon (white core + cyan & hot-pink edges).
 */
function createWindRibbon(scene) {
  const vertexCount = TRAIL_POINTS * 2;
  const positions = new Float32Array(vertexCount * 3);
  const progress = new Float32Array(vertexCount);
  const side = new Float32Array(vertexCount);
  const indices = [];

  for (let i = 0; i < TRAIL_POINTS; i++) {
    const p = i / (TRAIL_POINTS - 1);
    progress[i * 2] = p;
    progress[i * 2 + 1] = p;
    side[i * 2] = 0.0;
    side[i * 2 + 1] = 1.0;
    if (i < TRAIL_POINTS - 1) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aProgress', new THREE.BufferAttribute(progress, 1));
  geo.setAttribute('aSide', new THREE.BufferAttribute(side, 1));
  geo.setIndex(indices);

  const mat = new THREE.ShaderMaterial({
    vertexShader: TRAIL_VERTEX_SHADER,
    fragmentShader: TRAIL_FRAGMENT_SHADER,
    uniforms: {
      uCoreColor: { value: new THREE.Color('#fffdf6') },
      uCyanColor: { value: new THREE.Color('#62e3ff') },
      uPinkColor: { value: new THREE.Color('#ff4fa6') },
      uOpacity: { value: 0.65 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  scene.add(mesh);

  const centerHistory = new Float32Array(TRAIL_POINTS * 3);
  const sideHistory = new Float32Array(TRAIL_POINTS * 3);
  let initialized = false;

  function reset(worldPos) {
    for (let i = 0; i < TRAIL_POINTS; i++) {
      centerHistory[i * 3] = worldPos.x;
      centerHistory[i * 3 + 1] = worldPos.y;
      centerHistory[i * 3 + 2] = worldPos.z;
      sideHistory[i * 3] = 0;
      sideHistory[i * 3 + 1] = 0.06;
      sideHistory[i * 3 + 2] = 0;
    }
    initialized = true;
  }

  function update(worldPos, ribbonRightVec, width, opacity) {
    if (!initialized) reset(worldPos);

    for (let i = TRAIL_POINTS - 1; i > 0; i--) {
      const dst = i * 3;
      const src = (i - 1) * 3;
      centerHistory[dst] = centerHistory[src];
      centerHistory[dst + 1] = centerHistory[src + 1];
      centerHistory[dst + 2] = centerHistory[src + 2];
      sideHistory[dst] = sideHistory[src];
      sideHistory[dst + 1] = sideHistory[src + 1];
      sideHistory[dst + 2] = sideHistory[src + 2];
    }

    centerHistory[0] = worldPos.x;
    centerHistory[1] = worldPos.y;
    centerHistory[2] = worldPos.z;
    sideHistory[0] = ribbonRightVec.x * width;
    sideHistory[1] = ribbonRightVec.y * width;
    sideHistory[2] = ribbonRightVec.z * width;

    const posAttr = geo.attributes.position;
    const arr = posAttr.array;

    for (let i = 0; i < TRAIL_POINTS; i++) {
      const taper = 1.0 - (i / (TRAIL_POINTS - 1)) * 0.68;
      const cx = centerHistory[i * 3];
      const cy = centerHistory[i * 3 + 1];
      const cz = centerHistory[i * 3 + 2];
      const sx = sideHistory[i * 3] * taper;
      const sy = sideHistory[i * 3 + 1] * taper;
      const sz = sideHistory[i * 3 + 2] * taper;

      const v0 = i * 6;
      arr[v0] = cx - sx;
      arr[v0 + 1] = cy - sy;
      arr[v0 + 2] = cz - sz;
      arr[v0 + 3] = cx + sx;
      arr[v0 + 4] = cy + sy;
      arr[v0 + 5] = cz + sz;
    }

    posAttr.needsUpdate = true;
    mat.uniforms.uOpacity.value = opacity;
  }

  function dispose() {
    geo.dispose();
    mat.dispose();
  }

  return { update, reset, dispose };
}

const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _leftTipLocal = new THREE.Vector3(-1.48, 0.26, 1.4);
const _rightTipLocal = new THREE.Vector3(1.48, 0.26, 1.4);
const _leftTipWorld = new THREE.Vector3();
const _rightTipWorld = new THREE.Vector3();

/**
 * Player-controlled comic origami paper plane with silky energy-conserving gliding,
 * cushion-breeze protection, chromatic trails, and Wind Rush tailwind synergy.
 */
export function createPaperPlane(scene, sharedUniforms) {
  const { root: modelRoot, dispose: disposeModel } = buildOrigamiPlaneMesh(sharedUniforms);

  const container = new THREE.Group();
  container.add(modelRoot);
  scene.add(container);

  const leftTrail = createWindRibbon(scene);
  const rightTrail = createWindRibbon(scene);

  const state = {
    position: new THREE.Vector3(getRiverCenterX(0), 34, 0),
    velocity: new THREE.Vector3(0, 0, -27),
    yaw: 0,
    pitch: -0.04,
    roll: 0,
    speed: 27,
    breeze: 1.0,
    surgeTimer: 0,
    altitudeAboveGround: 28,
    isSkimming: false,
    isOverWater: false,
    isBoosting: false,
    justCushioned: false,
    inThermal: false,
    distanceFlown: 0,
    elapsed: 0,
    cushionCooldown: 0,
  };

  function syncTransform(dt, steerInput, tailwindBoost = 0) {
    container.position.copy(state.position);
    _euler.set(state.pitch, state.yaw, state.roll, 'YXZ');
    container.quaternion.setFromEuler(_euler);

    const flutter = Math.sin(state.elapsed * 4.0) * 0.02;
    const speedRatio = THREE.MathUtils.clamp((state.speed - 18) / 32, 0, 1);
    modelRoot.rotation.z = flutter - steerInput * 0.065;
    modelRoot.rotation.x = Math.cos(state.elapsed * 2.6) * 0.012 + (state.isBoosting ? 0.035 : 0);
    const flex = 1.0 + Math.sin(state.elapsed * 6.5) * 0.01 + (state.isBoosting ? 0.028 : 0);
    modelRoot.scale.set(flex, 1.0 / Math.sqrt(flex), 1.0);

    container.updateMatrixWorld(true);

    _leftTipWorld.copy(_leftTipLocal).applyMatrix4(container.matrixWorld);
    _rightTipWorld.copy(_rightTipLocal).applyMatrix4(container.matrixWorld);
    _right.set(1, 0, 0).applyQuaternion(container.quaternion).normalize();

    const ribbonOpacity =
      0.34 +
      speedRatio * 0.32 +
      (state.isBoosting ? 0.22 : 0) +
      (state.surgeTimer > 0 ? 0.22 : 0) +
      tailwindBoost * 0.22;
    const ribbonWidth =
      0.11 +
      speedRatio * 0.065 +
      (state.isBoosting || state.surgeTimer > 0 || tailwindBoost > 0.2 ? 0.06 : 0);

    if (dt > 0) {
      leftTrail.update(_leftTipWorld, _right, ribbonWidth, Math.min(ribbonOpacity, 0.92));
      rightTrail.update(_rightTipWorld, _right, ribbonWidth, Math.min(ribbonOpacity, 0.92));
    }
  }

  function teleportTo(wx, wz, yaw = 0) {
    const groundY = Math.max(WATER_LEVEL, getTerrainHeight(wx, wz));
    state.position.set(wx, Math.max(28, groundY + 22), wz);
    state.yaw = yaw;
    state.pitch = -0.04;
    state.roll = 0;
    state.speed = 28;
    state.breeze = 1.0;
    state.surgeTimer = 0.6;
    syncTransform(0, 0, 0);
    leftTrail.reset(_leftTipWorld);
    rightTrail.reset(_rightTipWorld);
  }

  function resetToValley() {
    state.distanceFlown = 0;
    state.justCushioned = false;
    teleportTo(getRiverCenterX(0), 0, 0);
  }

  function triggerRingSurge(extraSpeed = 6.0) {
    state.surgeTimer = 1.25;
    state.breeze = Math.min(1.0, state.breeze + 0.38);
    state.speed = Math.min(54, Math.max(state.speed + extraSpeed, 33));
  }

  function triggerPlayfulHop() {
    state.breeze = Math.min(1.0, state.breeze + 0.22);
    state.pitch = Math.min(0.45, Math.max(state.pitch + 0.12, 0.15));
    state.speed = Math.min(52, state.speed + 3.5);
  }

  function update(dt, input, mode, thermalStrength = 0, tailwindBoost = 0) {
    state.elapsed += dt;
    state.justCushioned = false;
    state.inThermal = thermalStrength > 0.01;
    if (state.cushionCooldown > 0) state.cushionCooldown -= dt;
    if (state.surgeTimer > 0) state.surgeTimer = Math.max(0, state.surgeTimer - dt);

    let steer = 0;
    let pitchCmd = 0;
    let boostCmd = false;

    if (mode === 'title') {
      const lookAheadZ = state.position.z - 55;
      const targetX = getRiverCenterX(lookAheadZ) + Math.sin(state.elapsed * 0.28) * 18;
      const desiredHeading = Math.atan2(-(targetX - state.position.x), -(lookAheadZ - state.position.z));
      let angleDiff = desiredHeading - state.yaw;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

      steer = THREE.MathUtils.clamp(-angleDiff * 1.4, -0.75, 0.75);
      const groundAhead = Math.max(WATER_LEVEL, getTerrainHeight(state.position.x, state.position.z - 25));
      const targetY = Math.max(26, groundAhead + 18) + Math.sin(state.elapsed * 0.45) * 4.5;
      pitchCmd = THREE.MathUtils.clamp((targetY - state.position.y) * 0.06, -0.4, 0.45);
    } else if (mode === 'playing') {
      steer = input.steer;
      pitchCmd = input.pitch;
      boostCmd = input.boost;
    }

    // Player-owned rolling & gentle, unforced horizontal glide:
    // - Active steering banks smoothly (and counter-steering flattens briskly when the player asks)
    // - Releasing input lets the plane hold its lean and VERY slowly settle back to horizontal
    // - Automatic horizontal turn from banking alone is relaxed so the plane never feels yanked
    const targetRoll = -steer * 0.78;
    let rollRate;
    if (Math.abs(steer) > 0.02) {
      const counterSteering = steer * state.roll > 0.01;
      rollRate = counterSteering ? 6.8 : 4.6;
    } else {
      // Very slow, organic paper-dihedral self-leveling so the game never feels forced
      rollRate = mode === 'title' ? 2.6 : 0.55;
    }
    state.roll = THREE.MathUtils.lerp(state.roll, targetRoll, 1 - Math.exp(-rollRate * dt));

    // Gentle bank-induced horizontal turn + direct player yaw authority while actively steering
    state.yaw += state.roll * 0.62 * dt - steer * 0.52 * dt;

    if (Math.abs(pitchCmd) > 0.02) {
      state.pitch += pitchCmd * 1.38 * dt;
    } else {
      // Very slow, relaxed pitch settling so dives and climbs hold naturally
      const pitchRelax = mode === 'title' ? 1.6 : 0.38;
      state.pitch = THREE.MathUtils.lerp(state.pitch, -0.035, 1 - Math.exp(-pitchRelax * dt));
    }

    if (state.speed < 18.5 && state.pitch > 0.2) {
      state.pitch -= (18.5 - state.speed) * 0.16 * dt;
    }
    state.pitch = THREE.MathUtils.clamp(state.pitch, -0.7, 0.58);

    // Breeze boost energy (super-charged during Wind Rush event!)
    const wantsBoost = boostCmd && (state.breeze > 0.04 || tailwindBoost > 0.4);
    state.isBoosting = wantsBoost;
    if (wantsBoost && tailwindBoost < 0.4) {
      state.breeze = Math.max(0, state.breeze - 0.32 * dt);
    } else {
      const regen =
        0.095 +
        (state.isSkimming ? 0.26 : 0) +
        (state.inThermal ? 0.45 : 0) +
        tailwindBoost * 0.55;
      state.breeze = Math.min(1.0, state.breeze + regen * dt);
    }

    const gravityAccel = -Math.sin(state.pitch) * 22.0;
    const cruiseTarget = 26.5 + tailwindBoost * 11.5;
    const drag = (state.speed - cruiseTarget) * 0.72;
    const boostThrust =
      (wantsBoost ? 17.5 : 0) +
      (state.surgeTimer > 0 ? 12.0 : 0) +
      tailwindBoost * 6.0;

    state.speed += (gravityAccel - drag + boostThrust) * dt;
    state.speed = THREE.MathUtils.clamp(state.speed, 16.5, 55.0);

    _euler.set(state.pitch, state.yaw, 0, 'YXZ');
    _forward.set(0, 0, -1).applyEuler(_euler).normalize();
    state.velocity.copy(_forward).multiplyScalar(state.speed);

    const naturalSink = -0.8 * (1.0 - THREE.MathUtils.clamp((state.speed - 24) / 24, 0, 0.8));
    const thermalLift = thermalStrength * 18.5;
    const boostLift = wantsBoost ? 3.0 : 0;
    state.velocity.y += naturalSink + thermalLift + boostLift;

    state.position.addScaledVector(state.velocity, dt);
    if (mode === 'playing') {
      state.distanceFlown += state.speed * dt;
    }

    if (state.position.y > 120) {
      state.position.y = THREE.MathUtils.lerp(state.position.y, 120, 1 - Math.exp(-3 * dt));
      if (state.pitch > 0) state.pitch *= 1 - 2 * dt;
    }

    const terrainY = getTerrainHeight(state.position.x, state.position.z);
    const surfaceY = Math.max(WATER_LEVEL, terrainY);
    state.isOverWater = terrainY <= WATER_LEVEL + 0.15;
    state.altitudeAboveGround = state.position.y - surfaceY;
    state.isSkimming = state.altitudeAboveGround < 3.8 && state.altitudeAboveGround > 0.7;

    const minClearance = 1.2;
    if (state.position.y < surfaceY + minClearance) {
      state.position.y = surfaceY + minClearance;
      if (state.pitch < 0.24) {
        state.pitch = THREE.MathUtils.lerp(state.pitch, 0.27, 0.65);
      }
      state.speed = Math.max(state.speed, 24.0);
      if (state.cushionCooldown <= 0) {
        state.justCushioned = true;
        state.cushionCooldown = 0.55;
      }
    }

    syncTransform(dt, steer, tailwindBoost);
  }

  function getForward(out) {
    _euler.set(state.pitch, state.yaw, 0, 'YXZ');
    return out.set(0, 0, -1).applyEuler(_euler).normalize();
  }

  function dispose() {
    disposeModel();
    leftTrail.dispose();
    rightTrail.dispose();
  }

  resetToValley();

  return {
    container,
    state,
    update,
    teleportTo,
    resetToValley,
    triggerRingSurge,
    triggerPlayfulHop,
    getForward,
    dispose,
  };
}
