import '@fontsource/manrope/600.css';
import '@fontsource/manrope/800.css';
import '@fontsource/ibm-plex-mono/700.css';
import './style.css';
import { createGame } from './game/game.js';
import {
  getLevelRecord,
  getUpgradeCost,
  isLevelUnlocked,
} from './game/progression.js';

const canvas = document.getElementById('game-canvas');

// Transition, waypoint & on-screen comic text bubble
const comicWipe = document.getElementById('comic-wipe');
const comicWipeText = document.getElementById('comic-wipe-text');
const speechToast = document.getElementById('speech-toast');
const speechSpeaker = document.getElementById('speech-speaker');
const speechText = document.getElementById('speech-text');
const waypointIndicator = document.getElementById('waypoint-indicator');
const waypointArrow = document.getElementById('waypoint-arrow');
const waypointLabel = document.getElementById('waypoint-label');

// Top bar & flight HUD
const flightHudLeft = document.getElementById('flight-hud-left');
const homeTopStats = document.getElementById('home-top-stats');
const homeCoinBank = document.getElementById('home-coin-bank');
const homeStarsBtn = document.getElementById('home-stars-btn');
const homeStarsCount = document.getElementById('home-stars-count');

const tutorialCard = document.getElementById('tutorial-card');
const tutorialCardTag = document.getElementById('tutorial-card-tag');
const tutorialCardMech = document.getElementById('tutorial-card-mech');
const tutorialStepsList = document.getElementById('tutorial-steps-list');

const menuBtn = document.getElementById('menu-btn');
const menuIconBars = document.getElementById('menu-icon-bars');
const menuIconClose = document.getElementById('menu-icon-close');

const hudScore = document.getElementById('hud-score');
const runCoinCountEl = document.getElementById('run-coin-count');
const coinRateTagEl = document.getElementById('coin-rate-tag');

const runMetersVal = document.getElementById('run-meters-val');
const meterGoalLbl = document.getElementById('meter-goal-lbl');
const meterFill = document.getElementById('meter-fill');

const biomePill = document.getElementById('biome-pill');
const biomeCodeEl = document.getElementById('biome-code');
const biomeNameEl = document.getElementById('biome-name');

const soundBtn = document.getElementById('sound-btn');
const soundIconOn = document.getElementById('sound-icon-on');
const soundIconOff = document.getElementById('sound-icon-off');

const fullscreenBtn = document.getElementById('fullscreen-btn');
const fullscreenIconEnter = document.getElementById('fullscreen-icon-enter');
const fullscreenIconExit = document.getElementById('fullscreen-icon-exit');

const hudBottom = document.getElementById('hud-bottom');
const energyPill = document.getElementById('energy-pill');
const energyLabel = document.getElementById('energy-label');
const energyTrack = document.getElementById('energy-track');
const energyFill = document.getElementById('energy-fill');
const energyPct = document.getElementById('energy-pct');
const energyClimbArrow = document.getElementById('energy-climb-arrow');
const hudSpd = document.getElementById('hud-spd');
const hudAlt = document.getElementById('hud-alt');
const hudAltWrap = document.getElementById('hud-alt-wrap');
const breezeTrack = document.getElementById('breeze-track');
const breezeFill = document.getElementById('breeze-fill');
const rollPillBtn = document.getElementById('roll-pill-btn');
const rollFill = document.getElementById('roll-fill');
const touchRollBtn = document.getElementById('touch-roll-btn');
const touchBoostBtn = document.getElementById('touch-boost-btn');
const dragIndicator = document.getElementById('drag-indicator');
const dragKnob = document.getElementById('drag-knob');

// Home Menu & Spotlight
const homeOverlay = document.getElementById('home-overlay');
const homeLevelSpotlight = document.getElementById('home-level-spotlight');
const spotlightKicker = document.getElementById('spotlight-kicker');
const spotlightMech = document.getElementById('spotlight-mech');
const spotlightStars = document.getElementById('spotlight-stars');
const spotlightTitle = document.getElementById('spotlight-title');
const spotlightSub = document.getElementById('spotlight-sub');
const startBtn = document.getElementById('start-btn');
const openLevelsBtn = document.getElementById('open-levels-btn');
const homeLevelsCount = document.getElementById('home-levels-count');
const openShopBtn = document.getElementById('open-shop-btn');
const homeShopDot = document.getElementById('home-shop-dot');
const homePlanePill = document.getElementById('home-plane-pill');
const homeChapterTabs = document.querySelectorAll('.chapter-tab[data-home-chapter]');
const homeLevelGrid = document.getElementById('home-level-grid');
const homeNextMilestone = document.getElementById('home-next-milestone');

// Campaign Level Select Modal
const levelsOverlay = document.getElementById('levels-overlay');
const closeLevelsBtn = document.getElementById('close-levels-btn');
const previewUnlockBtn = document.getElementById('preview-unlock-btn');
const modalStarsCount = document.getElementById('modal-stars-count');
const levelsTabs = document.querySelectorAll('.levels-tab[data-levels-tab]');
const levelsPanelList = document.getElementById('levels-panel-list');
const levelsPanelEndless = document.getElementById('levels-panel-endless');
const levelsChapterDesc = document.getElementById('levels-chapter-desc');
const levelsModalGrid = document.getElementById('levels-modal-grid');
const endlessBiomeGrid = document.getElementById('endless-biome-grid');

// Shop Modal
const shopOverlay = document.getElementById('shop-overlay');
const shopCoinBank = document.getElementById('shop-coin-bank');
const closeShopBtn = document.getElementById('close-shop-btn');
const shopTabs = document.querySelectorAll('.shop-tab[data-shop-tab]');
const shopPanelUpgrades = document.getElementById('shop-panel-upgrades');
const shopPanelPlanes = document.getElementById('shop-panel-planes');
const shopUpgradesList = document.getElementById('shop-upgrades-list');
const shopPlanesGrid = document.getElementById('shop-planes-grid');

// Victory Modal
const victoryOverlay = document.getElementById('victory-overlay');
const victoryLevelBadge = document.getElementById('victory-level-badge');
const victoryFirstClear = document.getElementById('victory-first-clear');
const victoryBestTime = document.getElementById('victory-best-time');
const victoryStarsRow = document.getElementById('victory-stars-row');
const victoryCriteriaList = document.getElementById('victory-criteria-list');
const victoryCoinsHero = document.getElementById('victory-coins-hero');
const victoryRunCoins = document.getElementById('victory-run-coins');
const victoryCoinBreakdown = document.getElementById('victory-coin-breakdown');
const victoryTime = document.getElementById('victory-time');
const victoryRings = document.getElementById('victory-rings');
const victoryRolls = document.getElementById('victory-rolls');
const victoryUnlockBanner = document.getElementById('victory-unlock-banner');
const victoryAdBtn = document.getElementById('victory-ad-btn');
const victoryAdLabel = document.getElementById('victory-ad-label');
const victoryNextBtn = document.getElementById('victory-next-btn');
const victoryReplayBtn = document.getElementById('victory-replay-btn');
const victoryShopBtn = document.getElementById('victory-shop-btn');
const victoryShopDot = document.getElementById('victory-shop-dot');
const victoryLevelsBtn = document.getElementById('victory-levels-btn');

// Death / Fail Menu
const deathOverlay = document.getElementById('death-overlay');
const deathBiomeBadge = document.getElementById('death-biome-badge');
const deathEnergyTag = document.getElementById('death-energy-tag');
const deathHeading = document.getElementById('death-heading');
const deathNewBest = document.getElementById('death-new-best');
const deathCoinsHero = deathOverlay.querySelector('.death-coins-hero');
const deathRunCoins = document.getElementById('death-run-coins');
const deathBankTotal = document.getElementById('death-bank-total');
const deathStat1Lbl = document.getElementById('death-stat1-lbl');
const deathStat2Lbl = document.getElementById('death-stat2-lbl');
const deathMeters = document.getElementById('death-meters');
const deathBestMeters = document.getElementById('death-best-meters');
const deathRings = document.getElementById('death-rings');
const deathUnlockBanner = document.getElementById('death-unlock-banner');
const deathMilestoneBox = document.getElementById('death-milestone-box');
const deathMilestoneLabel = document.getElementById('death-milestone-label');
const deathMilestoneProgress = document.getElementById('death-milestone-progress');
const deathMilestoneFill = document.getElementById('death-milestone-fill');
const deathLevelTip = document.getElementById('death-level-tip');
const adDoubleBtn = document.getElementById('ad-double-btn');
const adDoubleLabel = document.getElementById('ad-double-label');
const deathRetryBtn = document.getElementById('death-retry-btn');
const deathShopBtn = document.getElementById('death-shop-btn');
const deathShopDot = document.getElementById('death-shop-dot');
const deathLevelsBtn = document.getElementById('death-levels-btn');
const deathHomeBtn = document.getElementById('death-home-btn');

