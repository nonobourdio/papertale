import { BIOMES } from './biomes.js';
import { WATER_LEVEL, getRiverCenterX, getTerrainHeight } from './terrainMath.js';

/**
 * Papertale Campaign & Sample Level Catalog
 * ---------------------------------------------------------------------------
 * Designed to be clean, declarative, and easy to iterate on during level design:
 * - Course coordinates use intuitive forward/lateral/altitude-above-ground specs:
 *     { dist, offset, alt, style?, radius?, yawOffset? }
 *   where:
 *     - `dist`   : distance along the course spine from the start point (meters)
 *     - `offset` : lateral offset from the centerline (- left, + right)
 *     - `alt`    : target altitude ABOVE terrain/water at that world (x, z)
 *     - `style`  : 'gold' (default) | 'roll' (highlighted barrel-roll target ring)
 * - Every element automatically resolves against `getTerrainHeight(x, z)` so
 *   rings, thermals, and Finish Gates never clip below hills or water.
 * - Levels 01–05: Flight School (introduction to each core mechanic)
 * - Levels 06–15: 10 varied Sample Levels across all 4 biomes & archetypes
 */

export const CHAPTERS = [
  {
    id: 'intro',
    code: 'CH.01',
    name: 'Flight School',
    subtitle: 'Master every core mechanic step by step.',
  },
  {
    id: 'sample_a',
    code: 'CH.02',
    name: 'Sample Courses I',
    subtitle: 'Slaloms, climbs, lagoons & dives across sunny biomes.',
  },
  {
    id: 'sample_b',
    code: 'CH.03',
    name: 'Sample Courses II',
    subtitle: 'High-speed night sprints, thin air & master trials.',
  },
];

