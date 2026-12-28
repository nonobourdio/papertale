/**
 * Playful comic-cozy procedural Web Audio soundscape & multi-track music system for Papertale.
 * Zero external audio files — pairs the 11-stem adaptive multi-track soundtrack (`music.js`)
 * with dynamic gliding breeze, chord-locked pentatonic ring chimes, barrel roll swooshes,
 * auto-sleeping spatialized thermal harmonics (`thermalAudio.js`), and tactile UI pops.
 *
 * Reliability & performance engineering:
 *  - `latencyHint: 'balanced'` prevents buffer underruns/crackling during WebGL rendering
 *  - Transparent master brickwall safety limiter prevents digital clipping across music + SFX
 *  - Bulletproof AudioContext lifecycle: multi-event gesture unlock (incl. iOS touchend/click +
 *    silent buffer pulse), `statechange` recovery from `suspended`/`interrupted`, smooth
 *    `visibilitychange` background tab fade-out & suspend, and zero-CPU true mute suspension
 *  - Sample-rate-invariant DC-blocked crossfaded wind noise loop (zero periodic seam clicks)
 *  - Throttled AudioParam smoothing, Nyquist-safe filter clamping, SFX voice budget & cleanup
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

const MASTER_VOLUME = 0.88;
const MAX_SFX_VOICES = 24;
const UNLOCK_EVENTS = ['pointerdown', 'touchend', 'click', 'keydown'];

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function safeFilterFreq(ctx, hz, minHz = 28) {
  const nyquistSafe = ctx ? Math.max(minHz + 40, ctx.sampleRate * 0.44) : 18000;
  return clamp(Number.isFinite(hz) ? hz : minHz, minHz, nyquistSafe);
}

function onePoleAlpha(cutoffHz, sampleRate) {
  return clamp(1 - Math.exp((-2 * Math.PI * cutoffHz) / sampleRate), 0.0005, 0.99);
}

/**
 * Generates a seamless, DC-blocked, equal-power crossfaded, sample-rate-invariant pink breeze buffer.
 * Warms up the multi-pole pink & DC filters before recording so the loop seam is 100% spectrally stationary.
 */
function createSeamlessBreezeBuffer(ctx, durationSec = 3.6) {
  const sr = ctx.sampleRate;
  const len = Math.max(512, Math.floor(sr * durationSec));
  const fadeSamples = Math.min(Math.floor(len * 0.25), Math.floor(sr * 0.16));
  const totalGen = len + fadeSamples;
  const warmupSamples = Math.floor(sr * 0.35);
  const buf = ctx.createBuffer(1, len, sr);
  const raw = new Float32Array(totalGen);

  let seed = 41957 | 0;
  const INV_I32 = 4.656612873077393e-10; // 1 / 2^31

  const a0 = onePoleAlpha(22, sr);
  const a1 = onePoleAlpha(125, sr);
  const a2 = onePoleAlpha(480, sr);
  const dcR = Math.exp((-2 * Math.PI * 24) / sr);

  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let dcIn = 0;
  let dcOut = 0;

  for (let i = 0; i < warmupSamples + totalGen; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    const white = seed * INV_I32;
    b0 += a0 * (white - b0);
    b1 += a1 * (white - b1);
    b2 += a2 * (white - b2);
    const pink = (b0 * 1.1 + b1 * 0.88 + b2 * 0.56 + white * 0.04) * 0.54;
    dcOut = dcR * (dcOut + pink - dcIn);
    dcIn = pink;
    if (i >= warmupSamples) {
      raw[i - warmupSamples] = dcOut;
    }
  }

  const out = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    if (i < fadeSamples) {
      const t = i / fadeSamples;
      out[i] = raw[i] * Math.sin(t * Math.PI * 0.5) + raw[len + i] * Math.cos(t * Math.PI * 0.5);
    } else {
      out[i] = raw[i];
    }
  }

  return buf;
}

