/**
 * Papertale Multi-Track Adaptive Music Engine (100% Procedural Web Audio — Zero External Assets)
 * ---------------------------------------------------------------------------------------------
 * Features 11 truly separated real-time instrument stems locked to a 16-bar (A/B) Dmaj9 score:
 *
 *  COZY BASE:
 *   1. strings  — Warm detuned horizon string ensemble (legato voice-led 4-voice pads)
 *   2. piano    — Felt / Rhodes electric piano (custom warm harmonic wave + hammer transient)
 *   3. harp     — Acoustic guitar / harp (Karplus-Strong physical waveguide plucked strings!)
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
 * Interactive multi-track mechanics:
 *  - Speed-reactive vertical layering + subtle dynamic tempo breathing (102–116 BPM)
 *  - Above-the-clouds peaceful transformation (calmer stems bloom, rhythmic drive hushes)
 *  - Chord-locked active harmony API so ring chimes harmonize with the live bar chord
 *  - Ring-streak harmonic richness (unlocks flute duet harmony & brighter arps)
 *  - Thermal updraft rising celesta/harp shimmer swell
 *  - Low-altitude & water-skim groove boost + liquid shimmer
 *  - Flight energy depletion low-pass stall drop & clutch ring drop-in bloom
 *  - Barrel roll stereo filter whip + syncopated flourish
 *  - Level Finish Gate final-stretch crescendo & resolved victory loop
 *  - Live per-stem mute/solo & audition presets for the Flight Deck Soundscape Mixer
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

/**
 * 16-bar (A/B) Studio Ghibli / Pilotwings-inspired progression in D Major.
 * Every chord uses warm 7th/9th/6th extensions fully consonant with Dmaj9 pentatonic chimes.
 */
export const CHORD_PROGRESSION = [
  // Section A — Sunlit Valley Glide (Bars 0–7)
  { name: 'Dmaj9',   bass: 38, fifth: 45, pad: [50, 57, 61, 64], piano: [50, 54, 57, 61, 64], arp: [62, 66, 69, 73, 76, 73, 69, 66], chime: [62, 66, 69, 73, 76, 78, 81] },
  { name: 'Dmaj9/F#',bass: 42, fifth: 45, pad: [54, 57, 61, 64], piano: [54, 57, 62, 64, 66], arp: [66, 69, 73, 74, 76, 74, 73, 69], chime: [66, 69, 73, 74, 76, 81, 86] },
  { name: 'Gmaj9',   bass: 43, fifth: 50, pad: [55, 59, 62, 66], piano: [55, 59, 62, 66, 69], arp: [67, 71, 74, 78, 81, 78, 74, 71], chime: [67, 71, 74, 78, 81, 83, 86] },
  { name: 'A6/9',    bass: 45, fifth: 52, pad: [57, 61, 64, 66], piano: [57, 61, 64, 66, 71], arp: [69, 71, 73, 76, 78, 76, 73, 71], chime: [69, 71, 73, 76, 78, 81, 85] },
  { name: 'Bm9',     bass: 47, fifth: 54, pad: [59, 62, 66, 73], piano: [59, 62, 66, 69, 73], arp: [71, 73, 74, 78, 81, 78, 74, 73], chime: [62, 66, 69, 71, 73, 78, 81] },
  { name: 'F#m7',    bass: 42, fifth: 49, pad: [54, 57, 61, 64], piano: [54, 57, 61, 64, 69], arp: [66, 69, 73, 76, 81, 76, 73, 69], chime: [66, 69, 73, 76, 78, 81, 85] },
  { name: 'Gmaj7',   bass: 43, fifth: 50, pad: [55, 59, 62, 66], piano: [55, 59, 62, 66, 71], arp: [67, 71, 74, 78, 83, 78, 74, 71], chime: [67, 71, 74, 78, 81, 83, 86] },
  { name: 'A13sus4', bass: 45, fifth: 52, pad: [57, 62, 64, 66], piano: [57, 62, 64, 66, 71], arp: [69, 74, 76, 78, 81, 76, 73, 69], chime: [69, 73, 74, 76, 78, 81, 86] },

  // Section B — Soaring Horizon Lift (Bars 8–15)
  { name: 'Gmaj9',   bass: 43, fifth: 50, pad: [55, 59, 62, 66], piano: [55, 59, 62, 66, 69], arp: [67, 71, 74, 78, 81, 83, 81, 78], chime: [67, 71, 74, 78, 81, 83, 86] },
  { name: 'A/G',     bass: 43, fifth: 52, pad: [55, 64, 69, 73], piano: [55, 61, 64, 69, 73], arp: [69, 73, 76, 81, 85, 81, 76, 73], chime: [69, 73, 76, 78, 81, 85, 88] },
  { name: 'F#m7',    bass: 42, fifth: 49, pad: [54, 57, 61, 64], piano: [54, 57, 61, 64, 69], arp: [66, 69, 73, 76, 81, 76, 73, 69], chime: [66, 69, 73, 76, 78, 81, 85] },
  { name: 'Bm9',     bass: 47, fifth: 54, pad: [59, 62, 66, 73], piano: [59, 62, 66, 69, 73], arp: [71, 74, 78, 81, 85, 81, 78, 74], chime: [62, 66, 69, 71, 73, 78, 81] },
  { name: 'Em9',     bass: 40, fifth: 47, pad: [52, 55, 59, 66], piano: [52, 55, 59, 62, 66], arp: [64, 67, 71, 74, 78, 74, 71, 67], chime: [64, 67, 71, 74, 78, 81, 83] },
  { name: 'F#m7',    bass: 42, fifth: 49, pad: [54, 57, 61, 64], piano: [54, 57, 61, 64, 69], arp: [66, 69, 73, 76, 81, 76, 73, 69], chime: [66, 69, 73, 76, 78, 81, 85] },
  { name: 'Gmaj9',   bass: 43, fifth: 50, pad: [55, 59, 62, 69], piano: [55, 59, 62, 66, 69], arp: [67, 71, 74, 78, 81, 83, 81, 78], chime: [67, 71, 74, 78, 81, 83, 86] },
  { name: 'Asus4',   bass: 45, fifth: 52, pad: [57, 62, 64, 69], piano: [57, 61, 64, 69, 73], arp: [69, 74, 76, 81, 76, 73, 71, 69], chime: [69, 73, 74, 76, 81, 85, 88] },
];

/**
 * Soaring 16-bar Sky Flute melody (step 0..15 inside each bar -> [midi, durationIn16ths, velocity, harmonyMidi]).
 * Lyric, open, memorable phrasing with breathing rests so it never crowds the ears.
 */
const FLUTE_MELODY = [
  // Section A
  [[0, 74, 6, 0.78, 69], [6, 76, 4, 0.74, 71], [10, 78, 6, 0.84, 73]],             // Bar 0: D5 -> E5 -> F#5
  [[0, 81, 8, 0.88, 76], [10, 78, 3, 0.72, 74], [13, 76, 3, 0.70, 73]],            // Bar 1: A5 -> F#5 -> E5
  [[0, 74, 6, 0.82, 71], [6, 71, 4, 0.72, 67], [10, 74, 6, 0.80, 69]],             // Bar 2: D5 -> B4 -> D5
  [[0, 76, 10, 0.86, 73], [12, 73, 4, 0.68, 69]],                                  // Bar 3: E5 -> C#5
  [[0, 74, 6, 0.80, 71], [6, 78, 4, 0.82, 74], [10, 81, 6, 0.88, 76]],             // Bar 4: D5 -> F#5 -> A5
  [[0, 78, 6, 0.80, 73], [8, 76, 4, 0.75, 73], [12, 73, 4, 0.72, 69]],             // Bar 5: F#5 -> E5 -> C#5
  [[0, 71, 6, 0.78, 67], [6, 74, 4, 0.80, 71], [10, 78, 6, 0.84, 74]],             // Bar 6: B4 -> D5 -> F#5
  [[0, 76, 12, 0.84, 71]],                                                         // Bar 7: E5 hold (breathe)

  // Section B — Higher soaring lift!
  [[0, 83, 6, 0.90, 78], [6, 81, 4, 0.82, 76], [10, 78, 6, 0.84, 74]],             // Bar 8: B5 -> A5 -> F#5
  [[0, 85, 8, 0.92, 81], [10, 81, 6, 0.80, 76]],                                   // Bar 9: C#6 -> A5
  [[0, 81, 6, 0.86, 76], [6, 78, 4, 0.78, 73], [10, 76, 6, 0.82, 73]],             // Bar 10: A5 -> F#5 -> E5
  [[0, 81, 10, 0.88, 74], [12, 78, 4, 0.74, 74]],                                  // Bar 11: A5 -> F#5
  [[0, 76, 6, 0.82, 71], [6, 78, 4, 0.84, 74], [10, 81, 6, 0.88, 76]],             // Bar 12: E5 -> F#5 -> A5
  [[0, 81, 6, 0.86, 76], [8, 83, 4, 0.86, 78], [12, 85, 4, 0.88, 81]],             // Bar 13: A5 -> B5 -> C#6
  [[0, 86, 10, 0.94, 81], [10, 83, 3, 0.80, 78], [13, 81, 3, 0.78, 76]],           // Bar 14: D6 peak! -> B5 -> A5
  [[0, 81, 12, 0.84, 76]],                                                         // Bar 15: A5 sunlit hold
];

/**
 * Delicate Above-the-Clouds Celesta / Glass Harp motifs (spacious, twinkling, serene).
 */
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

/**
 * Biome-specific rhythmic/melodic patterns (indices into chord.arp or explicit offsets).
 */
