import * as THREE from 'three';
import {
  BIOMES,
  BIOME_ORDER,
  createAtmosphereState,
  sampleBiomeWeights,
  setLockedBiome,
  updateAtmosphereFromWeights,
} from './biomes.js';
import {
  PLANES,
  PLANE_ORDER,
  UPGRADES,
  UPGRADE_ORDER,
  canAffordAnyShopItem,
  checkBiomeUnlocksForMeters,
  computeFlightStats,
  getNextLockedBiome,
  getUpgradeCost,
  isBiomeUnlocked,
  loadProgress,
  saveProgress,
} from './progression.js';
import { createSharedCelUniforms, syncSharedCelUniforms } from './shaders/celMaterial.js';
import { createPostProcessor } from './postprocess.js';
import { createSkySystem } from './sky.js';
import { createWorld } from './world.js';
import { createPaperPlane } from './plane.js';
import { createCollectiblesSystem } from './collectibles.js';
import { createAudioEngine } from './audio.js';
import { createControls } from './controls.js';
import { WATER_LEVEL, getTerrainHeight } from './terrainMath.js';

const PREFS_STORAGE_KEY = 'papertale_comic_prefs_v3';

function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function savePrefs(prefs) {
  try {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

const _forward = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _currentLook = new THREE.Vector3();
const _wingLeft = new THREE.Vector3();
const _wingRight = new THREE.Vector3();
const _biomeWeights = { cobalt: 1, sakura: 0, mint: 0, starlight: 0, dominant: 'cobalt' };

/**
 * Main Papertale Three.js engine orchestrator:
 * - Custom cel-shading + Ben-Day halftone + comic ink outline post-processing pipeline
 * - Four unlockable vibrant comic biomes selectable from Home Menu with scaling coin rates
 * - Golden wind rings (coins) + spiraling thermal updrafts
 * - Ground/water crash death flow, single-run meter milestones, and Paper Hangar shop upgrades
 */
export function createGame(canvas, uiCallbacks = {}) {
  const prefs = {
    invertPitch: false,
    mouseFollow: false,
    quality: 'crisp',
    comicShaders: true,
    halftone: true,
    ...loadPrefs(),
  };

  const progress = loadProgress();
  let flightStats = computeFlightStats(progress);
  let activeBiomeId = progress.selectedBiome;
  setLockedBiome(activeBiomeId);

  // 1. Renderer setup (exact vibrant sRGB output, zero ACES desaturation of neon cyan/pink)
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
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
  const atmosphere = createAtmosphereState(activeBiomeId);
  const sharedUniforms = createSharedCelUniforms(atmosphere);
  sharedUniforms.uHalftoneGlobal.value = prefs.halftone ? 1.0 : 0.0;
  scene.background = atmosphere.fogColor.clone();

  // 3. Single-Pass Comic Post-Processor
  const postProcess = createPostProcessor(renderer, camera, sharedUniforms);
  postProcess.setEnabled(prefs.comicShaders);

  // Detect software rasterizers (e.g. SwiftShader/llvmpipe) to keep rendering smooth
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

  // 4. World, Sky, Paper Plane, Collectibles, Audio & Controls
  const sky = createSkySystem(scene, atmosphere, sharedUniforms);
  const world = createWorld(scene, atmosphere, sharedUniforms);
  const plane = createPaperPlane(scene, sharedUniforms, PLANES[progress.equippedPlane]);
  plane.setFlightStats(flightStats);
  const collectibles = createCollectiblesSystem(scene, sharedUniforms);
  const audio = createAudioEngine();
  const controls = createControls(canvas, {
    invertPitch: prefs.invertPitch,
    mouseFollow: prefs.mouseFollow,
  });

  // 5. Runtime State
  let mode = 'home'; // 'home' | 'playing' | 'paused' | 'dead'
  let runCoins = 0;
  let runRings = 0;
  let runRollCatches = 0;
  let runMeters = 0;
  let runStreak = 0;
  let runNewBest = false;
  let runUnlockedBiomes = [];
  let runCrashSurface = 'ground';
  let runCrashOutOfEnergy = false;
  let adDoubled = false;
  let runBestNotified = false;
  let initialBestBeforeRun = progress.bestMeters;

  let elapsedTime = 0;
  let treeBrushCooldown = 0;
  let rollSparkleTimer = 0;
  let lastBoostState = false;
  let wasEnergyDepleted = false;
  let chromaticPulse = 0;
  let speedLinesSmooth = 0;
  let rafId = null;
  let lastTimestamp = 0;
  let hudThrottle = 0;
  let cameraInitialized = false;
  let camRoll = 0;
  let pausedNeedsRender = false;

  function getCoinsPerRing() {
    const b = BIOMES[activeBiomeId] || BIOMES.cobalt;
    return b.coinValue + (flightStats.bonusCoinsPerRing || 0);
  }

  function cloneProgress() {
    return {
      ...progress,
      unlockedBiomes: [...progress.unlockedBiomes],
      ownedPlanes: [...progress.ownedPlanes],
      upgrades: { ...progress.upgrades },
      canAffordShop: canAffordAnyShopItem(progress),
      nextLockedBiome: getNextLockedBiome(progress),
      coinsPerRing: getCoinsPerRing(),
      flightStats: { ...flightStats },
    };
  }

  function getRunSummary() {
    return {
      runCoins,
      runRings,
      runRollCatches,
      runMeters,
      bestMeters: progress.bestMeters,
      totalCoins: progress.coins,
      isNewBest: runNewBest,
      crashSurface: runCrashSurface,
      crashOutOfEnergy: runCrashOutOfEnergy,
      biome: BIOMES[activeBiomeId],
      unlockedBiomes: [...runUnlockedBiomes],
      nextLockedBiome: getNextLockedBiome(progress),
      adDoubled,
      canAffordShop: canAffordAnyShopItem(progress),
    };
  }

  function emitProgress() {
    if (uiCallbacks.onProgressChange) {
      uiCallbacks.onProgressChange(cloneProgress());
    }
  }

  function handleRingCollect(isBarrelRollCatch = false) {
    const stylish = Boolean(isBarrelRollCatch || plane.state.isBarrelRolling);
    const bonus = stylish ? 1 : 0;
    const gained = getCoinsPerRing() + bonus;
    runCoins += gained;
    runRings += 1;
    runStreak += 1;

    // Trigger base ring surge & energy refill before adding stylish barrel-roll bonus
    const surgeInfo = plane.triggerRingSurge();
    if (stylish) {
      runRollCatches += 1;
      plane.onBarrelRollRingCatch();
    }
    progress.coins += gained;
    progress.totalRings += 1;
    saveProgress(progress);

    collectibles.spawnEnergyRefillBurst(
      plane.state.position.x,
      plane.state.position.y,
      plane.state.position.z,
      surgeInfo.wasDepleted
    );
    audio.playRingChime(runStreak, stylish);
    if (surgeInfo.wasDepleted) {
      wasEnergyDepleted = false;
      audio.playEnergyRecovered();
    }
    chromaticPulse = Math.min(
      1.0,
      chromaticPulse + (stylish ? 0.78 : 0.55) + (surgeInfo.wasDepleted ? 0.25 : 0)
    );

    if (uiCallbacks.onCoinCollect) {
      uiCallbacks.onCoinCollect({
        runCoins,
        gained,
        bonus,
        stylish,
        totalCoins: progress.coins,
        rings: runRings,
        energyRefilled: true,
        wasEnergyDepleted: surgeInfo.wasDepleted,
        energy: plane.state.energy,
      });
    }
    if (surgeInfo.wasDepleted && uiCallbacks.onEnergyRecovered) {
      uiCallbacks.onEnergyRecovered({ energy: plane.state.energy, stylish });
    }
    if (stylish && uiCallbacks.onBarrelRollCatch) {
      uiCallbacks.onBarrelRollCatch({ gained, bonus, runRollCatches });
    }
    emitProgress();
    emitHud(true);
  }

  function handlePlayerCrash() {
    if (mode !== 'playing') return;
    mode = 'dead';
    runCrashSurface = plane.state.crashSurface || 'ground';
    runCrashOutOfEnergy = Boolean(plane.state.isEnergyDepleted);
    controls.setEnabled(false);

    const p = plane.state.position;
    collectibles.spawnCrashBurst(p.x, p.y, p.z, runCrashSurface === 'water');
    audio.playCrash(runCrashSurface === 'water');
    chromaticPulse = 1.0;

    progress.totalRuns += 1;
    if (runMeters > progress.bestMeters) {
      progress.bestMeters = runMeters;
      runNewBest = true;
    }
    const lateUnlocks = checkBiomeUnlocksForMeters(runMeters, progress);
    if (lateUnlocks.length > 0) {
      for (const b of lateUnlocks) {
        if (!runUnlockedBiomes.some((u) => u.id === b.id)) {
          runUnlockedBiomes.push(b);
        }
      }
    }
    saveProgress(progress);

    emitProgress();
    emitHud(true);
    if (uiCallbacks.onModeChange) uiCallbacks.onModeChange(mode);
    if (uiCallbacks.onPlayerDied) uiCallbacks.onPlayerDied(getRunSummary());
  }

  function emitHud(force = false) {
    if (!uiCallbacks.onHudUpdate) return;
    if (!force && hudThrottle < 0.05) return;
    hudThrottle = 0;

    const nextLocked = getNextLockedBiome(progress);
    uiCallbacks.onHudUpdate({
      mode,
      runCoins,
      totalCoins: progress.coins,
      coinsPerRing: getCoinsPerRing(),
      runRings,
      runMeters,
      bestMeters: Math.max(progress.bestMeters, runMeters),
      nextLockedBiome: nextLocked,
      breeze: plane.state.breeze,
      energy: plane.state.energy,
      isEnergyDepleted: plane.state.isEnergyDepleted,
      isClimbingWithEnergy: plane.state.isClimbingWithEnergy,
      climbDenied: plane.state.climbDenied,
      energyRefillPulse: plane.state.energyRefillPulse,
      barrelRollReady: plane.state.barrelRollReady,
      isBarrelRolling: plane.state.isBarrelRolling,
      barrelRollDir: plane.state.barrelRollDir,
      isBoosting: plane.state.isBoosting,
      boostExhausted: plane.state.boostExhausted,
      speed: Math.round(plane.state.speed),
      altitude: Math.max(0, Math.round(plane.state.altitudeAboveGround)),
      isSkimming: plane.state.isSkimming,
      inThermal: plane.state.inThermal,
      hasUserMoved: controls.input.hasUserMoved,
      biome: BIOMES[activeBiomeId],
      plane: PLANES[progress.equippedPlane],
      drag: controls.drag,
    });
  }

  function updateCamera(dt) {
    const pPos = plane.state.position;
    plane.getForward(_forward);

    if (mode === 'home') {
      const orbitAngle = Math.sin(elapsedTime * 0.24) * 0.42;
      const dist = 10.2;
      const sideX = Math.sin(plane.state.yaw + orbitAngle + 0.36) * dist;
      const sideZ = Math.cos(plane.state.yaw + orbitAngle + 0.36) * dist;

      _camGoal.set(pPos.x + sideX, pPos.y + 3.2, pPos.z + sideZ);
      _lookGoal.copy(pPos).addScaledVector(_forward, 7.5);
      _lookGoal.y -= 0.5;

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

    if (mode === 'dead') {
      const orbit = elapsedTime * 0.32;
      const dist = 11.5;
      _camGoal.set(
        pPos.x + Math.sin(orbit) * dist,
        pPos.y + 5.8,
        pPos.z + Math.cos(orbit) * dist
      );
      const camGround = Math.max(WATER_LEVEL, getTerrainHeight(_camGoal.x, _camGoal.z));
      if (_camGoal.y < camGround + 2.8) _camGoal.y = camGround + 2.8;
      _lookGoal.copy(pPos);
      _lookGoal.y += 0.6;

      camera.position.lerp(_camGoal, 1 - Math.exp(-2.8 * dt));
      _currentLook.lerp(_lookGoal, 1 - Math.exp(-4.5 * dt));
      camera.fov = THREE.MathUtils.lerp(camera.fov, 52, 1 - Math.exp(-3.5 * dt));
      camera.updateProjectionMatrix();
      camera.lookAt(_currentLook);
      return;
    }

    const speedRatio = THREE.MathUtils.clamp((plane.state.speed - 18) / 34, 0, 1);
    const rollArc = plane.state.isBarrelRolling
      ? Math.sin(plane.state.barrelRollProgress * Math.PI)
      : 0;
    const fallCam = plane.state.isEnergyDepleted
      ? THREE.MathUtils.clamp(plane.state.outOfEnergyTime / 0.8, 0, 1)
      : 0;
    const chaseDist =
      8.4 + speedRatio * 2.2 + (plane.state.isBoosting ? 1.15 : 0) + rollArc * 0.95 + fallCam * 0.7;
    const chaseHeight = 2.95 - plane.state.pitch * 1.45 + fallCam * 0.55;

    _camGoal.copy(pPos).addScaledVector(_forward, -chaseDist);
    _camGoal.y += chaseHeight;

    const camGround = Math.max(WATER_LEVEL, getTerrainHeight(_camGoal.x, _camGoal.z));
    if (_camGoal.y < camGround + 2.3) {
      _camGoal.y = camGround + 2.3;
    }

    _lookGoal.copy(pPos).addScaledVector(_forward, 15.5);
    _lookGoal.y += 0.65 - fallCam * 1.25;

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
      rollArc * 4.2 +
      fallCam * 2.2;
    if (Math.abs(camera.fov - targetFov) > 0.02) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 1 - Math.exp(-4.8 * dt));
      camera.updateProjectionMatrix();
    }

    camera.lookAt(_currentLook);

    const targetCamRoll =
      plane.state.roll * 0.22 - plane.state.barrelRollDir * rollArc * 0.14;
    camRoll = THREE.MathUtils.lerp(camRoll, targetCamRoll, 1 - Math.exp(-5.8 * dt));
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

    const input = controls.update(dt);

    // 0. Check buffered barrel roll trigger (fires before collectibles so catch radius expands immediately!)
    let startedBarrelRollDir = 0;
    if (mode === 'playing' && input.barrelRollDir !== 0) {
      if (plane.tryStartBarrelRoll(input.barrelRollDir)) {
        startedBarrelRollDir = controls.consumeBarrelRoll();
      }
    }

    // 1. Collectibles (Golden Coin Rings + Spiraling Thermals; barrel roll expands vortex catch radius!)
    const effectiveCatchRadius =
      flightStats.ringCatchRadius + (plane.state.isBarrelRolling ? 3.5 : 0);
    const thermalStrength = collectibles.update(
      dt,
      elapsedTime,
      plane.state,
      mode,
      { onRingCollect: handleRingCollect },
      effectiveCatchRadius
    );

    // 2. Paper Plane physics & crash detection
    plane.update(dt, input, mode, thermalStrength);

    if (mode === 'playing') {
      if (startedBarrelRollDir !== 0) {
        audio.init();
        audio.playBarrelRoll(startedBarrelRollDir);
        collectibles.spawnBarrelRollBurst(
          plane.state.position.x,
          plane.state.position.y,
          plane.state.position.z,
          plane.state.yaw,
          startedBarrelRollDir
        );
        chromaticPulse = Math.max(chromaticPulse, 0.56);
        rollSparkleTimer = 0;
        if (uiCallbacks.onBarrelRollStart) uiCallbacks.onBarrelRollStart(startedBarrelRollDir);
        emitHud(true);
      }

      if (plane.state.isBarrelRolling) {
        rollSparkleTimer += dt;
        if (rollSparkleTimer >= 0.045) {
          rollSparkleTimer = 0;
          plane.getWingTipWorldPositions(_wingLeft, _wingRight);
          collectibles.spawnBarrelRollSparkle(_wingLeft.x, _wingLeft.y, _wingLeft.z, 1);
          collectibles.spawnBarrelRollSparkle(_wingRight.x, _wingRight.y, _wingRight.z, 2);
        }
      }

      if (plane.state.isBoosting && !lastBoostState) {
        audio.playSoftGust(1.14);
        chromaticPulse = Math.max(chromaticPulse, 0.42);
      }
      lastBoostState = plane.state.isBoosting;

      if (plane.state.isEnergyDepleted && !wasEnergyDepleted) {
        wasEnergyDepleted = true;
        audio.playEnergyDepleted();
        chromaticPulse = Math.max(chromaticPulse, 0.36);
        if (uiCallbacks.onEnergyDepleted) uiCallbacks.onEnergyDepleted();
        emitHud(true);
      } else if (!plane.state.isEnergyDepleted && wasEnergyDepleted) {
        wasEnergyDepleted = false;
      }

      // Single-run meter counter & live biome milestone unlocks
      const nextMeters = Math.floor(plane.state.distanceFlown);
      if (nextMeters !== runMeters) {
        runMeters = nextMeters;

        const unlockedNow = checkBiomeUnlocksForMeters(runMeters, progress);
        if (unlockedNow.length > 0) {
          saveProgress(progress);
          audio.playMilestoneFanfare();
          chromaticPulse = 0.95;
          for (const b of unlockedNow) {
            runUnlockedBiomes.push(b);
            if (uiCallbacks.onBiomeUnlocked) uiCallbacks.onBiomeUnlocked(b);
          }
          emitProgress();
          emitHud(true);
        }

        if (
          !runBestNotified &&
          initialBestBeforeRun >= 150 &&
          runMeters > initialBestBeforeRun
        ) {
          runBestNotified = true;
          runNewBest = true;
          if (uiCallbacks.onNewBestMeters) uiCallbacks.onNewBestMeters(runMeters);
        }
      }

      if (plane.state.crashed) {
        handlePlayerCrash();
      }
    }

    checkTreetopBrush(dt);

    // 3. Atmosphere synced cleanly to active biome
    sampleBiomeWeights(plane.state.position.x, plane.state.position.z, _biomeWeights);
    const atmoAlpha = 1 - Math.exp(-3.2 * dt);
    updateAtmosphereFromWeights(atmosphere, _biomeWeights, atmoAlpha, null);
    syncSharedCelUniforms(sharedUniforms, atmosphere, elapsedTime);
    scene.background.copy(atmosphere.fogColor);

    // 4. Update Sky, World, Camera & Procedural Audio
    sky.update(dt, plane.state.position, atmosphere);
    world.update(elapsedTime, plane.state.position, atmosphere);
    updateCamera(dt);
    audio.update(dt, plane.state, mode, thermalStrength);

    // 5. Reactive Comic Post-Process Effects
    const speedNorm = THREE.MathUtils.clamp((plane.state.speed - 32) / 20, 0, 1);
    const rollArc = plane.state.isBarrelRolling
      ? Math.sin(plane.state.barrelRollProgress * Math.PI)
      : 0;
    const fallUrgency = plane.state.isEnergyDepleted
      ? THREE.MathUtils.clamp(plane.state.outOfEnergyTime / 0.9, 0, 1)
      : 0;
    const targetSpeedLines =
      mode === 'playing'
        ? Math.min(
            1.0,
            speedNorm * 0.52 +
              (plane.state.isBoosting ? 0.36 : 0) +
              (plane.state.surgeTimer > 0 ? 0.28 : 0) +
              rollArc * 0.42 +
              fallUrgency * 0.24
          )
        : 0.0;
    speedLinesSmooth += (targetSpeedLines - speedLinesSmooth) * (1 - Math.exp(-7.0 * dt));

    const chromaticAmt =
      0.12 +
      chromaticPulse * 0.58 +
      (plane.state.isBoosting ? 0.18 : 0) +
      rollArc * 0.22 +
      fallUrgency * 0.14;

    postProcess.render(scene, camera, {
      chromatic: chromaticAmt,
      speedLines: speedLinesSmooth,
      outlineStrength: 0.92,
      halftoneOverlay: prefs.halftone ? 0.85 : 0.0,
    });

    emitHud(false);
  }

  function applyBiomeToWorld(biomeId, isRunStart) {
    const b = BIOMES[biomeId] || BIOMES.cobalt;
    activeBiomeId = b.id;
    setLockedBiome(b.id);

    plane.resetForBiome(b.anchorX, b.anchorZ, isRunStart);
    sampleBiomeWeights(plane.state.position.x, plane.state.position.z, _biomeWeights);
    updateAtmosphereFromWeights(atmosphere, _biomeWeights, 1.0, null);
    syncSharedCelUniforms(sharedUniforms, atmosphere, elapsedTime);
    scene.background.copy(atmosphere.fogColor);

    world.forceRebuild(plane.state.position);
    collectibles.resetCollected();
    if (isRunStart) {
      collectibles.setRunStarterRings(
        plane.state.position.x,
        plane.state.position.y,
        plane.state.position.z
      );
    }
    cameraInitialized = false;
  }

  function resetRunCounters() {
    runCoins = 0;
    runRings = 0;
    runRollCatches = 0;
    runMeters = 0;
    runStreak = 0;
    runNewBest = false;
    runUnlockedBiomes = [];
    runCrashSurface = 'ground';
    runCrashOutOfEnergy = false;
    adDoubled = false;
    runBestNotified = false;
    initialBestBeforeRun = progress.bestMeters;
    rollSparkleTimer = 0;
    lastBoostState = false;
    wasEnergyDepleted = false;
  }

  function startFlight({ muted } = {}) {
    if (typeof muted === 'boolean') {
      audio.setMuted(muted);
    }
    if (!audio.isMuted()) {
      audio.init();
      audio.playSoftGust(1.08);
    }

    flightStats = computeFlightStats(progress);
    plane.setFlightStats(flightStats);
    resetRunCounters();
    applyBiomeToWorld(progress.selectedBiome, true);

    mode = 'playing';
    controls.input.hasUserMoved = false;
    controls.setEnabled(true);
    chromaticPulse = 0.6;
    lastTimestamp = performance.now();

    emitHud(true);
    if (uiCallbacks.onModeChange) uiCallbacks.onModeChange(mode);
  }

  function restartRun() {
    startFlight();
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

  function returnToHome() {
    mode = 'home';
    resetRunCounters();
    controls.setEnabled(false);
    applyBiomeToWorld(progress.selectedBiome, false);
    emitProgress();
    emitHud(true);
    if (uiCallbacks.onModeChange) uiCallbacks.onModeChange(mode);
  }

  function selectBiome(biomeId) {
    if (!BIOMES[biomeId]) return { ok: false, reason: 'invalid' };
    if (!isBiomeUnlocked(progress, biomeId)) {
      return { ok: false, reason: 'locked', requiredMeters: BIOMES[biomeId].unlockMeters };
    }
    progress.selectedBiome = biomeId;
    saveProgress(progress);

    audio.init();
    audio.playBiomeChord();
    applyBiomeToWorld(biomeId, false);
    chromaticPulse = 0.6;

    emitProgress();
    emitHud(true);
    return { ok: true, biome: BIOMES[biomeId] };
  }

  function buyUpgrade(upgradeId) {
    const def = UPGRADES[upgradeId];
    if (!def) return { ok: false, reason: 'invalid' };
    const currentLevel = progress.upgrades[upgradeId] || 0;
    const cost = getUpgradeCost(upgradeId, currentLevel);
    if (cost === null) return { ok: false, reason: 'maxed' };
    if (progress.coins < cost) return { ok: false, reason: 'coins', cost };

    progress.coins -= cost;
    progress.upgrades[upgradeId] = currentLevel + 1;
    saveProgress(progress);

    flightStats = computeFlightStats(progress);
    plane.setFlightStats(flightStats);
    audio.init();
    audio.playShopBuy();

    emitProgress();
    emitHud(true);
    return { ok: true, upgradeId, level: progress.upgrades[upgradeId], cost };
  }

  function buyOrEquipPlane(planeId) {
    const def = PLANES[planeId];
    if (!def) return { ok: false, reason: 'invalid' };
    const owned = progress.ownedPlanes.includes(planeId);

    if (!owned) {
      if (progress.coins < def.cost) {
        return { ok: false, reason: 'coins', cost: def.cost };
      }
      progress.coins -= def.cost;
      progress.ownedPlanes.push(planeId);
    }

    progress.equippedPlane = planeId;
    saveProgress(progress);

    flightStats = computeFlightStats(progress);
    plane.setFlightStats(flightStats);
    plane.setPlaneDef(def);

    audio.init();
    if (owned) audio.playUiPop();
    else audio.playShopBuy();

    chromaticPulse = 0.55;
    emitProgress();
    emitHud(true);
    return { ok: true, action: owned ? 'equipped' : 'bought', plane: def };
  }

  function claimAdDoubleCoins() {
    if (mode !== 'dead') return { ok: false, reason: 'not_dead' };
    if (adDoubled) return { ok: false, reason: 'already_claimed' };
    if (runCoins <= 0) return { ok: false, reason: 'zero_coins' };

    const bonus = runCoins;
    runCoins += bonus;
    progress.coins += bonus;
    adDoubled = true;
    saveProgress(progress);

    audio.init();
    audio.playAdDoubleFanfare();
    chromaticPulse = 0.9;

    emitProgress();
    emitHud(true);
    return { ok: true, bonus, totalRunCoins: runCoins, summary: getRunSummary() };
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
  document.addEventListener('fullscreenchange', onResize);
  document.addEventListener('webkitfullscreenchange', onResize);
  document.addEventListener('visibilitychange', onVisibilityChange);

  // Initial synchronous frame-0 setup so frame 1 is fully built
  applyBiomeToWorld(activeBiomeId, false);
  sky.update(0, plane.state.position, atmosphere);
  rafId = requestAnimationFrame(frame);

  function dispose() {
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener('resize', onResize);
    document.removeEventListener('fullscreenchange', onResize);
    document.removeEventListener('webkitfullscreenchange', onResize);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    controls.dispose();
    audio.dispose();
    collectibles.dispose();
    plane.dispose();
    world.dispose();
    sky.dispose();
    postProcess.dispose();
    renderer.dispose();
  }

  return {
    startFlight,
    restartRun,
    pauseGame,
    resumeGame,
    returnToHome,
    selectBiome,
    buyUpgrade,
    buyOrEquipPlane,
    claimAdDoubleCoins,
    toggleMute,
    setInvertPitch,
    setMouseFollow,
    setQuality,
    setComicShaders,
    setHalftone,
    setBoostHeld: controls.setBoostHeld,
    triggerBarrelRoll: (dir = 0) => {
      if (mode !== 'playing') return;
      audio.init();
      controls.triggerBarrelRoll(dir);
    },
    playUiPop: () => audio.playUiPop(),
    getPrefs: () => ({ ...prefs }),
    getProgress: cloneProgress,
    getRunSummary,
    getMode: () => mode,
    getBiome: () => BIOMES[activeBiomeId],
    getBiomeList: () => BIOME_ORDER.map((id) => BIOMES[id]),
    getUpgradeList: () => UPGRADE_ORDER.map((id) => UPGRADES[id]),
    getPlaneList: () => PLANE_ORDER.map((id) => PLANES[id]),
    isMuted: () => audio.isMuted(),
    dispose,
  };
}
