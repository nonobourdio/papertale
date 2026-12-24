import * as THREE from 'three';

export const CLOUD_DECK_BASE = 58;
export const CLOUD_DECK_TOP = 86;

const _cloudSampleScratch = { cloudFactor: 0, inCloudBand: 0 };

/**
 * Computes smooth cloud-altitude music factors for a given world Y height:
 * - cloudFactor (0..1): 0 below the cloud deck, 1 peacefully above the clouds!
 * - inCloudBand (0..1): peaks right while weaving through the fluffy cloud layer.
 */
export function sampleCloudAltitude(worldY, out = _cloudSampleScratch) {
  const t = Math.max(0, Math.min(1, (worldY - CLOUD_DECK_BASE) / (CLOUD_DECK_TOP - CLOUD_DECK_BASE)));
  out.cloudFactor = t * t * (3 - 2 * t);

  const bandT = Math.max(0, Math.min(1, (worldY - (CLOUD_DECK_BASE - 4)) / (CLOUD_DECK_TOP - CLOUD_DECK_BASE + 12)));
  out.inCloudBand = Math.sin(bandT * Math.PI);
  return out;
}

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uZenithColor;
  uniform vec3 uMidColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uHorizonBlush;
  uniform vec3 uFogColor;
  uniform vec3 uSunColor;
  uniform vec3 uSunRingColor;
  uniform vec3 uSunDirection;
  uniform float uStarVisibility;
  uniform float uTime;
  uniform float uHalftoneGlobal;

  varying vec3 vWorldDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, -0.25, 1.0);

    // Vivid 3-stop mesq.me sky gradient
    float lowMix = smoothstep(0.0, 0.28, h);
    float highMix = smoothstep(0.20, 0.78, h);
    vec3 sky = mix(uHorizonColor, uMidColor, lowMix);
    sky = mix(sky, uZenithColor, highMix);

    // Soft pink/coral/mint atmospheric blush hovering gently above the horizon veil
    float blushBand = exp(-pow((h - 0.11) * 4.8, 2.0));
    sky = mix(sky, uHorizonBlush, blushBand * 0.40);

    // Seamless mist match right at the horizon band (h <= 0.09 -> exact uFogColor)
    // so distant terrain, water, and trees dissolve into the sky with ZERO seam!
    float horizonVeil = 1.0 - smoothstep(-0.01, 0.11, h);
    horizonVeil = horizonVeil * horizonVeil * (3.0 - 2.0 * horizonVeil);
    sky = mix(sky, uFogColor, horizonVeil);

    // Staggered comic halftone dot matrix rising softly from the lower sky
    if (uHalftoneGlobal > 0.01) {
      float dotBand = smoothstep(0.46, 0.02, h) * smoothstep(-0.03, 0.06, h);
      vec2 grid = fract(gl_FragCoord.xy / 11.0);
      vec2 grid2 = fract((gl_FragCoord.xy + vec2(5.5, 5.5)) / 11.0);
      float d1 = 1.0 - smoothstep(0.11, 0.17, length(grid - 0.5));
      float d2 = 1.0 - smoothstep(0.11, 0.17, length(grid2 - 0.5));
      float dots = max(d1, d2) * dotBand * 0.20 * uHalftoneGlobal;
      sky = mix(sky, vec3(1.0, 0.99, 0.98), dots);
    }

    // Crisp comic sun / moon disc + stylized concentric halo rings
    vec3 sunDir = normalize(uSunDirection);
    float sunDot = max(dot(dir, sunDir), 0.0);
    float sunGlow = pow(sunDot, 7.0) * 0.26;
    float outerRing = smoothstep(0.986, 0.988, sunDot) - smoothstep(0.989, 0.991, sunDot);
    float innerHalo = smoothstep(0.992, 0.996, sunDot) * 0.4;
    float sunDisc = smoothstep(0.9966, 0.9974, sunDot);

    sky += uSunRingColor * (sunGlow + outerRing * 0.55 + innerHalo);
    sky = mix(sky, uSunColor, sunDisc);

    // Twinkling 4-point comic sparkle stars in Starlight Indigo & Starfall Shower events
    if (uStarVisibility > 0.02 && h > 0.04) {
      vec2 starUv = vec2(atan(dir.z, dir.x), asin(clamp(dir.y, -1.0, 1.0))) * 26.0;
      vec2 cell = floor(starUv);
      vec2 f = fract(starUv) - 0.5;
      float rnd = hash21(cell);
      if (rnd > 0.87) {
        vec2 offset = (vec2(hash21(cell + 1.7), hash21(cell + 9.3)) - 0.5) * 0.55;
        vec2 p = f - offset;
        float twinkle = 0.55 + 0.45 * sin(uTime * (2.4 + rnd * 3.0) + rnd * 40.0);
        float crossStar = smoothstep(0.06, 0.0, abs(p.x)) * smoothstep(0.24, 0.0, abs(p.y))
                        + smoothstep(0.06, 0.0, abs(p.y)) * smoothstep(0.24, 0.0, abs(p.x));
        float dotStar = smoothstep(0.075, 0.01, length(p));
        float starVal = clamp(max(crossStar * 0.9, dotStar), 0.0, 1.0) * twinkle;
        vec3 starCol = rnd > 0.95 ? vec3(0.38, 0.89, 1.0) : (rnd > 0.91 ? vec3(1.0, 0.83, 0.23) : vec3(1.0, 0.99, 0.96));
        sky = mix(sky, starCol, starVal * uStarVisibility * smoothstep(0.04, 0.26, h));
      }
    }

    gl_FragColor = vec4(sky, 1.0);
    #include <colorspace_fragment>
  }
