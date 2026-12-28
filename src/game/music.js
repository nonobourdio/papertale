/**
 * Papertale Multi-Track Adaptive Music Engine (100% Procedural Web Audio — Zero External Assets)
 * ---------------------------------------------------------------------------------------------
 * Features 11 truly separated real-time instrument stems locked to a 16-bar (A/B) Dmaj9 score:
 *
 *  COZY BASE:
 *   1. strings  — Warm detuned horizon string ensemble (legato voice-led 4-voice pads)
 *   2. piano    — Felt / Rhodes electric piano (custom warm harmonic wave + hammer transient)
 *   3. harp     — Acoustic guitar / harp (anchor-sampled Karplus-Strong physical waveguide!)
 *
 *  SPEED & DRIVE (scales up with flight speed & skimming, melts away above the clouds!):
 *   4. bass     — Warm plucked upright / sub bass
 *   5. drums    — Organic acoustic groove (woody kick, brushed snare, rim, stereo shaker, speed hats)
 *   6. arp      — Slipstream 16th-note stereo ping-pong wind arpeggiator
 *   7. brass    — Triumphant tailwind French-horn / poly-brass swells (boost, peak speed, final stretch)
 *
 *  MELODY & WORLD:
 *   8. flute    — Breathy wooden sky flute / ocarina (+ automatic streak harmony voice!)
 *   9. biome    — World Soloist morphing per biome:
 *                 Cobalt (Folk Whistle) | Sakura (Karplus-Strong Koto) |
 *                 Mint (Tropical Marimba/Steelpan) | Starlight (Cosmic Kalimba)
 *
 *  ABOVE THE CLOUDS (calmer celestial sanctuary — blooms above cloud deck & inside thermals!):
 *  10. choir    — Ethereal dual-formant vocal cloud choir ("oo" / "ah") in shimmer hall
 *  11. celesta  — Crystalline glass-harp & celesta sky bells
 *
 * Engineered for zero clicks, zero clipping, low audio-thread CPU, and sample-rate invariance:
 *  - Single RMS-calibrated compact stereo hall ConvolverNode + lightweight stereo shimmer delay
 *  - Shared per-stem filters and stereo pan racks (eliminates hundreds of node allocations/sec)
 *  - Anchor-sampled Karplus-Strong waveguide strings (instant init, lazy Sakura koto bank)
 *  - Explicit onended node disconnection and voice-budget capping (prevents GC audio dropouts)
 *  - Throttled Nyquist-safe AudioParam smoothing and fixed-time ping-pong echo (zero warble)
 */

export const STEM_DEFS = [
  { id: 'strings', name: 'Horizon Strings', short: 'STR', group: 'base', color: '#62e3ff' },
  { id: 'piano', name: 'Felt Piano', short: 'PNO', group: 'base', color: '#ffd23a' },
  { id: 'harp', name: 'Acoustic Pluck', short: 'HRP', group: 'base', color: '#5ce085' },
  { id: 'bass', name: 'Warm Bass', short: 'BAS', group: 'drive', color: '#1a6dff' },
  { id: 'drums', name: 'Breeze Drums', short: 'DRM', group: 'drive', color: '#ff4fa6' },
  { id: 'arp', name: 'Slipstream Arp', short: 'ARP', group: 'drive', color: '#ff8a3d' },
  { id: 'brass', name: 'Tailwind Brass', short: 'BRS', group: 'drive', color: '#ffcf2e' },
  { id: 'flute', name: 'Sky Flute', short: 'FLT', group: 'world', color: '#7ee8ff' },
  { id: 'biome', name: 'Biome Soloist', short: 'WLD', group: 'world', color: '#c46bff' },
  { id: 'choir', name: 'Cloud Choir', short: 'CHR', group: 'clouds', color: '#d7c8ff' },
  { id: 'celesta', name: 'Cloud Celesta', short: 'CEL', group: 'clouds', color: '#fff2a6' },
];

export const STEM_IDS = STEM_DEFS.map((s) => s.id);

export const BIOME_SOLOIST_LABELS = {
  cobalt: 'Folk Whistle',
  sakura: 'Blossom Koto',
  mint: 'Lagoon Marimba',
  starlight: 'Cosmic Kalimba',
};

// =========================================================================
// MUSICAL HELPERS & 16-BAR COMPOSITION DATA (KEY OF D MAJOR / Dmaj9)
// =========================================================================

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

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
 * 16-bar (A/B) Studio Ghibli / Pilotwings-inspired progression in D Major.
 * Every chord uses warm 7th/9th/6th extensions fully consonant with Dmaj9 pentatonic chimes.
 */
export const CHORD_PROGRESSION = [
  // Section A — Sunlit Valley Glide (Bars 0–7)
  { name: 'Dmaj9',    bass: 38, fifth: 45, pad: [50, 57, 61, 64], piano: [50, 54, 57, 61, 64], arp: [62, 66, 69, 73, 76, 73, 69, 66], chime: [62, 66, 69, 73, 76, 78, 81] },
  { name: 'Dmaj9/F#', bass: 42, fifth: 45, pad: [54, 57, 61, 64], piano: [54, 57, 62, 64, 66], arp: [66, 69, 73, 74, 76, 74, 73, 69], chime: [66, 69, 73, 74, 76, 81, 86] },
  { name: 'Gmaj9',    bass: 43, fifth: 50, pad: [55, 59, 62, 66], piano: [55, 59, 62, 66, 69], arp: [67, 71, 74, 78, 81, 78, 74, 71], chime: [67, 71, 74, 78, 81, 83, 86] },
  { name: 'A6/9',     bass: 45, fifth: 52, pad: [57, 61, 64, 66], piano: [57, 61, 64, 66, 71], arp: [69, 71, 73, 76, 78, 76, 73, 71], chime: [69, 71, 73, 76, 78, 81, 85] },
  { name: 'Bm9',      bass: 47, fifth: 54, pad: [59, 62, 66, 73], piano: [59, 62, 66, 69, 73], arp: [71, 73, 74, 78, 81, 78, 74, 73], chime: [62, 66, 69, 71, 73, 78, 81] },
  { name: 'F#m7',     bass: 42, fifth: 49, pad: [54, 57, 61, 64], piano: [54, 57, 61, 64, 69], arp: [66, 69, 73, 76, 81, 76, 73, 69], chime: [66, 69, 73, 76, 78, 81, 85] },
  { name: 'Gmaj7',    bass: 43, fifth: 50, pad: [55, 59, 62, 66], piano: [55, 59, 62, 66, 71], arp: [67, 71, 74, 78, 83, 78, 74, 71], chime: [67, 71, 74, 78, 81, 83, 86] },
  { name: 'A13sus4',  bass: 45, fifth: 52, pad: [57, 62, 64, 66], piano: [57, 62, 64, 66, 71], arp: [69, 74, 76, 78, 81, 76, 73, 69], chime: [69, 73, 74, 76, 78, 81, 86] },

  // Section B — Soaring Horizon Lift (Bars 8–15)
  { name: 'Gmaj9',    bass: 43, fifth: 50, pad: [55, 59, 62, 66], piano: [55, 59, 62, 66, 69], arp: [67, 71, 74, 78, 81, 83, 81, 78], chime: [67, 71, 74, 78, 81, 83, 86] },
  { name: 'A/G',      bass: 43, fifth: 52, pad: [55, 64, 69, 73], piano: [55, 61, 64, 69, 73], arp: [69, 73, 76, 81, 85, 81, 76, 73], chime: [69, 73, 76, 78, 81, 85, 88] },
  { name: 'F#m7',     bass: 42, fifth: 49, pad: [54, 57, 61, 64], piano: [54, 57, 61, 64, 69], arp: [66, 69, 73, 76, 81, 76, 73, 69], chime: [66, 69, 73, 76, 78, 81, 85] },
  { name: 'Bm9',      bass: 47, fifth: 54, pad: [59, 62, 66, 73], piano: [59, 62, 66, 69, 73], arp: [71, 74, 78, 81, 85, 81, 78, 74], chime: [62, 66, 69, 71, 73, 78, 81] },
  { name: 'Em9',      bass: 40, fifth: 47, pad: [52, 55, 59, 66], piano: [52, 55, 59, 62, 66], arp: [64, 67, 71, 74, 78, 74, 71, 67], chime: [64, 67, 71, 74, 78, 81, 83] },
  { name: 'F#m7',     bass: 42, fifth: 49, pad: [54, 57, 61, 64], piano: [54, 57, 61, 64, 69], arp: [66, 69, 73, 76, 81, 76, 73, 69], chime: [66, 69, 73, 76, 78, 81, 85] },
  { name: 'Gmaj9',    bass: 43, fifth: 50, pad: [55, 59, 62, 69], piano: [55, 59, 62, 66, 69], arp: [67, 71, 74, 78, 81, 83, 81, 78], chime: [67, 71, 74, 78, 81, 83, 86] },
  { name: 'Asus4',    bass: 45, fifth: 52, pad: [57, 62, 64, 69], piano: [57, 61, 64, 69, 73], arp: [69, 74, 76, 81, 76, 73, 71, 69], chime: [69, 73, 74, 76, 81, 85, 88] },
];

// Precompute Hz pools once at load so getActiveChordFrequencies() allocates zero garbage per frame
for (let i = 0; i < CHORD_PROGRESSION.length; i++) {
  CHORD_PROGRESSION[i].chimeFreqs = CHORD_PROGRESSION[i].chime.map(midiToFreq);
}

/**
 * Soaring 16-bar Sky Flute melody (step 0..15 inside each bar -> [step, midi, durationIn16ths, velocity, harmonyMidi]).
 */
const FLUTE_MELODY = [
  // Section A
  [[0, 74, 6, 0.78, 69], [6, 76, 4, 0.74, 71], [10, 78, 6, 0.84, 73]],
  [[0, 81, 8, 0.88, 76], [10, 78, 3, 0.72, 74], [13, 76, 3, 0.70, 73]],
  [[0, 74, 6, 0.82, 71], [6, 71, 4, 0.72, 67], [10, 74, 6, 0.80, 69]],
  [[0, 76, 10, 0.86, 73], [12, 73, 4, 0.68, 69]],
  [[0, 74, 6, 0.80, 71], [6, 78, 4, 0.82, 74], [10, 81, 6, 0.88, 76]],
  [[0, 78, 6, 0.80, 73], [8, 76, 4, 0.75, 73], [12, 73, 4, 0.72, 69]],
  [[0, 71, 6, 0.78, 67], [6, 74, 4, 0.80, 71], [10, 78, 6, 0.84, 74]],
  [[0, 76, 12, 0.84, 71]],

  // Section B — Higher soaring lift
  [[0, 83, 6, 0.90, 78], [6, 81, 4, 0.82, 76], [10, 78, 6, 0.84, 74]],
  [[0, 85, 8, 0.92, 81], [10, 81, 6, 0.80, 76]],
  [[0, 81, 6, 0.86, 76], [6, 78, 4, 0.78, 73], [10, 76, 6, 0.82, 73]],
  [[0, 81, 10, 0.88, 74], [12, 78, 4, 0.74, 74]],
  [[0, 76, 6, 0.82, 71], [6, 78, 4, 0.84, 74], [10, 81, 6, 0.88, 76]],
  [[0, 81, 6, 0.86, 76], [8, 83, 4, 0.86, 78], [12, 85, 4, 0.88, 81]],
  [[0, 86, 10, 0.94, 81], [10, 83, 3, 0.80, 78], [13, 81, 3, 0.78, 76]],
  [[0, 81, 12, 0.84, 76]],
];

const CELESTA_MOTIFS = [
  [[0, 86, 0.70], [6, 81, 0.56], [12, 88, 0.62]],
  [[2, 90, 0.60], [10, 85, 0.54]],
  [[0, 83, 0.68], [8, 86, 0.62], [14, 90, 0.54]],
  [[4, 88, 0.64], [12, 85, 0.52]],
  [[0, 86, 0.66], [6, 85, 0.55], [12, 81, 0.60]],
  [[2, 88, 0.58], [10, 85, 0.54]],
  [[0, 83, 0.68], [6, 86, 0.62], [12, 90, 0.64]],
  [[4, 88, 0.62], [10, 81, 0.50]],
  [[0, 90, 0.72], [6, 86, 0.58], [12, 83, 0.56]],
  [[2, 88, 0.66], [8, 93, 0.64], [14, 88, 0.52]],
  [[0, 90, 0.68], [8, 85, 0.58]],
  [[4, 86, 0.64], [10, 85, 0.54], [14, 81, 0.50]],
  [[0, 83, 0.62], [6, 86, 0.58], [12, 90, 0.60]],
  [[2, 88, 0.60], [10, 90, 0.62]],
  [[0, 93, 0.72], [6, 90, 0.62], [12, 86, 0.58]],
  [[4, 88, 0.64], [10, 85, 0.52]],
];

const BIOME_PATTERNS = {
  cobalt: [
    [0, 0, 3, 0.75], [3, 2, 2, 0.62], [6, 4, 4, 0.80], [10, 3, 2, 0.66], [12, 2, 4, 0.72],
  ],
  sakura: [
    [0, 0, 4, 0.82, true], [4, 2, 3, 0.70, false], [7, 4, 3, 0.86, true], [11, 3, 2, 0.65, false], [14, 1, 2, 0.72, false],
  ],
  mint: [
    [0, 0, 2, 0.82], [2, 2, 2, 0.66], [4, 3, 2, 0.78], [7, 4, 2, 0.85], [10, 2, 2, 0.74], [12, 3, 2, 0.78], [14, 1, 2, 0.68],
  ],
  starlight: [
    [0, 0, 4, 0.78], [3, 4, 3, 0.72], [6, 2, 3, 0.68], [9, 5, 3, 0.80], [12, 3, 4, 0.74],
  ],
};

// Anchor pitches for Karplus-Strong waveguide synthesis (max ±3 semitones pitch shift -> instant init!)
const HARP_ANCHORS = [50, 56, 62, 68, 74, 80, 86];
const KOTO_ANCHORS = [62, 68, 74, 80, 86];
const HARP_ARP_SEQ = [0, -1, 2, -1, 4, -1, 3, 2, 1, -1, 3, -1, 4, -1, 2, -1];

// Precomputed equal-power crossfade curves (sin² + cos² = 1 -> 0.0 dB legato bar transitions!)
function makeEqualPowerCurve(peak, isFadeIn, steps = 33) {
  const arr = new Float32Array(steps);
  const denom = steps - 1;
  for (let i = 0; i < steps; i++) {
    const u = i / denom;
    arr[i] = peak * (isFadeIn ? Math.sin(u * Math.PI * 0.5) : Math.cos(u * Math.PI * 0.5));
  }
  arr[0] = isFadeIn ? 0.0 : peak;
  arr[denom] = isFadeIn ? peak : 0.0;
  return arr;
}

const STRING_MAIN_IN = makeEqualPowerCurve(0.088, true);
const STRING_MAIN_OUT = makeEqualPowerCurve(0.088, false);
const STRING_PARTNER_IN = makeEqualPowerCurve(0.048, true);
const STRING_PARTNER_OUT = makeEqualPowerCurve(0.048, false);

const CHOIR_MAIN_IN = makeEqualPowerCurve(0.092, true);
const CHOIR_MAIN_OUT = makeEqualPowerCurve(0.092, false);
const CHOIR_PARTNER_IN = makeEqualPowerCurve(0.048, true);
const CHOIR_PARTNER_OUT = makeEqualPowerCurve(0.048, false);

