import * as THREE from 'three';
import { createPaperTexture } from './textures.js';
import { createCelMaterial } from './shaders/celMaterial.js';
import { WATER_LEVEL, getRiverCenterX, getTerrainHeight } from './terrainMath.js';
import { PLANES, computeFlightStats, createDefaultProgress } from './progression.js';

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
 * Crisp core ribbon flanked by plane-themed left and right accent print edges.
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

    vec3 col = uCoreColor;
    float cyanEdge = smoothstep(0.32, 0.08, vSide);
    float pinkEdge = smoothstep(0.68, 0.92, vSide);
    col = mix(col, uCyanColor, cyanEdge);
    col = mix(col, uPinkColor, pinkEdge);

    float edgeSoft = smoothstep(0.0, 0.08, vSide) * smoothstep(1.0, 0.92, vSide);
    float alpha = headFade * tailFade * edgeSoft * uOpacity;
    if (alpha < 0.005) discard;

    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

/**
 * Returns origami vertex specs tailored to each unlockable plane silhouette:
 * - classic: balanced cream paper plane
 * - dart: sleek longer nose, narrow delta wings
 * - glider: wide high-aspect wings + tall upturned winglets
 * - nova: swept twin-tail starfighter origami
 */
function getPlaneShapeSpec(shape) {
  if (shape === 'dart') {
    return {
      noseZ: -2.18,
      wingSpan: 1.18,
      wingTipY: 0.2,
      wingTipZ: 1.48,
      innerX: 0.14,
      innerZ: 1.34,
      keelY: -0.44,
      keelZ: 1.06,
      wingletBaseX: 0.86,
      wingletBaseZ: 0.56,
      wingletTipX: 1.24,
      wingletTipY: 0.34,
      wingletTipZ: 1.42,
      twinTail: false,
    };
  }
  if (shape === 'glider') {
    return {
      noseZ: -1.72,
      wingSpan: 1.98,
      wingTipY: 0.34,
      wingTipZ: 1.18,
      innerX: 0.18,
      innerZ: 1.22,
      keelY: -0.46,
      keelZ: 0.92,
      wingletBaseX: 1.44,
      wingletBaseZ: 0.32,
      wingletTipX: 2.12,
      wingletTipY: 0.62,
      wingletTipZ: 1.12,
      twinTail: false,
    };
  }
  if (shape === 'nova') {
    return {
      noseZ: -2.05,
      wingSpan: 1.68,
      wingTipY: 0.24,
      wingTipZ: 1.42,
      innerX: 0.18,
      innerZ: 1.18,
      keelY: -0.48,
      keelZ: 0.98,
      wingletBaseX: 1.18,
      wingletBaseZ: 0.36,
      wingletTipX: 1.78,
      wingletTipY: 0.48,
      wingletTipZ: 1.34,
      twinTail: true,
    };
  }
  // Classic balanced origami fold
  return {
    noseZ: -1.8,
    wingSpan: 1.48,
    wingTipY: 0.26,
    wingTipZ: 1.4,
    innerX: 0.16,
    innerZ: 1.26,
    keelY: -0.48,
    keelZ: 0.96,
    wingletBaseX: 1.05,
    wingletBaseZ: 0.45,
    wingletTipX: 1.56,
    wingletTipY: 0.39,
    wingletTipZ: 1.32,
    twinTail: false,
  };
}

/**
 * Builds a comic cel-shaded origami paper plane mesh with crisp ink fold creases
 * and custom colorway/geometry for any plane in the shop catalog.
 */
