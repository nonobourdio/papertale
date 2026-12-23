import * as THREE from 'three';
import {
  BIOMES,
  BIOME_ORDER,
  createAtmosphereState,
  sampleBiomeWeights,
  updateAtmosphereFromWeights,
} from './biomes.js';
import { createSharedCelUniforms, syncSharedCelUniforms } from './shaders/celMaterial.js';
import { createPostProcessor } from './postprocess.js';
import { createSkySystem } from './sky.js';
import { createWorld } from './world.js';
import { createPaperPlane } from './plane.js';
import { createCollectiblesSystem } from './collectibles.js';
import { createEventsSystem, EVENT_DEFS } from './events.js';
import { createAudioEngine } from './audio.js';
import { createControls } from './controls.js';
import { WATER_LEVEL, getTerrainHeight } from './terrainMath.js';

const STORAGE_KEY = 'papertale_comic_prefs_v2';

function loadPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function savePrefs(prefs) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

const _forward = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _currentLook = new THREE.Vector3();
const _biomeWeights = { cobalt: 1, sakura: 0, mint: 0, starlight: 0, dominant: 'cobalt' };

/**
 * Main Papertale Three.js engine orchestrator:
 * - Custom cel-shading + Ben-Day halftone + comic ink outline post-processing pipeline
 * - Four seamlessly blending vibrant mesq.me-inspired biomes
 * - Four dynamic interactive world events (Starfall, Lanterns, Wind Rush, Bubble Bloom)
 * - Responsive spring-damped chase camera with reactive FOV, chromatic bursts & anime speed-lines
 */