const BRASS_MAIN_IN = makeEqualPowerCurve(0.082, true);
const BRASS_MAIN_OUT = makeEqualPowerCurve(0.082, false);
const BRASS_PARTNER_IN = makeEqualPowerCurve(0.042, true);
const BRASS_PARTNER_OUT = makeEqualPowerCurve(0.042, false);

function findNearestAnchor(anchors, midi) {
  let best = anchors[0];
  let bestDist = Math.abs(midi - best);
  for (let i = 1; i < anchors.length; i++) {
    const d = Math.abs(midi - anchors[i]);
    if (d < bestDist) {
      bestDist = d;
      best = anchors[i];
    }
  }
  return best;
}

/**
 * Removes residual DC offset and applies smooth cosine onset/tail fades so buffers start & end at exact 0.0.
 */
function polishOneShotBuffer(data, sr, fadeInMs = 2.0, fadeOutMs = 22.0) {
  const len = data.length;
  if (len < 8) return;

  // 1. Subtract mean DC offset
  let sum = 0;
  for (let i = 0; i < len; i++) sum += data[i];
  const mean = sum / len;
  if (Math.abs(mean) > 1e-6) {
    for (let i = 0; i < len; i++) data[i] -= mean;
  }

  // 2. Smooth raised-cosine onset and tail fade-out (guarantees exact 0.0 endpoints, zero clicks!)
  const fadeInLen = Math.min(Math.floor(len * 0.15), Math.max(8, Math.floor((sr * fadeInMs) / 1000)));
  const fadeOutLen = Math.min(Math.floor(len * 0.45), Math.max(16, Math.floor((sr * fadeOutMs) / 1000)));

  for (let i = 0; i < fadeInLen; i++) {
    const u = i / fadeInLen;
    data[i] *= 0.5 - 0.5 * Math.cos(u * Math.PI);
  }
  for (let i = 0; i < fadeOutLen; i++) {
    const u = i / fadeOutLen;
    data[len - 1 - i] *= 0.5 - 0.5 * Math.cos(u * Math.PI);
  }
  data[0] = 0;
  data[len - 1] = 0;
}

// =========================================================================
// PROCEDURAL BUFFER & WAVETABLE GENERATORS (FAST & SAMPLE-RATE INVARIANT)
// =========================================================================

/**
 * Generates a compact, RMS-calibrated stereo velvet-noise reverb impulse response.
 * Uses diffused soft early-reflection bursts (zero single-sample Dirac slapback clicks),
 * true exponential RT60 decay, and sample-rate-invariant air damping,
 * paired with `ConvolverNode.normalize = false` for consistent loudness across all browsers/DACs.
 */
function createReverbImpulse(ctx, durationSec = 1.45, targetEnergy = 0.42) {
  const sr = ctx.sampleRate;
  const len = Math.max(256, Math.floor(sr * durationSec));
  const buf = ctx.createBuffer(2, len, sr);
  let seed = (Math.floor(durationSec * 9973) + 1337) | 0;
  const INV_I32 = 4.656612873077393e-10;

  const fadeInLen = Math.max(32, Math.floor(sr * 0.012));
  const fadeOutLen = Math.max(64, Math.floor(sr * 0.06));
  const erClusterLen = Math.max(16, Math.floor(sr * 0.0032));

  for (let ch = 0; ch < 2; ch++) {
    const out = buf.getChannelData(ch);
    const preDelay = Math.min(len - 64, Math.floor(sr * (ch === 0 ? 0.014 : 0.021)));
    const erTimes = ch === 0 ? [0.018, 0.036, 0.059, 0.086] : [0.023, 0.044, 0.071, 0.098];

    // Diffused soft early reflections (filtered 3.2ms Hann bursts instead of harsh 1-sample Dirac clicks)
    const erAlpha = onePoleAlpha(2800, sr);
    for (let e = 0; e < erTimes.length; e++) {
      const start = Math.floor(erTimes[e] * sr);
      const gain = (0.14 - e * 0.024) * (e % 2 === 0 ? 1 : -1);
      let erLp = 0;
      for (let k = 0; k < erClusterLen && start + k < len; k++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
        const w = seed * INV_I32;
        erLp += erAlpha * (w - erLp);
        const win = Math.sin((k / erClusterLen) * Math.PI);
        out[start + k] += erLp * win * gain;
      }
    }

    const tailLen = Math.max(1, len - preDelay);
    const decayMul = Math.exp(-6.9078 / tailLen);
    const dcR = Math.exp((-2 * Math.PI * 30) / sr);
    let env = 1.0;
    let lp = 0;
    let alpha = onePoleAlpha(4200, sr);
    let dcIn = 0;
    let dcOut = 0;
    let energy = 0;

    for (let i = preDelay; i < len; i++) {
      const offset = i - preDelay;
      if ((offset & 63) === 0) {
        const progress = offset / tailLen;
        alpha = onePoleAlpha(4200 - progress * 2900, sr);
      }
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
      const white = seed * INV_I32;
      lp += alpha * (white - lp);
      const onset = offset < fadeInLen ? 0.5 - 0.5 * Math.cos((offset / fadeInLen) * Math.PI) : 1.0;
      const fade = i > len - fadeOutLen ? 0.5 - 0.5 * Math.cos(((len - 1 - i) / fadeOutLen) * Math.PI) : 1.0;
      const raw = (out[i] + lp * env * 0.45 * onset) * fade;
      dcOut = dcR * (dcOut + raw - dcIn);
      dcIn = raw;
      out[i] = dcOut;
      energy += dcOut * dcOut;
      env *= decayMul;
    }

    // Calibrate channel RMS energy so ConvolverNode(normalize=false) has identical gain at any SR
    const norm = targetEnergy / Math.max(0.001, Math.sqrt(energy));
    for (let i = 0; i < len; i++) {
      out[i] *= norm;
    }
    out[0] = 0;
    out[len - 1] = 0;
  }

  return buf;
}

/**
 * Sample-rate-invariant Karplus-Strong physical waveguide plucked string synthesizer.
 * Features Jaffe-Smith 1st-order allpass fractional-delay tuning (< 0.1 cent accuracy at any SR!),
 * 28 Hz DC blocking, and smooth raised-cosine onset/tail envelopes for 100% click-free plucks.
 */
function createKarplusStrongBuffer(
  ctx,
  freq,
  durationSec = 1.25,
  brightnessHz = 3600,
  pluckPos = 0.28,
  damping = 0.9964
) {
  const sr = ctx.sampleRate;
  const len = Math.max(512, Math.floor(sr * durationSec));
  const buf = ctx.createBuffer(1, len, sr);
  const out = buf.getChannelData(0);

  // Sample-rate-consistent waveguide lowpass weight & exact phase-delay compensation
  const prevWeight = clamp(0.45 * Math.min(1.05, 48000 / sr), 0.22, 0.48);
  const currWeight = 1.0 - prevWeight;
  const w0 = (2 * Math.PI * freq) / sr;
  const lpDelay =
    w0 > 1e-5
      ? -Math.atan2(-prevWeight * Math.sin(w0), currWeight + prevWeight * Math.cos(w0)) / w0
      : prevWeight;

  // Split remaining delay into integer ring length + 1st-order allpass fractional delay in [0.3, 1.3)
  const exactPeriod = sr / freq;
  const remDelay = Math.max(8.5, exactPeriod - lpDelay);
  const period = Math.max(8, Math.floor(remDelay - 0.3));
  const frac = clamp(remDelay - period, 0.2, 1.4);
  const apCoeff = (1.0 - frac) / (1.0 + frac);

  const ring = new Float32Array(period);

  let seed = (Math.floor(freq * 100) + Math.floor(pluckPos * 1000)) | 0;
  const INV_I32 = 4.656612873077393e-10;

  // Warm two-pass lowpass excitation so initial pluck is organic and never clicks
  const exAlpha = onePoleAlpha(brightnessHz, sr);
  let f1 = 0;
  let f2 = 0;
  for (let i = 0; i < period; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    const raw = seed * INV_I32;
    f1 += exAlpha * (raw - f1);
    f2 += exAlpha * (f1 - f2);
    ring[i] = f2;
  }

  const pickDelay = Math.max(1, Math.min(period - 1, Math.round(period * pluckPos)));
  const shaped = new Float32Array(period);
  let mean = 0;
  for (let i = 0; i < period; i++) {
    shaped[i] = ring[i] - ring[(i + pickDelay) % period] * 0.62;
    mean += shaped[i];
  }
  mean /= period;
  for (let i = 0; i < period; i++) ring[i] = (shaped[i] - mean) * 0.9;

  const bodyCoeff = 2 * Math.cos((2 * Math.PI * 195) / sr);
  const bodyR = Math.exp((-Math.PI * 26) / sr);
  const bodyR2 = bodyR * bodyR;
  const dcR = Math.exp((-2 * Math.PI * 28) / sr);
  const fadeInLen = Math.max(32, Math.floor(sr * 0.005));
  const fadeOutLen = Math.max(64, Math.floor(sr * 0.09));

  let ptr = 0;
  let prev = ring[period - 1];
  let apPrevIn = 0;
  let apPrevOut = 0;
  let body1 = 0;
  let body2 = 0;
  let dcIn = 0;
  let dcOut = 0;
  let peak = 0.001;

  for (let i = 0; i < len; i++) {
    const curr = ring[ptr];
    const lpVal = damping * (currWeight * curr + prevWeight * prev);
    prev = curr;

    // 1st-order allpass fractional delay for exact equal-tempered tuning
    const apOut = apCoeff * lpVal + apPrevIn - apCoeff * apPrevOut;
    apPrevIn = lpVal;
    apPrevOut = apOut;

    ring[ptr] = apOut;
    ptr++;
    if (ptr >= period) ptr = 0;

    const bOut = apOut * 0.048 + bodyCoeff * bodyR * body1 - bodyR2 * body2;
    body2 = body1;
    body1 = bOut;

    let env = 1.0;
    if (i < fadeInLen) {
      env = 0.5 - 0.5 * Math.cos((i / fadeInLen) * Math.PI);
    } else if (i > len - fadeOutLen) {
      env = 0.5 - 0.5 * Math.cos(((len - 1 - i) / fadeOutLen) * Math.PI);
    }

    const rawSample = (apOut + bOut * 0.20) * env;
    dcOut = dcR * (dcOut + rawSample - dcIn);
    dcIn = rawSample;

    out[i] = dcOut;
    const a = Math.abs(dcOut);
    if (a > peak) peak = a;
  }

  const norm = 0.74 / peak;
  for (let i = 0; i < len; i++) out[i] *= norm;
  out[0] = 0;
  out[len - 1] = 0;

  return buf;
}

/**
 * Sample-rate-invariant organic acoustic percussion samples rendered once at init.
 * Every buffer is DC-removed and smoothly cosine-faded to exact 0.0 at both endpoints (zero truncation clicks!).
 */
function createPercussionBuffers(ctx) {
  const sr = ctx.sampleRate;
  let seed = 7712;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // 1. Warm woody acoustic kick (340ms with full smooth tail fade to 0.0 — zero end-of-buffer pop!)
  const kickLen = Math.floor(sr * 0.34);
  const kickBuf = ctx.createBuffer(1, kickLen, sr);
  const kd = kickBuf.getChannelData(0);
  let phase = 0;
  for (let i = 0; i < kickLen; i++) {
    const t = i / sr;
    const freq = 48 + 84 * Math.exp(-t * 36);
    phase += (2 * Math.PI * freq) / sr;
    const atk = Math.min(1, t / 0.003);
    const body = Math.sin(phase) * Math.exp(-t * 10.5);
    const beater = Math.sin(2 * Math.PI * 1080 * t) * Math.exp(-t * 210) * 0.11;
    kd[i] = Math.tanh((body * 1.08 + beater) * 1.1) * 0.80 * atk;
  }
  polishOneShotBuffer(kd, sr, 2.5, 48.0);

  // 2. Soft brushed acoustic snare (band-limited warm brush + woody shell, zero harsh spike clicks)
  const snareLen = Math.floor(sr * 0.22);
  const snareBuf = ctx.createBuffer(1, snareLen, sr);
  const sd = snareBuf.getChannelData(0);
  const snareHiA = onePoleAlpha(3600, sr);
  const snareLoA = onePoleAlpha(860, sr);
  const snareSmoothA = onePoleAlpha(5200, sr);
  let bp1 = 0;
  let bp2 = 0;
  let sm = 0;
  for (let i = 0; i < snareLen; i++) {
    const t = i / sr;
    const white = rand() * 2 - 1;
    bp1 += snareHiA * (white - bp1);
    bp2 += snareLoA * (bp1 - bp2);
    const brush = (bp1 - bp2) * Math.min(1, t / 0.010) * Math.exp(-t * 22);
    const tone = Math.sin(2 * Math.PI * (196 - t * 82) * t) * Math.exp(-t * 34) * 0.34;
    const raw = (brush * 0.85 + tone) * 0.64;
    sm += snareSmoothA * (raw - sm);
    sd[i] = sm;
  }
  polishOneShotBuffer(sd, sr, 3.0, 32.0);

  // 3. Woody rim click / clave
  const rimLen = Math.floor(sr * 0.072);
  const rimBuf = ctx.createBuffer(1, rimLen, sr);
  const rd = rimBuf.getChannelData(0);
  const rimLpA = onePoleAlpha(3200, sr);
  let rimN = 0;
  for (let i = 0; i < rimLen; i++) {
    const t = i / sr;
    const env = Math.min(1, t / 0.003) * Math.exp(-t * 68);
    rimN += rimLpA * ((rand() * 2 - 1) - rimN);
    const s =
      Math.sin(2 * Math.PI * 860 * t) * 0.58 +
      Math.sin(2 * Math.PI * 1790 * t) * 0.26 +
      rimN * 0.14 * Math.exp(-t * 140);
    rd[i] = s * env * 0.62;
  }
  polishOneShotBuffer(rd, sr, 2.5, 16.0);

  // 4. Silky studio shaker (double-smoothed highpass/lowpass noise for zero digital grit)
  const shakerLen = Math.floor(sr * 0.095);
  const shakerBuf = ctx.createBuffer(1, shakerLen, sr);
  const sh = shakerBuf.getChannelData(0);
  const shHpA = Math.exp((-2 * Math.PI * 2800) / sr);
  const shLpA = onePoleAlpha(6200, sr);
  let hpIn = 0;
  let hpOut = 0;
  let lp1 = 0;
  let lp2 = 0;
  for (let i = 0; i < shakerLen; i++) {
    const t = i / sr;
    const white = rand() * 2 - 1;
    hpOut = shHpA * (hpOut + white - hpIn);
    hpIn = white;
    lp1 += shLpA * (hpOut - lp1);
    lp2 += shLpA * (lp1 - lp2);
    const env = Math.min(1, t / 0.014) * Math.exp(-t * 48);
    sh[i] = lp2 * env * 0.44;
  }
  polishOneShotBuffer(sh, sr, 4.0, 20.0);

  // 5. Crisp airy hi-hat / ride sparkle (smooth band-limited shimmer)
  const hatLen = Math.floor(sr * 0.12);
  const hatBuf = ctx.createBuffer(1, hatLen, sr);
  const hd = hatBuf.getChannelData(0);
  const hatHpA = Math.exp((-2 * Math.PI * 4400) / sr);
  const hatLpA = onePoleAlpha(7600, sr);
  let hIn = 0;
  let hOut = 0;
  let hLp1 = 0;
  let hLp2 = 0;
  for (let i = 0; i < hatLen; i++) {
    const t = i / sr;
    const white = rand() * 2 - 1;
    hOut = hatHpA * (hOut + white - hIn);
    hIn = white;
    hLp1 += hatLpA * (hOut - hLp1);
    hLp2 += hatLpA * (hLp1 - hLp2);
    const metal =
      Math.sin(2 * Math.PI * 3420 * t) * 0.14 +
      Math.sin(2 * Math.PI * 5180 * t) * 0.10 +
      Math.sin(2 * Math.PI * 6920 * t) * 0.06;
    const env = Math.min(1, t / 0.004) * Math.exp(-t * 42);
    hd[i] = (hLp2 * 0.62 + metal) * env * 0.36;
  }
  polishOneShotBuffer(hd, sr, 3.0, 24.0);

  return { kick: kickBuf, snare: snareBuf, rim: rimBuf, shaker: shakerBuf, hat: hatBuf };
}

