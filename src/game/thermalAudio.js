/**
 * Papertale Redesigned Thermal Wind Sound Engine (100% Procedural Web Audio — Zero External Assets)
 * -------------------------------------------------------------------------------------------------
 * Replaces the old static two-sine drone with a tactile, spatialized 5-layer aerodynamic + musical
 * updraft experience inspired by Breath of the Wild, Journey, and Studio Ghibli paper flight:
 *
 *  1. Spatialized Proximity Whisper — Hear nearby thermal columns in stereo (left/right bearing)
 *     before you even fly into them, gently pulling your ears toward the updraft.
 *  2. Warm Rising Updraft Column    — Deep silky upward air cushion supporting your wings underneath.
 *  3. 360° Swirling Vortex Ribbons  — Dual quadrature-panned resonant wind bands that physically
 *     orbit around the listener's head and ascend in pitch as you climb higher up the column.
 *  4. Origami Paper-Wing Flutter    — Delicate high-mid cotton-paper flutter modulated by climb lift
 *     and vortex turbulence (silkier in the dead-center core, flutterier along the outer rim).
 *  5. Chord-Locked Aeolian Wind Harp + Entry Catch & Apex Launch Bursts — Organic breathy harmonics
 *     and twinkling air-chimes locked to the live soundtrack bar chord, plus a plush upward catch
 *     whoosh on entry and a crisp sky-release bloom when bursting out near the top!
 */

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Generates a seamless, click-free stereo pink/warm-tinted noise buffer (crossfaded loop edges).
 */