`;

// Signature mesq.me 2-tone cartoon clouds: bright fluffy top + candy pink/indigo flat belly + silky horizon dissolve!
const CLOUD_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying float vLocalY;

  void main() {
    vLocalY = position.y;
    vec4 localPos = vec4(position, 1.0);
    vec3 localNormal = normal;
    #ifdef USE_INSTANCING
      localPos = instanceMatrix * localPos;
      localNormal = mat3(instanceMatrix) * localNormal;
    #endif
    vec4 wp = modelMatrix * localPos;
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * localNormal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const CLOUD_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uCloudTop;
  uniform vec3 uCloudBelly;
  uniform vec3 uRimCyan;
  uniform vec3 uRimPink;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying float vLocalY;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);

    // Crisp cartoon 2-tone belly stripe straight from mesq.me's clouds!
    float topMask = smoothstep(-0.08, 0.06, vLocalY);
    vec3 col = mix(uCloudBelly, uCloudTop, topMask);

    // Graphic cyan (left/top) & pink (right/bottom) comic sticker rim
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.5);
    float rim = smoothstep(0.32, 0.68, fresnel);
    vec3 camRight = normalize(cross(vec3(0.0, 1.0, 0.0), V));
    float side = smoothstep(-0.2, 0.2, dot(N, camRight));
    col = mix(col, mix(uRimPink, uRimCyan, side), rim * 0.44);

    // Silky radial distance dissolve so clouds emerge smoothly out of the horizon sky with ZERO pop-in
    float horizDist = length(vWorldPos.xz - cameraPosition.xz);
    float hazeMix = smoothstep(110.0, 275.0, horizDist);
    col = mix(col, uFogColor, hazeMix * 0.62);

    float edgeAlpha = 1.0 - smoothstep(165.0, 295.0, horizDist);
    edgeAlpha = edgeAlpha * edgeAlpha * (3.0 - 2.0 * edgeAlpha);
    float finalAlpha = 0.94 * edgeAlpha;
    if (finalAlpha < 0.006) discard;

    gl_FragColor = vec4(col, finalAlpha);
    #include <colorspace_fragment>
  }
`;

/**
 * Creates the mesq.me-inspired halftone gradient sky dome (with stars & comic sun)
 * and instanced 2-tone candy-belly drifting cartoon clouds with silky horizon fade.
 */