/**
 * Rich custom PeriodicWaves — packs natural multi-partial timbres into single oscillators,
 * cutting audio-thread oscillator count in half while preserving warm organic character.
 */
function createCustomWaves(ctx) {
  const pianoReal = new Float32Array(12);
  const pianoImag = new Float32Array([0, 1.0, 0.34, 0.14, 0.05, 0.06, 0.02, 0.015, 0.008, 0.004, 0.002, 0.001]);
  const pianoWave = ctx.createPeriodicWave(pianoReal, pianoImag, { disableNormalization: false });

  const strLen = 14;
  const strReal = new Float32Array(strLen);
  const strImag = new Float32Array(strLen);
  for (let k = 1; k < strLen; k++) {
    strImag[k] = (1 / Math.pow(k, 1.25)) * (k % 2 === 0 ? 0.78 : 1.0);
  }
  const stringWave = ctx.createPeriodicWave(strReal, strImag, { disableNormalization: false });

  const brReal = new Float32Array(12);
  const brImag = new Float32Array([0, 1.0, 0.66, 0.44, 0.27, 0.15, 0.08, 0.045, 0.025, 0.014, 0.008, 0.004]);
  const brassWave = ctx.createPeriodicWave(brReal, brImag, { disableNormalization: false });

  const flReal = new Float32Array(8);
  const flImag = new Float32Array([0, 1.0, 0.24, 0.07, 0.025, 0.01, 0.004, 0.002]);
  const fluteWave = ctx.createPeriodicWave(flReal, flImag, { disableNormalization: false });

  const chLen = 16;
  const chReal = new Float32Array(chLen);
  const chImag = new Float32Array(chLen);
  for (let k = 1; k < chLen; k++) {
    chImag[k] = 1 / Math.pow(k, 0.94);
  }
  const choirWave = ctx.createPeriodicWave(chReal, chImag, { disableNormalization: false });

  // Warm upright/sub bass (blends pure sine fundamental + woody triangle body in 1 oscillator)
  const bassReal = new Float32Array(8);
  const bassImag = new Float32Array([0, 1.0, 0.28, 0.18, 0.06, 0.04, 0.015, 0.008]);
  const bassWave = ctx.createPeriodicWave(bassReal, bassImag, { disableNormalization: false });

  // Sparkling slipstream arp (crisp triangle body + glassy 2x overtone in 1 oscillator)
  const arpReal = new Float32Array(8);
  const arpImag = new Float32Array([0, 1.0, 0.42, 0.14, 0.06, 0.04, 0.015, 0.01]);
  const arpWave = ctx.createPeriodicWave(arpReal, arpImag, { disableNormalization: false });

  // Tropical marimba / steelpan (fundamental + warm 2x + characteristic 4x resonance in 1 oscillator)
  const marReal = new Float32Array(6);
  const marImag = new Float32Array([0, 1.0, 0.30, 0.05, 0.20, 0.02]);
  const marimbaWave = ctx.createPeriodicWave(marReal, marImag, { disableNormalization: false });

  // Crystalline sky celesta / glass bell (fundamental + 2x + 3x bell partials in 1 oscillator)
  const celReal = new Float32Array(6);
  const celImag = new Float32Array([0, 1.0, 0.34, 0.14, 0.03, 0.01]);
  const celestaWave = ctx.createPeriodicWave(celReal, celImag, { disableNormalization: false });

  return {
    pianoWave,
    stringWave,
    brassWave,
    fluteWave,
    choirWave,
    bassWave,
    arpWave,
    marimbaWave,
    celestaWave,
  };
}

/**
 * Creates a reusable fixed stereo pan rack so voices share panners with zero per-note allocations.
 */
function createPanRack(ctx, dest, positions) {
  const nodes = [];
  for (let i = 0; i < positions.length; i++) {
    const pos = positions[i];
    if (Math.abs(pos) < 0.01 || typeof ctx.createStereoPanner !== 'function') {
      nodes.push(dest);
    } else {
      const p = ctx.createStereoPanner();
      p.pan.value = pos;
      p.connect(dest);
      nodes.push(p);
    }
  }
  return { positions, nodes };
}