function createSeamlessWindNoise(ctx, durationSec = 3.2) {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * durationSec);
  const fadeSamples = Math.floor(sr * 0.12);
  const totalGen = len + fadeSamples;
  const buf = ctx.createBuffer(2, len, sr);

  let seed = 88421;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let ch = 0; ch < 2; ch++) {
    const raw = new Float32Array(totalGen);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    for (let i = 0; i < totalGen; i++) {
      const white = rand() * 2 - 1;
      b0 = 0.9975 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.033;
      b2 = 0.95 * b2 + white * 0.048;
      b3 = 0.84 * b3 + white * 0.055;
      raw[i] = (b0 + b1 + b2 + b3 + white * 0.012) * 0.46;
    }

    // Equal-power crossfade the tail into the head so loop seam is 100% invisible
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
 * Generates a crisp high-textured cotton-paper rustle noise buffer for wing-lift flutter.
 */
function createPaperRustleNoise(ctx, durationSec = 2.4) {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * durationSec);
  const fadeSamples = Math.floor(sr * 0.08);
  const totalGen = len + fadeSamples;
  const buf = ctx.createBuffer(1, len, sr);
  const raw = new Float32Array(totalGen);

  let seed = 31991;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  let prev = 0;
  let prev2 = 0;
  for (let i = 0; i < totalGen; i++) {
    const w = rand() * 2 - 1;
    // Gently high-emphasized fibrous paper grain
    const hp = w - 0.68 * prev;
    prev = w;
    const smoothGrain = hp * 0.7 + prev2 * 0.3;
    prev2 = smoothGrain;
    raw[i] = smoothGrain * 0.62;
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
  let initialized = false;

  // Buffers
  let windNoiseBuf = null;
  let paperNoiseBuf = null;

  // Continuous real-time audio nodes (created once on init — zero per-frame allocations!)
  let masterBus = null;
  let bedFilter = null;
  let bedGain = null;
  let bedPan = null;

  let vortexAFilter = null;
  let vortexAGain = null;
  let vortexAPan = null;

  let vortexBFilter = null;
  let vortexBGain = null;
  let vortexBPan = null;

  let flutterFilter = null;
  let flutterGain = null;
  let flutterModGain = null;
  let flutterLfo = null;
  let flutterLfoDepth = null;

  // Breathy Aeolian resonant flute/pipe whisper (pitch tracks active chord & climb height!)
  let aeolianOsc1 = null;
  let aeolianOsc2 = null;
  let aeolianFilter = null;
  let aeolianGain = null;
  let aeolianPan = null;

  // Runtime smoothing & transition detectors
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

  function init(audioCtx, sfxDestination, delaySend = null, chordFreqProvider = null) {
    if (initialized || !audioCtx || !sfxDestination) return;
    ctx = audioCtx;
    destOut = sfxDestination;
    echoBus = delaySend;
    getChordFreqs = typeof chordFreqProvider === 'function' ? chordFreqProvider : null;
    initialized = true;

    windNoiseBuf = createSeamlessWindNoise(ctx, 3.2);
    paperNoiseBuf = createPaperRustleNoise(ctx, 2.4);

    masterBus = ctx.createGain();
    masterBus.gain.value = 1.18;
    masterBus.connect(destOut);

    // -----------------------------------------------------------------------
    // LAYER 1: Deep Warm Updraft Column Cushion (feels lifting under the wings)
    // -----------------------------------------------------------------------
    const bedSrc = ctx.createBufferSource();
    bedSrc.buffer = windNoiseBuf;
    bedSrc.loop = true;

    bedFilter = ctx.createBiquadFilter();
    bedFilter.type = 'lowpass';
    bedFilter.frequency.value = 260;
    bedFilter.Q.value = 0.65;

    bedGain = ctx.createGain();
    bedGain.gain.value = 0.0001;

    bedPan = ctx.createStereoPanner();
    bedPan.pan.value = 0;

    bedSrc.connect(bedFilter);
    bedFilter.connect(bedGain);
    bedGain.connect(bedPan);
    bedPan.connect(masterBus);
    bedSrc.start();

    // -----------------------------------------------------------------------
    // LAYER 2: Dual 360° Swirling Vortex Wind Ribbons (silky airy stereo orbit)
    // -----------------------------------------------------------------------
    const vSrcA = ctx.createBufferSource();
    vSrcA.buffer = windNoiseBuf;
    vSrcA.loop = true;

    vortexAFilter = ctx.createBiquadFilter();
    vortexAFilter.type = 'bandpass';
    vortexAFilter.frequency.value = 380;
    vortexAFilter.Q.value = 1.85;

    vortexAGain = ctx.createGain();
    vortexAGain.gain.value = 0.0001;

    vortexAPan = ctx.createStereoPanner();
    vortexAPan.pan.value = -0.45;

    vSrcA.connect(vortexAFilter);
    vortexAFilter.connect(vortexAGain);
    vortexAGain.connect(vortexAPan);
    vortexAPan.connect(masterBus);
    if (echoBus) vortexAPan.connect(echoBus);
    vSrcA.start(0, 0.35);

    const vSrcB = ctx.createBufferSource();
    vSrcB.buffer = windNoiseBuf;
    vSrcB.loop = true;

    vortexBFilter = ctx.createBiquadFilter();
    vortexBFilter.type = 'bandpass';
    vortexBFilter.frequency.value = 620;
    vortexBFilter.Q.value = 2.15;

    vortexBGain = ctx.createGain();
    vortexBGain.gain.value = 0.0001;

    vortexBPan = ctx.createStereoPanner();
    vortexBPan.pan.value = 0.45;

    vSrcB.connect(vortexBFilter);
    vortexBFilter.connect(vortexBGain);
    vortexBGain.connect(vortexBPan);
    vortexBPan.connect(masterBus);
    if (echoBus) vortexBPan.connect(echoBus);
    vSrcB.start(0, 1.75);

    // -----------------------------------------------------------------------
    // LAYER 3: Origami Paper-Wing Lift Flutter (tactile folded-paper aerodynamics)
    // -----------------------------------------------------------------------
    const fSrc = ctx.createBufferSource();
    fSrc.buffer = paperNoiseBuf;
    fSrc.loop = true;

    flutterFilter = ctx.createBiquadFilter();
    flutterFilter.type = 'bandpass';
    flutterFilter.frequency.value = 1850;
    flutterFilter.Q.value = 1.35;

    flutterModGain = ctx.createGain();
    flutterModGain.gain.value = 0.72;

    flutterLfo = ctx.createOscillator();
    flutterLfo.type = 'sine';
    flutterLfo.frequency.value = 8.4;
    flutterLfoDepth = ctx.createGain();
    flutterLfoDepth.gain.value = 0.24;
    flutterLfo.connect(flutterLfoDepth);
    flutterLfoDepth.connect(flutterModGain.gain);
    flutterLfo.start();

    flutterGain = ctx.createGain();
    flutterGain.gain.value = 0.0001;

    fSrc.connect(flutterFilter);
    flutterFilter.connect(flutterModGain);
    flutterModGain.connect(flutterGain);
    flutterGain.connect(masterBus);
    fSrc.start();

    // -----------------------------------------------------------------------
    // LAYER 4: Soft Airy Harmonic Halo (warm low-passed breath, zero harsh whistle)
    // -----------------------------------------------------------------------
    const aeolianReal = new Float32Array(5);
    const aeolianImag = new Float32Array([0, 1.0, 0.14, 0.03, 0.008]);
    const airyWave = ctx.createPeriodicWave(aeolianReal, aeolianImag, { disableNormalization: false });

    aeolianOsc1 = ctx.createOscillator();
    aeolianOsc1.setPeriodicWave(airyWave);
    aeolianOsc1.frequency.value = 293.66;

    aeolianOsc2 = ctx.createOscillator();
    aeolianOsc2.setPeriodicWave(airyWave);
    aeolianOsc2.frequency.value = 440.0;

    const osc2SubGain = ctx.createGain();
    osc2SubGain.gain.value = 0.55;

    aeolianFilter = ctx.createBiquadFilter();
    aeolianFilter.type = 'lowpass';
    aeolianFilter.frequency.value = 780;
    aeolianFilter.Q.value = 0.7;

    aeolianGain = ctx.createGain();
    aeolianGain.gain.value = 0.0001;

    aeolianPan = ctx.createStereoPanner();
    aeolianPan.pan.value = 0;

    aeolianOsc1.connect(aeolianFilter);
    aeolianOsc2.connect(osc2SubGain);
    osc2SubGain.connect(aeolianFilter);
    aeolianFilter.connect(aeolianGain);
    aeolianGain.connect(aeolianPan);
    aeolianPan.connect(masterBus);
    if (echoBus) aeolianPan.connect(echoBus);

    aeolianOsc1.start();
    aeolianOsc2.start();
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
    if (!ctx || !initialized) return;
    const now = (timeOverride !== null ? timeOverride : ctx.currentTime) + delayOffset;

    const pan = ctx.createStereoPanner();
    pan.pan.value = clamp(panPos, -0.75, 0.75);
    pan.connect(masterBus);
    if (echoBus) pan.connect(echoBus);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(amp, now + 0.032);
    env.gain.exponentialRampToValueAtTime(0.0001, now + decay);
    env.connect(pan);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 0.996, now);
    osc.frequency.exponentialRampToValueAtTime(freq, now + 0.06);
    osc.connect(env);
    osc.start(now);
    osc.stop(now + decay + 0.05);

    // Subtle glassy octave-overtone glint
    const over = ctx.createOscillator();
    const oGain = ctx.createGain();
    over.type = 'sine';
    over.frequency.setValueAtTime(freq * 2.0, now);
    oGain.gain.setValueAtTime(0.0001, now);
    oGain.gain.linearRampToValueAtTime(amp * 0.28, now + 0.015);
    oGain.gain.exponentialRampToValueAtTime(0.0001, now + decay * 0.42);
    over.connect(oGain);
    oGain.connect(pan);
    over.start(now);
    over.stop(now + decay * 0.48 + 0.04);
  }

  /**
   * Expressive Entry Catch: warm billowing pillow-whoosh + ascending 3-note chord-locked lift!
   */
  function triggerEntryCatch(heightRatio, panPos, timeOverride = null) {
    if (!ctx || !initialized) return;
    const now = timeOverride !== null ? timeOverride : ctx.currentTime;

    // 1. Billowing warm updraft pillow whoosh sweeping smoothly upward
    if (windNoiseBuf) {
      const src = ctx.createBufferSource();
      src.buffer = windNoiseBuf;
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.Q.value = 1.25;
      filt.frequency.setValueAtTime(190, now);
      filt.frequency.exponentialRampToValueAtTime(760 + heightRatio * 280, now + 0.36);
      filt.frequency.exponentialRampToValueAtTime(420, now + 0.72);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.32, now + 0.11);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.76);

      const pan = ctx.createStereoPanner();
      pan.pan.value = clamp(panPos * 0.5, -0.5, 0.5);

      src.connect(filt);
      filt.connect(env);
      env.connect(pan);
      pan.connect(masterBus);
      src.start(now, Math.random() * 1.4, 0.78);
    }

    // 2. Soft upward paper-wing billow snap
    if (paperNoiseBuf) {
      const pSrc = ctx.createBufferSource();
      pSrc.buffer = paperNoiseBuf;
      const pFilt = ctx.createBiquadFilter();
      pFilt.type = 'bandpass';
      pFilt.frequency.setValueAtTime(1400, now);
      pFilt.frequency.exponentialRampToValueAtTime(2900, now + 0.18);
      pFilt.Q.value = 1.8;

      const pEnv = ctx.createGain();
      pEnv.gain.setValueAtTime(0.0001, now);
      pEnv.gain.linearRampToValueAtTime(0.075, now + 0.045);
      pEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

      pSrc.connect(pFilt);
      pFilt.connect(pEnv);
      pEnv.connect(masterBus);
      pSrc.start(now, Math.random() * 0.9, 0.28);
    }

    // 3. Ascending 3-note Aeolian harmonic lift locked to active soundtrack bar chord!
    const pool = fetchChordPool();
    const baseIdx = Math.min(pool.length - 3, Math.floor(heightRatio * 2));
    triggerAirChime(pool[baseIdx], 0.088, 0.88, 0.0, -0.32, now);
    triggerAirChime(pool[baseIdx + 1], 0.082, 0.96, 0.072, 0.0, now);
    triggerAirChime(pool[baseIdx + 2], 0.092, 1.18, 0.145, 0.32, now);
  }

  /**
   * Exhilarating Apex Launch Burst when bursting cleanly out of a thermal after climbing!
   */
  function triggerApexLaunch(climbedHigh, timeOverride = null) {
    if (!ctx || !initialized) return;
    const now = timeOverride !== null ? timeOverride : ctx.currentTime;

    // 1. Crisp silky sky-opening air burst
    if (windNoiseBuf) {
      const src = ctx.createBufferSource();
      src.buffer = windNoiseBuf;
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.Q.value = 0.85;
      filt.frequency.setValueAtTime(520, now);
      filt.frequency.exponentialRampToValueAtTime(1850, now + 0.38);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(climbedHigh ? 0.22 : 0.10, now + 0.045);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);

      src.connect(filt);
      filt.connect(env);
      env.connect(masterBus);
      src.start(now, Math.random() * 1.4, 0.52);
    }

    // 2. Radiant open-sky upper-chord chime release (especially lush after a big climb!)
    if (climbedHigh) {
      const pool = fetchChordPool();
      const topA = pool[Math.max(0, pool.length - 3)];
      const topB = pool[Math.max(0, pool.length - 2)];
      const topC = pool[pool.length - 1];
      triggerAirChime(topA * 1.0, 0.085, 1.25, 0.0, -0.38, now);
      triggerAirChime(topB * 1.0, 0.090, 1.40, 0.06, 0.38, now);
      triggerAirChime(topC * 2.0, 0.062, 1.55, 0.125, 0.0, now);
    }
  }

  /**
   * Updates all 5 real-time thermal wind layers cleanly with zero heap allocations.
   * `telemetry` = { strength, proximity, pan, heightRatio, coreRatio }
   */
  function update(dt, telemetry, planeState, mode, overrideNow = null) {
    if (!ctx || !initialized) return;

    const now = overrideNow !== null ? overrideNow : ctx.currentTime;
    const isPlaying = mode === 'playing';
    const rawStrength = isPlaying && telemetry ? clamp(telemetry.strength || 0, 0, 1) : 0;
    const rawProximity = isPlaying && telemetry ? clamp(telemetry.proximity || 0, 0, 1) : 0;
    const rawHeight = isPlaying && telemetry ? clamp(telemetry.heightRatio || 0, 0, 1) : 0;
    const rawCore = isPlaying && telemetry ? clamp(telemetry.coreRatio || 0, 0, 1) : 0;
    const rawPan = isPlaying && telemetry ? clamp(telemetry.pan || 0, -1, 1) : 0;

    // Smooth with responsive attack on entry, silky release on exit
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

    // Transition 1: Caught the thermal updraft!
    if (isInsideNow && !wasInside) {
      rideDuration = 0;
      peakStrengthInRide = rawStrength;
      rideStartY = playerY;
      if (enterCooldown <= 0) {
        enterCooldown = 0.65;
        triggerEntryCatch(rawHeight, rawPan, now);
      }
    } else if (isInsideNow) {
      rideDuration += dt;
      if (rawStrength > peakStrengthInRide) peakStrengthInRide = rawStrength;
    } else if (!isInsideNow && wasInside) {
      // Transition 2: Exited the thermal during active flight! Celebrate a solid climb with an apex release!
      const climbedMeters = playerY - rideStartY;
      if (isPlaying && peakStrengthInRide > 0.35 && rideDuration > 0.28 && exitCooldown <= 0) {
        exitCooldown = 0.7;
        const bigClimb = smoothHeight > 0.58 || climbedMeters > 9.0;
        triggerApexLaunch(bigClimb, now);
      }
      rideDuration = 0;
      peakStrengthInRide = 0;
    }
    wasInside = isInsideNow;

    // 1. Advance 360° swirling vortex orbit phase (smooth hypnotic thermal rotation!)
    const swirlSpeed = 0.85 + smoothStrength * 0.95 + smoothCore * 0.55 + smoothHeight * 0.35;
    swirlPhase = (swirlPhase + dt * swirlSpeed * Math.PI * 2) % (Math.PI * 2);
    const orbitA = Math.sin(swirlPhase);
    const orbitB = Math.cos(swirlPhase);

    // Spatial pan blends smoothly from directional proximity beacon -> full 360° surround swirl!
    const insideBlend = smoothstep(0.04, 0.35, smoothStrength);
    const proxOnly = smoothProximity * (1.0 - insideBlend);

    // 2. LAYER 1: Deep Warm Updraft Column Cushion (plush low-air lift underneath the wings)
    const climbFactor = clamp(climbSpeed / 16, 0, 1);
    const bedTargetFreq = 195 + smoothHeight * 195 + smoothCore * 75 + climbFactor * 70;
    const bedTargetGain =
      (smoothStrength * 0.34 + proxOnly * 0.065) * (isPlaying ? 1.0 : 0.0);
    bedFilter.frequency.setTargetAtTime(bedTargetFreq, now, 0.09);
    bedGain.gain.setTargetAtTime(Math.max(0.0001, bedTargetGain), now, 0.08);
    bedPan.pan.setTargetAtTime(smoothPan * (1.0 - insideBlend * 0.75) * 0.65, now, 0.08);

    // 3. LAYER 2: Dual 360° Swirling Vortex Ribbons (silky airy bands — low Q, zero kettle whine!)
    const vFreqA =
      310 +
      smoothHeight * 390 +
      climbFactor * 110 +
      orbitA * (55 + smoothStrength * 95);
    const vFreqB =
      510 +
      smoothHeight * 560 +
      climbFactor * 140 +
      orbitB * (75 + smoothStrength * 125);

    const vGainA =
      (smoothStrength * (0.21 + smoothCore * 0.075) + proxOnly * 0.072) * (isPlaying ? 1.0 : 0.0);
    const vGainB =
      (smoothStrength * (0.145 + smoothHeight * 0.065) + proxOnly * 0.048) * (isPlaying ? 1.0 : 0.0);

    // Pan: directional beacon when approaching -> orbiting L/R stereo vortex inside!
    const panA = smoothPan * 0.80 * (1.0 - insideBlend) + orbitA * 0.76 * insideBlend;
    const panB = smoothPan * 0.62 * (1.0 - insideBlend) - orbitB * 0.76 * insideBlend;

    vortexAFilter.frequency.setTargetAtTime(clamp(vFreqA, 220, 1150), now, 0.07);
    vortexAFilter.Q.setTargetAtTime(1.65 + smoothCore * 0.75, now, 0.12);
    vortexAGain.gain.setTargetAtTime(Math.max(0.0001, vGainA), now, 0.07);
    vortexAPan.pan.setTargetAtTime(clamp(panA, -0.85, 0.85), now, 0.05);

    vortexBFilter.frequency.setTargetAtTime(clamp(vFreqB, 340, 1550), now, 0.07);
    vortexBFilter.Q.setTargetAtTime(1.85 + smoothHeight * 0.75, now, 0.12);
    vortexBGain.gain.setTargetAtTime(Math.max(0.0001, vGainB), now, 0.07);
    vortexBPan.pan.setTargetAtTime(clamp(panB, -0.85, 0.85), now, 0.05);

    // 4. LAYER 3: Origami Paper-Wing Lift Flutter (soft warm fibrous cotton-paper ripple)
    const rimTurbulence = smoothStrength * (1.0 - smoothCore * 0.45);
    const flutterAmt =
      smoothStrength * (0.048 + climbFactor * 0.042 + rimTurbulence * 0.028) * (isPlaying ? 1.0 : 0.0);
    flutterFilter.frequency.setTargetAtTime(1550 + smoothHeight * 620 + climbFactor * 280, now, 0.09);
    flutterLfo.frequency.setTargetAtTime(7.8 + climbFactor * 4.2 + rimTurbulence * 2.4, now, 0.1);
    flutterLfoDepth.gain.setTargetAtTime(0.18 + rimTurbulence * 0.18, now, 0.1);
    flutterGain.gain.setTargetAtTime(Math.max(0.0001, flutterAmt), now, 0.08);

    // 5. LAYER 4: Soft Warm Harmonic Halo (stable warm chord root + fifth whisper — zero siren!)
    const pool = fetchChordPool();
    const rootFreq = pool[0] > 420 ? pool[0] * 0.5 : pool[0];
    const fifthFreq = pool[2] > 620 ? pool[2] * 0.5 : pool[2];

    aeolianOsc1.frequency.setTargetAtTime(rootFreq, now, 0.35);
    aeolianOsc2.frequency.setTargetAtTime(fifthFreq, now, 0.35);
    aeolianFilter.frequency.setTargetAtTime(640 + smoothHeight * 380, now, 0.18);

    const breathPulse = 0.72 + 0.28 * Math.sin(swirlPhase * 0.5);
    const aeolianAmt =
      (smoothStrength * (0.022 + smoothCore * 0.024) + proxOnly * 0.006) *
      breathPulse *
      (isPlaying ? 1.0 : 0.0);
    aeolianGain.gain.setTargetAtTime(Math.max(0.0001, aeolianAmt), now, 0.16);
    aeolianPan.pan.setTargetAtTime(
      clamp(smoothPan * 0.55 * (1.0 - insideBlend) + orbitB * 0.36 * insideBlend, -0.7, 0.7),
      now,
      0.09
    );

    // 6. Organic Twinkling Aeolian Wind-Chimes climbing upward as you rise in the updraft!
    if (isPlaying && smoothStrength > 0.22 && chimeCooldown <= 0) {
      const interval = 0.52 - smoothHeight * 0.18 - smoothCore * 0.08;
      chimeCooldown = clamp(interval + Math.random() * 0.16, 0.22, 0.68);
      const noteIdx = clamp(
        Math.floor(smoothHeight * (pool.length - 1) + (Math.random() - 0.35) * 1.6),
        0,
        pool.length - 1
      );
      const octLift = smoothHeight > 0.7 && Math.random() > 0.5 ? 2.0 : 1.0;
      const amp = (0.042 + smoothCore * 0.032 + smoothHeight * 0.02) * smoothStrength;
      triggerAirChime(pool[noteIdx] * octLift, amp, 0.92 + smoothHeight * 0.35, 0, orbitA * 0.72, now);
    } else if (isPlaying && proxOnly > 0.32 && proxWhisperCooldown <= 0) {
      // Subtle spatialized wind-chime whisper beckoning from the thermal's direction!
      proxWhisperCooldown = 0.88 + Math.random() * 0.42;
      const noteIdx = Math.floor(Math.random() * Math.min(4, pool.length));
      triggerAirChime(pool[noteIdx], 0.038 * proxOnly, 0.82, 0, smoothPan * 0.82, now);
    }
  }

  return {
    init,
    update,
    triggerEntryCatch,
    triggerApexLaunch,
  };
}