// Pause Menu
const pauseOverlay = document.getElementById('pause-overlay');
const pauseBiomeBadge = document.getElementById('pause-biome-badge');
const pauseGoalsBox = document.getElementById('pause-goals-box');
const pauseLevelTitle = document.getElementById('pause-level-title');
const pauseGoalsList = document.getElementById('pause-goals-list');
const statCoins = document.getElementById('stat-coins');
const pauseStat2Lbl = document.getElementById('pause-stat2-lbl');
const pauseStat3Lbl = document.getElementById('pause-stat3-lbl');
const statMeters = document.getElementById('stat-meters');
const statBest = document.getElementById('stat-best');
const toggleComic = document.getElementById('toggle-comic');
const toggleHalftone = document.getElementById('toggle-halftone');
const toggleInvert = document.getElementById('toggle-invert');
const toggleMouse = document.getElementById('toggle-mouse');
const toggleQuality = document.getElementById('toggle-quality');
const resumeBtn = document.getElementById('resume-btn');
const pauseRetryBtn = document.getElementById('pause-retry-btn');
const pauseLevelsBtn = document.getElementById('pause-levels-btn');
const restartBtn = document.getElementById('restart-btn');

const isTouchDevice =
  window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

const BIOME_COLORS = {
  cobalt: '#1a6dff',
  sakura: '#ff4fa6',
  mint: '#00bfa6',
  starlight: '#7c3ec9',
};

const BIOME_SHORT = {
  cobalt: 'COBALT',
  sakura: 'SAKURA',
  mint: 'MINT',
  starlight: 'STARLIGHT',
};

let scorePopTimer = null;
let speechTimer = null;
let wipeTimer = null;
let adSimTimer = null;
let activeShopTab = 'upgrades';
let shopReturnTarget = 'home'; // 'home' | 'dead' | 'victory'
let levelsReturnTarget = 'home'; // 'home' | 'dead' | 'victory' | 'paused'
let activeHomeChapter = 'intro';
let activeLevelsModalTab = 'intro';

function formatMeters(m) {
  return `${Math.max(0, Math.floor(m)).toLocaleString('en-US')}m`;
}

function formatTimeSec(sec) {
  return `${Math.max(0, sec).toFixed(1)}s`;
}

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

function formatStarString(stars) {
  const n = Math.max(0, Math.min(3, stars || 0));
  return '★'.repeat(n) + '☆'.repeat(3 - n);
}

function triggerComicWipe(label) {
  comicWipeText.textContent = label;
  comicWipe.classList.remove('active');
  void comicWipe.offsetWidth;
  comicWipe.classList.add('active');
  clearTimeout(wipeTimer);
  wipeTimer = setTimeout(() => comicWipe.classList.remove('active'), 760);
}

function showTextBubble(tag, message, durationMs = 4600) {
  speechSpeaker.textContent = tag;
  speechText.textContent = message;
  speechToast.classList.remove('hidden');
  speechToast.style.animation = 'none';
  void speechToast.offsetWidth;
  speechToast.style.animation = '';
  clearTimeout(speechTimer);
  speechTimer = setTimeout(() => {
    speechToast.classList.add('hidden');
  }, durationMs);
}

function syncSoundIcons(muted) {
  soundBtn.setAttribute('aria-pressed', String(muted));
  soundIconOn.classList.toggle('hidden', muted);
  soundIconOff.classList.toggle('hidden', !muted);
}

const isFullscreenSupported = Boolean(
  document.fullscreenEnabled ||
    document.webkitFullscreenEnabled ||
    document.documentElement.requestFullscreen ||
    document.documentElement.webkitRequestFullscreen
);

function isFullscreenActive() {
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}

function syncFullscreenUI() {
  if (!isFullscreenSupported) {
    fullscreenBtn.classList.add('hidden');
    return;
  }
  const active = isFullscreenActive();
  fullscreenBtn.setAttribute('aria-pressed', String(active));
  fullscreenBtn.setAttribute('aria-label', active ? 'Exit fullscreen' : 'Enter fullscreen');
  fullscreenBtn.title = active ? 'Exit fullscreen (F)' : 'Toggle fullscreen (F)';
  fullscreenBtn.classList.toggle('is-active', active);
  fullscreenIconEnter.classList.toggle('hidden', active);
  fullscreenIconExit.classList.toggle('hidden', !active);
}

async function toggleFullscreen() {
  if (!isFullscreenSupported) return;
  game.playUiPop();
  try {
    if (isFullscreenActive()) {
      if (document.exitFullscreen) {
        await document.exitFullscreen();
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      }
    } else {
      const target = document.documentElement;
      if (target.requestFullscreen) {
        await target.requestFullscreen();
      } else if (target.webkitRequestFullscreen) {
        target.webkitRequestFullscreen();
      }
    }
  } catch {
    showTextBubble('FULLSCREEN', 'Fullscreen was blocked by the browser.', 3200);
  }
  syncFullscreenUI();
}

function buildPlanePreviewSvg(plane) {
  const c = plane.colors;
  if (plane.shape === 'dart') {
    return `
      <svg viewBox="0 0 88 54" width="76" height="46" fill="none" aria-hidden="true">
        <path d="M78 14L10 27L34 34L78 14Z" fill="${c.wing}" stroke="${c.ink}" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M78 14L34 34L39 46L78 14Z" fill="${c.keel}" stroke="${c.ink}" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M78 14L44 37L62 41L78 14Z" fill="${c.leftStripe}" stroke="${c.ink}" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M78 14L57 22L63 24L78 14Z" fill="${c.nose}"/>
      </svg>`;
  }
  if (plane.shape === 'glider') {
    return `
      <svg viewBox="0 0 88 54" width="76" height="46" fill="none" aria-hidden="true">
        <path d="M72 13L6 25L32 34L72 13Z" fill="${c.wing}" stroke="${c.ink}" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M72 13L32 34L37 47L72 13Z" fill="${c.keel}" stroke="${c.ink}" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M72 13L45 38L74 44L72 13Z" fill="${c.rightStripe}" stroke="${c.ink}" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M16 23L6 15L10 25Z" fill="${c.leftStripe}" stroke="${c.ink}" stroke-width="2" stroke-linejoin="round"/>
      </svg>`;
  }
  if (plane.shape === 'nova') {
    return `
      <svg viewBox="0 0 88 54" width="76" height="46" fill="none" aria-hidden="true">
        <path d="M76 12L10 25L34 33L76 12Z" fill="${c.wing}" stroke="${c.ink}" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M76 12L34 33L40 46L76 12Z" fill="${c.keel}" stroke="${c.ink}" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M76 12L46 37L66 43L76 12Z" fill="${c.rightStripe}" stroke="${c.ink}" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M36 22L28 10L44 20Z" fill="${c.leftStripe}" stroke="${c.ink}" stroke-width="2" stroke-linejoin="round"/>
        <path d="M76 12L58 19L63 22L76 12Z" fill="${c.nose}"/>
      </svg>`;
  }
  return `
    <svg viewBox="0 0 88 54" width="76" height="46" fill="none" aria-hidden="true">
      <path d="M74 12L12 26L34 33L74 12Z" fill="${c.wing}" stroke="${c.ink}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M74 12L34 33L40 46L74 12Z" fill="${c.rightStripe}" stroke="${c.ink}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M74 12L48 36L62 41L74 12Z" fill="${c.leftStripe}" stroke="${c.ink}" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M74 12L58 20L63 23L74 12Z" fill="${c.nose}"/>
    </svg>`;
}

// =========================================================================
// HOME SPOTLIGHT & QUICK LEVEL DECK
// =========================================================================