const BIOME_PATTERNS = {
  // Breezy Celtic folk whistle / mandolin ornaments
  cobalt: [
    [0, 0, 3, 0.75], [3, 2, 2, 0.62], [6, 4, 4, 0.80], [10, 3, 2, 0.66], [12, 2, 4, 0.72],
  ],
  // Delicate Japanese Koto pentatonic plucks with expressive grace bends
  sakura: [
    [0, 0, 4, 0.82, true], [4, 2, 3, 0.70, false], [7, 4, 3, 0.86, true], [11, 3, 2, 0.65, false], [14, 1, 2, 0.72, false],
  ],
  // Bouncy sunlit tropical marimba / steelpan syncopation
  mint: [
    [0, 0, 2, 0.82], [2, 2, 2, 0.66], [4, 3, 2, 0.78], [7, 4, 2, 0.85], [10, 2, 2, 0.74], [12, 3, 2, 0.78], [14, 1, 2, 0.68],
  ],
  // Dreamy nocturnal cosmic kalimba / glass arp
  starlight: [
    [0, 0, 4, 0.78], [3, 4, 3, 0.72], [6, 2, 3, 0.68], [9, 5, 3, 0.80], [12, 3, 4, 0.74],
  ],
};

// =========================================================================
// PROCEDURAL BUFFER & WAVETABLE GENERATORS (RUNS ONCE ON INIT)
// =========================================================================

/**
 * Generates a stereo velvet-noise algorithmic reverb impulse response.
 * Warm, lush, artifact-free stereo space with exponential high-frequency air damping.
 */
function createReverbImpulse(ctx, durationSec, decayPow, dampFreqNorm, stereoSpread = 1.0) {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * durationSec);
  const buf = ctx.createBuffer(2, len, sr);
  let seed = Math.floor(durationSec * 9973) + 1337;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let ch = 0; ch < 2; ch++) {
    const out = buf.getChannelData(ch);
    let lp = 0;
    const preDelay = Math.floor(sr * (ch === 0 ? 0.014 : 0.021));
    // Early reflections (4 warm room/sky bounces)
    const erTimes = ch === 0 ? [0.018, 0.037, 0.061, 0.089] : [0.023, 0.044, 0.072, 0.103];
    for (let e = 0; e < erTimes.length; e++) {
      const idx = Math.floor(erTimes[e] * sr);
      if (idx < len) out[idx] += (0.28 - e * 0.05) * (e % 2 === 0 ? 1 : -1);
    }

    // Velvet-smoothed late diffuse tail
    for (let i = preDelay; i < len; i++) {
      const t = (i - preDelay) / (len - preDelay);
      const env = Math.pow(1.0 - t, decayPow);
      const white = (rand() * 2 - 1) * (0.85 + 0.15 * stereoSpread);
      // Gradually increase HF damping as tail decays (just like a real hall / open sky)
      const alpha = clamp(dampFreqNorm * (1.0 - t * 0.65), 0.04, 0.65);
      lp += alpha * (white - lp);
      out[i] += lp * env * 0.42;
    }
  }
  return buf;
}

/**
 * Physical-modeling Karplus-Strong plucked string synthesizer into an AudioBuffer.
 * Produces warm acoustic nylon guitar/harp or crisp bridge-plucked Sakura koto tones!
 */
function createKarplusStrongBuffer(ctx, freq, durationSec = 1.65, brightness = 0.62, pluckPos = 0.28, damping = 0.9965) {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * durationSec);
  const buf = ctx.createBuffer(1, len, sr);
  const out = buf.getChannelData(0);

  const period = Math.max(8, Math.round(sr / freq));
  const ring = new Float32Array(period);

  // Deterministic excitation burst (soft noise + triangular pluck contour)
  let seed = Math.floor(freq * 100) + Math.floor(pluckPos * 1000);
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  let filt = 0;
  for (let i = 0; i < period; i++) {
    const raw = rand() * 2 - 1;
    filt = filt + brightness * (raw - filt);
    ring[i] = filt;
  }

  // Pluck-position comb filter (models where finger/pick plucks the string!)
  const pickDelay = Math.max(1, Math.min(period - 1, Math.round(period * pluckPos)));
  const shaped = new Float32Array(period);
  let mean = 0;
  for (let i = 0; i < period; i++) {
    shaped[i] = ring[i] - ring[(i + pickDelay) % period] * 0.65;
    mean += shaped[i];
  }
  mean /= period;
  for (let i = 0; i < period; i++) ring[i] = (shaped[i] - mean) * 0.9;

  // Waveguide delay loop with lowpass string damping & subtle body resonance
  let ptr = 0;
  let prev = ring[period - 1];
  let body1 = 0;
  let body2 = 0;
  const bodyCoeff = 2 * Math.cos((2 * Math.PI * 195) / sr);
  const bodyR = 0.985;

  let peak = 0.001;
  for (let i = 0; i < len; i++) {
    const curr = ring[ptr];
    const nextVal = damping * (0.52 * curr + 0.48 * prev);
    prev = curr;
    ring[ptr] = nextVal;
    ptr++;
    if (ptr >= period) ptr = 0;

    // Gentle acoustic soundboard body warmth
    const bOut = nextVal * 0.06 + bodyCoeff * bodyR * body1 - bodyR * bodyR * body2;
    body2 = body1;
    body1 = bOut;

    const fadeOut = i > len - 4000 ? (len - i) / 4000 : 1.0;
    const sample = (nextVal + bOut * 0.25) * fadeOut;
    out[i] = sample;
    const a = Math.abs(sample);
    if (a > peak) peak = a;
  }

  // Normalize cleanly
  const norm = 0.78 / peak;
  for (let i = 0; i < len; i++) out[i] *= norm;

  return buf;
}

/**
 * Pre-renders organic acoustic percussion samples once at init so drums sound warm,
 * studio-tight, and cost virtually zero CPU per hit!
 */
function createPercussionBuffers(ctx) {
  const sr = ctx.sampleRate;

  // 1. Warm woody acoustic kick
  const kickLen = Math.floor(sr * 0.34);
  const kickBuf = ctx.createBuffer(1, kickLen, sr);
  const kd = kickBuf.getChannelData(0);
  let phase = 0;
  for (let i = 0; i < kickLen; i++) {
    const t = i / sr;
    const freq = 46 + 88 * Math.exp(-t * 36);
    phase += (2 * Math.PI * freq) / sr;
    const body = Math.sin(phase) * Math.exp(-t * 9.2);
    const click = Math.sin(2 * Math.PI * 1300 * t) * Math.exp(-t * 230) * 0.16;
    kd[i] = Math.tanh((body * 1.15 + click) * 1.2) * 0.9;
  }

  // 2. Soft brushed acoustic snare
  const snareLen = Math.floor(sr * 0.22);
  const snareBuf = ctx.createBuffer(1, snareLen, sr);
  const sd = snareBuf.getChannelData(0);
  let seed = 7712;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  let bp1 = 0;
  let bp2 = 0;
  for (let i = 0; i < snareLen; i++) {
    const t = i / sr;
    const white = rand() * 2 - 1;
    // Simple gentle band-shaped brush noise
    bp1 += 0.38 * (white - bp1);
    bp2 += 0.10 * (bp1 - bp2);
    const brush = (bp1 - bp2) * Math.min(1, t / 0.008) * Math.exp(-t * 21);
    const tone = Math.sin(2 * Math.PI * (198 - t * 90) * t) * Math.exp(-t * 34) * 0.36;
    sd[i] = (brush * 0.95 + tone) * 0.72;
  }

  // 3. Woody rim click / clave
  const rimLen = Math.floor(sr * 0.065);
  const rimBuf = ctx.createBuffer(1, rimLen, sr);
  const rd = rimBuf.getChannelData(0);
  for (let i = 0; i < rimLen; i++) {
    const t = i / sr;
    const env = Math.min(1, t / 0.0018) * Math.exp(-t * 72);
    const s =
      Math.sin(2 * Math.PI * 860 * t) * 0.6 +
      Math.sin(2 * Math.PI * 1790 * t) * 0.32 +
      (rand() * 2 - 1) * 0.18 * Math.exp(-t * 140);
    rd[i] = s * env * 0.72;
  }

  // 4. Silky studio shaker
  const shakerLen = Math.floor(sr * 0.095);
  const shakerBuf = ctx.createBuffer(1, shakerLen, sr);
  const sh = shakerBuf.getChannelData(0);
  let hpPrev = 0;
  let lpPrev = 0;
  for (let i = 0; i < shakerLen; i++) {
    const t = i / sr;
    const white = rand() * 2 - 1;
    const hp = white - 0.82 * hpPrev;
    hpPrev = white;
    lpPrev += 0.52 * (hp - lpPrev);
    const env = Math.min(1, t / 0.012) * Math.exp(-t * 48);
    sh[i] = lpPrev * env * 0.45;
  }

  // 5. Crisp airy hi-hat / ride sparkle
  const hatLen = Math.floor(sr * 0.12);
  const hatBuf = ctx.createBuffer(1, hatLen, sr);
  const hd = hatBuf.getChannelData(0);
  let hPrev = 0;
  for (let i = 0; i < hatLen; i++) {
    const t = i / sr;
    const white = rand() * 2 - 1;
    const hp = white - 0.9 * hPrev;
    hPrev = white;
    const metal =
      Math.sin(2 * Math.PI * 3420 * t) * 0.18 +
      Math.sin(2 * Math.PI * 5180 * t) * 0.14 +
      Math.sin(2 * Math.PI * 7630 * t) * 0.11;
    const env = Math.min(1, t / 0.002) * Math.exp(-t * 42);
    hd[i] = (hp * 0.62 + metal) * env * 0.44;
  }

  return { kick: kickBuf, snare: snareBuf, rim: rimBuf, shaker: shakerBuf, hat: hatBuf };
}

/**
 * Builds rich custom PeriodicWaves so felt piano, warm strings, and horns sound organic.
 */
