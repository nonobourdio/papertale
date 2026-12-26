import * as THREE from 'three';

const _aboveSeaHorizon = new THREE.Color();
const _effectiveFog = new THREE.Color();

/**
 * Shared uniform block synced once per frame from the live blended biome atmosphere.
 * Every cel-shaded object in the world shares these references (O(1) scene-wide lighting & halftone sync).
 */
export function createSharedCelUniforms(atmosphere) {
  return {
    uSunDir: { value: atmosphere.sunDirection.clone() },
    uSunColor: { value: atmosphere.sunLightColor.clone() },
    uShadowTint: { value: atmosphere.shadowTint.clone() },
    uHalftoneTint: { value: atmosphere.halftoneTint.clone() },
    uRimCyan: { value: atmosphere.rimCyan.clone() },
    uRimPink: { value: atmosphere.rimPink.clone() },
    uFogColor: { value: atmosphere.fogColor.clone() },
    uHorizonFogColor: { value: atmosphere.fogColor.clone() },
    uFogDensity: { value: atmosphere.fogDensity },
    uOutlineColor: { value: atmosphere.outlineColor.clone() },
    uAboveClouds: { value: 0.0 },
    uTime: { value: 0 },
    uHalftoneGlobal: { value: 1.0 },
    uCloudAlpha: { value: 0.0 },
  };
}

export function syncSharedCelUniforms(shared, atmosphere, elapsedTime, cameraY = 0) {
  const aboveT = Math.max(0, Math.min(1, (cameraY - 74.0) / (118.0 - 74.0)));
  const aboveSmooth = aboveT * aboveT * (3.0 - 2.0 * aboveT);
  _aboveSeaHorizon.copy(atmosphere.cloudTop).lerp(atmosphere.sunLightColor, 0.28);
  _effectiveFog.copy(atmosphere.fogColor).lerp(_aboveSeaHorizon, 0.58 * aboveSmooth);

  shared.uSunDir.value.copy(atmosphere.sunDirection);
  shared.uSunColor.value.copy(atmosphere.sunLightColor);
  shared.uShadowTint.value.copy(atmosphere.shadowTint);
  shared.uHalftoneTint.value.copy(atmosphere.halftoneTint);
  shared.uRimCyan.value.copy(atmosphere.rimCyan);
  shared.uRimPink.value.copy(atmosphere.rimPink);
  shared.uFogColor.value.copy(atmosphere.fogColor);
  shared.uHorizonFogColor.value.copy(_effectiveFog);
  shared.uFogDensity.value = atmosphere.fogDensity;
  shared.uOutlineColor.value.copy(atmosphere.outlineColor);
  shared.uAboveClouds.value = aboveSmooth;
  shared.uTime.value = elapsedTime;
}