function renderHomeSpotlight(progress) {
  if (progress.playMode === 'endless') {
    const b = game.getBiome();
    spotlightKicker.textContent = `FREE FLIGHT · ${b.code}`;
    spotlightMech.textContent = `+${progress.coinsPerRing} COINS/RING`;
    spotlightStars.textContent = `BEST ${formatMeters(progress.bestMeters)}`;
    spotlightTitle.textContent = b.name;
    spotlightSub.textContent = b.subtitle;
    startBtn.textContent = 'TAP ANYWHERE FOR FREE FLIGHT';
    return;
  }

  const lvl = game.getActiveLevel();
  const rec = getLevelRecord(progress, lvl.id);
  spotlightKicker.textContent = lvl.isIntro ? `LVL ${lvl.code} · INTRO` : `LVL ${lvl.code} · SAMPLE`;
  spotlightMech.textContent = lvl.mechanicTag;
  spotlightStars.textContent = formatStarString(rec.stars);
  spotlightStars.setAttribute('aria-label', `${rec.stars} of 3 stars`);
  spotlightTitle.textContent = lvl.name;
  spotlightSub.textContent = lvl.subtitle;
  startBtn.textContent = `TAP ANYWHERE TO FLY LVL ${lvl.code}`;
}

function setHomeChapter(chapterId) {
  activeHomeChapter = chapterId;
  homeChapterTabs.forEach((tab) => {
    tab.classList.toggle('active', tab.dataset.homeChapter === activeHomeChapter);
  });
  renderHomeLevelDeck(game.getProgress());
}

function renderHomeLevelDeck(progress) {
  const levels = game.getLevelList().filter((l) => l.chapter === activeHomeChapter);
  homeLevelGrid.innerHTML = '';

  levels.forEach((lvl) => {
    const unlocked = isLevelUnlocked(progress, lvl);
    const rec = getLevelRecord(progress, lvl.id);
    const active = progress.playMode === 'level' && progress.selectedLevelId === lvl.id;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `level-mini-card${active ? ' active' : ''}${unlocked ? '' : ' is-locked'}`;
    btn.dataset.levelId = lvl.id;

    const swatch = BIOME_COLORS[lvl.biome] || '#1a6dff';
    const biomeLabel = BIOME_SHORT[lvl.biome] || 'COBALT';

    btn.innerHTML = `
      <div class="level-mini-top">
        <span class="biome-card-num">${lvl.code}</span>
        <span class="level-biome-dot">
          <span class="level-biome-swatch" style="background:${swatch}"></span>
          ${biomeLabel}
        </span>
      </div>
      <div class="level-mini-name">${lvl.name}</div>
      <div class="level-mini-mech">${lvl.mechanicTag}</div>
      <div class="level-mini-foot">
        <span class="mini-stars">${unlocked ? formatStarString(rec.stars) : 'LOCKED'}</span>
        <span class="level-mini-badge">${active ? 'READY' : rec.completed ? 'CLEAR' : unlocked ? 'PLAY' : `LVL ${String(lvl.number - 1).padStart(2, '0')}`}</span>
      </div>
    `;

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!unlocked) {
        game.playUiPop();
        showTextBubble(
          'LOCKED LEVEL',
          `Clear Level ${String(lvl.number - 1).padStart(2, '0')} to unlock ${lvl.name} — or toggle UNLOCK ALL inside All Levels!`,
          4200
        );
        return;
      }
      if (active) {
        launchRun();
        return;
      }
      game.selectLevel(lvl.id);
      showTextBubble(
        `LVL ${lvl.code} · ${lvl.mechanicTag}`,
        `${lvl.name} selected! Tap again or tap anywhere above to launch.`,
        3200
      );
    });

    homeLevelGrid.appendChild(btn);
  });

  if (progress.unlockAllPreview) {
    homeNextMilestone.textContent = 'PREVIEW MODE · ALL 15 UNLOCKED';
  } else if (progress.completedLevels >= progress.totalLevels) {
    homeNextMilestone.textContent = `ALL ${progress.totalLevels} LEVELS CLEARED!`;
  } else {
    const nextNum = Math.min(progress.totalLevels, progress.highestUnlockedLevel);
    homeNextMilestone.textContent = `UNLOCKED: ${nextNum} / ${progress.totalLevels}`;
  }
}

// =========================================================================
// CAMPAIGN LEVEL SELECT MODAL (ALL 15 LEVELS + PREVIEW UNLOCK + FREE FLIGHT)
// =========================================================================

function renderEndlessBiomes(progress) {
  const biomes = game.getBiomeList();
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
        game.playUiPop();
        showTextBubble(
          'BIOME LOCKED',
          `Progress in the Campaign levels (or enable UNLOCK ALL) to fly freely in ${b.name}!`,
          4000
        );
        return;
      }
      game.selectBiome(b.id);
      closeLevelsModal(false);
      triggerComicWipe(`FREE FLIGHT · ${b.name.toUpperCase()}`);
      game.startEndless();
    });

    endlessBiomeGrid.appendChild(btn);
  });
}

function renderLevelsModal(progress) {
  modalStarsCount.textContent = `${progress.totalStars} / ${progress.maxStars}`;
  previewUnlockBtn.classList.toggle('is-active', Boolean(progress.unlockAllPreview));
  previewUnlockBtn.textContent = progress.unlockAllPreview ? 'UNLOCK ALL: ON' : 'UNLOCK ALL';

  levelsTabs.forEach((t) => {
    t.classList.toggle('active', t.dataset.levelsTab === activeLevelsModalTab);
  });

  const isEndlessTab = activeLevelsModalTab === 'endless';
  levelsPanelList.classList.toggle('hidden', isEndlessTab);
  levelsPanelEndless.classList.toggle('hidden', !isEndlessTab);

  if (isEndlessTab) {
    renderEndlessBiomes(progress);
    return;
  }

  const chapter = game.getChapterList().find((c) => c.id === activeLevelsModalTab);
  levelsChapterDesc.textContent = chapter ? chapter.subtitle : '';

  const levels = game.getLevelList().filter((l) => l.chapter === activeLevelsModalTab);
  levelsModalGrid.innerHTML = '';

  levels.forEach((lvl) => {
    const unlocked = isLevelUnlocked(progress, lvl);
    const rec = getLevelRecord(progress, lvl.id);
    const selected = progress.playMode === 'level' && progress.selectedLevelId === lvl.id;
    const swatch = BIOME_COLORS[lvl.biome] || '#1a6dff';
    const biomeLabel = BIOME_SHORT[lvl.biome] || 'COBALT';

    const row = document.createElement('div');
    row.className = `level-row-card${selected ? ' is-selected' : ''}${rec.completed ? ' is-completed' : ''}${unlocked ? '' : ' is-locked'}`;

    const bestMeta = rec.completed
      ? `BEST ${formatTimeSec(rec.bestTime || 0)} · ${rec.bestRings}/${lvl.rings.length} RINGS`
      : `${lvl.rings.length} RINGS${lvl.timeLimit ? ` · ${lvl.timeLimit}s LIMIT` : ''} · +${lvl.clearReward} CLEAR BONUS`;

    row.innerHTML = `
      <span class="level-row-num">${lvl.code}</span>
      <div class="level-row-body">
        <div class="level-row-head">
          <span class="level-row-title">${lvl.name}</span>
          <span class="level-row-tag">${lvl.mechanicTag}</span>
          <span class="level-biome-dot">
            <span class="level-biome-swatch" style="background:${swatch}"></span>
            ${biomeLabel}
          </span>
        </div>
        <p class="level-row-sub">${lvl.subtitle}</p>
        <div class="level-row-meta">
          <span class="mini-stars">${formatStarString(rec.stars)}</span>
          <span>${bestMeta}</span>
        </div>
      </div>
      <div class="level-row-actions">
        <button type="button" class="shop-buy-btn${rec.completed ? ' is-equip' : ''}" ${unlocked ? '' : 'disabled'}>
          ${unlocked ? 'FLY' : `CLEAR ${String(lvl.number - 1).padStart(2, '0')}`}
        </button>
      </div>
    `;

    const playBtn = row.querySelector('button');
    playBtn.addEventListener('click', () => {
      if (!unlocked) return;
      activeHomeChapter = lvl.chapter;
      closeLevelsModal(false);
      launchSpecificLevel(lvl.id);
    });

    levelsModalGrid.appendChild(row);
  });
}

function openLevelsModal(from = 'home') {
  levelsReturnTarget = from;
  const activeLvl = game.getActiveLevel();
  activeLevelsModalTab = game.getProgress().playMode === 'endless' ? 'endless' : activeLvl.chapter;
  renderLevelsModal(game.getProgress());
  game.playUiPop();
  if (from === 'dead') deathOverlay.classList.add('hidden');
  if (from === 'victory') victoryOverlay.classList.add('hidden');
  if (from === 'paused') pauseOverlay.classList.add('hidden');
  levelsOverlay.classList.remove('hidden');
}

