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
  CHAPTERS,
  LEVELS,
  buildLevelCourse,
  evaluateLevelStars,
  getLevelById,
  getNextLevel,
} from './levels.js';
import { createLevelCourseVisuals } from './levelCourse.js';
import {
  PLANES,
  PLANE_ORDER,
  UPGRADES,
  UPGRADE_ORDER,
  canAffordAnyShopItem,
  checkBiomeUnlocksForMeters,
  computeFlightStats,
  getCompletedLevelCount,
  getLevelRecord,
  getMaxStars,
  getNextLockedBiome,
  getTotalStars,
  getUpgradeCost,
  isBiomeUnlocked,
  isLevelUnlocked,
  loadProgress,
  recordLevelCompletion,
  saveProgress,
} from './progression.js';
import { createSharedCelUniforms, syncSharedCelUniforms } from './shaders/celMaterial.js';
import { createPostProcessor } from './postprocess.js';
import { createSkySystem, sampleCloudAltitude } from './sky.js';
import { createWorld } from './world.js';
import { createPaperPlane } from './plane.js';
import { createCollectiblesSystem } from './collectibles.js';
import { STEM_DEFS, createAudioEngine } from './audio.js';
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

// Pre-allocated module-level scratch vectors (zero per-frame heap allocations)
const _forward = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _currentLook = new THREE.Vector3();
const _wingLeft = new THREE.Vector3();
const _wingRight = new THREE.Vector3();
const _wpTarget = new THREE.Vector3();
const _wpCamSpace = new THREE.Vector3();
const _biomeWeights = { cobalt: 1, sakura: 0, mint: 0, starlight: 0, dominant: 'cobalt' };
const _cloudState = { cloudFactor: 0, inCloudBand: 0 };
const _musicMeta = {
  cloudFactor: 0,
  inCloudBand: 0,
  ringStreak: 0,
  biomeId: 'cobalt',
  isLevelMode: false,
  levelProgressRatio: 0,
  thermalTelemetry: null,
};

/**
 * Main Papertale Three.js engine orchestrator:
 * - Level campaign system (5 Flight School intro levels + 10 sample courses across 4 biomes)
 * - Optional Endless / Free Flight mode across unlocked biomes
 * - Custom cel-shading + Ben-Day halftone + comic ink outline post-processing pipeline
 * - Golden wind rings + hot-pink Barrel Roll rings + spiraling thermals + 3D Finish Gates
 * - Paper Hangar shop upgrades & unlockable origami planes
 */
