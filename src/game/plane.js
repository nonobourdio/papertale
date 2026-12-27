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
      craneCrest: false,
      canards: false,
    };
  }
  if (shape === 'crane') {
    return {
      noseZ: -1.85,
      wingSpan: 1.84,
      wingTipY: 0.44,
      wingTipZ: 1.08,
      innerX: 0.17,
      innerZ: 1.2,
      keelY: -0.44,
      keelZ: 0.92,
      wingletBaseX: 1.24,
      wingletBaseZ: 0.28,
      wingletTipX: 2.02,
      wingletTipY: 0.14,
      wingletTipZ: 1.36,
      twinTail: false,
      craneCrest: true,
      canards: false,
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
      craneCrest: false,
      canards: false,
    };
  }
  if (shape === 'comet') {
    return {
      noseZ: -2.26,
      wingSpan: 1.46,
      wingTipY: 0.16,
      wingTipZ: 1.5,
      innerX: 0.16,
      innerZ: 1.34,
      keelY: -0.46,
      keelZ: 1.05,
      wingletBaseX: 1.02,
      wingletBaseZ: 0.48,
      wingletTipX: 1.54,
      wingletTipY: 0.48,
      wingletTipZ: 1.44,
      twinTail: true,
      craneCrest: false,
      canards: true,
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
      craneCrest: false,
      canards: false,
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
    craneCrest: false,
    canards: false,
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

  // Main folded wings + upturned winglets (+ optional twin dorsal tail fins, crane crest, or forward canards)
  const wingVerts = [
    // Left main wing
    0.0, 0.0, s.noseZ,
    -s.wingSpan, s.wingTipY, s.wingTipZ,
    -s.innerX, 0.06, s.innerZ,

    // Right main wing
    0.0, 0.0, s.noseZ,
    s.innerX, 0.06, s.innerZ,
    s.wingSpan, s.wingTipY, s.wingTipZ,

    // Left upturned/gull winglet fold
    -s.wingletBaseX, s.wingTipY * 0.68, s.wingletBaseZ,
    -s.wingletTipX, s.wingletTipY, s.wingletTipZ,
    -s.wingSpan, s.wingTipY, s.wingTipZ,

    // Right upturned/gull winglet fold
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

  if (s.craneCrest) {
    wingVerts.push(
      // Folded origami crane neck & head crest
      0.0, 0.02, s.noseZ + 0.35,
      -0.08, 0.06, s.noseZ + 0.88,
      0.0, 0.52, s.noseZ - 0.42,
      0.0, 0.02, s.noseZ + 0.35,
      0.0, 0.52, s.noseZ - 0.42,
      0.08, 0.06, s.noseZ + 0.88,
      // Raised origami crane tail spire
      0.0, 0.05, 0.62,
      -0.12, 0.06, 1.18,
      0.0, 0.68, 1.72,
      0.0, 0.05, 0.62,
      0.0, 0.68, 1.72,
      0.12, 0.06, 1.18
    );
    wingUVList.push(
      0.5, 0.2, 0.45, 0.4, 0.5, 0.0,
      0.5, 0.2, 0.5, 0.0, 0.55, 0.4,
      0.5, 0.6, 0.45, 0.85, 0.5, 1.0,
      0.5, 0.6, 0.5, 1.0, 0.55, 0.85
    );
  }

  if (s.canards) {
    wingVerts.push(
      // Forward supersonic left & right canards
      -0.12, 0.04, -1.68,
      -0.84, 0.14, -0.78,
      -0.22, 0.05, -0.82,
      0.12, 0.04, -1.68,
      0.22, 0.05, -0.82,
      0.84, 0.14, -0.78
    );
    wingUVList.push(
      0.45, 0.15, 0.15, 0.45, 0.4, 0.45,
      0.55, 0.15, 0.6, 0.45, 0.85, 0.45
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
  if (s.craneCrest) {
    inkVerts.push(
      0.0, 0.03, s.noseZ + 0.35,   0.0, 0.53, s.noseZ - 0.42,
      0.0, 0.53, s.noseZ - 0.42,  -0.08, 0.07, s.noseZ + 0.88,
      0.0, 0.53, s.noseZ - 0.42,   0.08, 0.07, s.noseZ + 0.88,
      0.0, 0.06, 0.62,             0.0, 0.69, 1.72,
      0.0, 0.69, 1.72,            -0.12, 0.07, 1.18,
      0.0, 0.69, 1.72,             0.12, 0.07, 1.18
    );
  }
  if (s.canards) {
    inkVerts.push(
      -0.12, 0.05, -1.68,  -0.84, 0.15, -0.78,
      -0.84, 0.15, -0.78,  -0.22, 0.06, -0.82,
      0.12, 0.05, -1.68,    0.84, 0.15, -0.78,
      0.84, 0.15, -0.78,    0.22, 0.06, -0.82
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

  // Draw foreground origami plane early in opaque queue so Early-Z skips occluded terrain/sky behind it
  for (let i = 0; i < root.children.length; i++) {
    const child = root.children[i];
    if (child.isMesh) child.renderOrder = -2;
  }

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
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  mesh.layers.set(1);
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

const VORTEX_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const VORTEX_FRAGMENT_SHADER = /* glsl */ `
  uniform float uProgress;
  uniform float uDir;
  uniform vec3 uCoreColor;
  uniform vec3 uCyanColor;
  uniform vec3 uPinkColor;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    float angle = atan(p.y, p.x);

    float spin = angle * 2.0 + uDir * (uProgress * 9.5 + r * 3.8);
    float arcA = smoothstep(0.08, 0.44, sin(spin));
    float arcB = smoothstep(0.28, 0.66, sin(spin + 2.35));

    float radialBand = smoothstep(0.36, 0.54, r) * smoothstep(1.0, 0.72, r);
    float fadeIn = smoothstep(0.0, 0.14, uProgress);
    float fadeOut = pow(1.0 - clamp(uProgress, 0.0, 1.0), 1.45);

    vec3 col = mix(uCyanColor, uPinkColor, smoothstep(-0.2, 0.45, sin(angle - uDir * uProgress * 6.0)));
    col = mix(col, uCoreColor, arcB * 0.72);

    float alpha = radialBand * (arcA * 0.62 + arcB * 0.38) * fadeIn * fadeOut * 0.9;
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

/**
 * Reusable zero-allocation comic sonic wind vortex ring emitted on barrel roll start.
 */
function createBarrelRollVortex(scene) {
  const geo = new THREE.RingGeometry(0.85, 2.45, 36, 1);
  const mat = new THREE.ShaderMaterial({
    vertexShader: VORTEX_VERTEX_SHADER,
    fragmentShader: VORTEX_FRAGMENT_SHADER,
    uniforms: {
      uProgress: { value: 1.0 },
      uDir: { value: 1.0 },
      uCoreColor: { value: new THREE.Color('#fffdf6') },
      uCyanColor: { value: new THREE.Color('#62e3ff') },
      uPinkColor: { value: new THREE.Color('#ff4fa6') },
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

  const mesh = new THREE.Mesh(geo, mat);
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  mesh.layers.set(1);
  scene.add(mesh);

  const driftDir = new THREE.Vector3();
  let active = false;
  let elapsed = 0;
  const duration = 0.48;

  function setColors(coreHex, leftHex, rightHex) {
    mat.uniforms.uCoreColor.value.set(coreHex);
    mat.uniforms.uCyanColor.value.set(leftHex);
    mat.uniforms.uPinkColor.value.set(rightHex);
  }

  function trigger(pos, pitch, yaw, dir) {
    _euler.set(pitch, yaw, 0, 'YXZ');
    driftDir.set(0, 0, 1).applyEuler(_euler).normalize();
    mesh.position.copy(pos).addScaledVector(driftDir, 0.45);
    mesh.quaternion.setFromEuler(_euler);
    mesh.scale.setScalar(0.62);
    mesh.visible = true;
    mat.uniforms.uProgress.value = 0.0;
    mat.uniforms.uDir.value = dir < 0 ? -1.0 : 1.0;
    elapsed = 0;
    active = true;
  }

  function hide() {
    active = false;
    mesh.visible = false;
  }

  function update(dt) {
    if (!active) return;
    elapsed += dt;
    const t = elapsed / duration;
    if (t >= 1.0) {
      hide();
      return;
    }
    const eased = 1.0 - Math.pow(1.0 - t, 2.2);
    mesh.scale.setScalar(0.62 + eased * 2.1);
    mesh.position.addScaledVector(driftDir, 5.2 * dt);
    mat.uniforms.uProgress.value = t;
  }

  function dispose() {
    scene.remove(mesh);
    geo.dispose();
    mat.dispose();
  }

  return { setColors, trigger, hide, update, dispose };
}

const BARREL_ROLL_DURATION = 0.56;
const BARREL_ROLL_BASE_COOLDOWN = 1.85;
const BARREL_ROLL_BREEZE_COST = 0.14;
const BARREL_ROLL_SETTLE_DURATION = 0.24;

const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _rollRight = new THREE.Vector3();
const _leftTipLocal = new THREE.Vector3(-1.48, 0.26, 1.4);
const _rightTipLocal = new THREE.Vector3(1.48, 0.26, 1.4);
const _leftTipWorld = new THREE.Vector3();
const _rightTipWorld = new THREE.Vector3();

const SLIPSTREAM_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SLIPSTREAM_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec2 vUv;

  void main() {
    if (uIntensity < 0.01) discard;
    // vUv.y = 1 at open tail, 0 at nose tip
    float edgeFade = smoothstep(0.05, 0.25, vUv.y) * smoothstep(1.0, 0.42, vUv.y);
    float ring1 = smoothstep(0.55, 0.88, sin(vUv.y * 18.0 - uTime * 22.0 + sin(vUv.x * 12.5663) * 0.6));
    float streak = smoothstep(0.45, 0.85, sin(vUv.x * 37.699 + uTime * 3.5)) * smoothstep(0.15, 0.72, vUv.y);
    float pattern = clamp(ring1 * 0.75 + streak * 0.65, 0.0, 1.0);
    vec3 col = mix(uColorA, uColorB, smoothstep(0.2, 0.8, sin(vUv.x * 12.5663 - uTime * 4.0)));
    col = mix(col, vec3(1.0, 0.99, 0.96), ring1 * 0.65);
    float alpha = pattern * edgeFade * uIntensity * 0.62;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

function createBoostSlipstreamCone(parentContainer, sharedUniforms) {
  const geo = new THREE.CylinderGeometry(2.05, 0.35, 3.6, 20, 1, true);
  geo.rotateX(Math.PI * 0.5);
  geo.translate(0, 0.05, 0.15);

  const mat = new THREE.ShaderMaterial({
    vertexShader: SLIPSTREAM_VERT,
    fragmentShader: SLIPSTREAM_FRAG,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uIntensity: { value: 0.0 },
      uColorA: { value: new THREE.Color('#62e3ff') },
      uColorB: { value: new THREE.Color('#ff4fa6') },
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

  const mesh = new THREE.Mesh(geo, mat);
  mesh.visible = false;
  mesh.renderOrder = 6;
  mesh.layers.set(1);
  parentContainer.add(mesh);

  return {
    setColors(leftHex, rightHex) {
      mat.uniforms.uColorA.value.set(leftHex);
      mat.uniforms.uColorB.value.set(rightHex);
    },
    setIntensity(val) {
      const clamped = Math.max(0, Math.min(1, val));
      mat.uniforms.uIntensity.value = clamped;
      mesh.visible = clamped > 0.015;
      const s = 0.88 + clamped * 0.24;
      mesh.scale.set(s, s, 0.95 + clamped * 0.32);
    },
    dispose() {
      parentContainer.remove(mesh);
      geo.dispose();
      mat.dispose();
    },
  };
}

/**
 * Player-controlled comic origami paper plane with upgradeable gliding stats,
 * swappable 3D origami models, barrel rolls, thermal riding, and crash detection.
 */
export function createPaperPlane(scene, sharedUniforms, initialPlaneDef = PLANES.classic) {
  const paperTex = createPaperTexture();
  const container = new THREE.Group();
  scene.add(container);

  const leftTrail = createWindRibbon(scene);
  const rightTrail = createWindRibbon(scene);
  const rollVortex = createBarrelRollVortex(scene);
  const boostCone = createBoostSlipstreamCone(container, sharedUniforms);

  let currentModel = null;
  let flightStats = computeFlightStats(createDefaultProgress());
  let levelMods = { energyDrainScale: 1.0, sinkScale: 1.0 };
  let boostBlend = 0;

  const BOOST_START_THRESHOLD = 0.1;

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
    boostExhausted: false,
    inThermal: false,
    isBarrelRolling: false,
    barrelRollDir: 0,
    lastBarrelRollDir: 1,
    barrelRollProgress: 0,
    barrelRollAngle: 0,
    barrelRollCooldown: 0,
    barrelRollCooldownMax: BARREL_ROLL_BASE_COOLDOWN,
    barrelRollReady: 1.0,
    barrelRollPowered: false,
    rollSettleTimer: 0,
    barrelRollCount: 0,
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
    rollVortex.setColors(def.colors.trailCore, def.colors.trailLeft, def.colors.trailRight);
    boostCone.setColors(def.colors.trailLeft, def.colors.trailRight);
    syncTransform(0, 0);
    leftTrail.reset(_leftTipWorld);
    rightTrail.reset(_rightTipWorld);
  }

  function setFlightStats(nextStats) {
    if (nextStats) flightStats = nextStats;
  }

  function setLevelModifiers(mods) {
    levelMods = {
      energyDrainScale: mods && typeof mods.energyDrainScale === 'number' ? mods.energyDrainScale : 1.0,
      sinkScale: mods && typeof mods.sinkScale === 'number' ? mods.sinkScale : 1.0,
    };
  }

  function syncTransform(dt, steerInput) {
    container.position.copy(state.position);
    _euler.set(state.pitch, state.yaw, state.roll + state.barrelRollAngle, 'YXZ');
    container.quaternion.setFromEuler(_euler);

    if (currentModel) {
      const modelRoot = currentModel.root;
      if (state.crashed) {
        modelRoot.rotation.z = Math.sin(state.crashTime * 14) * 0.08 * Math.exp(-state.crashTime * 4.5);
        modelRoot.rotation.x = 0.06;
        modelRoot.scale.set(1.0, 0.92, 0.96);
      } else {
        const flutter = Math.sin(state.elapsed * 4.0) * 0.02;
        const settleNorm = state.rollSettleTimer / BARREL_ROLL_SETTLE_DURATION;
        const settleWobble =
          state.rollSettleTimer > 0
            ? Math.sin((1.0 - settleNorm) * Math.PI * 2.0) * settleNorm * 0.12 * -state.lastBarrelRollDir
            : 0;
        const rollArc = state.isBarrelRolling ? Math.sin(state.barrelRollProgress * Math.PI) : 0;

        modelRoot.rotation.z = flutter - steerInput * 0.065 + settleWobble;
        modelRoot.rotation.x =
          Math.cos(state.elapsed * 2.6) * 0.012 + boostBlend * 0.035 + rollArc * 0.045;
        const flex =
          1.0 +
          Math.sin(state.elapsed * 6.5) * 0.01 +
          boostBlend * 0.028 +
          rollArc * 0.055;
        modelRoot.scale.set(flex, 1.0 / Math.sqrt(flex), 1.0 + rollArc * 0.04);
      }
    }

    container.updateMatrixWorld(true);

    _leftTipWorld.copy(_leftTipLocal).applyMatrix4(container.matrixWorld);
    _rightTipWorld.copy(_rightTipLocal).applyMatrix4(container.matrixWorld);
    _right.set(1, 0, 0).applyQuaternion(container.quaternion).normalize();

    const speedRatio = THREE.MathUtils.clamp((state.speed - 16) / 34, 0, 1);
    const crashFade = state.crashed ? Math.max(0, 1.0 - state.crashTime * 1.4) : 1.0;
    const rollArc = state.isBarrelRolling ? Math.sin(state.barrelRollProgress * Math.PI) : 0;
    const ribbonOpacity =
      (0.34 +
        speedRatio * 0.32 +
        boostBlend * 0.22 +
        (state.surgeTimer > 0 ? 0.22 : 0) +
        rollArc * 0.32) *
      crashFade;
    const ribbonBoostScale = Math.max(boostBlend, state.surgeTimer > 0 ? 1 : 0);
    const ribbonWidth =
      0.11 +
      speedRatio * 0.065 +
      ribbonBoostScale * 0.06 +
      rollArc * 0.095;

    const slipIntensity = state.crashed
      ? 0
      : Math.min(
          1.0,
          boostBlend * 0.92 +
            (state.surgeTimer > 0 ? Math.min(1, state.surgeTimer) * 0.65 : 0) +
            Math.max(0, (state.speed - 36) / 16) * 0.45 +
            rollArc * 0.5
        );
    boostCone.setIntensity(slipIntensity);

    if (dt > 0) {
      leftTrail.update(_leftTipWorld, _right, ribbonWidth, Math.min(ribbonOpacity, 0.96));
      rightTrail.update(_rightTipWorld, _right, ribbonWidth, Math.min(ribbonOpacity, 0.96));
    }
  }

  function findSafeSpawnY(wx, wz, clearance, yaw = 0) {
    let maxGround = Math.max(WATER_LEVEL, getTerrainHeight(wx, wz));
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    // Sample ahead along launch heading so spawn always clears upcoming ridges cleanly
    for (let step = 1; step <= 4; step++) {
      const g = Math.max(WATER_LEVEL, getTerrainHeight(wx + fx * step * 18, wz + fz * step * 18));
      if (g > maxGround) maxGround = g;
    }
    return Math.max(24, maxGround + clearance);
  }

  function applySpawnState(wx, wz, yaw, clearance, isRunStart) {
    const spawnY = findSafeSpawnY(wx, wz, clearance, yaw);

    state.position.set(wx, spawnY, wz);
    state.yaw = yaw;
    state.pitch = -0.03;
    state.roll = 0;
    state.speed = isRunStart ? flightStats.launchSpeed : 26;
    state.breeze = 1.0;
    state.surgeTimer = isRunStart ? 0.55 : 0;
    state.distanceFlown = 0;
    state.crashed = false;
    state.crashTime = 0;
    state.isBoosting = false;
    state.boostExhausted = false;
    boostBlend = 0;
    state.isSkimming = false;
    state.inThermal = false;
    state.isBarrelRolling = false;
    state.barrelRollDir = 0;
    state.lastBarrelRollDir = 1;
    state.barrelRollProgress = 0;
    state.barrelRollAngle = 0;
    state.barrelRollCooldown = 0;
    state.barrelRollCooldownMax = BARREL_ROLL_BASE_COOLDOWN / Math.sqrt(flightStats.handlingMul);
    state.barrelRollReady = 1.0;
    state.barrelRollPowered = false;
    state.rollSettleTimer = 0;
    state.barrelRollCount = 0;
    rollVortex.hide();

    const surfY = Math.max(WATER_LEVEL, getTerrainHeight(wx, wz));
    state.altitudeAboveGround = spawnY - surfY;

    syncTransform(0, 0);
    leftTrail.reset(_leftTipWorld);
    rightTrail.reset(_rightTipWorld);
  }

  function resetForBiome(anchorX = 0, anchorZ = 0, isRunStart = false) {
    const wx = anchorX === 0 && anchorZ === 0 ? getRiverCenterX(0) : anchorX;
    const wz = anchorZ;
    const clearance = isRunStart ? flightStats.launchHeight : 24;
    applySpawnState(wx, wz, 0, clearance, isRunStart);
  }

  function resetForCourse(spawn = {}, isRunStart = true) {
    const wx = typeof spawn.x === 'number' ? spawn.x : getRiverCenterX(0);
    const wz = typeof spawn.z === 'number' ? spawn.z : 0;
    const yaw = typeof spawn.yaw === 'number' ? spawn.yaw : 0;
    // Allow level's spawn clearance while still respecting Speed/Glide launch upgrades slightly
    const upgradeBonus = isRunStart ? Math.max(0, (flightStats.launchHeight - 25.0) * 0.45) : 0;
    const clearance = (spawn.clearance || 22) + upgradeBonus;
    applySpawnState(wx, wz, yaw, clearance, isRunStart);
  }

  function tryStartBarrelRoll(dir = 1) {
    if (state.crashed || state.isBarrelRolling || state.barrelRollCooldown > 0) {
      return false;
    }

    const rollDir = dir < 0 ? -1 : 1;
    const cooldownMax = BARREL_ROLL_BASE_COOLDOWN / Math.sqrt(flightStats.handlingMul);
    const powered = state.breeze >= BARREL_ROLL_BREEZE_COST * 0.7;
    if (powered) {
      state.breeze = Math.max(0, state.breeze - BARREL_ROLL_BREEZE_COST);
    }

    state.isBarrelRolling = true;
    state.barrelRollDir = rollDir;
    state.lastBarrelRollDir = rollDir;
    state.barrelRollProgress = 0;
    state.barrelRollAngle = 0;
    state.barrelRollCooldownMax = cooldownMax;
    state.barrelRollCooldown = cooldownMax;
    state.barrelRollReady = 0.0;
    state.barrelRollPowered = powered;
    state.rollSettleTimer = 0;
    state.barrelRollCount += 1;

    // Immediate crisp forward slipstream impulse
    const speedKick = powered ? 4.8 : 2.2;
    state.speed = Math.min(flightStats.maxSpeed, state.speed + speedKick);

    rollVortex.trigger(state.position, state.pitch, state.yaw, rollDir);
    return true;
  }

  function onBarrelRollRingCatch() {
    // Reward skillful mid-roll ring catches with faster roll recharge & bonus breeze
    state.barrelRollCooldown = Math.max(
      state.isBarrelRolling ? (1.0 - state.barrelRollProgress) * BARREL_ROLL_DURATION : 0,
      state.barrelRollCooldown - 0.95
    );
    state.breeze = Math.min(1.0, state.breeze + 0.14);
  }

  function triggerRingSurge() {
    state.surgeTimer = 1.15;
    state.breeze = Math.min(1.0, state.breeze + flightStats.ringBreezeRefill);
    state.speed = Math.min(flightStats.maxSpeed, Math.max(state.speed + flightStats.ringSurgeSpeed, flightStats.cruiseSpeed + 4));
  }

  function update(dt, input, mode, thermalStrength = 0, cloudLift = 0) {
    state.elapsed += dt;
    state.inThermal = thermalStrength > 0.01;
    if (state.surgeTimer > 0) state.surgeTimer = Math.max(0, state.surgeTimer - dt);
    if (state.rollSettleTimer > 0) state.rollSettleTimer = Math.max(0, state.rollSettleTimer - dt);
    rollVortex.update(dt);

    // Post-crash resting state on the ground/water
    if (mode === 'dead' || state.crashed) {
      state.crashTime += dt;
      state.isBoosting = false;
      state.boostExhausted = false;
      boostBlend = 0;
      state.isSkimming = false;
      state.isBarrelRolling = false;
      state.barrelRollAngle = 0;
      state.speed = Math.max(0, state.speed - 45 * dt);
      state.pitch = THREE.MathUtils.lerp(state.pitch, -0.22, 1 - Math.exp(-5.0 * dt));
      state.roll = THREE.MathUtils.lerp(state.roll, 0.34, 1 - Math.exp(-4.0 * dt));
      syncTransform(dt, 0);
      return;
    }

    // Advance active barrel roll spin & recharge cooldown
    if (state.barrelRollCooldown > 0) {
      state.barrelRollCooldown = Math.max(0, state.barrelRollCooldown - dt);
    }
    if (state.isBarrelRolling) {
      state.barrelRollProgress += dt / BARREL_ROLL_DURATION;
      if (state.barrelRollProgress >= 1.0) {
        state.isBarrelRolling = false;
        state.barrelRollProgress = 0;
        state.barrelRollAngle = 0;
        state.barrelRollDir = 0;
        state.rollSettleTimer = BARREL_ROLL_SETTLE_DURATION;
      } else {
        const t = state.barrelRollProgress;
        const sineEase = 0.5 - 0.5 * Math.cos(t * Math.PI);
        const eased = 0.22 * t + 0.78 * sineEase;
        state.barrelRollAngle = -state.barrelRollDir * eased * Math.PI * 2.0;
      }
    }
    state.barrelRollReady =
      state.barrelRollCooldownMax > 0
        ? THREE.MathUtils.clamp(1.0 - state.barrelRollCooldown / state.barrelRollCooldownMax, 0, 1)
        : 1.0;

    let steer = 0;
    let pitchCmd = 0;
    let boostCmd = false;
    const isAutoMode = mode === 'home' || mode === 'victory';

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
    } else if (mode === 'victory') {
      // Joyful celebratory glide past the Finish Gate while the camera orbits
      steer = Math.sin(state.elapsed * 0.9) * 0.28;
      const fx = -Math.sin(state.yaw);
      const fz = -Math.cos(state.yaw);
      const groundAhead = Math.max(
        WATER_LEVEL,
        getTerrainHeight(state.position.x + fx * 30, state.position.z + fz * 30)
      );
      const targetY = Math.max(30, groundAhead + 24);
      pitchCmd = THREE.MathUtils.clamp((targetY - state.position.y) * 0.08, -0.18, 0.42);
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
      rollRate = isAutoMode ? 2.6 : 0.55;
    }
    state.roll = THREE.MathUtils.lerp(state.roll, targetRoll, 1 - Math.exp(-rollRate * dt));
    state.yaw += state.roll * 0.62 * dt - steer * 0.52 * handling * dt;

    if (Math.abs(pitchCmd) > 0.02) {
      state.pitch += pitchCmd * 1.38 * handling * dt;
    } else {
      const pitchRelax = mode === 'home' ? 1.6 : 0.38;
      state.pitch = THREE.MathUtils.lerp(state.pitch, -0.04, 1 - Math.exp(-pitchRelax * dt));
    }

    // Gentle dive-recovery nudge when barrel rolling out of a steep nose-dive
    if (state.isBarrelRolling && state.pitch < -0.14) {
      state.pitch = THREE.MathUtils.lerp(state.pitch, -0.08, 1 - Math.exp(-2.4 * dt));
    }

    // Stall softness: climbing steeply when slow gently drops the nose
    const stallSpeed = flightStats.minSpeed + 3.2;
    if (mode === 'playing' && state.speed < stallSpeed && state.pitch > 0.1) {
      state.pitch -= (stallSpeed - state.speed) * 0.24 * dt;
    }
    state.pitch = THREE.MathUtils.clamp(state.pitch, -0.76, 0.68);

    // Breeze boost tank (upgradeable capacity & regen) with empty lockout until button release
    if (mode !== 'playing' || !boostCmd) {
      state.boostExhausted = false;
    }

    const canContinueBoost = state.isBoosting && state.breeze > 0;
    const canStartBoost = !state.boostExhausted && state.breeze >= BOOST_START_THRESHOLD;
    const wantsBoost = mode === 'playing' && boostCmd && (canContinueBoost || canStartBoost);

    if (wantsBoost) {
      state.breeze = Math.max(0, state.breeze - flightStats.boostDrainRate * dt);
      if (state.breeze <= 0) {
        state.breeze = 0;
        state.isBoosting = false;
        state.boostExhausted = true;
      } else {
        state.isBoosting = true;
      }
    } else {
      state.isBoosting = false;
      const regen =
        flightStats.boostRegenRate +
        (state.isSkimming ? 0.22 : 0) +
        (state.inThermal ? 0.42 : 0) +
        cloudLift * 0.24;
      state.breeze = Math.min(1.0, state.breeze + regen * dt);
    }

    boostBlend = THREE.MathUtils.lerp(boostBlend, state.isBoosting ? 1 : 0, 1 - Math.exp(-15 * dt));

    if (isAutoMode) {
      if (Math.abs(pitchCmd) > 0.02) {
        state.pitch += pitchCmd * 1.38 * handling * dt;
      } else {
        state.pitch = THREE.MathUtils.lerp(state.pitch, mode === 'victory' ? 0.04 : -0.04, 1 - Math.exp(-1.6 * dt));
      }
    } else if (mode === 'playing') {
      if (Math.abs(pitchCmd) > 0.02) {
        state.pitch += pitchCmd * 1.38 * handling * dt;
      } else {
        state.pitch = THREE.MathUtils.lerp(state.pitch, -0.04, 1 - Math.exp(-0.38 * dt));
      }

      // Gentle dive-recovery nudge when barrel rolling out of a steep nose-dive
      if (state.isBarrelRolling && state.pitch < -0.14) {
        state.pitch = THREE.MathUtils.lerp(state.pitch, -0.08, 1 - Math.exp(-2.4 * dt));
      }

      // Stall softness: climbing steeply when slow gently drops the nose
      const stallSpeed = flightStats.minSpeed + 3.2;
      if (state.speed < stallSpeed && state.pitch > 0.1) {
        state.pitch -= (stallSpeed - state.speed) * 0.24 * dt;
      }
    }
    state.pitch = THREE.MathUtils.clamp(state.pitch, -0.76, 0.68);

    // Glider speed & lift
    const rollArc = state.isBarrelRolling ? Math.sin(state.barrelRollProgress * Math.PI) : 0;
    const rollPower = state.barrelRollPowered ? 1.0 : 0.48;
    const cruiseTarget = isAutoMode ? 26.5 : flightStats.cruiseSpeed;
    const gravityAccel = -Math.sin(state.pitch) * 23.5;
    const drag = (state.speed - cruiseTarget) * 0.68;
    const boostThrust =
      boostBlend * flightStats.boostThrust +
      (state.surgeTimer > 0 ? 11.5 : 0) +
      rollArc * 6.5 * rollPower;

    state.speed += (gravityAccel - drag + boostThrust) * dt;
    state.speed = THREE.MathUtils.clamp(
      state.speed,
      flightStats.minSpeed,
      isAutoMode ? 36.0 : flightStats.maxSpeed
    );

    _euler.set(state.pitch, state.yaw, 0, 'YXZ');
    _forward.set(0, 0, -1).applyEuler(_euler).normalize();
    state.velocity.copy(_forward).multiplyScalar(state.speed);

    // Lateral barrel arc swoop along horizontal wing axis (lets player juke into rings or dodge hills!)
    if (state.isBarrelRolling) {
      _rollRight.set(Math.cos(state.yaw), 0, -Math.sin(state.yaw));
      const lateralSpeed = state.barrelRollDir * 13.5 * rollArc * Math.min(1.25, handling);
      state.velocity.addScaledVector(_rollRight, lateralSpeed);
    }

    // Natural glide sink scales with Glide Wings upgrade & plane design so upgrades visibly increase distance
    const speedLiftBonus = THREE.MathUtils.clamp((state.speed - 22) / 30, 0, 0.55);
    const sinkDamping = 1.0 - rollArc * 0.85;
    const naturalSink =
      isAutoMode
        ? 0
        : -flightStats.sinkRate * levelMods.sinkScale * (1.0 - speedLiftBonus * 0.45) * sinkDamping;
    const thermalLift = thermalStrength * 20.5 * flightStats.thermalLiftMul;
    const convectiveCloudLift = mode === 'playing' ? cloudLift * 9.5 * flightStats.thermalLiftMul : 0;
    const boostLift = boostBlend * flightStats.boostLift;
    const rollLift = rollArc * 3.8 * rollPower;
    state.velocity.y += naturalSink + thermalLift + convectiveCloudLift + boostLift + rollLift;

    const prevX = state.position.x;
    const prevZ = state.position.z;
    state.position.addScaledVector(state.velocity, dt);

    if (mode === 'playing') {
      const dx = state.position.x - prevX;
      const dz = state.position.z - prevZ;
      state.distanceFlown += Math.hypot(dx, dz);
    }

    // High soft upper sky ceiling (360m — soar high above 200m+ cumulonimbus cathedrals!)
    if (state.position.y > 360) {
      state.position.y = THREE.MathUtils.lerp(state.position.y, 360, 1 - Math.exp(-3 * dt));
      if (state.pitch > 0) state.pitch *= 1 - 2 * dt;
    }

    const terrainY = getTerrainHeight(state.position.x, state.position.z);
    const surfaceY = Math.max(WATER_LEVEL, terrainY);
    state.isOverWater = terrainY <= WATER_LEVEL + 0.18;
    state.altitudeAboveGround = state.position.y - surfaceY;
    state.isSkimming = mode === 'playing' && state.altitudeAboveGround < 4.0 && state.altitudeAboveGround > 0.9;

    if (isAutoMode) {
      // Showcase / victory autopilot never crashes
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
        state.boostExhausted = false;
        boostBlend = 0;
        state.isSkimming = false;
        state.isBarrelRolling = false;
        state.barrelRollAngle = 0;
        state.barrelRollDir = 0;
      }
    }

    syncTransform(dt, steer);
  }

  function getForward(out) {
    _euler.set(state.pitch, state.yaw, 0, 'YXZ');
    return out.set(0, 0, -1).applyEuler(_euler).normalize();
  }

  function getWingTipWorldPositions(outLeft, outRight) {
    outLeft.copy(_leftTipWorld);
    outRight.copy(_rightTipWorld);
  }

  function addBreeze(amount = 0.1) {
    state.breeze = Math.min(1.0, state.breeze + amount);
  }

  function dispose() {
    if (currentModel) currentModel.dispose();
    paperTex.dispose();
    leftTrail.dispose();
    rightTrail.dispose();
    rollVortex.dispose();
    boostCone.dispose();
  }

  setPlaneDef(initialPlaneDef);
  resetForBiome(0, 0, false);

  return {
    container,
    state,
    update,
    setPlaneDef,
    setFlightStats,
    setLevelModifiers,
    resetForBiome,
    resetForCourse,
    tryStartBarrelRoll,
    onBarrelRollRingCatch,
    triggerRingSurge,
    addBreeze,
    getForward,
    getWingTipWorldPositions,
    dispose,
  };
}