export function createAudioEngine() {
  let ctx = null;
  let masterMix = null;
  let masterLimiter = null;
  let masterGain = null;
  let sfxGain = null;
  let windSrc = null;
  let windFilter = null;
  let windGain = null;
  let delayNode = null;
  let noiseBuffer = null;
  let silentUnlockBuf = null;

  let muted = false;
  let initialized = false;
  let disposed = false;
  let isBackgroundHidden = typeof document !== 'undefined' ? Boolean(document.hidden) : false;
  let gestureListenersArmed = false;
  let silentUnlocked = false;
  let suspendTimer = null;
  let pendingCue = null;

  // Voice capping, throttling & debounce state
  let activeSfxVoices = 0;
  let windParamAccum = 0;
  const WIND_PARAM_INTERVAL = 0.04; // ~25 Hz
  let lastWindFreq = -1;
  let lastWindGain = -1;
  let lastUiPopAt = -Infinity;
  let lastLeafRustleAt = -Infinity;
  let lastSoftGustAt = -Infinity;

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

  function clearSuspendTimer() {
    if (suspendTimer !== null) {
      clearTimeout(suspendTimer);
      suspendTimer = null;
    }
  }

  function playSilentUnlockPulse() {
    if (!ctx || silentUnlocked) return;
    try {
      if (!silentUnlockBuf) {
        silentUnlockBuf = ctx.createBuffer(1, 1, ctx.sampleRate);
      }
      const src = ctx.createBufferSource();
      src.buffer = silentUnlockBuf;
      src.connect(ctx.destination);
      src.onended = () => {
        try { src.disconnect(); } catch {}
        src.onended = null;
      };
      src.start(0);
    } catch {
      // Ignore if context cannot accept silent pulse yet
    }
  }

  function rampMasterGain(target, timeConstant) {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    const param = masterGain.gain;
    try {
      if (typeof param.cancelAndHoldAtTime === 'function') {
        param.cancelAndHoldAtTime(now);
      } else {
        const cur = param.value;
        param.cancelScheduledValues(now);
        param.setValueAtTime(cur, now);
      }
    } catch {
      // Ignore on older implementations
    }
    param.setTargetAtTime(target, now, timeConstant);
  }

  function enterSuspendedState() {
    clearSuspendTimer();
    music.setSuspended(true);
    thermalAudio.sleepNow();

    if (!ctx || !masterGain) return;

    if (ctx.state === 'running') {
      rampMasterGain(0, 0.015);
      suspendTimer = setTimeout(() => {
        suspendTimer = null;
        if ((muted || isBackgroundHidden) && ctx && ctx.state === 'running') {
          ctx.suspend().catch(() => {});
        }
      }, 65);
    } else {
      masterGain.gain.value = 0;
    }
  }

  function onContextRunning() {
    if (!ctx || disposed || ctx.state !== 'running') return;
    if (muted || isBackgroundHidden) {
      enterSuspendedState();
      return;
    }

    clearSuspendTimer();
    silentUnlocked = true;
    disarmGestureUnlock();
    music.setSuspended(false);
    music.resyncClock();

    rampMasterGain(MASTER_VOLUME, 0.03);

    if (pendingCue) {
      const cue = pendingCue;
      pendingCue = null;
      if (performance.now() - cue.at < 220) {
        try {
          cue.fn();
        } catch {
          // Ignore deferred SFX error
        }
      }
    }
  }

  function resumeContext() {
    if (!ctx || disposed || muted || isBackgroundHidden) return;
    clearSuspendTimer();
    playSilentUnlockPulse();

    if (ctx.state === 'running') {
      onContextRunning();
      return;
    }

    try {
      const p = ctx.resume();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          if (ctx && ctx.state === 'running') {
            onContextRunning();
          } else {
            armGestureUnlock();
          }
        }).catch(() => {
          armGestureUnlock();
        });
      }
    } catch {
      armGestureUnlock();
    }
  }

  function onContextStateChange() {
    if (!ctx || disposed) return;
    if (ctx.state === 'running') {
      onContextRunning();
    } else if ((ctx.state === 'suspended' || ctx.state === 'interrupted') && !muted && !isBackgroundHidden) {
      silentUnlocked = false;
      music.setSuspended(true);
      thermalAudio.sleepNow();
      armGestureUnlock();
    }
  }

  function onUserGesture(e) {
    if (disposed || muted || isBackgroundHidden) return;
    // Let the sound toggle button or M shortcut handle mute/unmute without eagerly initializing audio
    if (e && e.type === 'keydown' && e.code === 'KeyM') return;
    if (e && e.target && typeof e.target.closest === 'function' && e.target.closest('#sound-btn')) {
      return;
    }
    init();
  }

  function armGestureUnlock() {
    if (disposed || muted || gestureListenersArmed || typeof window === 'undefined') return;
    gestureListenersArmed = true;
    for (let i = 0; i < UNLOCK_EVENTS.length; i++) {
      window.addEventListener(UNLOCK_EVENTS[i], onUserGesture, { capture: true, passive: true });
    }
  }

  function disarmGestureUnlock() {
    if (!gestureListenersArmed || typeof window === 'undefined') return;
    gestureListenersArmed = false;
    for (let i = 0; i < UNLOCK_EVENTS.length; i++) {
      window.removeEventListener(UNLOCK_EVENTS[i], onUserGesture, { capture: true });
    }
  }

  function onVisibilityChange() {
    if (disposed || typeof document === 'undefined') return;
    if (document.hidden) {
      isBackgroundHidden = true;
      if (initialized) enterSuspendedState();
    } else {
      isBackgroundHidden = false;
      clearSuspendTimer();
      if (initialized && !muted) {
        resumeContext();
      } else if (!muted) {
        armGestureUnlock();
      }
    }
  }

  function onPageHide() {
    if (disposed) return;
    isBackgroundHidden = true;
    if (initialized) enterSuspendedState();
  }

  function onPageShow() {
    if (disposed) return;
    isBackgroundHidden = typeof document !== 'undefined' ? Boolean(document.hidden) : false;
    if (!isBackgroundHidden && initialized && !muted) {
      resumeContext();
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);
    armGestureUnlock();
  }

  function bindSfxDisconnect(source, ...nodes) {
    activeSfxVoices++;
    source.onended = () => {
      activeSfxVoices = Math.max(0, activeSfxVoices - 1);
      try { source.disconnect(); } catch {}
      for (let i = 0; i < nodes.length; i++) {
        if (nodes[i]) {
          try { nodes[i].disconnect(); } catch {}
        }
      }
      source.onended = null;
    };
  }

  function canPlaySfx() {
    return Boolean(
      ctx &&
        initialized &&
        !disposed &&
        !muted &&
        !isBackgroundHidden &&
        ctx.state === 'running'
    );
  }

  function runOrDeferSfx(fn) {
    if (disposed || muted || isBackgroundHidden) return;
    if (canPlaySfx()) {
      fn();
      return;
    }
    if (ctx && ctx.state !== 'running') {
      pendingCue = { fn, at: performance.now() };
      resumeContext();
    }
  }

  function init() {
    if (disposed || muted) return;
    if (initialized) {
      if (!isBackgroundHidden) {
        resumeContext();
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      // 'balanced' grants 4-6x safer audio-buffer headroom vs 'interactive' during WebGL frames
      ctx = new AudioCtx({ latencyHint: 'balanced' });
    } catch {
      try {
        ctx = new AudioCtx();
      } catch {
        return;
      }
    }

    initialized = true;
    if (typeof ctx.addEventListener === 'function') {
      ctx.addEventListener('statechange', onContextStateChange);
    }

    // Master chain: [Music + SFX] -> masterMix -> Transparent Safety Limiter -> masterGain -> Out
    masterGain = ctx.createGain();
    masterGain.gain.value = muted || isBackgroundHidden ? 0 : MASTER_VOLUME;
    masterGain.connect(ctx.destination);

    // Brickwall safety net only (high threshold + tight knee so normal flight/music NEVER pumps!)
    masterLimiter = ctx.createDynamicsCompressor();
    masterLimiter.threshold.value = -1.5;
    masterLimiter.knee.value = 3.0;
    masterLimiter.ratio.value = 16.0;
    masterLimiter.attack.value = 0.002;
    masterLimiter.release.value = 0.09;
    masterLimiter.connect(masterGain);

    masterMix = ctx.createGain();
    masterMix.gain.value = 1.0;
    masterMix.connect(masterLimiter);

    sfxGain = ctx.createGain();
    sfxGain.gain.value = 0.94;
    sfxGain.connect(masterMix);

    // Airy shimmer echo bus for chimes & UI (synced to 108 BPM eighth-note groove)
    delayNode = ctx.createDelay(1.0);
    delayNode.delayTime.value = 0.2778;
    const delayFeedback = ctx.createGain();
    delayFeedback.gain.value = 0.24;
    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = safeFilterFreq(ctx, 2400);
    const delayWet = ctx.createGain();
    delayWet.gain.value = 0.42;

    delayNode.connect(delayFilter);
    delayFilter.connect(delayFeedback);
    delayFeedback.connect(delayNode);
    delayFilter.connect(delayWet);
    delayWet.connect(sfxGain);

    // Seamless crossfaded DC-blocked pink-tinted breeze loop (3.6s warmed up -> zero periodic timbre wobble or seam pop!)
    noiseBuffer = createSeamlessBreezeBuffer(ctx, 3.6);

    windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuffer;
    windSrc.loop = true;

    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = safeFilterFreq(ctx, 340);
    windFilter.Q.value = 0.85;

    windGain = ctx.createGain();
    windGain.gain.value = 0.0;

    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(sfxGain);
    windSrc.start();

    // Initialize optimized 11-stem adaptive multi-track soundtrack
    music.init(ctx, masterMix);

    // Initialize auto-sleeping 5-layer spatialized thermal wind engine
    thermalAudio.init(ctx, sfxGain, delayNode, music.getActiveChordFrequencies, () => muted);

    if (muted || isBackgroundHidden) {
      enterSuspendedState();
    } else {
      resumeContext();
    }
  }

  function playTone(freq, amp, decay, delayOffset = 0, type = 'sine', useEcho = true) {
    if (!canPlaySfx() || activeSfxVoices >= MAX_SFX_VOICES) return;
    const safeDecay = Math.max(0.035, decay);
    const safeAmp = Math.max(0.0005, amp);
    const safeHz = clamp(Number.isFinite(freq) ? freq : 440, 40, ctx.sampleRate * 0.45);
    const atk = Math.min(0.012, safeDecay * 0.35);

    // +8ms future anchor guarantees setValueAtTime never lands in the past on the audio thread (zero onset click!)
    const now = ctx.currentTime + 0.008 + Math.max(0, delayOffset);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(safeHz, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(safeAmp, now + atk);
    gain.gain.exponentialRampToValueAtTime(0.0004, now + safeDecay);
    gain.gain.linearRampToValueAtTime(0.0, now + safeDecay + 0.018);

    osc.connect(gain);
    gain.connect(sfxGain);
    if (useEcho && delayNode) gain.connect(delayNode);
    bindSfxDisconnect(osc, gain);
    osc.start(now);
    osc.stop(now + safeDecay + 0.04);
  }

  /**
   * Chord-locked ring chime: voices directly from the active soundtrack bar's chord.
   */
  function playRingChime(streak = 1, stylish = false) {
    if (!canPlaySfx()) return;
    const activeScale = initialized ? music.getActiveChordFrequencies() : CHIME_SCALE;
    const pool = activeScale && activeScale.length > 0 ? activeScale : CHIME_SCALE;
    const idx = Math.min(pool.length - 1, Math.max(0, (streak - 1) % pool.length));
    const freq = pool[idx];
    const upperIdx = Math.min(pool.length - 1, idx + 2);
    const harmFreq = pool[upperIdx];

    playTone(freq, 0.125, 0.90, 0, 'sine', true);
    playTone(freq * 2.0, 0.048, 0.42, 0.015, 'triangle', true);
    playTone(harmFreq, 0.068, 0.58, 0.055, 'sine', true);
    if (stylish) {
      playTone(freq * 2.0, 0.078, 0.64, 0.04, 'sine', true);
      playTone(harmFreq * 1.5, 0.056, 0.54, 0.09, 'triangle', true);
      playTone(pool[pool.length - 1] * 2.0, 0.042, 0.60, 0.14, 'sine', true);
    }
  }

  function playBarrelRoll(dir = 1) {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime + 0.008;
    const dirPitch = dir < 0 ? 0.96 : 1.04;

    music.triggerBarrelRollFlourish(dir);

    if (noiseBuffer && activeSfxVoices < MAX_SFX_VOICES) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 2.0;
      filter.frequency.setValueAtTime(safeFilterFreq(ctx, 360 * dirPitch), now);
      filter.frequency.exponentialRampToValueAtTime(safeFilterFreq(ctx, 1620 * dirPitch), now + 0.18);
      filter.frequency.exponentialRampToValueAtTime(safeFilterFreq(ctx, 420 * dirPitch), now + 0.46);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.16, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0004, now + 0.48);
      gain.gain.linearRampToValueAtTime(0.0, now + 0.50);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(sfxGain);
      bindSfxDisconnect(src, filter, gain);
      src.start(now, Math.random() * Math.max(0.1, noiseBuffer.duration - 0.6), 0.52);
    }

    if (activeSfxVoices < MAX_SFX_VOICES) {
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(293.66 * dirPitch, now);
      osc.frequency.exponentialRampToValueAtTime(587.33 * dirPitch, now + 0.17);
      osc.frequency.exponentialRampToValueAtTime(369.99 * dirPitch, now + 0.42);

      oscGain.gain.setValueAtTime(0.0001, now);
      oscGain.gain.linearRampToValueAtTime(0.064, now + 0.04);
      oscGain.gain.exponentialRampToValueAtTime(0.0004, now + 0.44);
      oscGain.gain.linearRampToValueAtTime(0.0, now + 0.455);

      osc.connect(oscGain);
      oscGain.connect(sfxGain);
      if (delayNode) oscGain.connect(delayNode);
      bindSfxDisconnect(osc, oscGain);
      osc.start(now);
      osc.stop(now + 0.475);
    }

    playTone(880.0 * dirPitch, 0.038, 0.34, 0.12, 'sine', true);
  }

  function playCrash(isWater = false) {
    if (!canPlaySfx() || activeSfxVoices >= MAX_SFX_VOICES) return;
    const now = ctx.currentTime + 0.008;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isWater ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(isWater ? 260 : 165, now);
    osc.frequency.exponentialRampToValueAtTime(isWater ? 75 : 44, now + (isWater ? 0.28 : 0.22));

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0004, now + 0.32);
    gain.gain.linearRampToValueAtTime(0.0, now + 0.34);

    osc.connect(gain);
    gain.connect(sfxGain);
    bindSfxDisconnect(osc, gain);
    osc.start(now);
    osc.stop(now + 0.36);

    if (isWater) {
      playTone(480, 0.055, 0.24, 0.05, 'sine', true);
      playTone(620, 0.038, 0.20, 0.10, 'sine', true);
    } else {
      playTone(110, 0.072, 0.24, 0.02, 'sawtooth', false);
    }
  }

  function playMilestoneFanfare() {
    if (!canPlaySfx()) return;
    const notes = [440.0, 587.33, 739.99, 880.0, 1174.66];
    for (let i = 0; i < notes.length; i++) {
      playTone(notes[i], 0.095, 1.1, i * 0.07, 'triangle', true);
    }
  }

  function playShopBuy() {
    runOrDeferSfx(() => {
      playTone(587.33, 0.09, 0.44, 0, 'triangle', true);
      playTone(880.0, 0.11, 0.58, 0.065, 'sine', true);
    });
  }

  function playAdDoubleFanfare() {
    runOrDeferSfx(() => {
      const notes = [587.33, 739.99, 880.0, 1174.66];
      for (let i = 0; i < notes.length; i++) {
        playTone(notes[i], 0.105, 0.88, i * 0.055, 'sine', true);
      }
    });
  }

  function playBiomeChord() {
    runOrDeferSfx(() => {
      const notes = [329.63, 493.88, 587.33];
      for (let i = 0; i < notes.length; i++) {
        playTone(notes[i], 0.06, 1.32, i * 0.07, 'sine', true);
      }
    });
  }

  function emitUiPopNow() {
    if (!canPlaySfx() || activeSfxVoices >= MAX_SFX_VOICES) return;
    const nowMs = performance.now();
    if (nowMs - lastUiPopAt < 35) return;
    lastUiPopAt = nowMs;

    const now = ctx.currentTime + 0.008;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.045);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.052, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0004, now + 0.06);
    gain.gain.linearRampToValueAtTime(0.0, now + 0.072);

    osc.connect(gain);
    gain.connect(sfxGain);
    bindSfxDisconnect(osc, gain);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  function playUiPop() {
    runOrDeferSfx(emitUiPopNow);
  }

  function emitSoftGustNow(pitchMul = 1.0) {
    if (!canPlaySfx() || activeSfxVoices >= MAX_SFX_VOICES) return;
    const nowMs = performance.now();
    if (nowMs - lastSoftGustAt < 80) return;
    lastSoftGustAt = nowMs;

    const now = ctx.currentTime + 0.008;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220 * pitchMul, now);
    osc.frequency.exponentialRampToValueAtTime(410 * pitchMul, now + 0.22);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.048, now + 0.045);
    gain.gain.exponentialRampToValueAtTime(0.0004, now + 0.34);
    gain.gain.linearRampToValueAtTime(0.0, now + 0.358);

    osc.connect(gain);
    gain.connect(sfxGain);
    bindSfxDisconnect(osc, gain);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  function playSoftGust(pitchMul = 1.0) {
    runOrDeferSfx(() => emitSoftGustNow(pitchMul));
  }

  function playLeafRustle() {
    if (!canPlaySfx()) return;
    const nowMs = performance.now();
    if (nowMs - lastLeafRustleAt < 90) return;
    lastLeafRustleAt = nowMs;
    playTone(540 + Math.random() * 140, 0.032, 0.18, 0, 'sine', false);
  }

  function playLevelVictoryFanfare(stars = 1) {
    if (!canPlaySfx()) return;
    const notes = [440.0, 587.33, 739.99, 880.0, 1174.66];
    for (let i = 0; i < notes.length; i++) {
      playTone(notes[i], 0.105, 1.05, i * 0.068, i % 2 === 0 ? 'triangle' : 'sine', true);
    }
    if (stars >= 2) {
      playTone(1318.51, 0.075, 0.96, 0.36, 'sine', true);
    }
    if (stars >= 3) {
      playTone(1479.98, 0.082, 1.15, 0.43, 'triangle', true);
      playTone(1760.0, 0.068, 1.25, 0.50, 'sine', true);
    }
  }

  function playTutorialStepCheck() {
    if (!canPlaySfx()) return;
    playTone(587.33, 0.078, 0.34, 0.0, 'triangle', true);
    playTone(880.0, 0.088, 0.48, 0.06, 'sine', true);
  }

  function playThreadGateChime() {
    if (!canPlaySfx()) return;
    playTone(587.33, 0.072, 0.36, 0.0, 'triangle', true);
    playTone(739.99, 0.078, 0.42, 0.05, 'sine', true);
    playTone(1174.66, 0.085, 0.62, 0.11, 'sine', true);
  }

  function playBirdChirp() {
    if (!canPlaySfx()) return;
    const base = 1174.66 + (Math.random() > 0.5 ? 143.85 : 0);
    playTone(base, 0.036, 0.12, 0.0, 'sine', false);
    playTone(base * 1.25, 0.032, 0.15, 0.07, 'sine', false);
  }

  function update(dt, planeState, mode, thermalStrength, musicMeta = null) {
    // Strictly skip ALL automation updates while suspended, muted, or tab-hidden!
    if (!ctx || !initialized || disposed || muted || isBackgroundHidden || ctx.state !== 'running') {
      return;
    }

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
    _musicState.energy = 1.0;
    _musicState.isEnergyDepleted = false;
    _musicState.ringStreak = musicMeta ? musicMeta.ringStreak || 0 : 0;
    _musicState.biomeId = musicMeta ? musicMeta.biomeId || 'cobalt' : 'cobalt';
    _musicState.isLevelMode = Boolean(musicMeta && musicMeta.isLevelMode);
    _musicState.levelProgressRatio = musicMeta ? musicMeta.levelProgressRatio || 0 : 0;

    music.update(dt, _musicState);

    // 2. Update auto-sleeping 5-layer spatialized thermal wind engine
    thermalAudio.update(dt, thermalTel, planeState, mode);

    // 3. Throttled dynamic gliding wind (~25 Hz with epsilon deadband)
    windParamAccum += dt;
    if (windParamAccum < WIND_PARAM_INTERVAL) return;
    windParamAccum = 0;

    const now = ctx.currentTime;
    const speedNorm = clamp((planeState.speed - 16) / 36, 0, 1);
    const activeFactor =
      mode === 'playing' ? 1.0 : mode === 'paused' ? 0.08 : mode === 'dead' ? 0.06 : 0.14;
    const rollArc = planeState.isBarrelRolling
      ? Math.sin((planeState.barrelRollProgress || 0) * Math.PI)
      : 0;
    const cloudAirSoften = 1.0 - cloudFactor * 0.42;
    const thermalYield = 1.0 - thermalStrength * 0.44;

    const targetFreq = safeFilterFreq(
      ctx,
      Math.max(
        170,
        (260 +
          speedNorm * 580 +
          (planeState.isBoosting ? 160 : 0) +
          (planeState.isSkimming ? 120 : 0) +
          rollArc * 300) *
          (1.0 + cloudFactor * 0.20)
      )
    );
    const rawWindGain =
      (0.022 + speedNorm * 0.078 + (planeState.isSkimming ? 0.030 : 0) + rollArc * 0.042) *
      activeFactor *
      cloudAirSoften *
      thermalYield;
    const targetGain = rawWindGain < 0.0004 ? 0.0 : rawWindGain;

    if (Math.abs(targetFreq - lastWindFreq) > 4) {
      lastWindFreq = targetFreq;
      windFilter.frequency.setTargetAtTime(targetFreq, now, 0.14);
    }
    if (Math.abs(targetGain - lastWindGain) > 0.001 || (targetGain === 0 && lastWindGain !== 0)) {
      lastWindGain = targetGain;
      windGain.gain.setTargetAtTime(targetGain, now, 0.16);
    }
  }

  function setMuted(isMuted) {
    const next = Boolean(isMuted);
    if (muted === next) return;
    muted = next;

    if (muted) {
      pendingCue = null;
      disarmGestureUnlock();
      if (initialized) {
        enterSuspendedState();
      }
    } else {
      if (!initialized) {
        armGestureUnlock();
      } else if (!isBackgroundHidden) {
        resumeContext();
      }
    }
  }

  function isMuted() {
    return muted;
  }

  function dispose() {
    disposed = true;
    clearSuspendTimer();
    disarmGestureUnlock();

    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
    }

    if (windSrc) {
      try { windSrc.stop(); } catch {}
      try { windSrc.disconnect(); } catch {}
      windSrc = null;
    }

    thermalAudio.dispose();
    music.dispose();

    if (ctx) {
      if (typeof ctx.removeEventListener === 'function') {
        ctx.removeEventListener('statechange', onContextStateChange);
      }
      ctx.close().catch(() => {});
      ctx = null;
    }
    initialized = false;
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
    playLevelVictoryFanfare,
    playTutorialStepCheck,
    playThreadGateChime,
    playBirdChirp,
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