const CEL_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vColorMix;
  varying vec2 vUv;

  void main() {
    vUv = uv;

    // Combine vertex color and InstancedMesh instanceColor seamlessly
    vec3 baseCol = vec3(1.0);
    #ifdef USE_COLOR
      baseCol *= color.rgb;
    #endif
    #ifdef USE_INSTANCING_COLOR
      baseCol *= instanceColor.rgb;
    #endif
    vColorMix = baseCol;

    vec4 localPos = vec4(position, 1.0);
    vec3 localNormal = normal;

    #ifdef USE_INSTANCING
      localPos = instanceMatrix * localPos;
      localNormal = mat3(instanceMatrix) * localNormal;
    #endif

    vec4 worldPos = modelMatrix * localPos;
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * localNormal);

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const CEL_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uBaseColor;
  uniform vec3 uEmissive;
  uniform float uEmissiveIntensity;
  uniform float uRimStrength;
  uniform float uHalftoneScale;
  uniform float uHalftoneAmount;
  uniform float uSpecularStrength;
  uniform float uOpacity;
  #ifdef USE_MAP
    uniform sampler2D uMap;
  #endif

  // Shared live biome uniforms
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uShadowTint;
  uniform vec3 uHalftoneTint;
  uniform vec3 uRimCyan;
  uniform vec3 uRimPink;
  uniform vec3 uHorizonFogColor;
  uniform float uFogDensity;
  uniform float uHalftoneGlobal;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vColorMix;
  varying vec2 vUv;

  // Crisp rotated comic halftone screen dot function
  float halftonePattern(vec2 fragCoord, float cellSize, float coverage) {
    // Rotate 28 degrees like risograph / comic Ben-Day print screens
    float c = 0.8829;
    float s = 0.4695;
    vec2 rot = vec2(fragCoord.x * c - fragCoord.y * s, fragCoord.x * s + fragCoord.y * c);
    vec2 grid = fract(rot / cellSize) - 0.5;
    float dist = length(grid);
    float radius = clamp(coverage, 0.0, 0.62) * 0.62;
    return 1.0 - smoothstep(radius - 0.06, radius + 0.06, dist);
  }

  #ifdef USE_PROP_FADE
    // Branchless screen-space 4x4 Bayer threshold (bit-identical to classic 4x4 ordered dither)
    float bayer4x4(vec2 p) {
      vec2 c = floor(mod(p, 4.0));
      vec2 q = floor(c * 0.5);
      vec2 r = c - q * 2.0;
      float bLo = 2.0 * r.x + 3.0 * r.y - 4.0 * r.x * r.y;
      float bHi = 2.0 * q.x + 3.0 * q.y - 4.0 * q.x * q.y;
      return (4.0 * bLo + bHi + 0.5) * 0.0625;
    }
  #endif

  void main() {
    vec3 toCam = cameraPosition - vWorldPos;
    float horizDist = length(toCam.xz);

    #ifdef USE_PROP_FADE
      // Dissolve instanced chunk props past the outline fade (152u) and before the 3x3 chunk edge (~190u)
      if (horizDist > 152.0) {
        float keep = 1.0 - smoothstep(152.0, 188.0, horizDist);
        if (keep <= bayer4x4(gl_FragCoord.xy)) discard;
      }
    #endif

    float dist = length(toCam);
    vec3 V = toCam / max(dist, 0.0001);
    vec3 N = normalize(vWorldNormal);
    if (!gl_FrontFacing) N = -N;

    // uSunDir is pre-normalized on CPU
    vec3 L = uSunDir;

    vec3 albedo = uBaseColor * vColorMix;
    #ifdef USE_MAP
      albedo *= texture2D(uMap, vUv).rgb;
    #endif

    // 3-band stylized cel shading with crisp smooth transitions
    float ndl = dot(N, L);
    float lightBand1 = smoothstep(-0.08, 0.04, ndl); // Shadow -> Mid
    float lightBand2 = smoothstep(0.34, 0.44, ndl);  // Mid -> Bright Lit

    // Richly tinted shadow & midtone colors (never desaturated muddy grey)
    vec3 deepShadow = mix(albedo * 0.56, albedo * uShadowTint * 1.18, 0.65);
    vec3 midTone = mix(albedo * 0.86, albedo * uSunColor, 0.28);
    vec3 brightLit = albedo * mix(vec3(1.0), uSunColor, 0.45) * 1.08;

    vec3 col = mix(deepShadow, midTone, lightBand1);
    col = mix(col, brightLit, lightBand2);

    // Comic Ben-Day halftone dots inside shadow and mid-shadow bands
    if (uHalftoneAmount > 0.01 && uHalftoneGlobal > 0.01) {
      float shadowMask = 1.0 - smoothstep(-0.18, 0.42, ndl);
      if (shadowMask > 0.005) {
        float dotMask = halftonePattern(gl_FragCoord.xy, uHalftoneScale, shadowMask * 0.82);
        float distFade = exp(-dist * 0.0055);
        vec3 dotColor = mix(deepShadow * 0.72, uHalftoneTint * 0.85, 0.45);
        col = mix(col, dotColor, dotMask * uHalftoneAmount * uHalftoneGlobal * distFade * shadowMask);
      }
    }

    // Crisp cartoon specular highlight pop (great on bubbles, rings, roofs, plane creases)
    if (uSpecularStrength > 0.01) {
      vec3 H = normalize(L + V);
      float spec = smoothstep(0.92, 0.96, dot(N, H));
      col += uSunColor * spec * uSpecularStrength;
    }

    // Dual-color mesq.me chromatic rim light (electric cyan on one side, hot pink on opposite)
    if (uRimStrength > 0.01) {
      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.75);
      float rimStep = smoothstep(0.28, 0.62, fresnel);
      vec3 camRight = normalize(cross(vec3(0.0, 1.0, 0.0), V));
      float sideMix = smoothstep(-0.25, 0.25, dot(N, camRight));
      vec3 rimCol = mix(uRimPink, uRimCyan, sideMix);
      col += rimCol * rimStep * uRimStrength;
    }

    // Self-lit emissive (glowing cottage windows, neon crystal spires, rings, lanterns)
    col += uEmissive * uEmissiveIntensity;

    // Seamless two-stage horizon mist matching the sky dome & cloud-sea horizon
    // across the full vista terrain skirt (~1220u outer radius)
    float expFog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
    float veil = smoothstep(740.0, 1040.0, horizDist);
    veil = veil * veil * (3.0 - 2.0 * veil);
    float fogFactor = clamp(max(expFog, veil), 0.0, 1.0);
    col = mix(col, uHorizonFogColor, fogFactor);

    gl_FragColor = vec4(col, uOpacity);
    #include <colorspace_fragment>
  }