function buildOrigamiPlaneMesh(sharedUniforms, paperTex, planeDef) {
  const root = new THREE.Group();
  const s = getPlaneShapeSpec(planeDef.shape);
  const c = planeDef.colors;
  const geometries = [];
  const materials = [];

  // Main folded wings + upturned winglets (+ optional twin dorsal tail fins for Nova)
  const wingVerts = [
    // Left main wing
    0.0, 0.0, s.noseZ,
    -s.wingSpan, s.wingTipY, s.wingTipZ,
    -s.innerX, 0.06, s.innerZ,

    // Right main wing
    0.0, 0.0, s.noseZ,
    s.innerX, 0.06, s.innerZ,
    s.wingSpan, s.wingTipY, s.wingTipZ,

    // Left upturned winglet fold
    -s.wingletBaseX, s.wingTipY * 0.68, s.wingletBaseZ,
    -s.wingletTipX, s.wingletTipY, s.wingletTipZ,
    -s.wingSpan, s.wingTipY, s.wingTipZ,

    // Right upturned winglet fold
    s.wingletBaseX, s.wingTipY * 0.68, s.wingletBaseZ,
    s.wingSpan, s.wingTipY, s.wingTipZ,
    s.wingletTipX, s.wingletTipY, s.wingletTipZ,
  ];

  const wingUVList = [
    0.5, 0.0, 0.0, 1.0, 0.45, 0.95,
    0.5, 0.0, 0.55, 0.95, 1.0, 1.0,
    0.12, 0.65, 0.0, 0.98, 0.04, 1.0,
    0.88, 0.65, 0.96, 1.0, 1.0, 0.98,
  ];

  if (s.twinTail) {
    wingVerts.push(
      // Left swept tail fin
      -0.46, 0.1, 0.42,
      -0.78, 0.64, 1.38,
      -0.52, 0.12, 1.34,
      // Right swept tail fin
      0.46, 0.1, 0.42,
      0.52, 0.12, 1.34,
      0.78, 0.64, 1.38
    );
    wingUVList.push(
      0.3, 0.4, 0.2, 1.0, 0.35, 1.0,
      0.7, 0.4, 0.65, 1.0, 0.8, 1.0
    );
  }

  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(wingVerts), 3));
  wingGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(wingUVList), 2));
  wingGeo.computeVertexNormals();
  geometries.push(wingGeo);

  const wingMat = createCelMaterial(sharedUniforms, {
    color: c.wing,
    map: paperTex,
    rimStrength: 0.48,
    specularStrength: 0.2,
    halftoneScale: 5.0,
    halftoneAmount: 0.32,
    side: THREE.DoubleSide,
  });
  materials.push(wingMat);
  root.add(new THREE.Mesh(wingGeo, wingMat));

  // Center folded belly keel
  const keelGeo = new THREE.BufferGeometry();
  keelGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(
      new Float32Array([
        0.0, 0.0, s.noseZ,
        -s.innerX, 0.06, s.innerZ,
        0.0, s.keelY, s.keelZ,

        0.0, 0.0, s.noseZ,
        0.0, s.keelY, s.keelZ,
        s.innerX, 0.06, s.innerZ,
      ]),
      3
    )
  );
  keelGeo.computeVertexNormals();
  geometries.push(keelGeo);

  const keelMat = createCelMaterial(sharedUniforms, {
    color: c.keel,
    rimStrength: 0.42,
    halftoneScale: 5.0,
    halftoneAmount: 0.44,
    side: THREE.DoubleSide,
  });
  materials.push(keelMat);
  root.add(new THREE.Mesh(keelGeo, keelMat));

  // Left & Right racing sticker stripes scaled proportionally to span
  const sx = s.wingSpan / 1.48;
  const sz = s.wingTipZ / 1.4;

  const leftStripeGeo = new THREE.BufferGeometry();
  leftStripeGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(
      new Float32Array([
        -0.6 * sx, s.wingTipY * 0.58, 0.88 * sz,
        -1.3 * sx, s.wingTipY * 1.02, 1.18 * sz,
        -1.42 * sx, s.wingTipY * 1.08, 1.36 * sz,
        -0.6 * sx, s.wingTipY * 0.58, 0.88 * sz,
        -1.42 * sx, s.wingTipY * 1.08, 1.36 * sz,
        -0.66 * sx, s.wingTipY * 0.6, 1.18 * sz,
      ]),
      3
    )
  );
  leftStripeGeo.computeVertexNormals();
  geometries.push(leftStripeGeo);

  const leftMat = createCelMaterial(sharedUniforms, {
    color: c.leftStripe,
    emissive: c.leftStripe,
    emissiveIntensity: 0.22,
    rimStrength: 0.2,
    halftoneAmount: 0.0,
    side: THREE.DoubleSide,
  });
  materials.push(leftMat);
  root.add(new THREE.Mesh(leftStripeGeo, leftMat));

  const rightStripeGeo = new THREE.BufferGeometry();
  rightStripeGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(
      new Float32Array([
        0.6 * sx, s.wingTipY * 0.58, 0.88 * sz,
        1.42 * sx, s.wingTipY * 1.08, 1.36 * sz,
        1.3 * sx, s.wingTipY * 1.02, 1.18 * sz,
        0.6 * sx, s.wingTipY * 0.58, 0.88 * sz,
        0.66 * sx, s.wingTipY * 0.6, 1.18 * sz,
        1.42 * sx, s.wingTipY * 1.08, 1.36 * sz,
      ]),
      3
    )
  );
  rightStripeGeo.computeVertexNormals();
  geometries.push(rightStripeGeo);

  const rightMat = createCelMaterial(sharedUniforms, {
    color: c.rightStripe,
    emissive: c.rightStripe,
    emissiveIntensity: 0.22,
    rimStrength: 0.2,
    halftoneAmount: 0.0,
    side: THREE.DoubleSide,
  });
  materials.push(rightMat);
  root.add(new THREE.Mesh(rightStripeGeo, rightMat));

  // Nose tip accent sticker
  const noseAccentGeo = new THREE.BufferGeometry();
  noseAccentGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(
      new Float32Array([
        0.0, 0.025, s.noseZ + 0.02,
        -0.34 * sx, 0.085, s.noseZ + 0.76,
        -0.06, 0.042, s.noseZ + 0.72,

        0.0, 0.025, s.noseZ + 0.02,
        0.06, 0.042, s.noseZ + 0.72,
        0.34 * sx, 0.085, s.noseZ + 0.76,
      ]),
      3
    )
  );
  noseAccentGeo.computeVertexNormals();
  geometries.push(noseAccentGeo);

  const noseMat = createCelMaterial(sharedUniforms, {
    color: c.nose,
    emissive: c.nose,
    emissiveIntensity: 0.2,
    rimStrength: 0.15,
    halftoneAmount: 0.0,
    side: THREE.DoubleSide,
  });
  materials.push(noseMat);
  root.add(new THREE.Mesh(noseAccentGeo, noseMat));

  // Crisp hand-inked outline & fold crease lines
  const inkVerts = [
    0.0, 0.01, s.noseZ - 0.01,  -s.wingSpan - 0.01, s.wingTipY + 0.01, s.wingTipZ + 0.01,
    -s.wingSpan - 0.01, s.wingTipY + 0.01, s.wingTipZ + 0.01,  -s.innerX, 0.07, s.innerZ + 0.01,
    0.0, 0.01, s.noseZ - 0.01,  -s.innerX, 0.07, s.innerZ + 0.01,

    0.0, 0.01, s.noseZ - 0.01,   s.wingSpan + 0.01, s.wingTipY + 0.01, s.wingTipZ + 0.01,
    s.wingSpan + 0.01, s.wingTipY + 0.01, s.wingTipZ + 0.01,    s.innerX, 0.07, s.innerZ + 0.01,
    0.0, 0.01, s.noseZ - 0.01,   s.innerX, 0.07, s.innerZ + 0.01,

    0.0, 0.0, s.noseZ - 0.01,    0.0, s.keelY - 0.01, s.keelZ,
    -s.innerX, 0.06, s.innerZ + 0.01,  0.0, s.keelY - 0.01, s.keelZ,
    s.innerX, 0.06, s.innerZ + 0.01,   0.0, s.keelY - 0.01, s.keelZ,

    -s.wingletBaseX, s.wingTipY * 0.68 + 0.01, s.wingletBaseZ,  -s.wingletTipX, s.wingletTipY + 0.01, s.wingletTipZ,
    -s.wingletTipX, s.wingletTipY + 0.01, s.wingletTipZ,        -s.wingSpan - 0.01, s.wingTipY + 0.01, s.wingTipZ + 0.01,
    s.wingletBaseX, s.wingTipY * 0.68 + 0.01, s.wingletBaseZ,    s.wingletTipX, s.wingletTipY + 0.01, s.wingletTipZ,
    s.wingletTipX, s.wingletTipY + 0.01, s.wingletTipZ,          s.wingSpan + 0.01, s.wingTipY + 0.01, s.wingTipZ + 0.01,
  ];
  if (s.twinTail) {
    inkVerts.push(
      -0.46, 0.11, 0.42,  -0.78, 0.65, 1.38,
      -0.78, 0.65, 1.38,  -0.52, 0.13, 1.34,
      0.46, 0.11, 0.42,    0.78, 0.65, 1.38,
      0.78, 0.65, 1.38,    0.52, 0.13, 1.34
    );
  }
  const inkLinesGeo = new THREE.BufferGeometry();
  inkLinesGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(inkVerts), 3));
  geometries.push(inkLinesGeo);

  const inkLineMat = new THREE.LineBasicMaterial({
    color: c.ink,
    transparent: true,
    opacity: 0.92,
  });
  materials.push(inkLineMat);
  root.add(new THREE.LineSegments(inkLinesGeo, inkLineMat));

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  };

  return {
    root,
    leftTip: new THREE.Vector3(-s.wingletTipX, s.wingletTipY, s.wingletTipZ),
    rightTip: new THREE.Vector3(s.wingletTipX, s.wingletTipY, s.wingletTipZ),
    dispose,
  };
}