function closeLevelsModal(restoreOverlay = true) {
  game.playUiPop();
  levelsOverlay.classList.add('hidden');
  if (!restoreOverlay) return;
  if (levelsReturnTarget === 'dead' && game.getMode() === 'dead') {
    deathOverlay.classList.remove('hidden');
  } else if (levelsReturnTarget === 'victory' && game.getMode() === 'victory') {
    victoryOverlay.classList.remove('hidden');
  } else if (levelsReturnTarget === 'paused' && game.getMode() === 'paused') {
    pauseOverlay.classList.remove('hidden');
  }
}

// =========================================================================
// PAPER SHOP MODAL
// =========================================================================

function renderShop(progress) {
  shopCoinBank.textContent = String(progress.coins);

  shopUpgradesList.innerHTML = '';
  game.getUpgradeList().forEach((u) => {
    const lvl = progress.upgrades[u.id] || 0;
    const cost = getUpgradeCost(u.id, lvl);
    const maxed = cost === null;
    const canAfford = !maxed && progress.coins >= cost;

    let pipsHtml = '';
    for (let i = 0; i < u.maxLevel; i++) {
      pipsHtml += `<span class="level-pip${i < lvl ? ' filled' : ''}"></span>`;
    }

    const row = document.createElement('div');
    row.className = 'upgrade-item';
    row.innerHTML = `
      <div class="upgrade-name-row">
        <span class="upgrade-name">${u.name}</span>
        <span class="upgrade-bonus">${u.formatBonus(lvl)}</span>
      </div>
      <p class="upgrade-desc">${u.shortDesc}</p>
      <div class="level-pips" aria-label="Level ${lvl} of ${u.maxLevel}">${pipsHtml}</div>
      <button type="button" class="shop-buy-btn" ${maxed || !canAfford ? 'disabled' : ''}>
        ${maxed ? 'MAXED' : `${cost} COINS`}
      </button>
    `;

    const buyBtn = row.querySelector('.shop-buy-btn');
    buyBtn.addEventListener('click', () => {
      const res = game.buyUpgrade(u.id);
      if (res.ok) {
        showTextBubble('UPGRADED!', `${u.name} reached Lv.${res.level} — ${u.formatBonus(res.level)}!`, 3400);
      }
    });
    shopUpgradesList.appendChild(row);
  });

  shopPlanesGrid.innerHTML = '';
  game.getPlaneList().forEach((p) => {
    const owned = progress.ownedPlanes.includes(p.id);
    const equipped = progress.equippedPlane === p.id;
    const canAfford = owned || progress.coins >= p.cost;

    const card = document.createElement('div');
    card.className = `plane-card${equipped ? ' equipped' : ''}`;

    const badgesHtml = p.statBadges
      .map((b) => `<span class="plane-stat-badge">${b}</span>`)
      .join('');

    let btnClass = 'shop-buy-btn';
    let btnLabel = `${p.cost} COINS`;
    if (equipped) {
      btnClass += ' is-equipped';
      btnLabel = 'EQUIPPED';
    } else if (owned) {
      btnClass += ' is-equip';
      btnLabel = 'EQUIP';
    }

    card.innerHTML = `
      <div class="plane-preview-box">${buildPlanePreviewSvg(p)}</div>
      <div class="plane-card-header">
        <span class="plane-card-name">${p.name}</span>
      </div>
      <div class="plane-badges">${badgesHtml}</div>
      <p class="plane-card-desc">${p.tagline}</p>
      <button type="button" class="${btnClass}" ${equipped || !canAfford ? 'disabled' : ''}>
        ${btnLabel}
      </button>
    `;

    const actionBtn = card.querySelector('button');
    actionBtn.addEventListener('click', () => {
      const res = game.buyOrEquipPlane(p.id);
      if (res.ok) {
        const msg =
          res.action === 'bought'
            ? `Unlocked & equipped ${p.name}! Take it for a spin!`
            : `Equipped ${p.name}!`;
        showTextBubble('HANGAR', msg, 3600);
      }
    });

    shopPlanesGrid.appendChild(card);
  });
}

function setShopTab(tabName) {
  activeShopTab = tabName === 'planes' ? 'planes' : 'upgrades';
  shopTabs.forEach((t) => {
    const active = t.dataset.shopTab === activeShopTab;
    t.classList.toggle('active', active);
    t.setAttribute('aria-selected', String(active));
  });
  shopPanelUpgrades.classList.toggle('hidden', activeShopTab !== 'upgrades');
  shopPanelPlanes.classList.toggle('hidden', activeShopTab !== 'planes');
}

function openShop(tab = 'upgrades', from = 'home') {
  shopReturnTarget = from;
  setShopTab(tab);
  renderShop(game.getProgress());
  game.playUiPop();
  if (from === 'dead') deathOverlay.classList.add('hidden');
  if (from === 'victory') victoryOverlay.classList.add('hidden');
  shopOverlay.classList.remove('hidden');
}

function closeShop() {
  game.playUiPop();
  shopOverlay.classList.add('hidden');
  if (shopReturnTarget === 'dead' && game.getMode() === 'dead') {
    renderDeathScreen(game.getRunSummary());
    deathOverlay.classList.remove('hidden');
  } else if (shopReturnTarget === 'victory' && game.getMode() === 'victory') {
    const vs = game.getVictorySummary();
    if (vs) renderVictoryScreen(vs);
    victoryOverlay.classList.remove('hidden');
  }
}

// =========================================================================
// TUTORIAL CHECKLIST, VICTORY SCREEN & DEATH / RETRY SCREEN
// =========================================================================

function renderTutorialChecklist(steps) {
  if (!steps || steps.length === 0 || game.getMode() !== 'playing') {
    tutorialCard.classList.add('hidden');
    return;
  }
  const lvl = game.getActiveLevel();
  tutorialCardTag.textContent = `LESSON ${lvl.code}`;
  tutorialCardMech.textContent = lvl.mechanicTag;
  tutorialStepsList.innerHTML = '';

  steps.forEach((s) => {
    const li = document.createElement('li');
    li.className = `tutorial-step-item${s.done ? ' is-done' : ''}`;
    li.innerHTML = `
      <span class="tutorial-step-check">${s.done ? '✓' : '·'}</span>
      <span>${s.label}</span>
    `;
    tutorialStepsList.appendChild(li);
  });

  tutorialCard.classList.remove('hidden');
}

function renderVictoryScreen(summary) {
  clearTimeout(adSimTimer);
  const lvl = summary.level;

  victoryLevelBadge.textContent = `LVL ${lvl.code} · ${lvl.name.toUpperCase()}`;
  victoryFirstClear.classList.toggle('hidden', !summary.isFirstClear);
  victoryBestTime.classList.toggle('hidden', !summary.isBestTime || summary.isFirstClear);

  // Animate 1–3 stars
  const starEls = victoryStarsRow.querySelectorAll('.victory-star');
  starEls.forEach((el, idx) => {
    el.classList.remove('is-earned');
    void el.offsetWidth;
    if (idx < summary.stars) {
      el.classList.add('is-earned');
    }
  });

  // Render star criteria breakdown
  victoryCriteriaList.innerHTML = '';
  summary.criteria.forEach((c) => {
    const li = document.createElement('li');
    li.className = `victory-criteria-item${c.met ? ' is-met' : ''}`;
    li.innerHTML = `
      <span class="victory-criteria-star">${c.met ? '★' : '☆'}</span>
      <span>${c.label}</span>
    `;
    victoryCriteriaList.appendChild(li);
  });

  victoryRunCoins.textContent = String(summary.totalRunCoins);
  const parts = [`RINGS +${summary.ringCoins}`];
  if (summary.firstClearBonus > 0) parts.push(`CLEAR +${summary.firstClearBonus}`);
  if (summary.starBonus > 0) parts.push(`STARS +${summary.starBonus}`);
  parts.push(`BANK: ${summary.totalCoins}`);
  victoryCoinBreakdown.textContent = parts.join(' · ');

  victoryTime.textContent = formatTimeSec(summary.time);
  victoryRings.textContent = `${summary.rings}/${summary.totalRings}`;
  victoryRolls.textContent = String(summary.rollCatches);

  if (summary.unlockedNextLevel) {
    victoryUnlockBanner.textContent = `UNLOCKED LVL ${summary.unlockedNextLevel.code}: ${summary.unlockedNextLevel.name.toUpperCase()}!`;
    victoryUnlockBanner.classList.remove('hidden');
  } else {
    victoryUnlockBanner.classList.add('hidden');
  }

  victoryShopDot.classList.toggle('hidden', !summary.canAffordShop);

  victoryAdBtn.classList.remove('is-claimed');
  if (summary.adDoubled) {
    victoryAdBtn.disabled = true;
    victoryAdBtn.classList.add('is-claimed');
    victoryAdLabel.textContent = '2× COINS CLAIMED!';
  } else if (summary.totalRunCoins <= 0) {
    victoryAdBtn.disabled = true;
    victoryAdLabel.textContent = 'NO COINS TO DOUBLE';
  } else {
    victoryAdBtn.disabled = false;
    victoryAdLabel.textContent = `WATCH AD · 2× COINS (+${summary.totalRunCoins})`;
  }

  if (summary.nextLevel) {
    victoryNextBtn.textContent = `NEXT: LVL ${summary.nextLevel.code} ${summary.nextLevel.name.toUpperCase()} →`;
    victoryNextBtn.dataset.hasNext = 'true';
  } else {
    victoryNextBtn.textContent = 'CAMPAIGN COMPLETE! · REPLAY';
    victoryNextBtn.dataset.hasNext = 'false';
  }
}