function createCustomWaves(ctx) {
  // Felt / Rhodes Electric Piano: warm fundamental, velvety 2nd/3rd, delicate bell 5th
  const pianoReal = new Float32Array(12);
  const pianoImag = new Float32Array([0, 1.0, 0.34, 0.14, 0.05, 0.06, 0.02, 0.015, 0.008, 0.004, 0.002, 0.001]);
  const pianoWave = ctx.createPeriodicWave(pianoReal, pianoImag, { disableNormalization: false });

  // Warm String Ensemble: gentle sawtooth roll-off with sweet even harmonics
  const strLen = 16;
  const strReal = new Float32Array(strLen);
  const strImag = new Float32Array(strLen);
  for (let k = 1; k < strLen; k++) {
    strImag[k] = (1 / Math.pow(k, 1.25)) * (k % 2 === 0 ? 0.78 : 1.0);
  }
  const stringWave = ctx.createPeriodicWave(strReal, strImag, { disableNormalization: false });

  // Heroic French Horn / Warm Brass
  const brLen = 14;
  const brReal = new Float32Array(brLen);
  const brImag = new Float32Array([0, 1.0, 0.68, 0.45, 0.28, 0.16, 0.09, 0.05, 0.03, 0.018, 0.01, 0.006, 0.003, 0.002]);
  const brassWave = ctx.createPeriodicWave(brReal, brImag, { disableNormalization: false });

  // Airy Flute body
  const flReal = new Float32Array(8);
  const flImag = new Float32Array([0, 1.0, 0.24, 0.07, 0.025, 0.01, 0.004, 0.002]);
  const fluteWave = ctx.createPeriodicWave(flReal, flImag, { disableNormalization: false });

  // Vocal Choir source (rich harmonic buzz sculpted by vowel formants)
  const chLen = 18;
  const chReal = new Float32Array(chLen);
  const chImag = new Float32Array(chLen);
  for (let k = 1; k < chLen; k++) {
    chImag[k] = 1 / Math.pow(k, 0.92);
  }
  const choirWave = ctx.createPeriodicWave(chReal, chImag, { disableNormalization: false });

  return { pianoWave, stringWave, brassWave, fluteWave, choirWave };
}

// =========================================================================
// MAIN MULTI-TRACK ADAPTIVE MUSIC ENGINE
// =========================================================================