export const LEVELS = [
  // =========================================================================
  // CHAPTER 1 — FLIGHT SCHOOL (INTRODUCTION TO GAME MECHANICS: LEVELS 01–05)
  // =========================================================================
  {
    id: 'lvl-01',
    number: 1,
    code: '01',
    chapter: 'intro',
    isIntro: true,
    biome: 'cobalt',
    name: 'First Glide',
    mechanicTag: 'STEERING & RINGS',
    subtitle: 'Steer gently through golden rings and cross the Finish Gate.',
    tip: 'Use WASD / Arrow keys (or drag on screen) to steer smoothly into each golden ring.',
    clearReward: 15,
    starReward: 6,
    parTime: 19,
    timeLimit: null,
    start: { x: 0, z: 0, yaw: 0, clearance: 22, useRiverCenter: true },
    mods: {
      energyDrainScale: 0.45,
      sinkScale: 0.88,
    },
    starRules: {
      star2: { type: 'rings', target: 4, label: 'Collect 4+ golden rings' },
      star3: { type: 'rings', target: 6, label: 'Collect all 6 golden rings' },
    },
    tutorialSteps: [
      { id: 'steer', label: 'Steer left or right (A/D or Drag)', check: 'moved' },
      { id: 'rings', label: 'Fly through 3 golden rings', check: 'rings', target: 3 },
      { id: 'gate', label: 'Cross the Finish Gate', check: 'finish' },
    ],
    courseHints: [
      { dist: 0, tag: 'LESSON 01 · STEER', text: 'Steer with WASD / Arrows or drag on screen. Aim for the golden rings!' },
      { dist: 195, tag: 'FINISH AHEAD', text: 'Great gliding! Keep banking gently toward the glowing Finish Gate.' },
    ],
    rings: [
      { dist: 58, offset: 0, alt: 19 },
      { dist: 118, offset: -8, alt: 17 },
      { dist: 178, offset: 6, alt: 16 },
      { dist: 238, offset: 12, alt: 16 },
      { dist: 298, offset: -4, alt: 15 },
      { dist: 356, offset: 0, alt: 15 },
    ],
    thermals: [],
    finish: { dist: 420, offset: 0, alt: 16, radius: 11.5 },
  },

  {
    id: 'lvl-02',
    number: 2,
    code: '02',
    chapter: 'intro',
    isIntro: true,
    biome: 'cobalt',
    name: 'Sky Energy',
    mechanicTag: 'CLIMB & ENERGY',
    subtitle: 'Climbing spends Energy — chain golden rings to stay aloft!',
    tip: 'Pulling up drains the Energy bar. Dip into golden circles to refill Energy before climbing ridges.',
    clearReward: 18,
    starReward: 7,
    parTime: 23,
    timeLimit: null,
    start: { x: 40, z: -260, yaw: 0.08, clearance: 21 },
    mods: {
      energyDrainScale: 0.9,
      sinkScale: 0.95,
    },
    starRules: {
      star2: { type: 'rings', target: 5, label: 'Collect 5+ golden rings' },
      star3: { type: 'ringsAndEnergy', target: 7, minEnergy: 0.35, label: 'All 7 rings & finish ≥ 35% Energy' },
    },
    tutorialSteps: [
      { id: 'climb', label: 'Pull up to climb (W / Up / Drag Up)', check: 'climbed' },
      { id: 'refill', label: 'Refill Energy via 4 rings', check: 'rings', target: 4 },
      { id: 'gate', label: 'Cross the Ridge Finish Gate', check: 'finish' },
    ],
    courseHints: [
      { dist: 0, tag: 'LESSON 02 · ENERGY', text: 'Climbing drains Energy! If it hits 0%, you lose climb control and fall.' },
      { dist: 220, tag: 'REFILL RHYTHM', text: 'Each golden ring refills Energy — dip slightly to grab rings, then pull up!' },
    ],
    rings: [
      { dist: 62, offset: 0, alt: 16 },
      { dist: 126, offset: -10, alt: 23 },
      { dist: 192, offset: -4, alt: 15 },
      { dist: 258, offset: 12, alt: 24 },
      { dist: 322, offset: 6, alt: 17 },
      { dist: 386, offset: -6, alt: 25 },
      { dist: 448, offset: 0, alt: 22 },
    ],
    thermals: [],
    finish: { dist: 515, offset: 0, alt: 24, radius: 11.0 },
  },

  {
    id: 'lvl-03',
    number: 3,
    code: '03',
    chapter: 'intro',
    isIntro: true,
    biome: 'cobalt',
    name: 'Thermal Ascent',
    mechanicTag: 'THERMALS',
    subtitle: 'Ride spiraling updraft columns to reach the high Sky Gate.',
    tip: 'Fly straight into glowing cyan-white wind columns for free altitude and Breeze recharge!',
    clearReward: 22,
    starReward: 8,
    parTime: 25,
    timeLimit: null,
    start: { x: -120, z: -120, yaw: -0.1, clearance: 19 },
    mods: {
      energyDrainScale: 0.95,
    },
    starRules: {
      star2: { type: 'rings', target: 5, label: 'Collect 5+ sky rings' },
      star3: { type: 'rings', target: 7, label: 'Collect all 7 sky rings' },
    },
    tutorialSteps: [
      { id: 'thermal', label: 'Ride a spiraling Thermal updraft', check: 'thermal' },
      { id: 'rings', label: 'Collect 4 high-altitude rings', check: 'rings', target: 4 },
      { id: 'gate', label: 'Reach the elevated Sky Gate', check: 'finish' },
    ],
    courseHints: [
      { dist: 0, tag: 'LESSON 03 · THERMALS', text: 'Spot the spiraling wind column ahead? Fly inside it to soar up for free!' },
      { dist: 270, tag: 'SECOND UPDRAFT', text: 'Catch the second thermal to climb cleanly to the high Finish Gate!' },
    ],
    rings: [
      { dist: 62, offset: 0, alt: 16 },
      { dist: 145, offset: 0, alt: 24 },
      { dist: 215, offset: 8, alt: 32 },
      { dist: 280, offset: -6, alt: 24 },
      { dist: 365, offset: 0, alt: 34 },
      { dist: 432, offset: 6, alt: 41 },
      { dist: 492, offset: 0, alt: 40 },
    ],
    thermals: [
      { dist: 122, offset: 0, radius: 16.5 },
      { dist: 340, offset: 0, radius: 16.5 },
    ],
    finish: { dist: 558, offset: 0, alt: 40, radius: 11.5 },
  },

  {
    id: 'lvl-04',
    number: 4,
    code: '04',
    chapter: 'intro',
    isIntro: true,
    biome: 'sakura',
    name: 'Breeze Sprint',
    mechanicTag: 'BREEZE BOOST',
    subtitle: 'Hold Breeze Boost to rocket across Sakura Canyon gaps!',
    tip: 'Hold Space / Shift (or BOOST on touch) to surge forward & gain lift. Rings & thermals refill Breeze!',
    clearReward: 26,
    starReward: 9,
    parTime: 22,
    timeLimit: 36,
    start: { x: 520, z: -120, yaw: 0, clearance: 23 },
    mods: {
      energyDrainScale: 0.95,
    },
    starRules: {
      star2: { type: 'rings', target: 5, label: 'Collect 5+ golden rings' },
      star3: { type: 'parTime', target: 22, label: 'Beat Par Time (under 22s)' },
    },
    tutorialSteps: [
      { id: 'boost', label: 'Hold Breeze Boost (Space / Shift)', check: 'boosted' },
      { id: 'rings', label: 'Chain 4 rings along the canyon', check: 'rings', target: 4 },
      { id: 'gate', label: 'Cross Finish Gate before 36s', check: 'finish' },
    ],
    courseHints: [
      { dist: 0, tag: 'LESSON 04 · BOOST', text: 'Hold Space or Shift to fire your Breeze Boost! Watch your BST gauge.' },
      { dist: 280, tag: 'SPRINT FINISH', text: 'Each ring refills Breeze — boost down the final blossom straightaway!' },
    ],
    rings: [
      { dist: 70, offset: 0, alt: 20 },
      { dist: 152, offset: -10, alt: 18 },
      { dist: 236, offset: 10, alt: 20 },
      { dist: 320, offset: -8, alt: 22 },
      { dist: 405, offset: 6, alt: 20 },
      { dist: 488, offset: 0, alt: 21 },
      { dist: 562, offset: 0, alt: 20 },
    ],
    thermals: [
      { dist: 292, offset: -4, radius: 15.0 },
    ],
    finish: { dist: 635, offset: 0, alt: 20, radius: 11.0 },
  },

  {
    id: 'lvl-05',
    number: 5,
    code: '05',
    chapter: 'intro',
    isIntro: true,
    biome: 'sakura',
    name: 'Barrel Roll',
    mechanicTag: 'BARREL ROLL',
    subtitle: 'Spin through pink-rimmed rings for wider catch & style bonuses!',
    tip: 'Press Q / E, double-tap A / D, right-click, or tap ROLL to spin laterally and magnet-snag rings!',
    clearReward: 32,
    starReward: 10,
    parTime: 25,
    timeLimit: null,
    start: { x: 460, z: -380, yaw: 0.12, clearance: 23 },
    mods: {
      energyDrainScale: 0.95,
    },
    starRules: {
      star2: { type: 'rollCatches', target: 2, label: 'Land 2+ Barrel Roll ring catches' },
      star3: { type: 'ringsAndRolls', target: 6, minRolls: 3, label: '6+ rings & 3+ Barrel Roll catches' },
    },
    tutorialSteps: [
      { id: 'roll', label: 'Perform a Barrel Roll (Q / E or Roll)', check: 'rolled' },
      { id: 'rollCatch', label: 'Catch 1 ring mid-Barrel Roll', check: 'rollCatches', target: 1 },
      { id: 'gate', label: 'Cross the Finish Gate', check: 'finish' },
    ],
    courseHints: [
      { dist: 0, tag: 'LESSON 05 · BARREL ROLL', text: 'Press Q / E (or double-tap A/D) to Barrel Roll! It widens ring catch & adds +1 coin!' },
      { dist: 240, tag: 'PINK ROLL RINGS', text: 'Pink-halos mark stylish Barrel Roll targets — trigger Roll right before entering!' },
    ],
    rings: [
      { dist: 68, offset: 0, alt: 19 },
      { dist: 142, offset: 14, alt: 18, style: 'roll' },
      { dist: 214, offset: -12, alt: 19, style: 'roll' },
      { dist: 286, offset: 0, alt: 24 },
      { dist: 358, offset: 15, alt: 21, style: 'roll' },
      { dist: 430, offset: -13, alt: 19, style: 'roll' },
      { dist: 498, offset: 0, alt: 20 },
      { dist: 558, offset: 0, alt: 19, style: 'roll' },
    ],
    thermals: [
      { dist: 255, offset: -4, radius: 15.0 },
    ],
    finish: { dist: 625, offset: 0, alt: 20, radius: 11.0 },
  },

  // =========================================================================
  // CHAPTER 2 — SAMPLE LEVELS I (06–10)
  // =========================================================================
  {
    id: 'lvl-06',
    number: 6,
    code: '06',
    chapter: 'sample_a',
    isIntro: false,
    biome: 'cobalt',
    name: 'Windmill Slalom',
    mechanicTag: 'SLALOM',
    subtitle: 'Carve playful S-turns down the sunlit Cobalt river valley.',
    tip: 'Let your paper plane hold its bank through turns instead of over-correcting.',
    clearReward: 34,
    starReward: 10,
    parTime: 26,
    timeLimit: null,
    start: { x: 0, z: -480, yaw: 0, clearance: 22, useRiverCenter: true },
    mods: {},
    starRules: {
      star2: { type: 'rings', target: 7, label: 'Collect 7+ golden rings' },
      star3: { type: 'ringsAndPar', target: 9, parTime: 26, label: '9+ rings in under 26s' },
    },
    rings: [
      { dist: 62, offset: 10, alt: 18 },
      { dist: 126, offset: 24, alt: 15 },
      { dist: 192, offset: 8, alt: 13 },
      { dist: 258, offset: -16, alt: 15 },
      { dist: 324, offset: -26, alt: 19 },
      { dist: 392, offset: -8, alt: 16 },
      { dist: 458, offset: 18, alt: 14 },
      { dist: 522, offset: 24, alt: 18 },
      { dist: 586, offset: 6, alt: 17 },
      { dist: 646, offset: 0, alt: 16 },
    ],
    thermals: [
      { dist: 295, offset: -20, radius: 14.5 },
      { dist: 548, offset: 16, radius: 14.5 },
    ],
    finish: { dist: 710, offset: 0, alt: 17, radius: 10.8 },
  },

  {
    id: 'lvl-07',
    number: 7,
    code: '07',
    chapter: 'sample_a',
    isIntro: false,
    biome: 'sakura',
    name: 'Blossom Staircase',
    mechanicTag: 'SKY CLIMB',
    subtitle: 'Chain three towering thermals above terraced blossom mesas.',
    tip: 'Stay centered inside each thermal for a beat to launch cleanly onto the next tier.',
    clearReward: 38,
    starReward: 12,
    parTime: 29,
    timeLimit: null,
    start: { x: 640, z: -220, yaw: -0.15, clearance: 19 },
    mods: {},
    starRules: {
      star2: { type: 'rings', target: 6, label: 'Collect 6+ blossom rings' },
      star3: { type: 'rings', target: 9, label: 'Collect all 9 blossom rings' },
    },
    rings: [
      { dist: 64, offset: 0, alt: 16 },
      { dist: 146, offset: -8, alt: 25 },
      { dist: 222, offset: -16, alt: 32 },
      { dist: 298, offset: 0, alt: 26 },
      { dist: 380, offset: 14, alt: 37 },
      { dist: 456, offset: 20, alt: 43 },
      { dist: 532, offset: 4, alt: 35 },
      { dist: 612, offset: -8, alt: 46 },
      { dist: 682, offset: 0, alt: 50 },
    ],
    thermals: [
      { dist: 118, offset: -4, radius: 15.5 },
      { dist: 348, offset: 10, radius: 15.5 },
      { dist: 580, offset: -6, radius: 16.0 },
    ],
    finish: { dist: 748, offset: 0, alt: 48, radius: 11.2 },
  },

  {
    id: 'lvl-08',
    number: 8,
    code: '08',
    chapter: 'sample_a',
    isIntro: false,
    biome: 'mint',
    name: 'Lagoon Skimmer',
    mechanicTag: 'TIMED SPRINT',
    subtitle: 'Skim sparkling turquoise lagoons on a breezy island speed run!',
    tip: 'Flying low over water supercharges your Breeze tank — hold Boost on straightaways!',
    clearReward: 44,
    starReward: 14,
    parTime: 24,
    timeLimit: 36,
    start: { x: -520, z: -120, yaw: 0.05, clearance: 19 },
    mods: {},
    starRules: {
      star2: { type: 'rings', target: 7, label: 'Collect 7+ lagoon rings' },
      star3: { type: 'parTime', target: 24, label: 'Beat Par Time (under 24s)' },
    },
    rings: [
      { dist: 68, offset: 0, alt: 14 },
      { dist: 142, offset: -14, alt: 11 },
      { dist: 218, offset: -20, alt: 12 },
      { dist: 296, offset: -4, alt: 14 },
      { dist: 374, offset: 16, alt: 11 },
      { dist: 450, offset: 22, alt: 13 },
      { dist: 526, offset: 8, alt: 15 },
      { dist: 602, offset: -10, alt: 13 },
      { dist: 676, offset: -4, alt: 15 },
      { dist: 742, offset: 0, alt: 15 },
    ],
    thermals: [
      { dist: 340, offset: 8, radius: 15.0 },
    ],
    finish: { dist: 810, offset: 0, alt: 16, radius: 11.0 },
  },

  {
    id: 'lvl-09',
    number: 9,
    code: '09',
    chapter: 'sample_a',
    isIntro: false,
    biome: 'mint',
    name: 'Twin Vortex',
    mechanicTag: 'BARREL ROLLS',
    subtitle: 'Zig-zag across coastal islets with back-to-back Barrel Roll jukes.',
    tip: 'Mid-roll ring catches refund roll cooldown instantly — chain Q & E across the staggered rings!',
    clearReward: 48,
    starReward: 15,
    parTime: 27,
    timeLimit: null,
    start: { x: -640, z: -420, yaw: -0.08, clearance: 21 },
    mods: {},
    starRules: {
      star2: { type: 'rollCatches', target: 3, label: 'Land 3+ Barrel Roll catches' },
      star3: { type: 'ringsAndRolls', target: 8, minRolls: 5, label: '8+ rings & 5+ Roll catches' },
    },
    rings: [
      { dist: 64, offset: 0, alt: 18 },
      { dist: 134, offset: 18, alt: 17, style: 'roll' },
      { dist: 204, offset: -16, alt: 18, style: 'roll' },
      { dist: 276, offset: 14, alt: 16, style: 'roll' },
      { dist: 348, offset: 0, alt: 26 },
      { dist: 422, offset: -18, alt: 23, style: 'roll' },
      { dist: 494, offset: 18, alt: 20, style: 'roll' },
      { dist: 564, offset: -14, alt: 18, style: 'roll' },
      { dist: 632, offset: 0, alt: 20 },
      { dist: 696, offset: 0, alt: 19, style: 'roll' },
    ],
    thermals: [
      { dist: 318, offset: 4, radius: 15.5 },
      { dist: 602, offset: -4, radius: 15.0 },
    ],
    finish: { dist: 760, offset: 0, alt: 20, radius: 10.8 },
  },

  {
    id: 'lvl-10',
    number: 10,
    code: '10',
    chapter: 'sample_a',
    isIntro: false,
    biome: 'sakura',
    name: 'Canyon Dive',
    mechanicTag: 'MOMENTUM',
    subtitle: 'Plunge from high above for blistering dive speed, then pull skyward!',
    tip: 'Diving builds huge speed while barely spending Energy — carry that momentum through low canyon rings!',
    clearReward: 52,
    starReward: 16,
    parTime: 26,
    timeLimit: null,
    start: { x: 420, z: -720, yaw: 0.14, clearance: 38 },
    mods: {},
    starRules: {
      star2: { type: 'rings', target: 8, label: 'Collect 8+ canyon rings' },
      star3: { type: 'ringsAndPar', target: 10, parTime: 26, label: '10+ rings in under 26s' },
    },
    rings: [
      { dist: 66, offset: 0, alt: 32 },
      { dist: 138, offset: -10, alt: 21 },
      { dist: 212, offset: -18, alt: 12 },
      { dist: 288, offset: -6, alt: 11 },
      { dist: 364, offset: 14, alt: 16 },
      { dist: 444, offset: 18, alt: 29 },
      { dist: 520, offset: 4, alt: 35 },
      { dist: 596, offset: -14, alt: 22 },
      { dist: 668, offset: -10, alt: 14 },
      { dist: 738, offset: 6, alt: 22 },
      { dist: 804, offset: 0, alt: 26 },
    ],
    thermals: [
      { dist: 408, offset: 16, radius: 15.5 },
      { dist: 706, offset: 0, radius: 15.0 },
    ],
    finish: { dist: 868, offset: 0, alt: 25, radius: 10.8 },
  },

  // =========================================================================
  // CHAPTER 3 — SAMPLE LEVELS II (11–15)
  // =========================================================================
  {
    id: 'lvl-11',
    number: 11,
    code: '11',
    chapter: 'sample_b',
    isIntro: false,
    biome: 'starlight',
    name: 'Starlight Express',
    mechanicTag: 'NIGHT SPRINT',
    subtitle: 'Blaze across neon crystal ridges under twilight disco stars!',
    tip: 'Starlight rings grant massive coins! Chain boosts between ridges to smash the 27s Par Time.',
    clearReward: 60,
    starReward: 18,
    parTime: 27,
    timeLimit: 40,
    start: { x: 0, z: -640, yaw: 0, clearance: 25 },
    mods: {},
    starRules: {
      star2: { type: 'rings', target: 8, label: 'Collect 8+ cosmic rings' },
      star3: { type: 'ringsAndPar', target: 9, parTime: 27, label: '9+ rings in under 27s' },
    },
    rings: [
      { dist: 72, offset: 0, alt: 21 },
      { dist: 150, offset: 16, alt: 19 },
      { dist: 230, offset: 24, alt: 22 },
      { dist: 312, offset: 6, alt: 18 },
      { dist: 392, offset: -18, alt: 17 },
      { dist: 472, offset: -22, alt: 25 },
      { dist: 552, offset: -4, alt: 29 },
      { dist: 632, offset: 16, alt: 21 },
      { dist: 710, offset: 12, alt: 19 },
      { dist: 786, offset: -4, alt: 21 },
      { dist: 856, offset: 0, alt: 22 },
    ],
    thermals: [
      { dist: 438, offset: -20, radius: 15.5 },
      { dist: 750, offset: 4, radius: 14.5 },
    ],
    finish: { dist: 924, offset: 0, alt: 22, radius: 10.8 },
  },

  {
    id: 'lvl-12',
    number: 12,
    code: '12',
    chapter: 'sample_b',
    isIntro: false,
    biome: 'cobalt',
    name: 'Thin Air',
    mechanicTag: 'ENERGY TRIAL',
    subtitle: 'Energy drains faster up here — glide smart and never miss a refill!',
    tip: 'Avoid climbing needlessly. Glide flat or dive softly between golden rings to preserve Energy.',
    clearReward: 64,
    starReward: 18,
    parTime: 30,
    timeLimit: null,
    start: { x: -240, z: -560, yaw: 0.12, clearance: 26 },
    mods: {
      energyDrainScale: 1.24,
    },
    starRules: {
      star2: { type: 'rings', target: 7, label: 'Collect 7+ golden rings' },
      star3: { type: 'ringsAndEnergy', target: 8, minEnergy: 0.4, label: '8+ rings & finish ≥ 40% Energy' },
    },
    rings: [
      { dist: 76, offset: 0, alt: 21 },
      { dist: 162, offset: -14, alt: 16 },
      { dist: 248, offset: 10, alt: 14 },
      { dist: 336, offset: 20, alt: 19 },
      { dist: 422, offset: 4, alt: 28 },
      { dist: 508, offset: -18, alt: 21 },
      { dist: 592, offset: -12, alt: 15 },
      { dist: 676, offset: 10, alt: 17 },
      { dist: 754, offset: 0, alt: 19 },
    ],
    thermals: [
      { dist: 382, offset: 12, radius: 15.5 },
    ],
    finish: { dist: 825, offset: 0, alt: 18, radius: 10.5 },
  },

  {
    id: 'lvl-13',
    number: 13,
    code: '13',
    chapter: 'sample_b',
    isIntro: false,
    biome: 'mint',
    name: 'Atoll Acrobatics',
    mechanicTag: 'AEROBATICS',
    subtitle: 'High thermals meet rapid Barrel Roll slaloms over coral islands.',
    tip: 'Time your Barrel Roll just before pink rings to snap across wide island gaps!',
    clearReward: 70,
    starReward: 20,
    parTime: 31,
    timeLimit: null,
    start: { x: -460, z: -860, yaw: -0.14, clearance: 23 },
    mods: {},
    starRules: {
      star2: { type: 'rollCatches', target: 4, label: 'Land 4+ Barrel Roll catches' },
      star3: { type: 'ringsAndRolls', target: 10, minRolls: 6, label: '10+ rings & 6+ Roll catches' },
    },
    rings: [
      { dist: 66, offset: 0, alt: 19 },
      { dist: 138, offset: -20, alt: 16, style: 'roll' },
      { dist: 210, offset: 16, alt: 15, style: 'roll' },
      { dist: 286, offset: 6, alt: 28 },
      { dist: 362, offset: -16, alt: 32, style: 'roll' },
      { dist: 436, offset: 20, alt: 24, style: 'roll' },
      { dist: 510, offset: 0, alt: 16 },
      { dist: 584, offset: -20, alt: 26, style: 'roll' },
      { dist: 658, offset: 16, alt: 33, style: 'roll' },
      { dist: 732, offset: -12, alt: 24 },
      { dist: 804, offset: 8, alt: 21, style: 'roll' },
      { dist: 872, offset: 0, alt: 22 },
    ],
    thermals: [
      { dist: 252, offset: 10, radius: 15.5 },
      { dist: 548, offset: -10, radius: 15.5 },
    ],
    finish: { dist: 938, offset: 0, alt: 23, radius: 10.6 },
  },

  {
    id: 'lvl-14',
    number: 14,
    code: '14',
    chapter: 'sample_b',
    isIntro: false,
    biome: 'starlight',
    name: 'Nebula Spire',
    mechanicTag: 'SKY GAUNTLET',
    subtitle: 'Weave up cosmic ridges from tranquil mirror lakes to the star summit.',
    tip: 'Combine every thermal with a quick Boost exit so you keep speed through the high rings.',
    clearReward: 78,
    starReward: 22,
    parTime: 34,
    timeLimit: null,
    start: { x: 180, z: -980, yaw: -0.1, clearance: 22 },
    mods: {},
    starRules: {
      star2: { type: 'rings', target: 9, label: 'Collect 9+ starlight rings' },
      star3: { type: 'ringsAndPar', target: 11, parTime: 34, label: '11+ rings in under 34s' },
    },
    rings: [
      { dist: 70, offset: 0, alt: 18 },
      { dist: 148, offset: -22, alt: 16 },
      { dist: 226, offset: -28, alt: 28 },
      { dist: 304, offset: -8, alt: 34 },
      { dist: 382, offset: 18, alt: 26, style: 'roll' },
      { dist: 462, offset: 28, alt: 18 },
      { dist: 542, offset: 12, alt: 30 },
      { dist: 622, offset: -14, alt: 38, style: 'roll' },
      { dist: 702, offset: -22, alt: 30 },
      { dist: 780, offset: 4, alt: 40 },
      { dist: 856, offset: 14, alt: 46 },
      { dist: 926, offset: 0, alt: 44 },
    ],
    thermals: [
      { dist: 192, offset: -26, radius: 15.5 },
      { dist: 504, offset: 20, radius: 15.5 },
      { dist: 744, offset: -8, radius: 16.0 },
    ],
    finish: { dist: 992, offset: 0, alt: 45, radius: 11.0 },
  },

  {
    id: 'lvl-15',
    number: 15,
    code: '15',
    chapter: 'sample_b',
    isIntro: false,
    biome: 'starlight',
    name: 'Grand Paper Finale',
    mechanicTag: 'MASTER TRIAL',
    subtitle: 'Every skill tested at once — dive, thermal, boost, roll & fly to glory!',
    tip: 'Upgrade in the Paper Hangar or equip a fast plane to demolish the 35s Ace Par Time!',
    clearReward: 100,
    starReward: 25,
    parTime: 35,
    timeLimit: 50,
    start: { x: -160, z: -1240, yaw: 0.08, clearance: 34 },
    mods: {
      energyDrainScale: 1.08,
    },
    starRules: {
      star2: { type: 'rings', target: 10, label: 'Collect 10+ rings' },
      star3: { type: 'master', target: 12, minRolls: 3, parTime: 35, label: '12+ rings, 3+ Rolls & under 35s' },
    },
    rings: [
      { dist: 68, offset: 0, alt: 28 },
      { dist: 142, offset: 18, alt: 18, style: 'roll' },
      { dist: 218, offset: -16, alt: 14, style: 'roll' },
      { dist: 294, offset: -24, alt: 18 },
      { dist: 372, offset: -6, alt: 30 },
      { dist: 450, offset: 20, alt: 34, style: 'roll' },
      { dist: 528, offset: 26, alt: 22 },
      { dist: 604, offset: 6, alt: 15 },
      { dist: 680, offset: -18, alt: 20, style: 'roll' },
      { dist: 758, offset: -12, alt: 33 },
      { dist: 834, offset: 16, alt: 37, style: 'roll' },
      { dist: 910, offset: 20, alt: 28 },
      { dist: 984, offset: -6, alt: 24, style: 'roll' },
      { dist: 1054, offset: 0, alt: 26 },
    ],
    thermals: [
      { dist: 336, offset: -16, radius: 15.5 },
      { dist: 722, offset: -16, radius: 15.5 },
      { dist: 1018, offset: -2, radius: 15.0 },
    ],
    finish: { dist: 1125, offset: 0, alt: 26, radius: 11.2 },
  },
];