function renderDeathScreen(summary) {
  clearTimeout(adSimTimer);

  if (summary.isLevelMode && summary.level) {
    const lvl = summary.level;
    deathBiomeBadge.textContent = `LVL ${lvl.code} · ${lvl.name.toUpperCase()}`;
    deathEnergyTag.classList.toggle('hidden', !summary.crashOutOfEnergy);
    deathHeading.textContent =
      summary.failReason === 'timeout'
        ? "TIME'S UP!"
        : summary.crashSurface === 'water'
          ? 'SPLASHED!'
          : 'CRASHED!';
    deathNewBest.classList.add('hidden');

    deathRunCoins.textContent = String(summary.runCoins);
    deathBankTotal.textContent = `TOTAL BANK: ${summary.totalCoins} COINS`;

    deathStat1Lbl.textContent = 'PROGRESS';
    deathStat2Lbl.textContent = 'TIME';
    deathMeters.textContent = `${summary.levelProgressPct}%`;
    deathBestMeters.textContent = formatTimeSec(summary.levelTime);
    deathRings.textContent = `${summary.runRings}/${summary.levelTotalRings}`;

    deathUnlockBanner.classList.add('hidden');
    deathMilestoneLabel.textContent = 'DISTANCE TO FINISH GATE';
    deathMilestoneProgress.textContent = `${summary.levelProgressPct}%`;
    deathMilestoneFill.style.width = `${summary.levelProgressPct}%`;
    deathLevelTip.textContent = `TIP: ${lvl.tip}`;
    deathLevelTip.classList.remove('hidden');
    deathMilestoneBox.classList.remove('hidden');
    deathRetryBtn.textContent = `RETRY LVL ${lvl.code}`;
  } else {
    deathBiomeBadge.textContent = `${summary.biome.code} ${summary.biome.name.toUpperCase()}`;
    deathEnergyTag.classList.toggle('hidden', !summary.crashOutOfEnergy);
    deathHeading.textContent = summary.crashSurface === 'water' ? 'SPLASHED!' : 'CRASHED!';
    deathNewBest.classList.toggle('hidden', !summary.isNewBest);

    deathRunCoins.textContent = String(summary.runCoins);
    deathBankTotal.textContent = `TOTAL BANK: ${summary.totalCoins} COINS`;

    deathStat1Lbl.textContent = 'DISTANCE';
    deathStat2Lbl.textContent = 'BEST RUN';
    deathMeters.textContent = formatMeters(summary.runMeters);
    deathBestMeters.textContent = formatMeters(summary.bestMeters);
    deathRings.textContent = String(summary.runRings);

    deathLevelTip.classList.add('hidden');
    if (summary.unlockedBiomes.length > 0) {
      const names = summary.unlockedBiomes
        .map((b) => `${b.code} ${b.name.toUpperCase()} (+${b.coinValue} COINS/RING)`)
        .join(' · ');
      deathUnlockBanner.textContent = `NEW BIOME UNLOCKED: ${names}`;
      deathUnlockBanner.classList.remove('hidden');
    } else {
      deathUnlockBanner.classList.add('hidden');
    }

    if (summary.nextLockedBiome) {
      const goal = summary.nextLockedBiome.unlockMeters;
      const pct = Math.min(100, Math.round((summary.bestMeters / goal) * 100));
      deathMilestoneLabel.textContent = `NEXT: ${summary.nextLockedBiome.name.toUpperCase()}`;
      deathMilestoneProgress.textContent = `${formatMeters(summary.bestMeters)} / ${formatMeters(goal)}`;
      deathMilestoneFill.style.width = `${pct}%`;
      deathMilestoneBox.classList.remove('hidden');
    } else {
      deathMilestoneBox.classList.add('hidden');
    }
    deathRetryBtn.textContent = 'FLY AGAIN';
  }

  deathShopDot.classList.toggle('hidden', !summary.canAffordShop);

  adDoubleBtn.classList.remove('is-claimed');
  if (summary.adDoubled) {
    adDoubleBtn.disabled = true;
    adDoubleBtn.classList.add('is-claimed');
    adDoubleLabel.textContent = '2× COINS CLAIMED!';
  } else if (summary.runCoins <= 0) {
    adDoubleBtn.disabled = true;
    adDoubleLabel.textContent = 'PASS RINGS TO UNLOCK 2× AD';
  } else {
    adDoubleBtn.disabled = false;
    adDoubleLabel.textContent = `WATCH AD · 2× COINS (+${summary.runCoins})`;
  }
}

function renderPauseGoals() {
  const prog = game.getProgress();
  if (prog.playMode !== 'level') {
    pauseGoalsBox.classList.add('hidden');
    pauseStat2Lbl.textContent = 'METERS';
    pauseStat3Lbl.textContent = 'BEST';
    return;
  }
  const lvl = game.getActiveLevel();
  pauseLevelTitle.textContent = `LVL ${lvl.code} · ${lvl.name} — 3-STAR GOALS`;
  pauseGoalsList.innerHTML = `
    <li>★ Cross the Finish Gate</li>
    <li>★★ ${lvl.starRules.star2.label}</li>
    <li>★★★ ${lvl.starRules.star3.label}</li>
  `;
  pauseGoalsBox.classList.remove('hidden');
  pauseStat2Lbl.textContent = 'RINGS';
  pauseStat3Lbl.textContent = 'TIME';
}

function syncProgressUI(progress) {
  homeCoinBank.textContent = String(progress.coins);
  homeStarsCount.textContent = `${progress.totalStars} / ${progress.maxStars}`;
  homeLevelsCount.textContent = `${progress.completedLevels}/${progress.totalLevels}`;
  homeShopDot.classList.toggle('hidden', !progress.canAffordShop);
  deathShopDot.classList.toggle('hidden', !progress.canAffordShop);
  victoryShopDot.classList.toggle('hidden', !progress.canAffordShop);

  renderHomeSpotlight(progress);
  renderHomeLevelDeck(progress);
  if (!shopOverlay.classList.contains('hidden')) {
    renderShop(progress);
  }
  if (!levelsOverlay.classList.contains('hidden')) {
    renderLevelsModal(progress);
  }
}

function syncHeaderTag(data) {
  if (data.isLevelMode && data.level) {
    biomeCodeEl.textContent = `LVL ${data.level.code}`;
    biomeNameEl.textContent = data.level.name.toUpperCase();
    pauseBiomeBadge.textContent = `LVL ${data.level.code}`;
  } else if (data.biome) {
    biomeCodeEl.textContent = data.biome.code;
    biomeNameEl.textContent = data.biome.name.toUpperCase();
    pauseBiomeBadge.textContent = `${data.biome.code} ${data.biome.name.split(' ')[0].toUpperCase()}`;
  }
}