export function createMusicEngine() {
  let ctx = null;
  let destination = null;
  let initialized = false;
  let disposed = false;

  // Master music bus nodes
  let musicOutGain = null;
  let masterFilter = null;
  let warmthShelf = null;
  let airShelf = null;
  let compressor = null;
  let dryBus = null;
  let hallConvolver = null;
  let hallReturn = null;
  let cloudConvolver = null;
  let cloudReturn = null;
  let echoL = null;
  let echoR = null;
  let echoInput = null;
  let echoReturn = null;
  let breathNoiseBuf = null;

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
  for (const def of STEM_DEFS) {
    manualMuted[def.id] = false;
    manualSolo[def.id] = false;
    stemLevels[def.id] = 0;
    stemTargets[def.id] = 0;
    stemActivity[def.id] = 0;
  }

  // Mixer settings
  let musicVolume = 0.88;
  let adaptiveEnabled = true;
  let auditionPreset = 'auto'; // 'auto' | 'cozy' | 'cruise' | 'turbo' | 'clouds'
  let auditionOpenFilter = false;

  // Musical clock & lookahead scheduler
  let schedulerTimer = null;
  let nextStepTime = 0;
  let globalStep = 0; // 16th-note counter
  let currentBar = 0; // 0..15
  let currentBpm = 108;

  // Smoothed gameplay state (reused every frame — zero allocations!)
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

  // Snapshot object reused for HUD & Mixer polling (zero per-frame heap allocation)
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

  function getKsBuffer(cache, midi, isKoto) {
    const key = Math.round(midi);
    let buf = cache.get(key);
    if (!buf && ctx) {
      const freq = midiToFreq(key);
      buf = isKoto
        ? createKarplusStrongBuffer(ctx, freq, 1.5, 0.82, 0.12, 0.9955)
        : createKarplusStrongBuffer(ctx, freq, 1.85, 0.56, 0.28, 0.9968);
      cache.set(key, buf);
    }
    return buf;
  }

  function warmUpKarplusBank() {
    // Pre-generate the most common Dmaj9 pitches so runtime playback is instant
    const harpPitches = [50, 52, 54, 55, 57, 59, 61, 62, 64, 66, 67, 69, 71, 73, 74, 76, 78, 81];
    for (let i = 0; i < harpPitches.length; i++) {
      getKsBuffer(ksHarpCache, harpPitches[i], false);
    }
    const kotoPitches = [62, 64, 66, 67, 69, 71, 73, 74, 76, 78, 81, 83];
    for (let i = 0; i < kotoPitches.length; i++) {
      getKsBuffer(ksKotoCache, kotoPitches[i], true);
    }
  }

  function init(audioCtx, destNode, opts = {}) {
    if (initialized || disposed || !audioCtx || !destNode) return;
    ctx = audioCtx;
    destination = destNode;
    initialized = true;

    // 1. Master music channel strip: Dry/Wet -> Filter -> Warmth/Air EQ -> Glue Compressor -> Out
    musicOutGain = ctx.createGain();
    musicOutGain.gain.value = musicVolume;
    musicOutGain.connect(destination);

    compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -13;
    compressor.knee.value = 18;
    compressor.ratio.value = 2.8;
    compressor.attack.value = 0.015;
    compressor.release.value = 0.22;
    compressor.connect(musicOutGain);

    airShelf = ctx.createBiquadFilter();
    airShelf.type = 'highshelf';
    airShelf.frequency.value = 8200;
    airShelf.gain.value = 1.6;
    airShelf.connect(compressor);

    warmthShelf = ctx.createBiquadFilter();
    warmthShelf.type = 'lowshelf';
    warmthShelf.frequency.value = 140;
    warmthShelf.gain.value = 2.2;
    warmthShelf.connect(airShelf);

    masterFilter = ctx.createBiquadFilter();
    masterFilter.type = 'lowpass';
    masterFilter.frequency.value = 16500;
    masterFilter.Q.value = 0.72;
    masterFilter.connect(warmthShelf);

    dryBus = ctx.createGain();
    dryBus.gain.value = 0.92;
    dryBus.connect(masterFilter);

    // 2. Stereo Warm Hall Convolution Reverb
    hallConvolver = ctx.createConvolver();
    hallConvolver.buffer = createReverbImpulse(ctx, 2.35, 2.6, 0.34, 1.0);
    hallReturn = ctx.createGain();
    hallReturn.gain.value = 0.36;
    hallConvolver.connect(hallReturn);
    hallReturn.connect(masterFilter);

    // 3. Stereo Celestial Shimmer Reverb (longer, airier — blooms above the clouds!)
    cloudConvolver = ctx.createConvolver();
    cloudConvolver.buffer = createReverbImpulse(ctx, 3.85, 2.1, 0.48, 1.15);
    const cloudRevHp = ctx.createBiquadFilter();
    cloudRevHp.type = 'highpass';
    cloudRevHp.frequency.value = 260;
    cloudReturn = ctx.createGain();
    cloudReturn.gain.value = 0.44;
    cloudConvolver.connect(cloudRevHp);
    cloudRevHp.connect(cloudReturn);
    cloudReturn.connect(masterFilter);

    // 4. Dotted-8th Stereo Ping-Pong Echo (synced to 108 BPM)
    echoInput = ctx.createGain();
    echoL = ctx.createDelay(1.0);
    echoR = ctx.createDelay(1.0);
    echoL.delayTime.value = 0.4167;
    echoR.delayTime.value = 0.2778;

    const echoFilterL = ctx.createBiquadFilter();
    echoFilterL.type = 'lowpass';
    echoFilterL.frequency.value = 3200;
    const echoFilterR = ctx.createBiquadFilter();
    echoFilterR.type = 'lowpass';
    echoFilterR.frequency.value = 2800;

    const fbL = ctx.createGain();
    fbL.gain.value = 0.30;
    const fbR = ctx.createGain();
    fbR.gain.value = 0.28;

    const panL = ctx.createStereoPanner();
    panL.pan.value = -0.58;
    const panR = ctx.createStereoPanner();
    panR.pan.value = 0.58;

    echoReturn = ctx.createGain();
    echoReturn.gain.value = 0.34;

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

    // 5. Breath noise buffer for expressive flute chiff
    const bLen = Math.floor(ctx.sampleRate * 0.4);
    breathNoiseBuf = ctx.createBuffer(1, bLen, ctx.sampleRate);
    const bd = breathNoiseBuf.getChannelData(0);
    for (let i = 0; i < bLen; i++) bd[i] = Math.random() * 2 - 1;

    // 6. Pre-build custom PeriodicWaves, organic percussion buffers, & Karplus-Strong string bank
    waves = createCustomWaves(ctx);
    percBuffers = createPercussionBuffers(ctx);
    warmUpKarplusBank();

    // 7. Create all 11 separated instrument stem channel strips!
    const sendSpecs = {
      strings: { dry: 0.72, hall: 0.54, cloud: 0.30, echo: 0.0,  baseGain: 0.58 },
      piano:   { dry: 0.84, hall: 0.38, cloud: 0.16, echo: 0.08, baseGain: 0.64 },
      harp:    { dry: 0.80, hall: 0.32, cloud: 0.14, echo: 0.24, baseGain: 0.52 },
      bass:    { dry: 1.00, hall: 0.06, cloud: 0.0,  echo: 0.0,  baseGain: 0.76 },
      drums:   { dry: 0.96, hall: 0.14, cloud: 0.0,  echo: 0.04, baseGain: 0.68 },
      arp:     { dry: 0.72, hall: 0.22, cloud: 0.10, echo: 0.44, baseGain: 0.38 },
      brass:   { dry: 0.72, hall: 0.54, cloud: 0.16, echo: 0.08, baseGain: 0.50 },
      flute:   { dry: 0.80, hall: 0.44, cloud: 0.24, echo: 0.22, baseGain: 0.72 },
      biome:   { dry: 0.80, hall: 0.34, cloud: 0.16, echo: 0.28, baseGain: 0.50 },
      choir:   { dry: 0.44, hall: 0.48, cloud: 0.86, echo: 0.0,  baseGain: 0.64 },
      celesta: { dry: 0.64, hall: 0.34, cloud: 0.78, echo: 0.48, baseGain: 0.66 },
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
        g.connect(cloudConvolver);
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
      };
    }

    nextStepTime = ctx.currentTime + 0.08;
    globalStep = 0;
    currentBar = 0;

    // Lookahead scheduler timer (keeps music smooth even when paused on Flight Deck!)
    if (!opts.disableTimer && typeof window !== 'undefined') {
      schedulerTimer = window.setInterval(runScheduler, 45);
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

  /**
   * Long bar-length pad stems (strings, choir, brass) stay warmed up across each bar
   * whenever not manually muted/excluded by solo so rising into clouds or hitting Boost
   * blooms instantaneously at any millisecond inside the bar!
   */
  function isPadStemReady(id) {
    if (manualMuted[id]) return false;
    if (hasAnySolo()) return Boolean(manualSolo[id]);
    return true;
  }

  // =========================================================================
  // INSTRUMENT VOICE RENDERERS (SCHEDULED WITH SAMPLE-ACCURATE `time`)
  // =========================================================================

  function pulseActivity(id, amt = 1.0) {
    stemActivity[id] = Math.min(1.0, Math.max(stemActivity[id], amt));
  }

  // 1. HORIZON STRINGS — Lush 4-voice stereo detuned string ensemble pad
  function playStringBar(chord, time, barDur) {
    if (!isPadStemReady('strings')) return;
    const bus = stems.strings.input;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const brightness = 760 + smooth.speedNorm * 650 + smooth.cloudCalm * 720;
    filter.frequency.setValueAtTime(brightness * 0.72, time);
    filter.frequency.linearRampToValueAtTime(brightness, time + barDur * 0.45);
    filter.frequency.linearRampToValueAtTime(brightness * 0.8, time + barDur + 0.7);
    filter.Q.value = 0.6;
    filter.connect(bus);

    const notes = chord.pad;
    for (let i = 0; i < notes.length; i++) {
      const freq = midiToFreq(notes[i] + (smooth.cloudCalm > 0.65 && i === notes.length - 1 ? 12 : 0));
      const pan = ctx.createStereoPanner();
      pan.pan.value = ((i / Math.max(1, notes.length - 1)) * 2 - 1) * 0.48;
      pan.connect(filter);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(0.115, time + 0.78);
      env.gain.setValueAtTime(0.105, time + barDur - 0.15);
      env.gain.exponentialRampToValueAtTime(0.0001, time + barDur + 0.85);
      env.connect(pan);

      // Pair of softly detuned string oscillators for warm ensemble chorus
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      oscA.setPeriodicWave(waves.stringWave);
      oscB.setPeriodicWave(waves.stringWave);
      oscA.frequency.setValueAtTime(freq, time);
      oscB.frequency.setValueAtTime(freq, time);
      oscA.detune.setValueAtTime(-5.5, time);
      oscB.detune.setValueAtTime(5.5, time);

      oscA.connect(env);
      oscB.connect(env);
      oscA.start(time);
      oscB.start(time);
      oscA.stop(time + barDur + 0.92);
      oscB.stop(time + barDur + 0.92);
    }
    pulseActivity('strings', 0.85);
  }

  // 2. FELT / RHODES ELECTRIC PIANO — Warm tender harmonic wave + soft hammer tine
  function playPianoNote(midi, time, durSec, vel = 0.7) {
    if (!isStemAudible('piano')) return;
    const freq = midiToFreq(midi);
    const bus = stems.piano.input;

    const pan = ctx.createStereoPanner();
    pan.pan.value = clamp((midi - 62) * 0.025, -0.45, 0.45);
    pan.connect(bus);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    const openFreq = 1250 + vel * 1450 + smooth.cloudCalm * 400;
    lp.frequency.setValueAtTime(openFreq, time);
    lp.frequency.exponentialRampToValueAtTime(680, time + Math.min(durSec, 1.4));
    lp.connect(pan);

    const env = ctx.createGain();
    const peak = 0.16 * vel;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.011);
    env.gain.exponentialRampToValueAtTime(peak * 0.36, time + 0.28);
    env.gain.exponentialRampToValueAtTime(0.0001, time + durSec);
    env.connect(lp);

    const osc = ctx.createOscillator();
    osc.setPeriodicWave(waves.pianoWave);
    osc.frequency.setValueAtTime(freq, time);
    osc.connect(env);
    osc.start(time);
    osc.stop(time + durSec + 0.06);

    // Delicate Rhodes bell tine attack transient
    const tine = ctx.createOscillator();
    const tineGain = ctx.createGain();
    tine.type = 'sine';
    tine.frequency.setValueAtTime(freq * 3.0, time);
    tineGain.gain.setValueAtTime(0.0001, time);
    tineGain.gain.linearRampToValueAtTime(0.028 * vel, time + 0.004);
    tineGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.075);
    tine.connect(tineGain);
    tineGain.connect(pan);
    tine.start(time);
    tine.stop(time + 0.09);

    pulseActivity('piano', 0.45 + vel * 0.55);
  }

  // 3. ACOUSTIC HARP / GUITAR — Real Karplus-Strong physical waveguide pluck!
  function playHarpPluck(midi, time, vel = 0.72, panPos = 0) {
    if (!isStemAudible('harp')) return;
    const buf = getKsBuffer(ksHarpCache, midi, false);
    if (!buf) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2600 + vel * 2400;

    const pan = ctx.createStereoPanner();
    pan.pan.value = clamp(panPos, -0.65, 0.65);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.28 * vel, time);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 1.55);

    src.connect(lp);
    lp.connect(env);
    env.connect(pan);
    pan.connect(stems.harp.input);
    src.start(time);
    src.stop(time + 1.6);

    pulseActivity('harp', 0.4 + vel * 0.6);
  }

  // 4. WARM UPRIGHT / SUB BASS — Woody plucked body + smooth warm low end
  function playBassNote(midi, time, durSec, vel = 0.8) {
    if (!isStemAudible('bass')) return;
    const freq = midiToFreq(midi);
    const bus = stems.bass.input;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(520 + vel * 380 + smooth.skimThrill * 240, time);
    lp.frequency.exponentialRampToValueAtTime(165, time + 0.18);
    lp.Q.value = 1.2;
    lp.connect(bus);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(0.32 * vel, time + 0.012);
    env.gain.exponentialRampToValueAtTime(0.18 * vel, time + 0.16);
    env.gain.exponentialRampToValueAtTime(0.0001, time + durSec);
    env.connect(lp);

    const oscSub = ctx.createOscillator();
    oscSub.type = 'sine';
    oscSub.frequency.setValueAtTime(freq, time);

    const oscBody = ctx.createOscillator();
    oscBody.type = 'triangle';
    oscBody.frequency.setValueAtTime(freq, time);
    const bodyGain = ctx.createGain();
    bodyGain.gain.value = 0.58;

    oscSub.connect(env);
    oscBody.connect(bodyGain);
    bodyGain.connect(env);

    oscSub.start(time);
    oscBody.start(time);
    oscSub.stop(time + durSec + 0.04);
    oscBody.stop(time + durSec + 0.04);

    pulseActivity('bass', 0.5 + vel * 0.5);
  }

  // 5. ORGANIC BREEZE DRUMS — Pre-rendered studio acoustic hits with dynamic velocity & pan
  function playPercHit(kind, time, vel = 0.7, panPos = 0, pitchMul = 1.0) {
    if (!isStemAudible('drums') || !percBuffers) return;
    const buf = percBuffers[kind];
    if (!buf) return;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(pitchMul, time);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vel * 0.52, time);

    const pan = ctx.createStereoPanner();
    pan.pan.value = clamp(panPos, -0.55, 0.55);

    src.connect(gain);
    gain.connect(pan);
    pan.connect(stems.drums.input);
    src.start(time);

    pulseActivity('drums', 0.35 + vel * 0.65);
  }

  // 6. SKY FLUTE / OCARINA — Breathy woodwind with airy chiff & delayed vibrato
  function playFluteNote(midi, time, durSec, vel = 0.78, isHarmony = false) {
    if (!isStemAudible('flute')) return;
    const freq = midiToFreq(midi);
    const bus = stems.flute.input;

    const pan = ctx.createStereoPanner();
    pan.pan.value = isHarmony ? 0.24 : -0.14;
    pan.connect(bus);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = isHarmony ? 2400 : 3400;
    lp.connect(pan);

    const env = ctx.createGain();
    const peak = (isHarmony ? 0.095 : 0.175) * vel;
    const attack = Math.min(0.085, durSec * 0.24);
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + attack);
    env.gain.setValueAtTime(peak * 0.88, time + Math.max(attack + 0.02, durSec * 0.78));
    env.gain.exponentialRampToValueAtTime(0.0001, time + durSec + 0.08);
    env.connect(lp);

    const osc = ctx.createOscillator();
    osc.setPeriodicWave(waves.fluteWave);
    // Subtle organic pitch scoop on attack
    osc.frequency.setValueAtTime(freq * 0.992, time);
    osc.frequency.exponentialRampToValueAtTime(freq, time + 0.045);

    // Delayed natural vibrato (blooms gently on longer sustained notes)
    if (durSec > 0.38) {
      const vib = ctx.createOscillator();
      const vibGain = ctx.createGain();
      vib.type = 'sine';
      vib.frequency.value = 5.1;
      vibGain.gain.setValueAtTime(0.0, time);
      vibGain.gain.linearRampToValueAtTime(0.0, time + 0.16);
      vibGain.gain.linearRampToValueAtTime(freq * 0.0062, time + 0.42);
      vib.connect(vibGain);
      vibGain.connect(osc.frequency);
      vib.start(time);
      vib.stop(time + durSec + 0.1);
    }

    osc.connect(env);
    osc.start(time);
    osc.stop(time + durSec + 0.12);

    // Subtle airy flute breath chiff at note onset
    if (!isHarmony && breathNoiseBuf) {
      const chiff = ctx.createBufferSource();
      chiff.buffer = breathNoiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = clamp(freq * 1.9, 900, 4800);
      bp.Q.value = 3.6;
      const cGain = ctx.createGain();
      cGain.gain.setValueAtTime(0.0001, time);
      cGain.gain.linearRampToValueAtTime(0.032 * vel, time + 0.016);
      cGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.085);
      chiff.connect(bp);
      bp.connect(cGain);
      cGain.connect(pan);
      chiff.start(time, Math.random() * 0.2, 0.1);
    }

    pulseActivity('flute', 0.45 + vel * 0.55);
  }

  // 7. SLIPSTREAM ARP — High-speed sparkling stereo ping-pong 16th-note plucks
  function playArpNote(midi, time, vel = 0.7, stepIdx = 0) {
    if (!isStemAudible('arp')) return;
    const freq = midiToFreq(midi);
    const bus = stems.arp.input;

    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.sin(stepIdx * 0.9) * 0.56;
    pan.connect(bus);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    const bright = 2600 + smooth.boost * 1800 + smooth.streak * 1100;
    lp.frequency.setValueAtTime(bright, time);
    lp.frequency.exponentialRampToValueAtTime(760, time + 0.16);
    lp.Q.value = 1.25;
    lp.connect(pan);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(0.145 * vel, time + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);
    env.connect(lp);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    osc.connect(env);

    const sparkle = ctx.createOscillator();
    const sGain = ctx.createGain();
    sparkle.type = 'sine';
    sparkle.frequency.setValueAtTime(freq * 2.0, time);
    sGain.gain.setValueAtTime(0.06 * vel, time);
    sGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.07);
    sparkle.connect(sGain);
    sGain.connect(pan);

    osc.start(time);
    sparkle.start(time);
    osc.stop(time + 0.25);
    sparkle.stop(time + 0.09);

    pulseActivity('arp', 0.45 + vel * 0.55);
  }

  // 8. TAILWIND BRASS — Triumphant warm French-horn / poly-brass fifth swells
  function playBrassSwell(chord, time, barDur) {
    if (!isPadStemReady('brass')) return;
    const bus = stems.brass.input;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, time);
    lp.frequency.exponentialRampToValueAtTime(2200 + smooth.boost * 900, time + 0.24);
    lp.frequency.exponentialRampToValueAtTime(1150, time + barDur * 0.85);
    lp.Q.value = 1.1;
    lp.connect(bus);

    // Heroic open fifth + octave voicing (root +12, fifth +12)
    const voices = [chord.bass + 12, chord.fifth + 12, chord.pad[2]];
    for (let i = 0; i < voices.length; i++) {
      const freq = midiToFreq(voices[i]);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(0.115, time + 0.22);
      env.gain.setValueAtTime(0.095, time + barDur * 0.7);
      env.gain.exponentialRampToValueAtTime(0.0001, time + barDur * 0.98);

      const pan = ctx.createStereoPanner();
      pan.pan.value = (i - 1) * 0.34;
      env.connect(pan);
      pan.connect(lp);

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.setPeriodicWave(waves.brassWave);
      osc2.setPeriodicWave(waves.brassWave);
      osc1.frequency.setValueAtTime(freq, time);
      osc2.frequency.setValueAtTime(freq, time);
      osc1.detune.setValueAtTime(-5, time);
      osc2.detune.setValueAtTime(5, time);

      osc1.connect(env);
      osc2.connect(env);
      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + barDur);
      osc2.stop(time + barDur);
    }

    pulseActivity('brass', 0.9);
  }

  // 9. BIOME SOLOIST — Morphs authentic instrument timbre per world!
  function playBiomeNote(biomeId, midi, time, durSec, vel = 0.74, graceBend = false) {
    if (!isStemAudible('biome')) return;
    const bus = stems.biome.input;
    const freq = midiToFreq(midi);

    if (biomeId === 'sakura') {
      // Karplus-Strong Japanese Koto with optional delicate pitch-bend grace note
      const buf = getKsBuffer(ksKotoCache, midi, true);
      if (!buf) return;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      if (graceBend) {
        src.playbackRate.setValueAtTime(Math.pow(2, -2 / 12), time);
        src.playbackRate.exponentialRampToValueAtTime(1.0, time + 0.055);
      }
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.30 * vel, time);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 1.35);
      const pan = ctx.createStereoPanner();
      pan.pan.value = 0.28;
      src.connect(env);
      env.connect(pan);
      pan.connect(bus);
      src.start(time);
      src.stop(time + 1.4);
    } else if (biomeId === 'mint') {
      // Sunlit Tropical Wooden Marimba + Steelpan harmonic ping
      const pan = ctx.createStereoPanner();
      pan.pan.value = -0.26;
      pan.connect(bus);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(0.20 * vel, time + 0.004);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.32);
      env.connect(pan);

      const osc1 = ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, time);
      osc1.connect(env);

      // Characteristic marimba 4x partial + steelpan 2x shimmer
      const osc2 = ctx.createOscillator();
      const g2 = ctx.createGain();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2.0, time);
      g2.gain.setValueAtTime(0.065 * vel, time);
      g2.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);
      osc2.connect(g2);
      g2.connect(pan);

      const osc4 = ctx.createOscillator();
      const g4 = ctx.createGain();
      osc4.type = 'sine';
      osc4.frequency.setValueAtTime(freq * 4.0, time);
      g4.gain.setValueAtTime(0.045 * vel, time);
      g4.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);
      osc4.connect(g4);
      g4.connect(pan);

      osc1.start(time);
      osc2.start(time);
      osc4.start(time);
      osc1.stop(time + 0.35);
      osc2.stop(time + 0.16);
      osc4.stop(time + 0.06);
    } else if (biomeId === 'starlight') {
      // Cosmic Kalimba / Shimmering Nocturnal Synth Bell
      const pan = ctx.createStereoPanner();
      pan.pan.value = 0.22;
      pan.connect(bus);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(0.16 * vel, time + 0.005);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.65);
      env.connect(pan);

      const osc1 = ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, time);
      osc1.connect(env);

      // Kalimba metallic tine overtone (~2.92x harmonic)
      const tine = ctx.createOscillator();
      const tg = ctx.createGain();
      tine.type = 'sine';
      tine.frequency.setValueAtTime(freq * 2.92, time);
      tg.gain.setValueAtTime(0.042 * vel, time);
      tg.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);
      tine.connect(tg);
      tg.connect(pan);

      osc1.start(time);
      tine.start(time);
      osc1.stop(time + 0.68);
      tine.stop(time + 0.18);
    } else {
      // Cobalt Meadow: Cheerful Folk Tin Whistle / Acoustic Mandolin accent
      const pan = ctx.createStereoPanner();
      pan.pan.value = 0.26;
      pan.connect(bus);

      const env = ctx.createGain();
      const d = Math.max(0.16, durSec);
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(0.125 * vel, time + 0.022);
      env.gain.exponentialRampToValueAtTime(0.0001, time + d + 0.08);
      env.connect(pan);

      const osc = ctx.createOscillator();
      osc.setPeriodicWave(waves.fluteWave);
      osc.frequency.setValueAtTime(freq * 1.01, time);
      osc.frequency.exponentialRampToValueAtTime(freq, time + 0.024);
      osc.connect(env);
      osc.start(time);
      osc.stop(time + d + 0.1);
    }

    pulseActivity('biome', 0.45 + vel * 0.55);
  }

  // 10. CLOUD CHOIR — Ethereal dual-formant vocal pad ("oo" -> "ah") for Above-the-Clouds serenity!
  function playCloudChoirBar(chord, time, barDur) {
    if (!isPadStemReady('choir')) return;
    const bus = stems.choir.input;

    // Parallel dual vowel formants ("oo" 480/960Hz gently blooming toward "ah" 700/1320Hz)
    // plus a soft fundamental warmth path so every soprano note sings clearly!
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.Q.value = 2.6;
    f1.frequency.setValueAtTime(480, time);
    f1.frequency.linearRampToValueAtTime(700, time + barDur * 0.55);
    f1.frequency.linearRampToValueAtTime(500, time + barDur + 0.8);

    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.Q.value = 3.2;
    f2.frequency.setValueAtTime(980, time);
    f2.frequency.linearRampToValueAtTime(1320, time + barDur * 0.55);
    f2.frequency.linearRampToValueAtTime(1020, time + barDur + 0.8);

    const warmLp = ctx.createBiquadFilter();
    warmLp.type = 'lowpass';
    warmLp.frequency.value = 920;

    const f1Gain = ctx.createGain();
    f1Gain.gain.value = 0.75;
    const f2Gain = ctx.createGain();
    f2Gain.gain.value = 0.42;
    const warmGain = ctx.createGain();
    warmGain.gain.value = 0.28;

    f1.connect(f1Gain);
    f2.connect(f2Gain);
    warmLp.connect(warmGain);
    f1Gain.connect(bus);
    f2Gain.connect(bus);
    warmGain.connect(bus);

    // Angelic open upper-mid choral triad (around D4..F#5 so formants resonate lushly!)
    const choirNotes = [chord.pad[0] + 12, chord.pad[1] + 12, chord.pad[2] + 12];
    for (let i = 0; i < choirNotes.length; i++) {
      const midi = choirNotes[i] > 78 ? choirNotes[i] - 12 : choirNotes[i];
      const freq = midiToFreq(midi);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(0.18, time + 1.05);
      env.gain.setValueAtTime(0.16, time + barDur - 0.1);
      env.gain.exponentialRampToValueAtTime(0.0001, time + barDur + 1.15);

      const pan = ctx.createStereoPanner();
      pan.pan.value = (i - 1) * 0.52;
      env.connect(pan);
      pan.connect(f1);
      pan.connect(f2);
      pan.connect(warmLp);

      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      oscA.setPeriodicWave(waves.choirWave);
      oscB.setPeriodicWave(waves.choirWave);
      oscA.frequency.setValueAtTime(freq, time);
      oscB.frequency.setValueAtTime(freq, time);
      oscA.detune.setValueAtTime(-6.5, time);
      oscB.detune.setValueAtTime(6.5, time);

      oscA.connect(env);
      oscB.connect(env);
      oscA.start(time);
      oscB.start(time);
      oscA.stop(time + barDur + 1.2);
      oscB.stop(time + barDur + 1.2);
    }

    pulseActivity('choir', 0.92);
  }

  // 11. CLOUD CELESTA & GLASS HARP — Crystalline sky chimes above the clouds & in thermals!
  function playCelestaNote(midi, time, vel = 0.68) {
    if (!isStemAudible('celesta')) return;
    const freq = midiToFreq(midi);
    const bus = stems.celesta.input;

    const pan = ctx.createStereoPanner();
    pan.pan.value = clamp(((midi - 84) * 0.08) + (Math.random() - 0.5) * 0.2, -0.62, 0.62);
    pan.connect(bus);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(0.145 * vel, time + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 1.35);
    env.connect(pan);

    const f0 = ctx.createOscillator();
    f0.type = 'sine';
    f0.frequency.setValueAtTime(freq, time);
    f0.connect(env);

    // Glass bell 2x + 3.01x shimmer overtones
    const f2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    f2.type = 'sine';
    f2.frequency.setValueAtTime(freq * 2.0, time);
    g2.gain.setValueAtTime(0.048 * vel, time);
    g2.gain.exponentialRampToValueAtTime(0.0001, time + 0.55);
    f2.connect(g2);
    g2.connect(pan);

    const f3 = ctx.createOscillator();
    const g3 = ctx.createGain();
    f3.type = 'sine';
    f3.frequency.setValueAtTime(freq * 3.01, time);
    g3.gain.setValueAtTime(0.022 * vel, time);
    g3.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);
    f3.connect(g3);
    g3.connect(pan);

    f0.start(time);
    f2.start(time);
    f3.start(time);
    f0.stop(time + 1.4);
    f2.stop(time + 0.58);
    f3.stop(time + 0.24);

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
    const stepDur = 60 / currentBpm / 4; // 16th-note duration
    const barDur = stepDur * 16;

    // Gentle human swing on odd 16th notes (~10ms breezy lilt)
    const swing = step % 2 === 1 ? stepDur * 0.08 : 0;
    const t = time + swing;

    // --- 1. HORIZON STRINGS (Bar Downbeat) ---
    if (step === 0) {
      playStringBar(chord, time, barDur);
    }

    // --- 2. FELT PIANO (Tender rolling broken chords + warm rhythmic comping) ---
    if (step === 0) {
      // Soft rolled chord at downbeat (classic Studio Ghibli human strumming feel!)
      const pNotes = chord.piano;
      for (let i = 0; i < pNotes.length; i++) {
        playPianoNote(pNotes[i], time + i * 0.024, barDur * 0.82, 0.58 + (i === pNotes.length - 1 ? 0.14 : 0));
      }
    } else if (step === 6 && (smooth.speedNorm > 0.15 || currentMode === 'home')) {
      playPianoNote(chord.piano[2], t, stepDur * 5.5, 0.48);
      playPianoNote(chord.piano[4], t + 0.018, stepDur * 5.5, 0.54);
    } else if (step === 8 && smooth.cloudCalm > 0.45) {
      // Serene floating high felt-piano reflection above the clouds
      playPianoNote(chord.piano[4] + 12, t, stepDur * 7.5, 0.44);
    } else if (step === 10) {
      playPianoNote(chord.piano[1], t, stepDur * 5.0, 0.46);
      playPianoNote(chord.piano[3], t + 0.018, stepDur * 5.0, 0.52);
    } else if (step === 14 && smooth.speedNorm > 0.35) {
      playPianoNote(chord.piano[4], t, stepDur * 3.0, 0.44);
    }

    // --- 3. ACOUSTIC HARP / GUITAR (Karplus-Strong fingerpicking + ascending thermal climb arps!) ---
    if (smooth.thermal > 0.2 && step % 2 === 0) {
      // Rising shimmering thermal arpeggio that climbs higher in register as you ascend the column!
      const riseIdx = (step / 2) % chord.arp.length;
      const climbOctave = step >= 8 || smooth.thermalHeight > 0.58 ? 12 : 0;
      const note = chord.arp[riseIdx] + climbOctave;
      playHarpPluck(note, t, 0.54 + smooth.thermal * 0.34, Math.sin(step * 0.7) * 0.52);
    } else {
      // Breezy folk acoustic fingerpicking pattern (softer at slow cozy speed, livelier at cruise!)
      const arpSeq = [0, -1, 2, -1, 4, -1, 3, 2, 1, -1, 3, -1, 4, -1, 2, -1];
      const idx = arpSeq[step];
      if (idx >= 0) {
        const midi = chord.piano[idx % chord.piano.length];
        const baseVel = 0.42 + smooth.speedNorm * 0.30;
        const accent = step === 0 || step === 4 || step === 12 ? baseVel + 0.14 : baseVel;
        playHarpPluck(midi, t, accent, (step % 4 - 1.5) * 0.22);
      }
    }

    // --- 4. WARM UPRIGHT / SUB BASS ---
    const fastGroove = smooth.speedNorm > 0.48 || smooth.skimThrill > 0.35 || smooth.boost > 0.25;
    if (step === 0) {
      playBassNote(chord.bass, time, stepDur * (fastGroove ? 5.5 : 7.5), 0.90);
    } else if (step === 6 && fastGroove) {
      playBassNote(chord.bass, t, stepDur * 2.4, 0.64);
    } else if (step === 8) {
      playBassNote(chord.fifth, time, stepDur * (fastGroove ? 4.5 : 7.0), 0.76);
    } else if (step === 12 && fastGroove) {
      playBassNote(chord.bass + 12, t, stepDur * 3.5, 0.68);
    } else if (step === 14 && (smooth.speedNorm > 0.65 || smooth.boost > 0.3)) {
      playBassNote(chord.fifth, t, stepDur * 2.0, 0.58);
    }

    // --- 5. ORGANIC BREEZE DRUMS (Multi-layered progressive groove with speed!) ---
    const dInt = smooth.drumIntensity;
    if (dInt > 0.05) {
      // Layer A: Silky Shaker (enters first at light cruising speed)
      if (step % 2 === 0) {
        const vel = step % 4 === 0 ? 0.58 : 0.36;
        playPercHit('shaker', t, vel * clamp(dInt * 1.4, 0.25, 1.0), step % 4 === 0 ? -0.32 : 0.32);
      } else if (dInt > 0.55) {
        // 16th-note shaker pulse at higher speeds
        playPercHit('shaker', t, 0.24 * dInt, (step % 4 - 1.5) * 0.22);
      }

      // Layer B: Woody Rim clicks (playful syncopation)
      if (step === 4 || step === 10 || (step === 14 && dInt > 0.45)) {
        playPercHit('rim', t, (step === 4 ? 0.46 : 0.34) * clamp(dInt * 1.3, 0.2, 1.0), 0.22, step === 14 ? 1.08 : 1.0);
      }

      // Layer C: Warm Woody Kick & Brushed Snare (locks in at medium-fast speed)
      if (dInt > 0.26) {
        const kScale = smoothstep(0.24, 0.58, dInt);
        if (step === 0 || (step === 10 && dInt > 0.40) || (step === 6 && dInt > 0.70)) {
          playPercHit('kick', time, (step === 0 ? 0.92 : 0.66) * kScale, 0);
        }
        if (step === 4 || step === 12) {
          playPercHit('snare', time, 0.64 * kScale, -0.08);
        } else if ((step === 7 || step === 15) && dInt > 0.58) {
          // Soft human ghost brush notes!
          playPercHit('snare', t, 0.26 * kScale, -0.14, 1.05);
        }
      }

      // Layer D: Sparkling Ride / Hi-Hat (opens up at fast dives, boosts & skimming!)
      if (dInt > 0.54) {
        const hScale = smoothstep(0.52, 0.85, dInt);
        if (step % 2 === 0 || (dInt > 0.78 && step % 4 === 3)) {
          playPercHit('hat', t, (step % 4 === 2 ? 0.55 : 0.36) * hScale, 0.36, step % 4 === 2 ? 0.96 : 1.04);
        }
      }
    }

    // --- 6. SKY FLUTE (Main 16-bar soaring melody + automatic streak duet harmony!) ---
    const barMelody = FLUTE_MELODY[bar];
    for (let i = 0; i < barMelody.length; i++) {
      const note = barMelody[i];
      if (note[0] === step) {
        const octaveShift = smooth.finalStretch > 0.45 ? 0 : 0;
        playFluteNote(note[1] + octaveShift, t, note[2] * stepDur, note[3], false);
        // Unlock sweet lower duet harmony when ring streak >= 3 or in Final Stretch / Victory!
        if (smooth.streak >= 0.5 || smooth.finalStretch > 0.35 || currentMode === 'victory') {
          playFluteNote(note[4], t + 0.015, note[2] * stepDur * 0.95, note[3] * 0.78, true);
        }
      }
    }

    // --- 7. SLIPSTREAM ARP (Sparkling 16th-note wind arpeggios at high speed / boost!) ---
    const arpIdx = step % chord.arp.length;
    // Play on 8ths at moderate-high speed, full sparkling 16ths when flying fast / boosting!
    const playArpNow =
      step % 2 === 0 ||
      smooth.speedNorm > 0.66 ||
      smooth.boost > 0.25 ||
      smooth.streak > 0.6;
    if (playArpNow) {
      const accent = step % 4 === 0 ? 0.86 : step % 2 === 0 ? 0.68 : 0.52;
      const octaveLift = smooth.boost > 0.4 && step >= 8 ? 12 : 0;
      playArpNote(chord.arp[arpIdx] + octaveLift, t, accent, step);
    }

    // --- 8. TAILWIND BRASS (Heroic bar-downbeat swells at peak speed / boost / final stretch!) ---
    if (step === 0 || step === 8) {
      playBrassSwell(chord, time, barDur * 0.56);
    }

    // --- 9. BIOME SOLOIST (Morphs instrument & motif per world!) ---
    const bPat = BIOME_PATTERNS[currentBiome] || BIOME_PATTERNS.cobalt;
    for (let i = 0; i < bPat.length; i++) {
      const item = bPat[i];
      if (item[0] === step) {
        const midi = chord.arp[item[1] % chord.arp.length];
        playBiomeNote(currentBiome, midi, t, item[2] * stepDur, item[3], Boolean(item[4]));
      }
    }

    // --- 10. CLOUD CHOIR (Ethereal Above-the-Clouds vocal pad on bar downbeat!) ---
    if (step === 0) {
      playCloudChoirBar(chord, time, barDur);
    }

    // --- 11. CLOUD CELESTA & GLASS HARP (Dreamy twinkling sky bells above clouds & in thermals!) ---
    const cMotif = CELESTA_MOTIFS[bar];
    for (let i = 0; i < cMotif.length; i++) {
      const cn = cMotif[i];
      if (cn[0] === step) {
        playCelestaNote(cn[1], t, cn[2]);
      }
    }
    // Extra twinkling water-skim or thermal bell sparkles
    if ((smooth.thermal > 0.35 || smooth.waterSkim > 0.45) && step % 4 === 2) {
      const extraNote = chord.chime[(step / 2 + bar) % chord.chime.length] + 12;
      playCelestaNote(extraNote, t, 0.46);
    }
  }

  function runScheduler() {
    if (!initialized || !ctx || ctx.state !== 'running' || document.hidden) return;
    const lookaheadSec = 0.14;
    const stepDur = 60 / currentBpm / 4;

    // Recover gracefully if tab was backgrounded
    if (nextStepTime < ctx.currentTime - 0.35) {
      nextStepTime = ctx.currentTime + 0.05;
    }

    let safety = 0;
    while (nextStepTime < ctx.currentTime + lookaheadSec && safety < 6) {
      scheduleStep(globalStep, nextStepTime);
      nextStepTime += stepDur;
      globalStep = (globalStep + 1) % (CHORD_PROGRESSION.length * 16);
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
    if (!initialized || !ctx) return;

    const mode = state.mode || 'home';
    currentMode = mode;
    if (state.biomeId) currentBiome = state.biomeId;

    // Gentle ring streak musical decay over time if player isn't grabbing rings
    const incomingStreak = state.ringStreak || 0;
    if (incomingStreak > lastRingStreak) {
      streakDecayTimer = 9.5;
    }
    lastRingStreak = incomingStreak;
    if (streakDecayTimer > 0) {
      streakDecayTimer = Math.max(0, streakDecayTimer - dt);
    }
    const effectiveStreak = streakDecayTimer > 0 ? incomingStreak : 0;

    // Compute raw adaptive targets (or apply manual audition preset if user picked one in Mixer!)
    let rawSpeedNorm = clamp(((state.speed || 26) - 18) / 29, 0, 1);
    if (state.isBoosting) rawSpeedNorm = Math.min(1, rawSpeedNorm + 0.24);
    let rawCloudCalm = clamp(state.cloudFactor || 0, 0, 1);
    let rawInClouds = clamp(state.inCloudBand || 0, 0, 1);
    let rawSkim = state.isSkimming
      ? 1.0
      : mode === 'playing'
      ? smoothstep(7.8, 2.4, state.altitudeAboveGround ?? 20)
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

    // Audition presets let players test every mood live from the Flight Deck Mixer!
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

    // Asymmetric smoothers: eager attack on speed/boost, silky release on glides & cloud transitions
    const spdRate = rawSpeedNorm > smooth.speedNorm ? 2.8 : 1.15;
    smooth.speedNorm += (rawSpeedNorm - smooth.speedNorm) * (1 - Math.exp(-spdRate * dt));
    smooth.cloudCalm += (rawCloudCalm - smooth.cloudCalm) * (1 - Math.exp(-1.55 * dt));
    smooth.inCloudBand += (rawInClouds - smooth.inCloudBand) * (1 - Math.exp(-2.0 * dt));
    smooth.skimThrill += (rawSkim - smooth.skimThrill) * (1 - Math.exp(-3.4 * dt));
    smooth.waterSkim += (rawWaterSkim - smooth.waterSkim) * (1 - Math.exp(-3.0 * dt));
    smooth.thermal += (rawThermal - smooth.thermal) * (1 - Math.exp(-2.8 * dt));
    smooth.thermalHeight += (rawThermalHeight - smooth.thermalHeight) * (1 - Math.exp(-2.4 * dt));
    smooth.energyHealth += (rawEnergyHealth - smooth.energyHealth) * (1 - Math.exp(-3.5 * dt));
    smooth.boost += (rawBoost - smooth.boost) * (1 - Math.exp(-5.0 * dt));
    smooth.finalStretch += (rawFinalStretch - smooth.finalStretch) * (1 - Math.exp(-1.6 * dt));
    smooth.streak += (rawStreak - smooth.streak) * (1 - Math.exp(-2.0 * dt));
    smooth.rollWhip = Math.max(0, smooth.rollWhip - dt * 2.4);
    smooth.clutchBloom = Math.max(0, smooth.clutchBloom - dt * 1.4);

    // Subtle musical tempo breathing: serene 102 BPM above clouds <-> exhilarating 115 BPM at peak speed!
    const targetBpm =
      mode === 'playing' || auditionPreset !== 'auto'
        ? 106 + smooth.speedNorm * 8.5 + smooth.boost * 2.5 - smooth.cloudCalm * 5.0
        : 105;
    currentBpm += (targetBpm - currentBpm) * (1 - Math.exp(-1.2 * dt));

    // Sync echo delay gently to dotted-8th / 8th of current BPM
    const beatSec = 60 / currentBpm;
    const now = overrideNow !== null ? overrideNow : ctx.currentTime;
    echoL.delayTime.setTargetAtTime(beatSec * 0.75, now, 0.25);
    echoR.delayTime.setTargetAtTime(beatSec * 0.5, now, 0.25);

    // Compute per-stem target levels (`0..1`)
    const groundDrive = 1.0 - smooth.cloudCalm * 0.94;
    const eh = smooth.energyHealth;
    const isAuditioning = auditionPreset !== 'auto';

    if (!adaptiveEnabled && !isAuditioning) {
      // Manual sandbox mode: every unmuted stem plays at rich full volume so player can craft custom mixes!
      for (let i = 0; i < STEM_IDS.length; i++) {
        stemTargets[STEM_IDS[i]] = 0.78;
      }
      smooth.drumIntensity = 0.78;
    } else if (mode === 'home' && !isAuditioning) {
      stemTargets.strings = 0.64;
      stemTargets.piano = 0.74;
      stemTargets.harp = 0.46;
      stemTargets.bass = 0.0;
      stemTargets.drums = 0.0;
      stemTargets.arp = 0.0;
      stemTargets.brass = 0.0;
      stemTargets.flute = 0.0;
      stemTargets.biome = 0.42;
      stemTargets.choir = 0.0;
      stemTargets.celesta = 0.28;
      smooth.drumIntensity = 0.0;
    } else if (mode === 'victory' && !isAuditioning) {
      stemTargets.strings = 0.78;
      stemTargets.piano = 0.76;
      stemTargets.harp = 0.72;
      stemTargets.bass = 0.40;
      stemTargets.drums = 0.34;
      stemTargets.arp = 0.42;
      stemTargets.brass = 0.35;
      stemTargets.flute = 0.74;
      stemTargets.biome = 0.56;
      stemTargets.choir = 0.52;
      stemTargets.celesta = 0.66;
      smooth.drumIntensity = 0.36;
    } else if (mode === 'dead' && !isAuditioning) {
      stemTargets.strings = 0.48;
      stemTargets.piano = 0.58;
      stemTargets.harp = 0.12;
      stemTargets.bass = 0.0;
      stemTargets.drums = 0.0;
      stemTargets.arp = 0.0;
      stemTargets.brass = 0.0;
      stemTargets.flute = 0.0;
      stemTargets.biome = 0.0;
      stemTargets.choir = 0.16;
      stemTargets.celesta = 0.14;
      smooth.drumIntensity = 0.0;
    } else {
      // Active Flight (or Audition Preset) — Full Speed + Cloud + Gameplay Multi-Track Matrix!
      const sp = smooth.speedNorm;
      const cl = smooth.cloudCalm;

      // Cozy Base (always warm & breathing)
      stemTargets.strings = clamp(0.56 + sp * 0.16 + cl * 0.28, 0, 1);
      stemTargets.piano = clamp(0.64 + (1 - sp) * 0.14 + cl * 0.22, 0, 1);
      stemTargets.harp = clamp(
        (0.28 + smoothstep(0.06, 0.52, sp) * 0.56 + smooth.thermal * 0.30) *
          (0.48 + 0.52 * (1 - cl)) *
          (0.35 + 0.65 * eh),
        0,
        1
      );

      // Speed & Drive (more speed = more intense! Hushes smoothly above the clouds & on stall!)
      stemTargets.bass = clamp(
        (smoothstep(0.14, 0.48, sp) * 0.86 + smooth.skimThrill * 0.24 + smooth.boost * 0.16) *
          groundDrive *
          eh,
        0,
        1
      );

      const rawDrum = clamp(
        (smoothstep(0.24, 0.66, sp) * 0.88 +
          smooth.skimThrill * 0.28 +
          smooth.boost * 0.22 +
          smooth.finalStretch * 0.18) *
          groundDrive *
          eh,
        0,
        1
      );
      stemTargets.drums = rawDrum;
      smooth.drumIntensity = rawDrum;

      stemTargets.arp = clamp(
        (smoothstep(0.46, 0.84, sp) * 0.82 +
          smooth.boost * 0.36 +
          smooth.streak * 0.22 +
          smooth.waterSkim * 0.28 +
          smooth.clutchBloom * 0.35) *
          groundDrive *
          eh,
        0,
        1
      );

      stemTargets.brass = clamp(
        (smoothstep(0.66, 0.95, sp) * 0.72 +
          smooth.boost * 0.44 +
          smooth.finalStretch * 0.56 +
          smooth.clutchBloom * 0.32) *
          groundDrive *
          eh,
        0,
        1
      );

      // Melody & World
      stemTargets.flute = clamp(
        (smoothstep(0.26, 0.58, sp) * 0.80 +
          smooth.streak * 0.20 +
          smooth.finalStretch * 0.18) *
          (1.0 - cl * 0.35) *
          (0.28 + 0.72 * eh),
        0,
        1
      );

      stemTargets.biome = clamp(
        (0.36 + smoothstep(0.10, 0.54, sp) * 0.48 + smooth.waterSkim * 0.18) *
          (0.42 + 0.58 * (1 - cl * 0.62)) *
          (0.38 + 0.62 * eh),
        0,
        1
      );

      // Above the Clouds — Peaceful Celestial Sanctuary (foreshadowed progressively while rising in thermals!)
      const thermalLiftBridge = smooth.thermal * (0.28 + smooth.thermalHeight * 0.42);
      stemTargets.choir = clamp(
        smoothstep(0.14, 0.84, cl) * 0.96 + thermalLiftBridge * 0.72 + smooth.inCloudBand * 0.18,
        0,
        1
      );
      stemTargets.celesta = clamp(
        smoothstep(0.06, 0.76, cl) * 0.98 +
          smooth.thermal * (0.42 + smooth.thermalHeight * 0.36) +
          smooth.waterSkim * 0.28 +
          smooth.inCloudBand * 0.24,
        0,
        1
      );
    }

    // Apply per-stem gain smoothing + manual Mute/Solo overrides
    const anySolo = hasAnySolo();
    for (let i = 0; i < STEM_IDS.length; i++) {
      const id = STEM_IDS[i];
      let target = stemTargets[id];

      if (manualMuted[id]) {
        target = 0;
      } else if (anySolo) {
        target = manualSolo[id] ? Math.max(0.84, target) : 0;
      }

      const rate = target > stemLevels[id] ? 3.2 : 2.1;
      stemLevels[id] += (target - stemLevels[id]) * (1 - Math.exp(-rate * dt));
      stemActivity[id] = Math.max(0, stemActivity[id] - dt * 2.4);

      const st = stems[id];
      const finalGain = Math.max(0.0001, stemLevels[id] * st.baseGain);
      st.gain.gain.setTargetAtTime(finalGain, now, 0.08);
    }

    // Dynamic Master Tone Filter, Air Shelf, & Reverb Space
    let targetCutoff = 16500;
    if (mode === 'paused' && !auditionOpenFilter && !isAuditioning) {
      // Cozy muffled paper filter while paused on Flight Deck
      targetCutoff = 680;
    } else if (mode === 'dead' && !isAuditioning) {
      targetCutoff = 1150;
    } else if (mode === 'playing' && !isAuditioning) {
      // Low energy stall narrows brightness dramatically; clouds gently soften harsh highs into silk
      const stallCutoff = 850 + smooth.energyHealth * 15600;
      const cloudSilk = 16500 - smooth.cloudCalm * 4800;
      const rollDip = smooth.rollWhip * 9500;
      targetCutoff = clamp(Math.min(stallCutoff, cloudSilk) - rollDip, 620, 17500);
    }
    masterFilter.frequency.setTargetAtTime(targetCutoff, now, 0.11);

    // Extra ethereal air sparkle & shimmer hall return above the clouds!
    const targetAir = 1.4 + smooth.cloudCalm * 3.2 + smooth.boost * 1.4;
    airShelf.gain.setTargetAtTime(targetAir, now, 0.18);
    cloudReturn.gain.setTargetAtTime(0.32 + smooth.cloudCalm * 0.44 + smooth.thermal * 0.22, now, 0.22);
    hallReturn.gain.setTargetAtTime(0.32 + smooth.cloudCalm * 0.14, now, 0.2);

    // Detect crossing up into the peaceful Above-the-Clouds layer for a gentle musical bloom
    const nowAboveClouds = mode === 'playing' && smooth.cloudCalm > 0.64;
    if (nowAboveClouds && !wasAboveClouds) {
      triggerCloudBreachBloom();
    }
    wasAboveClouds = nowAboveClouds;

    computeMoodLabel(mode, smooth);

    // Run scheduler eagerly during active frames as well
    if (overrideNow === null) {
      runScheduler();
    }
  }

  /**
   * Gentle harp + celesta harmonic bloom when breaking out above the clouds!
   */
  function triggerCloudBreachBloom() {
    if (!initialized || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime + 0.02;
    const chord = CHORD_PROGRESSION[currentBar];
    const notes = [chord.chime[0] + 12, chord.chime[2] + 12, chord.chime[4] + 12, chord.chime[5] + 12];
    for (let i = 0; i < notes.length; i++) {
      playCelestaNote(notes[i], now + i * 0.09, 0.72 - i * 0.06);
    }
  }

  /**
   * Barrel roll musical flourish: filter whip + brisk rim/harp snap synced to current chord!
   */
  function triggerBarrelRollFlourish(dir = 1) {
    if (!initialized || !ctx || ctx.state !== 'running') return;
    smooth.rollWhip = 0.72;
    const now = ctx.currentTime + 0.015;
    const chord = CHORD_PROGRESSION[currentBar];
    const arp = chord.arp;
    for (let i = 0; i < 3; i++) {
      const idx = dir < 0 ? 2 - i : i;
      playHarpPluck(arp[idx] + 12, now + i * 0.048, 0.62, dir * (i - 1) * 0.35);
    }
    if (smooth.drumIntensity > 0.2) {
      playPercHit('rim', now, 0.52, -dir * 0.3, 1.06);
      playPercHit('shaker', now + 0.06, 0.45, dir * 0.35);
    }
  }

  /**
   * Clutch Energy Recovery musical drop-in bloom when snagging a golden ring while stalling!
   */
  function triggerClutchDropIn() {
    if (!initialized || !ctx || ctx.state !== 'running') return;
    smooth.clutchBloom = 1.0;
    const now = ctx.currentTime + 0.01;
    const chord = CHORD_PROGRESSION[currentBar];
    playPercHit('kick', now, 0.92, 0);
    playPercHit('hat', now, 0.68, 0.25, 0.95);
    playHarpPluck(chord.arp[0], now, 0.78, -0.3);
    playHarpPluck(chord.arp[2], now + 0.05, 0.78, 0.3);
    playHarpPluck(chord.arp[4], now + 0.1, 0.82, 0.0);
  }

  /**
   * Returns current chord frequencies (Hz) so SFX chimes harmonize 100% with the live bar!
   */
  function getActiveChordFrequencies() {
    const chord = CHORD_PROGRESSION[currentBar] || CHORD_PROGRESSION[0];
    return chord.chime.map(midiToFreq);
  }

  function getActiveChordName() {
    const chord = CHORD_PROGRESSION[currentBar] || CHORD_PROGRESSION[0];
    return chord.name;
  }

  function setMusicVolume(v) {
    musicVolume = clamp(Number(v) || 0, 0, 1);
    if (musicOutGain && ctx) {
      musicOutGain.gain.setTargetAtTime(Math.max(0.0001, musicVolume), ctx.currentTime, 0.06);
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
    const chord = CHORD_PROGRESSION[currentBar] || CHORD_PROGRESSION[0];
    snapshot.moodTag = currentMoodTag;
    snapshot.moodAccent = currentMoodAccent;
    snapshot.chordName = chord.name;
    snapshot.bpm = Math.round(currentBpm);
    snapshot.bar = currentBar;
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
    if (schedulerTimer !== null) {
      window.clearInterval(schedulerTimer);
      schedulerTimer = null;
    }
    ksHarpCache.clear();
    ksKotoCache.clear();
    initialized = false;
  }

  function scheduleOffline(totalSeconds, stateFn) {
    if (!initialized || !ctx) return;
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
  }

  return {
    init,
    update,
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
