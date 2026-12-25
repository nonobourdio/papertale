import * as THREE from 'three';

export const CLOUD_DECK_BASE = 54;
export const CLOUD_DECK_TOP = 260;
export const SKY_CEILING = 360;

const _cloudSampleScratch = { cloudFactor: 0, inCloudBand: 0 };

/**
 * Computes smooth cloud-altitude music factors for a given world Y height:
 * - cloudFactor (0..1): 0 below the cloud deck, 1 peacefully soaring among & above the cloud towers!
 * - inCloudBand (0..1): peaks while weaving through the towering vertical cloud layer.
 */
export function sampleCloudAltitude(worldY, out = _cloudSampleScratch) {
  const t = Math.max(0, Math.min(1, (worldY - CLOUD_DECK_BASE) / (155 - CLOUD_DECK_BASE)));
  out.cloudFactor = t * t * (3 - 2 * t);

  const bandT = Math.max(
    0,
    Math.min(1, (worldY - (CLOUD_DECK_BASE - 6)) / (CLOUD_DECK_TOP - CLOUD_DECK_BASE + 24))
  );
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
  uniform float uAboveClouds;
  uniform vec3 uCloudTop;
  uniform vec3 uSunLightColor;

  varying vec3 vWorldDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, -0.25, 1.0);

    // Vivid 3-stop sky gradient (deepens into crisp stratospheric azure above the cloud lid!)
    vec3 upperZenith = mix(uZenithColor, uZenithColor * vec3(0.68, 0.78, 1.08), uAboveClouds * 0.55);
    float lowMix = smoothstep(0.0, 0.28, h);
    float highMix = smoothstep(0.20, 0.78, h);
    vec3 sky = mix(uHorizonColor, uMidColor, lowMix);
    sky = mix(sky, upperZenith, highMix);

    // Soft atmospheric blush hovering gently above the horizon veil
    float blushBand = exp(-pow((h - 0.11) * 4.8, 2.0));
    sky = mix(sky, uHorizonBlush, blushBand * 0.40);

    // Radiant sunlit mist rim where the endless Cloud Sea meets the horizon above the lid
    float horizonVeil = 1.0 - smoothstep(-0.01, 0.11, h);
    horizonVeil = horizonVeil * horizonVeil * (3.0 - 2.0 * horizonVeil);
    vec3 aboveSeaHorizon = mix(uCloudTop, uSunLightColor, 0.28);
    vec3 effectiveFog = mix(uFogColor, mix(uFogColor, aboveSeaHorizon, 0.58), uAboveClouds);
    sky = mix(sky, effectiveFog, horizonVeil);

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

    // Crisp comic sun / moon disc + concentric halo rings
    vec3 sunDir = normalize(uSunDirection);
    float sunDot = max(dot(dir, sunDir), 0.0);
    float sunGlow = pow(sunDot, 7.0) * (0.26 + uAboveClouds * 0.12);
    float outerRing = smoothstep(0.986, 0.988, sunDot) - smoothstep(0.989, 0.991, sunDot);
    float innerHalo = smoothstep(0.992, 0.996, sunDot) * 0.4;
    float sunDisc = smoothstep(0.9966, 0.9974, sunDot);

    sky += uSunRingColor * (sunGlow + outerRing * 0.55 + innerHalo);
    sky = mix(sky, uSunColor, sunDisc);

    // Twinkling 4-point sparkle stars in Starlight Indigo + faint ethereal zenith stars high above the clouds!
    float effectiveStars = max(uStarVisibility, uAboveClouds * 0.42 * smoothstep(0.24, 0.72, h));
    if (effectiveStars > 0.02 && h > 0.04) {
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
        sky = mix(sky, starCol, starVal * effectiveStars * smoothstep(0.04, 0.26, h));
      }
    }

    gl_FragColor = vec4(sky, 1.0);
    #include <colorspace_fragment>
  }
`;

/**
 * Creates the halftone gradient sky dome (with stars & comic sun) sized to frame
 * colossal 260m+ volumetric cloud towers and the 360m sky ceiling.
 */
export function createSkySystem(scene, atmosphere, sharedUniforms) {
  const skyGeo = new THREE.SphereGeometry(1300, 32, 20);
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
    uAboveClouds: { value: 0.0 },
    uCloudTop: { value: atmosphere.cloudTop.clone() },
    uSunLightColor: sharedUniforms.uSunColor,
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

  function update(dt, playerPos, currentAtmo, cameraPos = playerPos) {
    const refPos = cameraPos || playerPos;
    skyMesh.position.copy(refPos);
    skyUniforms.uZenithColor.value.copy(currentAtmo.skyZenith);
    skyUniforms.uMidColor.value.copy(currentAtmo.skyMid);
    skyUniforms.uHorizonColor.value.copy(currentAtmo.skyHorizon);
    skyUniforms.uHorizonBlush.value.copy(currentAtmo.horizonBlush);
    skyUniforms.uSunColor.value.copy(currentAtmo.sunColor);
    skyUniforms.uSunRingColor.value.copy(currentAtmo.sunRingColor);
    skyUniforms.uSunDirection.value.copy(currentAtmo.sunDirection);
    skyUniforms.uStarVisibility.value = currentAtmo.starVisibility;
    skyUniforms.uCloudTop.value.copy(currentAtmo.cloudTop);

    const aboveT = Math.max(0, Math.min(1, (refPos.y - 74.0) / (118.0 - 74.0)));
    skyUniforms.uAboveClouds.value = aboveT * aboveT * (3.0 - 2.0 * aboveT);
  }

  function dispose() {
    scene.remove(skyMesh);
    skyGeo.dispose();
    skyMat.dispose();
  }

  return { update, dispose };
}