function syncModeUI(mode) {
  if (mode === 'home') {
    homeOverlay.classList.remove('hidden', 'is-hiding');
    homeTopStats.classList.remove('hidden');
    flightHudLeft.classList.add('hidden');
    tutorialCard.classList.add('hidden');
    waypointIndicator.classList.add('hidden');
    biomePill.classList.add('hidden');
    hudBottom.classList.add('hidden');
    touchRollBtn.classList.add('hidden');
    touchBoostBtn.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    deathOverlay.classList.add('hidden');
    victoryOverlay.classList.add('hidden');
    menuIconBars.classList.remove('hidden');
    menuIconClose.classList.add('hidden');
    syncProgressUI(game.getProgress());
  } else if (mode === 'playing') {
    homeOverlay.classList.add('is-hiding');
    setTimeout(() => {
      if (game.getMode() !== 'home') homeOverlay.classList.add('hidden');
    }, 380);
    shopOverlay.classList.add('hidden');
    levelsOverlay.classList.add('hidden');
    deathOverlay.classList.add('hidden');
    victoryOverlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    homeTopStats.classList.add('hidden');
    flightHudLeft.classList.remove('hidden');
    biomePill.classList.remove('hidden');
    hudBottom.classList.remove('hidden');
    menuIconBars.classList.remove('hidden');
    menuIconClose.classList.add('hidden');
    if (isTouchDevice) {
      touchRollBtn.classList.remove('hidden');
      touchBoostBtn.classList.remove('hidden');
    }
  } else if (mode === 'paused') {
    renderPauseGoals();
    pauseOverlay.classList.remove('hidden');
    waypointIndicator.classList.add('hidden');
    touchRollBtn.classList.add('hidden');
    touchBoostBtn.classList.add('hidden');
    menuIconBars.classList.add('hidden');
    menuIconClose.classList.remove('hidden');
  } else if (mode === 'dead') {
    homeOverlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    shopOverlay.classList.add('hidden');
    levelsOverlay.classList.add('hidden');
    victoryOverlay.classList.add('hidden');
    tutorialCard.classList.add('hidden');
    waypointIndicator.classList.add('hidden');
    hudBottom.classList.add('hidden');
    touchRollBtn.classList.add('hidden');
    touchBoostBtn.classList.add('hidden');
    flightHudLeft.classList.add('hidden');
    biomePill.classList.add('hidden');
    homeTopStats.classList.remove('hidden');
    deathOverlay.classList.remove('hidden');
  } else if (mode === 'victory') {
    homeOverlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    shopOverlay.classList.add('hidden');
    levelsOverlay.classList.add('hidden');
    deathOverlay.classList.add('hidden');
    tutorialCard.classList.add('hidden');
    waypointIndicator.classList.add('hidden');
    hudBottom.classList.add('hidden');
    touchRollBtn.classList.add('hidden');
    touchBoostBtn.classList.add('hidden');
    flightHudLeft.classList.add('hidden');
    biomePill.classList.add('hidden');
    homeTopStats.classList.remove('hidden');
    victoryOverlay.classList.remove('hidden');
  }
}

let lastMilestoneToastAt = 0;
let lastEnergyToastAt = 0;
let energyRefillPopTimer = null;

const DRAG_KNOB_MAX_RADIUS = 68;
const DRAG_KNOB_SCALE = 0.9;
let dragIndicatorActive = false;
let dragOriginX = NaN;
let dragOriginY = NaN;