function pickPanNode(rack, panPos) {
  const posList = rack.positions;
  let bestIdx = 0;
  let bestDist = Math.abs(panPos - posList[0]);
  for (let i = 1; i < posList.length; i++) {
    const d = Math.abs(panPos - posList[i]);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return rack.nodes[bestIdx];
}

// =========================================================================
// MAIN MULTI-TRACK ADAPTIVE MUSIC ENGINE
// =========================================================================

export function createMusicEngine() {
  let ctx = null;
  let destination = null;
  let initialized = false;
  let disposed = false;
  let suspended = false;
  let disableTimerOpt = false;

  // Master music bus nodes
  let musicOutGain = null;
  let masterFilter = null;
  let warmthShelf = null;
  let airShelf = null;
  let compressor = null;
  let dryBus = null;

  // Single compact stereo hall ConvolverNode + lightweight stereo Cloud Shimmer bus
  let hallConvolver = null;
  let hallReturn = null;
  let cloudInput = null;
  let cloudFbL = null;
  let cloudFbR = null;
  let cloudReturn = null;

  // Fixed-time dotted-8th/8th ping-pong echo (zero Doppler warble!)
  let echoInput = null;
  let echoReturn = null;
  let breathNoiseBuf = null;

  // Shared permanent stem filters & formant banks (only static or smoothly-slid filters are shared!)
  let stringsFilter = null;
  let arpFilter = null;
  let choirF1 = null;
  let choirF2 = null;

  // Pre-rendered assets
  let waves = null;
  let percBuffers = null;
  const ksHarpCache = new Map();
  const ksKotoCache = new Map();

  // Separated per-stem buses (11 stems!)
  const stems = {};
  const manualMuted = {};
  const manualSolo = {};
  const stemLevels = {};
  const stemTargets = {};
  const stemActivity = {};
  const lastStemGainSent = {};
  for (const def of STEM_DEFS) {
    manualMuted[def.id] = false;
    manualSolo[def.id] = false;
    stemLevels[def.id] = 0;
    stemTargets[def.id] = 0;
    stemActivity[def.id] = 0;
    lastStemGainSent[def.id] = -1;
  }

  // Throttling & deadband caches for AudioParam updates (prevents 60–240Hz automation queue spam)
  let paramAccum = 0;
  const PARAM_UPDATE_INTERVAL = 0.04; // ~25 Hz
  let lastMasterCutoff = -1;
  let lastAirGain = -999;
  let lastHallReturn = -1;
  let lastCloudReturn = -1;
  let lastCloudFb = -1;
  let lastArpFilterHz = -1;
  let lastChoirF1Hz = -1;
  let lastChoirF2Hz = -1;

  // Priority-aware voice budgeting (generous headroom so core harmony/melody never starve!)
  let activeVoices = 0;
  let isOfflineScheduling = false;
  const MAX_ACTIVE_VOICES = 96;
  const ORNAMENT_VOICE_CAP = 76;

  // Pad wake-up & bar-timeline tracking so silent choir/brass wake cleanly on the actual playing bar
  let stringsPlayingUntil = 0;
  let choirPlayingUntil = 0;
  let brassPlayingUntil = 0;
  let currentBarEndTime = 0;
  const scheduledBars = []; // Tiny rolling queue of { bar, startTime, endTime }

  // Mixer settings (calibrated transparent glue + headroom below masterLimiter -> zero bus pumping!)
  let musicVolume = 0.88;
  const MUSIC_MAKEUP_GAIN = 1.62;
  let adaptiveEnabled = true;
  let auditionPreset = 'auto';
  let auditionOpenFilter = false;

  // Musical clock & lookahead scheduler (steady 108 BPM locked to echo/shimmer grid!)
  let schedulerTimer = null;
  let nextStepTime = 0;
  let globalStep = 0;
  let currentBar = 0;
  let currentBpm = 108;

  // Smoothed gameplay state (zero per-frame heap allocations)
  const smooth = {
    speedNorm: 0.15,
    cloudCalm: 0,
    inCloudBand: 0,
    skimThrill: 0,
    thermal: 0,
    thermalHeight: 0,
    energyHealth: 1,
    streak: 0,
    boost: 0,
    finalStretch: 0,
    waterSkim: 0,
    drumIntensity: 0,
    rollWhip: 0,
    clutchBloom: 0,
  };

  let currentMode = 'home';
  let currentBiome = 'cobalt';
  let currentMoodTag = 'COZY';
  let currentMoodAccent = 'cyan';
  let wasAboveClouds = false;
  let lastRingStreak = 0;
  let streakDecayTimer = 0;

  const snapshot = {
    moodTag: 'COZY',
    moodAccent: 'cyan',
    chordName: 'Dmaj9',
    bpm: 108,
    bar: 0,
    beat: 0,
    speedNorm: 0,
    cloudCalm: 0,
    biome: 'cobalt',
    biomeInstrument: BIOME_SOLOIST_LABELS.cobalt,
    adaptiveEnabled: true,
    auditionPreset: 'auto',
    musicVolume: 0.88,
    levels: stemLevels,
    activity: stemActivity,
    muted: manualMuted,
    solo: manualSolo,
  };

  function hasVoiceHeadroom(isOrnament = false) {
    if (isOfflineScheduling) return true;
    return activeVoices < (isOrnament ? ORNAMENT_VOICE_CAP : MAX_ACTIVE_VOICES);
  }

  function bindAutoDisconnect(source, nodeA, nodeB, nodeC) {
    if (!isOfflineScheduling) {
      activeVoices++;
    }
    const countVoice = !isOfflineScheduling;
    source.onended = () => {
      if (countVoice) activeVoices = Math.max(0, activeVoices - 1);
      try { source.disconnect(); } catch {}
      if (nodeA) {
        try { nodeA.disconnect(); } catch {}
      }
      if (nodeB) {
        try { nodeB.disconnect(); } catch {}
      }
      if (nodeC) {
        try { nodeC.disconnect(); } catch {}
      }
      source.onended = null;
    };
  }

  function getActiveBarIndex(nowTime) {
    if (scheduledBars.length === 0) return currentBar;
    // Prune expired bars while keeping the most recent active entry
    while (scheduledBars.length > 1 && scheduledBars[0].endTime <= nowTime) {
      scheduledBars.shift();
    }
    for (let i = 0; i < scheduledBars.length; i++) {
      const b = scheduledBars[i];
      if (nowTime >= b.startTime && nowTime < b.endTime) {
        return b.bar;
      }
    }
    return scheduledBars[0].bar;
  }

  function getActiveBarEntry(nowTime) {
    if (scheduledBars.length === 0) return null;
    while (scheduledBars.length > 1 && scheduledBars[0].endTime <= nowTime) {
      scheduledBars.shift();
    }
    for (let i = 0; i < scheduledBars.length; i++) {
      const b = scheduledBars[i];
      if (nowTime >= b.startTime && nowTime < b.endTime) return b;
    }
    return scheduledBars[0];
  }

  function getKsAnchor(cache, anchors, midi, isKoto) {
    const anchorMidi = findNearestAnchor(anchors, Math.round(midi));
    let buf = cache.get(anchorMidi);
    if (!buf && ctx) {
      const freq = midiToFreq(anchorMidi);
      buf = isKoto
        ? createKarplusStrongBuffer(ctx, freq, 1.15, 3600, 0.14, 0.9956)
        : createKarplusStrongBuffer(ctx, freq, 1.25, 3400, 0.28, 0.9964);
      cache.set(anchorMidi, buf);
    }
    return { buf, rate: Math.pow(2, (midi - anchorMidi) / 12) };
  }

  let warmTimer = null;

  function warmUpWaveguideAnchors(syncOnly = false) {
    // Generate central harp anchor synchronously (~1ms); stagger remaining harp + koto anchors across idle slices!
    getKsAnchor(ksHarpCache, HARP_ANCHORS, HARP_ANCHORS[2], false);
    if (syncOnly || typeof window === 'undefined') {
      for (let i = 0; i < HARP_ANCHORS.length; i++) {
        getKsAnchor(ksHarpCache, HARP_ANCHORS, HARP_ANCHORS[i], false);
      }
      for (let i = 0; i < KOTO_ANCHORS.length; i++) {
        getKsAnchor(ksKotoCache, KOTO_ANCHORS, KOTO_ANCHORS[i], true);
      }
      return;
    }
    const queue = [];
    for (let i = 0; i < HARP_ANCHORS.length; i++) {
      if (!ksHarpCache.has(HARP_ANCHORS[i])) queue.push({ cache: ksHarpCache, anchors: HARP_ANCHORS, midi: HARP_ANCHORS[i], isKoto: false });
    }
    for (let i = 0; i < KOTO_ANCHORS.length; i++) {
      if (!ksKotoCache.has(KOTO_ANCHORS[i])) queue.push({ cache: ksKotoCache, anchors: KOTO_ANCHORS, midi: KOTO_ANCHORS[i], isKoto: true });
    }
    let idx = 0;
    const stepWarm = () => {
      warmTimer = null;
      if (disposed || !ctx) return;
      if (idx < queue.length) {
        const item = queue[idx++];
        if (!item.cache.has(item.midi)) {
          getKsAnchor(item.cache, item.anchors, item.midi, item.isKoto);
        }
        if (idx < queue.length) {
          warmTimer = setTimeout(stepWarm, 32);
        }
      }
    };
    if (queue.length > 0) {
      warmTimer = setTimeout(stepWarm, 32);
    }
  }

  function startSchedulerTimer() {
    if (disableTimerOpt || disposed || suspended || !initialized || typeof window === 'undefined') return;
    if (schedulerTimer === null) {
      schedulerTimer = window.setInterval(runScheduler, 25);
    }
  }

  function stopSchedulerTimer() {
    if (schedulerTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(schedulerTimer);
      schedulerTimer = null;
    }
  }

  function resyncClock() {
    if (!ctx || !initialized) return;
    nextStepTime = ctx.currentTime + 0.06;
    stringsPlayingUntil = 0;
    choirPlayingUntil = 0;
    brassPlayingUntil = 0;
    currentBarEndTime = nextStepTime;
    scheduledBars.length = 0;
  }

  function setSuspended(isSuspended) {
    const next = Boolean(isSuspended);
    if (suspended === next) return;
    suspended = next;
    if (suspended) {
      stopSchedulerTimer();
    } else if (initialized && !disposed) {
      resyncClock();
      startSchedulerTimer();
    }
  }

  function init(audioCtx, destNode, opts = {}) {
    if (initialized || disposed || !audioCtx || !destNode) return;
    ctx = audioCtx;
    destination = destNode;
    disableTimerOpt = Boolean(opts.disableTimer);
    initialized = true;

    // 1. Master music channel strip: Dry/Wet -> Filter -> Warmth/Air EQ -> Transparent Glue Compressor -> Makeup -> Out
    musicOutGain = ctx.createGain();
    musicOutGain.gain.value = musicVolume * MUSIC_MAKEUP_GAIN;
    musicOutGain.connect(destination);

    compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -12;
    compressor.knee.value = 14;
    compressor.ratio.value = 2.0;
    compressor.attack.value = 0.020;
    compressor.release.value = 0.25;
    compressor.connect(musicOutGain);

    airShelf = ctx.createBiquadFilter();
    airShelf.type = 'highshelf';
    airShelf.frequency.value = safeFilterFreq(ctx, 7600);
    airShelf.gain.value = 1.0;
    airShelf.connect(compressor);

    warmthShelf = ctx.createBiquadFilter();
    warmthShelf.type = 'lowshelf';
    warmthShelf.frequency.value = safeFilterFreq(ctx, 130);
    warmthShelf.gain.value = 0.8;
    warmthShelf.connect(airShelf);

    masterFilter = ctx.createBiquadFilter();
    masterFilter.type = 'lowpass';
    masterFilter.frequency.value = safeFilterFreq(ctx, 15500);
    masterFilter.Q.value = 0.707;
    masterFilter.connect(warmthShelf);

    dryBus = ctx.createGain();
    dryBus.gain.value = 0.88;
    dryBus.connect(masterFilter);

    // 2. Single Compact RMS-Calibrated Stereo Hall Convolver (smooth diffused ERs, zero slapback clicks!)
    hallConvolver = ctx.createConvolver();
    hallConvolver.normalize = false;
    hallConvolver.buffer = createReverbImpulse(ctx, 1.45, 0.40);
    hallReturn = ctx.createGain();
    hallReturn.gain.value = 0.28;
    hallConvolver.connect(hallReturn);
    hallReturn.connect(masterFilter);

    // 3. Diffused Stereo Cloud Shimmer Bus (2-stage allpass diffusion -> gently damped tempo-friendly stereo delays -> hall)
    // Eliminates metallic comb ringing & off-grid slapback while creating a silky celestial halo above the clouds!
    cloudInput = ctx.createGain();
    const cloudHp = ctx.createBiquadFilter();
    cloudHp.type = 'highpass';
    cloudHp.frequency.value = safeFilterFreq(ctx, 310);

    const cloudDiff1 = ctx.createBiquadFilter();
    cloudDiff1.type = 'allpass';
    cloudDiff1.frequency.value = safeFilterFreq(ctx, 680);
    cloudDiff1.Q.value = 0.7;

    const cloudDiff2 = ctx.createBiquadFilter();
    cloudDiff2.type = 'allpass';
    cloudDiff2.frequency.value = safeFilterFreq(ctx, 1540);
    cloudDiff2.Q.value = 0.7;

    const cloudDelayL = ctx.createDelay(0.5);
    const cloudDelayR = ctx.createDelay(0.5);
    // Tempo-coherent 16th (0.1389s) and dotted-16th (0.2083s) at 108 BPM
    cloudDelayL.delayTime.value = 0.1389;
    cloudDelayR.delayTime.value = 0.2083;

    const cloudLpL = ctx.createBiquadFilter();
    cloudLpL.type = 'lowpass';
    cloudLpL.frequency.value = safeFilterFreq(ctx, 2600);
    const cloudLpR = ctx.createBiquadFilter();
    cloudLpR.type = 'lowpass';
    cloudLpR.frequency.value = safeFilterFreq(ctx, 2350);

    cloudFbL = ctx.createGain();
    cloudFbL.gain.value = 0.24;
    cloudFbR = ctx.createGain();
    cloudFbR.gain.value = 0.22;

    const hasPanner = typeof ctx.createStereoPanner === 'function';
    const cloudPanL = hasPanner ? ctx.createStereoPanner() : ctx.createGain();
    if (hasPanner) cloudPanL.pan.value = -0.58;
    const cloudPanR = hasPanner ? ctx.createStereoPanner() : ctx.createGain();
    if (hasPanner) cloudPanR.pan.value = 0.58;

    cloudReturn = ctx.createGain();
    cloudReturn.gain.value = 0.22;

    const cloudToHall = ctx.createGain();
    cloudToHall.gain.value = 0.52;

    cloudInput.connect(cloudHp);
    cloudHp.connect(cloudDiff1);
    cloudDiff1.connect(cloudDiff2);
    cloudDiff2.connect(cloudDelayL);
    cloudDiff2.connect(cloudDelayR);

    cloudDelayL.connect(cloudLpL);
    cloudLpL.connect(cloudPanL);
    cloudPanL.connect(cloudReturn);
    cloudLpL.connect(cloudFbL);
    cloudFbL.connect(cloudDelayR);

    cloudDelayR.connect(cloudLpR);
    cloudLpR.connect(cloudPanR);
    cloudPanR.connect(cloudReturn);
    cloudLpR.connect(cloudFbR);
    cloudFbR.connect(cloudDelayL);

    cloudReturn.connect(masterFilter);
    cloudReturn.connect(cloudToHall);
    cloudToHall.connect(hallConvolver);

    // 4. Fixed-Time Dotted-8th / 8th Stereo Ping-Pong Echo (locked tightly to 108 BPM — zero pitch warble or drift!)
    echoInput = ctx.createGain();
    const echoL = ctx.createDelay(1.0);
    const echoR = ctx.createDelay(1.0);
    echoL.delayTime.value = 0.4167;
    echoR.delayTime.value = 0.2778;

    const echoFilterL = ctx.createBiquadFilter();
    echoFilterL.type = 'lowpass';
    echoFilterL.frequency.value = safeFilterFreq(ctx, 2900);
    const echoFilterR = ctx.createBiquadFilter();
    echoFilterR.type = 'lowpass';
    echoFilterR.frequency.value = safeFilterFreq(ctx, 2500);

    const fbL = ctx.createGain();
    fbL.gain.value = 0.24;
    const fbR = ctx.createGain();
    fbR.gain.value = 0.22;

    const panL = hasPanner ? ctx.createStereoPanner() : ctx.createGain();
    if (hasPanner) panL.pan.value = -0.54;
    const panR = hasPanner ? ctx.createStereoPanner() : ctx.createGain();
    if (hasPanner) panR.pan.value = 0.54;

    echoReturn = ctx.createGain();
    echoReturn.gain.value = 0.24;

    echoInput.connect(echoL);
    echoL.connect(echoFilterL);
    echoFilterL.connect(panL);
    panL.connect(echoReturn);
    echoFilterL.connect(fbL);
    fbL.connect(echoR);

    echoR.connect(echoFilterR);
    echoFilterR.connect(panR);
    panR.connect(echoReturn);
    echoFilterR.connect(fbR);
    fbR.connect(echoL);

    echoReturn.connect(masterFilter);

    // 5. Breath noise buffer for expressive flute chiff (band-limited smooth white noise)
    const bLen = Math.max(128, Math.floor(ctx.sampleRate * 0.32));
    breathNoiseBuf = ctx.createBuffer(1, bLen, ctx.sampleRate);
    const bd = breathNoiseBuf.getChannelData(0);
    let bSeed = 19283 | 0;
    const bLpA = onePoleAlpha(6500, ctx.sampleRate);
    let bLp = 0;
    for (let i = 0; i < bLen; i++) {
      bSeed = (Math.imul(bSeed, 1664525) + 1013904223) | 0;
      const w = bSeed * 4.656612873077393e-10;
      bLp += bLpA * (w - bLp);
      bd[i] = bLp;
    }
    polishOneShotBuffer(bd, ctx.sampleRate, 3.0, 12.0);

    // 6. Pre-build custom PeriodicWaves, click-free percussion buffers, & staggered Harp + Koto anchors
    waves = createCustomWaves(ctx);
    percBuffers = createPercussionBuffers(ctx);
    warmUpWaveguideAnchors(disableTimerOpt);

    // 7. Create all 11 separated instrument stem channel strips (studio-balanced baseGains within cohesive ~8 dB pocket!)
    const sendSpecs = {
      strings: { dry: 0.76, hall: 0.40, cloud: 0.20, echo: 0.0,  baseGain: 0.62 },
      piano:   { dry: 0.86, hall: 0.30, cloud: 0.12, echo: 0.06, baseGain: 0.96 },
      harp:    { dry: 0.84, hall: 0.26, cloud: 0.10, echo: 0.18, baseGain: 0.96 },
      bass:    { dry: 1.00, hall: 0.04, cloud: 0.0,  echo: 0.0,  baseGain: 0.62 },
      drums:   { dry: 0.96, hall: 0.10, cloud: 0.0,  echo: 0.0,  baseGain: 0.68 },
      arp:     { dry: 0.78, hall: 0.18, cloud: 0.08, echo: 0.30, baseGain: 0.92 },
      brass:   { dry: 0.76, hall: 0.38, cloud: 0.12, echo: 0.0,  baseGain: 0.56 },
      flute:   { dry: 0.84, hall: 0.34, cloud: 0.16, echo: 0.16, baseGain: 0.86 },
      biome:   { dry: 0.84, hall: 0.26, cloud: 0.12, echo: 0.18, baseGain: 0.98 },
      choir:   { dry: 0.50, hall: 0.38, cloud: 0.56, echo: 0.0,  baseGain: 0.78 },
      celesta: { dry: 0.72, hall: 0.28, cloud: 0.44, echo: 0.26, baseGain: 0.86 },
    };

    for (const def of STEM_DEFS) {
      const sp = sendSpecs[def.id];
      const input = ctx.createGain();
      const gain = ctx.createGain();
      gain.gain.value = 0.0001;
      input.connect(gain);

      if (sp.dry > 0) {
        const g = ctx.createGain();
        g.gain.value = sp.dry;
        gain.connect(g);
        g.connect(dryBus);
      }
      if (sp.hall > 0) {
        const g = ctx.createGain();
        g.gain.value = sp.hall;
        gain.connect(g);
        g.connect(hallConvolver);
      }
      if (sp.cloud > 0) {
        const g = ctx.createGain();
        g.gain.value = sp.cloud;
        gain.connect(g);
        g.connect(cloudInput);
      }
      if (sp.echo > 0) {
        const g = ctx.createGain();
        g.gain.value = sp.echo;
        gain.connect(g);
        g.connect(echoInput);
      }

      stems[def.id] = {
        input,
        gain,
        baseGain: sp.baseGain,
        panRack: null,
      };
    }

    // Permanent shared stem filters (ONLY for static or smoothly-slid cutoffs; bass & brass use per-voice/per-bar filters!)
    stringsFilter = ctx.createBiquadFilter();
    stringsFilter.type = 'lowpass';
    stringsFilter.frequency.value = safeFilterFreq(ctx, 1180);
    stringsFilter.Q.value = 0.62;
    stringsFilter.connect(stems.strings.input);
    stems.strings.panRack = createPanRack(ctx, stringsFilter, [-0.56, -0.24, 0.24, 0.56]);

    const pianoFilter = ctx.createBiquadFilter();
    pianoFilter.type = 'lowpass';
    pianoFilter.frequency.value = safeFilterFreq(ctx, 2350);
    pianoFilter.Q.value = 0.55;
    pianoFilter.connect(stems.piano.input);
    stems.piano.panRack = createPanRack(ctx, pianoFilter, [-0.42, -0.21, 0, 0.21, 0.42]);

    const harpFilter = ctx.createBiquadFilter();
    harpFilter.type = 'lowpass';
    harpFilter.frequency.value = safeFilterFreq(ctx, 4200);
    harpFilter.connect(stems.harp.input);
    stems.harp.panRack = createPanRack(ctx, harpFilter, [-0.52, -0.26, 0, 0.26, 0.52]);

    stems.drums.panRack = createPanRack(ctx, stems.drums.input, [-0.36, -0.14, 0, 0.22, 0.36]);

    arpFilter = ctx.createBiquadFilter();
    arpFilter.type = 'lowpass';
    arpFilter.frequency.value = safeFilterFreq(ctx, 2700);
    arpFilter.Q.value = 0.9;
    arpFilter.connect(stems.arp.input);
    stems.arp.panRack = createPanRack(ctx, arpFilter, [-0.55, -0.28, 0, 0.28, 0.55]);

    stems.brass.panRack = createPanRack(ctx, stems.brass.input, [-0.48, -0.18, 0.18, 0.48]);

    const fluteFilter = ctx.createBiquadFilter();
    fluteFilter.type = 'lowpass';
    fluteFilter.frequency.value = safeFilterFreq(ctx, 3400);
    fluteFilter.connect(stems.flute.input);
    stems.flute.panRack = createPanRack(ctx, fluteFilter, [-0.14, 0.24]);

    stems.biome.panRack = createPanRack(ctx, stems.biome.input, [-0.26, 0.26]);

    // Permanent warm dual-formant vocal bank for Cloud Choir (smooth cloud-modulated cutoffs, ZERO bar-boundary snaps!)
    const choirBus = ctx.createGain();
    choirF1 = ctx.createBiquadFilter();
    choirF1.type = 'bandpass';
    choirF1.Q.value = 1.5;
    choirF1.frequency.value = safeFilterFreq(ctx, 530);

    choirF2 = ctx.createBiquadFilter();
    choirF2.type = 'bandpass';
    choirF2.Q.value = 1.8;
    choirF2.frequency.value = safeFilterFreq(ctx, 1120);

    const choirWarmLp = ctx.createBiquadFilter();
    choirWarmLp.type = 'lowpass';
    choirWarmLp.frequency.value = safeFilterFreq(ctx, 960);

    const f1Gain = ctx.createGain();
    f1Gain.gain.value = 0.58;
    const f2Gain = ctx.createGain();
    f2Gain.gain.value = 0.32;
    const warmGain = ctx.createGain();
    warmGain.gain.value = 0.38;

    choirBus.connect(choirF1);
    choirBus.connect(choirF2);
    choirBus.connect(choirWarmLp);
    choirF1.connect(f1Gain);
    choirF2.connect(f2Gain);
    choirWarmLp.connect(warmGain);
    f1Gain.connect(stems.choir.input);
    f2Gain.connect(stems.choir.input);
    warmGain.connect(stems.choir.input);
    stems.choir.panRack = createPanRack(ctx, choirBus, [-0.56, -0.24, 0.24, 0.56]);

    stems.celesta.panRack = createPanRack(ctx, stems.celesta.input, [-0.55, -0.28, 0, 0.28, 0.55]);

    nextStepTime = ctx.currentTime + 0.06;
    currentBarEndTime = nextStepTime;
    scheduledBars.length = 0;
    globalStep = 0;
    currentBar = 0;

    if (!suspended) {
      startSchedulerTimer();
    }
  }

  function hasAnySolo() {
    for (let i = 0; i < STEM_IDS.length; i++) {
      if (manualSolo[STEM_IDS[i]]) return true;
    }
    return false;
  }

  function isStemAudible(id) {
    if (manualMuted[id]) return false;
    if (hasAnySolo()) return Boolean(manualSolo[id]);
    return stemLevels[id] > 0.012 || stemTargets[id] > 0.012;
  }

  function shouldScheduleChoir() {
    if (manualMuted.choir) return false;
    if (hasAnySolo()) return Boolean(manualSolo.choir);
    return (
      stemLevels.choir > 0.012 ||
      stemTargets.choir > 0.012 ||
      smooth.cloudCalm > 0.02 ||
      smooth.thermal > 0.02 ||
      smooth.inCloudBand > 0.04
    );
  }

  function shouldScheduleBrass() {
    if (manualMuted.brass) return false;
    if (hasAnySolo()) return Boolean(manualSolo.brass);
    return (
      stemLevels.brass > 0.012 ||
      stemTargets.brass > 0.012 ||
      smooth.speedNorm > 0.54 ||
      smooth.boost > 0.02 ||
      smooth.finalStretch > 0.02
    );
  }

  // =========================================================================
  // INSTRUMENT VOICE RENDERERS (CLICK-FREE, AUTO-DISCONNECTING, VOICE-CAPPED)
  // =========================================================================

  function pulseActivity(id, amt = 1.0) {
    stemActivity[id] = Math.min(1.0, Math.max(stemActivity[id], amt));
  }

  // 1. HORIZON STRINGS — Stereo-split 4-voice legato ensemble (equal-power crossfade, ZERO beating, ZERO bar dip!)
  function playStringBar(chord, time, barDur) {
    if (manualMuted.strings || (hasAnySolo() && !manualSolo.strings)) return;
    if (!hasVoiceHeadroom(false)) return;

    const safeDur = Math.max(0.45, barDur);
    stringsPlayingUntil = Math.max(stringsPlayingUntil, time + safeDur);

    const brightness = safeFilterFreq(
      ctx,
      920 + smooth.speedNorm * 560 + smooth.cloudCalm * 640
    );
    stringsFilter.frequency.setTargetAtTime(brightness, time, 0.45);

    const notes = chord.pad;
    const xf = Math.min(0.26, safeDur * 0.42);
    const stopTime = time + safeDur + xf + 0.04;
    const rack = stems.strings.panRack.nodes;

    // Alternating L/R primary & opposite-side partner pan indices so no same-pitch pair sums in mono!
    const mainPanIdx = [0, 3, 1, 2];
    const partPanIdx = [3, 0, 2, 1];
    const detunePairs = [
      [-2.3, 1.9],
      [2.1, -1.8],
      [-1.9, 2.2],
      [2.4, -2.0],
    ];

    for (let i = 0; i < notes.length; i++) {
      const freq = midiToFreq(notes[i] + (smooth.cloudCalm > 0.72 && i === notes.length - 1 ? 12 : 0));
      const dp = detunePairs[i % detunePairs.length];

      // Primary voice on its own stereo position
      const mainEnv = ctx.createGain();
      mainEnv.gain.value = 0.0;
      mainEnv.gain.setValueCurveAtTime(STRING_MAIN_IN, time, xf);
      mainEnv.gain.setValueCurveAtTime(STRING_MAIN_OUT, time + safeDur, xf);
      mainEnv.connect(rack[mainPanIdx[i % 4]]);

      const oscA = ctx.createOscillator();
      oscA.setPeriodicWave(waves.stringWave);
      oscA.frequency.setValueAtTime(freq, time);
      oscA.detune.setValueAtTime(dp[0], time);
      oscA.connect(mainEnv);
      bindAutoDisconnect(oscA, mainEnv);
      oscA.start(time);
      oscA.stop(stopTime);

      // Opposite-side softer ensemble partner (creates wide orchestral chorus with ZERO sine-wave phase null!)
      if (hasVoiceHeadroom(true)) {
        const partEnv = ctx.createGain();
        partEnv.gain.value = 0.0;
        partEnv.gain.setValueCurveAtTime(STRING_PARTNER_IN, time, xf);
        partEnv.gain.setValueCurveAtTime(STRING_PARTNER_OUT, time + safeDur, xf);
        partEnv.connect(rack[partPanIdx[i % 4]]);

        const oscB = ctx.createOscillator();
        oscB.setPeriodicWave(waves.stringWave);
        oscB.frequency.setValueAtTime(freq, time);
        oscB.detune.setValueAtTime(dp[1], time);
        oscB.connect(partEnv);
        bindAutoDisconnect(oscB, partEnv);
        oscB.start(time);
        oscB.stop(stopTime);
      }
    }
    pulseActivity('strings', 0.85);
  }

  // 2. FELT / RHODES ELECTRIC PIANO — Warm tender harmonic wave + soft accent tine
  function playPianoNote(midi, time, durSec, vel = 0.7) {
    if (!isStemAudible('piano') || !hasVoiceHeadroom(false)) return;
    const safeDur = Math.max(0.18, durSec);
    const freq = midiToFreq(midi);
    const panDest = pickPanNode(stems.piano.panRack, clamp((midi - 62) * 0.025, -0.42, 0.42));

    const env = ctx.createGain();
    const peak = Math.max(0.0005, 0.185 * vel);
    const midTime = Math.min(0.32, safeDur * 0.45);
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.012);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * 0.44), time + midTime);
    env.gain.exponentialRampToValueAtTime(0.0004, time + safeDur);
    env.gain.linearRampToValueAtTime(0.0, time + safeDur + 0.02);
    env.connect(panDest);

    const osc = ctx.createOscillator();
    osc.setPeriodicWave(waves.pianoWave);
    osc.frequency.setValueAtTime(freq, time);
    osc.connect(env);
    bindAutoDisconnect(osc, env);
    osc.start(time);
    osc.stop(time + safeDur + 0.04);

    // Subtle bell tine transient on melodic/accent notes only
    if (vel >= 0.62 && hasVoiceHeadroom(true)) {
      const tine = ctx.createOscillator();
      const tineGain = ctx.createGain();
      tine.type = 'sine';
      tine.frequency.setValueAtTime(freq * 3.0, time);
      tineGain.gain.setValueAtTime(0.0001, time);
      tineGain.gain.linearRampToValueAtTime(0.026 * vel, time + 0.005);
      tineGain.gain.exponentialRampToValueAtTime(0.0004, time + 0.075);
      tineGain.gain.linearRampToValueAtTime(0.0, time + 0.088);
      tine.connect(tineGain);
      tineGain.connect(panDest);
      bindAutoDisconnect(tine, tineGain);
      tine.start(time);
      tine.stop(time + 0.10);
    }

    pulseActivity('piano', 0.45 + vel * 0.55);
  }

  // 3. ACOUSTIC HARP / GUITAR — Allpass-tuned Karplus-Strong physical waveguide pluck
  function playHarpPluck(midi, time, vel = 0.72, panPos = 0) {
    if (!isStemAudible('harp') || !hasVoiceHeadroom(false)) return;
    const { buf, rate } = getKsAnchor(ksHarpCache, HARP_ANCHORS, midi, false);
    if (!buf) return;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(rate, time);

    const maxPlay = Math.max(0.18, Math.min(1.14, buf.duration / rate - 0.015));
    const panDest = pickPanNode(stems.harp.panRack, clamp(panPos, -0.55, 0.55));
    const env = ctx.createGain();
    const peak = Math.max(0.0005, 0.34 * vel);
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0004, time + maxPlay);
    env.gain.linearRampToValueAtTime(0.0, time + maxPlay + 0.015);

    src.connect(env);
    env.connect(panDest);
    bindAutoDisconnect(src, env);
    src.start(time);
    src.stop(time + maxPlay + 0.03);

    pulseActivity('harp', 0.4 + vel * 0.6);
  }

  // 4. WARM UPRIGHT / SUB BASS — Single custom PeriodicWave + private per-note lowpass (ZERO shared-filter pops!)
  function playBassNote(midi, time, durSec, vel = 0.8) {
    if (!isStemAudible('bass') || !hasVoiceHeadroom(false)) return;
    const safeDur = Math.max(0.16, durSec);
    const freq = midiToFreq(midi);

    const openHz = safeFilterFreq(ctx, 480 + vel * 300 + smooth.skimThrill * 180);
    const closedHz = safeFilterFreq(ctx, 180);
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.Q.value = 0.85;
    filt.frequency.setValueAtTime(openHz, time);
    filt.frequency.exponentialRampToValueAtTime(closedHz, time + Math.min(0.18, safeDur * 0.55));
    filt.connect(stems.bass.input);

    const env = ctx.createGain();
    const peak = Math.max(0.0005, 0.25 * vel);
    const midTime = Math.min(0.16, safeDur * 0.45);
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.014);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * 0.58), time + midTime);
    env.gain.exponentialRampToValueAtTime(0.0004, time + safeDur);
    env.gain.linearRampToValueAtTime(0.0, time + safeDur + 0.018);
    env.connect(filt);

    const osc = ctx.createOscillator();
    osc.setPeriodicWave(waves.bassWave);
    osc.frequency.setValueAtTime(freq, time);
    osc.connect(env);
    bindAutoDisconnect(osc, env, filt);
    osc.start(time);
    osc.stop(time + safeDur + 0.04);

    pulseActivity('bass', 0.5 + vel * 0.5);
  }

  // 5. ORGANIC BREEZE DRUMS — Click-free cosine-polished acoustic hits through shared pan rack
  function playPercHit(kind, time, vel = 0.7, panPos = 0, pitchMul = 1.0) {
    const isOrnament = kind === 'shaker' || kind === 'hat';
    if (!isStemAudible('drums') || !percBuffers || !hasVoiceHeadroom(isOrnament)) return;
    const buf = percBuffers[kind];
    if (!buf) return;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(pitchMul, time);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.0001, vel * 0.44), time);

    const panDest = pickPanNode(stems.drums.panRack, clamp(panPos, -0.45, 0.45));
    src.connect(gain);
    gain.connect(panDest);
    bindAutoDisconnect(src, gain);
    src.start(time);

    pulseActivity('drums', 0.35 + vel * 0.65);
  }

  // 6. SKY FLUTE / OCARINA — Breathy woodwind with smooth sustain & delayed vibrato
  function playFluteNote(midi, time, durSec, vel = 0.78, isHarmony = false) {
    if (!isStemAudible('flute') || !hasVoiceHeadroom(isHarmony)) return;
    const safeDur = Math.max(0.14, durSec);
    const freq = midiToFreq(midi);
    const panDest = stems.flute.panRack.nodes[isHarmony ? 1 : 0];

    const env = ctx.createGain();
    const peak = Math.max(0.0005, (isHarmony ? 0.095 : 0.18) * vel);
    const attack = Math.min(0.075, safeDur * 0.22);
    const sustainEnd = Math.max(attack + 0.025, safeDur * 0.80);
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + attack);
    env.gain.linearRampToValueAtTime(peak * 0.88, time + sustainEnd);
    env.gain.exponentialRampToValueAtTime(0.0004, time + safeDur + 0.075);
    env.gain.linearRampToValueAtTime(0.0, time + safeDur + 0.095);
    env.connect(panDest);

    const osc = ctx.createOscillator();
    osc.setPeriodicWave(waves.fluteWave);
    osc.frequency.setValueAtTime(freq * 0.993, time);
    osc.frequency.exponentialRampToValueAtTime(freq, time + 0.042);

    if (safeDur > 0.42 && hasVoiceHeadroom(true)) {
      const vib = ctx.createOscillator();
      const vibGain = ctx.createGain();
      vib.type = 'sine';
      vib.frequency.value = 5.0;
      vibGain.gain.setValueAtTime(0.0, time);
      vibGain.gain.linearRampToValueAtTime(0.0, time + 0.16);
      vibGain.gain.linearRampToValueAtTime(freq * 0.0052, time + 0.42);
      vib.connect(vibGain);
      vibGain.connect(osc.frequency);
      bindAutoDisconnect(vib, vibGain);
      vib.start(time);
      vib.stop(time + safeDur + 0.10);
    }

    osc.connect(env);
    bindAutoDisconnect(osc, env);
    osc.start(time);
    osc.stop(time + safeDur + 0.12);

    if (!isHarmony && breathNoiseBuf && hasVoiceHeadroom(true)) {
      const chiff = ctx.createBufferSource();
      chiff.buffer = breathNoiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = safeFilterFreq(ctx, clamp(freq * 1.9, 900, 4400));
      bp.Q.value = 3.2;
      const cGain = ctx.createGain();
      cGain.gain.setValueAtTime(0.0001, time);
      cGain.gain.linearRampToValueAtTime(0.022 * vel, time + 0.018);
      cGain.gain.exponentialRampToValueAtTime(0.0004, time + 0.08);
      cGain.gain.linearRampToValueAtTime(0.0, time + 0.092);
      chiff.connect(bp);
      bp.connect(cGain);
      cGain.connect(panDest);
      bindAutoDisconnect(chiff, bp, cGain);
      chiff.start(time, Math.random() * 0.14, 0.10);
    }

    pulseActivity('flute', 0.45 + vel * 0.55);
  }

  // 7. SLIPSTREAM ARP — Sparkling stereo 16th-note plucks (calibrated level + smooth click-free release)
  function playArpNote(midi, time, vel = 0.7, stepIdx = 0) {
    if (!isStemAudible('arp') || !hasVoiceHeadroom(true)) return;
    const freq = midiToFreq(midi);
    const panDest = pickPanNode(stems.arp.panRack, Math.sin(stepIdx * 0.9) * 0.55);

    const env = ctx.createGain();
    const peak = Math.max(0.0005, 0.21 * vel);
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.007);
    env.gain.exponentialRampToValueAtTime(0.0004, time + 0.21);
    env.gain.linearRampToValueAtTime(0.0, time + 0.225);
    env.connect(panDest);

    const osc = ctx.createOscillator();
    osc.setPeriodicWave(waves.arpWave);
    osc.frequency.setValueAtTime(freq, time);
    osc.connect(env);
    bindAutoDisconnect(osc, env);
    osc.start(time);
    osc.stop(time + 0.245);

    pulseActivity('arp', 0.45 + vel * 0.55);
  }

  // 8. TAILWIND BRASS — Cohesive bar-long stereo-split French-horn chord with private per-bar filter (ZERO wah-wah pumping!)
  function playBrassSwell(chord, time, barDur) {
    if (!shouldScheduleBrass() || !hasVoiceHeadroom(false)) return;
    const safeDur = Math.max(0.45, barDur);
    brassPlayingUntil = Math.max(brassPlayingUntil, time + safeDur);

    const xf = Math.min(0.28, safeDur * 0.42);
    const stopTime = time + safeDur + xf + 0.04;

    // Private per-bar warm horn lowpass so consecutive overlapping bars NEVER snap each other's filter!
    const barLp = ctx.createBiquadFilter();
    barLp.type = 'lowpass';
    barLp.Q.value = 0.85;
    const peakCutoff = safeFilterFreq(ctx, 1650 + smooth.boost * 520);
    barLp.frequency.setValueAtTime(safeFilterFreq(ctx, 760), time);
    barLp.frequency.exponentialRampToValueAtTime(peakCutoff, time + Math.min(0.42, safeDur * 0.34));
    barLp.frequency.exponentialRampToValueAtTime(safeFilterFreq(ctx, 1280), time + safeDur);
    barLp.connect(stems.brass.input);

    const hasPanner = typeof ctx.createStereoPanner === 'function';
    const panL = hasPanner ? ctx.createStereoPanner() : ctx.createGain();
    if (hasPanner) panL.pan.value = -0.44;
    panL.connect(barLp);

    const panR = hasPanner ? ctx.createStereoPanner() : ctx.createGain();
    if (hasPanner) panR.pan.value = 0.44;
    panR.connect(barLp);

    const voices = [chord.bass + 12, chord.fifth + 12, chord.pad[2]];
    const detunePairs = [
      [-2.0, 1.7],
      [1.8, -2.1],
      [-1.6, 2.0],
    ];
    const primaryDests = [panL, panR, barLp];
    const partnerDests = [panR, panL, panR];

    for (let i = 0; i < voices.length; i++) {
      const freq = midiToFreq(voices[i]);
      const dp = detunePairs[i];

      const mainEnv = ctx.createGain();
      mainEnv.gain.value = 0.0;
      mainEnv.gain.setValueCurveAtTime(BRASS_MAIN_IN, time, xf);
      mainEnv.gain.setValueCurveAtTime(BRASS_MAIN_OUT, time + safeDur, xf);
      mainEnv.connect(primaryDests[i]);

      const osc1 = ctx.createOscillator();
      osc1.setPeriodicWave(waves.brassWave);
      osc1.frequency.setValueAtTime(freq, time);
      osc1.detune.setValueAtTime(dp[0], time);
      osc1.connect(mainEnv);
      // Disconnect shared per-bar filter & panners cleanly on the first voice's final stop (40ms after gain == 0)
      if (i === 0) {
        bindAutoDisconnect(osc1, mainEnv, barLp, panL);
      } else if (i === 1) {
        bindAutoDisconnect(osc1, mainEnv, panR);
      } else {
        bindAutoDisconnect(osc1, mainEnv);
      }
      osc1.start(time);
      osc1.stop(stopTime);

      if (hasVoiceHeadroom(true)) {
        const partEnv = ctx.createGain();
        partEnv.gain.value = 0.0;
        partEnv.gain.setValueCurveAtTime(BRASS_PARTNER_IN, time, xf);
        partEnv.gain.setValueCurveAtTime(BRASS_PARTNER_OUT, time + safeDur, xf);
        partEnv.connect(partnerDests[i]);

        const osc2 = ctx.createOscillator();
        osc2.setPeriodicWave(waves.brassWave);
        osc2.frequency.setValueAtTime(freq, time);
        osc2.detune.setValueAtTime(dp[1], time);
        osc2.connect(partEnv);
        bindAutoDisconnect(osc2, partEnv);
        osc2.start(time);
        osc2.stop(stopTime);
      }
    }

    pulseActivity('brass', 0.9);
  }

  // 9. BIOME SOLOIST — Morphs authentic instrument timbre per world (level-matched across all 4 biomes!)
  function playBiomeNote(biomeId, midi, time, durSec, vel = 0.74, graceBend = false) {
    if (!isStemAudible('biome') || !hasVoiceHeadroom(false)) return;
    const freq = midiToFreq(midi);

    if (biomeId === 'sakura') {
      const { buf, rate } = getKsAnchor(ksKotoCache, KOTO_ANCHORS, midi, true);
      if (!buf) return;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      if (graceBend) {
        src.playbackRate.setValueAtTime(rate * Math.pow(2, -2 / 12), time);
        src.playbackRate.exponentialRampToValueAtTime(rate, time + 0.055);
      } else {
        src.playbackRate.setValueAtTime(rate, time);
      }
      const maxPlay = Math.max(0.18, Math.min(1.06, buf.duration / rate - 0.015));
      const env = ctx.createGain();
      const peak = Math.max(0.0005, 0.42 * vel);
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(peak, time + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0004, time + maxPlay);
      env.gain.linearRampToValueAtTime(0.0, time + maxPlay + 0.015);
      src.connect(env);
      env.connect(stems.biome.panRack.nodes[1]);
      bindAutoDisconnect(src, env);
      src.start(time);
      src.stop(time + maxPlay + 0.03);
    } else if (biomeId === 'mint') {
      // Sunlit Tropical Wooden Marimba / Steelpan
      const env = ctx.createGain();
      const peak = Math.max(0.0005, 0.30 * vel);
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(peak, time + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0004, time + 0.33);
      env.gain.linearRampToValueAtTime(0.0, time + 0.345);
      env.connect(stems.biome.panRack.nodes[0]);

      const osc = ctx.createOscillator();
      osc.setPeriodicWave(waves.marimbaWave);
      osc.frequency.setValueAtTime(freq, time);
      osc.connect(env);
      bindAutoDisconnect(osc, env);
      osc.start(time);
      osc.stop(time + 0.365);
    } else if (biomeId === 'starlight') {
      // Cosmic Kalimba / Shimmering Nocturnal Synth Bell
      const panDest = stems.biome.panRack.nodes[1];
      const env = ctx.createGain();
      const peak = Math.max(0.0005, 0.26 * vel);
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(peak, time + 0.007);
      env.gain.exponentialRampToValueAtTime(0.0004, time + 0.62);
      env.gain.linearRampToValueAtTime(0.0, time + 0.64);
      env.connect(panDest);

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time);
      osc.connect(env);
      bindAutoDisconnect(osc, env);
      osc.start(time);
      osc.stop(time + 0.66);

      if (hasVoiceHeadroom(true)) {
        const tine = ctx.createOscillator();
        const tg = ctx.createGain();
        tine.type = 'sine';
        tine.frequency.setValueAtTime(freq * 2.92, time);
        tg.gain.setValueAtTime(0.0001, time);
        tg.gain.linearRampToValueAtTime(0.044 * vel, time + 0.005);
        tg.gain.exponentialRampToValueAtTime(0.0004, time + 0.15);
        tg.gain.linearRampToValueAtTime(0.0, time + 0.165);
        tine.connect(tg);
        tg.connect(panDest);
        bindAutoDisconnect(tine, tg);
        tine.start(time);
        tine.stop(time + 0.185);
      }
    } else {
      // Cobalt Meadow: Cheerful Folk Tin Whistle
      const d = Math.max(0.16, durSec);
      const env = ctx.createGain();
      const peak = Math.max(0.0005, 0.22 * vel);
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(peak, time + 0.022);
      env.gain.exponentialRampToValueAtTime(0.0004, time + d + 0.07);
      env.gain.linearRampToValueAtTime(0.0, time + d + 0.09);
      env.connect(stems.biome.panRack.nodes[1]);

      const osc = ctx.createOscillator();
      osc.setPeriodicWave(waves.fluteWave);
      osc.frequency.setValueAtTime(freq * 1.007, time);
      osc.frequency.exponentialRampToValueAtTime(freq, time + 0.024);
      osc.connect(env);
      bindAutoDisconnect(osc, env);
      osc.start(time);
      osc.stop(time + d + 0.11);
    }

    pulseActivity('biome', 0.45 + vel * 0.55);
  }

  // 10. CLOUD CHOIR — Ethereal stereo-split legato vocal pad (equal-power crossfade, ZERO beating, ZERO formant snaps!)
  function playCloudChoirBar(chord, time, barDur) {
    if (!shouldScheduleChoir() || !hasVoiceHeadroom(false)) return;
    const safeDur = Math.max(0.45, barDur);
    choirPlayingUntil = Math.max(choirPlayingUntil, time + safeDur);

    const choirNotes = [chord.pad[0] + 12, chord.pad[1] + 12, chord.pad[2] + 12];
    const xf = Math.min(0.34, safeDur * 0.42);
    const stopTime = time + safeDur + xf + 0.04;
    const rack = stems.choir.panRack.nodes;

    const mainPanIdx = [0, 3, 1];
    const partPanIdx = [3, 0, 2];
    const detunePairs = [
      [-2.5, 2.1],
      [2.3, -2.0],
      [-1.9, 2.4],
    ];

    for (let i = 0; i < choirNotes.length; i++) {
      const midi = choirNotes[i] > 78 ? choirNotes[i] - 12 : choirNotes[i];
      const freq = midiToFreq(midi);
      const dp = detunePairs[i];

      const mainEnv = ctx.createGain();
      mainEnv.gain.value = 0.0;
      mainEnv.gain.setValueCurveAtTime(CHOIR_MAIN_IN, time, xf);
      mainEnv.gain.setValueCurveAtTime(CHOIR_MAIN_OUT, time + safeDur, xf);
      mainEnv.connect(rack[mainPanIdx[i]]);

      const oscA = ctx.createOscillator();
      oscA.setPeriodicWave(waves.choirWave);
      oscA.frequency.setValueAtTime(freq, time);
      oscA.detune.setValueAtTime(dp[0], time);
      oscA.connect(mainEnv);
      bindAutoDisconnect(oscA, mainEnv);
      oscA.start(time);
      oscA.stop(stopTime);

      if (hasVoiceHeadroom(true)) {
        const partEnv = ctx.createGain();
        partEnv.gain.value = 0.0;
        partEnv.gain.setValueCurveAtTime(CHOIR_PARTNER_IN, time, xf);
        partEnv.gain.setValueCurveAtTime(CHOIR_PARTNER_OUT, time + safeDur, xf);
        partEnv.connect(rack[partPanIdx[i]]);

        const oscB = ctx.createOscillator();
        oscB.setPeriodicWave(waves.choirWave);
        oscB.frequency.setValueAtTime(freq, time);
        oscB.detune.setValueAtTime(dp[1], time);
        oscB.connect(partEnv);
        bindAutoDisconnect(oscB, partEnv);
        oscB.start(time);
        oscB.stop(stopTime);
      }
    }

    pulseActivity('choir', 0.92);
  }

  // 11. CLOUD CELESTA & GLASS HARP — Crystalline sky chimes
  function playCelestaNote(midi, time, vel = 0.68) {
    if (!isStemAudible('celesta') || !hasVoiceHeadroom(true)) return;
    const freq = midiToFreq(midi);
    const panDest = pickPanNode(
      stems.celesta.panRack,
      clamp((midi - 84) * 0.08 + (Math.random() - 0.5) * 0.2, -0.58, 0.58)
    );

    const env = ctx.createGain();
    const peak = Math.max(0.0005, 0.175 * vel);
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0004, time + 1.24);
    env.gain.linearRampToValueAtTime(0.0, time + 1.27);
    env.connect(panDest);

    const osc = ctx.createOscillator();
    osc.setPeriodicWave(waves.celestaWave);
    osc.frequency.setValueAtTime(freq, time);
    osc.connect(env);
    bindAutoDisconnect(osc, env);
    osc.start(time);
    osc.stop(time + 1.30);

    pulseActivity('celesta', 0.45 + vel * 0.55);
  }

  // =========================================================================
  // 16TH-NOTE MUSICAL PATTERN SEQUENCER
  // =========================================================================

  function scheduleStep(stepIndex, time) {
    const bar = Math.floor(stepIndex / 16) % CHORD_PROGRESSION.length;
    const step = stepIndex % 16;
    currentBar = bar;

    const chord = CHORD_PROGRESSION[bar];
    const stepDur = 60 / currentBpm / 4;
    const barDur = stepDur * 16;
    if (step === 0) {
      currentBarEndTime = time + barDur;
      scheduledBars.push({ bar, startTime: time, endTime: time + barDur });
      if (scheduledBars.length > 6) scheduledBars.shift();
    }

    const swing = step % 2 === 1 ? stepDur * 0.07 : 0;
    const t = time + swing;

    // --- 1. HORIZON STRINGS ---
    if (step === 0) {
      playStringBar(chord, time, barDur);
    }

    // --- 2. FELT PIANO ---
    if (step === 0) {
      const pNotes = chord.piano;
      for (let i = 0; i < pNotes.length; i++) {
        playPianoNote(
          pNotes[i],
          time + i * 0.024,
          barDur * 0.84,
          0.58 + (i === pNotes.length - 1 ? 0.14 : 0)
        );
      }
    } else if (step === 6 && (smooth.speedNorm > 0.12 || currentMode === 'home')) {
      playPianoNote(chord.piano[2], t, stepDur * 5.5, 0.48);
      playPianoNote(chord.piano[4], t + 0.018, stepDur * 5.5, 0.54);
    } else if (step === 8 && smooth.cloudCalm > 0.45) {
      playPianoNote(chord.piano[4] + 12, t, stepDur * 7.5, 0.46);
    } else if (step === 10) {
      playPianoNote(chord.piano[1], t, stepDur * 5.0, 0.46);
      playPianoNote(chord.piano[3], t + 0.018, stepDur * 5.0, 0.52);
    } else if (step === 14 && smooth.speedNorm > 0.35) {
      playPianoNote(chord.piano[4], t, stepDur * 3.0, 0.44);
    }

    // --- 3. ACOUSTIC HARP / GUITAR ---
    if (smooth.thermal > 0.2 && step % 2 === 0) {
      const riseIdx = (step / 2) % chord.arp.length;
      const climbOctave = step >= 8 || smooth.thermalHeight > 0.58 ? 12 : 0;
      const harpNote = Math.min(90, chord.arp[riseIdx] + climbOctave);
      playHarpPluck(
        harpNote,
        t,
        0.54 + smooth.thermal * 0.30,
        Math.sin(step * 0.7) * 0.5
      );
    } else {
      const idx = HARP_ARP_SEQ[step];
      if (idx >= 0) {
        const midi = chord.piano[idx % chord.piano.length];
        const baseVel = 0.44 + smooth.speedNorm * 0.24;
        const accent = step === 0 || step === 4 || step === 12 ? baseVel + 0.12 : baseVel;
        playHarpPluck(midi, t, accent, ((step % 4) - 1.5) * 0.22);
      }
    }

    // --- 4. WARM UPRIGHT / SUB BASS ---
    const fastGroove = smooth.speedNorm > 0.48 || smooth.skimThrill > 0.35 || smooth.boost > 0.25;
    if (step === 0) {
      playBassNote(chord.bass, time, stepDur * (fastGroove ? 5.5 : 7.5), 0.86);
    } else if (step === 6 && fastGroove) {
      playBassNote(chord.bass, t, stepDur * 2.4, 0.62);
    } else if (step === 8) {
      playBassNote(chord.fifth, time, stepDur * (fastGroove ? 4.5 : 7.0), 0.74);
    } else if (step === 12 && fastGroove) {
      playBassNote(chord.bass + 12, t, stepDur * 3.5, 0.66);
    } else if (step === 14 && (smooth.speedNorm > 0.65 || smooth.boost > 0.3)) {
      playBassNote(chord.fifth, t, stepDur * 2.0, 0.56);
    }

    // --- 5. ORGANIC BREEZE DRUMS ---
    const dInt = smooth.drumIntensity;
    if (dInt > 0.05) {
      if (step % 2 === 0) {
        const vel = step % 4 === 0 ? 0.56 : 0.36;
        playPercHit('shaker', t, vel * clamp(dInt * 1.35, 0.28, 1.0), step % 4 === 0 ? -0.32 : 0.32);
      } else if (dInt > 0.58) {
        playPercHit('shaker', t, 0.24 * dInt, ((step % 4) - 1.5) * 0.22);
      }

      if (step === 4 || step === 10 || (step === 14 && dInt > 0.45)) {
        playPercHit(
          'rim',
          t,
          (step === 4 ? 0.46 : 0.34) * clamp(dInt * 1.25, 0.24, 1.0),
          0.22,
          step === 14 ? 1.08 : 1.0
        );
      }

      if (dInt > 0.24) {
        const kScale = smoothstep(0.22, 0.56, dInt);
        if (step === 0 || (step === 10 && dInt > 0.40) || (step === 6 && dInt > 0.70)) {
          playPercHit('kick', time, (step === 0 ? 0.84 : 0.60) * kScale, 0);
        }
        if (step === 4 || step === 12) {
          playPercHit('snare', time, 0.60 * kScale, -0.08);
        } else if ((step === 7 || step === 15) && dInt > 0.58) {
          playPercHit('snare', t, 0.26 * kScale, -0.14, 1.05);
        }
      }

      if (dInt > 0.52) {
        const hScale = smoothstep(0.50, 0.84, dInt);
        if (step % 2 === 0 || (dInt > 0.78 && step % 4 === 3)) {
          playPercHit('hat', t, (step % 4 === 2 ? 0.52 : 0.34) * hScale, 0.36, step % 4 === 2 ? 0.96 : 1.04);
        }
      }
    }

    // --- 6. SKY FLUTE ---
    const barMelody = FLUTE_MELODY[bar];
    for (let i = 0; i < barMelody.length; i++) {
      const note = barMelody[i];
      if (note[0] === step) {
        playFluteNote(note[1], t, note[2] * stepDur, note[3], false);
        if (smooth.streak >= 0.5 || smooth.finalStretch > 0.35 || currentMode === 'victory') {
          playFluteNote(note[4], t + 0.015, note[2] * stepDur * 0.95, note[3] * 0.76, true);
        }
      }
    }

    // --- 7. SLIPSTREAM ARP ---
    const arpIdx = step % chord.arp.length;
    const playArpNow =
      step % 2 === 0 ||
      smooth.speedNorm > 0.64 ||
      smooth.boost > 0.25 ||
      smooth.streak > 0.6;
    if (playArpNow) {
      const accent = step % 4 === 0 ? 0.84 : step % 2 === 0 ? 0.66 : 0.50;
      const octaveLift = smooth.boost > 0.4 && step >= 8 ? 12 : 0;
      playArpNote(chord.arp[arpIdx] + octaveLift, t, accent, step);
    }

    // --- 8. TAILWIND BRASS (once per bar with equal-power legato crossfade — zero 2x/bar wah-wah pump!) ---
    if (step === 0) {
      playBrassSwell(chord, time, barDur);
    }

    // --- 9. BIOME SOLOIST ---
    const bPat = BIOME_PATTERNS[currentBiome] || BIOME_PATTERNS.cobalt;
    for (let i = 0; i < bPat.length; i++) {
      const item = bPat[i];
      if (item[0] === step) {
        const midi = chord.arp[item[1] % chord.arp.length];
        playBiomeNote(currentBiome, midi, t, item[2] * stepDur, item[3], Boolean(item[4]));
      }
    }

    // --- 10. CLOUD CHOIR ---
    if (step === 0) {
      playCloudChoirBar(chord, time, barDur);
    }

    // --- 11. CLOUD CELESTA & GLASS HARP ---
    const cMotif = CELESTA_MOTIFS[bar];
    for (let i = 0; i < cMotif.length; i++) {
      const cn = cMotif[i];
      if (cn[0] === step) {
        playCelestaNote(cn[1], t, cn[2]);
      }
    }
    if ((smooth.thermal > 0.35 || smooth.waterSkim > 0.45) && step % 4 === 2) {
      const extraNote = chord.chime[(step / 2 + bar) % chord.chime.length] + 12;
      playCelestaNote(extraNote, t, 0.46);
    }
  }

  function runScheduler() {
    if (!initialized || suspended || !ctx || ctx.state !== 'running') return;
    if (typeof document !== 'undefined' && document.hidden) return;

    const now = ctx.currentTime;
    const lookaheadSec = 0.26;
    const stepDur = 60 / currentBpm / 4;
    const totalSteps = CHORD_PROGRESSION.length * 16;

    // Only recover when genuinely behind currentTime (never skip future steps, and never drop bar-0 pads!)
    if (nextStepTime < now - 0.005) {
      const lag = now - nextStepTime;
      const prevStep = globalStep;
      const prevBarIdx = Math.floor(prevStep / 16) % CHORD_PROGRESSION.length;
      if (lag > 0.65) {
        // Large tab/frame stall: cleanly align to the next musical beat without skipping bar downbeat
        const stepsToNextBeat = (4 - (globalStep % 4)) % 4;
        globalStep = (globalStep + stepsToNextBeat) % totalSteps;
        nextStepTime = now + 0.03;
      } else {
        const skippedSteps = Math.max(1, Math.floor(lag / stepDur));
        globalStep = (globalStep + skippedSteps) % totalSteps;
        nextStepTime = now + 0.025;
      }
      const newBarIdx = Math.floor(globalStep / 16) % CHORD_PROGRESSION.length;
      const newStepInBar = globalStep % 16;
      const crossedBarStart = newBarIdx !== prevBarIdx || (prevStep % 16 === 0 && newStepInBar > 0);
      if (crossedBarStart && newStepInBar > 0) {
        // Guarantee sustained pads never go silent if a WebGL hitch caused step 0 to be skipped!
        const remDur = (16 - newStepInBar) * stepDur;
        const padStart = nextStepTime;
        const chord = CHORD_PROGRESSION[newBarIdx];
        currentBar = newBarIdx;
        currentBarEndTime = padStart + remDur;
        scheduledBars.push({ bar: newBarIdx, startTime: padStart, endTime: padStart + remDur });
        if (scheduledBars.length > 6) scheduledBars.shift();
        if (remDur > 0.35) {
          playStringBar(chord, padStart, remDur);
          if (shouldScheduleChoir()) playCloudChoirBar(chord, padStart, remDur);
          if (shouldScheduleBrass()) playBrassSwell(chord, padStart, remDur);
        }
      }
    }

    let safety = 0;
    while (nextStepTime < now + lookaheadSec && safety < 8) {
      scheduleStep(globalStep, nextStepTime);
      nextStepTime += stepDur;
      globalStep = (globalStep + 1) % totalSteps;
      safety++;
    }
  }

  // =========================================================================
  // LIVE ADAPTIVE STEM MIXING & SPECIAL MUSICAL CUES
  // =========================================================================

  function computeMoodLabel(mode, s) {
    if (auditionPreset !== 'auto') {
      const map = {
        cozy: ['COZY', 'cyan'],
        cruise: ['CRUISE', 'mint'],
        turbo: ['TURBO', 'pink'],
        clouds: ['CLOUDS', 'violet'],
      };
      const pair = map[auditionPreset] || ['AUTO', 'cyan'];
      currentMoodTag = pair[0];
      currentMoodAccent = pair[1];
      return;
    }

    if (mode === 'home') {
      currentMoodTag = 'COZY';
      currentMoodAccent = 'cyan';
    } else if (mode === 'victory') {
      currentMoodTag = 'VICTORY';
      currentMoodAccent = 'star';
    } else if (mode === 'dead') {
      currentMoodTag = 'HUSH';
      currentMoodAccent = 'violet';
    } else if (s.energyHealth < 0.15) {
      currentMoodTag = 'STALL';
      currentMoodAccent = 'pink';
    } else if (s.cloudCalm > 0.55) {
      currentMoodTag = 'CLOUDS';
      currentMoodAccent = 'violet';
    } else if (s.finalStretch > 0.42) {
      currentMoodTag = 'FINALE';
      currentMoodAccent = 'star';
    } else if (s.boost > 0.35 || s.speedNorm > 0.78) {
      currentMoodTag = 'TURBO';
      currentMoodAccent = 'pink';
    } else if (s.thermal > 0.28) {
      currentMoodTag = 'THERMAL';
      currentMoodAccent = 'cyan';
    } else if (s.skimThrill > 0.42) {
      currentMoodTag = s.waterSkim > 0.35 ? 'LAGOON' : 'SKIM';
      currentMoodAccent = 'mint';
    } else if (s.speedNorm > 0.45) {
      currentMoodTag = 'FAST';
      currentMoodAccent = 'star';
    } else if (s.speedNorm > 0.18) {
      currentMoodTag = 'CRUISE';
      currentMoodAccent = 'mint';
    } else {
      currentMoodTag = 'GLIDE';
      currentMoodAccent = 'cyan';
    }
  }

  function update(dt, state, overrideNow = null) {
    if (!initialized || !ctx || suspended) return;
    if (overrideNow === null && ctx.state !== 'running') return;

    const mode = state.mode || 'home';
    currentMode = mode;
    if (state.biomeId) currentBiome = state.biomeId;

    const incomingStreak = state.ringStreak || 0;
    if (incomingStreak > lastRingStreak) {
      streakDecayTimer = 9.5;
    }
    lastRingStreak = incomingStreak;
    if (streakDecayTimer > 0) {
      streakDecayTimer = Math.max(0, streakDecayTimer - dt);
    }
    const effectiveStreak = streakDecayTimer > 0 ? incomingStreak : 0;

    let rawSpeedNorm = clamp(((state.speed || 26) - 16) / 34, 0, 1);
    if (state.isBoosting) rawSpeedNorm = Math.min(1, rawSpeedNorm + 0.22);
    let rawCloudCalm = clamp(state.cloudFactor || 0, 0, 1);
    let rawInClouds = clamp(state.inCloudBand || 0, 0, 1);
    let rawSkim = state.isSkimming
      ? 1.0
      : mode === 'playing'
      ? smoothstep(7.2, 2.2, state.altitudeAboveGround ?? 20)
      : 0;
    let rawWaterSkim = rawSkim * (state.isOverWater ? 1.0 : 0.0);
    let rawThermal = mode === 'playing' ? clamp(state.thermalStrength || 0, 0, 1) : 0;
    let rawThermalHeight = mode === 'playing' ? clamp(state.thermalHeightRatio || 0, 0, 1) : 0;
    let rawEnergyHealth =
      mode !== 'playing'
        ? 1.0
        : state.isEnergyDepleted
        ? 0.0
        : smoothstep(0.04, 0.28, state.energy ?? 1.0);
    let rawBoost = mode === 'playing' && state.isBoosting ? 1.0 : 0.0;
    let rawFinalStretch =
      mode === 'playing' && state.isLevelMode
        ? smoothstep(0.72, 0.96, state.levelProgressRatio || 0)
        : 0.0;
    let rawStreak = mode === 'playing' ? clamp(effectiveStreak / 5, 0, 1) : 0;

    if (auditionPreset === 'cozy') {
      rawSpeedNorm = 0.12;
      rawCloudCalm = 0.0;
      rawSkim = 0;
      rawThermal = 0;
      rawBoost = 0;
      rawEnergyHealth = 1;
      rawFinalStretch = 0;
    } else if (auditionPreset === 'cruise') {
      rawSpeedNorm = 0.46;
      rawCloudCalm = 0.0;
      rawSkim = 0.2;
      rawThermal = 0;
      rawBoost = 0;
      rawEnergyHealth = 1;
    } else if (auditionPreset === 'turbo') {
      rawSpeedNorm = 0.96;
      rawCloudCalm = 0.0;
      rawSkim = 0.55;
      rawBoost = 0.85;
      rawStreak = 0.85;
      rawEnergyHealth = 1;
    } else if (auditionPreset === 'clouds') {
      rawSpeedNorm = 0.42;
      rawCloudCalm = 1.0;
      rawInClouds = 0.4;
      rawSkim = 0;
      rawBoost = 0;
      rawThermal = 0.35;
      rawEnergyHealth = 1;
    }

    // Calm, musical smoothing time constants (prevents pitch/speed wobbles from pumping stems up & down!)
    const spdRate = rawSpeedNorm > smooth.speedNorm ? 0.85 : 0.48;
    smooth.speedNorm += (rawSpeedNorm - smooth.speedNorm) * (1 - Math.exp(-spdRate * dt));
    smooth.cloudCalm += (rawCloudCalm - smooth.cloudCalm) * (1 - Math.exp(-0.95 * dt));
    smooth.inCloudBand += (rawInClouds - smooth.inCloudBand) * (1 - Math.exp(-1.15 * dt));
    smooth.skimThrill += (rawSkim - smooth.skimThrill) * (1 - Math.exp(-1.6 * dt));
    smooth.waterSkim += (rawWaterSkim - smooth.waterSkim) * (1 - Math.exp(-1.5 * dt));
    smooth.thermal += (rawThermal - smooth.thermal) * (1 - Math.exp(-1.8 * dt));
    smooth.thermalHeight += (rawThermalHeight - smooth.thermalHeight) * (1 - Math.exp(-1.6 * dt));
    smooth.energyHealth += (rawEnergyHealth - smooth.energyHealth) * (1 - Math.exp(-2.5 * dt));
    smooth.boost += (rawBoost - smooth.boost) * (1 - Math.exp(-2.6 * dt));
    smooth.finalStretch += (rawFinalStretch - smooth.finalStretch) * (1 - Math.exp(-1.1 * dt));
    smooth.streak += (rawStreak - smooth.streak) * (1 - Math.exp(-1.2 * dt));
    smooth.rollWhip = Math.max(0, smooth.rollWhip - dt * 2.2);
    smooth.clutchBloom = Math.max(0, smooth.clutchBloom - dt * 1.1);

    // Keep tempo locked firmly at 108 BPM so stereo ping-pong echo & shimmer delays always stay crisp on-grid!
    currentBpm = 108;

    const groundDrive = 1.0 - smooth.cloudCalm * 0.90;
    const eh = smooth.energyHealth;
    const isAuditioning = auditionPreset !== 'auto';

    if (!adaptiveEnabled && !isAuditioning) {
      for (let i = 0; i < STEM_IDS.length; i++) {
        stemTargets[STEM_IDS[i]] = 0.78;
      }
      smooth.drumIntensity = 0.78;
    } else if (mode === 'home' && !isAuditioning) {
      stemTargets.strings = 0.68;
      stemTargets.piano = 0.78;
      stemTargets.harp = 0.56;
      stemTargets.bass = 0.0;
      stemTargets.drums = 0.0;
      stemTargets.arp = 0.0;
      stemTargets.brass = 0.0;
      stemTargets.flute = 0.0;
      stemTargets.biome = 0.52;
      stemTargets.choir = 0.0;
      stemTargets.celesta = 0.36;
      smooth.drumIntensity = 0.0;
    } else if (mode === 'victory' && !isAuditioning) {
      stemTargets.strings = 0.78;
      stemTargets.piano = 0.76;
      stemTargets.harp = 0.72;
      stemTargets.bass = 0.48;
      stemTargets.drums = 0.38;
      stemTargets.arp = 0.44;
      stemTargets.brass = 0.42;
      stemTargets.flute = 0.78;
      stemTargets.biome = 0.58;
      stemTargets.choir = 0.52;
      stemTargets.celesta = 0.66;
      smooth.drumIntensity = 0.38;
    } else if (mode === 'dead' && !isAuditioning) {
      stemTargets.strings = 0.52;
      stemTargets.piano = 0.62;
      stemTargets.harp = 0.18;
      stemTargets.bass = 0.0;
      stemTargets.drums = 0.0;
      stemTargets.arp = 0.0;
      stemTargets.brass = 0.0;
      stemTargets.flute = 0.0;
      stemTargets.biome = 0.0;
      stemTargets.choir = 0.22;
      stemTargets.celesta = 0.18;
      smooth.drumIntensity = 0.0;
    } else {
      const sp = smooth.speedNorm;
      const cl = smooth.cloudCalm;

      // Stable cozy foundation with smooth, non-surging energy layering
      stemTargets.strings = clamp(0.62 + sp * 0.12 + cl * 0.22, 0, 1);
      stemTargets.piano = clamp(0.68 + (1 - sp) * 0.10 + cl * 0.18, 0, 1);
      stemTargets.harp = clamp(
        (0.42 + smoothstep(0.05, 0.65, sp) * 0.42 + smooth.thermal * 0.24) *
          (0.54 + 0.46 * (1 - cl)) *
          (0.35 + 0.65 * eh),
        0,
        1
      );

      stemTargets.bass = clamp(
        (0.36 + smoothstep(0.10, 0.68, sp) * 0.50 + smooth.skimThrill * 0.14 + smooth.boost * 0.12) *
          groundDrive *
          eh,
        0,
        1
      );

      const rawDrum = clamp(
        (0.24 +
          smoothstep(0.16, 0.72, sp) * 0.62 +
          smooth.skimThrill * 0.16 +
          smooth.boost * 0.16 +
          smooth.finalStretch * 0.14) *
          groundDrive *
          eh,
        0,
        1
      );
      stemTargets.drums = rawDrum;
      smooth.drumIntensity = rawDrum;

      stemTargets.arp = clamp(
        (smoothstep(0.38, 0.85, sp) * 0.74 +
          smooth.boost * 0.30 +
          smooth.streak * 0.20 +
          smooth.waterSkim * 0.22 +
          smooth.clutchBloom * 0.28) *
          groundDrive *
          eh,
        0,
        1
      );

      stemTargets.brass = clamp(
        (smoothstep(0.60, 0.94, sp) * 0.68 +
          smooth.boost * 0.38 +
          smooth.finalStretch * 0.48 +
          smooth.clutchBloom * 0.26) *
          groundDrive *
          eh,
        0,
        1
      );

      stemTargets.flute = clamp(
        (0.38 +
          smoothstep(0.18, 0.66, sp) * 0.48 +
          smooth.streak * 0.14 +
          smooth.finalStretch * 0.14) *
          (1.0 - cl * 0.30) *
          (0.35 + 0.65 * eh),
        0,
        1
      );

      stemTargets.biome = clamp(
        (0.46 + smoothstep(0.08, 0.62, sp) * 0.38 + smooth.waterSkim * 0.14) *
          (0.48 + 0.52 * (1 - cl * 0.58)) *
          (0.40 + 0.60 * eh),
        0,
        1
      );

      const thermalLiftBridge = smooth.thermal * (0.28 + smooth.thermalHeight * 0.38);
      stemTargets.choir = clamp(
        smoothstep(0.14, 0.84, cl) * 0.92 + thermalLiftBridge * 0.66 + smooth.inCloudBand * 0.16,
        0,
        1
      );
      stemTargets.celesta = clamp(
        smoothstep(0.06, 0.76, cl) * 0.94 +
          smooth.thermal * (0.38 + smooth.thermalHeight * 0.34) +
          smooth.waterSkim * 0.24 +
          smooth.inCloudBand * 0.22,
        0,
        1
      );
    }

    // Smooth cinematic stem faders (eliminates sudden track volume surging during gentle flight!)
    const anySolo = hasAnySolo();
    for (let i = 0; i < STEM_IDS.length; i++) {
      const id = STEM_IDS[i];
      let target = stemTargets[id];
      if (manualMuted[id]) {
        target = 0;
      } else if (anySolo) {
        target = manualSolo[id] ? Math.max(0.84, target) : 0;
      }
      const rate = target > stemLevels[id] ? 1.45 : 0.90;
      stemLevels[id] += (target - stemLevels[id]) * (1 - Math.exp(-rate * dt));
      stemActivity[id] = Math.max(0, stemActivity[id] - dt * 2.4);
    }

    // Detect crossing up into the peaceful Above-the-Clouds layer
    const nowAboveClouds = mode === 'playing' && smooth.cloudCalm > 0.64;
    if (nowAboveClouds && !wasAboveClouds && overrideNow === null) {
      triggerCloudBreachBloom();
    }
    wasAboveClouds = nowAboveClouds;

    computeMoodLabel(mode, smooth);

    // Throttle AudioParam automation writes to ~25 Hz with epsilon deadband
    paramAccum += dt;
    const shouldWriteParams = overrideNow !== null || paramAccum >= PARAM_UPDATE_INTERVAL;
    if (shouldWriteParams) {
      paramAccum = 0;
      const now = overrideNow !== null ? overrideNow : ctx.currentTime;

      // Instant mid-bar pad wake-up using the ACTUAL currently playing bar (not 0.26s lookahead!)
      if (overrideNow === null) {
        const activeEntry = getActiveBarEntry(now);
        const activeIdx = activeEntry ? activeEntry.bar : currentBar;
        const remBar = (activeEntry ? activeEntry.endTime : currentBarEndTime) - now;
        if (remBar > 0.50) {
          if (stemTargets.choir > 0.04 && shouldScheduleChoir() && now > choirPlayingUntil) {
            playCloudChoirBar(CHORD_PROGRESSION[activeIdx], now + 0.02, remBar - 0.03);
          }
          if (stemTargets.brass > 0.06 && shouldScheduleBrass() && now > brassPlayingUntil) {
            playBrassSwell(CHORD_PROGRESSION[activeIdx], now + 0.02, remBar - 0.03);
          }
        }
      }

      for (let i = 0; i < STEM_IDS.length; i++) {
        const id = STEM_IDS[i];
        const st = stems[id];
        const rawGain = stemLevels[id] * st.baseGain;
        const finalGain = rawGain < 0.0004 ? 0.0 : rawGain;
        if (Math.abs(finalGain - lastStemGainSent[id]) > 0.0012 || (finalGain === 0 && lastStemGainSent[id] !== 0)) {
          lastStemGainSent[id] = finalGain;
          st.gain.gain.setTargetAtTime(finalGain, now, 0.10);
        }
      }

      let targetCutoff = 15500;
      if (mode === 'paused' && !auditionOpenFilter && !isAuditioning) {
        targetCutoff = 760;
      } else if (mode === 'dead' && !isAuditioning) {
        targetCutoff = 1250;
      } else if (mode === 'playing' && !isAuditioning) {
        const stallCutoff = 850 + smooth.energyHealth * 14600;
        const cloudSilk = 15500 - smooth.cloudCalm * 3800;
        const rollDip = smooth.rollWhip * 2200;
        targetCutoff = clamp(Math.min(stallCutoff, cloudSilk) - rollDip, 720, 15500);
      }
      targetCutoff = safeFilterFreq(ctx, targetCutoff);
      if (Math.abs(targetCutoff - lastMasterCutoff) > 18) {
        lastMasterCutoff = targetCutoff;
        masterFilter.frequency.setTargetAtTime(targetCutoff, now, 0.14);
      }

      const targetAir = 0.9 + smooth.cloudCalm * 2.0 + smooth.boost * 0.9;
      if (Math.abs(targetAir - lastAirGain) > 0.05) {
        lastAirGain = targetAir;
        airShelf.gain.setTargetAtTime(targetAir, now, 0.22);
      }

      const targetCloudRet = 0.20 + smooth.cloudCalm * 0.24 + smooth.thermal * 0.12;
      if (Math.abs(targetCloudRet - lastCloudReturn) > 0.004) {
        lastCloudReturn = targetCloudRet;
        cloudReturn.gain.setTargetAtTime(targetCloudRet, now, 0.26);
      }

      const targetCloudFb = 0.22 + smooth.cloudCalm * 0.10 + smooth.thermal * 0.04;
      if (Math.abs(targetCloudFb - lastCloudFb) > 0.005) {
        lastCloudFb = targetCloudFb;
        cloudFbL.gain.setTargetAtTime(targetCloudFb, now, 0.28);
        cloudFbR.gain.setTargetAtTime(targetCloudFb * 0.93, now, 0.28);
      }

      const targetHallRet = 0.25 + smooth.cloudCalm * 0.10;
      if (Math.abs(targetHallRet - lastHallReturn) > 0.004) {
        lastHallReturn = targetHallRet;
        hallReturn.gain.setTargetAtTime(targetHallRet, now, 0.24);
      }

      const targetArpHz = safeFilterFreq(ctx, 2300 + smooth.boost * 1400 + smooth.streak * 750);
      if (Math.abs(targetArpHz - lastArpFilterHz) > 20) {
        lastArpFilterHz = targetArpHz;
        arpFilter.frequency.setTargetAtTime(targetArpHz, now, 0.14);
      }

      // Smooth cloud-altitude choir vowel warmth ("oo" -> warm "ah" high above clouds, ZERO bar-boundary snaps!)
      const targetF1 = safeFilterFreq(ctx, 510 + smooth.cloudCalm * 75);
      if (Math.abs(targetF1 - lastChoirF1Hz) > 6) {
        lastChoirF1Hz = targetF1;
        choirF1.frequency.setTargetAtTime(targetF1, now, 0.45);
      }
      const targetF2 = safeFilterFreq(ctx, 1080 + smooth.cloudCalm * 140);
      if (Math.abs(targetF2 - lastChoirF2Hz) > 8) {
        lastChoirF2Hz = targetF2;
        choirF2.frequency.setTargetAtTime(targetF2, now, 0.45);
      }
    }

    if (overrideNow === null) {
      runScheduler();
    }
  }

  function triggerCloudBreachBloom() {
    if (!initialized || suspended || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime + 0.02;
    const barIdx = getActiveBarIndex(now);
    const chord = CHORD_PROGRESSION[barIdx] || CHORD_PROGRESSION[0];
    const notes = [chord.chime[0] + 12, chord.chime[2] + 12, chord.chime[4] + 12, chord.chime[5] + 12];
    for (let i = 0; i < notes.length; i++) {
      playCelestaNote(notes[i], now + i * 0.09, 0.68 - i * 0.06);
    }
  }

  function triggerBarrelRollFlourish(dir = 1) {
    if (!initialized || suspended || !ctx || ctx.state !== 'running') return;
    smooth.rollWhip = 0.65;
    const now = ctx.currentTime + 0.015;
    const barIdx = getActiveBarIndex(now);
    const chord = CHORD_PROGRESSION[barIdx] || CHORD_PROGRESSION[0];
    const arp = chord.arp;
    for (let i = 0; i < 3; i++) {
      const idx = dir < 0 ? 2 - i : i;
      playHarpPluck(arp[idx] + 12, now + i * 0.048, 0.56, dir * (i - 1) * 0.35);
    }
    if (smooth.drumIntensity > 0.2) {
      playPercHit('rim', now, 0.46, -dir * 0.3, 1.06);
      playPercHit('shaker', now + 0.06, 0.40, dir * 0.35);
    }
  }

  function triggerClutchDropIn() {
    if (!initialized || suspended || !ctx || ctx.state !== 'running') return;
    smooth.clutchBloom = 1.0;
    const now = ctx.currentTime + 0.015;
    const barIdx = getActiveBarIndex(now);
    const chord = CHORD_PROGRESSION[barIdx] || CHORD_PROGRESSION[0];
    playPercHit('kick', now, 0.84, 0);
    playPercHit('hat', now, 0.60, 0.25, 0.95);
    playHarpPluck(chord.arp[0], now, 0.70, -0.3);
    playHarpPluck(chord.arp[2], now + 0.05, 0.70, 0.3);
    playHarpPluck(chord.arp[4], now + 0.1, 0.74, 0.0);
  }

  /**
   * Returns precomputed chord frequencies (Hz) for the actual playing bar — zero allocations per call!
   */
  function getActiveChordFrequencies() {
    const barIdx = ctx ? getActiveBarIndex(ctx.currentTime) : currentBar;
    const chord = CHORD_PROGRESSION[barIdx] || CHORD_PROGRESSION[0];
    return chord.chimeFreqs;
  }

  function getActiveChordName() {
    const barIdx = ctx ? getActiveBarIndex(ctx.currentTime) : currentBar;
    const chord = CHORD_PROGRESSION[barIdx] || CHORD_PROGRESSION[0];
    return chord.name;
  }

  function setMusicVolume(v) {
    musicVolume = clamp(Number(v) || 0, 0, 1);
    const scaled = musicVolume <= 0.0005 ? 0.0 : musicVolume * MUSIC_MAKEUP_GAIN;
    if (musicOutGain && ctx && ctx.state === 'running') {
      musicOutGain.gain.setTargetAtTime(scaled, ctx.currentTime, 0.06);
    } else if (musicOutGain) {
      musicOutGain.gain.value = scaled;
    }
  }

  function setAdaptiveEnabled(enabled) {
    adaptiveEnabled = Boolean(enabled);
    if (adaptiveEnabled) auditionPreset = 'auto';
  }

  function setAuditionPreset(preset) {
    const valid = ['auto', 'cozy', 'cruise', 'turbo', 'clouds'];
    auditionPreset = valid.includes(preset) ? preset : 'auto';
    auditionOpenFilter = auditionPreset !== 'auto';
  }

  function setAuditionOpenFilter(open) {
    auditionOpenFilter = Boolean(open);
  }

  function toggleStemMute(id) {
    if (!(id in manualMuted)) return false;
    manualMuted[id] = !manualMuted[id];
    if (manualMuted[id]) manualSolo[id] = false;
    return manualMuted[id];
  }

  function toggleStemSolo(id) {
    if (!(id in manualSolo)) return false;
    manualSolo[id] = !manualSolo[id];
    if (manualSolo[id]) manualMuted[id] = false;
    return manualSolo[id];
  }

  function resetMixerOverrides() {
    for (let i = 0; i < STEM_IDS.length; i++) {
      const id = STEM_IDS[i];
      manualMuted[id] = false;
      manualSolo[id] = false;
    }
    adaptiveEnabled = true;
    auditionPreset = 'auto';
  }

  function getSnapshot() {
    const barIdx = ctx ? getActiveBarIndex(ctx.currentTime) : currentBar;
    const chord = CHORD_PROGRESSION[barIdx] || CHORD_PROGRESSION[0];
    snapshot.moodTag = currentMoodTag;
    snapshot.moodAccent = currentMoodAccent;
    snapshot.chordName = chord.name;
    snapshot.bpm = Math.round(currentBpm);
    snapshot.bar = barIdx;
    snapshot.beat = Math.floor((globalStep % 16) / 4);
    snapshot.speedNorm = smooth.speedNorm;
    snapshot.cloudCalm = smooth.cloudCalm;
    snapshot.biome = currentBiome;
    snapshot.biomeInstrument = BIOME_SOLOIST_LABELS[currentBiome] || 'Folk Whistle';
    snapshot.adaptiveEnabled = adaptiveEnabled;
    snapshot.auditionPreset = auditionPreset;
    snapshot.musicVolume = musicVolume;
    return snapshot;
  }

  function dispose() {
    disposed = true;
    stopSchedulerTimer();
    if (warmTimer !== null) {
      clearTimeout(warmTimer);
      warmTimer = null;
    }
    try {
      if (musicOutGain) musicOutGain.disconnect();
    } catch {}
    scheduledBars.length = 0;
    ksHarpCache.clear();
    ksKotoCache.clear();
    initialized = false;
    ctx = null;
  }

  function scheduleOffline(totalSeconds, stateFn) {
    if (!initialized || !ctx) return;
    isOfflineScheduling = true;
    try {
      let t = 0.04;
      let stepIdx = 0;
      const dt = 0.05;
      let simTime = 0;
      while (simTime < totalSeconds) {
        const st = typeof stateFn === 'function' ? stateFn(simTime) : stateFn;
        update(dt, st, simTime);
        while (t <= simTime + dt && t < totalSeconds) {
          const stepDur = 60 / currentBpm / 4;
          scheduleStep(stepIdx, t);
          t += stepDur;
          stepIdx = (stepIdx + 1) % (CHORD_PROGRESSION.length * 16);
        }
        simTime += dt;
      }
    } finally {
      isOfflineScheduling = false;
    }
  }

  return {
    init,
    update,
    setSuspended,
    resyncClock,
    scheduleOffline,
    triggerBarrelRollFlourish,
    triggerClutchDropIn,
    triggerCloudBreachBloom,
    getActiveChordFrequencies,
    getActiveChordName,
    setMusicVolume,
    getMusicVolume: () => musicVolume,
    setAdaptiveEnabled,
    isAdaptiveEnabled: () => adaptiveEnabled,
    setAuditionPreset,
    getAuditionPreset: () => auditionPreset,
    setAuditionOpenFilter,
    toggleStemMute,
    toggleStemSolo,
    resetMixerOverrides,
    getSnapshot,
    dispose,
  };
}
