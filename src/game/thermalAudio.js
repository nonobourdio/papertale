/**
 * Papertale Optimized Thermal Wind Sound Engine (100% Procedural Web Audio — Zero External Assets)
 * -------------------------------------------------------------------------------------------------
 * Tactile, spatialized 5-layer aerodynamic + musical updraft experience:
 *  1. Spatialized Proximity Whisper — Hear nearby thermal columns in stereo before entering.
 *  2. Warm Rising Updraft Column    — Deep silky upward air cushion supporting the wings.
 *  3. 360° Swirling Vortex Ribbons  — Dual quadrature-panned resonant wind bands orbiting in stereo.
 *  4. Origami Paper-Wing Flutter    — Delicate high-mid cotton-paper flutter modulated by climb lift.
 *  5. Chord-Locked Aeolian Wind Harp + Entry Catch & Apex Launch Bursts.
 *
 * Optimizations:
 *  - Auto-sleep / auto-wake continuous DSP rig: 0% audio-thread CPU when outside thermal range,
 *    on Home screen, paused, dead, or muted; spins up seamlessly on proximity entry!
 *  - Sample-rate-invariant equal-power crossfaded noise buffers + Nyquist-safe filter clamping
 *  - Throttled AudioParam updates (~25 Hz) with deadband skips and zero per-frame allocations
 *  - Explicit onended disconnection + chime polyphony budget + clean dispose()
 */

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function safeFilterFreq(ctx, hz, minHz = 28) {
  const nyquistSafe = ctx ? Math.max(minHz + 40, ctx.sampleRate * 0.44) : 18000;
  return clamp(Number.isFinite(hz) ? hz : minHz, minHz, nyquistSafe);
}

function onePoleAlpha(cutoffHz, sampleRate) {
  return clamp(1 - Math.exp((-2 * Math.PI * cutoffHz) / sampleRate), 0.0005, 0.99);
}

/**
 * Generates a seamless, click-free, sample-rate-invariant stereo warm pink-tinted noise buffer.
 * Warms up filter poles before recording so the loop seam is 100% spectrally uniform.
 */
function createSeamlessWindNoise(ctx, durationSec = 3.2) {
  const sr = ctx.sampleRate;
  const len = Math.max(512, Math.floor(sr * durationSec));
  const fadeSamples = Math.min(Math.floor(len * 0.25), Math.floor(sr * 0.16));
  const totalGen = len + fadeSamples;
  const warmupSamples = Math.floor(sr * 0.35);
  const buf = ctx.createBuffer(2, len, sr);

  let seed = 88421 | 0;
  const INV_I32 = 4.656612873077393e-10;

  // Sample-rate-invariant multi-band pink filter poles + 22 Hz DC blocker
  const a0 = onePoleAlpha(20, sr);
  const a1 = onePoleAlpha(115, sr);
  const a2 = onePoleAlpha(410, sr);
  const a3 = onePoleAlpha(1450, sr);
  const dcR = Math.exp((-2 * Math.PI * 22) / sr);

  for (let ch = 0; ch < 2; ch++) {
    const raw = new Float32Array(totalGen);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let dcIn = 0;
    let dcOut = 0;

    for (let i = 0; i < warmupSamples + totalGen; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
      const white = seed * INV_I32;
      b0 += a0 * (white - b0);
      b1 += a1 * (white - b1);
      b2 += a2 * (white - b2);
      b3 += a3 * (white - b3);
      const pink = (b0 * 1.15 + b1 * 0.95 + b2 * 0.62 + b3 * 0.34 + white * 0.04) * 0.52;
      dcOut = dcR * (dcOut + pink - dcIn);
      dcIn = pink;
      if (i >= warmupSamples) {
        raw[i - warmupSamples] = dcOut;
      }
    }

    const out = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      if (i < fadeSamples) {
        const t = i / fadeSamples;
        const fadeIn = Math.sin(t * Math.PI * 0.5);
        const fadeOut = Math.cos(t * Math.PI * 0.5);
        out[i] = raw[i] * fadeIn + raw[len + i] * fadeOut;
      } else {
        out[i] = raw[i];
      }
    }
  }
  return buf;
}

/**
 * Generates a crisp, sample-rate-invariant cotton-paper rustle noise buffer for wing-lift flutter.
 */
