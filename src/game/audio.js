/**
 * Playful comic-cozy procedural Web Audio soundscape for Papertale.
 * Zero audio files — synthesizes dynamic gliding breeze, pentatonic kalimba chimes,
 * starfall harp arpeggios, bouncy cartoon bubble pops, event fanfares, biome chords,
 * and tactile UI pops.
 */

const CHIME_SCALE = [
  293.66, 329.63, 369.99, 440.0, 493.88,
  587.33, 659.25, 739.99, 880.0, 987.77, 1174.66,
];

const AMBIENT_CHORDS = [
  [146.83, 220.0, 277.18, 329.63], // Dmaj9
  [123.47, 185.0, 220.0, 293.66],  // Bm7
  [196.0, 246.94, 293.66, 369.99], // Gmaj7
  [164.81, 220.0, 277.18, 329.63], // A6/9
];

export function createAudioEngine() {
  let ctx = null;
  let masterGain = null;
  let windFilter = null;
  let windGain = null;
  let thermalGain = null;
  let delayNode = null;
  let noiseBuffer = null;
  let padTimer = 0;
  let chordIdx = 0;
  let muted = false;
  let initialized = false;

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
    masterGain.gain.value = muted ? 0.0001 : 0.72;
    masterGain.connect(ctx.destination);

    // Airy shimmer echo bus
    delayNode = ctx.createDelay(1.0);
    delayNode.delayTime.value = 0.25;
    const delayFeedback = ctx.createGain();
    delayFeedback.gain.value = 0.34;
    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 2400;

    delayNode.connect(delayFilter);
    delayFilter.connect(delayFeedback);
    delayFeedback.connect(delayNode);
    delayFilter.connect(masterGain);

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
    windGain.connect(masterGain);
    noiseSrc.start();

    // Thermal updraft fifth shimmer
    thermalGain = ctx.createGain();
    thermalGain.gain.value = 0.0001;
    const thFilter = ctx.createBiquadFilter();
    thFilter.type = 'lowpass';
    thFilter.frequency.value = 1450;

    [440, 659.25].forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(thFilter);
      osc.start();
    });
    thFilter.connect(thermalGain);
    thermalGain.connect(masterGain);

    triggerAmbientChord();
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
    gain.connect(masterGain);
    if (useEcho && delayNode) gain.connect(delayNode);
    osc.start(now);
    osc.stop(now + decay + 0.05);
  }

  function triggerAmbientChord() {
    if (!ctx || muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const chord = AMBIENT_CHORDS[chordIdx % AMBIENT_CHORDS.length];
    chordIdx++;

    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 720;
    padFilter.connect(masterGain);

    chord.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.02, now + 2.6);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 9.2);

      osc.connect(gain);
      gain.connect(padFilter);
      osc.start(now);
      osc.stop(now + 9.4);
    });
  }

  function playRingChime(streak = 1, stylish = false) {
    const idx = Math.min(CHIME_SCALE.length - 1, Math.max(0, (streak - 1) % CHIME_SCALE.length));
    const freq = CHIME_SCALE[idx];
    playTone(freq, 0.14, 0.95, 0, 'sine', true);
    playTone(freq * 2.0, 0.055, 0.45, 0.015, 'triangle', true);
    playTone(freq * 1.5, 0.07, 0.55, 0.055, 'sine', true);
    if (stylish) {
      playTone(freq * 2.0, 0.085, 0.65, 0.04, 'sine', true);
      playTone(freq * 2.5, 0.065, 0.55, 0.09, 'triangle', true);
      playTone(freq * 3.0, 0.05, 0.6, 0.14, 'sine', true);
    }
  }

  function playBarrelRoll(dir = 1) {
    if (!ctx || muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const dirPitch = dir < 0 ? 0.96 : 1.04;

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
      gain.connect(masterGain);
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
    oscGain.connect(masterGain);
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
    gain.connect(masterGain);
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
    gain.connect(masterGain);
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
    gain.connect(masterGain);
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
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.4);

    playTone(220, 0.055, 0.28, 0.09, 'sine', false);
  }

  function playEnergyRecovered() {
    if (!ctx || muted || ctx.state !== 'running') return;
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

  function playCountdownTick(urgent = false) {
    if (!ctx || muted || ctx.state !== 'running') return;
    playTone(urgent ? 880.0 : 659.25, urgent ? 0.08 : 0.055, 0.12, 0, 'triangle', false);
  }

  function update(dt, planeState, mode, thermalStrength) {
    if (!ctx || !initialized) return;

    if (ctx.state === 'running' && !muted) {
      padTimer += dt;
      if (padTimer >= 9.5) {
        padTimer = 0;
        triggerAmbientChord();
      }
    }

    const now = ctx.currentTime;
    const speedNorm = Math.max(0, Math.min(1, (planeState.speed - 16) / 36));
    const activeFactor = mode === 'playing' ? 1.0 : mode === 'dead' ? 0.12 : 0.3;
    const rollArc = planeState.isBarrelRolling
      ? Math.sin((planeState.barrelRollProgress || 0) * Math.PI)
      : 0;
    const depletedShift = mode === 'playing' && planeState.isEnergyDepleted ? -75 : 0;

    const targetFreq = Math.max(
      170,
      260 +
        speedNorm * 680 +
        (planeState.isBoosting ? 200 : 0) +
        (planeState.isSkimming ? 140 : 0) +
        rollArc * 360 +
        depletedShift
    );
    const targetGain =
      (0.042 + speedNorm * 0.125 + (planeState.isSkimming ? 0.045 : 0) + rollArc * 0.065) *
      activeFactor;

    windFilter.frequency.setTargetAtTime(targetFreq, now, 0.12);
    windGain.gain.setTargetAtTime(targetGain, now, 0.15);

    const targetThermal = thermalStrength > 0.05 && mode === 'playing' ? 0.045 * thermalStrength : 0.0001;
    thermalGain.gain.setTargetAtTime(targetThermal, now, 0.18);
  }

  function setMuted(isMuted) {
    muted = Boolean(isMuted);
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0.0001 : 0.72, ctx.currentTime, 0.08);
    }
  }

  function isMuted() {
    return muted;
  }

  function dispose() {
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
    playCountdownTick,
    setMuted,
    isMuted,
    dispose,
  };
}
