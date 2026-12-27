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
    vWorldDir = position;
    vec4 clipPos = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = clipPos.xyww;
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uZenithColor;
  uniform vec3 uMidColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uHorizonBlush;
  uniform vec3 uHorizonFogColor;
  uniform vec3 uSunColor;
  uniform vec3 uSunRingColor;
  uniform vec3 uSunDirection;
  uniform float uStarVisibility;
  uniform float uTime;
  uniform float uHalftoneGlobal;
  uniform float uAboveClouds;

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
    float blushD = (h - 0.11) * 4.8;
    float blushBand = exp(-(blushD * blushD));
    sky = mix(sky, uHorizonBlush, blushBand * 0.40);

    // Radiant sunlit mist rim where the horizon meets the terrain vista & endless Cloud Sea
    float horizonVeil = 1.0 - smoothstep(-0.01, 0.11, h);
    horizonVeil = horizonVeil * horizonVeil * (3.0 - 2.0 * horizonVeil);
    sky = mix(sky, uHorizonFogColor, horizonVeil);

    // Staggered comic halftone dot matrix rising softly from the lower sky
    if (uHalftoneGlobal > 0.01 && h > -0.03 && h < 0.46) {
      float dotBand = smoothstep(0.46, 0.02, h) * smoothstep(-0.03, 0.06, h);
      vec2 grid = fract(gl_FragCoord.xy * (1.0 / 11.0));
      vec2 grid2 = fract((gl_FragCoord.xy + vec2(5.5, 5.5)) * (1.0 / 11.0));
      float d1 = 1.0 - smoothstep(0.11, 0.17, length(grid - 0.5));
      float d2 = 1.0 - smoothstep(0.11, 0.17, length(grid2 - 0.5));
      float dots = max(d1, d2) * dotBand * 0.20 * uHalftoneGlobal;
      sky = mix(sky, vec3(1.0, 0.99, 0.98), dots);
    }

    // Crisp comic sun / moon disc + concentric halo rings + rotating subtle comic sunburst rays!
    float sunDot = max(dot(dir, uSunDirection), 0.0);
    float s2 = sunDot * sunDot;
    float s4 = s2 * s2;
    float sunGlow = (s4 * s2 * sunDot) * (0.26 + uAboveClouds * 0.12);
    float outerRing = smoothstep(0.986, 0.988, sunDot) - smoothstep(0.989, 0.991, sunDot);
    float innerHalo = smoothstep(0.992, 0.996, sunDot) * 0.4;
    float sunDisc = smoothstep(0.9966, 0.9974, sunDot);

    // Subtle rotating comic sunburst rays around the sun (faded softly into sky)
    vec3 sunUp = abs(uSunDirection.y) > 0.95 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
    vec3 sunRight = normalize(cross(sunUp, uSunDirection));
    vec3 sunOrthoUp = cross(uSunDirection, sunRight);
    float rayAngle = atan(dot(dir, sunOrthoUp), dot(dir, sunRight));
    float rayPattern = smoothstep(0.28, 0.78, sin(rayAngle * 14.0 + uTime * 0.18));
    float rayEnvelope = smoothstep(0.84, 0.975, sunDot) * (1.0 - sunDisc) * (1.0 - horizonVeil);
    float comicRays = rayPattern * rayEnvelope * 0.16;

    sky += uSunRingColor * (sunGlow + outerRing * 0.55 + innerHalo + comicRays);
    sky = mix(sky, uSunColor, sunDisc);

    // Shimmering stylized cel-ribbon aurora arches in Starlight Indigo twilight sky!
    if (uStarVisibility > 0.15 && h > 0.08 && h < 0.74) {
      float az = atan(dir.z, dir.x);
      float waveY1 = 0.26 + sin(az * 2.4 + uTime * 0.32) * 0.08 + cos(az * 4.1 - uTime * 0.22) * 0.04;
      float waveY2 = 0.38 + cos(az * 3.1 - uTime * 0.28) * 0.07 + sin(az * 5.2 + uTime * 0.18) * 0.03;
      float ribbon1 = exp(-pow((h - waveY1) * 14.0, 2.0));
      float ribbon2 = exp(-pow((h - waveY2) * 16.0, 2.0));
      float curtain = 0.58 + 0.42 * sin(az * 18.0 + uTime * 0.85 + h * 12.0);
      float auroraStep1 = smoothstep(0.22, 0.58, ribbon1 * curtain);
      float auroraStep2 = smoothstep(0.24, 0.62, ribbon2 * (1.2 - curtain * 0.4));
      vec3 auroraCol = mix(vec3(0.38, 0.89, 1.0), vec3(1.0, 0.31, 0.65), smoothstep(-0.3, 0.5, sin(az * 2.0 + uTime * 0.4)));
      float auroraAmt = (auroraStep1 * 0.34 + auroraStep2 * 0.24) * uStarVisibility * (1.0 - horizonVeil);
      sky = mix(sky, auroraCol, clamp(auroraAmt, 0.0, 0.46));
    }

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
  const skyGeo = new THREE.SphereGeometry(1600, 32, 20);
  const skyUniforms = {
    uZenithColor: { value: atmosphere.skyZenith.clone() },
    uMidColor: { value: atmosphere.skyMid.clone() },
    uHorizonColor: { value: atmosphere.skyHorizon.clone() },
    uHorizonBlush: { value: atmosphere.horizonBlush.clone() },
    uHorizonFogColor: sharedUniforms.uHorizonFogColor,
    uSunColor: { value: atmosphere.sunColor.clone() },
    uSunRingColor: { value: atmosphere.sunRingColor.clone() },
    uSunDirection: { value: atmosphere.sunDirection.clone() },
    uStarVisibility: { value: atmosphere.starVisibility },
    uTime: sharedUniforms.uTime,
    uHalftoneGlobal: sharedUniforms.uHalftoneGlobal,
    uAboveClouds: sharedUniforms.uAboveClouds,
  };
  const skyMat = new THREE.ShaderMaterial({
    vertexShader: SKY_VERTEX_SHADER,
    fragmentShader: SKY_FRAGMENT_SHADER,
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthTest: true,
    depthWrite: false,
    depthFunc: THREE.LessEqualDepth,
    fog: false,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.frustumCulled = false;
  // Draw sky LAST in opaque queue (after terrain, props & plane) so GPU Early-Z skips occluded sky pixels!
  skyMesh.renderOrder = 100;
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
  }

  function dispose() {
    scene.remove(skyMesh);
    skyGeo.dispose();
    skyMat.dispose();
  }

  return { update, dispose };
}
