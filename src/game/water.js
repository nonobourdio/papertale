import * as THREE from 'three';
import {
  CHUNK_SIZE,
  WATER_LEVEL,
  getRiverCenterX,
  getTerrainHeight,
} from './terrainMath.js';

const LOCAL_SPAN = CHUNK_SIZE * 3; // 600m x 600m matching 3x3 high-detail chunk grid
const LOCAL_HALF = LOCAL_SPAN * 0.5;
const LOCAL_SEGMENTS = 64;
const OUTER_RADIUS = 1240;
const DEPTH_TEX_SIZE = 128;
const MAX_RIPPLES = 6;

const WATER_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform sampler2D uDepthMap;
  uniform vec2 uWaterOrigin;
  uniform float uLocalSpan;
  uniform float uIsLocal;

  varying vec3 vWorldPos;
  varying float vWaveHeight;

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    float waveY = 0.0;

    if (uIsLocal > 0.5) {
      vec2 uv = (wp.xz - uWaterOrigin) / uLocalSpan + 0.5;
      vec2 edgeDist = abs(uv - 0.5);
      float edgeFade = 1.0 - smoothstep(0.42, 0.495, max(edgeDist.x, edgeDist.y));

      // Keep water calm right at the beach/shoreline so waves never clip weirdly over sand
      vec4 bathy = texture2D(uDepthMap, clamp(uv, 0.005, 0.995));
      float terrainY = bathy.r * 14.0 - 7.0;
      float depth = max(0.0, -terrainY);
      float shoreCalm = smoothstep(0.35, 2.2, depth);

      float s1 = sin(wp.x * 0.085 + wp.z * 0.062 + uTime * 1.45);
      float s2 = cos(wp.x * 0.054 - wp.z * 0.095 - uTime * 1.12);
      waveY = (s1 * 0.16 + s2 * 0.11) * edgeFade * shoreCalm;
      wp.y += waveY;
    }

    vWorldPos = wp.xyz;
    vWaveHeight = waveY;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const WATER_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  uniform vec3 uFoamColor;
  uniform vec3 uSpecularColor;
  uniform vec3 uOutlineColor;
  uniform vec3 uSunDirection;
  uniform vec3 uHorizonFogColor;
  uniform float uFogDensity;
  uniform float uHalftoneGlobal;

  uniform sampler2D uDepthMap;
  uniform vec2 uWaterOrigin;
  uniform float uLocalSpan;

  // Interactive plane skim wake & expanding comic water ripples
  uniform vec3 uPlanePos;
  uniform vec2 uPlaneDir;
  uniform float uPlaneSkim;
  uniform vec4 uRipples[${MAX_RIPPLES}]; // xy = world xz, z = radius, w = alpha

  varying vec3 vWorldPos;
  varying float vWaveHeight;

  // Crisp Wind-Waker / comic stylized cellular caustic web (fast analytical interference)
  float comicCausticWeb(vec2 uv, float t) {
    vec2 pA = uv * 0.24 + vec2(t * 0.14, -t * 0.22);
    vec2 pB = vec2(uv.x * 0.82 - uv.y * 0.57, uv.x * 0.57 + uv.y * 0.82) * 0.29 + vec2(-t * 0.18, t * 0.16);
    float a = abs(sin(pA.x + sin(pA.y * 1.3 + t * 0.7)) + cos(pA.y + cos(pA.x * 1.2 - t * 0.6)));
    float b = abs(sin(pB.x + cos(pB.y * 1.25 - t * 0.8)) + cos(pB.y + sin(pB.x * 1.15 + t * 0.55)));
    float webA = 1.0 - smoothstep(0.10, 0.34, a);
    float webB = 1.0 - smoothstep(0.11, 0.36, b);
    return clamp(max(webA, webB * 0.82), 0.0, 1.0);
  }

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  void main() {
    vec3 toCam = cameraPosition - vWorldPos;
    float dist = length(toCam);
    float horizDist = length(toCam.xz);
    vec3 viewDir = toCam / max(dist, 0.0001);

    // Sample world-mapped bathymetry & river flow DataTexture inside the 600m local span
    vec2 mapUv = (vWorldPos.xz - uWaterOrigin) / uLocalSpan + 0.5;
    float inMap = step(0.008, mapUv.x) * step(mapUv.x, 0.992) * step(0.008, mapUv.y) * step(mapUv.y, 0.992);
    vec4 bathy = texture2D(uDepthMap, clamp(mapUv, 0.008, 0.992));

    // Decode seabed height (-7m..+7m) and river flow direction
    float terrainY = mix(-4.5, bathy.r * 14.0 - 7.0, inMap);
    float waterDepth = max(0.0, -terrainY);
    vec2 flowDir = normalize(mix(vec2(0.0, -1.0), (bathy.gb * 2.0 - 1.0), inMap) + vec2(0.0001, -0.0001));
    float riverFactor = bathy.a * inMap;

    // Advect coordinates downstream along actual river tangent for natural current flow
    vec2 p = vWorldPos.xz;
    vec2 flowShift = flowDir * uTime * (1.2 + riverFactor * 2.4);
    vec2 pFlow = p - flowShift;

    // Organic rotated multi-wave pattern (zero checkerboard artifacts)
    vec2 p1 = vec2(pFlow.x * 0.86 - pFlow.y * 0.50, pFlow.x * 0.50 + pFlow.y * 0.86);
    vec2 p2 = vec2(pFlow.x * 0.38 + pFlow.y * 0.92, -pFlow.x * 0.92 + pFlow.y * 0.38);

    float w1 = sin(p1.x * 0.21 + uTime * 1.15 + sin(p1.y * 0.14) * 1.45);
    float w2 = sin(p2.x * 0.28 - uTime * 0.86 + cos(p2.y * 0.18) * 1.25);
    float w3 = sin(pFlow.y * 0.36 + uTime * 1.42 + sin(pFlow.x * 0.23) * 1.05);
    float wave = w1 * 0.44 + w2 * 0.34 + w3 * 0.22;

    // 1. Depth-graded 3-band stylized cartoon water palette (crystal shallows -> vibrant mid -> deep)
    float depthT = smoothstep(0.25, 3.6, waterDepth);
    float waveBand = smoothstep(-0.22, -0.06, wave) * 0.52 + smoothstep(0.30, 0.44, wave) * 0.48;
    vec3 crystalShore = mix(uShallowColor, uFoamColor, 0.34);
    vec3 midWater = mix(uDeepColor, uShallowColor, 0.42 + waveBand * 0.48);
    vec3 col = mix(crystalShore, midWater, smoothstep(0.05, 0.55, depthT));
    col = mix(col, uDeepColor * 0.86, smoothstep(0.62, 1.0, depthT) * (1.0 - waveBand * 0.65) * 0.45);

    // 2. Stylized Wind-Waker comic caustic web drifting across shallow & mid water
    float causticDistFade = 1.0 - smoothstep(115.0, 275.0, horizDist);
    if (causticDistFade > 0.01) {
      float web = comicCausticWeb(p - flowShift * 0.55, uTime);
      float causticVis = mix(0.38, 0.18, depthT) * causticDistFade;
      col = mix(col, mix(uShallowColor, uFoamColor, 0.68), web * causticVis);
    }

    // 3. Crisp graphic comic white wave dashes & crest ribbons
    float crest = smoothstep(0.64, 0.76, wave);
    float dashMask = smoothstep(0.2, 0.72, sin(p1.y * 0.32 + p2.x * 0.18 - uTime * 0.9));
    col = mix(col, uFoamColor, crest * (0.32 + dashMask * 0.38));

    // 4. Double-layered animated comic shoreline foam & lapping beach waves!
    float shoreMask = inMap * (1.0 - smoothstep(0.0, 3.4, waterDepth));
    if (shoreMask > 0.005) {
      float scallop = sin(p.x * 0.38 + p.y * 0.31 + uTime * 1.4) * 0.24
                    + cos(p.x * 0.22 - p.y * 0.44 - uTime * 1.1) * 0.18;
      float dScalloped = waterDepth + scallop;

      // Primary crisp white shoreline hugger right against sand/rocks
      float edgeFoam = 1.0 - smoothstep(0.32, 0.62, dScalloped);

      // Rhythmic secondary lapping comic foam ring advancing & retreating toward shore
      float lapWave = fract(dScalloped * 0.48 - uTime * 0.38);
      float lapBand = smoothstep(0.58, 0.68, lapWave) * (1.0 - smoothstep(0.78, 0.88, lapWave));
      float lapEnv = smoothstep(0.25, 0.75, waterDepth) * (1.0 - smoothstep(1.35, 2.95, waterDepth));

      // Subtle comic dark-indigo shoreline contour kiss right inside the white foam
      float inkEdge = smoothstep(0.54, 0.68, dScalloped) * (1.0 - smoothstep(0.72, 0.88, dScalloped));
      col = mix(col, mix(uDeepColor, uOutlineColor, 0.52), inkEdge * 0.24 * inMap);

      float totalShoreFoam = clamp(edgeFoam * 0.92 + lapBand * lapEnv * 0.74, 0.0, 1.0);
      col = mix(col, uFoamColor, totalShoreFoam * (1.0 - smoothstep(170.0, 290.0, horizDist)));
    }

    // 5. Interactive Plane Skim V-Wake + Expanding Comic Splash Ripples!
    float wakeFoam = 0.0;
    if (uPlaneSkim > 0.01) {
      vec2 rel = p - uPlanePos.xz;
      // Behind the plane along -uPlaneDir
      float behind = -dot(rel, uPlaneDir);
      if (behind > -2.0 && behind < 36.0) {
        vec2 perpDir = vec2(-uPlaneDir.y, uPlaneDir.x);
        float side = abs(dot(rel, perpDir));
        float coneRadius = 1.2 + max(0.0, behind) * 0.34;
        float arm = 1.0 - smoothstep(0.35, 1.35, abs(side - coneRadius));
        float centerChop = (1.0 - smoothstep(0.0, coneRadius * 0.85, side)) *
                           smoothstep(0.15, 0.65, sin(behind * 1.15 - uTime * 11.0)) * 0.45;
        float lengthFade = smoothstep(-1.5, 2.5, behind) * (1.0 - smoothstep(14.0, 36.0, behind));
        wakeFoam = max(wakeFoam, (arm * 0.95 + centerChop) * lengthFade * uPlaneSkim);
      }
    }

    for (int i = 0; i < ${MAX_RIPPLES}; i++) {
      vec4 rip = uRipples[i];
      if (rip.w > 0.01) {
        float rd = length(p - rip.xy);
        float ring1 = 1.0 - smoothstep(0.25, 0.85, abs(rd - rip.z));
        float ring2 = 1.0 - smoothstep(0.2, 0.7, abs(rd - rip.z * 0.62));
        wakeFoam = max(wakeFoam, (ring1 * 0.95 + ring2 * 0.55) * rip.w);
      }
    }
    col = mix(col, uFoamColor, clamp(wakeFoam, 0.0, 0.96));

    // 6. Ben-Day Comic Halftone Dots in deeper water troughs
    if (uHalftoneGlobal > 0.01) {
      float deepMask = (1.0 - smoothstep(-0.24, 0.14, wave)) * smoothstep(0.25, 0.85, depthT);
      if (deepMask > 0.005) {
        vec2 rot = vec2(
          gl_FragCoord.x * 0.88 - gl_FragCoord.y * 0.47,
          gl_FragCoord.x * 0.47 + gl_FragCoord.y * 0.88
        );
        float dotMask = 1.0 - smoothstep(0.16, 0.25, length(fract(rot * 0.125) - 0.5));
        float distFade = exp(-dist * 0.0065);
        col = mix(col, uDeepColor * 0.58, dotMask * deepMask * 0.28 * distFade * uHalftoneGlobal);
      }
    }

    // 7. Crisp Cel Sun Reflection Ribbon + Twinkling 4-Point Cartoon Star Glints!
    vec3 normal = normalize(vec3((w1 + w2 * 0.5) * 0.045, 1.0, (w2 - w3 * 0.5) * 0.045));
    vec3 halfVec = normalize(uSunDirection + viewDir);
    float ndh = max(dot(normal, halfVec), 0.0);
    float s2 = ndh * ndh;
    float s4 = s2 * s2;
    float s8 = s4 * s4;
    float s16 = s8 * s8;
    float spec = (s16 * s16) * s8; // ndh^40
    float celSpec = smoothstep(0.36, 0.50, spec);
    col = mix(col, uSpecularColor, celSpec * 0.76);

    // 4-point comic diamond glints popping across sunlit water cells
    float glintZone = smoothstep(0.06, 0.42, s16) * (1.0 - smoothstep(140.0, 340.0, horizDist));
    if (glintZone > 0.02) {
      vec2 gGrid = floor(p * 0.17);
      vec2 gLocal = fract(p * 0.17) - 0.5;
      float rnd = hash21(gGrid);
      if (rnd > 0.74) {
        float pulse = max(0.0, sin(uTime * (2.6 + rnd * 2.8) + rnd * 31.4));
        pulse = smoothstep(0.55, 0.96, pulse);
        vec2 gp = gLocal - (vec2(hash21(gGrid + 3.1), hash21(gGrid + 7.9)) - 0.5) * 0.45;
        float star = smoothstep(0.06, 0.0, abs(gp.x)) * smoothstep(0.26, 0.0, abs(gp.y))
                   + smoothstep(0.06, 0.0, abs(gp.y)) * smoothstep(0.26, 0.0, abs(gp.x));
        float glint = clamp(star, 0.0, 1.0) * pulse * glintZone;
        col = mix(col, uSpecularColor, glint * 0.92);
      }
    }

    // 8. Soft sky Fresnel rim lift at grazing angles
    float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 3.0);
    col = mix(col, uHorizonFogColor, fresnel * 0.24);

    // 9. Seamless horizon veil matching celMaterial & outerSkirt (740m -> 1040m)
    float expFog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
    float veil = smoothstep(740.0, 1040.0, horizDist);
    veil = veil * veil * (3.0 - 2.0 * veil);
    float fogFactor = clamp(max(expFog, veil), 0.0, 1.0);
    col = mix(col, uHorizonFogColor, fogFactor);

    // Feather only the ultra-shallow wet sand edge (0..0.18m) while staying rich & crisp in water
    float baseAlpha = mix(0.84, 0.94, smoothstep(0.15, 1.6, waterDepth));
    baseAlpha = max(baseAlpha, clamp(wakeFoam * 0.95 + shoreMask * 0.88, 0.0, 1.0));
    float finalAlpha = mix(baseAlpha, 1.0, fogFactor);

    gl_FragColor = vec4(col, finalAlpha);
    #include <colorspace_fragment>
  }