/**
 * Zero-allocation chromatic wingtip wind ribbon.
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

  function setColors(coreHex, leftHex, rightHex) {
    mat.uniforms.uCoreColor.value.set(coreHex);
    mat.uniforms.uCyanColor.value.set(leftHex);
    mat.uniforms.uPinkColor.value.set(rightHex);
  }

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

  return { update, reset, setColors, dispose };
}

const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _leftTipLocal = new THREE.Vector3(-1.48, 0.26, 1.4);
const _rightTipLocal = new THREE.Vector3(1.48, 0.26, 1.4);
const _leftTipWorld = new THREE.Vector3();
const _rightTipWorld = new THREE.Vector3();

/**
 * Player-controlled comic origami paper plane with upgradeable gliding stats,
 * swappable 3D origami models, thermal riding, and ground/water crash detection.
 */
export function createPaperPlane(scene, sharedUniforms, initialPlaneDef = PLANES.classic) {
  const paperTex = createPaperTexture();
  const container = new THREE.Group();
  scene.add(container);

  const leftTrail = createWindRibbon(scene);
  const rightTrail = createWindRibbon(scene);

  let currentModel = null;
  let flightStats = computeFlightStats(createDefaultProgress());

  const state = {
    position: new THREE.Vector3(getRiverCenterX(0), 34, 0),
    velocity: new THREE.Vector3(0, 0, -26),
    yaw: 0,
    pitch: -0.04,
    roll: 0,
    speed: 26,
    breeze: 1.0,
    surgeTimer: 0,
    altitudeAboveGround: 28,
    isSkimming: false,
    isOverWater: false,
    isBoosting: false,
    inThermal: false,
    crashed: false,
    crashSurface: 'ground',
    crashTime: 0,
    distanceFlown: 0,
    elapsed: 0,
  };

  function setPlaneDef(planeDef) {
    const def = planeDef || PLANES.classic;
    if (currentModel) {
      container.remove(currentModel.root);
      currentModel.dispose();
    }
    currentModel = buildOrigamiPlaneMesh(sharedUniforms, paperTex, def);
    container.add(currentModel.root);
    _leftTipLocal.copy(currentModel.leftTip);
    _rightTipLocal.copy(currentModel.rightTip);
    leftTrail.setColors(def.colors.trailCore, def.colors.trailLeft, def.colors.trailRight);
    rightTrail.setColors(def.colors.trailCore, def.colors.trailLeft, def.colors.trailRight);
    syncTransform(0, 0);
    leftTrail.reset(_leftTipWorld);
    rightTrail.reset(_rightTipWorld);
  }

  function setFlightStats(nextStats) {
    if (nextStats) flightStats = nextStats;
  }

  function syncTransform(dt, steerInput) {
    container.position.copy(state.position);
    _euler.set(state.pitch, state.yaw, state.roll, 'YXZ');
    container.quaternion.setFromEuler(_euler);

    if (currentModel) {
      const modelRoot = currentModel.root;
      if (state.crashed) {
        modelRoot.rotation.z = Math.sin(state.crashTime * 14) * 0.08 * Math.exp(-state.crashTime * 4.5);
        modelRoot.rotation.x = 0.06;
        modelRoot.scale.set(1.0, 0.92, 0.96);
      } else {
        const flutter = Math.sin(state.elapsed * 4.0) * 0.02;
        modelRoot.rotation.z = flutter - steerInput * 0.065;
        modelRoot.rotation.x = Math.cos(state.elapsed * 2.6) * 0.012 + (state.isBoosting ? 0.035 : 0);
        const flex = 1.0 + Math.sin(state.elapsed * 6.5) * 0.01 + (state.isBoosting ? 0.028 : 0);
        modelRoot.scale.set(flex, 1.0 / Math.sqrt(flex), 1.0);
      }
    }

    container.updateMatrixWorld(true);

    _leftTipWorld.copy(_leftTipLocal).applyMatrix4(container.matrixWorld);
    _rightTipWorld.copy(_rightTipLocal).applyMatrix4(container.matrixWorld);
    _right.set(1, 0, 0).applyQuaternion(container.quaternion).normalize();

    const speedRatio = THREE.MathUtils.clamp((state.speed - 16) / 34, 0, 1);
    const crashFade = state.crashed ? Math.max(0, 1.0 - state.crashTime * 1.4) : 1.0;
    const ribbonOpacity =
      (0.34 +
        speedRatio * 0.32 +
        (state.isBoosting ? 0.22 : 0) +
        (state.surgeTimer > 0 ? 0.22 : 0)) *
      crashFade;
    const ribbonWidth =
      0.11 +
      speedRatio * 0.065 +
      (state.isBoosting || state.surgeTimer > 0 ? 0.06 : 0);

    if (dt > 0) {
      leftTrail.update(_leftTipWorld, _right, ribbonWidth, Math.min(ribbonOpacity, 0.92));
      rightTrail.update(_rightTipWorld, _right, ribbonWidth, Math.min(ribbonOpacity, 0.92));
    }
  }

  function findSafeSpawnY(wx, wz, clearance) {
    let maxGround = Math.max(WATER_LEVEL, getTerrainHeight(wx, wz));
    // Sample ahead along -Z so spawn always clears upcoming ridges cleanly
    for (let step = 1; step <= 4; step++) {
      const g = Math.max(WATER_LEVEL, getTerrainHeight(wx, wz - step * 18));
      if (g > maxGround) maxGround = g;
    }
    return Math.max(26, maxGround + clearance);
  }

  function resetForBiome(anchorX = 0, anchorZ = 0, isRunStart = false) {
    const wx = anchorX === 0 && anchorZ === 0 ? getRiverCenterX(0) : anchorX;
    const wz = anchorZ;
    const clearance = isRunStart ? flightStats.launchHeight : 24;
    const spawnY = findSafeSpawnY(wx, wz, clearance);

    state.position.set(wx, spawnY, wz);
    state.yaw = 0;
    state.pitch = -0.03;
    state.roll = 0;
    state.speed = isRunStart ? flightStats.launchSpeed : 26;
    state.breeze = 1.0;
    state.surgeTimer = isRunStart ? 0.55 : 0;
    state.distanceFlown = 0;
    state.crashed = false;
    state.crashTime = 0;
    state.isBoosting = false;
    state.isSkimming = false;
    state.inThermal = false;

    const surfY = Math.max(WATER_LEVEL, getTerrainHeight(wx, wz));
    state.altitudeAboveGround = spawnY - surfY;

    syncTransform(0, 0);
    leftTrail.reset(_leftTipWorld);
    rightTrail.reset(_rightTipWorld);
  }

  function triggerRingSurge() {
    state.surgeTimer = 1.15;
    state.breeze = Math.min(1.0, state.breeze + flightStats.ringBreezeRefill);
    state.speed = Math.min(flightStats.maxSpeed, Math.max(state.speed + flightStats.ringSurgeSpeed, flightStats.cruiseSpeed + 4));
  }

  function update(dt, input, mode, thermalStrength = 0) {
    state.elapsed += dt;
    state.inThermal = thermalStrength > 0.01;
    if (state.surgeTimer > 0) state.surgeTimer = Math.max(0, state.surgeTimer - dt);

    // Post-crash resting state on the ground/water
    if (mode === 'dead' || state.crashed) {
      state.crashTime += dt;
      state.isBoosting = false;
      state.isSkimming = false;
      state.speed = Math.max(0, state.speed - 45 * dt);
      state.pitch = THREE.MathUtils.lerp(state.pitch, -0.22, 1 - Math.exp(-5.0 * dt));
      state.roll = THREE.MathUtils.lerp(state.roll, 0.34, 1 - Math.exp(-4.0 * dt));
      syncTransform(dt, 0);
      return;
    }

    let steer = 0;
    let pitchCmd = 0;
    let boostCmd = false;

    if (mode === 'home') {
      // Smooth showcase autopilot high over the selected biome
      const lookAheadZ = state.position.z - 55;
      const targetX =
        state.position.x + Math.sin(state.elapsed * 0.25) * 26 - (state.position.x - getRiverCenterX(lookAheadZ)) * 0.22;
      const desiredHeading = Math.atan2(-(targetX - state.position.x), -(lookAheadZ - state.position.z));
      let angleDiff = desiredHeading - state.yaw;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

      steer = THREE.MathUtils.clamp(-angleDiff * 1.2, -0.65, 0.65);
      const groundAhead = Math.max(
        WATER_LEVEL,
        getTerrainHeight(state.position.x, state.position.z - 28),
        getTerrainHeight(state.position.x, state.position.z - 56)
      );
      const targetY = Math.max(28, groundAhead + 20) + Math.sin(state.elapsed * 0.45) * 4.0;
      pitchCmd = THREE.MathUtils.clamp((targetY - state.position.y) * 0.075, -0.35, 0.48);
    } else if (mode === 'playing') {
      steer = input.steer;
      pitchCmd = input.pitch;
      boostCmd = input.boost;
    }

    // Player-owned unforced rolling & gentle horizontal glide (per AGENTS.md)
    const handling = flightStats.handlingMul;
    const targetRoll = -steer * 0.78;
    let rollRate;
    if (Math.abs(steer) > 0.02) {
      const counterSteering = steer * state.roll > 0.01;
      rollRate = (counterSteering ? 6.8 : 4.6) * handling;
    } else {
      rollRate = mode === 'home' ? 2.6 : 0.55;
    }
    state.roll = THREE.MathUtils.lerp(state.roll, targetRoll, 1 - Math.exp(-rollRate * dt));
    state.yaw += state.roll * 0.62 * dt - steer * 0.52 * handling * dt;

    if (Math.abs(pitchCmd) > 0.02) {
      state.pitch += pitchCmd * 1.38 * handling * dt;
    } else {
      const pitchRelax = mode === 'home' ? 1.6 : 0.38;
      state.pitch = THREE.MathUtils.lerp(state.pitch, -0.04, 1 - Math.exp(-pitchRelax * dt));
    }

    // Energy stall softness: climbing steeply when slow gently drops the nose
    const stallSpeed = flightStats.minSpeed + 3.2;
    if (mode === 'playing' && state.speed < stallSpeed && state.pitch > 0.1) {
      state.pitch -= (stallSpeed - state.speed) * 0.24 * dt;
    }
    state.pitch = THREE.MathUtils.clamp(state.pitch, -0.72, 0.54);

    // Breeze boost tank (upgradeable capacity & regen)
    const wantsBoost = mode === 'playing' && boostCmd && state.breeze > 0.03;
    state.isBoosting = wantsBoost;
    if (wantsBoost) {
      state.breeze = Math.max(0, state.breeze - flightStats.boostDrainRate * dt);
    } else {
      const regen =
        flightStats.boostRegenRate +
        (state.isSkimming ? 0.22 : 0) +
        (state.inThermal ? 0.42 : 0);
      state.breeze = Math.min(1.0, state.breeze + regen * dt);
    }

    // Energy-conserving glider speed & lift
    const cruiseTarget = mode === 'home' ? 26.5 : flightStats.cruiseSpeed;
    const gravityAccel = -Math.sin(state.pitch) * 23.5;
    const drag = (state.speed - cruiseTarget) * 0.68;
    const boostThrust = (wantsBoost ? flightStats.boostThrust : 0) + (state.surgeTimer > 0 ? 11.5 : 0);

    state.speed += (gravityAccel - drag + boostThrust) * dt;
    state.speed = THREE.MathUtils.clamp(
      state.speed,
      flightStats.minSpeed,
      mode === 'home' ? 36.0 : flightStats.maxSpeed
    );

    _euler.set(state.pitch, state.yaw, 0, 'YXZ');
    _forward.set(0, 0, -1).applyEuler(_euler).normalize();
    state.velocity.copy(_forward).multiplyScalar(state.speed);

    // Natural glide sink scales with Glide Wings upgrade & plane design so upgrades visibly increase distance
    const speedLiftBonus = THREE.MathUtils.clamp((state.speed - 22) / 30, 0, 0.55);
    const naturalSink = mode === 'home' ? 0 : -flightStats.sinkRate * (1.0 - speedLiftBonus * 0.45);
    const thermalLift = thermalStrength * 19.0 * flightStats.thermalLiftMul;
    const boostLift = wantsBoost ? flightStats.boostLift : 0;
    state.velocity.y += naturalSink + thermalLift + boostLift;

    const prevX = state.position.x;
    const prevZ = state.position.z;
    state.position.addScaledVector(state.velocity, dt);

    if (mode === 'playing') {
      const dx = state.position.x - prevX;
      const dz = state.position.z - prevZ;
      state.distanceFlown += Math.hypot(dx, dz);
    }

    // Soft upper sky ceiling
    if (state.position.y > 120) {
      state.position.y = THREE.MathUtils.lerp(state.position.y, 120, 1 - Math.exp(-3 * dt));
      if (state.pitch > 0) state.pitch *= 1 - 2 * dt;
    }

    const terrainY = getTerrainHeight(state.position.x, state.position.z);
    const surfaceY = Math.max(WATER_LEVEL, terrainY);
    state.isOverWater = terrainY <= WATER_LEVEL + 0.18;
    state.altitudeAboveGround = state.position.y - surfaceY;
    state.isSkimming = mode === 'playing' && state.altitudeAboveGround < 4.0 && state.altitudeAboveGround > 0.9;

    if (mode === 'home') {
      // Showcase autopilot never crashes
      const safeFloor = surfaceY + 12.0;
      if (state.position.y < safeFloor) {
        state.position.y = safeFloor;
        state.pitch = Math.max(state.pitch, 0.18);
      }
    } else if (mode === 'playing') {
      // Ground or water collision => DIE!
      const crashClearance = 0.8;
      if (state.position.y <= surfaceY + crashClearance) {
        state.position.y = surfaceY + crashClearance;
        state.altitudeAboveGround = 0;
        state.crashed = true;
        state.crashSurface = state.isOverWater ? 'water' : 'ground';
        state.crashTime = 0;
        state.isBoosting = false;
        state.isSkimming = false;
      }
    }

    syncTransform(dt, steer);
  }

  function getForward(out) {
    _euler.set(state.pitch, state.yaw, 0, 'YXZ');
    return out.set(0, 0, -1).applyEuler(_euler).normalize();
  }

  function dispose() {
    if (currentModel) currentModel.dispose();
    paperTex.dispose();
    leftTrail.dispose();
    rightTrail.dispose();
  }

  setPlaneDef(initialPlaneDef);
  resetForBiome(0, 0, false);

  return {
    container,
    state,
    update,
    setPlaneDef,
    setFlightStats,
    resetForBiome,
    triggerRingSurge,
    getForward,
    dispose,
  };
}
