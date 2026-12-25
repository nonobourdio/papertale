import { BIOMES } from '../game/biomes.js';
import { PLANES, getLevelRecord, isLevelUnlocked } from '../game/progression.js';

/**
 * Fullscreen Biome-Illustrated Scrollable Campaign Map
 * ---------------------------------------------------------------------------
 * Architecture built to scale seamlessly from 15 to 200+ levels at 60 FPS:
 *  - Viewport-locked HiDPI HTML5 2D <canvas> renders smooth 2D bilinear biome
 *    sky transitions, Ben-Day comic halftones, drifting clouds, celestial
 *    motifs, parallax mountain ridges, world-anchored biome landmarks
 *    (windmills, torii arches, striped lighthouses, neon crystal spires),
 *    chapter signposts, and a smooth Catmull-Rom flight trace through every
 *    level — drawing ONLY the currently visible horizontal window.
 *  - Native horizontal scroll track (.campaign-map-scroller) hosts virtualized
 *    DOM comic medallion buttons (mounted only within the visible viewport
 *    window + hysteresis margin) so DOM size stays constant even at 200+ levels.
 *  - Supports mouse drag-to-pan with momentum, vertical-wheel horizontal
 *    scroll, touch swipe, edge scroll arrows, interactive biome minimap
 *    scrubber, chapter quick-jump pills, and keyboard navigation.
 */

const BIOME_SHORT = {
  cobalt: 'COBALT',
  sakura: 'SAKURA',
  mint: 'MINT',
  starlight: 'STARLIGHT',
};