export function createGame(canvas, uiCallbacks = {}) {
  const prefs = {
    invertPitch: false,
    mouseFollow: false,
    quality: 'crisp',
    comicShaders: true,
    halftone: true,
    bestChimes: 0,
    bestStreak: 0,
    ...loadPrefs(),
  };

  // 1. Renderer setup (exact vibrant sRGB output, zero ACES desaturation of neon cyan/pink)
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false, // Depth-texture post-process handles crisp comic edges cleanly
    powerPreference: 'high-performance',
    alpha: false,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    55,
    window.innerWidth / window.innerHeight,
    0.5,
    680
  );

  // 2. Live Biome Atmosphere & Shared Cel Shader Uniforms
  const atmosphere = createAtmosphereState('cobalt');
  const sharedUniforms = createSharedCelUniforms(atmosphere);
  sharedUniforms.uHalftoneGlobal.value = prefs.halftone ? 1.0 : 0.0;

  scene.background = atmosphere.fogColor.clone();

  // 3. Single-Pass Comic Post-Processor
  const postProcess = createPostProcessor(renderer, camera, sharedUniforms);
  postProcess.setEnabled(prefs.comicShaders);

  // Detect software rasterizers (e.g. SwiftShader/llvmpipe) to keep rendering silky smooth
  const gl = renderer.getContext();
  const dbgExt = gl.getExtension('WEBGL_debug_renderer_info');
  const gpuName = dbgExt ? String(gl.getParameter(dbgExt.UNMASKED_RENDERER_WEBGL) || '') : '';
  const isSoftwareGpu = /swiftshader|llvmpipe|software|mesa offscreen/i.test(gpuName);

  function applyQuality() {
    const maxDpr = isSoftwareGpu ? 0.85 : prefs.quality === 'crisp' ? 1.5 : 1.0;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    postProcess.resize();
  }
  applyQuality();

  // 4. World, Sky, Paper Plane, Collectibles, Dynamic Events, Audio & Controls
  const sky = createSkySystem(scene, atmosphere, sharedUniforms);
  const world = createWorld(scene, atmosphere, sharedUniforms);
  const plane = createPaperPlane(scene, sharedUniforms);
  const collectibles = createCollectiblesSystem(scene, sharedUniforms);
  const events = createEventsSystem(scene, sharedUniforms, collectibles);
  const audio = createAudioEngine();
  const controls = createControls(canvas, {
    invertPitch: prefs.invertPitch,
    mouseFollow: prefs.mouseFollow,
  });

  // 5. Runtime State
  let mode = 'title'; // 'title' | 'playing' | 'paused'
  let chimes = 0;
  let streak = 0;
  let streakTimer = 0;
  let elapsedTime = 0;
  let treeBrushCooldown = 0;
  let lastBoostState = false;
  let chromaticPulse = 0;
  let speedLinesSmooth = 0;
  let activeBiomeId = 'cobalt';
  let biomeDebounce = 0;
  let rafId = null;
  let lastTimestamp = 0;
  let hudThrottle = 0;
  let cameraInitialized = false;
  let camRoll = 0;
  let lastEventState = {
    activeEvent: null,
    timeRemaining: 0,
    progress: 0,
    scoreMultiplier: 1,
  };

  function addChimes(amount, isFlowRing = true) {
    const mult = lastEventState.scoreMultiplier || 1;
    const gained = amount * (isFlowRing ? mult : 1);
    chimes += gained;
    streak++;
    streakTimer = 8.0;
    if (chimes > prefs.bestChimes) prefs.bestChimes = chimes;
    if (streak > prefs.bestStreak) prefs.bestStreak = streak;
    savePrefs(prefs);
    chromaticPulse = Math.min(1.0, chromaticPulse + 0.55);
    if (uiCallbacks.onScorePop) uiCallbacks.onScorePop(chimes, streak, gained);
    emitHud(true);
  }

  function handleRingCollect() {
    addChimes(1, true);
    plane.triggerRingSurge(6.5);
    audio.playRingChime(streak);
  }

  function handleStarCollect() {
    addChimes(3, false);
    plane.triggerRingSurge(8.5);
    audio.playStarChime();
  }

  function handleLanternCollect() {
    addChimes(2, false);
    plane.triggerRingSurge(4.2);
    audio.playRingChime(streak + 2);
  }

  function handleBubblePop() {
    addChimes(2, false);
    plane.triggerPlayfulHop();
    audio.playBubblePop();
  }

  function emitHud(force = false) {
    if (!uiCallbacks.onHudUpdate) return;
    if (!force && hudThrottle < 0.05) return;
    hudThrottle = 0;
    uiCallbacks.onHudUpdate({
      mode,
      chimes,
      streak,
      streakRatio: Math.max(0, Math.min(1, streakTimer / 8.0)),
      bestChimes: prefs.bestChimes,
      bestStreak: prefs.bestStreak,
      breeze: plane.state.breeze,
      speed: Math.round(plane.state.speed),
      altitude: Math.max(0, Math.round(plane.state.altitudeAboveGround)),
      distanceKm: (plane.state.distanceFlown / 1000).toFixed(1),
      isSkimming: plane.state.isSkimming,
      inThermal: plane.state.inThermal,
      hasUserMoved: controls.input.hasUserMoved,
      biome: BIOMES[activeBiomeId],
      event: lastEventState.activeEvent,
      eventProgress: lastEventState.progress,
      eventRemaining: Math.ceil(lastEventState.timeRemaining),
      drag: controls.drag,
    });
  }

  function updateCamera(dt, tailwindBoost = 0) {
    const pPos = plane.state.position;
    plane.getForward(_forward);

    if (mode === 'title') {
      const orbitAngle = Math.sin(elapsedTime * 0.24) * 0.42;
      const dist = 10.6;
      const sideX = Math.sin(plane.state.yaw + orbitAngle + 0.36) * dist;
      const sideZ = Math.cos(plane.state.yaw + orbitAngle + 0.36) * dist;

      _camGoal.set(pPos.x + sideX, pPos.y + 3.4, pPos.z + sideZ);
      _lookGoal.copy(pPos).addScaledVector(_forward, 9.5);
      _lookGoal.y -= 0.6;

      if (!cameraInitialized) {
        camera.position.copy(_camGoal);
        _currentLook.copy(_lookGoal);
        cameraInitialized = true;
      } else {
        const s = 1 - Math.exp(-3.4 * dt);
        camera.position.lerp(_camGoal, s);
        _currentLook.lerp(_lookGoal, s);
      }

      camera.fov = THREE.MathUtils.lerp(camera.fov, 54, 1 - Math.exp(-3 * dt));
      camera.updateProjectionMatrix();
      camera.lookAt(_currentLook);
      return;
    }

    const speedRatio = THREE.MathUtils.clamp((plane.state.speed - 18) / 34, 0, 1);
    const chaseDist = 8.4 + speedRatio * 2.2 + (plane.state.isBoosting ? 1.15 : 0) + tailwindBoost * 1.1;
    const chaseHeight = 2.95 - plane.state.pitch * 1.45;

    _camGoal.copy(pPos).addScaledVector(_forward, -chaseDist);
    _camGoal.y += chaseHeight;

    const camGround = Math.max(WATER_LEVEL, getTerrainHeight(_camGoal.x, _camGoal.z));
    if (_camGoal.y < camGround + 2.3) {
      _camGoal.y = camGround + 2.3;
    }

    _lookGoal.copy(pPos).addScaledVector(_forward, 15.5);
    _lookGoal.y += 0.65;

    if (!cameraInitialized) {
      camera.position.copy(_camGoal);
      _currentLook.copy(_lookGoal);
      cameraInitialized = true;
    } else {
      camera.position.lerp(_camGoal, 1 - Math.exp(-6.8 * dt));
      _currentLook.lerp(_lookGoal, 1 - Math.exp(-9.4 * dt));
    }

    const targetFov =
      54.5 +
      speedRatio * 7.8 +
      (plane.state.isBoosting ? 2.6 : 0) +
      (plane.state.surgeTimer > 0 ? 2.4 : 0) +
      tailwindBoost * 3.5;
    if (Math.abs(camera.fov - targetFov) > 0.02) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 1 - Math.exp(-4.8 * dt));
      camera.updateProjectionMatrix();
    }

    camera.lookAt(_currentLook);

    const targetCamRoll = plane.state.roll * 0.22;
    camRoll = THREE.MathUtils.lerp(camRoll, targetCamRoll, 1 - Math.exp(-5.2 * dt));
    camera.rotateZ(camRoll);
  }

  function checkTreetopBrush(dt) {
    if (treeBrushCooldown > 0) {
      treeBrushCooldown -= dt;
      return;
    }
    if (mode !== 'playing') return;

    const px = plane.state.position.x;
    const py = plane.state.position.y;
    const pz = plane.state.position.z;
    const tops = world.activeTreeTops;
    for (let i = 0; i < tops.length; i++) {
      const t = tops[i];
      const dx = px - t.x;
      const dy = py - t.y;
      const dz = pz - t.z;
      const r = t.r + 1.4;
      if (dx * dx + dy * dy + dz * dz < r * r) {
        treeBrushCooldown = 0.38;
        collectibles.spawnLeafFlutter(px, py, pz, t.color);
        audio.playLeafRustle();
        break;
      }
    }
  }

  let pausedNeedsRender = false;

  function renderPausedFrame() {
    postProcess.render(scene, camera, {
      chromatic: 0.14,
      speedLines: 0.0,
      outlineStrength: 0.92,
      halftoneOverlay: prefs.halftone ? 0.85 : 0.0,
    });
    pausedNeedsRender = false;
  }

  function frame(timestamp) {
    rafId = requestAnimationFrame(frame);

    if (!lastTimestamp) lastTimestamp = timestamp;
    const rawDt = (timestamp - lastTimestamp) * 0.001;
    lastTimestamp = timestamp;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    if (mode === 'paused') {
      if (pausedNeedsRender) renderPausedFrame();
      return;
    }

    elapsedTime += dt;
    hudThrottle += dt;
    chromaticPulse = Math.max(0, chromaticPulse - dt * 1.8);

    if (streakTimer > 0) {
      streakTimer = Math.max(0, streakTimer - dt);
      if (streakTimer === 0) streak = 0;
    }

    const input = controls.update(dt);

    // 1. Dynamic Events update
    const evState = events.update(dt, elapsedTime, plane.state, mode, {
      onEventStart(def) {
        chromaticPulse = 0.85;
        audio.playEventFanfare();
        if (uiCallbacks.onEventStart) uiCallbacks.onEventStart(def);
        emitHud(true);
      },
      onEventEnd(def) {
        if (uiCallbacks.onEventEnd) uiCallbacks.onEventEnd(def);
        emitHud(true);
      },
      onStarCollect: handleStarCollect,
      onLanternCollect: handleLanternCollect,
      onBubblePop: handleBubblePop,
    });
    lastEventState = evState;

    // 2. Collectibles & Thermals update
    const thermalStrength = collectibles.update(dt, elapsedTime, plane.state, mode, {
      onRingCollect: handleRingCollect,
    });

    // 3. Paper Plane physics update
    plane.update(dt, input, mode, thermalStrength, evState.tailwindBoost);

    if (mode === 'playing') {
      if (plane.state.isBoosting && !lastBoostState) {
        audio.playSoftGust(1.14);
        chromaticPulse = Math.max(chromaticPulse, 0.42);
      }
      lastBoostState = plane.state.isBoosting;
      if (plane.state.justCushioned) {
        audio.playSoftGust(0.86);
      }
    }

    checkTreetopBrush(dt);

    // 4. Seamless Biome Detection & Smooth Live Atmosphere Blending
    sampleBiomeWeights(plane.state.position.x, plane.state.position.z, _biomeWeights);
    if (_biomeWeights.dominant !== activeBiomeId) {
      biomeDebounce += dt;
      if (biomeDebounce > 0.75) {
        biomeDebounce = 0;
        activeBiomeId = _biomeWeights.dominant;
        if (mode === 'playing') {
          audio.playBiomeChord();
          if (uiCallbacks.onBiomeChange) {
            uiCallbacks.onBiomeChange(BIOMES[activeBiomeId]);
          }
        }
        emitHud(true);
      }
    } else {
      biomeDebounce = 0;
    }

    const atmoAlpha = 1 - Math.exp(-2.4 * dt);
    updateAtmosphereFromWeights(atmosphere, _biomeWeights, atmoAlpha, evState.mood);
    syncSharedCelUniforms(sharedUniforms, atmosphere, elapsedTime);
    scene.background.copy(atmosphere.fogColor);

    // 5. Update Sky, Multi-Biome World, Camera & Procedural Audio
    sky.update(dt, plane.state.position, atmosphere);
    world.update(elapsedTime, plane.state.position, atmosphere);
    updateCamera(dt, evState.tailwindBoost);
    audio.update(dt, plane.state, mode, thermalStrength, evState.tailwindBoost);

    // 6. Compute Reactive Comic Post-Process Effects (anime speed-lines + riso chromatic burst)
    const speedNorm = THREE.MathUtils.clamp((plane.state.speed - 32) / 20, 0, 1);
    const targetSpeedLines =
      mode === 'playing'
        ? Math.min(
            1.0,
            speedNorm * 0.52 +
              (plane.state.isBoosting ? 0.36 : 0) +
              (plane.state.surgeTimer > 0 ? 0.28 : 0) +
              evState.speedLineBoost
          )
        : 0.0;
    speedLinesSmooth += (targetSpeedLines - speedLinesSmooth) * (1 - Math.exp(-7.0 * dt));

    const chromaticAmt =
      0.12 +
      chromaticPulse * 0.58 +
      (plane.state.isBoosting ? 0.18 : 0) +
      evState.chromaticBoost;

    postProcess.render(scene, camera, {
      chromatic: chromaticAmt,
      speedLines: speedLinesSmooth,
      outlineStrength: 0.92,
      halftoneOverlay: prefs.halftone ? 0.85 : 0.0,
    });

    emitHud(false);
  }

  function startFlight({ muted = false } = {}) {
    audio.setMuted(muted);
    if (!muted) {
      audio.init();
      audio.playSoftGust(1.08);
    }
    mode = 'playing';
    chimes = 0;
    streak = 0;
    streakTimer = 0;
    controls.input.hasUserMoved = false;
    controls.setEnabled(true);
    chromaticPulse = 0.6;
    emitHud(true);
    if (uiCallbacks.onModeChange) uiCallbacks.onModeChange(mode);
  }

  function pauseGame() {
    if (mode !== 'playing') return;
    mode = 'paused';
    pausedNeedsRender = true;
    controls.setEnabled(false);
    audio.playUiPop();
    emitHud(true);
    if (uiCallbacks.onModeChange) uiCallbacks.onModeChange(mode);
  }

  function resumeGame() {
    if (mode !== 'paused') return;
    audio.init();
    audio.playUiPop();
    mode = 'playing';
    controls.setEnabled(true);
    lastTimestamp = performance.now();
    emitHud(true);
    if (uiCallbacks.onModeChange) uiCallbacks.onModeChange(mode);
  }

  function returnToTitle() {
    mode = 'title';
    chimes = 0;
    streak = 0;
    streakTimer = 0;
    controls.setEnabled(false);
    events.clearEvent();
    collectibles.resetCollected();
    plane.resetToValley();
    activeBiomeId = 'cobalt';
    world.forceRebuild(plane.state.position);
    cameraInitialized = false;
    emitHud(true);
    if (uiCallbacks.onModeChange) uiCallbacks.onModeChange(mode);
  }

  function warpToBiome(biomeId) {
    const b = BIOMES[biomeId];
    if (!b) return;
    audio.init();
    audio.playBiomeChord();
    plane.teleportTo(b.anchorX, b.anchorZ, 0);
    activeBiomeId = biomeId;
    sampleBiomeWeights(b.anchorX, b.anchorZ, _biomeWeights);
    updateAtmosphereFromWeights(atmosphere, _biomeWeights, 1.0, null);
    syncSharedCelUniforms(sharedUniforms, atmosphere, elapsedTime);
    world.forceRebuild(plane.state.position);
    collectibles.resetCollected();
    cameraInitialized = false;
    chromaticPulse = 0.85;
    if (mode === 'paused') {
      mode = 'playing';
      controls.setEnabled(true);
      if (uiCallbacks.onModeChange) uiCallbacks.onModeChange(mode);
    }
    if (uiCallbacks.onBiomeChange) uiCallbacks.onBiomeChange(b);
    emitHud(true);
  }

  function triggerNextEvent() {
    audio.init();
    const def = events.triggerNextEvent(plane.state, (started) => {
      chromaticPulse = 0.9;
      audio.playEventFanfare();
      if (uiCallbacks.onEventStart) uiCallbacks.onEventStart(started);
      emitHud(true);
    });
    if (mode === 'paused') {
      mode = 'playing';
      controls.setEnabled(true);
      if (uiCallbacks.onModeChange) uiCallbacks.onModeChange(mode);
    }
    return def;
  }

  function triggerEventById(id) {
    if (!EVENT_DEFS[id]) return null;
    audio.init();
    const def = events.startEvent(id, plane.state, (started) => {
      chromaticPulse = 0.9;
      audio.playEventFanfare();
      if (uiCallbacks.onEventStart) uiCallbacks.onEventStart(started);
      emitHud(true);
    });
    if (mode === 'paused') {
      mode = 'playing';
      controls.setEnabled(true);
      if (uiCallbacks.onModeChange) uiCallbacks.onModeChange(mode);
    }
    return def;
  }

  function toggleMute() {
    audio.init();
    const next = !audio.isMuted();
    audio.setMuted(next);
    if (!next) audio.playUiPop();
    return next;
  }

  function setInvertPitch(val) {
    prefs.invertPitch = Boolean(val);
    controls.setInvertPitch(prefs.invertPitch);
    savePrefs(prefs);
  }

  function setMouseFollow(val) {
    prefs.mouseFollow = Boolean(val);
    controls.setMouseFollow(prefs.mouseFollow);
    savePrefs(prefs);
  }

  function setQuality(q) {
    prefs.quality = q === 'cozy' ? 'cozy' : 'crisp';
    applyQuality();
    pausedNeedsRender = true;
    savePrefs(prefs);
  }

  function setComicShaders(val) {
    prefs.comicShaders = Boolean(val);
    postProcess.setEnabled(prefs.comicShaders);
    pausedNeedsRender = true;
    savePrefs(prefs);
  }

  function setHalftone(val) {
    prefs.halftone = Boolean(val);
    sharedUniforms.uHalftoneGlobal.value = prefs.halftone ? 1.0 : 0.0;
    pausedNeedsRender = true;
    savePrefs(prefs);
  }

  function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    applyQuality();
    pausedNeedsRender = true;
  }

  function onVisibilityChange() {
    if (document.hidden) lastTimestamp = 0;
    else lastTimestamp = performance.now();
  }

  window.addEventListener('resize', onResize);
  document.addEventListener('visibilitychange', onVisibilityChange);

  // Initial synchronous frame-0 setup so frame 1 is fully built
  sampleBiomeWeights(plane.state.position.x, plane.state.position.z, _biomeWeights);
  updateAtmosphereFromWeights(atmosphere, _biomeWeights, 1.0, null);
  syncSharedCelUniforms(sharedUniforms, atmosphere, 0);
  world.update(0, plane.state.position, atmosphere);
  sky.update(0, plane.state.position, atmosphere);
  rafId = requestAnimationFrame(frame);

  function dispose() {
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener('resize', onResize);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    controls.dispose();
    audio.dispose();
    events.dispose();
    collectibles.dispose();
    plane.dispose();
    world.dispose();
    sky.dispose();
    postProcess.dispose();
    renderer.dispose();
  }

  return {
    startFlight,
    pauseGame,
    resumeGame,
    returnToTitle,
    warpToBiome,
    triggerNextEvent,
    triggerEventById,
    toggleMute,
    setInvertPitch,
    setMouseFollow,
    setQuality,
    setComicShaders,
    setHalftone,
    setBoostHeld: controls.setBoostHeld,
    playUiPop: () => audio.playUiPop(),
    getPrefs: () => ({ ...prefs }),
    getMode: () => mode,
    getBiome: () => BIOMES[activeBiomeId],
    getBiomeList: () => BIOME_ORDER.map((id) => BIOMES[id]),
    isMuted: () => audio.isMuted(),
    dispose,
  };
}
