/**
 * Playful comic-cozy procedural Web Audio soundscape & multi-track music system for Papertale.
 * Zero external audio files — pairs the 11-stem adaptive multi-track soundtrack (`music.js`)
 * with dynamic gliding breeze, chord-locked pentatonic ring chimes, barrel roll swooshes,
 * thermal harmonics, event fanfares, and tactile UI pops.
 */

import {
  BIOME_SOLOIST_LABELS,
  STEM_DEFS,
  STEM_IDS,
  createMusicEngine,
} from './music.js';
import { createThermalAudioEngine } from './thermalAudio.js';

export { BIOME_SOLOIST_LABELS, STEM_DEFS, STEM_IDS };

const CHIME_SCALE = [
  293.66, 329.63, 369.99, 440.0, 493.88,
  587.33, 659.25, 739.99, 880.0, 987.77, 1174.66,
];

export function createAudioEngine() {
  let ctx = null;
  let masterGain = null;
  let sfxGain = null;
  let windFilter = null;
  let windGain = null;
  let delayNode = null;
  let noiseBuffer = null;
  let muted = false;
  let initialized = false;

  const music = createMusicEngine();
  const thermalAudio = createThermalAudioEngine();

  // Reusable zero-allocation input state passed to music.update()
  const _musicState = {
    mode: 'home',
    speed: 26,
    cloudFactor: 0,
    inCloudBand: 0,
    altitudeAboveGround: 24,
    isBoosting: false,
    isSkimming: false,
    isOverWater: false,
    thermalStrength: 0,
    thermalHeightRatio: 0,
    energy: 1,
    isEnergyDepleted: false,
    ringStreak: 0,
    biomeId: 'cobalt',
    isLevelMode: false,
    levelProgressRatio: 0,
  };

  const _fallbackThermalTel = {
    strength: 0,
    proximity: 0,
    pan: 0,
    heightRatio: 0,
    coreRatio: 0,
  };

  function init() {
    if (initialized) {
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      ctx = new AudioCtx();
    } catch {
      return;
    }
    initialized = true;

    masterGain = ctx.createGain();
    masterGain.gain.value = muted ? 0.0001 : 0.78;
    masterGain.connect(ctx.destination);

    sfxGain = ctx.createGain();
    sfxGain.gain.value = 0.96;
    sfxGain.connect(masterGain);

    // Airy shimmer echo bus for chimes & UI
    delayNode = ctx.createDelay(1.0);
    delayNode.delayTime.value = 0.2778; // Synced to 108 BPM eighth-note groove!
    const delayFeedback = ctx.createGain();
    delayFeedback.gain.value = 0.34;
    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 2500;

    delayNode.connect(delayFilter);
    delayFilter.connect(delayFeedback);
    delayFeedback.connect(delayNode);
    delayFilter.connect(sfxGain);

    // Continuous pink-tinted breeze loop
    const bufferLen = ctx.sampleRate * 2.5;
    const noiseBuf = ctx.createBuffer(1, bufferLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufferLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.015) * 0.58;
    }
    noiseBuffer = noiseBuf;

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;

    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 0.9;

    windGain = ctx.createGain();
    windGain.gain.value = 0.001;

    noiseSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(sfxGain);
    noiseSrc.start();

    // Initialize 11-stem adaptive multi-track soundtrack
    music.init(ctx, masterGain);

    // Initialize redesigned 5-layer spatialized thermal wind engine (chord-locked to live score!)
    thermalAudio.init(ctx, sfxGain, delayNode, music.getActiveChordFrequencies);
  }

  function playTone(freq, amp, decay, delayOffset = 0, type = 'sine', useEcho = true) {
    if (!ctx || muted || ctx.state !== 'running') return;
    const now = ctx.currentTime + delayOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(amp, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + decay);

    osc.connect(gain);
    gain.connect(sfxGain);
    if (useEcho && delayNode) gain.connect(delayNode);
    osc.start(now);
    osc.stop(now + decay + 0.05);
  }

  /**
   * Chord-locked ring chime: voices directly from the active soundtrack bar's chord
   * so every golden circle feels like playing the live multi-track score!
   */
  function playRingChime(streak = 1, stylish = false) {
    const activeScale = initialized ? music.getActiveChordFrequencies() : CHIME_SCALE;
    const pool = activeScale && activeScale.length > 0 ? activeScale : CHIME_SCALE;
    const idx = Math.min(pool.length - 1, Math.max(0, (streak - 1) % pool.length));
    const freq = pool[idx];
    const upperIdx = Math.min(pool.length - 1, idx + 2);
    const harmFreq = pool[upperIdx];

    playTone(freq, 0.145, 0.95, 0, 'sine', true);
    playTone(freq * 2.0, 0.055, 0.45, 0.015, 'triangle', true);
    playTone(harmFreq, 0.075, 0.62, 0.055, 'sine', true);
    if (stylish) {
      playTone(freq * 2.0, 0.09, 0.68, 0.04, 'sine', true);
      playTone(harmFreq * 1.5, 0.065, 0.58, 0.09, 'triangle', true);
      playTone(pool[pool.length - 1] * 2.0, 0.048, 0.65, 0.14, 'sine', true);
    }
  }

  function playBarrelRoll(dir = 1) {
    if (!ctx || muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const dirPitch = dir < 0 ? 0.96 : 1.04;

    // Trigger synchronized multi-track filter whip & chord-locked harp/perc flourish!
    music.triggerBarrelRollFlourish(dir);

    // 1. Filtered pink-noise aerodynamic paper whoosh sweep
    if (noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 2.4;
      filter.frequency.setValueAtTime(360 * dirPitch, now);
      filter.frequency.exponentialRampToValueAtTime(1650 * dirPitch, now + 0.18);
      filter.frequency.exponentialRampToValueAtTime(420 * dirPitch, now + 0.46);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(sfxGain);
      src.start(now, Math.random() * 1.2, 0.5);
    }

    // 2. Crisp swirling doppler paper-whip tone
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(293.66 * dirPitch, now);
    osc.frequency.exponentialRampToValueAtTime(587.33 * dirPitch, now + 0.17);
    osc.frequency.exponentialRampToValueAtTime(369.99 * dirPitch, now + 0.42);

    oscGain.gain.setValueAtTime(0.0001, now);
    oscGain.gain.linearRampToValueAtTime(0.075, now + 0.04);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);

    osc.connect(oscGain);
    oscGain.connect(sfxGain);
    if (delayNode) oscGain.connect(delayNode);
    osc.start(now);
    osc.stop(now + 0.46);

    // 3. Light harmonizing Dmaj9 sparkle snap at roll apex
    playTone(880.0 * dirPitch, 0.042, 0.34, 0.12, 'sine', true);
  }

  function playCrash(isWater = false) {
    if (!ctx || muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isWater ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(isWater ? 260 : 165, now);
    osc.frequency.exponentialRampToValueAtTime(isWater ? 75 : 44, now + (isWater ? 0.28 : 0.22));

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);

    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.35);

    if (isWater) {
      playTone(480, 0.06, 0.24, 0.05, 'sine', true);
      playTone(620, 0.04, 0.2, 0.1, 'sine', true);
    } else {
      playTone(110, 0.08, 0.24, 0.02, 'sawtooth', false);
    }
  }

  function playMilestoneFanfare() {
    [440.0, 587.33, 739.99, 880.0, 1174.66].forEach((f, i) => {
      playTone(f, 0.11, 1.15, i * 0.07, 'triangle', true);
    });
  }

  function playShopBuy() {
    playTone(587.33, 0.1, 0.45, 0, 'triangle', true);
    playTone(880.0, 0.12, 0.6, 0.065, 'sine', true);
  }

  function playAdDoubleFanfare() {
    [587.33, 739.99, 880.0, 1174.66].forEach((f, i) => {
      playTone(f, 0.12, 0.9, i * 0.055, 'sine', true);
    });
  }

  function playBiomeChord() {
    [329.63, 493.88, 587.33].forEach((f, i) => {
      playTone(f, 0.065, 1.4, i * 0.07, 'sine', true);
    });
  }

  function playUiPop() {
    if (!ctx || muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.045);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);

    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  function playSoftGust(pitchMul = 1.0) {
    if (!ctx || muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220 * pitchMul, now);
    osc.frequency.exponentialRampToValueAtTime(410 * pitchMul, now + 0.22);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.045);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);

    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  function playLeafRustle() {
    playTone(540 + Math.random() * 140, 0.035, 0.18, 0, 'sine', false);
  }

  function playEnergyDepleted() {
    if (!ctx || muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(145, now + 0.34);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.095, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.4);

    playTone(220, 0.055, 0.28, 0.09, 'sine', false);
  }

  function playEnergyRecovered() {
    if (!ctx || muted || ctx.state !== 'running') return;
    music.triggerClutchDropIn();
    playTone(440.0, 0.09, 0.42, 0.0, 'triangle', true);
    playTone(587.33, 0.1, 0.48, 0.055, 'sine', true);
    playTone(880.0, 0.11, 0.62, 0.11, 'sine', true);
  }

  function playLevelVictoryFanfare(stars = 1) {
    if (!ctx || muted || ctx.state !== 'running') return;
    const notes = [440.0, 587.33, 739.99, 880.0, 1174.66];
    notes.forEach((f, i) => {
      playTone(f, 0.12, 1.1, i * 0.068, i % 2 === 0 ? 'triangle' : 'sine', true);
    });
    if (stars >= 2) {
      playTone(1318.51, 0.085, 1.0, 0.36, 'sine', true);
    }
    if (stars >= 3) {
      playTone(1479.98, 0.09, 1.2, 0.43, 'triangle', true);
      playTone(1760.0, 0.075, 1.3, 0.5, 'sine', true);
    }
  }

  function playTutorialStepCheck() {
    if (!ctx || muted || ctx.state !== 'running') return;
    playTone(587.33, 0.085, 0.34, 0.0, 'triangle', true);
    playTone(880.0, 0.095, 0.48, 0.06, 'sine', true);
  }

  function update(dt, planeState, mode, thermalStrength, musicMeta = null) {
    if (!ctx || !initialized) return;

    const cloudFactor = musicMeta ? musicMeta.cloudFactor || 0 : 0;
    const inCloudBand = musicMeta ? musicMeta.inCloudBand || 0 : 0;
    const thermalTel = (musicMeta && musicMeta.thermalTelemetry) || _fallbackThermalTel;
    if (!musicMeta || !musicMeta.thermalTelemetry) {
      _fallbackThermalTel.strength = thermalStrength;
      _fallbackThermalTel.proximity = thermalStrength > 0 ? 1 : 0;
      _fallbackThermalTel.pan = 0;
      _fallbackThermalTel.heightRatio = 0.5;
      _fallbackThermalTel.coreRatio = thermalStrength;
    }

    // 1. Update 11-stem adaptive multi-track soundtrack
    _musicState.mode = mode;
    _musicState.speed = planeState.speed;
    _musicState.cloudFactor = cloudFactor;
    _musicState.inCloudBand = inCloudBand;
    _musicState.altitudeAboveGround = planeState.altitudeAboveGround;
    _musicState.isBoosting = planeState.isBoosting;
    _musicState.isSkimming = planeState.isSkimming;
    _musicState.isOverWater = planeState.isOverWater;
    _musicState.thermalStrength = thermalStrength;
    _musicState.thermalHeightRatio = thermalTel.heightRatio || 0;
    _musicState.energy = planeState.energy;
    _musicState.isEnergyDepleted = planeState.isEnergyDepleted;
    _musicState.ringStreak = musicMeta ? musicMeta.ringStreak || 0 : 0;
    _musicState.biomeId = musicMeta ? musicMeta.biomeId || 'cobalt' : 'cobalt';
    _musicState.isLevelMode = Boolean(musicMeta && musicMeta.isLevelMode);
    _musicState.levelProgressRatio = musicMeta ? musicMeta.levelProgressRatio || 0 : 0;

    music.update(dt, _musicState);

    // 2. Update 5-layer spatialized thermal wind experience
    thermalAudio.update(dt, thermalTel, planeState, mode);

    // 3. Dynamic gliding wind (softens into silky air above clouds & yields cleanly to thermal vortex!)
    const now = ctx.currentTime;
    const speedNorm = Math.max(0, Math.min(1, (planeState.speed - 16) / 36));
    const activeFactor =
      mode === 'playing' ? 1.0 : mode === 'paused' ? 0.14 : mode === 'dead' ? 0.1 : 0.24;
    const rollArc = planeState.isBarrelRolling
      ? Math.sin((planeState.barrelRollProgress || 0) * Math.PI)
      : 0;
    const depletedShift = mode === 'playing' && planeState.isEnergyDepleted ? -75 : 0;
    const cloudAirSoften = 1.0 - cloudFactor * 0.42;
    const thermalYield = 1.0 - thermalStrength * 0.44;

    const targetFreq = Math.max(
      170,
      (260 +
        speedNorm * 640 +
        (planeState.isBoosting ? 185 : 0) +
        (planeState.isSkimming ? 140 : 0) +
        rollArc * 360 +
        depletedShift) *
        (1.0 + cloudFactor * 0.22)
    );
    const targetGain =
      (0.032 + speedNorm * 0.105 + (planeState.isSkimming ? 0.04 : 0) + rollArc * 0.055) *
      activeFactor *
      cloudAirSoften *
      thermalYield;

    windFilter.frequency.setTargetAtTime(targetFreq, now, 0.12);
    windGain.gain.setTargetAtTime(targetGain, now, 0.15);
  }

  function setMuted(isMuted) {
    muted = Boolean(isMuted);
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0.0001 : 0.78, ctx.currentTime, 0.08);
    }
  }

  function isMuted() {
    return muted;
  }

  function dispose() {
    music.dispose();
    if (ctx) {
      ctx.close().catch(() => {});
      ctx = null;
    }
  }

  return {
    init,
    update,
    playRingChime,
    playBarrelRoll,
    playCrash,
    playMilestoneFanfare,
    playShopBuy,
    playAdDoubleFanfare,
    playBiomeChord,
    playUiPop,
    playSoftGust,
    playLeafRustle,
    playEnergyDepleted,
    playEnergyRecovered,
    playLevelVictoryFanfare,
    playTutorialStepCheck,
    setMuted,
    isMuted,
    // Multi-track adaptive music API
    getMusicSnapshot: music.getSnapshot,
    setMusicVolume: music.setMusicVolume,
    getMusicVolume: music.getMusicVolume,
    setAdaptiveMusic: music.setAdaptiveEnabled,
    isAdaptiveMusic: music.isAdaptiveEnabled,
    setAuditionPreset: music.setAuditionPreset,
    getAuditionPreset: music.getAuditionPreset,
    setAuditionOpenFilter: music.setAuditionOpenFilter,
    toggleStemMute: music.toggleStemMute,
    toggleStemSolo: music.toggleStemSolo,
    resetMixerOverrides: music.resetMixerOverrides,
    dispose,
  };
}
