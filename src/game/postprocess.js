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

  uniform vec3 uOutlineColor;
  uniform vec3 uRimCyan;
  uniform vec3 uRimPink;
  uniform float uOutlineStrength;
  uniform float uChromaticAmount;
  uniform float uSpeedLines;
  uniform float uGrainAmount;
  uniform float uHalftoneOverlay;
  uniform float uCloudImmersion;
  uniform vec3 uCloudMistColor;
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

  vec3 toSrgb(vec3 lin) {
    return pow(max(lin, vec3(0.0)), vec3(1.0 / 2.2));
  }

  void main() {
    vec2 texel = 1.0 / uResolution;
    vec2 centered = vUv - 0.5;
    float radialDist = length(centered);
    vec4 centerSample = texture2D(tColor, vUv);

    if (uComicEnabled < 0.5) {
      vec3 plainCol = centerSample.rgb;
      if (uCloudImmersion > 0.005) {
        vec3 mistCol = toSrgb(uCloudMistColor);
        float mistMask = uCloudImmersion * mix(0.18, 0.42, smoothstep(0.10, 0.86, radialDist));
        plainCol = mix(plainCol, mistCol, mistMask);
      }
      gl_FragColor = vec4(plainCol, 1.0);
      return;
    }

    vec3 inkCol = toSrgb(uOutlineColor);
    vec3 cyanCol = toSrgb(uRimCyan);
    vec3 pinkCol = toSrgb(uRimPink);

    // 1. Chromatic risograph/anaglyph registration shift (stronger at edges & during boosts/events)
    vec2 chromaDir = centered * (0.0022 + uChromaticAmount * 0.011);
    float r = texture2D(tColor, vUv + chromaDir).r;
    float g = centerSample.g;
    float b = texture2D(tColor, vUv - chromaDir).b;
    vec3 col = vec3(r, g, b);

    // 2. Fast 3-Tap Depth Silhouette Ink Outlines (fades smoothly before horizon mist!)
    if (uOutlineStrength > 0.01) {
      // Snap to exact texel center so LinearFilter tColor.a and NearestFilter tDepth align 1:1
      vec2 snapUv = (floor(gl_FragCoord.xy) + 0.5) * texel;
      float dC = readLinearDepth(snapUv);
      if (dC < 165.0) {
        float dR = readLinearDepth(snapUv + vec2(texel.x, 0.0));
        float dU = readLinearDepth(snapUv + vec2(0.0, texel.y));

        float depthScale = max(dC * 0.055, 0.58);
        float diffR = dR - dC;
        float diffU = dU - dC;

        if (abs(diffR) + abs(diffU) > depthScale * 0.35) {
          // Binary edge ownership: the closer surface controls whether an ink outline is drawn
          // (clouds write alpha=0 -> step(0.5, a) == 0.0 strictly, eliminating even sub-LSB outline leaks)
          float aC = texture2D(tColor, snapUv).a;
          float aR = texture2D(tColor, snapUv + vec2(texel.x, 0.0)).a;
          float aU = texture2D(tColor, snapUv + vec2(0.0, texel.y)).a;
          float ownerR = step(0.5, dR < dC ? aR : aC);
          float ownerU = step(0.5, dU < dC ? aU : aC);

          float dEdge = length(vec2(diffR * ownerR, diffU * ownerU)) / depthScale;
          float depthLine = smoothstep(0.38, 0.88, dEdge);

          float distFade = 1.0 - smoothstep(52.0, 152.0, dC);
          distFade = distFade * distFade;
          float inkMask = clamp(depthLine * distFade * uOutlineStrength, 0.0, 0.86);
          col = mix(col, inkCol, inkMask);
        }
      }
    }

    // 3. Subtle Comic Corner Halftone Kiss (echoing mesq.me's print aesthetic)
    if (uHalftoneOverlay > 0.01) {
      float lum = luma(col);
      // Light staggered comic dot pattern subtly kissing deep shadows & bottom corners
      vec2 rotCoord = vec2(
        gl_FragCoord.x * 0.866 - gl_FragCoord.y * 0.5,
        gl_FragCoord.x * 0.5 + gl_FragCoord.y * 0.866
      );
      vec2 cell = fract(rotCoord / 7.5) - 0.5;
      float dotVal = 1.0 - smoothstep(0.16, 0.25, length(cell));
      float darkKiss = smoothstep(0.38, 0.08, lum) * 0.14;
      float cornerKiss = smoothstep(0.45, 0.82, radialDist) * 0.08;
      col = mix(col, mix(inkCol, pinkCol, 0.28), dotVal * (darkKiss + cornerKiss) * uHalftoneOverlay);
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

      vec3 streakColor = seed > 0.86 ? cyanCol : (seed > 0.78 ? pinkCol : vec3(1.0, 0.99, 0.96));
      col = mix(col, streakColor, clamp(streak * 0.82, 0.0, 0.85));
    }

    // 5. Soft Volumetric Cloud-Immersion Mist when flying directly inside a towering cloud
    //    Lighter in screen center so the paper plane, trails & nearby cloud ridges stay clear!
    if (uCloudImmersion > 0.005) {
      vec3 mistCol = toSrgb(uCloudMistColor);
      float mistMask = uCloudImmersion * mix(0.22, 0.50, smoothstep(0.10, 0.86, radialDist));
      col = mix(col, mistCol, mistMask);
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

  const postUniforms = {
    tColor: { value: renderTarget.texture },
    tDepth: { value: renderTarget.depthTexture },
    uResolution: { value: new THREE.Vector2(Math.max(1, size.x), Math.max(1, size.y)) },
    uCameraNear: { value: camera.near },
    uCameraFar: { value: camera.far },
    uTime: sharedUniforms.uTime,
    uOutlineColor: sharedUniforms.uOutlineColor,
    uRimCyan: sharedUniforms.uRimCyan,
    uRimPink: sharedUniforms.uRimPink,
    uOutlineStrength: { value: 0.92 },
    uChromaticAmount: { value: 0.14 },
    uSpeedLines: { value: 0.0 },
    uGrainAmount: { value: 0.042 },
    uHalftoneOverlay: { value: 0.85 },
    uCloudImmersion: { value: 0.0 },
    uCloudMistColor: { value: new THREE.Color('#fffdf6') },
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
    postUniforms.uCameraNear.value = activeCamera.near;
    postUniforms.uCameraFar.value = activeCamera.far;
    postUniforms.uChromaticAmount.value = effects.chromatic ?? 0.14;
    postUniforms.uSpeedLines.value = effects.speedLines ?? 0.0;
    postUniforms.uOutlineStrength.value = effects.outlineStrength ?? 0.92;
    postUniforms.uHalftoneOverlay.value = effects.halftoneOverlay ?? 0.85;
    postUniforms.uCloudImmersion.value = effects.cloudImmersion ?? 0.0;
    postUniforms.uComicEnabled.value = enabled ? 1.0 : 0.0;
    if (effects.cloudMistColor) {
      postUniforms.uCloudMistColor.value.copy(effects.cloudMistColor);
    }

    // Pass 1: Base World (Layer 0: sky dome, terrain, water, trees, cottages, gold rings, paper plane)
    activeCamera.layers.set(0);
    renderer.setRenderTarget(renderTarget);
    renderer.clear();
    renderer.render(scene, activeCamera);

    // Pass 2 & 3: Half-Res Volumetric Cumulonimbus Raymarch + Depth-Aware Composite & Depth Injection
    if (volumetricClouds) {
      volumetricClouds.renderIntoSceneRT(renderTarget, activeCamera);
    }

    // Pass 4: Transparent Sky FX (Layer 1: thermals, ring halos, particles, portals, beacons, trails)
    // Temporarily null out scene.background so WebGLBackground doesn't force-clear color & depth!
    const prevAutoClear = renderer.autoClear;
    const prevBackground = scene.background;
    renderer.autoClear = false;
    scene.background = null;
    activeCamera.layers.set(1);
    renderer.render(scene, activeCamera);
    activeCamera.layers.set(0);
    scene.background = prevBackground;
    renderer.autoClear = prevAutoClear;

    // Pass 5: Final Comic Post-Process (or clean direct RGB blit when Comic Shaders are OFF)
    renderer.setRenderTarget(null);
    renderer.render(fsScene, fsCamera);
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