// Deterministic 1D hash in [0, 1) for stable procedural map scenery
function hash1(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function hexToRgb(hex) {
  const clean = String(hex || '1a6dff').replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function threeColorToSrgb(threeCol, fallbackHex) {
  if (threeCol && typeof threeCol.getHexString === 'function') {
    return hexToRgb(threeCol.getHexString());
  }
  return hexToRgb(fallbackHex);
}

function rgbStr(rgb, alpha = 1) {
  const r = Math.round(rgb[0]);
  const g = Math.round(rgb[1]);
  const b = Math.round(rgb[2]);
  return alpha >= 0.999 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
}

function lerpRgb(out, a, b, t) {
  out[0] = a[0] + (b[0] - a[0]) * t;
  out[1] = a[1] + (b[1] - a[1]) * t;
  out[2] = a[2] + (b[2] - a[2]) * t;
  return out;
}

function buildBiomePaletteMap() {
  const map = {};
  for (const [id, b] of Object.entries(BIOMES)) {
    map[id] = {
      id,
      name: b.name,
      shortName: BIOME_SHORT[id] || b.name.split(' ')[0].toUpperCase(),
      accentHex: b.accentColor || '#1a6dff',
      accentRgb: hexToRgb(b.accentColor || '#1a6dff'),
      skyZenith: threeColorToSrgb(b.skyZenith, '#1a5cf0'),
      skyMid: threeColorToSrgb(b.skyMid, '#53b0ff'),
      skyHorizon: threeColorToSrgb(b.skyHorizon, '#b6e4ff'),
      horizonBlush: threeColorToSrgb(b.horizonBlush, '#ffb8dc'),
      sunColor: threeColorToSrgb(b.sunColor, '#fff5b8'),
      sunRingColor: threeColorToSrgb(b.sunRingColor, '#ffd23a'),
      terrainSand: threeColorToSrgb(b.terrainSand, '#ffe89e'),
      terrainLow: threeColorToSrgb(b.terrainLow, '#5ce085'),
      terrainMid: threeColorToSrgb(b.terrainMid, '#7ee868'),
      terrainHigh: threeColorToSrgb(b.terrainHigh, '#a9ed6f'),
      terrainCliff: threeColorToSrgb(b.terrainCliff, '#8e94e8'),
      waterDeep: threeColorToSrgb(b.waterDeep, '#1672e8'),
      waterShallow: threeColorToSrgb(b.waterShallow, '#4ed8ff'),
      waterFoam: threeColorToSrgb(b.waterFoam, '#fffdf6'),
      cloudTop: threeColorToSrgb(b.cloudTop, '#f7f4ff'),
      cloudBelly: threeColorToSrgb(b.cloudBelly, '#f2b3dd'),
      outlineColor: threeColorToSrgb(b.outlineColor, '#1b1540'),
      starVisibility: Number(b.starVisibility) || 0,
    };
  }
  return map;
}

function buildMiniPlaneSvg(plane) {
  const c = (plane && plane.colors) || PLANES.classic.colors;
  return `
    <svg viewBox="0 0 40 26" width="36" height="24" fill="none" aria-hidden="true">
      <path d="M36 5L4 12.5L15 16L36 5Z" fill="${c.wing}" stroke="#1b1540" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M36 5L15 16L18 23L36 5Z" fill="${c.keel}" stroke="#1b1540" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M36 5L21 17.8L29.5 20.5L36 5Z" fill="${c.rightStripe}" stroke="#1b1540" stroke-width="1.9" stroke-linejoin="round"/>
      <path d="M36 5L26 9.5L29 11L36 5Z" fill="${c.nose}"/>
    </svg>`;
}

function buildLockSvg() {
  return `
    <svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true">
      <rect x="3.2" y="7.2" width="9.6" height="6.8" rx="1.8" fill="currentColor"/>
      <path d="M5.4 7.2V5.3C5.4 3.7 6.5 2.5 8 2.5C9.5 2.5 10.6 3.7 10.6 5.3V7.2" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
    </svg>`;
}

export function createCampaignMap(callbacks) {
  const overlay = document.getElementById('levels-overlay');
  const canvas = document.getElementById('campaign-map-canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const scroller = document.getElementById('campaign-map-scroller');
  const track = document.getElementById('campaign-map-track');
  const nodesLayer = document.getElementById('campaign-map-nodes');

  const scrollLeftBtn = document.getElementById('map-scroll-left');
  const scrollRightBtn = document.getElementById('map-scroll-right');
  const topbar = document.getElementById('map-topbar');
  const bottomDock = document.getElementById('map-bottom-dock');

  const biomePill = document.getElementById('map-biome-pill');
  const biomeSwatch = document.getElementById('map-biome-swatch');
  const biomeLabel = document.getElementById('map-biome-label');

  const modeBtns = overlay.querySelectorAll('.map-mode-btn[data-map-mode]');
  const previewUnlockBtn = document.getElementById('preview-unlock-btn');
  const modalStarsCount = document.getElementById('modal-stars-count');
  const closeBtn = document.getElementById('close-levels-btn');

  const chapterPillsEl = document.getElementById('map-chapter-pills');
  const rangeLabelEl = document.getElementById('map-range-label');
  const minimapEl = document.getElementById('map-minimap');
  const minimapCanvas = document.getElementById('map-minimap-canvas');
  const minimapCtx = minimapCanvas.getContext('2d');
  const minimapThumb = document.getElementById('map-minimap-thumb');

  const inspPrevBtn = document.getElementById('map-prev-lvl');
  const inspNextBtn = document.getElementById('map-next-lvl');
  const inspNumEl = document.getElementById('map-insp-num');
  const inspTitleEl = document.getElementById('map-insp-title');
  const inspTagEl = document.getElementById('map-insp-tag');
  const inspBiomeSwatch = document.getElementById('map-insp-biome-swatch');
  const inspBiomeText = document.getElementById('map-insp-biome-text');
  const inspStarsEl = document.getElementById('map-insp-stars');
  const inspSubEl = document.getElementById('map-insp-sub');
  const inspGoalsEl = document.getElementById('map-insp-goals');
  const inspMetaEl = document.getElementById('map-insp-meta');
  const flyBtn = document.getElementById('map-fly-btn');

  const endlessPanel = document.getElementById('levels-panel-endless');
  const endlessBiomeGrid = document.getElementById('endless-biome-grid');

  const PALETTES = buildBiomePaletteMap();
  const FALLBACK_PALETTE = PALETTES.cobalt || Object.values(PALETTES)[0];

  // Offscreen bilinear sky buffer (reused every frame — zero allocation)
  const SKY_W = 128;
  const SKY_H = 44;
  const skyBufCanvas = document.createElement('canvas');
  skyBufCanvas.width = SKY_W;
  skyBufCanvas.height = SKY_H;
  const skyBufCtx = skyBufCanvas.getContext('2d');
  const skyImgData = skyBufCtx.createImageData(SKY_W, SKY_H);

  // Reusable Ben-Day halftone patterns (light cyan/white for sky, indigo for bottom ground)
  function createHalftonePattern(dotColor, spacing, radius) {
    const p = document.createElement('canvas');
    p.width = spacing;
    p.height = spacing;
    const pCtx = p.getContext('2d');
    pCtx.fillStyle = dotColor;
    pCtx.beginPath();
    pCtx.arc(spacing * 0.25, spacing * 0.25, radius, 0, Math.PI * 2);
    pCtx.arc(spacing * 0.75, spacing * 0.75, radius, 0, Math.PI * 2);
    pCtx.fill();
    return ctx.createPattern(p, 'repeat');
  }
  const skyHalftonePattern = createHalftonePattern('rgba(255, 253, 246, 0.17)', 14, 1.8);
  const groundHalftonePattern = createHalftonePattern('rgba(27, 21, 64, 0.13)', 12, 1.85);

  // Reusable scratch palette object (zero per-frame allocations)
  const _sample = {
    dominant: 'cobalt',
    skyZenith: [0, 0, 0],
    skyMid: [0, 0, 0],
    skyHorizon: [0, 0, 0],
    horizonBlush: [0, 0, 0],
    sunColor: [0, 0, 0],
    sunRingColor: [0, 0, 0],
    terrainSand: [0, 0, 0],
    terrainLow: [0, 0, 0],
    terrainMid: [0, 0, 0],
    terrainHigh: [0, 0, 0],
    terrainCliff: [0, 0, 0],
    waterDeep: [0, 0, 0],
    waterShallow: [0, 0, 0],
    waterFoam: [0, 0, 0],
    cloudTop: [0, 0, 0],
    cloudBelly: [0, 0, 0],
    outlineColor: [0, 0, 0],
    starVisibility: 0,
    wCobalt: 1,
    wSakura: 0,
    wMint: 0,
    wStarlight: 0,
  };
  const _skyTmp = [0, 0, 0];

  // Runtime state
  let isOpen = false;
  let activeMode = 'campaign'; // 'campaign' | 'endless'
  let viewportW = window.innerWidth;
  let viewportH = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  let levels = [];
  let chapters = [];
  let nodes = []; // { level, index, x, y, biome, chapter }
  let chapterRuns = []; // { id, code, name, startIdx, endIdx, startX, endX }
  let worldWidth = 1400;
  let topSafe = 104;
  let bottomSafe = 540;

  let selectedLevelId = null;
  let currentProgress = null;
  let lastCenterBiomeId = '';
  let lastActiveChapterId = '';
  let lastRangeText = '';

  // Virtualized node pool
  const mountedNodes = new Map(); // level.id -> { el, stateKey, x, y }

  // Animation & inertia scrolling
  let rafId = null;
  let lastFrameMs = 0;
  let animTime = 0;

  let smoothTargetScroll = null;
  let dragPointerId = null;
  let dragStartX = 0;
  let dragStartScroll = 0;
  let dragLastX = 0;
  let dragLastTime = 0;
  let isDraggingMap = false;
  let justDraggedMap = false;
  let panVelocity = 0; // px per ms
  let isMinimapScrubbing = false;

  function getPalette(biomeId) {
    return PALETTES[biomeId] || FALLBACK_PALETTE;
  }

  // =========================================================================
  // 1. LAYOUT ENGINE (WORKS CLEANLY FOR 15 OR 200+ LEVELS)
  // =========================================================================

  function computeLayout() {
    levels = callbacks.getLevels() || [];
    chapters = callbacks.getChapters() || [];
    const chapterById = Object.fromEntries(chapters.map((c) => [c.id, c]));

    viewportW = Math.max(320, overlay.clientWidth || window.innerWidth);
    viewportH = Math.max(320, overlay.clientHeight || window.innerHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(viewportW * dpr);
    canvas.height = Math.round(viewportH * dpr);
    canvas.style.width = `${viewportW}px`;
    canvas.style.height = `${viewportH}px`;

    const isCompact = viewportW <= 760;
    const isShort = viewportH <= 620;

    // Measure floating chrome bounds so nodes NEVER collide with header or inspector dock
    const topBarRect = topbar.getBoundingClientRect();
    const dockRect = bottomDock.getBoundingClientRect();
    const topChromeH = topBarRect.height > 10 ? topBarRect.height : isCompact ? 94 : 66;
    const bottomChromeH = dockRect.height > 10 ? dockRect.height : isCompact ? 176 : 146;

    topSafe = topChromeH + (isShort ? 44 : 66);
    bottomSafe = viewportH - bottomChromeH - (isShort ? 46 : 64);

    const corridorH = Math.max(72, bottomSafe - topSafe);
    const midY = topSafe + corridorH * 0.5;
    const ampY = Math.min(corridorH * 0.36, isCompact ? 76 : 112);

    const nodeSpacingX = isCompact ? 168 : 224;
    const chapterGapX = isCompact ? 54 : 84;
    const padLeft = Math.max(isCompact ? 105 : 150, Math.round(viewportW * 0.16));
    const padRight = Math.max(isCompact ? 130 : 200, Math.round(viewportW * 0.2));

    nodes = [];
    chapterRuns = [];

    let curX = padLeft;
    let curChapterRun = null;

    for (let i = 0; i < levels.length; i++) {
      const lvl = levels[i];
      if (i > 0) {
        curX += nodeSpacingX;
        if (lvl.chapter !== levels[i - 1].chapter) {
          curX += chapterGapX;
        }
      }

      // Smooth organic flight wave across arbitrarily many levels
      const wave = Math.sin(i * 1.12 + 0.35) * 0.72 + Math.cos(i * 0.47 - 0.6) * 0.28;
      const y = clamp(midY + wave * ampY, topSafe + 18, bottomSafe - 18);

      const node = {
        level: lvl,
        index: i,
        x: curX,
        y,
        biome: lvl.biome || 'cobalt',
        chapter: lvl.chapter || 'chapter',
      };
      nodes.push(node);

      // Track contiguous chapter runs
      if (!curChapterRun || curChapterRun.id !== node.chapter) {
        const chDef = chapterById[node.chapter];
        const chNum = chapterRuns.length + 1;
        curChapterRun = {
          id: node.chapter,
          code: chDef ? chDef.code : `CH.${String(chNum).padStart(2, '0')}`,
          name: chDef ? chDef.name : `Chapter ${chNum}`,
          subtitle: chDef ? chDef.subtitle : '',
          startIdx: i,
          endIdx: i,
          startX: curX,
          endX: curX,
        };
        chapterRuns.push(curChapterRun);
      } else {
        curChapterRun.endIdx = i;
        curChapterRun.endX = curX;
      }
    }

    const lastX = nodes.length > 0 ? nodes[nodes.length - 1].x : viewportW * 0.5;
    worldWidth = Math.max(viewportW, Math.round(lastX + padRight));
    track.style.width = `${worldWidth}px`;

    // Reposition any already-mounted DOM nodes immediately
    for (const [id, entry] of mountedNodes.entries()) {
      const node = nodes.find((n) => n.level.id === id);
      if (node) {
        entry.x = node.x;
        entry.y = node.y;
        entry.el.style.transform = `translate3d(${node.x.toFixed(1)}px, ${node.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      }
    }

    buildChapterPills();
    renderMinimapCanvas();
    syncMinimapThumb();
    syncEdgeButtons();
  }

  // O(log N) binary search for node segment containing worldX
  function findSegmentIndex(wx) {
    const n = nodes.length;
    if (n <= 1 || wx <= nodes[0].x) return 0;
    if (wx >= nodes[n - 1].x) return n - 1;
    let lo = 0;
    let hi = n - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (nodes[mid].x <= wx) lo = mid;
      else hi = mid;
    }
    return lo;
  }

  function sampleBiomeAtX(wx, out = _sample) {
    const n = nodes.length;
    if (n === 0) {
      copyPaletteToSample(FALLBACK_PALETTE, out);
      return out;
    }
    if (n === 1 || wx <= nodes[0].x) {
      copyPaletteToSample(getPalette(nodes[0].biome), out);
      return out;
    }
    if (wx >= nodes[n - 1].x) {
      copyPaletteToSample(getPalette(nodes[n - 1].biome), out);
      return out;
    }

    const idx = findSegmentIndex(wx);
    const a = nodes[idx];
    const b = nodes[idx + 1];
    if (!b || a.biome === b.biome) {
      copyPaletteToSample(getPalette(a.biome), out);
      return out;
    }

    const rawT = (wx - a.x) / Math.max(1, b.x - a.x);
    const t = smoothstep(0.16, 0.84, rawT);
    const pA = getPalette(a.biome);
    const pB = getPalette(b.biome);

    out.dominant = t < 0.5 ? a.biome : b.biome;
    lerpRgb(out.skyZenith, pA.skyZenith, pB.skyZenith, t);
    lerpRgb(out.skyMid, pA.skyMid, pB.skyMid, t);
    lerpRgb(out.skyHorizon, pA.skyHorizon, pB.skyHorizon, t);
    lerpRgb(out.horizonBlush, pA.horizonBlush, pB.horizonBlush, t);
    lerpRgb(out.sunColor, pA.sunColor, pB.sunColor, t);
    lerpRgb(out.sunRingColor, pA.sunRingColor, pB.sunRingColor, t);
    lerpRgb(out.terrainSand, pA.terrainSand, pB.terrainSand, t);
    lerpRgb(out.terrainLow, pA.terrainLow, pB.terrainLow, t);
    lerpRgb(out.terrainMid, pA.terrainMid, pB.terrainMid, t);
    lerpRgb(out.terrainHigh, pA.terrainHigh, pB.terrainHigh, t);
    lerpRgb(out.terrainCliff, pA.terrainCliff, pB.terrainCliff, t);
    lerpRgb(out.waterDeep, pA.waterDeep, pB.waterDeep, t);
    lerpRgb(out.waterShallow, pA.waterShallow, pB.waterShallow, t);
    lerpRgb(out.waterFoam, pA.waterFoam, pB.waterFoam, t);
    lerpRgb(out.cloudTop, pA.cloudTop, pB.cloudTop, t);
    lerpRgb(out.cloudBelly, pA.cloudBelly, pB.cloudBelly, t);
    lerpRgb(out.outlineColor, pA.outlineColor, pB.outlineColor, t);
    out.starVisibility = pA.starVisibility + (pB.starVisibility - pA.starVisibility) * t;

    out.wCobalt = (a.biome === 'cobalt' ? 1 - t : 0) + (b.biome === 'cobalt' ? t : 0);
    out.wSakura = (a.biome === 'sakura' ? 1 - t : 0) + (b.biome === 'sakura' ? t : 0);
    out.wMint = (a.biome === 'mint' ? 1 - t : 0) + (b.biome === 'mint' ? t : 0);
    out.wStarlight = (a.biome === 'starlight' ? 1 - t : 0) + (b.biome === 'starlight' ? t : 0);
    return out;
  }

  function copyPaletteToSample(p, out) {
    out.dominant = p.id;
    out.skyZenith[0] = p.skyZenith[0]; out.skyZenith[1] = p.skyZenith[1]; out.skyZenith[2] = p.skyZenith[2];
    out.skyMid[0] = p.skyMid[0]; out.skyMid[1] = p.skyMid[1]; out.skyMid[2] = p.skyMid[2];
    out.skyHorizon[0] = p.skyHorizon[0]; out.skyHorizon[1] = p.skyHorizon[1]; out.skyHorizon[2] = p.skyHorizon[2];
    out.horizonBlush[0] = p.horizonBlush[0]; out.horizonBlush[1] = p.horizonBlush[1]; out.horizonBlush[2] = p.horizonBlush[2];
    out.sunColor[0] = p.sunColor[0]; out.sunColor[1] = p.sunColor[1]; out.sunColor[2] = p.sunColor[2];
    out.sunRingColor[0] = p.sunRingColor[0]; out.sunRingColor[1] = p.sunRingColor[1]; out.sunRingColor[2] = p.sunRingColor[2];
    out.terrainSand[0] = p.terrainSand[0]; out.terrainSand[1] = p.terrainSand[1]; out.terrainSand[2] = p.terrainSand[2];
    out.terrainLow[0] = p.terrainLow[0]; out.terrainLow[1] = p.terrainLow[1]; out.terrainLow[2] = p.terrainLow[2];
    out.terrainMid[0] = p.terrainMid[0]; out.terrainMid[1] = p.terrainMid[1]; out.terrainMid[2] = p.terrainMid[2];
    out.terrainHigh[0] = p.terrainHigh[0]; out.terrainHigh[1] = p.terrainHigh[1]; out.terrainHigh[2] = p.terrainHigh[2];
    out.terrainCliff[0] = p.terrainCliff[0]; out.terrainCliff[1] = p.terrainCliff[1]; out.terrainCliff[2] = p.terrainCliff[2];
    out.waterDeep[0] = p.waterDeep[0]; out.waterDeep[1] = p.waterDeep[1]; out.waterDeep[2] = p.waterDeep[2];
    out.waterShallow[0] = p.waterShallow[0]; out.waterShallow[1] = p.waterShallow[1]; out.waterShallow[2] = p.waterShallow[2];
    out.waterFoam[0] = p.waterFoam[0]; out.waterFoam[1] = p.waterFoam[1]; out.waterFoam[2] = p.waterFoam[2];
    out.cloudTop[0] = p.cloudTop[0]; out.cloudTop[1] = p.cloudTop[1]; out.cloudTop[2] = p.cloudTop[2];
    out.cloudBelly[0] = p.cloudBelly[0]; out.cloudBelly[1] = p.cloudBelly[1]; out.cloudBelly[2] = p.cloudBelly[2];
    out.outlineColor[0] = p.outlineColor[0]; out.outlineColor[1] = p.outlineColor[1]; out.outlineColor[2] = p.outlineColor[2];
    out.starVisibility = p.starVisibility;
    out.wCobalt = p.id === 'cobalt' ? 1 : 0;
    out.wSakura = p.id === 'sakura' ? 1 : 0;
    out.wMint = p.id === 'mint' ? 1 : 0;
    out.wStarlight = p.id === 'starlight' ? 1 : 0;
  }

  // Helper to build a horizontal gradient matching blended biome colors across the visible screen
  function buildHorizontalBiomeGradient(scrollX, fieldName, alpha = 1) {
    const grad = ctx.createLinearGradient(0, 0, viewportW, 0);
    const stops = 16;
    for (let s = 0; s <= stops; s++) {
      const frac = s / stops;
      sampleBiomeAtX(scrollX + frac * viewportW, _sample);
      grad.addColorStop(frac, rgbStr(_sample[fieldName], alpha));
    }
    return grad;
  }

  // =========================================================================
  // 2. ILLUSTRATED BIOME CANVAS RENDERER
  // =========================================================================

  function drawBilinearSky(scrollX) {
    const data = skyImgData.data;
    for (let cx = 0; cx < SKY_W; cx++) {
      const wx = scrollX + (cx / (SKY_W - 1)) * viewportW;
      sampleBiomeAtX(wx, _sample);

      for (let cy = 0; cy < SKY_H; cy++) {
        const v = cy / (SKY_H - 1);
        if (v < 0.44) {
          lerpRgb(_skyTmp, _sample.skyZenith, _sample.skyMid, v / 0.44);
        } else if (v < 0.84) {
          lerpRgb(_skyTmp, _sample.skyMid, _sample.skyHorizon, (v - 0.44) / 0.4);
        } else {
          lerpRgb(_skyTmp, _sample.skyHorizon, _sample.horizonBlush, ((v - 0.84) / 0.16) * 0.45);
        }
        const idx = (cy * SKY_W + cx) * 4;
        data[idx] = _skyTmp[0];
        data[idx + 1] = _skyTmp[1];
        data[idx + 2] = _skyTmp[2];
        data[idx + 3] = 255;
      }
    }
    skyBufCtx.putImageData(skyImgData, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(skyBufCanvas, 0, 0, viewportW, viewportH * 0.84);

    // Subtle comic Ben-Day halftone sheen across upper sky
    if (skyHalftonePattern) {
      ctx.save();
      const skyMaskH = viewportH * 0.36;
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = skyHalftonePattern;
      ctx.fillRect(0, 0, viewportW, skyMaskH);
      ctx.restore();
    }
  }

  function drawCelestialsAndStars(scrollX, time) {
    // 1. Twinkling 4-point disco stars wherever starVisibility > 0.04
    const starStep = 58;
    const startCell = Math.floor((scrollX - 40) / starStep);
    const endCell = Math.ceil((scrollX + viewportW + 40) / starStep);

    for (let cell = startCell; cell <= endCell; cell++) {
      const wx = cell * starStep + hash1(cell * 3.17) * (starStep * 0.78);
      sampleBiomeAtX(wx, _sample);
      if (_sample.starVisibility < 0.06) continue;

      const sx = wx - scrollX;
      const sy = 26 + hash1(cell * 7.31 + 1.1) * (viewportH * 0.44);
      const twinkle = 0.55 + 0.45 * Math.sin(time * (1.8 + hash1(cell * 2.1) * 2.2) + cell * 1.7);
      const alpha = clamp(_sample.starVisibility * twinkle, 0, 1);
      const isDisco = hash1(cell * 11.7) > 0.72;

      ctx.save();
      ctx.globalAlpha = alpha;
      if (isDisco) {
        const r = 4.5 + hash1(cell * 5.3) * 4.5;
        ctx.fillStyle = hash1(cell * 13.9) > 0.5 ? '#ffd23a' : '#62e3ff';
        ctx.beginPath();
        ctx.moveTo(sx, sy - r);
        ctx.quadraticCurveTo(sx, sy, sx + r, sy);
        ctx.quadraticCurveTo(sx, sy, sx, sy + r);
        ctx.quadraticCurveTo(sx, sy, sx - r, sy);
        ctx.quadraticCurveTo(sx, sy, sx, sy - r);
        ctx.fill();
      } else {
        const r = 1.4 + hash1(cell * 4.9) * 1.6;
        ctx.fillStyle = '#fffdf6';
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 2. Single Atmospheric Comic Sun / Crescent Moon (smoothly morphs day <-> starlight night)
    const centerWx = scrollX + viewportW * 0.5;
    sampleBiomeAtX(centerWx, _sample);
    const skyCx = viewportW * 0.8 + Math.sin(scrollX * 0.0014) * 36;
    const skyCy = Math.max(88, topSafe - 10) + Math.cos(scrollX * 0.0011) * 8;
    const nightT = smoothstep(0.18, 0.78, _sample.starVisibility);

    ctx.save();
    // Daytime Comic Sun (fades gently into Crescent Moon in Starlight regions)
    if (nightT < 0.99) {
      const sunAlpha = 1 - nightT;
      const r = 24;
      ctx.save();
      ctx.globalAlpha = sunAlpha;
      ctx.translate(skyCx, skyCy + nightT * 18);

      // Soft warm glow behind sun
      ctx.fillStyle = rgbStr(_sample.sunRingColor, 0.22);
      ctx.beginPath();
      ctx.arc(0, 0, r + 17, 0, Math.PI * 2);
      ctx.fill();

      // Rotating dashed comic halo
      ctx.strokeStyle = rgbStr(_sample.sunRingColor, 0.9);
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 7]);
      ctx.lineDashOffset = -time * 12;
      ctx.beginPath();
      ctx.arc(0, 0, r + 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Sun disc
      ctx.fillStyle = rgbStr(_sample.sunColor, 0.98);
      ctx.strokeStyle = '#1b1540';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Starlight Crescent Moon (rises smoothly as you scroll into twilight/starlight biomes)
    if (nightT > 0.01) {
      const r = 24;
      ctx.save();
      ctx.globalAlpha = nightT;
      ctx.translate(skyCx, skyCy + (1 - nightT) * 18);

      // Soft neon indigo-cyan glow
      ctx.fillStyle = 'rgba(98, 227, 255, 0.16)';
      ctx.beginPath();
      ctx.arc(0, 0, r + 18, 0, Math.PI * 2);
      ctx.fill();

      // Dashed cyan orbital ring
      ctx.strokeStyle = 'rgba(98, 227, 255, 0.72)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([7, 6]);
      ctx.lineDashOffset = -time * 10;
      ctx.beginPath();
      ctx.arc(0, 0, r + 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Crisp geometric crescent moon (outer arc + smooth inner crescent cutout)
      ctx.fillStyle = '#fff3b0';
      ctx.strokeStyle = '#1b1540';
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0.32 * Math.PI, 1.68 * Math.PI, false);
      ctx.bezierCurveTo(-4, -r * 0.62, -4, r * 0.62, Math.cos(0.32 * Math.PI) * r, Math.sin(0.32 * Math.PI) * r);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawCartoonClouds(scrollX, time) {
    const cloudSpan = 210;
    const parallax = 0.42;
    const drift = time * 6.5;
    const minWorld = scrollX * parallax - drift - 140;
    const maxWorld = scrollX * parallax - drift + viewportW + 140;
    const startIdx = Math.floor(minWorld / cloudSpan);
    const endIdx = Math.ceil(maxWorld / cloudSpan);

    for (let i = startIdx; i <= endIdx; i++) {
      const baseX = i * cloudSpan + hash1(i * 5.7 + 2.3) * 110;
      const sx = baseX + drift - scrollX * parallax;
      const worldRefX = scrollX + sx;
      sampleBiomeAtX(worldRefX, _sample);

      const sy = 64 + hash1(i * 8.13) * Math.max(70, viewportH * 0.25);
      const scale = 0.72 + hash1(i * 3.91) * 0.58;
      const w = 78 * scale;
      const h = 28 * scale;

      ctx.save();
      ctx.translate(sx, sy);
      ctx.globalAlpha = _sample.starVisibility > 0.6 ? 0.72 : 0.92;

      // Soft pink/tinted belly shadow offset
      ctx.fillStyle = rgbStr(_sample.cloudBelly, 1);
      drawCloudShape(0, 4 * scale, w, h);
      ctx.fill();

      // Crisp bright top puff + stylized ink contour
      ctx.fillStyle = rgbStr(_sample.cloudTop, 1);
      drawCloudShape(0, 0, w, h);
      ctx.fill();

      ctx.strokeStyle = rgbStr(_sample.outlineColor, 0.48);
      ctx.lineWidth = 1.9;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawCloudShape(cx, cy, w, h) {
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.46, cy + h * 0.34);
    ctx.bezierCurveTo(cx - w * 0.6, cy + h * 0.34, cx - w * 0.58, cy - h * 0.14, cx - w * 0.3, cy - h * 0.14);
    ctx.bezierCurveTo(cx - w * 0.22, cy - h * 0.68, cx + w * 0.2, cy - h * 0.66, cx + w * 0.26, cy - h * 0.16);
    ctx.bezierCurveTo(cx + w * 0.56, cy - h * 0.2, cx + w * 0.6, cy + h * 0.34, cx + w * 0.44, cy + h * 0.34);
    ctx.closePath();
  }

  function farRidgeHeight(wx, s) {
    const rolling = Math.sin(wx * 0.0052) * 34 + Math.sin(wx * 0.0117 + 1.4) * 16;
    // Sakura stepped canyon mesas
    const mesaRaw = Math.sin(wx * 0.0068 + 0.5);
    const mesa = Math.tanh(mesaRaw * 3.1) * 40 + Math.sin(wx * 0.014) * 8;
    // Mint low breezy island horizon
    const island = Math.sin(wx * 0.006 + 2.1) * 16 + 16;
    // Starlight jagged crystal peaks
    const tri = Math.abs(((wx * 0.0045) % 2 + 2) % 2 - 1) * 2 - 1;
    const peaks = tri * 44 + Math.sin(wx * 0.016) * 14;

    return (
      rolling * s.wCobalt +
      mesa * s.wSakura +
      island * s.wMint +
      peaks * s.wStarlight
    );
  }

  function midHillHeight(wx, s) {
    const rolling = Math.sin(wx * 0.0074 + 0.8) * 26 + Math.cos(wx * 0.0155) * 12;
    const mesa = Math.tanh(Math.sin(wx * 0.0085 - 0.6) * 2.8) * 28;
    const lagoon = Math.sin(wx * 0.009 + 1.2) * 14 + 14;
    const crystal = (Math.abs(((wx * 0.0055 + 0.3) % 2 + 2) % 2 - 1) * 2 - 1) * 30;
    return (
      rolling * s.wCobalt +
      mesa * s.wSakura +
      lagoon * s.wMint +
      crystal * s.wStarlight
    );
  }

  function drawTerrainLayers(scrollX, time) {
    const step = 14;
    const farBaseY = viewportH * 0.58;
    const midBaseY = viewportH * 0.70;
    const waterBaseY = viewportH * 0.76;
    const foreBaseY = viewportH * 0.87;

    // 1. Far mountain / mesa / peak silhouette (gentle 0.66x parallax)
    ctx.beginPath();
    ctx.moveTo(-step, viewportH);
    for (let sx = -step; sx <= viewportW + step; sx += step) {
      const worldX = scrollX + sx;
      const paraX = scrollX * 0.66 + sx;
      sampleBiomeAtX(worldX, _sample);
      const y = farBaseY - farRidgeHeight(paraX, _sample);
      ctx.lineTo(sx, y);
    }
    ctx.lineTo(viewportW + step, viewportH);
    ctx.closePath();
    ctx.fillStyle = buildHorizontalBiomeGradient(scrollX, 'terrainCliff', 0.92);
    ctx.fill();
    ctx.strokeStyle = 'rgba(27, 21, 64, 0.38)';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // 2. Mid-ground lush painted landscape (world-aligned 1.0x so landmarks plant right onto it)
    ctx.beginPath();
    ctx.moveTo(-step, viewportH);
    for (let sx = -step; sx <= viewportW + step; sx += step) {
      const worldX = scrollX + sx;
      sampleBiomeAtX(worldX, _sample);
      const y = midBaseY - midHillHeight(worldX, _sample);
      ctx.lineTo(sx, y);
    }
    ctx.lineTo(viewportW + step, viewportH);
    ctx.closePath();
    ctx.fillStyle = buildHorizontalBiomeGradient(scrollX, 'terrainMid', 1);
    ctx.fill();
    ctx.strokeStyle = 'rgba(27, 21, 64, 0.58)';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // 3. Sparkling Cel Water / Lagoon / River Ribbon across lower valley
    ctx.beginPath();
    ctx.moveTo(-step, viewportH);
    for (let sx = -step; sx <= viewportW + step; sx += step) {
      const worldX = scrollX + sx;
      sampleBiomeAtX(worldX, _sample);
      const swell = Math.sin(worldX * 0.018 + time * 1.4) * 3.5;
      // Water rises prominently in Mint lagoons, glides softly in Cobalt/Starlight, sits lower in Sakura canyon
      const biomeLift = _sample.wMint * 38 + _sample.wCobalt * 14 + _sample.wStarlight * 16 - _sample.wSakura * 10;
      const y = waterBaseY - biomeLift + swell;
      ctx.lineTo(sx, y);
    }
    ctx.lineTo(viewportW + step, viewportH);
    ctx.closePath();
    ctx.fillStyle = buildHorizontalBiomeGradient(scrollX, 'waterShallow', 0.94);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 253, 246, 0.72)';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Animated comic water shimmer strokes
    const waveStep = 76;
    const wStart = Math.floor((scrollX - 40) / waveStep);
    const wEnd = Math.ceil((scrollX + viewportW + 40) / waveStep);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.2;
    for (let wi = wStart; wi <= wEnd; wi++) {
      const wx = wi * waveStep + Math.sin(time * 0.9 + wi) * 10;
      sampleBiomeAtX(wx, _sample);
      if (_sample.wSakura > 0.75) continue;
      const sx = wx - scrollX;
      const biomeLift = _sample.wMint * 34 + _sample.wCobalt * 10 + _sample.wStarlight * 12;
      const wy = waterBaseY - biomeLift + 16 + hash1(wi * 6.4) * 28;
      ctx.strokeStyle = rgbStr(_sample.waterFoam, 0.58);
      ctx.beginPath();
      ctx.moveTo(sx - 12, wy);
      ctx.quadraticCurveTo(sx, wy - 3, sx + 12, wy);
      ctx.stroke();
    }
    ctx.restore();

    // 4. World-space Iconic Biome Landmarks (placed along the mid-ground terrain)
    drawBiomeLandmarks(scrollX, midBaseY, waterBaseY, time);

    // 5. Calm Foreground Rolling Edge with Comic Halftone Shading (frames bottom inspector dock)
    ctx.beginPath();
    ctx.moveTo(-step, viewportH);
    for (let sx = -step; sx <= viewportW + step; sx += step) {
      const worldX = scrollX + sx;
      const y = foreBaseY - Math.sin(worldX * 0.0082 + 2.1) * 14 - Math.cos(worldX * 0.017) * 6;
      ctx.lineTo(sx, y);
    }
    ctx.lineTo(viewportW + step, viewportH);
    ctx.closePath();
    ctx.fillStyle = buildHorizontalBiomeGradient(scrollX, 'terrainLow', 0.96);
    ctx.fill();
    if (groundHalftonePattern) {
      ctx.fillStyle = groundHalftonePattern;
      ctx.fill();
    }
    ctx.strokeStyle = '#1b1540';
    ctx.lineWidth = 2.8;
    ctx.stroke();
  }

  // World-space scenic landmarks anchored deterministically to level biome regions
  function drawBiomeLandmarks(scrollX, midBaseY, waterBaseY, time) {
    if (nodes.length === 0) return;

    const minVisX = scrollX - 150;
    const maxVisX = scrollX + viewportW + 150;
    const startIdx = Math.max(0, findSegmentIndex(minVisX) - 1);
    const endIdx = Math.min(nodes.length - 1, findSegmentIndex(maxVisX) + 2);

    for (let i = startIdx; i <= endIdx; i++) {
      const node = nodes[i];
      // Offset landmark horizontally between levels so it frames the route without colliding with nodes
      const offsetDir = i % 2 === 0 ? -0.44 : 0.44;
      const spacing = i < nodes.length - 1 ? nodes[i + 1].x - node.x : 200;
      const lx = node.x + offsetDir * Math.min(spacing, 210);
      const sx = lx - scrollX;
      if (sx < -130 || sx > viewportW + 130) continue;

      sampleBiomeAtX(lx, _sample);
      const groundY = midBaseY - midHillHeight(lx, _sample) + 6;
      const variant = Math.floor(hash1(i * 19.37 + 4.1) * 3);

      ctx.save();
      if (node.biome === 'cobalt') {
        if (variant === 0) {
          drawWindmill(sx, groundY, time + i * 0.8);
        } else if (variant === 1) {
          drawCottage(sx, groundY, i);
        } else {
          drawTreeCluster(sx, groundY, '#3ed97b', '#86f272', '#734b5c');
        }
      } else if (node.biome === 'sakura') {
        if (variant === 0) {
          drawToriiGate(sx, groundY);
        } else {
          drawTreeCluster(sx, groundY, '#ff6ea8', '#ffb3d1', '#6e3656');
        }
        drawDriftingPetals(sx, groundY - 40, time, i);
      } else if (node.biome === 'mint') {
        if (variant === 0) {
          drawLighthouse(sx, groundY, time + i);
        } else if (variant === 1) {
          drawTreeCluster(sx, groundY, '#26d4a8', '#8cf5c8', '#7a5248');
          drawPaperSailboat(sx + 32, waterBaseY - 16 + Math.sin(time * 2 + i) * 3, time + i);
        } else {
          drawPaperSailboat(sx, waterBaseY - 18 + Math.sin(time * 2.2 + i) * 3, time + i);
        }
      } else if (node.biome === 'starlight') {
        drawCrystalSpire(sx, groundY, variant, time + i * 1.1);
      } else {
        drawTreeCluster(sx, groundY, rgbStr(_sample.terrainMid), rgbStr(_sample.terrainHigh), '#734b5c');
      }
      ctx.restore();
    }
  }

  function drawWindmill(x, y, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1b1540';
    ctx.lineWidth = 2.2;

    // Tapered cream tower
    ctx.fillStyle = '#fffdf6';
    ctx.beginPath();
    ctx.moveTo(-11, 2);
    ctx.lineTo(-7, -34);
    ctx.lineTo(7, -34);
    ctx.lineTo(11, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cute glowing door/window
    ctx.fillStyle = '#ffd23a';
    ctx.fillRect(-3.5, -13, 7, 10);
    ctx.strokeRect(-3.5, -13, 7, 10);

    // Roof cap
    ctx.fillStyle = '#ff4fa6';
    ctx.beginPath();
    ctx.moveTo(-9, -34);
    ctx.lineTo(0, -45);
    ctx.lineTo(9, -34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Slowly spinning 4-blade sails
    ctx.save();
    ctx.translate(0, -32);
    ctx.rotate(time * 0.72);
    for (let b = 0; b < 4; b++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#fffdf6';
      ctx.fillRect(-2.5, -24, 6.5, 20);
      ctx.strokeRect(-2.5, -24, 6.5, 20);
    }
    ctx.fillStyle = '#62e3ff';
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  function drawCottage(x, y, seed) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1b1540';
    ctx.lineWidth = 2.2;

    // Wall
    ctx.fillStyle = '#fffdf6';
    ctx.fillRect(-14, -20, 28, 22);
    ctx.strokeRect(-14, -20, 28, 22);

    // Pitched comic roof
    ctx.fillStyle = seed % 2 === 0 ? '#1a6dff' : '#ff4fa6';
    ctx.beginPath();
    ctx.moveTo(-18, -19);
    ctx.lineTo(0, -34);
    ctx.lineTo(18, -19);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Warm yellow windows
    ctx.fillStyle = '#ffd23a';
    ctx.fillRect(-8, -13, 6, 6);
    ctx.strokeRect(-8, -13, 6, 6);
    ctx.fillRect(2, -13, 6, 6);
    ctx.strokeRect(2, -13, 6, 6);
    ctx.restore();
  }

  function drawTreeCluster(x, y, colA, colB, trunkCol) {
    const offsets = [
      { dx: -14, dy: 2, s: 0.85, col: colA },
      { dx: 12, dy: 3, s: 0.76, col: colB },
      { dx: 0, dy: 0, s: 1.05, col: colB },
    ];
    ctx.strokeStyle = '#1b1540';
    ctx.lineWidth = 2;
    for (const t of offsets) {
      const tx = x + t.dx;
      const ty = y + t.dy;
      ctx.fillStyle = trunkCol;
      ctx.fillRect(tx - 2.4 * t.s, ty - 14 * t.s, 4.8 * t.s, 15 * t.s);
      ctx.strokeRect(tx - 2.4 * t.s, ty - 14 * t.s, 4.8 * t.s, 15 * t.s);

      ctx.fillStyle = t.col;
      ctx.beginPath();
      ctx.arc(tx, ty - 20 * t.s, 11.5 * t.s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  function drawToriiGate(x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#26123d';
    ctx.lineWidth = 2.2;
    ctx.fillStyle = '#ff3b77';

    // Pillars
    ctx.fillRect(-14, -34, 5.5, 36);
    ctx.strokeRect(-14, -34, 5.5, 36);
    ctx.fillRect(8.5, -34, 5.5, 36);
    ctx.strokeRect(8.5, -34, 5.5, 36);

    // Lower crossbeam
    ctx.fillRect(-18, -26, 36, 4.5);
    ctx.strokeRect(-18, -26, 36, 4.5);

    // Curved top lintel
    ctx.beginPath();
    ctx.moveTo(-24, -36);
    ctx.quadraticCurveTo(0, -32, 24, -36);
    ctx.lineTo(21, -30);
    ctx.quadraticCurveTo(0, -27.5, -21, -30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawDriftingPetals(x, y, time, seed) {
    ctx.save();
    ctx.fillStyle = '#ffd6eb';
    ctx.strokeStyle = 'rgba(184, 51, 138, 0.45)';
    ctx.lineWidth = 1;
    for (let k = 0; k < 4; k++) {
      const phase = time * 0.7 + seed * 1.9 + k * 1.6;
      const px = x - 34 + ((phase * 22) % 88);
      const py = y - 16 + Math.sin(phase * 2.1 + k) * 16 + k * 8;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(phase * 1.5);
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.2, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawLighthouse(x, y, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#132347';
    ctx.lineWidth = 2.2;

    // Soft rotating golden beam
    const beamDir = Math.sin(time * 0.9) >= 0 ? 1 : -1;
    const beamAlpha = 0.14 + 0.14 * Math.abs(Math.sin(time * 0.9));
    ctx.save();
    ctx.fillStyle = `rgba(255, 210, 58, ${beamAlpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(0, -40);
    ctx.lineTo(beamDir * 72, -58);
    ctx.lineTo(beamDir * 72, -24);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Striped body
    ctx.fillStyle = '#fffdf6';
    ctx.beginPath();
    ctx.moveTo(-10, 2);
    ctx.lineTo(-6.5, -36);
    ctx.lineTo(6.5, -36);
    ctx.lineTo(10, 2);
    ctx.closePath();
    ctx.fill();

    // Red-pink coastal stripes
    ctx.fillStyle = '#ff4f6d';
    ctx.fillRect(-8.8, -11, 17.6, 7);
    ctx.fillRect(-7.5, -26, 15, 7);

    // Tower outline
    ctx.beginPath();
    ctx.moveTo(-10, 2);
    ctx.lineTo(-6.5, -36);
    ctx.lineTo(6.5, -36);
    ctx.lineTo(10, 2);
    ctx.closePath();
    ctx.stroke();

    // Lantern room + glowing beacon
    ctx.fillStyle = '#ffd23a';
    ctx.fillRect(-5.5, -43, 11, 7);
    ctx.strokeRect(-5.5, -43, 11, 7);

    ctx.fillStyle = '#ff4f6d';
    ctx.beginPath();
    ctx.moveTo(-7.5, -43);
    ctx.lineTo(0, -51);
    ctx.lineTo(7.5, -43);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawPaperSailboat(x, y, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(time * 1.9) * 0.06);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#132347';
    ctx.lineWidth = 2;

    // Hull
    ctx.fillStyle = '#fffdf6';
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(14, 0);
    ctx.lineTo(9, 6);
    ctx.lineTo(-9, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sail
    ctx.fillStyle = '#ffd23a';
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(11, -2);
    ctx.lineTo(0, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#62e3ff';
    ctx.beginPath();
    ctx.moveTo(-1, -14);
    ctx.lineTo(-9, -2);
    ctx.lineTo(-1, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawCrystalSpire(x, y, variant, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0c0724';
    ctx.lineWidth = 2.2;

    const pulse = 0.72 + 0.28 * Math.sin(time * 2.2);
    const primary = variant % 2 === 0 ? '#62e3ff' : '#ff4fa6';
    const secondary = variant % 2 === 0 ? '#ff4fa6' : '#62e3ff';

    // Soft neon aura
    ctx.save();
    ctx.globalAlpha = 0.22 * pulse;
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.arc(0, -20, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Side shard
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.moveTo(-16, 2);
    ctx.lineTo(-11, -22);
    ctx.lineTo(-3, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Main tall faceted crystal
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.moveTo(-8, 2);
    ctx.lineTo(2, -44);
    ctx.lineTo(12, -16);
    ctx.lineTo(9, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bright comic facet glint
    ctx.fillStyle = 'rgba(255, 253, 246, 0.7)';
    ctx.beginPath();
    ctx.moveTo(-1, -6);
    ctx.lineTo(2, -38);
    ctx.lineTo(5, -16);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  // Chapter Signposts drawn directly onto the atlas sky above each chapter's opening level
  function drawChapterSignposts(scrollX) {
    if (chapterRuns.length === 0) return;
    const bannerY = Math.max(76, topSafe - 34);

    ctx.save();
    ctx.font = '700 10.5px "IBM Plex Mono", ui-monospace, monospace';
    ctx.textBaseline = 'middle';

    for (const ch of chapterRuns) {
      const startNode = nodes[ch.startIdx];
      if (!startNode) continue;
      const sx = startNode.x - scrollX;
      if (sx < -220 || sx > viewportW + 220) continue;

      const label = `${ch.code} · ${ch.name.toUpperCase()}`;
      const textW = ctx.measureText(label).width;
      const padX = 11;
      const boxW = textW + padX * 2;
      const boxH = 24;

      // Vertical dashed pin connecting banner cleanly toward the first node (stops above floating plane)
      const pinTop = bannerY + boxH * 0.5 + 4;
      const pinBottom = startNode.y - 82;
      if (pinBottom > pinTop + 10) {
        ctx.save();
        ctx.strokeStyle = 'rgba(27, 21, 64, 0.48)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(sx, pinTop);
        ctx.lineTo(sx, pinBottom);
        ctx.stroke();
        ctx.restore();
      }

      // Tilted comic flag plate
      ctx.save();
      ctx.translate(sx, bannerY);
      ctx.rotate(-0.032);

      // Hard hot-pink offset shadow
      ctx.fillStyle = '#ff4fa6';
      roundRectPath(ctx, -boxW * 0.5 + 3, -boxH * 0.5 + 3, boxW, boxH, 6);
      ctx.fill();

      // Deep ink slab + cream border
      ctx.fillStyle = '#1b1540';
      roundRectPath(ctx, -boxW * 0.5, -boxH * 0.5, boxW, boxH, 6);
      ctx.fill();
      ctx.strokeStyle = '#fffdf6';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Label text
      ctx.fillStyle = '#ffd23a';
      ctx.textAlign = 'center';
      ctx.fillText(label, 0, 0.5);
      ctx.restore();
    }
    ctx.restore();
  }

  function roundRectPath(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y);
    c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r);
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r);
    c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }

  // Smooth Catmull-Rom -> Cubic Bezier control points for segment [i -> i+1]
  function getSegmentBezier(i, scrollX) {
    const p0 = nodes[Math.max(0, i - 1)];
    const p1 = nodes[i];
    const p2 = nodes[i + 1];
    const p3 = nodes[Math.min(nodes.length - 1, i + 2)];
    const t = 0.22;

    const x1 = p1.x - scrollX;
    const y1 = p1.y;
    const x2 = p2.x - scrollX;
    const y2 = p2.y;

    const cp1x = x1 + (p2.x - p0.x) * t;
    const cp1y = y1 + (p2.y - p0.y) * t;
    const cp2x = x2 - (p3.x - p1.x) * t;
    const cp2y = y2 - (p3.y - p1.y) * t;

    return { x1, y1, cp1x, cp1y, cp2x, cp2y, x2, y2 };
  }

  function evalCubicPointAndTangent(b, t) {
    const mt = 1 - t;
    const mt2 = mt * mt;
    const t2 = t * t;
    const x = mt2 * mt * b.x1 + 3 * mt2 * t * b.cp1x + 3 * mt * t2 * b.cp2x + t2 * t * b.x2;
    const y = mt2 * mt * b.y1 + 3 * mt2 * t * b.cp1y + 3 * mt * t2 * b.cp2y + t2 * t * b.y2;
    const dx =
      3 * mt2 * (b.cp1x - b.x1) +
      6 * mt * t * (b.cp2x - b.cp1x) +
      3 * t2 * (b.x2 - b.cp2x);
    const dy =
      3 * mt2 * (b.cp1y - b.y1) +
      6 * mt * t * (b.cp2y - b.cp1y) +
      3 * t2 * (b.y2 - b.cp2y);
    return { x, y, angle: Math.atan2(dy, dx) };
  }

  // Hero Flight Trace connecting EVERY level across the entire map
  function drawFlightTrace(scrollX, time) {
    if (nodes.length < 2 || !currentProgress) return;

    const minVisX = scrollX - 280;
    const maxVisX = scrollX + viewportW + 280;
    const startIdx = Math.max(0, findSegmentIndex(minVisX) - 1);
    const endIdx = Math.min(nodes.length - 2, findSegmentIndex(maxVisX) + 1);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let i = startIdx; i <= endIdx; i++) {
      const a = nodes[i];
      const b = nodes[i + 1];
      const seg = getSegmentBezier(i, scrollX);

      const recA = getLevelRecord(currentProgress, a.level.id);
      const recB = getLevelRecord(currentProgress, b.level.id);
      const unlockedB = isLevelUnlocked(currentProgress, b.level);

      const isCompletedPath = Boolean(recA.completed && recB.completed);
      const isFrontierPath = Boolean(recA.completed && unlockedB && !recB.completed);
      const isOpenPreviewPath = Boolean(!recA.completed && unlockedB);

      if (isCompletedPath || isFrontierPath) {
        // 1. Comic hard drop shadow
        ctx.save();
        ctx.translate(4, 6);
        ctx.strokeStyle = 'rgba(27, 21, 64, 0.34)';
        ctx.lineWidth = 15;
        strokeBezier(seg);
        ctx.restore();

        // 2. Chromatic cyan/pink edge glint
        ctx.save();
        ctx.translate(-2.5, -2.5);
        ctx.strokeStyle = isFrontierPath ? '#62e3ff' : '#ff4fa6';
        ctx.lineWidth = 13;
        strokeBezier(seg);
        ctx.restore();

        // 3. Bold comic ink casing
        ctx.strokeStyle = '#1b1540';
        ctx.lineWidth = 14.5;
        strokeBezier(seg);

        // 4. Inner vibrant ribbon
        ctx.strokeStyle = isFrontierPath ? '#62e3ff' : '#ffd23a';
        ctx.lineWidth = 8.2;
        strokeBezier(seg);

        // 5. Animated flowing paper-wind center dashes
        ctx.save();
        ctx.strokeStyle = '#fffdf6';
        ctx.lineWidth = 3.2;
        ctx.setLineDash([12, 14]);
        ctx.lineDashOffset = -time * (isFrontierPath ? 42 : 24);
        strokeBezier(seg);
        ctx.restore();

        // 6. Midpoint directional chevron badge
        drawTraceChevron(seg, isFrontierPath ? '#ffd23a' : '#fffdf6');
      } else if (isOpenPreviewPath) {
        // Unlocked via Unlock All preview (not yet cleared): crisp cyan dashed route
        ctx.save();
        ctx.translate(2, 4);
        ctx.strokeStyle = 'rgba(27, 21, 64, 0.25)';
        ctx.lineWidth = 10;
        ctx.setLineDash([14, 12]);
        strokeBezier(seg);
        ctx.restore();

        ctx.save();
        ctx.strokeStyle = '#1b1540';
        ctx.lineWidth = 10;
        ctx.setLineDash([14, 12]);
        strokeBezier(seg);

        ctx.strokeStyle = '#62e3ff';
        ctx.lineWidth = 5;
        ctx.setLineDash([14, 12]);
        ctx.lineDashOffset = -time * 16;
        strokeBezier(seg);
        ctx.restore();

        drawTraceChevron(seg, '#62e3ff');
      } else {
        // Locked upcoming journey: classic comic cartographer dotted trail
        ctx.save();
        ctx.strokeStyle = 'rgba(27, 21, 64, 0.62)';
        ctx.lineWidth = 9.5;
        ctx.setLineDash([10, 13]);
        strokeBezier(seg);

        ctx.strokeStyle = 'rgba(255, 253, 246, 0.9)';
        ctx.lineWidth = 4.5;
        ctx.setLineDash([10, 13]);
        strokeBezier(seg);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  function strokeBezier(seg) {
    ctx.beginPath();
    ctx.moveTo(seg.x1, seg.y1);
    ctx.bezierCurveTo(seg.cp1x, seg.cp1y, seg.cp2x, seg.cp2y, seg.x2, seg.y2);
    ctx.stroke();
  }

  function drawTraceChevron(seg, fillCol) {
    const mid = evalCubicPointAndTangent(seg, 0.5);
    ctx.save();
    ctx.translate(mid.x, mid.y);
    ctx.rotate(mid.angle);
    ctx.fillStyle = fillCol;
    ctx.strokeStyle = '#1b1540';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-5, -6.5);
    ctx.lineTo(-2.5, 0);
    ctx.lineTo(-5, 6.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function renderFrame(timestamp) {
    if (!isOpen) {
      rafId = null;
      return;
    }
    rafId = requestAnimationFrame(renderFrame);

    if (!lastFrameMs) lastFrameMs = timestamp;
    const dt = Math.min(0.05, Math.max(0.001, (timestamp - lastFrameMs) * 0.001));
    lastFrameMs = timestamp;
    animTime += dt;

    // 1. Handle smooth programmatic scroll target or drag inertia coasting
    if (smoothTargetScroll !== null) {
      const maxScroll = Math.max(0, worldWidth - viewportW);
      const target = clamp(smoothTargetScroll, 0, maxScroll);
      const diff = target - scroller.scrollLeft;
      if (Math.abs(diff) < 0.75) {
        scroller.scrollLeft = target;
        smoothTargetScroll = null;
      } else {
        scroller.scrollLeft += diff * (1 - Math.exp(-11 * dt));
      }
    } else if (!isDraggingMap && Math.abs(panVelocity) > 0.02) {
      const maxScroll = Math.max(0, worldWidth - viewportW);
      const next = clamp(scroller.scrollLeft - panVelocity * (dt * 1000), 0, maxScroll);
      scroller.scrollLeft = next;
      panVelocity *= Math.exp(-6.8 * dt);
      if (next <= 0 || next >= maxScroll || Math.abs(panVelocity) < 0.03) {
        panVelocity = 0;
      }
    }

    const scrollX = scroller.scrollLeft;

    // 2. Render fullscreen illustrated map canvas (HiDPI)
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawBilinearSky(scrollX);
    drawCelestialsAndStars(scrollX, animTime);
    drawCartoonClouds(scrollX, animTime);
    drawTerrainLayers(scrollX, animTime);
    if (activeMode === 'campaign') {
      drawChapterSignposts(scrollX);
      drawFlightTrace(scrollX, animTime);
    }
    ctx.restore();

    // 3. Keep virtualized nodes, top biome badge, chapter highlight & minimap in sync
    if (activeMode === 'campaign') {
      syncVisibleNodes(scrollX);
      syncViewportIndicators(scrollX);
    }
  }

  // =========================================================================
  // 3. VIRTUALIZED COMIC LEVEL NODES (CONSTANT DOM COUNT AT 200+ LEVELS!)
  // =========================================================================

  function getFrontierLevelNumber(progress) {
    if (!progress) return 1;
    for (const lvl of levels) {
      if (isLevelUnlocked(progress, lvl) && !getLevelRecord(progress, lvl.id).completed) {
        return lvl.number;
      }
    }
    return progress.highestUnlockedLevel || 1;
  }

  function buildNodeInnerHtml(lvl, { unlocked, rec, isSelected, isFrontier, equippedPlane }) {
    const codeFontClass = lvl.code.length >= 3 ? ' is-wide-num' : '';
    const planeHtml = isSelected
      ? `<span class="map-node-plane" aria-hidden="true">${buildMiniPlaneSvg(equippedPlane)}</span>`
      : '';

    let starsHtml = '';
    if (rec.completed || unlocked) {
      const s = rec.stars || 0;
      starsHtml = `
        <span class="map-node-stars${rec.completed ? ' has-earned' : ''}" aria-hidden="true">
          <span class="map-star${s >= 1 ? ' is-earned' : ''}">★</span>
          <span class="map-star is-mid${s >= 2 ? ' is-earned' : ''}">★</span>
          <span class="map-star${s >= 3 ? ' is-earned' : ''}">★</span>
        </span>`;
    }

    const lockHtml = !unlocked
      ? `<span class="map-node-lock" aria-hidden="true">${buildLockSvg()}</span>`
      : isFrontier
        ? `<span class="map-node-next-tag" aria-hidden="true">NEXT</span>`
        : '';

    const flyHintHtml =
      isSelected && unlocked ? `<span class="map-node-fly-hint" aria-hidden="true">FLY →</span>` : '';

    return `
      ${planeHtml}
      ${starsHtml}
      <span class="map-node-disc${codeFontClass}">
        <span class="map-node-code">${lvl.code}</span>
        ${lockHtml}
      </span>
      <span class="map-node-label">${lvl.name}</span>
      ${flyHintHtml}
    `;
  }

  function syncVisibleNodes(scrollX, forceRefresh = false) {
    if (!currentProgress || nodes.length === 0) return;

    const mountMinX = scrollX - 320;
    const mountMaxX = scrollX + viewportW + 320;
    const keepMinX = scrollX - 500;
    const keepMaxX = scrollX + viewportW + 500;

    // 1. Unmount nodes far outside the viewport window
    for (const [id, entry] of mountedNodes.entries()) {
      if (entry.x < keepMinX || entry.x > keepMaxX) {
        entry.el.remove();
        mountedNodes.delete(id);
      }
    }

    const startIdx = Math.max(0, findSegmentIndex(mountMinX) - 1);
    const endIdx = Math.min(nodes.length - 1, findSegmentIndex(mountMaxX) + 2);
    const frontierNum = getFrontierLevelNumber(currentProgress);
    const equippedPlane = PLANES[currentProgress.equippedPlane] || PLANES.classic;

    for (let i = startIdx; i <= endIdx; i++) {
      const node = nodes[i];
      if (node.x < mountMinX || node.x > mountMaxX) continue;

      const lvl = node.level;
      const unlocked = isLevelUnlocked(currentProgress, lvl);
      const rec = getLevelRecord(currentProgress, lvl.id);
      const isSelected = selectedLevelId === lvl.id;
      const isFrontier = unlocked && !rec.completed && lvl.number === frontierNum;
      const isPerfect = Boolean(rec.completed && rec.stars >= 3);
      const palette = getPalette(lvl.biome);

      const stateKey = `${unlocked ? 1 : 0}|${rec.completed ? 1 : 0}|${rec.stars || 0}|${isSelected ? 1 : 0}|${isFrontier ? 1 : 0}|${equippedPlane.id}`;

      let entry = mountedNodes.get(lvl.id);
      if (!entry) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'map-node';
        btn.dataset.levelId = lvl.id;
        btn.style.setProperty('--node-biome', palette.accentHex);
        btn.style.transform = `translate3d(${node.x.toFixed(1)}px, ${node.y.toFixed(1)}px, 0) translate(-50%, -50%)`;

        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (justDraggedMap) return;
          handleNodeClick(lvl.id);
        });
        btn.addEventListener('dblclick', (e) => {
          e.stopPropagation();
          if (justDraggedMap) return;
          const prog = callbacks.getProgress();
          if (isLevelUnlocked(prog, lvl)) {
            callbacks.onLaunchLevel(lvl.id);
          }
        });

        nodesLayer.appendChild(btn);
        entry = { el: btn, stateKey: '', x: node.x, y: node.y };
        mountedNodes.set(lvl.id, entry);
      }

      if (forceRefresh || entry.stateKey !== stateKey) {
        entry.stateKey = stateKey;
        const el = entry.el;
        el.classList.toggle('is-unlocked', unlocked);
        el.classList.toggle('is-locked', !unlocked);
        el.classList.toggle('is-completed', Boolean(rec.completed));
        el.classList.toggle('is-perfect', isPerfect);
        el.classList.toggle('is-frontier', isFrontier);
        el.classList.toggle('is-selected', isSelected);
        el.setAttribute(
          'aria-label',
          `Level ${lvl.code}: ${lvl.name}, ${palette.name}, ${
            rec.completed ? `${rec.stars} of 3 stars` : unlocked ? 'Unlocked' : 'Locked'
          }`
        );
        el.setAttribute('aria-pressed', String(isSelected));
        el.innerHTML = buildNodeInnerHtml(lvl, {
          unlocked,
          rec,
          isSelected,
          isFrontier,
          equippedPlane,
        });
      }
    }
  }

  function handleNodeClick(levelId) {
    const lvl = levels.find((l) => l.id === levelId);
    if (!lvl) return;
    const prog = callbacks.getProgress();
    const unlocked = isLevelUnlocked(prog, lvl);

    // Clicking the already-selected unlocked level launches immediately!
    if (selectedLevelId === levelId && unlocked) {
      callbacks.onLaunchLevel(lvl.id);
      return;
    }

    selectLevelOnMap(lvl.id, { scrollIntoView: true, syncGameSelection: unlocked });
  }

  function selectLevelOnMap(levelId, { scrollIntoView = true, syncGameSelection = false } = {}) {
    const node = nodes.find((n) => n.level.id === levelId) || nodes[0];
    if (!node) return;

    selectedLevelId = node.level.id;

    if (syncGameSelection && currentProgress && isLevelUnlocked(currentProgress, node.level)) {
      callbacks.onSelectLevel(node.level.id);
      currentProgress = callbacks.getProgress();
    } else {
      callbacks.onPlayUiPop();
    }

    renderInspector();
    renderMinimapCanvas();
    syncVisibleNodes(scroller.scrollLeft, true);

    if (scrollIntoView) {
      scrollNodeComfortablyIntoView(node, true);
    }
  }

  function scrollNodeComfortablyIntoView(node, smooth = true) {
    const maxScroll = Math.max(0, worldWidth - viewportW);
    const target = clamp(node.x - viewportW * 0.5, 0, maxScroll);
    if (smooth) {
      panVelocity = 0;
      smoothTargetScroll = target;
    } else {
      panVelocity = 0;
      smoothTargetScroll = null;
      scroller.scrollLeft = target;
    }
  }

  // =========================================================================
  // 4. LIVE INDICATORS, CHAPTER PILLS, MINIMAP & LEVEL INSPECTOR DOCK
  // =========================================================================

  function syncViewportIndicators(scrollX) {
    const centerWx = scrollX + viewportW * 0.5;
    sampleBiomeAtX(centerWx, _sample);
    const domBiome = _sample.dominant;

    if (domBiome !== lastCenterBiomeId) {
      lastCenterBiomeId = domBiome;
      const p = getPalette(domBiome);
      biomeSwatch.style.background = p.accentHex;
      biomeLabel.textContent = p.name.toUpperCase();
      biomePill.dataset.biome = domBiome;
    }

    // Highlight whichever chapter is centered in the viewport
    let activeChap = chapterRuns[0]?.id || '';
    for (const ch of chapterRuns) {
      if (centerWx >= ch.startX - 110 && centerWx <= ch.endX + 110) {
        activeChap = ch.id;
        break;
      }
      if (centerWx > ch.endX + 110) {
        activeChap = ch.id;
      }
    }
    if (activeChap !== lastActiveChapterId) {
      lastActiveChapterId = activeChap;
      const pills = chapterPillsEl.querySelectorAll('.map-chapter-pill');
      pills.forEach((p) => p.classList.toggle('is-active', p.dataset.chapterId === activeChap));
    }

    // Visible level range indicator (super helpful when scrolling 200 levels!)
    if (nodes.length > 0) {
      const firstVis = findSegmentIndex(scrollX + 36);
      let lastVis = findSegmentIndex(scrollX + viewportW - 36);
      if (nodes[lastVis + 1] && nodes[lastVis + 1].x <= scrollX + viewportW - 24) {
        lastVis = Math.min(nodes.length - 1, lastVis + 1);
      }
      const n1 = nodes[clamp(firstVis, 0, nodes.length - 1)].level.code;
      const n2 = nodes[clamp(lastVis, 0, nodes.length - 1)].level.code;
      const nextText = `LVL ${n1}–${n2} / ${nodes.length}`;
      if (nextText !== lastRangeText) {
        lastRangeText = nextText;
        rangeLabelEl.textContent = nextText;
      }
    }

    syncMinimapThumb();
    syncEdgeButtons();
  }

  function syncEdgeButtons() {
    const maxScroll = Math.max(0, worldWidth - viewportW);
    const leftDisabled = scroller.scrollLeft <= 4 || activeMode !== 'campaign';
    const rightDisabled = scroller.scrollLeft >= maxScroll - 4 || activeMode !== 'campaign';
    scrollLeftBtn.classList.toggle('is-hidden', leftDisabled);
    scrollRightBtn.classList.toggle('is-hidden', rightDisabled);
  }

  function buildChapterPills() {
    chapterPillsEl.innerHTML = '';
    chapterRuns.forEach((ch) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'map-chapter-pill';
      btn.dataset.chapterId = ch.id;
      const firstCode = nodes[ch.startIdx]?.level.code || '01';
      const lastCode = nodes[ch.endIdx]?.level.code || firstCode;
      btn.innerHTML = `<span class="map-ch-code">${ch.code}</span><span class="map-ch-range">${firstCode}–${lastCode}</span>`;
      btn.title = `${ch.code} ${ch.name} (Levels ${firstCode}–${lastCode})`;
      btn.addEventListener('click', () => {
        const targetNode = nodes[ch.startIdx];
        if (!targetNode) return;
        const unlocked = currentProgress && isLevelUnlocked(currentProgress, targetNode.level);
        selectLevelOnMap(targetNode.level.id, {
          scrollIntoView: true,
          syncGameSelection: Boolean(unlocked),
        });
      });
      chapterPillsEl.appendChild(btn);
    });
    lastActiveChapterId = '';
  }

  function renderMinimapCanvas() {
    const rect = minimapEl.getBoundingClientRect();
    const mw = Math.max(100, Math.round(rect.width || 220));
    const mh = Math.max(14, Math.round(rect.height || 18));
    minimapCanvas.width = Math.round(mw * dpr);
    minimapCanvas.height = Math.round(mh * dpr);

    minimapCtx.save();
    minimapCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    minimapCtx.clearRect(0, 0, mw, mh);

    if (nodes.length === 0) {
      minimapCtx.restore();
      return;
    }

    // Draw biome color bands proportional to worldWidth
    for (let x = 0; x < mw; x += 2) {
      const wx = (x / Math.max(1, mw - 1)) * worldWidth;
      sampleBiomeAtX(wx, _sample);
      const p = getPalette(_sample.dominant);
      minimapCtx.fillStyle = p.accentHex;
      minimapCtx.fillRect(x, 0, 2.5, mh);
    }

    // Subtle dark shade over locked tail beyond highestUnlockedLevel
    if (currentProgress && !currentProgress.unlockAllPreview) {
      const highestIdx = clamp((currentProgress.highestUnlockedLevel || 1) - 1, 0, nodes.length - 1);
      const unlockX = (nodes[highestIdx].x / worldWidth) * mw;
      minimapCtx.fillStyle = 'rgba(27, 21, 64, 0.45)';
      minimapCtx.fillRect(unlockX + 3, 0, mw - unlockX, mh);
    }

    // Draw tiny level pips (adaptive density so 200 levels stays clean!)
    const drawAllPips = nodes.length <= 45;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const px = (n.x / worldWidth) * mw;
      const isSelected = n.level.id === selectedLevelId;
      if (!drawAllPips && !isSelected && i % 5 !== 0) continue;

      const rec = currentProgress ? getLevelRecord(currentProgress, n.level.id) : null;
      if (isSelected) {
        minimapCtx.fillStyle = '#ffd23a';
        minimapCtx.strokeStyle = '#1b1540';
        minimapCtx.lineWidth = 1.6;
        minimapCtx.beginPath();
        minimapCtx.arc(px, mh * 0.5, 4.2, 0, Math.PI * 2);
        minimapCtx.fill();
        minimapCtx.stroke();
      } else {
        minimapCtx.fillStyle = rec && rec.completed ? '#fffdf6' : 'rgba(255, 253, 246, 0.55)';
        minimapCtx.beginPath();
        minimapCtx.arc(px, mh * 0.5, drawAllPips ? 2.1 : 1.5, 0, Math.PI * 2);
        minimapCtx.fill();
      }
    }

    minimapCtx.restore();
  }

  function syncMinimapThumb() {
    const mw = minimapEl.clientWidth || 200;
    const maxScroll = Math.max(1, worldWidth - viewportW);
    const visibleRatio = clamp(viewportW / Math.max(1, worldWidth), 0.08, 1);
    const thumbW = Math.max(22, Math.round(mw * visibleRatio));
    const scrollFrac = clamp(scroller.scrollLeft / maxScroll, 0, 1);
    const thumbLeft = Math.round(scrollFrac * (mw - thumbW));

    minimapThumb.style.width = `${thumbW}px`;
    minimapThumb.style.transform = `translate3d(${thumbLeft}px, 0, 0)`;
    minimapEl.setAttribute('aria-valuenow', String(Math.round(scrollFrac * 100)));
  }

  function renderInspector() {
    if (!currentProgress || nodes.length === 0) return;

    const idx = Math.max(0, nodes.findIndex((n) => n.level.id === selectedLevelId));
    const node = nodes[idx];
    const lvl = node.level;
    const unlocked = isLevelUnlocked(currentProgress, lvl);
    const rec = getLevelRecord(currentProgress, lvl.id);
    const palette = getPalette(lvl.biome);

    inspPrevBtn.disabled = idx <= 0;
    inspNextBtn.disabled = idx >= nodes.length - 1;

    inspNumEl.textContent = lvl.code;
    inspNumEl.classList.toggle('is-completed', Boolean(rec.completed));
    inspNumEl.classList.toggle('is-locked', !unlocked);

    inspTitleEl.textContent = lvl.name;
    inspTagEl.textContent = lvl.mechanicTag || 'COURSE';
    inspBiomeSwatch.style.background = palette.accentHex;
    inspBiomeText.textContent = palette.shortName;

    const earned = rec.stars || 0;
    inspStarsEl.innerHTML = [1, 2, 3]
      .map((s) => `<span class="insp-star${earned >= s ? ' is-earned' : ''}">★</span>`)
      .join('');
    inspStarsEl.setAttribute('aria-label', `${earned} of 3 stars earned`);

    inspSubEl.textContent = lvl.subtitle;

    // Compact 3-star goals chips
    const g2 = lvl.starRules?.star2?.label || '';
    const g3 = lvl.starRules?.star3?.label || '';
    inspGoalsEl.innerHTML = `
      <span class="map-goal-chip${earned >= 1 ? ' is-met' : ''}">★ Finish Gate</span>
      ${g2 ? `<span class="map-goal-chip${earned >= 2 ? ' is-met' : ''}">★★ ${g2}</span>` : ''}
      ${g3 ? `<span class="map-goal-chip${earned >= 3 ? ' is-met' : ''}">★★★ ${g3}</span>` : ''}
    `;

    inspMetaEl.textContent = rec.completed
      ? `BEST ${rec.bestRings}/${lvl.rings.length} RINGS · +${lvl.clearReward} CLEAR`
      : `${lvl.rings.length} RINGS · +${lvl.clearReward} CLEAR BONUS`;

    flyBtn.disabled = !unlocked;
    flyBtn.classList.toggle('is-locked', !unlocked);
    flyBtn.textContent = unlocked
      ? rec.completed
        ? `REPLAY LVL ${lvl.code} →`
        : `FLY LVL ${lvl.code} →`
      : `CLEAR LVL ${String(Math.max(1, lvl.number - 1)).padStart(2, '0')}`;
  }

  function renderEndlessBiomes(progress) {
    const biomes = callbacks.getBiomes();
    endlessBiomeGrid.innerHTML = '';

    biomes.forEach((b) => {
      const unlocked = progress.unlockedBiomes.includes(b.id) || progress.unlockAllPreview;
      const active = progress.playMode === 'endless' && progress.selectedBiome === b.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `biome-card${active ? ' active' : ''}${unlocked ? '' : ' is-locked'}`;
      btn.dataset.biome = b.id;

      const statusHtml = unlocked
        ? `<span class="biome-card-status">${active ? 'ACTIVE' : 'FLY FREE'}</span>`
        : `<span class="biome-card-status">UNLOCK VIA CAMPAIGN</span>`;

      btn.innerHTML = `
        <div class="biome-card-top">
          <span class="biome-card-num">${b.code}</span>
          <span class="biome-coin-badge">+${b.coinValue} COIN${b.coinValue > 1 ? 'S' : ''}</span>
        </div>
        <div class="biome-card-name">${b.name}</div>
        <div class="biome-card-meta">${statusHtml}</div>
      `;

      btn.addEventListener('click', () => {
        if (!unlocked) {
          callbacks.onPlayUiPop();
          callbacks.onNotify(
            'BIOME LOCKED',
            `Progress in the Campaign levels (or enable UNLOCK ALL) to fly freely in ${b.name}!`
          );
          return;
        }
        callbacks.onLaunchEndlessBiome(b.id);
      });

      endlessBiomeGrid.appendChild(btn);
    });
  }

  function setMapMode(nextMode) {
    activeMode = nextMode === 'endless' ? 'endless' : 'campaign';
    const isEndless = activeMode === 'endless';

    modeBtns.forEach((b) => {
      const act = b.dataset.mapMode === activeMode;
      b.classList.toggle('active', act);
      b.setAttribute('aria-selected', String(act));
    });

    scroller.classList.toggle('hidden', isEndless);
    bottomDock.classList.toggle('hidden', isEndless);
    biomePill.classList.toggle('hidden', isEndless);
    endlessPanel.classList.toggle('hidden', !isEndless);

    if (isEndless && currentProgress) {
      renderEndlessBiomes(currentProgress);
    } else {
      syncVisibleNodes(scroller.scrollLeft, true);
      syncMinimapThumb();
    }
    syncEdgeButtons();
  }

  // =========================================================================
  // 5. POINTER DRAG-TO-PAN, WHEEL, MINIMAP SCRUB & KEYBOARD CONTROLS
  // =========================================================================

  // Mouse drag-to-pan (touch natively uses smooth horizontal browser pan!)
  scroller.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    smoothTargetScroll = null;
    panVelocity = 0;
    dragPointerId = e.pointerId;
    dragStartX = e.clientX;
    dragStartScroll = scroller.scrollLeft;
    dragLastX = e.clientX;
    dragLastTime = performance.now();
    isDraggingMap = false;
    justDraggedMap = false;
  });

  window.addEventListener('pointermove', (e) => {
    if (dragPointerId === null || e.pointerId !== dragPointerId) return;
    const dx = e.clientX - dragStartX;
    if (!isDraggingMap && Math.abs(dx) > 6) {
      isDraggingMap = true;
      justDraggedMap = true;
      scroller.classList.add('is-dragging');
    }
    if (isDraggingMap) {
      const now = performance.now();
      const dt = Math.max(4, now - dragLastTime);
      const instVel = (e.clientX - dragLastX) / dt;
      panVelocity = panVelocity * 0.45 + instVel * 0.55;
      dragLastX = e.clientX;
      dragLastTime = now;

      const maxScroll = Math.max(0, worldWidth - viewportW);
      scroller.scrollLeft = clamp(dragStartScroll - dx, 0, maxScroll);
    }
  });

  function finishMapDrag(e) {
    if (dragPointerId === null || (e && e.pointerId !== dragPointerId)) return;
    dragPointerId = null;
    if (isDraggingMap) {
      isDraggingMap = false;
      scroller.classList.remove('is-dragging');
      // Prevent click firing immediately on mouseup after dragging
      setTimeout(() => {
        justDraggedMap = false;
      }, 40);
    }
  }
  window.addEventListener('pointerup', finishMapDrag);
  window.addEventListener('pointercancel', finishMapDrag);

  // Convert vertical mouse wheel into effortless horizontal map scrolling
  scroller.addEventListener(
    'wheel',
    (e) => {
      if (activeMode !== 'campaign') return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        panVelocity = 0;
        const maxScroll = Math.max(0, worldWidth - viewportW);
        const base = smoothTargetScroll !== null ? smoothTargetScroll : scroller.scrollLeft;
        smoothTargetScroll = clamp(base + e.deltaY * 1.25, 0, maxScroll);
      } else {
        smoothTargetScroll = null;
      }
    },
    { passive: false }
  );

  // Edge scroll arrows
  scrollLeftBtn.addEventListener('click', () => {
    callbacks.onPlayUiPop();
    panVelocity = 0;
    const base = smoothTargetScroll !== null ? smoothTargetScroll : scroller.scrollLeft;
    smoothTargetScroll = Math.max(0, base - Math.round(viewportW * 0.62));
  });

  scrollRightBtn.addEventListener('click', () => {
    callbacks.onPlayUiPop();
    panVelocity = 0;
    const maxScroll = Math.max(0, worldWidth - viewportW);
    const base = smoothTargetScroll !== null ? smoothTargetScroll : scroller.scrollLeft;
    smoothTargetScroll = Math.min(maxScroll, base + Math.round(viewportW * 0.62));
  });

  // Minimap scrub (click or drag anywhere along the campaign biome bar)
  function scrubMinimapFromClientX(clientX) {
    const rect = minimapEl.getBoundingClientRect();
    const frac = clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1);
    const maxScroll = Math.max(0, worldWidth - viewportW);
    panVelocity = 0;
    smoothTargetScroll = null;
    scroller.scrollLeft = clamp(frac * worldWidth - viewportW * 0.5, 0, maxScroll);
  }

  minimapEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    isMinimapScrubbing = true;
    minimapEl.setPointerCapture(e.pointerId);
    scrubMinimapFromClientX(e.clientX);
  });
  minimapEl.addEventListener('pointermove', (e) => {
    if (!isMinimapScrubbing) return;
    scrubMinimapFromClientX(e.clientX);
  });
  minimapEl.addEventListener('pointerup', (e) => {
    if (!isMinimapScrubbing) return;
    isMinimapScrubbing = false;
    if (minimapEl.hasPointerCapture(e.pointerId)) {
      minimapEl.releasePointerCapture(e.pointerId);
    }
  });
  minimapEl.addEventListener('pointercancel', () => {
    isMinimapScrubbing = false;
  });

  // Inspector prev / next / FLY CTA
  function stepSelection(delta) {
    if (nodes.length === 0) return;
    const curIdx = Math.max(0, nodes.findIndex((n) => n.level.id === selectedLevelId));
    const nextIdx = clamp(curIdx + delta, 0, nodes.length - 1);
    if (nextIdx === curIdx) return;
    const targetNode = nodes[nextIdx];
    const unlocked = currentProgress && isLevelUnlocked(currentProgress, targetNode.level);
    selectLevelOnMap(targetNode.level.id, {
      scrollIntoView: true,
      syncGameSelection: Boolean(unlocked),
    });
  }

  inspPrevBtn.addEventListener('click', () => stepSelection(-1));
  inspNextBtn.addEventListener('click', () => stepSelection(1));

  flyBtn.addEventListener('click', () => {
    if (!selectedLevelId || flyBtn.disabled) return;
    callbacks.onLaunchLevel(selectedLevelId);
  });

  // Top bar controls
  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      callbacks.onPlayUiPop();
      setMapMode(btn.dataset.mapMode);
    });
  });

  previewUnlockBtn.addEventListener('click', () => {
    callbacks.onToggleUnlockAll();
  });

  closeBtn.addEventListener('click', () => {
    callbacks.onClose();
  });

  // Keyboard navigation while map is open
  function handleKeyDown(e) {
    if (!isOpen || activeMode !== 'campaign') return false;

    if (e.code === 'ArrowLeft') {
      e.preventDefault();
      stepSelection(-1);
      return true;
    }
    if (e.code === 'ArrowRight') {
      e.preventDefault();
      stepSelection(1);
      return true;
    }
    if (e.code === 'Enter' || e.code === 'Space') {
      if (document.activeElement && document.activeElement.tagName === 'BUTTON' && document.activeElement !== flyBtn) {
        return false;
      }
      const node = nodes.find((n) => n.level.id === selectedLevelId);
      if (node && currentProgress && isLevelUnlocked(currentProgress, node.level)) {
        e.preventDefault();
        callbacks.onLaunchLevel(node.level.id);
        return true;
      }
    }
    return false;
  }

  // Responsive resize listener
  function handleResize() {
    if (!isOpen) return;
    const prevNode = nodes.find((n) => n.level.id === selectedLevelId);
    const prevRatio = worldWidth > 0 ? (scroller.scrollLeft + viewportW * 0.5) / worldWidth : 0;
    computeLayout();
    if (prevNode) {
      const updated = nodes.find((n) => n.level.id === prevNode.level.id);
      if (updated) scrollNodeComfortablyIntoView(updated, false);
    } else {
      const maxScroll = Math.max(0, worldWidth - viewportW);
      scroller.scrollLeft = clamp(prevRatio * worldWidth - viewportW * 0.5, 0, maxScroll);
    }
    syncVisibleNodes(scroller.scrollLeft, true);
  }
  window.addEventListener('resize', handleResize);
  document.addEventListener('fullscreenchange', handleResize);
  document.addEventListener('webkitfullscreenchange', handleResize);

  // =========================================================================
  // 6. PUBLIC LIFECYCLE API
  // =========================================================================

  function syncProgress(progress) {
    currentProgress = progress;
    modalStarsCount.textContent = `${progress.totalStars} / ${progress.maxStars}`;
    previewUnlockBtn.classList.toggle('is-active', Boolean(progress.unlockAllPreview));
    previewUnlockBtn.textContent = progress.unlockAllPreview ? 'UNLOCK ALL: ON' : 'UNLOCK ALL';

    if (!isOpen) return;

    // Ensure selectedLevelId exists
    if (!nodes.some((n) => n.level.id === selectedLevelId)) {
      selectedLevelId = progress.selectedLevelId || (nodes[0] && nodes[0].level.id) || null;
    }

    if (activeMode === 'endless') {
      renderEndlessBiomes(progress);
    } else {
      renderInspector();
      renderMinimapCanvas();
      syncVisibleNodes(scroller.scrollLeft, true);
    }
  }

  function open(progress, activeLevel) {
    currentProgress = progress;
    isOpen = true;
    overlay.classList.remove('hidden');

    const startInEndless = progress.playMode === 'endless';
    selectedLevelId = (activeLevel && activeLevel.id) || progress.selectedLevelId || null;

    setMapMode(startInEndless ? 'endless' : 'campaign');
    syncProgress(progress);

    // Compute layout after overlay is visible so clientWidth/clientHeight & chrome heights are exact
    computeLayout();

    const targetNode =
      nodes.find((n) => n.level.id === selectedLevelId) || nodes[0] || null;
    if (targetNode) {
      selectedLevelId = targetNode.level.id;
      scrollNodeComfortablyIntoView(targetNode, false);
    }

    renderInspector();
    renderMinimapCanvas();
    syncVisibleNodes(scroller.scrollLeft, true);
    syncViewportIndicators(scroller.scrollLeft);

    lastFrameMs = 0;
    if (!rafId) {
      rafId = requestAnimationFrame(renderFrame);
    }
  }

  function hide() {
    isOpen = false;
    smoothTargetScroll = null;
    panVelocity = 0;
    dragPointerId = null;
    isDraggingMap = false;
    isMinimapScrubbing = false;
    scroller.classList.remove('is-dragging');
    overlay.classList.add('hidden');
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  return {
    open,
    hide,
    syncProgress,
    handleKeyDown,
    isOpen: () => isOpen,
  };
}