export const LEVEL_MAP = Object.fromEntries(LEVELS.map((lvl) => [lvl.id, lvl]));

export function getLevelById(id) {
  return LEVEL_MAP[id] || LEVELS[0];
}

export function getLevelByNumber(num) {
  return LEVELS.find((lvl) => lvl.number === num) || LEVELS[0];
}

export function getNextLevel(levelId) {
  const idx = LEVELS.findIndex((lvl) => lvl.id === levelId);
  if (idx < 0 || idx >= LEVELS.length - 1) return null;
  return LEVELS[idx + 1];
}

/**
 * Resolves a declarative level definition into deterministic 3D world-space
 * coordinates for spawn, rings, thermals, guide chevrons, and Finish Gate.
 * Call after locking the active biome (`setLockedBiome(level.biome)`) so
 * `getTerrainHeight` returns heights for that exact biome!
 */
export function buildLevelCourse(level) {
  const startYaw = level.start.yaw || 0;
  const startZ = level.start.z || 0;
  const startX = level.start.useRiverCenter ? getRiverCenterX(startZ) : (level.start.x || 0);

  // Forward unit vector along course heading (matches plane.js: forward = (0,0,-1) rotated by YXZ yaw)
  const fwdX = -Math.sin(startYaw);
  const fwdZ = -Math.cos(startYaw);
  // Right unit vector perpendicular to course heading
  const rightX = Math.cos(startYaw);
  const rightZ = -Math.sin(startYaw);

  function toWorldXZ(dist, offset) {
    return {
      x: startX + fwdX * dist + rightX * offset,
      z: startZ + fwdZ * dist + rightZ * offset,
    };
  }

  function safeAltitudeY(wx, wz, altAboveGround) {
    const surfaceY = Math.max(WATER_LEVEL, getTerrainHeight(wx, wz));
    return surfaceY + Math.max(7.5, altAboveGround);
  }

  // 1. Resolve rings
  const rawPoints = level.rings.map((r) => {
    const p = toWorldXZ(r.dist, r.offset || 0);
    return {
      ...r,
      x: p.x,
      z: p.z,
      y: safeAltitudeY(p.x, p.z, r.alt ?? 18),
    };
  });

  // 2. Resolve Finish Gate
  const finishXZ = toWorldXZ(level.finish.dist, level.finish.offset || 0);
  const finishSurfaceY = Math.max(WATER_LEVEL, getTerrainHeight(finishXZ.x, finishXZ.z));
  const finishY = finishSurfaceY + Math.max(10, level.finish.alt ?? 20);
  const finishGate = {
    x: finishXZ.x,
    y: finishY,
    z: finishXZ.z,
    surfaceY: finishSurfaceY,
    yaw: startYaw,
    radius: level.finish.radius || 11.0,
    dist: level.finish.dist,
  };

  // Compute natural tangent yaw for each ring pointing toward the next waypoint
  const rings = rawPoints.map((r, idx) => {
    const next = idx < rawPoints.length - 1 ? rawPoints[idx + 1] : finishGate;
    const prev = idx > 0 ? rawPoints[idx - 1] : { x: startX, z: startZ };
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const tangentYaw = Math.atan2(-dx, -dz);
    return {
      id: `${level.id}:ring:${idx}`,
      index: idx,
      x: r.x,
      y: r.y,
      z: r.z,
      dist: r.dist,
      yaw: tangentYaw + (r.yawOffset || 0),
      phase: idx * 0.95,
      style: r.style === 'roll' ? 'roll' : 'gold',
      collected: false,
      collectAnim: 0,
    };
  });

  // Align finish gate to face the incoming approach from the last ring
  if (rings.length > 0) {
    const lastRing = rings[rings.length - 1];
    finishGate.yaw = Math.atan2(-(finishGate.x - lastRing.x), -(finishGate.z - lastRing.z));
  }

  // 3. Resolve Thermals
  const thermals = (level.thermals || []).map((th, idx) => {
    const p = toWorldXZ(th.dist, th.offset || 0);
    const groundY = Math.max(WATER_LEVEL, getTerrainHeight(p.x, p.z));
    return {
      id: `${level.id}:thermal:${idx}`,
      x: p.x,
      y: groundY - 2,
      z: p.z,
      dist: th.dist,
      radius: th.radius || 15.0,
      topY: groundY + (th.height || 74),
    };
  });

  // 4. Build sleek floating course guide chevrons between sequential waypoints
  const startSurfaceY = Math.max(WATER_LEVEL, getTerrainHeight(startX, startZ));
  const startY = Math.max(24, startSurfaceY + (level.start.clearance || 22));
  const spineNodes = [
    { x: startX, y: startY, z: startZ },
    ...rings.map((r) => ({ x: r.x, y: r.y, z: r.z })),
    { x: finishGate.x, y: finishGate.y, z: finishGate.z },
  ];

  const chevrons = [];
  for (let i = 0; i < spineNodes.length - 1; i++) {
    const a = spineNodes[i];
    const b = spineNodes[i + 1];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    if (segLen < 32) continue;
    const count = segLen > 78 ? 2 : 1;
    const yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z));
    const pitch = Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z));
    for (let k = 1; k <= count; k++) {
      const t = k / (count + 1);
      const cx = a.x + (b.x - a.x) * t;
      const cz = a.z + (b.z - a.z) * t;
      const interpY = a.y + (b.y - a.y) * t;
      const groundY = Math.max(WATER_LEVEL, getTerrainHeight(cx, cz));
      chevrons.push({
        x: cx,
        y: Math.max(groundY + 6.5, interpY),
        z: cz,
        yaw,
        pitch,
        phase: chevrons.length * 0.65,
        waypointIndex: i, // fades gently once player passes this segment
      });
    }
  }

  return {
    level,
    biome: BIOMES[level.biome] || BIOMES.cobalt,
    spawn: {
      x: startX,
      z: startZ,
      yaw: startYaw,
      clearance: level.start.clearance || 22,
    },
    spine: {
      startX,
      startZ,
      fwdX,
      fwdZ,
      rightX,
      rightZ,
      totalDist: finishGate.dist,
    },
    rings,
    thermals,
    chevrons,
    finishGate,
  };
}