function createPaperRustleNoise(ctx, durationSec = 2.6) {
  const sr = ctx.sampleRate;
  const len = Math.max(512, Math.floor(sr * durationSec));
  const fadeSamples = Math.min(Math.floor(len * 0.25), Math.floor(sr * 0.12));
  const totalGen = len + fadeSamples;
  const warmupSamples = Math.floor(sr * 0.25);
  const buf = ctx.createBuffer(1, len, sr);
  const raw = new Float32Array(totalGen);

  let seed = 31991 | 0;
  const INV_I32 = 4.656612873077393e-10;

  const hpR = Math.exp((-2 * Math.PI * 1200) / sr);
  const lpA = onePoleAlpha(5600, sr);
  let hpIn = 0;
  let hpOut = 0;
  let lpOut = 0;

  for (let i = 0; i < warmupSamples + totalGen; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    const w = seed * INV_I32;
    hpOut = hpR * (hpOut + w - hpIn);
    hpIn = w;
    lpOut += lpA * (hpOut - lpOut);
    if (i >= warmupSamples) {
      raw[i - warmupSamples] = lpOut * 0.65;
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

const FALLBACK_CHORD_FREQS = [293.66, 369.99, 440.0, 554.37, 659.25, 739.99, 880.0];

export function createThermalAudioEngine() {
  let ctx = null;
  let destOut = null;
  let echoBus = null;
  let getChordFreqs = null;
  let isMutedFn = null;
  let initialized = false;
  let disposed = false;

  // Pre-rendered buffers & periodic wave (built lazily / asynchronously so startup click never stutters)
  let windNoiseBuf = null;
  let paperNoiseBuf = null;
  let airyWave = null;
  let masterBus = null;
  let rigGate = null;
  let sleepFadeTimer = null;
  let bufferWarmTimer = null;

  function ensureBuffers() {
    if (!ctx || disposed) return false;
    if (!windNoiseBuf) windNoiseBuf = createSeamlessWindNoise(ctx, 3.2);
    if (!paperNoiseBuf) paperNoiseBuf = createPaperRustleNoise(ctx, 2.6);
    return true;
  }

  // Dynamic continuous DSP rig (only active when near/inside a thermal -> 0% idle CPU!)
  let rigActive = false;
  let idleTimer = 0;
  let bedSrc = null;
  let bedFilter = null;
  let bedGain = null;
  let bedPan = null;

  let vSrcA = null;
  let vortexAFilter = null;
  let vortexAGain = null;
  let vortexAPan = null;

  let vSrcB = null;
  let vortexBFilter = null;
  let vortexBGain = null;
  let vortexBPan = null;

  let fSrc = null;
  let flutterFilter = null;
  let flutterGain = null;
  let flutterModGain = null;
  let flutterLfo = null;
  let flutterLfoDepth = null;

  let aeolianOsc1 = null;
  let aeolianOsc2 = null;
  let osc2SubGain = null;
  let aeolianFilter = null;
  let aeolianGain = null;
  let aeolianPan = null;

  // Runtime smoothing, throttling & transition detectors
  let paramAccum = 0;
  const PARAM_UPDATE_INTERVAL = 0.04; // ~25 Hz
  let activeOneShots = 0;
  const MAX_ONE_SHOTS = 10;

  let swirlPhase = 0;
  let smoothStrength = 0;
  let smoothProximity = 0;
  let smoothHeight = 0;
  let smoothCore = 0;
  let smoothPan = 0;
  let wasInside = false;
  let peakStrengthInRide = 0;
  let rideDuration = 0;
  let rideStartY = 0;
  let chimeCooldown = 0;
  let proxWhisperCooldown = 0;
  let enterCooldown = 0;
  let exitCooldown = 0;

  function createSafePan(initialPan = 0) {
    if (typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = initialPan;
      return p;
    }
    return ctx.createGain();
  }

  function setPanTarget(panNode, val, now, tc) {
    if (panNode && panNode.pan) {
      panNode.pan.setTargetAtTime(val, now, tc);
    }
  }

  function bindAutoDisconnect(source, ...nodes) {
    activeOneShots++;
    source.onended = () => {
      activeOneShots = Math.max(0, activeOneShots - 1);
      try { source.disconnect(); } catch {}
      for (let i = 0; i < nodes.length; i++) {
        if (nodes[i]) {
          try { nodes[i].disconnect(); } catch {}
        }
      }
      source.onended = null;
    };
  }

  function clearSleepTimer() {
    if (sleepFadeTimer !== null) {
      clearTimeout(sleepFadeTimer);
      sleepFadeTimer = null;
    }
  }

  function wakeContinuousLayers(now) {
    if (!ctx || !initialized || disposed) return;
    clearSleepTimer();
    if (rigActive) {
      if (rigGate) {
        rigGate.gain.setTargetAtTime(1.0, now, 0.025);
      }
      return;
    }
    if (!ensureBuffers()) return;
    rigActive = true;
    idleTimer = 0;

    rigGate = ctx.createGain();
    rigGate.gain.setValueAtTime(0.0, now);
    rigGate.gain.linearRampToValueAtTime(1.0, now + 0.04);
    rigGate.connect(masterBus);

    // Layer 1: Deep Warm Updraft Column Cushion
    bedSrc = ctx.createBufferSource();
    bedSrc.buffer = windNoiseBuf;
    bedSrc.loop = true;

    bedFilter = ctx.createBiquadFilter();
    bedFilter.type = 'lowpass';
    bedFilter.frequency.value = safeFilterFreq(ctx, 240);
    bedFilter.Q.value = 0.65;

    bedGain = ctx.createGain();
    bedGain.gain.setValueAtTime(0.0001, now);

    bedPan = createSafePan(0);
    bedSrc.connect(bedFilter);
    bedFilter.connect(bedGain);
    bedGain.connect(bedPan);
    bedPan.connect(rigGate);
    bedSrc.start(now);

    // Layer 2: Dual 360° Swirling Vortex Wind Ribbons (dry stereo — NEVER routed to echoBus so zero metallic comb flanging!)
    vSrcA = ctx.createBufferSource();
    vSrcA.buffer = windNoiseBuf;
    vSrcA.loop = true;

    vortexAFilter = ctx.createBiquadFilter();
    vortexAFilter.type = 'bandpass';
    vortexAFilter.frequency.value = safeFilterFreq(ctx, 360);
    vortexAFilter.Q.value = 1.65;

    vortexAGain = ctx.createGain();
    vortexAGain.gain.setValueAtTime(0.0001, now);

    vortexAPan = createSafePan(-0.45);
    vSrcA.connect(vortexAFilter);
    vortexAFilter.connect(vortexAGain);
    vortexAGain.connect(vortexAPan);
    vortexAPan.connect(rigGate);
    vSrcA.start(now, 0.35);

    vSrcB = ctx.createBufferSource();
    vSrcB.buffer = windNoiseBuf;
    vSrcB.loop = true;

    vortexBFilter = ctx.createBiquadFilter();
    vortexBFilter.type = 'bandpass';
    vortexBFilter.frequency.value = safeFilterFreq(ctx, 580);
    vortexBFilter.Q.value = 1.85;

    vortexBGain = ctx.createGain();
    vortexBGain.gain.setValueAtTime(0.0001, now);

    vortexBPan = createSafePan(0.45);
    vSrcB.connect(vortexBFilter);
    vortexBFilter.connect(vortexBGain);
    vortexBGain.connect(vortexBPan);
    vortexBPan.connect(rigGate);
    vSrcB.start(now, 1.45);

    // Layer 3: Origami Paper-Wing Lift Flutter
    fSrc = ctx.createBufferSource();
    fSrc.buffer = paperNoiseBuf;
    fSrc.loop = true;

    flutterFilter = ctx.createBiquadFilter();
    flutterFilter.type = 'bandpass';
    flutterFilter.frequency.value = safeFilterFreq(ctx, 1750);
    flutterFilter.Q.value = 1.35;

    flutterModGain = ctx.createGain();
    flutterModGain.gain.value = 0.72;

    flutterLfo = ctx.createOscillator();
    flutterLfo.type = 'sine';
    flutterLfo.frequency.value = 8.4;
    flutterLfoDepth = ctx.createGain();
    flutterLfoDepth.gain.value = 0.22;
    flutterLfo.connect(flutterLfoDepth);
    flutterLfoDepth.connect(flutterModGain.gain);
    flutterLfo.start(now);

    flutterGain = ctx.createGain();
    flutterGain.gain.setValueAtTime(0.0001, now);

    fSrc.connect(flutterFilter);
    flutterFilter.connect(flutterModGain);
    flutterModGain.connect(flutterGain);
    flutterGain.connect(rigGate);
    fSrc.start(now);

    // Layer 4: Soft Warm Harmonic Halo (musical harmonic layer routed through rigGate + optional shimmer echo)
    aeolianOsc1 = ctx.createOscillator();
    aeolianOsc1.setPeriodicWave(airyWave);
    aeolianOsc1.frequency.value = 293.66;

    aeolianOsc2 = ctx.createOscillator();
    aeolianOsc2.setPeriodicWave(airyWave);
    aeolianOsc2.frequency.value = 440.0;

    osc2SubGain = ctx.createGain();
    osc2SubGain.gain.value = 0.55;

    aeolianFilter = ctx.createBiquadFilter();
    aeolianFilter.type = 'lowpass';
    aeolianFilter.frequency.value = safeFilterFreq(ctx, 740);
    aeolianFilter.Q.value = 0.7;

    aeolianGain = ctx.createGain();
    aeolianGain.gain.setValueAtTime(0.0001, now);

    aeolianPan = createSafePan(0);
    aeolianOsc1.connect(aeolianFilter);
    aeolianOsc2.connect(osc2SubGain);
    osc2SubGain.connect(aeolianFilter);
    aeolianFilter.connect(aeolianGain);
    aeolianGain.connect(aeolianPan);
    aeolianPan.connect(rigGate);
    if (echoBus) aeolianPan.connect(echoBus);

    aeolianOsc1.start(now);
    aeolianOsc2.start(now);
  }

  function teardownContinuousLayers() {
    clearSleepTimer();
    if (!rigActive) return;
    rigActive = false;

    const sources = [bedSrc, vSrcA, vSrcB, fSrc, flutterLfo, aeolianOsc1, aeolianOsc2];
    for (let i = 0; i < sources.length; i++) {
      const s = sources[i];
      if (s) {
        try { s.stop(); } catch {}
        try { s.disconnect(); } catch {}
      }
    }

    const nodes = [
      rigGate,
      bedFilter, bedGain, bedPan,
      vortexAFilter, vortexAGain, vortexAPan,
      vortexBFilter, vortexBGain, vortexBPan,
      flutterFilter, flutterModGain, flutterLfoDepth, flutterGain,
      osc2SubGain, aeolianFilter, aeolianGain, aeolianPan,
    ];
    for (let i = 0; i < nodes.length; i++) {
      if (nodes[i]) {
        try { nodes[i].disconnect(); } catch {}
      }
    }

    rigGate = null;
    bedSrc = bedFilter = bedGain = bedPan = null;
    vSrcA = vortexAFilter = vortexAGain = vortexAPan = null;
    vSrcB = vortexBFilter = vortexBGain = vortexBPan = null;
    fSrc = flutterFilter = flutterGain = flutterModGain = flutterLfo = flutterLfoDepth = null;
    aeolianOsc1 = aeolianOsc2 = osc2SubGain = aeolianFilter = aeolianGain = aeolianPan = null;
  }

  function sleepContinuousLayers(immediate = false) {
    if (!rigActive) return;
    clearSleepTimer();
    if (immediate || !ctx || ctx.state !== 'running' || !rigGate) {
      teardownContinuousLayers();
      return;
    }
    // Smooth 30ms gate fade before stopping continuous sources (zero mute/pause pop!)
    const now = ctx.currentTime;
    try {
      if (typeof rigGate.gain.cancelAndHoldAtTime === 'function') {
        rigGate.gain.cancelAndHoldAtTime(now);
      } else {
        const cur = rigGate.gain.value;
        rigGate.gain.cancelScheduledValues(now);
        rigGate.gain.setValueAtTime(cur, now);
      }
      rigGate.gain.linearRampToValueAtTime(0.0, now + 0.03);
    } catch {
      teardownContinuousLayers();
      return;
    }
    sleepFadeTimer = setTimeout(() => {
      sleepFadeTimer = null;
      teardownContinuousLayers();
    }, 45);
  }

  function init(
    audioCtx,
    sfxDestination,
    delaySend = null,
    chordFreqProvider = null,
    mutedProvider = null
  ) {
    if (initialized || disposed || !audioCtx || !sfxDestination) return;
    ctx = audioCtx;
    destOut = sfxDestination;
    echoBus = delaySend;
    getChordFreqs = typeof chordFreqProvider === 'function' ? chordFreqProvider : null;
    isMutedFn = typeof mutedProvider === 'function' ? mutedProvider : null;
    initialized = true;

    const aeolianReal = new Float32Array(5);
    const aeolianImag = new Float32Array([0, 1.0, 0.14, 0.03, 0.008]);
    airyWave = ctx.createPeriodicWave(aeolianReal, aeolianImag, { disableNormalization: false });

    // Calibrated headroom so thermal layers sit warmly inside the mix without hitting masterLimiter
    masterBus = ctx.createGain();
    masterBus.gain.value = 0.92;
    masterBus.connect(destOut);

    // Pre-build thermal noise buffers off the click frame so first-tap launch stays 60 FPS smooth
    bufferWarmTimer = setTimeout(() => {
      bufferWarmTimer = null;
      if (ctx && !disposed && !windNoiseBuf) {
        windNoiseBuf = createSeamlessWindNoise(ctx, 3.2);
        bufferWarmTimer = setTimeout(() => {
          bufferWarmTimer = null;
          if (ctx && !disposed && !paperNoiseBuf) {
            paperNoiseBuf = createPaperRustleNoise(ctx, 2.6);
          }
        }, 60);
      }
    }, 140);
  }

  function canEmitAudio(timeOverride) {
    if (!ctx || !initialized || disposed) return false;
    if (timeOverride !== null) return true;
    if (ctx.state !== 'running') return false;
    if (isMutedFn && isMutedFn()) return false;
    return true;
  }

  function fetchChordPool() {
    if (getChordFreqs) {
      const pool = getChordFreqs();
      if (pool && pool.length >= 4) return pool;
    }
    return FALLBACK_CHORD_FREQS;
  }

  /**
   * Plays a delicate, breathy Aeolian wind-chime / harmonic air bell note.
   */
  function triggerAirChime(freq, amp, decay, delayOffset = 0, panPos = 0, timeOverride = null) {
    if (!canEmitAudio(timeOverride) || activeOneShots >= MAX_ONE_SHOTS) return;
    const baseNow = timeOverride !== null ? timeOverride : ctx.currentTime + 0.008;
    const now = baseNow + delayOffset;
    const safeDecay = Math.max(0.12, decay);
    const safeAmp = Math.max(0.0005, amp);

    const pan = createSafePan(clamp(panPos, -0.75, 0.75));
    pan.connect(masterBus);
    if (echoBus) pan.connect(echoBus);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(safeAmp, now + 0.028);
    env.gain.exponentialRampToValueAtTime(0.0004, now + safeDecay);
    env.gain.linearRampToValueAtTime(0.0, now + safeDecay + 0.018);
    env.connect(pan);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 0.996, now);
    osc.frequency.exponentialRampToValueAtTime(freq, now + 0.055);
    osc.connect(env);
    bindAutoDisconnect(osc, env, pan);
    osc.start(now);
    osc.stop(now + safeDecay + 0.04);

    if (activeOneShots < MAX_ONE_SHOTS - 2) {
      const over = ctx.createOscillator();
      const oGain = ctx.createGain();
      over.type = 'sine';
      over.frequency.setValueAtTime(freq * 2.0, now);
      oGain.gain.setValueAtTime(0.0001, now);
      oGain.gain.linearRampToValueAtTime(safeAmp * 0.24, now + 0.014);
      oGain.gain.exponentialRampToValueAtTime(0.0004, now + safeDecay * 0.42);
      oGain.gain.linearRampToValueAtTime(0.0, now + safeDecay * 0.42 + 0.015);
      over.connect(oGain);
      oGain.connect(pan);
      bindAutoDisconnect(over, oGain);
      over.start(now);
      over.stop(now + safeDecay * 0.46 + 0.04);
    }
  }

  /**
   * Expressive Entry Catch: warm billowing pillow-whoosh + ascending 3-note chord-locked lift!
   */
  function triggerEntryCatch(heightRatio, panPos, timeOverride = null) {
    if (!canEmitAudio(timeOverride)) return;
    ensureBuffers();
    const now = timeOverride !== null ? timeOverride : ctx.currentTime + 0.008;

    if (windNoiseBuf && activeOneShots < MAX_ONE_SHOTS) {
      const src = ctx.createBufferSource();
      src.buffer = windNoiseBuf;
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.Q.value = 1.25;
      filt.frequency.setValueAtTime(safeFilterFreq(ctx, 190), now);
      filt.frequency.exponentialRampToValueAtTime(safeFilterFreq(ctx, 740 + heightRatio * 260), now + 0.34);
      filt.frequency.exponentialRampToValueAtTime(safeFilterFreq(ctx, 410), now + 0.70);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.22, now + 0.10);
      env.gain.exponentialRampToValueAtTime(0.0004, now + 0.74);
      env.gain.linearRampToValueAtTime(0.0, now + 0.76);

      const pan = createSafePan(clamp(panPos * 0.5, -0.5, 0.5));
      src.connect(filt);
      filt.connect(env);
      env.connect(pan);
      pan.connect(masterBus);
      bindAutoDisconnect(src, filt, env, pan);
      src.start(now, Math.random() * Math.max(0.1, windNoiseBuf.duration - 0.85), 0.78);
    }

    if (paperNoiseBuf && activeOneShots < MAX_ONE_SHOTS) {
      const pSrc = ctx.createBufferSource();
      pSrc.buffer = paperNoiseBuf;
      const pFilt = ctx.createBiquadFilter();
      pFilt.type = 'bandpass';
      pFilt.frequency.setValueAtTime(safeFilterFreq(ctx, 1380), now);
      pFilt.frequency.exponentialRampToValueAtTime(safeFilterFreq(ctx, 2750), now + 0.18);
      pFilt.Q.value = 1.75;

      const pEnv = ctx.createGain();
      pEnv.gain.setValueAtTime(0.0001, now);
      pEnv.gain.linearRampToValueAtTime(0.058, now + 0.04);
      pEnv.gain.exponentialRampToValueAtTime(0.0004, now + 0.24);
      pEnv.gain.linearRampToValueAtTime(0.0, now + 0.26);

      pSrc.connect(pFilt);
      pFilt.connect(pEnv);
      pEnv.connect(masterBus);
      bindAutoDisconnect(pSrc, pFilt, pEnv);
      pSrc.start(now, Math.random() * Math.max(0.1, paperNoiseBuf.duration - 0.35), 0.28);
    }

    const pool = fetchChordPool();
    const baseIdx = Math.min(pool.length - 3, Math.floor(heightRatio * 2));
    triggerAirChime(pool[baseIdx], 0.068, 0.84, 0.0, -0.32, now);
    triggerAirChime(pool[baseIdx + 1], 0.064, 0.92, 0.072, 0.0, now);
    triggerAirChime(pool[baseIdx + 2], 0.072, 1.12, 0.145, 0.32, now);
  }

  /**
   * Exhilarating Apex Launch Burst when bursting cleanly out of a thermal after climbing!
   */
  function triggerApexLaunch(climbedHigh, timeOverride = null) {
    if (!canEmitAudio(timeOverride)) return;
    ensureBuffers();
    const now = timeOverride !== null ? timeOverride : ctx.currentTime + 0.008;

    if (windNoiseBuf && activeOneShots < MAX_ONE_SHOTS) {
      const src = ctx.createBufferSource();
      src.buffer = windNoiseBuf;
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.Q.value = 0.85;
      filt.frequency.setValueAtTime(safeFilterFreq(ctx, 500), now);
      filt.frequency.exponentialRampToValueAtTime(safeFilterFreq(ctx, 1780), now + 0.36);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(climbedHigh ? 0.17 : 0.08, now + 0.045);
      env.gain.exponentialRampToValueAtTime(0.0004, now + 0.46);
      env.gain.linearRampToValueAtTime(0.0, now + 0.48);

      src.connect(filt);
      filt.connect(env);
      env.connect(masterBus);
      bindAutoDisconnect(src, filt, env);
      src.start(now, Math.random() * Math.max(0.1, windNoiseBuf.duration - 0.6), 0.50);
    }

    if (climbedHigh) {
      const pool = fetchChordPool();
      const topA = pool[Math.max(0, pool.length - 3)];
      const topB = pool[Math.max(0, pool.length - 2)];
      const topC = pool[pool.length - 1];
      triggerAirChime(topA, 0.068, 1.18, 0.0, -0.38, now);
      triggerAirChime(topB, 0.072, 1.32, 0.06, 0.38, now);
      triggerAirChime(topC * 2.0, 0.048, 1.45, 0.125, 0.0, now);
    }
  }

  function sleepNow(immediate = false) {
    smoothStrength = 0;
    smoothProximity = 0;
    wasInside = false;
    rideDuration = 0;
    peakStrengthInRide = 0;
    sleepContinuousLayers(immediate);
  }

  /**
   * Updates all 5 real-time thermal wind layers cleanly with auto-sleep & throttled AudioParams.
   */
  function update(dt, telemetry, planeState, mode, overrideNow = null) {
    if (!canEmitAudio(overrideNow)) return;

    const now = overrideNow !== null ? overrideNow : ctx.currentTime;
    const isPlaying = mode === 'playing';
    const rawStrength = isPlaying && telemetry ? clamp(telemetry.strength || 0, 0, 1) : 0;
    const rawProximity = isPlaying && telemetry ? clamp(telemetry.proximity || 0, 0, 1) : 0;
    const rawHeight = isPlaying && telemetry ? clamp(telemetry.heightRatio || 0, 0, 1) : 0;
    const rawCore = isPlaying && telemetry ? clamp(telemetry.coreRatio || 0, 0, 1) : 0;
    const rawPan = isPlaying && telemetry ? clamp(telemetry.pan || 0, -1, 1) : 0;

    // Fast idle exit when completely outside any thermal's hearing range
    const hasActivity = rawStrength > 0.004 || rawProximity > 0.004;
    if (!hasActivity && !rigActive && !wasInside) {
      smoothStrength = 0;
      smoothProximity = 0;
      return;
    }

    if (hasActivity && (!rigActive || sleepFadeTimer !== null)) {
      wakeContinuousLayers(now);
    }

    const strRate = rawStrength > smoothStrength ? 7.5 : 3.2;
    smoothStrength += (rawStrength - smoothStrength) * (1 - Math.exp(-strRate * dt));
    smoothProximity += (rawProximity - smoothProximity) * (1 - Math.exp(-3.6 * dt));
    smoothHeight += (rawHeight - smoothHeight) * (1 - Math.exp(-3.0 * dt));
    smoothCore += (rawCore - smoothCore) * (1 - Math.exp(-4.0 * dt));
    smoothPan += (rawPan - smoothPan) * (1 - Math.exp(-6.0 * dt));

    chimeCooldown = Math.max(0, chimeCooldown - dt);
    proxWhisperCooldown = Math.max(0, proxWhisperCooldown - dt);
    enterCooldown = Math.max(0, enterCooldown - dt);
    exitCooldown = Math.max(0, exitCooldown - dt);

    const isInsideNow = rawStrength > 0.08;
    const playerY = planeState && planeState.position ? planeState.position.y : 25;
    const climbSpeed = planeState && planeState.velocity ? Math.max(0, planeState.velocity.y) : 0;

    if (isInsideNow && !wasInside) {
      rideDuration = 0;
      peakStrengthInRide = rawStrength;
      rideStartY = playerY;
      if (enterCooldown <= 0) {
        enterCooldown = 0.65;
        triggerEntryCatch(rawHeight, rawPan, overrideNow !== null ? now : null);
      }
    } else if (isInsideNow) {
      rideDuration += dt;
      if (rawStrength > peakStrengthInRide) peakStrengthInRide = rawStrength;
    } else if (!isInsideNow && wasInside) {
      const climbedMeters = playerY - rideStartY;
      if (isPlaying && peakStrengthInRide > 0.35 && rideDuration > 0.28 && exitCooldown <= 0) {
        exitCooldown = 0.7;
        const bigClimb = smoothHeight > 0.58 || climbedMeters > 9.0;
        triggerApexLaunch(bigClimb, overrideNow !== null ? now : null);
      }
      rideDuration = 0;
      peakStrengthInRide = 0;
    }
    wasInside = isInsideNow;

    // Auto-sleep continuous DSP nodes cleanly once faded out
    if (!hasActivity && smoothStrength < 0.002 && smoothProximity < 0.002) {
      idleTimer += dt;
      if (idleTimer >= 0.85) {
        sleepContinuousLayers(false);
        return;
      }
    } else {
      idleTimer = 0;
    }

    const swirlSpeed = 0.75 + smoothStrength * 0.80 + smoothCore * 0.45 + smoothHeight * 0.30;
    swirlPhase = (swirlPhase + dt * swirlSpeed * Math.PI * 2) % (Math.PI * 2);
    const orbitA = Math.sin(swirlPhase);
    const orbitB = Math.cos(swirlPhase);

    const insideBlend = smoothstep(0.04, 0.35, smoothStrength);
    const proxOnly = smoothProximity * (1.0 - insideBlend);

    // Throttle continuous AudioParam updates to ~25 Hz (prevents automation queue flood)
    paramAccum += dt;
    if (rigActive && (overrideNow !== null || paramAccum >= PARAM_UPDATE_INTERVAL)) {
      paramAccum = 0;
      const playMul = isPlaying ? 1.0 : 0.0;
      const climbFactor = clamp(climbSpeed / 16, 0, 1);

      // Layer 1: Updraft Column Cushion
      const bedTargetFreq = safeFilterFreq(
        ctx,
        195 + smoothHeight * 195 + smoothCore * 75 + climbFactor * 70
      );
      const bedTargetGain = (smoothStrength * 0.26 + proxOnly * 0.05) * playMul;
      bedFilter.frequency.setTargetAtTime(bedTargetFreq, now, 0.09);
      bedGain.gain.setTargetAtTime(bedTargetGain < 0.0004 ? 0.0 : bedTargetGain, now, 0.08);
      setPanTarget(bedPan, smoothPan * (1.0 - insideBlend * 0.75) * 0.65, now, 0.08);

      // Layer 2: Swirling Vortex Ribbons
      const vFreqA = safeFilterFreq(
        ctx,
        clamp(310 + smoothHeight * 390 + climbFactor * 110 + orbitA * (45 + smoothStrength * 80), 220, 1150)
      );
      const vFreqB = safeFilterFreq(
        ctx,
        clamp(510 + smoothHeight * 560 + climbFactor * 140 + orbitB * (65 + smoothStrength * 105), 340, 1550)
      );
      const vGainA = (smoothStrength * (0.16 + smoothCore * 0.055) + proxOnly * 0.055) * playMul;
      const vGainB = (smoothStrength * (0.115 + smoothHeight * 0.050) + proxOnly * 0.038) * playMul;
      const panA = clamp(smoothPan * 0.8 * (1.0 - insideBlend) + orbitA * 0.74 * insideBlend, -0.85, 0.85);
      const panB = clamp(smoothPan * 0.62 * (1.0 - insideBlend) - orbitB * 0.74 * insideBlend, -0.85, 0.85);

      vortexAFilter.frequency.setTargetAtTime(vFreqA, now, 0.07);
      vortexAFilter.Q.setTargetAtTime(1.5 + smoothCore * 0.6, now, 0.12);
      vortexAGain.gain.setTargetAtTime(vGainA < 0.0004 ? 0.0 : vGainA, now, 0.07);
      setPanTarget(vortexAPan, panA, now, 0.05);

      vortexBFilter.frequency.setTargetAtTime(vFreqB, now, 0.07);
      vortexBFilter.Q.setTargetAtTime(1.7 + smoothHeight * 0.6, now, 0.12);
      vortexBGain.gain.setTargetAtTime(vGainB < 0.0004 ? 0.0 : vGainB, now, 0.07);
      setPanTarget(vortexBPan, panB, now, 0.05);

      // Layer 3: Paper-Wing Lift Flutter
      const rimTurbulence = smoothStrength * (1.0 - smoothCore * 0.45);
      const flutterAmt =
        smoothStrength * (0.040 + climbFactor * 0.034 + rimTurbulence * 0.022) * playMul;
      flutterFilter.frequency.setTargetAtTime(
        safeFilterFreq(ctx, 1550 + smoothHeight * 620 + climbFactor * 280),
        now,
        0.09
      );
      flutterLfo.frequency.setTargetAtTime(7.8 + climbFactor * 4.2 + rimTurbulence * 2.4, now, 0.1);
      flutterLfoDepth.gain.setTargetAtTime(0.16 + rimTurbulence * 0.16, now, 0.1);
      flutterGain.gain.setTargetAtTime(flutterAmt < 0.0004 ? 0.0 : flutterAmt, now, 0.08);

      // Layer 4: Warm Harmonic Halo (steady buoyant glow without heavy sine pumping)
      const pool = fetchChordPool();
      const rootFreq = pool[0] > 420 ? pool[0] * 0.5 : pool[0];
      const fifthFreq = pool[2] > 620 ? pool[2] * 0.5 : pool[2];
      const breathPulse = 0.90 + 0.10 * Math.sin(swirlPhase * 0.35);
      const aeolianAmt =
        (smoothStrength * (0.018 + smoothCore * 0.018) + proxOnly * 0.0045) * breathPulse * playMul;

      aeolianOsc1.frequency.setTargetAtTime(rootFreq, now, 0.35);
      aeolianOsc2.frequency.setTargetAtTime(fifthFreq, now, 0.35);
      aeolianFilter.frequency.setTargetAtTime(safeFilterFreq(ctx, 640 + smoothHeight * 380), now, 0.18);
      aeolianGain.gain.setTargetAtTime(aeolianAmt < 0.0004 ? 0.0 : aeolianAmt, now, 0.16);
      setPanTarget(
        aeolianPan,
        clamp(smoothPan * 0.55 * (1.0 - insideBlend) + orbitB * 0.36 * insideBlend, -0.7, 0.7),
        now,
        0.09
      );
    }

    // Layer 5: Organic Twinkling Aeolian Wind-Chimes
    const pool = fetchChordPool();
    if (isPlaying && smoothStrength > 0.22 && chimeCooldown <= 0) {
      const interval = 0.54 - smoothHeight * 0.18 - smoothCore * 0.08;
      chimeCooldown = clamp(interval + Math.random() * 0.16, 0.24, 0.70);
      const noteIdx = clamp(
        Math.floor(smoothHeight * (pool.length - 1) + (Math.random() - 0.35) * 1.6),
        0,
        pool.length - 1
      );
      const octLift = smoothHeight > 0.7 && Math.random() > 0.5 ? 2.0 : 1.0;
      const amp = (0.034 + smoothCore * 0.024 + smoothHeight * 0.016) * smoothStrength;
      triggerAirChime(pool[noteIdx] * octLift, amp, 0.88 + smoothHeight * 0.32, 0, orbitA * 0.72, overrideNow !== null ? now : null);
    } else if (isPlaying && proxOnly > 0.32 && proxWhisperCooldown <= 0) {
      proxWhisperCooldown = 0.92 + Math.random() * 0.42;
      const noteIdx = Math.floor(Math.random() * Math.min(4, pool.length));
      triggerAirChime(pool[noteIdx], 0.030 * proxOnly, 0.78, 0, smoothPan * 0.82, overrideNow !== null ? now : null);
    }
  }

  function dispose() {
    disposed = true;
    clearSleepTimer();
    if (bufferWarmTimer !== null) {
      clearTimeout(bufferWarmTimer);
      bufferWarmTimer = null;
    }
    sleepNow(true);
    try {
      if (masterBus) masterBus.disconnect();
    } catch {}
    masterBus = null;
    windNoiseBuf = null;
    paperNoiseBuf = null;
    airyWave = null;
    initialized = false;
    ctx = null;
  }

  return {
    init,
    update,
    triggerEntryCatch,
    triggerApexLaunch,
    sleepNow,
    dispose,
  };
}
