import * as THREE from 'three';

const POST_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const POST_FRAGMENT_SHADER = /* glsl */ `
  #include <packing>

  uniform sampler2D tColor;
  uniform sampler2D tDepth;
  uniform vec2 uResolution;
  uniform float uCameraNear;
  uniform float uCameraFar;
  uniform float uTime;

  uniform vec3 uOutlineColorSrgb;
  uniform vec3 uRimCyanSrgb;
  uniform vec3 uRimPinkSrgb;
  uniform float uOutlineStrength;
  uniform float uOutlineMaxRawDepth;
  uniform float uChromaticAmount;
  uniform float uSpeedLines;
  uniform float uImpactFlash;
  uniform float uGrainAmount;
  uniform float uHalftoneOverlay;
  uniform float uCloudImmersion;
  uniform vec3 uCloudMistColorSrgb;
  uniform float uComicEnabled;

  varying vec2 vUv;

  float readLinearDepth(vec2 uv) {
    float fragCoordZ = texture2D(tDepth, uv).x;
    float viewZ = perspectiveDepthToViewZ(fragCoordZ, uCameraNear, uCameraFar);
    return -viewZ;
  }

  float luma(vec3 c) {
    return dot(c, vec3(0.299, 0.587, 0.114));
  }

  // Fast hash for organic animated risograph/film print grain
  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    vec2 texel = 1.0 / uResolution;
    // Snap once to exact texel center so LinearFilter tColor.a and NearestFilter tDepth align 1:1
    vec2 snapUv = (floor(gl_FragCoord.xy) + 0.5) * texel;
    vec2 centered = vUv - 0.5;
    float radialDist = length(centered);
    vec4 centerSample = texture2D(tColor, snapUv);

    if (uComicEnabled < 0.5) {
      vec3 plainCol = centerSample.rgb;
      if (uCloudImmersion > 0.005) {
        float mistMask = uCloudImmersion * mix(0.18, 0.42, smoothstep(0.10, 0.86, radialDist));
        plainCol = mix(plainCol, uCloudMistColorSrgb, mistMask);
      }
      gl_FragColor = vec4(plainCol, 1.0);
      return;
    }

    // 1. Chromatic risograph/anaglyph registration shift (stronger at edges & during boosts/events)
    vec2 chromaDir = centered * (0.0022 + uChromaticAmount * 0.011);
    float r = texture2D(tColor, vUv + chromaDir).r;
    float g = centerSample.g;
    float b = texture2D(tColor, vUv - chromaDir).b;
    vec3 col = vec3(r, g, b);

    // 2. Fast 3-Tap Depth Silhouette + Foreground Architectural Crease Ink Outlines
    if (uOutlineStrength > 0.01) {
      float rawC = texture2D(tDepth, snapUv).x;
      if (rawC < uOutlineMaxRawDepth) {
        float dC = -perspectiveDepthToViewZ(rawC, uCameraNear, uCameraFar);
        float dR = readLinearDepth(snapUv + vec2(texel.x, 0.0));
        float dU = readLinearDepth(snapUv + vec2(0.0, texel.y));

        float depthScale = max(dC * 0.055, 0.58);
        float diffR = dR - dC;
        float diffU = dU - dC;

        float inkMask = 0.0;
        if (abs(diffR) + abs(diffU) > depthScale * 0.35) {
          // Binary edge ownership: reuse centerSample.a as aC (saves 1 full-res fetch per edge pixel)
          float aC = centerSample.a;
          float aR = texture2D(tColor, snapUv + vec2(texel.x, 0.0)).a;
          float aU = texture2D(tColor, snapUv + vec2(0.0, texel.y)).a;
          float ownerR = step(0.5, dR < dC ? aR : aC);
          float ownerU = step(0.5, dU < dC ? aU : aC);

          float dEdge = length(vec2(diffR * ownerR, diffU * ownerU)) / depthScale;
          float depthLine = smoothstep(0.38, 0.88, dEdge);

          float distFade = 1.0 - smoothstep(52.0, 152.0, dC);
          distFade = distFade * distFade;
          inkMask = clamp(depthLine * distFade * uOutlineStrength, 0.0, 0.88);
        }

        // Subtle foreground interior crease ink on nearby 3D props/bridges/cottages (< 58m, opaque-owned)
        if (dC < 58.0 && centerSample.a > 0.5 && inkMask < 0.6) {
          vec4 sampR = texture2D(tColor, snapUv + vec2(texel.x, 0.0));
          vec4 sampU = texture2D(tColor, snapUv + vec2(0.0, texel.y));
          float colorEdge = length(centerSample.rgb - sampR.rgb) * step(0.5, sampR.a)
                          + length(centerSample.rgb - sampU.rgb) * step(0.5, sampU.a);
          float crease = smoothstep(0.36, 0.68, colorEdge) * (1.0 - smoothstep(24.0, 58.0, dC));
          inkMask = max(inkMask, crease * 0.44 * uOutlineStrength);
        }

        if (inkMask > 0.005) {
          col = mix(col, uOutlineColorSrgb, inkMask);
        }
      }
    }

    // 3. Subtle Comic Corner Halftone Kiss (echoing mesq.me's print aesthetic)
    if (uHalftoneOverlay > 0.01) {
      float lum = luma(col);
      vec2 rotCoord = vec2(
        gl_FragCoord.x * 0.866 - gl_FragCoord.y * 0.5,
        gl_FragCoord.x * 0.5 + gl_FragCoord.y * 0.866
      );
      vec2 cell = fract(rotCoord * (1.0 / 7.5)) - 0.5;
      float dotVal = 1.0 - smoothstep(0.16, 0.25, length(cell));
      float darkKiss = smoothstep(0.38, 0.08, lum) * 0.14;
      float cornerKiss = smoothstep(0.45, 0.82, radialDist) * 0.08;
      col = mix(col, mix(uOutlineColorSrgb, uRimPinkSrgb, 0.28), dotVal * (darkKiss + cornerKiss) * uHalftoneOverlay);
    }

    // 4. Dynamic Comic Anime Speed-Lines (flashing white + cyan/pink streaks on dives & boosts!)
    if (uSpeedLines > 0.02) {
      float angle = atan(centered.y, centered.x);
      float sector = floor(angle * 34.0);
      float segPhase = fract(angle * 34.0);
      float seed = hash12(vec2(sector, floor(uTime * 14.0)));
      float lineSharp = smoothstep(0.38, 0.5, segPhase) * smoothstep(0.62, 0.5, segPhase);
      float radialStart = 0.29 + seed * 0.26 - uSpeedLines * 0.12;
      float radialMask = smoothstep(radialStart, radialStart + 0.18, radialDist);
      float activeStreak = step(0.66 - uSpeedLines * 0.28, seed);
      float streak = lineSharp * radialMask * activeStreak * uSpeedLines;

      vec3 streakColor = seed > 0.86 ? uRimCyanSrgb : (seed > 0.78 ? uRimPinkSrgb : vec3(1.0, 0.99, 0.96));
      col = mix(col, streakColor, clamp(streak * 0.82, 0.0, 0.85));
    }

    // 4b. Brief Comic Action Impact Pop Frame (stylish ring catches, threads, finish gate!)
    if (uImpactFlash > 0.01) {
      float angle = atan(centered.y, centered.x);
      float spikes = smoothstep(0.35, 0.85, sin(angle * 22.0 + floor(uTime * 20.0) * 1.7));
      float borderMask = smoothstep(0.36, 0.76, radialDist) * (0.45 + spikes * 0.55);
      vec3 popTint = mix(uRimCyanSrgb, vec3(1.0, 0.96, 0.76), 0.55);
      col = mix(col, popTint, clamp(borderMask * uImpactFlash * 0.42, 0.0, 0.48));
    }

    // 5. Soft Volumetric Cloud-Immersion Mist when flying directly inside a towering cloud
    if (uCloudImmersion > 0.005) {
      float mistMask = uCloudImmersion * mix(0.22, 0.50, smoothstep(0.10, 0.86, radialDist));
      col = mix(col, uCloudMistColorSrgb, mistMask);
    }

    // 6. Punchy Comic Pop Saturation + Subtle Print Grain
    float gray = luma(col);
    col = mix(vec3(gray), col, 1.09);

    if (uGrainAmount > 0.001) {
      float grain = (hash12(gl_FragCoord.xy + fract(uTime * 17.3) * 100.0) - 0.5) * uGrainAmount;
      col += grain;
    }

    // Soft warm vignette framing
    float vig = 1.0 - smoothstep(0.55, 0.96, radialDist) * 0.16;
    col *= vig;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const INV_GAMMA = 1.0 / 2.2;
function copyLinearToGammaSrgb(src, dst) {
  dst.setRGB(
    Math.pow(Math.max(src.r, 0), INV_GAMMA),
    Math.pow(Math.max(src.g, 0), INV_GAMMA),
    Math.pow(Math.max(src.b, 0), INV_GAMMA)
  );
}

/**
 * Single-pass WebGL2 Comic-Print Post-Processing Pipeline:
 * Renders the 3D scene into a RenderTarget with attached DepthTexture,
 * then composites crisp ink outlines, chromatic print offset, comic halftone shadow kiss,
 * dynamic anime speed-lines, and subtle risograph paper grain in one fast fullscreen pass.
 */
export function createPostProcessor(renderer, camera, sharedUniforms, volumetricClouds = null) {
  const size = new THREE.Vector2();
  renderer.getDrawingBufferSize(size);

  const renderTarget = new THREE.WebGLRenderTarget(
    Math.max(1, size.x),
    Math.max(1, size.y),
    {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      stencilBuffer: false,
      samples: 0,
    }
  );
  renderTarget.depthTexture = new THREE.DepthTexture(
    Math.max(1, size.x),
    Math.max(1, size.y)
  );
  renderTarget.depthTexture.type = THREE.UnsignedIntType;

  // Fullscreen single triangle (fastest possible screen-space pass)
  const fsGeo = new THREE.BufferGeometry();
  fsGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)
  );
  fsGeo.setAttribute(
    'uv',
    new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2)
  );

  const outlineColorSrgb = new THREE.Color();
  const rimCyanSrgb = new THREE.Color();
  const rimPinkSrgb = new THREE.Color();
  const cloudMistColorSrgb = new THREE.Color('#fffdf6');

  const postUniforms = {
    tColor: { value: renderTarget.texture },
    tDepth: { value: renderTarget.depthTexture },
    uResolution: { value: new THREE.Vector2(Math.max(1, size.x), Math.max(1, size.y)) },
    uCameraNear: { value: camera.near },
    uCameraFar: { value: camera.far },
    uTime: sharedUniforms.uTime,
    uOutlineColorSrgb: { value: outlineColorSrgb },
    uRimCyanSrgb: { value: rimCyanSrgb },
    uRimPinkSrgb: { value: rimPinkSrgb },
    uOutlineStrength: { value: 0.92 },
    uOutlineMaxRawDepth: { value: 0.997 },
    uChromaticAmount: { value: 0.14 },
    uSpeedLines: { value: 0.0 },
    uImpactFlash: { value: 0.0 },
    uGrainAmount: { value: 0.042 },
    uHalftoneOverlay: { value: 0.85 },
    uCloudImmersion: { value: 0.0 },
    uCloudMistColorSrgb: { value: cloudMistColorSrgb },
    uComicEnabled: { value: 1.0 },
  };

  const fsMat = new THREE.ShaderMaterial({
    vertexShader: POST_VERTEX_SHADER,
    fragmentShader: POST_FRAGMENT_SHADER,
    uniforms: postUniforms,
    depthTest: false,
    depthWrite: false,
  });

  const fsScene = new THREE.Scene();
  const fsCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const fsMesh = new THREE.Mesh(fsGeo, fsMat);
  fsMesh.frustumCulled = false;
  fsScene.add(fsMesh);

  let enabled = true;

  function resize() {
    renderer.getDrawingBufferSize(size);
    const w = Math.max(1, Math.floor(size.x));
    const h = Math.max(1, Math.floor(size.y));
    renderTarget.setSize(w, h);
    postUniforms.uResolution.value.set(w, h);
    if (volumetricClouds) {
      volumetricClouds.resize(w, h);
    }
  }

  function render(scene, activeCamera, effects = {}) {
    const near = activeCamera.near;
    const far = activeCamera.far;
    postUniforms.uCameraNear.value = near;
    postUniforms.uCameraFar.value = far;
    // Exact hardware depth matching viewZ = -165.0 for zero-cost sky/far-vista outline early-out
    postUniforms.uOutlineMaxRawDepth.value =
      ((near - 165.0) * far) / ((far - near) * -165.0);

    postUniforms.uChromaticAmount.value = effects.chromatic ?? 0.14;
    postUniforms.uSpeedLines.value = effects.speedLines ?? 0.0;
    postUniforms.uImpactFlash.value = effects.impactFlash ?? 0.0;
    postUniforms.uOutlineStrength.value = effects.outlineStrength ?? 0.92;
    postUniforms.uHalftoneOverlay.value = effects.halftoneOverlay ?? 0.85;
    postUniforms.uCloudImmersion.value = effects.cloudImmersion ?? 0.0;
    postUniforms.uComicEnabled.value = enabled ? 1.0 : 0.0;

    // Pre-convert uniform colors to sRGB once on CPU instead of 12 pow() calls per pixel!
    copyLinearToGammaSrgb(sharedUniforms.uOutlineColor.value, outlineColorSrgb);
    copyLinearToGammaSrgb(sharedUniforms.uRimCyan.value, rimCyanSrgb);
    copyLinearToGammaSrgb(sharedUniforms.uRimPink.value, rimPinkSrgb);
    if (effects.cloudMistColor) {
      copyLinearToGammaSrgb(effects.cloudMistColor, cloudMistColorSrgb);
    }

    // Pass 1: Base World (Layer 0: paper plane, terrain, props, sky dome, water)
    // renderer.autoClear is already true, so render() performs a single clear (no redundant clear()!)
    activeCamera.layers.set(0);
    renderer.setRenderTarget(renderTarget);
    renderer.render(scene, activeCamera);

    // Pass 2 & 3: Scissored 2x2 Temporal Volumetric Clouds + Depth-Aware Single-Tap Composite
    if (volumetricClouds) {
      volumetricClouds.renderIntoSceneRT(renderTarget, activeCamera);
    }

    // Pass 4: Transparent Sky FX (Layer 1: thermals, ring halos, particles, portals, beacons, trails)
    const prevAutoClear = renderer.autoClear;
    const prevBackground = scene.background;
    renderer.autoClear = false;
    scene.background = null;
    activeCamera.layers.set(1);
    renderer.render(scene, activeCamera);
    activeCamera.layers.set(0);
    scene.background = prevBackground;

    // Pass 5: Final Comic Post-Process (fullscreen triangle overwrites 100% -> autoClear stays false!)
    renderer.setRenderTarget(null);
    renderer.render(fsScene, fsCamera);
    renderer.autoClear = prevAutoClear;
  }

  function setEnabled(val) {
    enabled = Boolean(val);
  }

  function dispose() {
    renderTarget.depthTexture.dispose();
    renderTarget.dispose();
    fsGeo.dispose();
    fsMat.dispose();
  }

  return {
    render,
    resize,
    setEnabled,
    dispose,
  };
}