export function createSkySystem(scene, atmosphere, sharedUniforms) {
  // 1. Sky Dome
  const skyGeo = new THREE.SphereGeometry(560, 28, 18);
  const skyUniforms = {
    uZenithColor: { value: atmosphere.skyZenith.clone() },
    uMidColor: { value: atmosphere.skyMid.clone() },
    uHorizonColor: { value: atmosphere.skyHorizon.clone() },
    uHorizonBlush: { value: atmosphere.horizonBlush.clone() },
    uFogColor: sharedUniforms.uFogColor,
    uSunColor: { value: atmosphere.sunColor.clone() },
    uSunRingColor: { value: atmosphere.sunRingColor.clone() },
    uSunDirection: { value: atmosphere.sunDirection.clone() },
    uStarVisibility: { value: atmosphere.starVisibility },
    uTime: sharedUniforms.uTime,
    uHalftoneGlobal: sharedUniforms.uHalftoneGlobal,
  };
  const skyMat = new THREE.ShaderMaterial({
    vertexShader: SKY_VERTEX_SHADER,
    fragmentShader: SKY_FRAGMENT_SHADER,
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.frustumCulled = false;
  skyMesh.renderOrder = -10;
  scene.add(skyMesh);

  // 2. Drifting 2-Tone Mesq Cartoon Clouds (1 InstancedMesh, silky radial fade & scale-in)
  const CLOUD_CLUSTERS = 34;
  const PUFFS_PER_CLUSTER = 4;
  const TOTAL_PUFFS = CLOUD_CLUSTERS * PUFFS_PER_CLUSTER;
  const CLOUD_SPAN = 640;

  const puffGeo = new THREE.IcosahedronGeometry(1, 2);
  // Flatten base like graphic pill-bottom clouds in mesq.me
  const posAttr = puffGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const py = posAttr.getY(i);
    if (py < -0.22) {
      posAttr.setY(i, -0.22 + (py + 0.22) * 0.18);
    }
  }
  puffGeo.computeVertexNormals();

  const cloudUniforms = {
    uCloudTop: { value: atmosphere.cloudTop.clone() },
    uCloudBelly: { value: atmosphere.cloudBelly.clone() },
    uRimCyan: sharedUniforms.uRimCyan,
    uRimPink: sharedUniforms.uRimPink,
    uFogColor: sharedUniforms.uFogColor,
    uFogDensity: sharedUniforms.uFogDensity,
  };

  const cloudMat = new THREE.ShaderMaterial({
    vertexShader: CLOUD_VERTEX_SHADER,
    fragmentShader: CLOUD_FRAGMENT_SHADER,
    uniforms: cloudUniforms,
    transparent: true,
    depthWrite: false, // Prevents hard depth-outline snapping on distant fading clouds!
  });

  const cloudInstanced = new THREE.InstancedMesh(puffGeo, cloudMat, TOTAL_PUFFS);
  cloudInstanced.frustumCulled = false;
  cloudInstanced.renderOrder = -2;
  scene.add(cloudInstanced);

  let seed = 4201;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const clusters = [];
  for (let c = 0; c < CLOUD_CLUSTERS; c++) {
    const baseScale = 8.0 + rand() * 8.5;
    const puffs = [];
    for (let p = 0; p < PUFFS_PER_CLUSTER; p++) {
      const isCenter = p === PUFFS_PER_CLUSTER - 1;
      const spread = isCenter ? 0 : 0.72 + rand() * 0.42;
      const angle = (p / (PUFFS_PER_CLUSTER - 1)) * Math.PI * 2 + rand() * 0.5;
      puffs.push({
        ox: isCenter ? 0 : Math.cos(angle) * baseScale * spread * 1.2,
        oy: isCenter ? baseScale * 0.14 : -baseScale * 0.08 + (rand() - 0.5) * baseScale * 0.12,
        oz: isCenter ? 0 : Math.sin(angle) * baseScale * spread * 0.65,
        sx: baseScale * (isCenter ? 1.3 : 0.7 + rand() * 0.42),
        sy: baseScale * (isCenter ? 0.8 : 0.52 + rand() * 0.25),
        sz: baseScale * (isCenter ? 0.9 : 0.58 + rand() * 0.3),
        ry: rand() * Math.PI * 2,
      });
    }
    clusters.push({
      x: (rand() - 0.5) * CLOUD_SPAN,
      y: CLOUD_DECK_BASE + rand() * (CLOUD_DECK_TOP - CLOUD_DECK_BASE),
      z: (rand() - 0.5) * CLOUD_SPAN,
      driftSpeed: 1.5 + rand() * 2.0,
      puffs,
    });
  }

  const dummyMatrix = new THREE.Matrix4();
  const dummyPos = new THREE.Vector3();
  const dummyQuat = new THREE.Quaternion();
  const dummyScale = new THREE.Vector3();
  const yAxis = new THREE.Vector3(0, 1, 0);

  function update(dt, playerPos, currentAtmo) {
    skyMesh.position.copy(playerPos);

    skyUniforms.uZenithColor.value.copy(currentAtmo.skyZenith);
    skyUniforms.uMidColor.value.copy(currentAtmo.skyMid);
    skyUniforms.uHorizonColor.value.copy(currentAtmo.skyHorizon);
    skyUniforms.uHorizonBlush.value.copy(currentAtmo.horizonBlush);
    skyUniforms.uSunColor.value.copy(currentAtmo.sunColor);
    skyUniforms.uSunRingColor.value.copy(currentAtmo.sunRingColor);
    skyUniforms.uSunDirection.value.copy(currentAtmo.sunDirection);
    skyUniforms.uStarVisibility.value = currentAtmo.starVisibility;

    cloudUniforms.uCloudTop.value.copy(currentAtmo.cloudTop);
    cloudUniforms.uCloudBelly.value.copy(currentAtmo.cloudBelly);

    const halfSpan = CLOUD_SPAN * 0.5;
    let idx = 0;
    for (let c = 0; c < CLOUD_CLUSTERS; c++) {
      const cl = clusters[c];
      cl.x += cl.driftSpeed * dt;

      let dx = cl.x - playerPos.x;
      let dz = cl.z - playerPos.z;
      if (dx > halfSpan) {
        cl.x -= CLOUD_SPAN;
        dx -= CLOUD_SPAN;
      } else if (dx < -halfSpan) {
        cl.x += CLOUD_SPAN;
        dx += CLOUD_SPAN;
      }
      if (dz > halfSpan) {
        cl.z -= CLOUD_SPAN;
        dz -= CLOUD_SPAN;
      } else if (dz < -halfSpan) {
        cl.z += CLOUD_SPAN;
        dz += CLOUD_SPAN;
      }

      // Smoothly puff clouds up from 0 as they enter the outer wrap ring (215 -> 312 units)
      const distSq = dx * dx + dz * dz;
      const dist = Math.sqrt(distSq);
      let edgeScale = 1.0;
      if (dist > 215) {
        const t = Math.max(0, Math.min(1, (312 - dist) / (312 - 215)));
        edgeScale = t * t * (3 - 2 * t);
      }

      for (let p = 0; p < PUFFS_PER_CLUSTER; p++) {
        const pf = cl.puffs[p];
        dummyPos.set(cl.x + pf.ox * edgeScale, cl.y + pf.oy * edgeScale, cl.z + pf.oz * edgeScale);
        dummyQuat.setFromAxisAngle(yAxis, pf.ry);
        dummyScale.set(pf.sx * edgeScale, pf.sy * edgeScale, pf.sz * edgeScale);
        dummyMatrix.compose(dummyPos, dummyQuat, dummyScale);
        cloudInstanced.setMatrixAt(idx++, dummyMatrix);
      }
    }
    cloudInstanced.instanceMatrix.needsUpdate = true;
  }

  function dispose() {
    skyGeo.dispose();
    skyMat.dispose();
    puffGeo.dispose();
    cloudMat.dispose();
  }

  return { update, dispose };
}