`;

/**
 * Builds the seamless annular outer vista water skirt connecting the ±300m square local grid
 * smoothly out to a 1240m circle matching the outer terrain skirt.
 */
function createOuterWaterSkirtGeometry() {
  const perSide = LOCAL_SEGMENTS;
  const ringCounts = perSide * 4;
  const positions = [];
  const uvs = [];
  const indices = [];

  // Ring 0: exact ±LOCAL_HALF square perimeter; Ring 1: 1240m circular horizon rim
  const rings = [
    { r: LOCAL_HALF, round: 0.0 },
    { r: OUTER_RADIUS, round: 1.0 },
  ];

  for (let ri = 0; ri < rings.length; ri++) {
    const { r, round } = rings[ri];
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
        const x = r * (sx * (1 - round) + (sx / len) * round);
        const z = r * (sz * (1 - round) + (sz / len) * round);
        positions.push(x, 0, z);
        uvs.push(x / (OUTER_RADIUS * 2) + 0.5, z / (OUTER_RADIUS * 2) + 0.5);
      }
    }
  }

  for (let k = 0; k < ringCounts; k++) {
    const k1 = (k + 1) % ringCounts;
    const i0 = k;
    const i1 = k1;
    const o0 = ringCounts + k;
    const o1 = ringCounts + k1;
    indices.push(i0, i1, o0, i1, o1, o0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Reworked stylized comic-pop water system:
 * - World-mapped 128x128 bathymetry & river flow DataTexture (rebuilt only on chunk shift)
 * - Tessellated local wave-displaced water plane + seamless outer horizon skirt
 * - Lapping shoreline foam, flow-advected Wind-Waker caustics, 4-point star sparkles
 * - Interactive paper plane V-wake and expanding comic splash/skim ripple rings
 */
export function createWaterSystem(parentGroup, atmosphere, sharedUniforms) {
  const depthData = new Uint8Array(DEPTH_TEX_SIZE * DEPTH_TEX_SIZE * 4);
  const depthTex = new THREE.DataTexture(depthData, DEPTH_TEX_SIZE, DEPTH_TEX_SIZE, THREE.RGBAFormat);
  depthTex.minFilter = THREE.LinearFilter;
  depthTex.magFilter = THREE.LinearFilter;
  depthTex.wrapS = THREE.ClampToEdgeWrapping;
  depthTex.wrapT = THREE.ClampToEdgeWrapping;
  depthTex.needsUpdate = true;

  const rippleUniforms = [];
  const rippleState = [];
  for (let i = 0; i < MAX_RIPPLES; i++) {
    rippleUniforms.push(new THREE.Vector4(0, 0, 0, 0));
    rippleState.push({ active: false, x: 0, z: 0, radius: 0, maxRadius: 16, speed: 12, alpha: 0 });
  }
  let nextRippleSlot = 0;
  let skimRippleTimer = 0;
  let smoothSkim = 0;

  const sharedWaterUniforms = {
    uTime: sharedUniforms.uTime,
    uDeepColor: { value: atmosphere.waterDeep.clone() },
    uShallowColor: { value: atmosphere.waterShallow.clone() },
    uFoamColor: { value: atmosphere.waterFoam.clone() },
    uSpecularColor: { value: atmosphere.waterSpec.clone() },
    uOutlineColor: sharedUniforms.uOutlineColor,
    uSunDirection: sharedUniforms.uSunDir,
    uHorizonFogColor: sharedUniforms.uHorizonFogColor,
    uFogDensity: sharedUniforms.uFogDensity,
    uHalftoneGlobal: sharedUniforms.uHalftoneGlobal,
    uDepthMap: { value: depthTex },
    uWaterOrigin: { value: new THREE.Vector2(0, 0) },
    uLocalSpan: { value: LOCAL_SPAN },
    uPlanePos: { value: new THREE.Vector3(0, 30, 0) },
    uPlaneDir: { value: new THREE.Vector2(0, -1) },
    uPlaneSkim: { value: 0.0 },
    uRipples: { value: rippleUniforms },
  };

  const makeWaterMat = (isLocal) =>
    new THREE.ShaderMaterial({
      vertexShader: WATER_VERTEX_SHADER,
      fragmentShader: WATER_FRAGMENT_SHADER,
      uniforms: {
        ...sharedWaterUniforms,
        uIsLocal: { value: isLocal ? 1.0 : 0.0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.SrcAlphaFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
    });

  const localGeo = new THREE.PlaneGeometry(LOCAL_SPAN, LOCAL_SPAN, LOCAL_SEGMENTS, LOCAL_SEGMENTS);
  localGeo.rotateX(-Math.PI / 2);
  const localMat = makeWaterMat(true);
  const localMesh = new THREE.Mesh(localGeo, localMat);
  localMesh.position.y = WATER_LEVEL;
  localMesh.renderOrder = 1;
  localMesh.frustumCulled = false;
  parentGroup.add(localMesh);

  const outerGeo = createOuterWaterSkirtGeometry();
  const outerMat = makeWaterMat(false);
  const outerMesh = new THREE.Mesh(outerGeo, outerMat);
  outerMesh.position.y = WATER_LEVEL;
  outerMesh.renderOrder = 1;
  outerMesh.frustumCulled = false;
  parentGroup.add(outerMesh);

  function rebuildBathymetry(centerCX, centerCZ) {
    const originX = centerCX * CHUNK_SIZE;
    const originZ = centerCZ * CHUNK_SIZE;
    localMesh.position.x = originX;
    localMesh.position.z = originZ;
    outerMesh.position.x = originX;
    outerMesh.position.z = originZ;
    sharedWaterUniforms.uWaterOrigin.value.set(originX, originZ);

    const step = LOCAL_SPAN / DEPTH_TEX_SIZE;
    const startX = originX - LOCAL_HALF + step * 0.5;
    const startZ = originZ - LOCAL_HALF + step * 0.5;

    let ptr = 0;
    for (let iz = 0; iz < DEPTH_TEX_SIZE; iz++) {
      const wz = startZ + iz * step;
      // Analytic river tangent along -Z flow direction
      const rc0 = getRiverCenterX(wz);
      const rc1 = getRiverCenterX(wz - 6.0);
      const dx = rc1 - rc0;
      const dz = -6.0;
      const invL = 1.0 / (Math.hypot(dx, dz) || 1.0);
      const fx = dx * invL;
      const fz = dz * invL;
      const fxByte = Math.max(0, Math.min(255, Math.round((fx * 0.5 + 0.5) * 255)));
      const fzByte = Math.max(0, Math.min(255, Math.round((fz * 0.5 + 0.5) * 255)));

      for (let ix = 0; ix < DEPTH_TEX_SIZE; ix++) {
        const wx = startX + ix * step;
        const wy = getTerrainHeight(wx, wz);
        // Encode terrainY in [-7, +7] -> [0, 255]
        const hNorm = Math.max(0, Math.min(1, (wy + 7.0) / 14.0));
        const distRiver = Math.abs(wx - rc0);
        const riverFlow = Math.max(0, Math.min(1, 1.0 - distRiver / 42.0));

        depthData[ptr++] = Math.round(hNorm * 255);
        depthData[ptr++] = fxByte;
        depthData[ptr++] = fzByte;
        depthData[ptr++] = Math.round(riverFlow * 255);
      }
    }
    depthTex.needsUpdate = true;
  }

  function spawnRipple(x, z, maxRadius = 15.0, speed = 13.0, strength = 0.95) {
    const r = rippleState[nextRippleSlot];
    nextRippleSlot = (nextRippleSlot + 1) % MAX_RIPPLES;
    r.active = true;
    r.x = x;
    r.z = z;
    r.radius = 0.9;
    r.maxRadius = maxRadius;
    r.speed = speed;
    r.alpha = strength;
  }

  function update(dt, currentAtmo, planeState = null) {
    sharedWaterUniforms.uDeepColor.value.copy(currentAtmo.waterDeep);
    sharedWaterUniforms.uShallowColor.value.copy(currentAtmo.waterShallow);
    sharedWaterUniforms.uFoamColor.value.copy(currentAtmo.waterFoam);
    sharedWaterUniforms.uSpecularColor.value.copy(currentAtmo.waterSpec);

    // Track plane skim wake over water
    let targetSkim = 0;
    if (planeState && !planeState.crashed) {
      sharedWaterUniforms.uPlanePos.value.copy(planeState.position);
      const yaw = planeState.yaw || 0;
      sharedWaterUniforms.uPlaneDir.value.set(-Math.sin(yaw), -Math.cos(yaw));

      const altOverWater = planeState.position.y - WATER_LEVEL;
      if (planeState.isOverWater && altOverWater < 9.5 && altOverWater > 0.2) {
        targetSkim = THREE.MathUtils.clamp(1.0 - (altOverWater - 1.5) / 8.0, 0, 1);
        skimRippleTimer += dt;
        const interval = altOverWater < 4.2 ? 0.16 : 0.34;
        if (skimRippleTimer >= interval) {
          skimRippleTimer = 0;
          spawnRipple(
            planeState.position.x,
            planeState.position.z,
            9.0 + targetSkim * 7.5,
            10.5 + targetSkim * 4.5,
            0.45 + targetSkim * 0.45
          );
        }
      }
    }
    smoothSkim += (targetSkim - smoothSkim) * (1 - Math.exp(-8.0 * dt));
    sharedWaterUniforms.uPlaneSkim.value = smoothSkim;

    // Advance expanding comic splash/skim ripple rings
    for (let i = 0; i < MAX_RIPPLES; i++) {
      const r = rippleState[i];
      if (!r.active) {
        rippleUniforms[i].w = 0;
        continue;
      }
      r.radius += r.speed * dt;
      const t = r.radius / r.maxRadius;
      if (t >= 1.0) {
        r.active = false;
        rippleUniforms[i].w = 0;
        continue;
      }
      const fade = (1.0 - t) * (1.0 - t);
      rippleUniforms[i].set(r.x, r.z, r.radius, r.alpha * fade);
    }
  }

  function dispose() {
    parentGroup.remove(localMesh);
    parentGroup.remove(outerMesh);
    localGeo.dispose();
    localMat.dispose();
    outerGeo.dispose();
    outerMat.dispose();
    depthTex.dispose();
  }

  return {
    rebuildBathymetry,
    spawnRipple,
    update,
    dispose,
  };
}