function updateDragJoystick(drag) {
  const isTouchDrag =
    Boolean(drag && drag.active) &&
    (drag.pointerType === 'touch' || drag.pointerType === 'pen');

  if (isTouchDrag) {
    if (!dragIndicatorActive) {
      dragIndicatorActive = true;
      dragIndicator.classList.add('active');
    }
    if (drag.startX !== dragOriginX || drag.startY !== dragOriginY) {
      dragOriginX = drag.startX;
      dragOriginY = drag.startY;
      dragIndicator.style.transform = `translate3d(${drag.startX}px, ${drag.startY}px, 0)`;
    }
    let dx = (drag.curX - drag.startX) * DRAG_KNOB_SCALE;
    let dy = (drag.curY - drag.startY) * DRAG_KNOB_SCALE;
    const dist = Math.hypot(dx, dy);
    if (dist > DRAG_KNOB_MAX_RADIUS) {
      const scale = DRAG_KNOB_MAX_RADIUS / dist;
      dx *= scale;
      dy *= scale;
    }
    dragKnob.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`;
  } else if (dragIndicatorActive) {
    dragIndicatorActive = false;
    dragIndicator.classList.remove('active');
  }
}

const game = createGame(canvas, {
  onDragUpdate(drag) {
    updateDragJoystick(drag);
  },

  onModeChange(mode) {
    syncModeUI(mode);
  },

  onProgressChange(progress) {
    syncProgressUI(progress);
  },

  onTutorialUpdate(steps) {
    renderTutorialChecklist(steps);
  },

  onCourseHint(hint) {
    showTextBubble(hint.tag, hint.text, 4400);
  },

  onOffCourseWarning() {
    showTextBubble('OFF COURSE!', 'Follow the floating arrow pointer back toward the Finish Gate!', 3200);
  },

  onCoinCollect(info) {
    const stylish = Boolean(info && info.stylish);
    hudScore.classList.remove('pop', 'stylish-pop');
    void hudScore.offsetWidth;
    hudScore.classList.add(stylish ? 'stylish-pop' : 'pop');
    clearTimeout(scorePopTimer);
    scorePopTimer = setTimeout(
      () => hudScore.classList.remove('pop', 'stylish-pop'),
      stylish ? 420 : 260
    );

    if (info && info.energyRefilled) {
      energyPill.classList.remove('is-refill');
      void energyPill.offsetWidth;
      energyPill.classList.add('is-refill');
      clearTimeout(energyRefillPopTimer);
      energyRefillPopTimer = setTimeout(
        () => energyPill.classList.remove('is-refill'),
        info.wasEnergyDepleted ? 520 : 340
      );
    }
  },

  onEnergyDepleted() {
    const now = performance.now();
    if (now - lastMilestoneToastAt < 3800 || now - lastEnergyToastAt < 4500) return;
    lastEnergyToastAt = now;
    showTextBubble(
      'NO ENERGY!',
      'Plane is falling! Bank into a golden circle to refill energy & pull up!',
      3000
    );
  },

  onEnergyRecovered() {
    const now = performance.now();
    if (now - lastMilestoneToastAt < 4200) return;
    lastEnergyToastAt = now;
    showTextBubble(
      'CLUTCH REFILL!',
      'Golden circle restored your energy — pull up!',
      2400
    );
  },

  onBarrelRollCatch({ gained, bonus }) {
    if (performance.now() - lastMilestoneToastAt < 4500) return;
    showTextBubble(
      'BARREL ROLL CATCH!',
      `+${gained} coins (+${bonus} style bonus) & faster roll recharge!`,
      2400
    );
  },

  onBiomeUnlocked(biome) {
    lastMilestoneToastAt = performance.now();
    showTextBubble(
      `MILESTONE ${formatMeters(biome.unlockMeters)}!`,
      `${biome.name} unlocked!`,
      5200
    );
  },

  onNewBestMeters(meters) {
    showTextBubble('NEW RECORD!', `Passed your best flight at ${formatMeters(meters)} — keep gliding!`, 3600);
  },

  onLevelComplete(summary) {
    renderVictoryScreen(summary);
  },

  onPlayerDied(summary) {
    renderDeathScreen(summary);
  },

  onHudUpdate(data) {
    runCoinCountEl.textContent = String(data.runCoins);
    coinRateTagEl.textContent = `+${data.coinsPerRing}`;
    statCoins.textContent = String(data.runCoins);

    if (data.isLevelMode && data.level) {
      runMetersVal.textContent = `${data.runRings}/${data.levelTotalRings} RINGS`;
      if (data.levelTimeLimit) {
        const rem = Math.max(0, data.levelTimeLimit - data.levelTime);
        meterGoalLbl.textContent = `${rem.toFixed(1)}s LEFT · ${data.levelDistToGate}m`;
        meterGoalLbl.classList.toggle('is-urgent', rem <= 6.0);
      } else {
        meterGoalLbl.textContent = `${formatClock(data.levelTime)} · ${data.levelDistToGate}m GATE`;
        meterGoalLbl.classList.remove('is-urgent');
      }
      meterFill.style.transform = `scaleX(${Math.max(0, Math.min(1, data.levelProgressRatio)).toFixed(3)})`;
      statMeters.textContent = `${data.runRings}/${data.levelTotalRings}`;
      statBest.textContent = formatTimeSec(data.levelTime);
    } else {
      runMetersVal.textContent = formatMeters(data.runMeters);
      meterGoalLbl.classList.remove('is-urgent');
      statMeters.textContent = formatMeters(data.runMeters);
      statBest.textContent = formatMeters(data.bestMeters);
      if (data.nextLockedBiome) {
        const goal = data.nextLockedBiome.unlockMeters;
        const ratio = Math.min(1, data.runMeters / goal);
        meterGoalLbl.textContent = `→ ${formatMeters(goal)} ${data.nextLockedBiome.name.split(' ')[0].toUpperCase()}`;
        meterFill.style.transform = `scaleX(${ratio.toFixed(3)})`;
      } else {
        meterGoalLbl.textContent = `BEST ${formatMeters(data.bestMeters)}`;
        const ratio = data.bestMeters > 0 ? Math.min(1, data.runMeters / data.bestMeters) : 1;
        meterFill.style.transform = `scaleX(${ratio.toFixed(3)})`;
      }
    }

    // 3D-to-2D Floating Waypoint Pointer (shown when offscreen or guiding to Finish Gate / Roll Ring)
    const wp = data.waypoint;
    const showWaypoint =
      data.mode === 'playing' &&
      wp &&
      wp.visible &&
      (wp.offscreen || wp.kind === 'gate' || (wp.kind === 'roll' && wp.distance < 120));
    if (showWaypoint) {
      waypointIndicator.classList.remove('hidden');
      waypointIndicator.classList.toggle('is-roll', wp.kind === 'roll');
      waypointIndicator.classList.toggle('is-ring', wp.kind === 'ring');

      const px = Math.round(wp.screenX * window.innerWidth);
      const py = Math.round(
        (wp.offscreen ? wp.screenY : Math.max(0.15, wp.screenY - 0.07)) * window.innerHeight
      );
      waypointIndicator.style.transform = `translate3d(${px}px, ${py}px, 0) translate(-50%, -50%)`;

      if (wp.offscreen) {
        const deg = Math.round((wp.angle * 180) / Math.PI);
        waypointArrow.style.transform = `rotate(${deg}deg)`;
      } else {
        waypointArrow.style.transform = 'rotate(90deg)';
      }

      const prefix = wp.kind === 'gate' ? 'FINISH' : wp.kind === 'roll' ? 'ROLL' : 'RING';
      waypointLabel.textContent = `${prefix} ${wp.distance}m`;
    } else {
      waypointIndicator.classList.add('hidden');
    }

    // Flight Energy bar
    const energyRatio = Math.max(0, Math.min(1, typeof data.energy === 'number' ? data.energy : 1));
    const energyClipRight = ((1 - energyRatio) * 100).toFixed(2);
    const isPlaying = data.mode === 'playing';
    const isEnergyEmpty = isPlaying && (Boolean(data.isEnergyDepleted) || energyRatio <= 0.001);
    const isEnergyLow = isPlaying && !isEnergyEmpty && energyRatio <= 0.25;
    const isClimbing = isPlaying && !isEnergyEmpty && Boolean(data.isClimbingWithEnergy);
    const isClimbDenied = isEnergyEmpty && Boolean(data.climbDenied);

    energyFill.style.clipPath = `inset(0 ${energyClipRight}% 0 0 round 999px)`;
    energyPct.textContent = `${Math.round(energyRatio * 100)}%`;
    energyLabel.textContent = isEnergyEmpty ? 'FALLING!' : 'ENERGY';
    energyClimbArrow.textContent = isEnergyEmpty ? '▼' : '▲';
    energyPill.classList.toggle('is-empty', isEnergyEmpty);
    energyPill.classList.toggle('is-low', isEnergyLow);
    energyPill.classList.toggle('is-climbing', isClimbing);
    energyPill.classList.toggle('is-denied', isClimbDenied);
    energyTrack.classList.toggle('is-empty', isEnergyEmpty);
    energyTrack.classList.toggle('is-low', isEnergyLow);

    hudSpd.textContent = String(data.speed);
    hudAlt.textContent = `${data.altitude}m`;
    hudAltWrap.classList.toggle('is-low-alt', isPlaying && (data.altitude <= 5 || isEnergyEmpty));
    const breezeRatio = Math.max(0, Math.min(1, data.breeze));
    const breezeClipRight = ((1 - breezeRatio) * 100).toFixed(2);
    breezeFill.style.clipPath = `inset(0 ${breezeClipRight}% 0 0 round 999px)`;
    const isExhausted = isPlaying && Boolean(data.boostExhausted);
    const isBoosting = isPlaying && Boolean(data.isBoosting);
    breezeTrack.classList.toggle('is-exhausted', isExhausted);
    breezeTrack.classList.toggle('is-boosting', isBoosting);
    touchBoostBtn.classList.toggle('is-exhausted', isExhausted);
    touchBoostBtn.classList.toggle('is-boosting', isBoosting);

    const rollReady = typeof data.barrelRollReady === 'number' ? data.barrelRollReady : 1;
    const isRolling = Boolean(data.isBarrelRolling);
    rollFill.style.transform = `scaleX(${Math.max(0, Math.min(1, isRolling ? 1 : rollReady)).toFixed(3)})`;
    rollPillBtn.classList.toggle('is-ready', !isRolling && rollReady >= 0.999);
    rollPillBtn.classList.toggle('is-rolling', isRolling);
    rollPillBtn.classList.toggle('roll-left', isRolling && data.barrelRollDir < 0);
    rollPillBtn.classList.toggle('roll-right', isRolling && data.barrelRollDir >= 0);

    touchRollBtn.classList.toggle('is-rolling', isRolling);
    touchRollBtn.classList.toggle('is-recharging', !isRolling && rollReady < 0.999);

    syncHeaderTag(data);
  },
});

// Hydrate initial preferences & UI
const initialPrefs = game.getPrefs();
toggleComic.checked = initialPrefs.comicShaders;
toggleHalftone.checked = initialPrefs.halftone;
toggleInvert.checked = initialPrefs.invertPitch;
toggleMouse.checked = initialPrefs.mouseFollow;
toggleQuality.checked = initialPrefs.quality === 'crisp';

activeHomeChapter = game.getActiveLevel().chapter || 'intro';
homeChapterTabs.forEach((tab) => {
  tab.classList.toggle('active', tab.dataset.homeChapter === activeHomeChapter);
});
syncProgressUI(game.getProgress());
syncModeUI(game.getMode());

function launchSpecificLevel(levelId) {
  lastEnergyToastAt = 0;
  const res = game.startLevel(levelId);
  if (!res.ok) return;
  const lvl = res.level;
  triggerComicWipe(`LVL ${lvl.code} · ${lvl.name.toUpperCase()}`);
  if (!lvl.courseHints || lvl.courseHints.length === 0) {
    setTimeout(() => {
      if (game.getMode() !== 'playing') return;
      showTextBubble(`LVL ${lvl.code} · ${lvl.mechanicTag}`, lvl.tip, 4400);
    }, 520);
  }
}

function launchRun() {
  const prog = game.getProgress();
  if (prog.playMode === 'level') {
    launchSpecificLevel(prog.selectedLevelId);
    return;
  }
  const b = game.getBiome();
  lastEnergyToastAt = 0;
  triggerComicWipe(`${b.code} ${b.name.toUpperCase()}`);
  game.startEndless();
  setTimeout(() => {
    if (game.getMode() !== 'playing') return;
    showTextBubble(
      `FREE FLIGHT · +${prog.coinsPerRing} COINS`,
      'Glide freely, chain golden rings for Energy, and explore!',
      4200
    );
  }, 520);
}

// Home Menu events
startBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  if (game.getMode() !== 'home') return;
  launchRun();
});

homeLevelSpotlight.addEventListener('click', (e) => {
  e.stopPropagation();
  if (game.getMode() !== 'home') return;
  launchRun();
});

homeOverlay.addEventListener('click', (e) => {
  if (game.getMode() !== 'home') return;
  if (!shopOverlay.classList.contains('hidden')) return;
  if (!levelsOverlay.classList.contains('hidden')) return;
  if (e.target.closest('.home-action-row, .home-biome-deck, button, a, input')) return;
  launchRun();
});

homeStarsBtn.addEventListener('click', () => {
  if (game.getMode() === 'home') openLevelsModal('home');
  else if (game.getMode() === 'dead') openLevelsModal('dead');
  else if (game.getMode() === 'victory') openLevelsModal('victory');
});

openLevelsBtn.addEventListener('click', () => openLevelsModal('home'));
openShopBtn.addEventListener('click', () => openShop('upgrades', 'home'));
homePlanePill.addEventListener('click', () => openShop('planes', 'home'));

homeChapterTabs.forEach((tab) => {
  tab.addEventListener('click', (e) => {
    e.stopPropagation();
    game.playUiPop();
    setHomeChapter(tab.dataset.homeChapter);
  });
});

// Level Select Modal events
closeLevelsBtn.addEventListener('click', () => closeLevelsModal(true));
levelsOverlay.addEventListener('click', (e) => {
  if (e.target === levelsOverlay) closeLevelsModal(true);
});

previewUnlockBtn.addEventListener('click', () => {
  const unlockedAll = game.toggleUnlockAllPreview();
  showTextBubble(
    unlockedAll ? 'PREVIEW UNLOCK ON' : 'CAMPAIGN LOCKS RESTORED',
    unlockedAll
      ? 'All 15 levels unlocked for level design testing & preview!'
      : 'Sequential level progression restored.',
    3200
  );
});

levelsTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    game.playUiPop();
    activeLevelsModalTab = tab.dataset.levelsTab;
    renderLevelsModal(game.getProgress());
  });
});

// Shop Modal events
closeShopBtn.addEventListener('click', closeShop);
shopOverlay.addEventListener('click', (e) => {
  if (e.target === shopOverlay) closeShop();
});

shopTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    game.playUiPop();
    setShopTab(tab.dataset.shopTab);
  });
});

// Shared Watch Ad 2x Coins handler (works on both Death & Victory overlays)
function runAdDoubleFlow(btn, labelEl, heroCard, isVictory) {
  if (btn.disabled) return;
  game.playUiPop();
  btn.disabled = true;
  labelEl.textContent = 'SIMULATING AD...';

  adSimTimer = setTimeout(() => {
    const res = game.claimAdDoubleCoins();
    if (res.ok) {
      if (isVictory) renderVictoryScreen(res.summary);
      else renderDeathScreen(res.summary);
      heroCard.classList.remove('pop');
      void heroCard.offsetWidth;
      heroCard.classList.add('pop');
      setTimeout(() => heroCard.classList.remove('pop'), 350);
      showTextBubble('2× REWARD!', `Doubled your coins (+${res.bonus} bonus coins added to your bank)!`, 4200);
    }
  }, 650);
}

// Victory Menu events
victoryAdBtn.addEventListener('click', () => {
  runAdDoubleFlow(victoryAdBtn, victoryAdLabel, victoryCoinsHero, true);
});

victoryNextBtn.addEventListener('click', () => {
  clearTimeout(adSimTimer);
  if (victoryNextBtn.dataset.hasNext === 'true') {
    const res = game.startNextLevel();
    if (res.ok) {
      setHomeChapter(res.level.chapter);
      triggerComicWipe(`LVL ${res.level.code} · ${res.level.name.toUpperCase()}`);
      if (!res.level.courseHints || res.level.courseHints.length === 0) {
        setTimeout(() => {
          if (game.getMode() !== 'playing') return;
          showTextBubble(`LVL ${res.level.code} · ${res.level.mechanicTag}`, res.level.tip, 4400);
        }, 520);
      }
    }
  } else {
    launchRun();
  }
});

victoryReplayBtn.addEventListener('click', () => {
  clearTimeout(adSimTimer);
  launchRun();
});

victoryShopBtn.addEventListener('click', () => {
  clearTimeout(adSimTimer);
  openShop('upgrades', 'victory');
});

victoryLevelsBtn.addEventListener('click', () => {
  clearTimeout(adSimTimer);
  openLevelsModal('victory');
});

// Death / Fail Menu events
adDoubleBtn.addEventListener('click', () => {
  runAdDoubleFlow(adDoubleBtn, adDoubleLabel, deathCoinsHero, false);
});

deathRetryBtn.addEventListener('click', () => {
  clearTimeout(adSimTimer);
  launchRun();
});

deathShopBtn.addEventListener('click', () => {
  clearTimeout(adSimTimer);
  openShop('upgrades', 'dead');
});

deathLevelsBtn.addEventListener('click', () => {
  clearTimeout(adSimTimer);
  openLevelsModal('dead');
});

deathHomeBtn.addEventListener('click', () => {
  clearTimeout(adSimTimer);
  triggerComicWipe('HOME');
  game.returnToHome();
});

// Top bar, pause & settings events
soundBtn.addEventListener('click', () => {
  const muted = game.toggleMute();
  syncSoundIcons(muted);
  soundBtn.blur();
});

syncFullscreenUI();
fullscreenBtn.addEventListener('click', () => {
  toggleFullscreen();
  fullscreenBtn.blur();
});
document.addEventListener('fullscreenchange', syncFullscreenUI);
document.addEventListener('webkitfullscreenchange', syncFullscreenUI);

menuBtn.addEventListener('click', () => {
  if (game.getMode() === 'playing') game.pauseGame();
  else if (game.getMode() === 'paused') game.resumeGame();
});

speechToast.addEventListener('click', () => {
  speechToast.classList.add('hidden');
});

resumeBtn.addEventListener('click', () => game.resumeGame());
pauseRetryBtn.addEventListener('click', launchRun);
pauseLevelsBtn.addEventListener('click', () => openLevelsModal('paused'));
restartBtn.addEventListener('click', () => {
  triggerComicWipe('HOME');
  game.returnToHome();
});

toggleComic.addEventListener('change', (e) => {
  game.playUiPop();
  game.setComicShaders(e.target.checked);
});
toggleHalftone.addEventListener('change', (e) => {
  game.playUiPop();
  game.setHalftone(e.target.checked);
});
toggleInvert.addEventListener('change', (e) => {
  game.playUiPop();
  game.setInvertPitch(e.target.checked);
});
toggleMouse.addEventListener('change', (e) => {
  game.playUiPop();
  game.setMouseFollow(e.target.checked);
});
toggleQuality.addEventListener('change', (e) => {
  game.playUiPop();
  game.setQuality(e.target.checked ? 'crisp' : 'cozy');
});

// Barrel roll HUD pill & touch buttons
rollPillBtn.addEventListener('click', () => {
  game.triggerBarrelRoll(0);
  rollPillBtn.blur();
});

touchRollBtn.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  game.triggerBarrelRoll(0);
});

const startBoost = (e) => {
  e.preventDefault();
  game.setBoostHeld(true);
};
const endBoost = (e) => {
  e.preventDefault();
  game.setBoostHeld(false);
};
touchBoostBtn.addEventListener('pointerdown', startBoost);
touchBoostBtn.addEventListener('pointerup', endBoost);
touchBoostBtn.addEventListener('pointercancel', endBoost);
touchBoostBtn.addEventListener('pointerleave', endBoost);

// Global keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;

  if (e.code === 'Escape') {
    if (!shopOverlay.classList.contains('hidden')) {
      closeShop();
      return;
    }
    if (!levelsOverlay.classList.contains('hidden')) {
      closeLevelsModal(true);
      return;
    }
    if (game.getMode() === 'playing') game.pauseGame();
    else if (game.getMode() === 'paused') game.resumeGame();
    return;
  }

  if (e.code === 'KeyP') {
    if (game.getMode() === 'playing') game.pauseGame();
    else if (game.getMode() === 'paused') game.resumeGame();
    return;
  }

  if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    if (!shopOverlay.classList.contains('hidden') || !levelsOverlay.classList.contains('hidden')) return;
    if (game.getMode() === 'playing' || game.getMode() === 'paused' || game.getMode() === 'dead') {
      launchRun();
      return;
    }
  }

  if (e.code === 'Space' || e.code === 'Enter') {
    if (!shopOverlay.classList.contains('hidden') || !levelsOverlay.classList.contains('hidden')) return;
    if (game.getMode() === 'home' || game.getMode() === 'dead') {
      e.preventDefault();
      launchRun();
      return;
    }
    if (game.getMode() === 'victory') {
      e.preventDefault();
      victoryNextBtn.click();
      return;
    }
  }

  if (e.code === 'KeyM') {
    const muted = game.toggleMute();
    syncSoundIcons(muted);
    return;
  }

  if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    toggleFullscreen();
  }
});
