import * as THREE from 'three';
import { createCelMaterial } from './shaders/celMaterial.js';

const MAX_CHEVRONS = 48;

const PORTAL_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const PORTAL_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorC;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    float angle = atan(p.y, p.x);
    // Bold comic checkered race band around the inner rim
    float checkerRing = smoothstep(0.68, 0.74, r) * smoothstep(0.99, 0.94, r);
    float segA = step(0.0, sin(angle * 12.0 + uTime * 2.2));
    float segB = step(0.0, sin(r * 28.0));
    float checker = abs(segA - segB);

    // Swirling starburst interior
    float swirl = sin(angle * 6.0 - r * 7.0 - uTime * 3.8);
    float burst = smoothstep(0.1, 0.75, swirl);
    float innerFade = smoothstep(0.08, 0.65, r);

    vec3 swirlCol = mix(uColorA, uColorB, burst);
    vec3 checkCol = mix(vec3(0.11, 0.08, 0.25), uColorC, checker);
    vec3 col = mix(swirlCol, checkCol, checkerRing * 0.92);

    float horizDist = length(vWorldPos.xz - cameraPosition.xz);
    float distFade = 1.0 - smoothstep(320.0, 560.0, horizDist);
    float alpha = (0.16 + innerFade * 0.28 + checkerRing * 0.44) * distFade;
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

const BEACON_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const BEACON_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColorTop;
  uniform vec3 uColorBottom;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    // Rising comic wind streaks inside the Finish Gate sky beacon
    float verticalFade = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.22, vUv.y);
    float stripe = smoothstep(0.2, 0.85, sin(vUv.x * 25.1327 + vUv.y * 10.0 - uTime * 3.0));
    float pulse = 0.78 + 0.22 * sin(uTime * 3.2 - vUv.y * 6.0);

    vec3 col = mix(uColorBottom, uColorTop, vUv.y);
    float horizDist = length(vWorldPos.xz - cameraPosition.xz);
    float distFade = 1.0 - smoothstep(360.0, 600.0, horizDist);
    float alpha = (0.1 + stripe * 0.18) * verticalFade * pulse * distFade;
    if (alpha < 0.008) discard;

    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

/**
 * Builds a sleek folded-paper chevron arrow geometry pointing along -Z.
 */
function createChevronGeometry() {
  const geo = new THREE.BufferGeometry();
  const verts = new Float32Array([
    // Left wing top
    0.0, 0.12, -1.6,
    -1.25, -0.05, 0.95,
    0.0, 0.05, 0.25,
    // Right wing top
    0.0, 0.12, -1.6,
    0.0, 0.05, 0.25,
    1.25, -0.05, 0.95,
    // Center underside ridge left
    0.0, 0.12, -1.6,
    0.0, -0.26, 0.2,
    -1.25, -0.05, 0.95,
    // Center underside ridge right
    0.0, 0.12, -1.6,
    1.25, -0.05, 0.95,
    0.0, -0.26, 0.2,
  ]);
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  return geo;
}

const _mat = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _prevLocal = new THREE.Vector3();
const _currLocal = new THREE.Vector3();

/**
 * Renders level-specific 3D world geometry:
 * - Iconic cel-shaded Comic Finish Gate (outer gold torus, twin pylons, checkered portal, sky beacon, orbiting stars)
 * - Floating origami Guide Chevrons tracing the course line
 * - Spinning overhead diamond pointer above the next uncollected ring
 */