`;

/**
 * Factory for custom cel-shaded + halftone + chromatic rim materials.
 */
export function createCelMaterial(sharedUniforms, options = {}) {
  const {
    color = '#ffffff',
    emissive = '#000000',
    emissiveIntensity = 0.0,
    rimStrength = 0.26,
    halftoneScale = 6.5,
    halftoneAmount = 0.42,
    specularStrength = 0.0,
    vertexColors = false,
    map = null,
    side = THREE.FrontSide,
    transparent = false,
    opacity = 1.0,
    depthWrite = true,
    propFade = false,
  } = options;

  const defines = {};
  if (propFade) defines.USE_PROP_FADE = '';
  if (map) defines.USE_MAP = '';

  const uniforms = {
    ...sharedUniforms,
    uBaseColor: { value: new THREE.Color(color) },
    uEmissive: { value: new THREE.Color(emissive) },
    uEmissiveIntensity: { value: emissiveIntensity },
    uRimStrength: { value: rimStrength },
    uHalftoneScale: { value: halftoneScale },
    uHalftoneAmount: { value: halftoneAmount },
    uSpecularStrength: { value: specularStrength },
    uOpacity: { value: opacity },
  };
  if (map) {
    uniforms.uMap = { value: map };
  }

  const mat = new THREE.ShaderMaterial({
    vertexShader: CEL_VERTEX_SHADER,
    fragmentShader: CEL_FRAGMENT_SHADER,
    defines,
    uniforms,
    vertexColors,
    side,
    transparent,
    depthWrite,
  });

  return mat;
}

/**
 * Inverted-hull thick comic ink outline material for hero objects (like the origami paper plane).
 */
export function createInkOutlineMaterial(sharedUniforms, thickness = 0.045) {
  return new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      uniform float uThickness;
      varying vec3 vWorldPos;
      void main() {
        vec3 displaced = position + normal * uThickness;
        vec4 wp = modelMatrix * vec4(displaced, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uOutlineColor;
      uniform vec3 uHorizonFogColor;
      uniform float uFogDensity;
      varying vec3 vWorldPos;
      void main() {
        float dist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        vec3 col = mix(uOutlineColor, uHorizonFogColor, clamp(fogFactor, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
    uniforms: {
      uThickness: { value: thickness },
      uOutlineColor: sharedUniforms.uOutlineColor,
      uHorizonFogColor: sharedUniforms.uHorizonFogColor,
      uFogDensity: sharedUniforms.uFogDensity,
    },
    side: THREE.BackSide,
  });
}