/**
 * Evaluates a single star rule against a completed level run.
 */
function checkStarRule(rule, stats) {
  if (!rule) return true;
  switch (rule.type) {
    case 'rings':
      return stats.rings >= rule.target;
    case 'parTime':
      return stats.time <= rule.target;
    case 'rollCatches':
      return stats.rollCatches >= rule.target;
    case 'ringsAndEnergy':
      return stats.rings >= rule.target && stats.finishEnergy >= (rule.minEnergy || 0.3);
    case 'ringsAndRolls':
      return stats.rings >= rule.target && stats.rollCatches >= (rule.minRolls || 1);
    case 'ringsAndPar':
      return stats.rings >= rule.target && stats.time <= rule.parTime;
    case 'master':
      return (
        stats.rings >= rule.target &&
        stats.rollCatches >= (rule.minRolls || 1) &&
        stats.time <= rule.parTime
      );
    default:
      return false;
  }
}

/**
 * Evaluates 1–3 star rating upon clearing a level.
 * Star 1 is always awarded for crossing the Finish Gate.
 */
export function evaluateLevelStars(level, stats) {
  const s1 = { label: 'Cross the Finish Gate', met: true };
  const s2 = {
    label: level.starRules.star2.label,
    met: checkStarRule(level.starRules.star2, stats),
  };
  const s3 = {
    label: level.starRules.star3.label,
    met: checkStarRule(level.starRules.star3, stats),
  };

  let stars = 1;
  if (s2.met) stars += 1;
  if (s3.met) stars += 1;

  return {
    stars,
    criteria: [s1, s2, s3],
  };
}