export function createLevelCourseVisuals(scene, sharedUniforms) {
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);

  // 1. Finish Gate Group
  const gateGroup = new THREE.Group();
  root.add(gateGroup);

  const outerTorusGeo = new THREE.TorusGeometry(9.6, 0.62, 10, 34);
  const outerTorusMat = createCelMaterial(sharedUniforms, {
    color: '#ffd23a',
    emissive: '#ffb81c',
    emissiveIntensity: 0.42,
    rimStrength: 0.8,
    specularStrength: 0.55,
    halftoneScale: 5.5,
    halftoneAmount: 0.3,
  });
  const outerTorusMesh = new THREE.Mesh(outerTorusGeo, outerTorusMat);
  gateGroup.add(outerTorusMesh);

  const accentTorusGeo = new THREE.TorusGeometry(10.8, 0.28, 8, 34);
  const accentTorusMat = createCelMaterial(sharedUniforms, {
    color: '#ff4fa6',
    emissive: '#ff4fa6',
    emissiveIntensity: 0.45,
    rimStrength: 0.65,
    halftoneAmount: 0.0,
  });
  const accentTorusMesh = new THREE.Mesh(accentTorusGeo, accentTorusMat);
  gateGroup.add(accentTorusMesh);

  // Twin vertical comic pylons supporting the gate
  const pylonGeo = new THREE.CylinderGeometry(0.55, 0.85, 1, 8);
  pylonGeo.translate(0, -0.5, 0);
  const pylonMat = createCelMaterial(sharedUniforms, {
    color: '#fffdf6',
    rimStrength: 0.45,
    halftoneScale: 6.0,
    halftoneAmount: 0.35,
  });
  const leftPylon = new THREE.Mesh(pylonGeo, pylonMat);
  const rightPylon = new THREE.Mesh(pylonGeo, pylonMat);
  gateGroup.add(leftPylon, rightPylon);

  // Twin magenta/cyan comic pennant banners at the sides of the Finish Gate
  const flagGeo = new THREE.BoxGeometry(2.6, 1.35, 0.24);
  const flagLeftMat = createCelMaterial(sharedUniforms, {
    color: '#62e3ff',
    emissive: '#62e3ff',
    emissiveIntensity: 0.32,
    halftoneAmount: 0.0,
  });
  const flagRightMat = createCelMaterial(sharedUniforms, {
    color: '#ff4fa6',
    emissive: '#ff4fa6',
    emissiveIntensity: 0.32,
    halftoneAmount: 0.0,
  });
  const leftFlag = new THREE.Mesh(flagGeo, flagLeftMat);
  leftFlag.position.set(-12.2, 0.4, 0);
  const rightFlag = new THREE.Mesh(flagGeo, flagRightMat);
  rightFlag.position.set(12.2, 0.4, 0);
  gateGroup.add(leftFlag, rightFlag);

  // Orbiting comic celebration stars around the Finish Gate rim (single InstancedMesh draw call)
  const starGeo = new THREE.OctahedronGeometry(0.95, 0);
  const starMat = createCelMaterial(sharedUniforms, {
    color: '#fffdf6',
    emissive: '#ffd23a',
    emissiveIntensity: 0.65,
    halftoneAmount: 0.0,
  });
  const starOrbitGroup = new THREE.Group();
  const STAR_COUNT = 6;
  const starOrbitMesh = new THREE.InstancedMesh(starGeo, starMat, STAR_COUNT);
  starOrbitMesh.frustumCulled = false;
  const starOffsets = [];
  for (let i = 0; i < STAR_COUNT; i++) {
    const a = (i / STAR_COUNT) * Math.PI * 2;
    starOffsets.push({ x: Math.cos(a) * 11.7, y: Math.sin(a) * 11.7 });
  }
  starOrbitGroup.add(starOrbitMesh);
  gateGroup.add(starOrbitGroup);

  // Checkered Swirling Finish Portal Disc (transparent, depthWrite: false)
  const portalGeo = new THREE.PlaneGeometry(18.6, 18.6, 1, 1);
  const portalMat = new THREE.ShaderMaterial({
    vertexShader: PORTAL_VERTEX_SHADER,
    fragmentShader: PORTAL_FRAGMENT_SHADER,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uColorA: { value: new THREE.Color('#62e3ff') },
      uColorB: { value: new THREE.Color('#ff4fa6') },
      uColorC: { value: new THREE.Color('#fffdf6') },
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
  const portalMesh = new THREE.Mesh(portalGeo, portalMat);
  portalMesh.renderOrder = 5;
  portalMesh.layers.set(1);
  gateGroup.add(portalMesh);

  // Tall Translucent Sky Beacon rising up from the Finish Gate so it's readable from afar
  const beaconGeo = new THREE.CylinderGeometry(4.2, 7.6, 145, 16, 1, true);
  beaconGeo.translate(0, 72.5, 0);
  const beaconMat = new THREE.ShaderMaterial({
    vertexShader: BEACON_VERTEX_SHADER,
    fragmentShader: BEACON_FRAGMENT_SHADER,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uColorTop: { value: new THREE.Color('#62e3ff') },
      uColorBottom: { value: new THREE.Color('#ffd23a') },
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
  const beaconMesh = new THREE.Mesh(beaconGeo, beaconMat);
  beaconMesh.renderOrder = 4;
  beaconMesh.layers.set(1);
  beaconMesh.frustumCulled = false;
  gateGroup.add(beaconMesh);

  // 2. Floating Origami Course Guide Chevrons (InstancedMesh)
  const chevronGeo = createChevronGeometry();
  const chevronMat = createCelMaterial(sharedUniforms, {
    color: '#62e3ff',
    emissive: '#62e3ff',
    emissiveIntensity: 0.45,
    rimStrength: 0.55,
    halftoneAmount: 0.0,
    side: THREE.DoubleSide,
  });
  const chevronsMesh = new THREE.InstancedMesh(chevronGeo, chevronMat, MAX_CHEVRONS);
  chevronsMesh.frustumCulled = false;
  chevronsMesh.count = 0;
  root.add(chevronsMesh);

  // 3. Spinning Next-Ring Diamond Marker (floats gently above the active target ring)
  const markerGeo = new THREE.OctahedronGeometry(1.1, 0);
  markerGeo.scale(0.85, 1.45, 0.85);
  const markerMat = createCelMaterial(sharedUniforms, {
    color: '#ff4fa6',
    emissive: '#ffd23a',
    emissiveIntensity: 0.55,
    rimStrength: 0.7,
    halftoneAmount: 0.0,
  });
  const targetMarker = new THREE.Mesh(markerGeo, markerMat);
  targetMarker.visible = false;
  root.add(targetMarker);

  let activeCourse = null;
  let gateCrossed = false;
  let hasPrevPlanePos = false;
  const prevPlanePos = new THREE.Vector3();

  function setCourse(course) {
    activeCourse = course || null;
    gateCrossed = false;
    hasPrevPlanePos = false;

    if (!activeCourse) {
      root.visible = false;
      chevronsMesh.count = 0;
      targetMarker.visible = false;
      return;
    }

    root.visible = true;
    const fg = activeCourse.finishGate;
    gateGroup.position.set(fg.x, fg.y, fg.z);
    gateGroup.rotation.set(0, fg.yaw, 0);

    // Extend pylons down cleanly to terrain/water surface
    const pylonHeight = Math.max(8, fg.y - fg.surfaceY + 4);
    leftPylon.position.set(-10.1, 0, 0);
    leftPylon.scale.set(1, pylonHeight, 1);
    rightPylon.position.set(10.1, 0, 0);
    rightPylon.scale.set(1, pylonHeight, 1);

    beaconMesh.position.set(0, -Math.min(12, fg.y - fg.surfaceY), 0);
    gateGroup.updateMatrixWorld(true);
  }

  function clear() {
    setCourse(null);
  }

  /**
   * Animates finish gate, guide chevrons, next-ring marker, and checks Finish Gate crossing.
   * Returns `true` on the frame the player crosses the Finish Gate.
   */
  function update(dt, elapsedTime, planePos, nextRing, mode) {
    if (!activeCourse) return false;

    // 1. Animate Finish Gate accents
    starOrbitGroup.rotation.z = elapsedTime * 0.9;
    _scale.setScalar(1.0);
    for (let i = 0; i < STAR_COUNT; i++) {
      const off = starOffsets[i];
      _pos.set(off.x, off.y, 0);
      _euler.set(elapsedTime * 1.5 + i, elapsedTime * 2.4 + i, 0, 'XYZ');
      _quat.setFromEuler(_euler);
      _mat.compose(_pos, _quat, _scale);
      starOrbitMesh.setMatrixAt(i, _mat);
    }
    starOrbitMesh.instanceMatrix.needsUpdate = true;
    const pulse = 1.0 + Math.sin(elapsedTime * 3.0) * 0.03;
    accentTorusMesh.scale.set(pulse, pulse, 1.0);
    leftFlag.rotation.y = Math.sin(elapsedTime * 3.4) * 0.24;
    rightFlag.rotation.y = -Math.sin(elapsedTime * 3.4 + 0.6) * 0.24;

    // 2. Animate Course Guide Chevrons (hide segments already behind the next ring)
    const chevrons = activeCourse.chevrons;
    const minWaypointIdx = nextRing ? nextRing.index : activeCourse.rings.length;
    let visCount = 0;
    for (let i = 0; i < chevrons.length && visCount < MAX_CHEVRONS; i++) {
      const ch = chevrons[i];
      if (ch.waypointIndex < minWaypointIdx - 1) continue;
      const bob = Math.sin(elapsedTime * 2.8 + ch.phase) * 0.55;
      const s = 0.88 + Math.sin(elapsedTime * 4.0 - ch.phase) * 0.16;
      _pos.set(ch.x, ch.y + bob, ch.z);
      _euler.set(ch.pitch, ch.yaw, 0, 'YXZ');
      _quat.setFromEuler(_euler);
      _scale.setScalar(s);
      _mat.compose(_pos, _quat, _scale);
      chevronsMesh.setMatrixAt(visCount, _mat);
      visCount++;
    }
    chevronsMesh.count = visCount;
    chevronsMesh.instanceMatrix.needsUpdate = true;

    // 3. Position overhead diamond marker above the next uncollected ring
    if (nextRing && mode === 'playing') {
      targetMarker.visible = true;
      const bobY = Math.sin(elapsedTime * 4.2) * 0.85;
      targetMarker.position.set(nextRing.x, nextRing.y + 6.4 + bobY, nextRing.z);
      targetMarker.rotation.y = elapsedTime * 2.8;
    } else {
      targetMarker.visible = false;
    }

    // 4. Finish Gate Crossing Detection (continuous plane-segment + generous sphere check)
    let crossedNow = false;
    if (mode === 'playing' && !gateCrossed) {
      const fg = activeCourse.finishGate;
      const dx = planePos.x - fg.x;
      const dy = planePos.y - fg.y;
      const dz = planePos.z - fg.z;
      const r = fg.radius + 1.8;

      if (dx * dx + dy * dy + dz * dz <= r * r) {
        crossedNow = true;
      } else if (hasPrevPlanePos) {
        // Transform previous and current plane positions into Finish Gate local space (inverse Y rotation)
        const cosY = Math.cos(fg.yaw);
        const sinY = Math.sin(fg.yaw);
        const pdx = prevPlanePos.x - fg.x;
        const pdy = prevPlanePos.y - fg.y;
        const pdz = prevPlanePos.z - fg.z;
        _prevLocal.set(pdx * cosY - pdz * sinY, pdy, pdx * sinY + pdz * cosY);
        _currLocal.set(dx * cosY - dz * sinY, dy, dx * sinY + dz * cosY);

        // Did the flight segment cross the gate's local Z=0 plane within gate radius?
        if (
          (_prevLocal.z >= 0 && _currLocal.z <= 0) ||
          (_prevLocal.z <= 0 && _currLocal.z >= 0)
        ) {
          const denom = _prevLocal.z - _currLocal.z;
          const t = Math.abs(denom) > 0.0001 ? _prevLocal.z / denom : 0.5;
          const ix = _prevLocal.x + (_currLocal.x - _prevLocal.x) * t;
          const iy = _prevLocal.y + (_currLocal.y - _prevLocal.y) * t;
          if (ix * ix + iy * iy <= (r + 1.2) * (r + 1.2)) {
            crossedNow = true;
          }
        }
      }

      if (crossedNow) {
        gateCrossed = true;
      }
    }

    prevPlanePos.copy(planePos);
    hasPrevPlanePos = true;
    return crossedNow;
  }

  function dispose() {
    scene.remove(root);
    outerTorusGeo.dispose();
    outerTorusMat.dispose();
    accentTorusGeo.dispose();
    accentTorusMat.dispose();
    pylonGeo.dispose();
    pylonMat.dispose();
    flagGeo.dispose();
    flagLeftMat.dispose();
    flagRightMat.dispose();
    starGeo.dispose();
    starMat.dispose();
    portalGeo.dispose();
    portalMat.dispose();
    beaconGeo.dispose();
    beaconMat.dispose();
    chevronGeo.dispose();
    chevronMat.dispose();
    markerGeo.dispose();
    markerMat.dispose();
  }

  return {
    setCourse,
    clear,
    update,
    dispose,
  };
}