export function createGame(canvas, uiCallbacks = {}) {
  const prefs = {
    invertPitch: false,
    quality: 'crisp',
    comicShaders: true,
    halftone: true,
    musicVolume: 0.88,
    adaptiveMusic: true,
    ...loadPrefs(),
  };

  const progress = loadProgress();
  let flightStats = computeFlightStats(progress);
  let activeLevel = getLevelById(progress.selectedLevelId);
  let activeBiomeId = progress.playMode === 'level' ? activeLevel.biome : progress.selectedBiome;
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

  // 4. World, Sky, Paper Plane, Collectibles, Level Course Visuals, Audio & Controls
  const sky = createSkySystem(scene, atmosphere, sharedUniforms);
  const world = createWorld(scene, atmosphere, sharedUniforms);
  const plane = createPaperPlane(scene, sharedUniforms, PLANES[progress.equippedPlane]);
  plane.setFlightStats(flightStats);
  const collectibles = createCollectiblesSystem(scene, sharedUniforms);
  const levelVisuals = createLevelCourseVisuals(scene, sharedUniforms);
  const audio = createAudioEngine();
  audio.setMusicVolume(prefs.musicVolume);
  audio.setAdaptiveMusic(prefs.adaptiveMusic);
  let lastPointerLockPauseAt = -Infinity;

  const controls = createControls(canvas, {
    invertPitch: prefs.invertPitch,
    onDragChange: uiCallbacks.onDragUpdate,
    onPointerLockExit: () => {
      if (mode === 'playing') {
        lastPointerLockPauseAt = performance.now();
        pauseGame();
      }
    },
  });

  // 5. Runtime State
  let mode = 'home'; // 'home' | 'playing' | 'paused' | 'dead' | 'victory'
  let activeCourse = null;

  let runCoins = 0;
  let runRingCoins = 0;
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

  // Per-level runtime state
  let levelCourseDist = 0;
  let levelProgressRatio = 0;
  let levelDistToGate = 0;
  let levelHintIdx = -1;
  let offCourseWarnAt = -999;
  let levelUsedSteer = false;
  let levelUsedClimb = false;
  let levelUsedThermal = false;
  let levelUsedBoost = false;
  let levelUsedRoll = false;
  const completedTutorialSteps = new Set();
  let lastVictorySummary = null;

  const waypointHud = {
    visible: false,
    kind: 'ring', // 'ring' | 'roll' | 'gate'
    distance: 0,
    screenX: 0.5,
    screenY: 0.5,
    offscreen: false,
    angle: 0,
  };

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
  let musicUiThrottle = 0;
  let aboveCloudsToastAt = -999;
  let wasAboveClouds = false;
  let cameraInitialized = false;
  let camRoll = 0;
  let pausedNeedsRender = false;

  function isLevelMode() {
    return progress.playMode !== 'endless';
  }

  function getCoinsPerRing() {
    const b = BIOMES[activeBiomeId] || BIOMES.cobalt;
    return b.coinValue + (flightStats.bonusCoinsPerRing || 0);
  }

  function cloneProgress() {
    const levelStatsCopy = {};
    for (const [k, v] of Object.entries(progress.levelStats || {})) {
      levelStatsCopy[k] = { ...v };
    }
    return {
      ...progress,
      levelStats: levelStatsCopy,
      unlockedBiomes: [...progress.unlockedBiomes],
      ownedPlanes: [...progress.ownedPlanes],
      upgrades: { ...progress.upgrades },
      totalStars: getTotalStars(progress),
      maxStars: getMaxStars(),
      completedLevels: getCompletedLevelCount(progress),
      totalLevels: LEVELS.length,
      canAffordShop: canAffordAnyShopItem(progress),
      nextLockedBiome: getNextLockedBiome(progress),
      coinsPerRing: getCoinsPerRing(),
      flightStats: { ...flightStats },
    };
  }

  function getTutorialChecklist() {
    if (!isLevelMode() || !activeLevel || !activeLevel.tutorialSteps) return null;
    return activeLevel.tutorialSteps.map((step) => ({
      id: step.id,
      label: step.label,
      done: completedTutorialSteps.has(step.id),
    }));
  }

  function evaluateTutorialSteps(justFinished = false) {
    if (!isLevelMode() || !activeLevel || !activeLevel.tutorialSteps) return;
    let changed = false;

    for (const step of activeLevel.tutorialSteps) {
      if (completedTutorialSteps.has(step.id)) continue;
      let met = false;
      switch (step.check) {
        case 'moved':
          met = levelUsedSteer;
          break;
        case 'climbed':
          met = levelUsedClimb;
          break;
        case 'thermal':
          met = levelUsedThermal;
          break;
        case 'boosted':
          met = levelUsedBoost;
          break;
        case 'rolled':
          met = levelUsedRoll;
          break;
        case 'rings':
          met = runRings >= (step.target || 1);
          break;
        case 'rollCatches':
          met = runRollCatches >= (step.target || 1);
          break;
        case 'finish':
          met = justFinished;
          break;
        default:
          break;
      }

      if (met) {
        completedTutorialSteps.add(step.id);
        changed = true;
        if (!justFinished) {
          audio.playTutorialStepCheck();
        }
      }
    }

    if (changed && uiCallbacks.onTutorialUpdate) {
      uiCallbacks.onTutorialUpdate(getTutorialChecklist());
    }
  }

  function getForwardTargetRing() {
    if (!activeCourse) return null;
    const rings = activeCourse.rings;
    for (let i = 0; i < rings.length; i++) {
      const r = rings[i];
      if (!r.collected && r.dist >= levelCourseDist - 2) {
        return r;
      }
    }
    return null;
  }

  function updateWaypointHud(nextRing) {
    if (!isLevelMode() || !activeCourse || mode !== 'playing') {
      waypointHud.visible = false;
      return;
    }

    const fg = activeCourse.finishGate;
    const target = nextRing || fg;
    const kind = nextRing ? (nextRing.style === 'roll' ? 'roll' : 'ring') : 'gate';

    const dist = Math.hypot(
      plane.state.position.x - target.x,
      plane.state.position.y - target.y,
      plane.state.position.z - target.z
    );

    // Anchor cleanly above the ring rim / finish gate in 3D space so screen-edge transitions never jump
    const anchorOffsetY = kind === 'gate' ? 12.2 : 5.2;
    _wpTarget.set(target.x, target.y + anchorOffsetY, target.z);

    // Transform into camera space (+X right, +Y up, -Z forward)
    _wpCamSpace.copy(_wpTarget).applyMatrix4(camera.matrixWorldInverse);
    const m00 = camera.projectionMatrix.elements[0];
    const m11 = camera.projectionMatrix.elements[5];
    let dirX = _wpCamSpace.x * m00;
    let dirY = -_wpCamSpace.y * m11;

    const inFront = _wpCamSpace.z < -0.5;
    let sx = 0.5;
    let sy = 0.5;
    if (inFront) {
      const invDepth = 0.5 / -_wpCamSpace.z;
      sx = 0.5 + dirX * invDepth;
      sy = 0.5 + dirY * invDepth;
    }

    const marginX = 0.08;
    const marginTop = 0.14;
    const marginBottom = 0.82;
    const offscreen =
      !inFront || sx < marginX || sx > 1 - marginX || sy < marginTop || sy > marginBottom;

    let clampedX = sx;
    let clampedY = sy;
    let angle = Math.PI * 0.5;
    if (offscreen) {
      if (Math.hypot(dirX, dirY) < 1e-4) {
        dirX = 0;
        dirY = 1;
      }
      const maxDx = 0.5 - marginX;
      const maxDy = dirY < 0 ? 0.5 - marginTop : marginBottom - 0.5;
      const scale = Math.max(
        Math.abs(dirX) / Math.max(0.0001, maxDx),
        Math.abs(dirY) / Math.max(0.0001, maxDy),
        1e-6
      );
      clampedX = THREE.MathUtils.clamp(0.5 + dirX / scale, marginX, 1 - marginX);
      clampedY = THREE.MathUtils.clamp(0.5 + dirY / scale, marginTop, marginBottom);
      angle = Math.atan2(dirY, dirX);
    }

    waypointHud.visible = true;
    waypointHud.kind = kind;
    waypointHud.distance = Math.max(0, Math.round(dist));
    waypointHud.screenX = clampedX;
    waypointHud.screenY = clampedY;
    waypointHud.offscreen = offscreen;
    waypointHud.angle = angle;
  }

  function getRunSummary() {
    const levelMode = isLevelMode();
    return {
      playMode: progress.playMode,
      isLevelMode: levelMode,
      level: levelMode ? activeLevel : null,
      levelProgressPct: levelMode ? Math.round(levelProgressRatio * 100) : 0,
      levelTotalRings: levelMode && activeCourse ? activeCourse.rings.length : 0,
      runCoins,
      runRingCoins,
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

  function getVictorySummary() {
    return lastVictorySummary;
  }

  function emitProgress() {
    if (uiCallbacks.onProgressChange) {
      uiCallbacks.onProgressChange(cloneProgress());
    }
  }

  function handleRingCollect(isBarrelRollCatch = false, ringRef = null) {
    const stylish = Boolean(isBarrelRollCatch || plane.state.isBarrelRolling);
    const bonus = stylish ? 1 : 0;
    const gained = getCoinsPerRing() + bonus;
    runCoins += gained;
    runRingCoins += gained;
    runRings += 1;
    runStreak += 1;

    // Sync collected flag back to activeCourse.rings so waypoint advances cleanly
    if (activeCourse && ringRef && typeof ringRef.index === 'number') {
      const cr = activeCourse.rings[ringRef.index];
      if (cr) cr.collected = true;
    }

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

    evaluateTutorialSteps(false);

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

  function handleLevelComplete() {
    if (mode !== 'playing' || !activeLevel || !activeCourse) return;
    mode = 'victory';
    controls.setEnabled(false);
    evaluateTutorialSteps(true);

    const fg = activeCourse.finishGate;
    collectibles.spawnVictoryBurst(fg.x, fg.y, fg.z);
    chromaticPulse = 1.0;

    const finishStats = {
      rings: runRings,
      totalRings: activeCourse.rings.length,
      rollCatches: runRollCatches,
      finishEnergy: plane.state.energy,
    };

    const starResult = evaluateLevelStars(activeLevel, finishStats);
    const rewards = recordLevelCompletion(progress, activeLevel, finishStats, starResult);
    runCoins += rewards.totalBonusCoins;
    progress.totalRuns += 1;
    if (runMeters > progress.bestMeters) {
      progress.bestMeters = runMeters;
    }
    saveProgress(progress);

    audio.playLevelVictoryFanfare(starResult.stars);

    const nextLevel = getNextLevel(activeLevel.id);
    lastVictorySummary = {
      level: activeLevel,
      biome: BIOMES[activeLevel.biome],
      nextLevel,
      rings: runRings,
      totalRings: activeCourse.rings.length,
      rollCatches: runRollCatches,
      finishEnergyPct: Math.round(plane.state.energy * 100),
      stars: starResult.stars,
      criteria: starResult.criteria,
      ringCoins: runRingCoins,
      firstClearBonus: rewards.firstClearBonus,
      starBonus: rewards.starBonus,
      totalBonusCoins: rewards.totalBonusCoins,
      totalRunCoins: runCoins,
      totalCoins: progress.coins,
      isFirstClear: rewards.isFirstClear,
      starsGained: rewards.starsGained,
      unlockedNextLevel: rewards.unlockedNextLevel,
      unlockedBiomes: rewards.unlockedBiomes,
      adDoubled,
      canAffordShop: canAffordAnyShopItem(progress),
    };

    emitProgress();
    emitHud(true);
    if (uiCallbacks.onModeChange) uiCallbacks.onModeChange(mode);
    if (uiCallbacks.onLevelComplete) uiCallbacks.onLevelComplete(lastVictorySummary);
  }

  function handlePlayerFail() {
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
    if (isLevelMode() && activeLevel) {
      const rec = getLevelRecord(progress, activeLevel.id);
      progress.levelStats[activeLevel.id] = {
        ...rec,
        attempts: (rec.attempts || 0) + 1,
      };
    }

    if (!isLevelMode()) {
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

    const levelMode = isLevelMode();
    const nextLocked = getNextLockedBiome(progress);
    uiCallbacks.onHudUpdate({
      mode,
      playMode: progress.playMode,
      isLevelMode: levelMode,
      level: levelMode ? activeLevel : null,
      levelTotalRings: levelMode && activeCourse ? activeCourse.rings.length : 0,
      levelProgressRatio,
      levelDistToGate: Math.max(0, Math.round(levelDistToGate)),
      waypoint: waypointHud,
      runCoins,
      totalCoins: progress.coins,
      coinsPerRing: getCoinsPerRing(),
      runRings,
      runRollCatches,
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

    if (mode === 'home' || mode === 'victory') {
      const orbitAngle =
        mode === 'victory'
          ? elapsedTime * 0.42
          : Math.sin(elapsedTime * 0.24) * 0.42;
      const dist = mode === 'victory' ? 11.2 : 10.2;
      const sideX = Math.sin(plane.state.yaw + orbitAngle + 0.36) * dist;
      const sideZ = Math.cos(plane.state.yaw + orbitAngle + 0.36) * dist;

      _camGoal.set(pPos.x + sideX, pPos.y + (mode === 'victory' ? 3.8 : 3.2), pPos.z + sideZ);
      const camGround = Math.max(WATER_LEVEL, getTerrainHeight(_camGoal.x, _camGoal.z));
      if (_camGoal.y < camGround + 2.6) _camGoal.y = camGround + 2.6;
      _lookGoal.copy(pPos).addScaledVector(_forward, mode === 'victory' ? 3.5 : 7.5);
      _lookGoal.y -= 0.4;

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
      // Keep multi-track music & Flight Deck Mixer responsive while paused (zero WebGL cost)
      _musicMeta.cloudFactor = _cloudState.cloudFactor;
      _musicMeta.inCloudBand = _cloudState.inCloudBand;
      _musicMeta.ringStreak = runStreak;
      _musicMeta.biomeId = activeBiomeId;
      _musicMeta.isLevelMode = isLevelMode();
      _musicMeta.levelProgressRatio = levelProgressRatio;
      _musicMeta.thermalTelemetry = null;
      audio.update(dt, plane.state, mode, 0, _musicMeta);
      musicUiThrottle += dt;
      if (musicUiThrottle >= 0.065) {
        musicUiThrottle = 0;
        if (uiCallbacks.onMusicUpdate) {
          uiCallbacks.onMusicUpdate(audio.getMusicSnapshot());
        }
      }
      return;
    }

    elapsedTime += dt;
    hudThrottle += dt;
    musicUiThrottle += dt;
    chromaticPulse = Math.max(0, chromaticPulse - dt * 1.8);

    const input = controls.update(dt);

    // 0. Check buffered barrel roll trigger (fires before collectibles so catch radius expands immediately!)
    let startedBarrelRollDir = 0;
    if (mode === 'playing' && input.barrelRollDir !== 0) {
      if (plane.tryStartBarrelRoll(input.barrelRollDir)) {
        startedBarrelRollDir = controls.consumeBarrelRoll();
      }
    }

    // 1. Collectibles (Golden Coin Rings + Hot-Pink Roll Rings + Spiraling Thermals)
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

    let nextCourseRing = null;

    if (mode === 'playing') {
      if (startedBarrelRollDir !== 0) {
        levelUsedRoll = true;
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
        levelUsedRoll = true;
        rollSparkleTimer += dt;
        if (rollSparkleTimer >= 0.045) {
          rollSparkleTimer = 0;
          plane.getWingTipWorldPositions(_wingLeft, _wingRight);
          collectibles.spawnBarrelRollSparkle(_wingLeft.x, _wingLeft.y, _wingLeft.z, 1);
          collectibles.spawnBarrelRollSparkle(_wingRight.x, _wingRight.y, _wingRight.z, 2);
        }
      }

      if (plane.state.isBoosting && !lastBoostState) {
        levelUsedBoost = true;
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

      runMeters = Math.floor(plane.state.distanceFlown);

      // Level-Mode Course Logic (Progress, Tutorials, Hints, Finish Gate)
      if (isLevelMode() && activeCourse && activeLevel) {
        if (Math.abs(input.steer) > 0.14) levelUsedSteer = true;
        if (input.pitch > 0.14 || plane.state.isClimbingWithEnergy) levelUsedClimb = true;
        if (thermalStrength > 0.14) levelUsedThermal = true;
        if (plane.state.isBoosting) levelUsedBoost = true;

        const sp = activeCourse.spine;
        const relX = plane.state.position.x - sp.startX;
        const relZ = plane.state.position.z - sp.startZ;
        levelCourseDist = relX * sp.fwdX + relZ * sp.fwdZ;
        const lateralDist = Math.abs(relX * sp.rightX + relZ * sp.rightZ);
        levelProgressRatio = THREE.MathUtils.clamp(levelCourseDist / Math.max(1, sp.totalDist), 0, 1);

        const fg = activeCourse.finishGate;
        levelDistToGate = Math.hypot(
          plane.state.position.x - fg.x,
          plane.state.position.y - fg.y,
          plane.state.position.z - fg.z
        );

        evaluateTutorialSteps(false);

        // Distance-triggered contextual course hints (Flight School intro levels)
        if (activeLevel.courseHints && activeLevel.courseHints.length > 0) {
          for (let i = levelHintIdx + 1; i < activeLevel.courseHints.length; i++) {
            const h = activeLevel.courseHints[i];
            if (levelCourseDist >= h.dist) {
              levelHintIdx = i;
              if (uiCallbacks.onCourseHint) uiCallbacks.onCourseHint(h);
            }
          }
        }

        // Gentle off-course warning if player strays far laterally or overshoots gate
        if (
          (lateralDist > 210 || levelCourseDist > sp.totalDist + 115) &&
          elapsedTime - offCourseWarnAt > 8.0
        ) {
          offCourseWarnAt = elapsedTime;
          if (uiCallbacks.onOffCourseWarning) uiCallbacks.onOffCourseWarning();
        }

        nextCourseRing = getForwardTargetRing();
      } else {
        // Endless Mode live biome milestone unlocks & best distance tracking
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

      if (plane.state.crashed && mode === 'playing') {
        handlePlayerFail();
      }
    }

    // Update 3D Finish Gate, guide chevrons, next-ring marker & gate-crossing check
    const crossedFinish = levelVisuals.update(
      dt,
      elapsedTime,
      plane.state.position,
      nextCourseRing,
      mode
    );
    if (crossedFinish && mode === 'playing' && isLevelMode()) {
      handleLevelComplete();
    }

    checkTreetopBrush(dt);

    // 3. Atmosphere synced cleanly to active biome
    sampleBiomeWeights(plane.state.position.x, plane.state.position.z, _biomeWeights);
    const atmoAlpha = 1 - Math.exp(-3.2 * dt);
    updateAtmosphereFromWeights(atmosphere, _biomeWeights, atmoAlpha, null);
    syncSharedCelUniforms(sharedUniforms, atmosphere, elapsedTime);
    scene.background.copy(atmosphere.fogColor);

    // 4. Update Sky, World, Camera, Waypoint Projection & Multi-Track Procedural Audio
    sky.update(dt, plane.state.position, atmosphere);
    world.update(elapsedTime, plane.state.position, atmosphere);
    updateCamera(dt);
    camera.updateMatrixWorld();
    updateWaypointHud(nextCourseRing);

    sampleCloudAltitude(plane.state.position.y, _cloudState);
    _musicMeta.cloudFactor = _cloudState.cloudFactor;
    _musicMeta.inCloudBand = _cloudState.inCloudBand;
    _musicMeta.ringStreak = runStreak;
    _musicMeta.biomeId = _biomeWeights.dominant || activeBiomeId;
    _musicMeta.isLevelMode = isLevelMode();
    _musicMeta.levelProgressRatio = levelProgressRatio;
    _musicMeta.thermalTelemetry = collectibles.getThermalTelemetry();
    audio.update(dt, plane.state, mode, thermalStrength, _musicMeta);

    const nowAboveClouds = mode === 'playing' && _cloudState.cloudFactor > 0.7;
    if (nowAboveClouds && !wasAboveClouds && elapsedTime - aboveCloudsToastAt > 18.0) {
      aboveCloudsToastAt = elapsedTime;
      if (uiCallbacks.onAboveClouds) uiCallbacks.onAboveClouds();
    }
    wasAboveClouds = nowAboveClouds;

    if (musicUiThrottle >= 0.065) {
      musicUiThrottle = 0;
      if (uiCallbacks.onMusicUpdate) {
        uiCallbacks.onMusicUpdate(audio.getMusicSnapshot());
      }
    }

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

    if (uiCallbacks.onWaypointUpdate) {
      uiCallbacks.onWaypointUpdate(waypointHud);
    }

    emitHud(false);
  }

  function applyBiomeToWorld(biomeId, isRunStart) {
    const b = BIOMES[biomeId] || BIOMES.cobalt;
    activeBiomeId = b.id;
    setLockedBiome(b.id);
    activeCourse = null;
    levelVisuals.clear();
    collectibles.clearCourseData();
    plane.setLevelModifiers(null);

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

  function applyLevelToWorld(level) {
    const b = BIOMES[level.biome] || BIOMES.cobalt;
    activeBiomeId = b.id;
    setLockedBiome(b.id);

    // Build course AFTER locking biome so terrain heights match this level's biome!
    activeCourse = buildLevelCourse(level);
    plane.setLevelModifiers(level.mods || null);
    plane.resetForCourse(activeCourse.spawn, true);

    sampleBiomeWeights(plane.state.position.x, plane.state.position.z, _biomeWeights);
    updateAtmosphereFromWeights(atmosphere, _biomeWeights, 1.0, null);
    syncSharedCelUniforms(sharedUniforms, atmosphere, elapsedTime);
    scene.background.copy(atmosphere.fogColor);

    world.forceRebuild(plane.state.position);
    collectibles.setCourseData(activeCourse.rings, activeCourse.thermals);
    levelVisuals.setCourse(activeCourse);

    levelCourseDist = 0;
    levelProgressRatio = 0;
    levelDistToGate = activeCourse.finishGate.dist;
    cameraInitialized = false;
  }

  function resetRunCounters() {
    runCoins = 0;
    runRingCoins = 0;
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

    levelCourseDist = 0;
    levelProgressRatio = 0;
    levelDistToGate = 0;
    levelHintIdx = -1;
    offCourseWarnAt = -999;
    levelUsedSteer = false;
    levelUsedClimb = false;
    levelUsedThermal = false;
    levelUsedBoost = false;
    levelUsedRoll = false;
    completedTutorialSteps.clear();
    lastVictorySummary = null;
    waypointHud.visible = false;

    rollSparkleTimer = 0;
    lastBoostState = false;
    wasEnergyDepleted = false;
    wasAboveClouds = false;
  }

  function startLevel(levelId = progress.selectedLevelId, { muted } = {}) {
    const targetLevel = getLevelById(levelId);
    if (!isLevelUnlocked(progress, targetLevel)) {
      return { ok: false, reason: 'locked' };
    }

    if (typeof muted === 'boolean') {
      audio.setMuted(muted);
    }
    if (!audio.isMuted()) {
      audio.init();
      audio.playSoftGust(1.08);
    }

    progress.playMode = 'level';
    progress.selectedLevelId = targetLevel.id;
    activeLevel = targetLevel;
    saveProgress(progress);

    flightStats = computeFlightStats(progress);
    plane.setFlightStats(flightStats);
    resetRunCounters();
    applyLevelToWorld(activeLevel);

    mode = 'playing';
    controls.input.hasUserMoved = false;
    controls.setEnabled(true);
    chromaticPulse = 0.6;
    lastTimestamp = performance.now();

    if (uiCallbacks.onTutorialUpdate) {
      uiCallbacks.onTutorialUpdate(getTutorialChecklist());
    }
    emitProgress();
    emitHud(true);
    if (uiCallbacks.onModeChange) uiCallbacks.onModeChange(mode);
    return { ok: true, level: activeLevel };
  }

  function startEndless({ muted } = {}) {
    if (typeof muted === 'boolean') {
      audio.setMuted(muted);
    }
    if (!audio.isMuted()) {
      audio.init();
      audio.playSoftGust(1.08);
    }

    progress.playMode = 'endless';
    saveProgress(progress);

    flightStats = computeFlightStats(progress);
    plane.setFlightStats(flightStats);
    resetRunCounters();
    applyBiomeToWorld(progress.selectedBiome, true);

    mode = 'playing';
    controls.input.hasUserMoved = false;
    controls.setEnabled(true);
    chromaticPulse = 0.6;
    lastTimestamp = performance.now();

    if (uiCallbacks.onTutorialUpdate) uiCallbacks.onTutorialUpdate(null);
    emitProgress();
    emitHud(true);
    if (uiCallbacks.onModeChange) uiCallbacks.onModeChange(mode);
    return { ok: true };
  }

  function startFlight(opts = {}) {
    if (progress.playMode === 'endless') {
      return startEndless(opts);
    }
    return startLevel(progress.selectedLevelId, opts);
  }

  function startNextLevel() {
    const next = getNextLevel(activeLevel.id);
    if (!next) return { ok: false, reason: 'no_next' };
    return startLevel(next.id);
  }

  function restartRun() {
    return startFlight();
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
    audio.setAuditionOpenFilter(false);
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
    const previewBiome = isLevelMode() ? activeLevel.biome : progress.selectedBiome;
    applyBiomeToWorld(previewBiome, false);
    if (uiCallbacks.onTutorialUpdate) uiCallbacks.onTutorialUpdate(null);
    emitProgress();
    emitHud(true);
    if (uiCallbacks.onModeChange) uiCallbacks.onModeChange(mode);
  }

  function selectLevel(levelId) {
    const lvl = getLevelById(levelId);
    if (!lvl) return { ok: false, reason: 'invalid' };
    if (!isLevelUnlocked(progress, lvl)) {
      return { ok: false, reason: 'locked', requiredLevel: lvl.number - 1 };
    }
    progress.playMode = 'level';
    progress.selectedLevelId = lvl.id;
    activeLevel = lvl;
    saveProgress(progress);

    audio.init();
    audio.playBiomeChord();
    if (mode === 'home') {
      applyBiomeToWorld(lvl.biome, false);
    }
    chromaticPulse = 0.55;

    emitProgress();
    emitHud(true);
    return { ok: true, level: lvl };
  }

  function setPlayMode(nextMode) {
    const normalized = nextMode === 'endless' ? 'endless' : 'level';
    progress.playMode = normalized;
    saveProgress(progress);

    audio.init();
    audio.playUiPop();
    if (mode === 'home') {
      const previewBiome = normalized === 'level' ? activeLevel.biome : progress.selectedBiome;
      applyBiomeToWorld(previewBiome, false);
    }
    emitProgress();
    emitHud(true);
    return { ok: true, playMode: normalized };
  }

  function toggleUnlockAllPreview() {
    progress.unlockAllPreview = !progress.unlockAllPreview;
    if (!progress.unlockAllPreview && activeLevel.number > progress.highestUnlockedLevel) {
      activeLevel = getLevelById(LEVELS[Math.min(LEVELS.length - 1, progress.highestUnlockedLevel - 1)].id);
      progress.selectedLevelId = activeLevel.id;
    }
    saveProgress(progress);
    audio.init();
    audio.playUiPop();
    emitProgress();
    emitHud(true);
    return progress.unlockAllPreview;
  }

  function selectBiome(biomeId) {
    if (!BIOMES[biomeId]) return { ok: false, reason: 'invalid' };
    if (!isBiomeUnlocked(progress, biomeId)) {
      return { ok: false, reason: 'locked', requiredMeters: BIOMES[biomeId].unlockMeters };
    }
    progress.playMode = 'endless';
    progress.selectedBiome = biomeId;
    saveProgress(progress);

    audio.init();
    audio.playBiomeChord();
    if (mode === 'home') {
      applyBiomeToWorld(biomeId, false);
    }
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
    if (mode !== 'dead' && mode !== 'victory') return { ok: false, reason: 'invalid_mode' };
    if (adDoubled) return { ok: false, reason: 'already_claimed' };
    if (runCoins <= 0) return { ok: false, reason: 'zero_coins' };

    const bonus = runCoins;
    runCoins += bonus;
    progress.coins += bonus;
    adDoubled = true;
    saveProgress(progress);

    if (mode === 'victory' && lastVictorySummary) {
      lastVictorySummary = {
        ...lastVictorySummary,
        totalRunCoins: runCoins,
        totalCoins: progress.coins,
        adDoubled: true,
        canAffordShop: canAffordAnyShopItem(progress),
      };
    }

    audio.init();
    audio.playAdDoubleFanfare();
    chromaticPulse = 0.9;

    emitProgress();
    emitHud(true);
    return {
      ok: true,
      bonus,
      totalRunCoins: runCoins,
      summary: mode === 'victory' ? lastVictorySummary : getRunSummary(),
    };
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

  function ensureAudioStarted() {
    if (!audio.isMuted()) {
      audio.init();
    }
  }

  function setMusicVolume(v) {
    const clamped = Math.max(0, Math.min(1, Number(v) || 0));
    prefs.musicVolume = clamped;
    audio.init();
    audio.setMusicVolume(clamped);
    savePrefs(prefs);
  }

  function setAdaptiveMusic(val) {
    prefs.adaptiveMusic = Boolean(val);
    audio.init();
    audio.setAdaptiveMusic(prefs.adaptiveMusic);
    savePrefs(prefs);
  }

  function setAuditionPreset(preset) {
    audio.init();
    audio.setAuditionPreset(preset);
    if (uiCallbacks.onMusicUpdate) uiCallbacks.onMusicUpdate(audio.getMusicSnapshot());
  }

  function setAuditionOpenFilter(open) {
    audio.setAuditionOpenFilter(open);
  }

  function toggleStemMute(id) {
    audio.init();
    const res = audio.toggleStemMute(id);
    if (uiCallbacks.onMusicUpdate) uiCallbacks.onMusicUpdate(audio.getMusicSnapshot());
    return res;
  }

  function toggleStemSolo(id) {
    audio.init();
    const res = audio.toggleStemSolo(id);
    if (uiCallbacks.onMusicUpdate) uiCallbacks.onMusicUpdate(audio.getMusicSnapshot());
    return res;
  }

  function resetMixerOverrides() {
    audio.init();
    prefs.adaptiveMusic = true;
    audio.resetMixerOverrides();
    savePrefs(prefs);
    if (uiCallbacks.onMusicUpdate) uiCallbacks.onMusicUpdate(audio.getMusicSnapshot());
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
    levelVisuals.dispose();
    collectibles.dispose();
    plane.dispose();
    world.dispose();
    sky.dispose();
    postProcess.dispose();
    renderer.dispose();
  }

  return {
    startFlight,
    startLevel,
    startEndless,
    startNextLevel,
    restartRun,
    pauseGame,
    resumeGame,
    returnToHome,
    selectLevel,
    setPlayMode,
    toggleUnlockAllPreview,
    selectBiome,
    buyUpgrade,
    buyOrEquipPlane,
    claimAdDoubleCoins,
    toggleMute,
    ensureAudioStarted,
    setMusicVolume,
    setAdaptiveMusic,
    setAuditionPreset,
    setAuditionOpenFilter,
    toggleStemMute,
    toggleStemSolo,
    resetMixerOverrides,
    getMusicSnapshot: () => audio.getMusicSnapshot(),
    getStemDefs: () => STEM_DEFS,
    setInvertPitch,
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
    getVictorySummary,
    getMode: () => mode,
    wasPausedByPointerLockRecently: () => performance.now() - lastPointerLockPauseAt < 250,
    getBiome: () => BIOMES[activeBiomeId],
    getActiveLevel: () => activeLevel,
    getChapterList: () => CHAPTERS,
    getLevelList: () => LEVELS,
    getBiomeList: () => BIOME_ORDER.map((id) => BIOMES[id]),
    getUpgradeList: () => UPGRADE_ORDER.map((id) => UPGRADES[id]),
    getPlaneList: () => PLANE_ORDER.map((id) => PLANES[id]),
    isMuted: () => audio.isMuted(),
    dispose,
  };
}
