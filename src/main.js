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

const musicHudBtn = document.getElementById('music-hud-btn');
const musicMoodLabel = document.getElementById('music-mood-label');
const musicEqBars = document.querySelectorAll('.music-eq-bar');
const mixerPopover = document.getElementById('mixer-popover');
const closeMixerBtn = document.getElementById('close-mixer-btn');
const mixerChordEl = document.getElementById('mixer-chord');
const mixerBpmEl = document.getElementById('mixer-bpm');
const mixerBiomeInstEl = document.getElementById('mixer-biome-inst');
const mixerPresetBtns = document.querySelectorAll('.mixer-preset-btn[data-preset]');
const mixerStemsList = document.getElementById('mixer-stems-list');
const mixerVolSlider = document.getElementById('mixer-vol-slider');
const mixerVolPct = document.getElementById('mixer-vol-pct');
const mixerResetBtn = document.getElementById('mixer-reset-btn');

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

// Home Menu
const homeOverlay = document.getElementById('home-overlay');
const startBtn = document.getElementById('start-btn');
const openLevelsBtn = document.getElementById('open-levels-btn');
const homeLevelsCount = document.getElementById('home-levels-count');
const openShopBtn = document.getElementById('open-shop-btn');
const homeShopDot = document.getElementById('home-shop-dot');
const homePlanePill = document.getElementById('home-plane-pill');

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
const victoryStarsRow = document.getElementById('victory-stars-row');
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
const deathUnlockBanner = document.getElementById('death-unlock-banner');
const adDoubleBtn = document.getElementById('ad-double-btn');
const adDoubleLabel = document.getElementById('ad-double-label');
const deathRetryBtn = document.getElementById('death-retry-btn');
const deathRetryLabel = document.getElementById('death-retry-label');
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
const toggleQuality = document.getElementById('toggle-quality');
const toggleAdaptiveMusic = document.getElementById('toggle-adaptive-music');
const pauseMixerBtn = document.getElementById('pause-mixer-btn');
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
let activeLevelsModalTab = 'intro';

function formatMeters(m) {
  return `${Math.max(0, Math.floor(m)).toLocaleString('en-US')}m`;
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
  musicHudBtn.classList.toggle('is-muted', muted);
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
      ? `BEST ${rec.bestRings}/${lvl.rings.length} RINGS`
      : `${lvl.rings.length} RINGS · +${lvl.clearReward} CLEAR BONUS`;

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

  // Animate 1–3 stars
  const starEls = victoryStarsRow.querySelectorAll('.victory-star');
  starEls.forEach((el, idx) => {
    el.classList.remove('is-earned');
    void el.offsetWidth;
    if (idx < summary.stars) {
      el.classList.add('is-earned');
    }
  });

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
    victoryAdBtn.title = '2× coins already claimed';
  } else if (summary.totalRunCoins <= 0) {
    victoryAdBtn.disabled = true;
    victoryAdLabel.textContent = '2× COINS';
    victoryAdBtn.title = 'No coins to double';
  } else {
    victoryAdBtn.disabled = false;
    victoryAdLabel.textContent = '2× COINS';
    victoryAdBtn.title = `2× coins (+${summary.totalRunCoins})`;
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
    deathHeading.textContent = summary.crashSurface === 'water' ? 'SPLASHED!' : 'CRASHED!';
    deathNewBest.classList.add('hidden');
    deathUnlockBanner.classList.add('hidden');
    deathRetryLabel.textContent = `RETRY LVL ${lvl.code}`;
  } else {
    deathBiomeBadge.textContent = `${summary.biome.code} ${summary.biome.name.toUpperCase()}`;
    deathEnergyTag.classList.toggle('hidden', !summary.crashOutOfEnergy);
    deathHeading.textContent = summary.crashSurface === 'water' ? 'SPLASHED!' : 'CRASHED!';
    deathNewBest.classList.toggle('hidden', !summary.isNewBest);

    if (summary.unlockedBiomes.length > 0) {
      const names = summary.unlockedBiomes
        .map((b) => `${b.code} ${b.name.toUpperCase()} (+${b.coinValue} COINS/RING)`)
        .join(' · ');
      deathUnlockBanner.textContent = `NEW BIOME UNLOCKED: ${names}`;
      deathUnlockBanner.classList.remove('hidden');
    } else {
      deathUnlockBanner.classList.add('hidden');
    }
    deathRetryLabel.textContent = 'FLY AGAIN';
  }

  deathShopDot.classList.toggle('hidden', !summary.canAffordShop);

  adDoubleBtn.classList.remove('is-claimed');
  if (summary.adDoubled) {
    adDoubleBtn.disabled = true;
    adDoubleBtn.classList.add('is-claimed');
    adDoubleLabel.textContent = '2× COINS CLAIMED!';
    adDoubleBtn.title = '2× coins already claimed';
  } else if (summary.runCoins <= 0) {
    adDoubleBtn.disabled = true;
    adDoubleLabel.textContent = '2× COINS';
    adDoubleBtn.title = 'Collect rings to unlock 2× coins';
  } else {
    adDoubleBtn.disabled = false;
    adDoubleLabel.textContent = '2× COINS';
    adDoubleBtn.title = `2× coins (+${summary.runCoins})`;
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
  pauseStat3Lbl.textContent = 'GATE';
}

function syncProgressUI(progress) {
  homeCoinBank.textContent = String(progress.coins);
  homeStarsCount.textContent = `${progress.totalStars} / ${progress.maxStars}`;
  homeLevelsCount.textContent = `${progress.completedLevels}/${progress.totalLevels}`;
  homeShopDot.classList.toggle('hidden', !progress.canAffordShop);
  deathShopDot.classList.toggle('hidden', !progress.canAffordShop);
  victoryShopDot.classList.toggle('hidden', !progress.canAffordShop);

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
  canvas.classList.toggle('is-playing', mode === 'playing');

  if (mode === 'home') {
    homeOverlay.classList.remove('hidden', 'is-hiding');
    homeTopStats.classList.remove('hidden');
    flightHudLeft.classList.add('hidden');
    tutorialCard.classList.add('hidden');
    hideWaypointIndicator();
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
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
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
    hideWaypointIndicator();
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
    hideWaypointIndicator();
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
    hideWaypointIndicator();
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

let viewportW = window.innerWidth;
let viewportH = window.innerHeight;
function syncViewportSize() {
  viewportW = window.innerWidth;
  viewportH = window.innerHeight;
}
window.addEventListener('resize', syncViewportSize);
document.addEventListener('fullscreenchange', syncViewportSize);
document.addEventListener('webkitfullscreenchange', syncViewportSize);

let waypointVisible = false;
let waypointKind = '';
let waypointLabelText = '';
let waypointArrowTransform = '';

function hideWaypointIndicator() {
  if (waypointVisible) {
    waypointVisible = false;
    waypointIndicator.classList.add('hidden');
  }
}

function updateWaypointIndicator(wp) {
  const showWaypoint =
    game.getMode() === 'playing' &&
    wp &&
    wp.visible &&
    (wp.offscreen || wp.kind === 'gate' || (wp.kind === 'roll' && wp.distance < 120));

  if (!showWaypoint) {
    hideWaypointIndicator();
    return;
  }

  if (!waypointVisible) {
    waypointVisible = true;
    waypointIndicator.classList.remove('hidden');
  }

  if (waypointKind !== wp.kind) {
    waypointKind = wp.kind;
    waypointIndicator.classList.toggle('is-roll', wp.kind === 'roll');
    waypointIndicator.classList.toggle('is-ring', wp.kind === 'ring');
  }

  const px = wp.screenX * viewportW;
  const py = wp.screenY * viewportH;
  waypointIndicator.style.transform = `translate3d(${px.toFixed(2)}px, ${py.toFixed(2)}px, 0) translate(-50%, -50%)`;

  const arrowTransform = wp.offscreen
    ? `rotate(${((wp.angle * 180) / Math.PI).toFixed(1)}deg)`
    : 'rotate(90deg)';
  if (waypointArrowTransform !== arrowTransform) {
    waypointArrowTransform = arrowTransform;
    waypointArrow.style.transform = arrowTransform;
  }

  const prefix = wp.kind === 'gate' ? 'FINISH' : wp.kind === 'roll' ? 'ROLL' : 'RING';
  const nextLabel = `${prefix} ${wp.distance}m`;
  if (waypointLabelText !== nextLabel) {
    waypointLabelText = nextLabel;
    waypointLabel.textContent = nextLabel;
  }
}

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

  onMusicUpdate(snap) {
    renderMusicTelemetry(snap);
  },

  onAboveClouds() {
    if (performance.now() - lastMilestoneToastAt < 3800) return;
    showTextBubble(
      'ABOVE THE CLOUDS',
      'Drums & drive melt away — Cloud Choir & Celesta take flight!',
      3800
    );
  },

  onWaypointUpdate(wp) {
    updateWaypointIndicator(wp);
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
      meterGoalLbl.textContent = `${data.levelDistToGate}m GATE`;
      meterFill.style.transform = `scaleX(${Math.max(0, Math.min(1, data.levelProgressRatio)).toFixed(3)})`;
      statMeters.textContent = `${data.runRings}/${data.levelTotalRings}`;
      statBest.textContent = `${data.levelDistToGate}m`;
    } else {
      runMetersVal.textContent = formatMeters(data.runMeters);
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

// =========================================================================
// LIVE 11-STEM MULTI-TRACK MUSIC HUD & SOUNDSCAPE MIXER
// =========================================================================

const MIXER_GROUP_TITLES = {
  base: 'COZY FOUNDATION',
  drive: 'SPEED & INTENSITY (HUSHES ABOVE CLOUDS)',
  world: 'MELODY & BIOME SOLOIST',
  clouds: 'ABOVE THE CLOUDS SANCTUARY',
};

const stemRowEls = {};
let mixerOpen = false;
let lastMoodAccent = 'cyan';
let lastMoodTag = 'COZY';

function buildMixerRows() {
  const defs = game.getStemDefs();
  mixerStemsList.innerHTML = '';
  let lastGroup = '';

  defs.forEach((def) => {
    if (def.group !== lastGroup) {
      lastGroup = def.group;
      const gLabel = document.createElement('div');
      gLabel.className = 'mixer-group-label';
      gLabel.textContent = MIXER_GROUP_TITLES[def.group] || def.group;
      mixerStemsList.appendChild(gLabel);
    }

    const row = document.createElement('div');
    row.className = 'mixer-stem-row';
    row.dataset.stem = def.id;
    row.innerHTML = `
      <span class="mixer-stem-name">
        <span class="mixer-stem-dot" style="background:${def.color}"></span>
        <span class="mixer-stem-title">${def.name}</span>
      </span>
      <div class="mixer-meter-track">
        <span class="mixer-meter-fill" style="background:${def.color}"></span>
      </div>
      <span class="mixer-ms-group">
        <button type="button" class="mixer-ms-btn" data-action="mute" title="Mute ${def.name}">M</button>
        <button type="button" class="mixer-ms-btn" data-action="solo" title="Solo ${def.name}">S</button>
      </span>
    `;

    const titleEl = row.querySelector('.mixer-stem-title');
    const fillEl = row.querySelector('.mixer-meter-fill');
    const muteBtn = row.querySelector('[data-action="mute"]');
    const soloBtn = row.querySelector('[data-action="solo"]');

    muteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      game.playUiPop();
      game.toggleStemMute(def.id);
    });
    soloBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      game.playUiPop();
      game.toggleStemSolo(def.id);
    });

    stemRowEls[def.id] = { row, titleEl, fillEl, muteBtn, soloBtn };
    mixerStemsList.appendChild(row);
  });
}

function setMixerOpen(open) {
  mixerOpen = Boolean(open);
  mixerPopover.classList.toggle('hidden', !mixerOpen);
  musicHudBtn.classList.toggle('is-open', mixerOpen);
  musicHudBtn.setAttribute('aria-expanded', String(mixerOpen));
  game.setAuditionOpenFilter(mixerOpen);
  if (mixerOpen) {
    game.ensureAudioStarted();
    renderMusicTelemetry(game.getMusicSnapshot());
  }
}

function renderMusicTelemetry(snap) {
  if (!snap) return;

  // 1. Always update the compact 7-bar HUD equalizer pill & mood badge
  if (snap.moodTag !== lastMoodTag) {
    lastMoodTag = snap.moodTag;
    musicMoodLabel.textContent = snap.moodTag;
  }
  if (snap.moodAccent !== lastMoodAccent) {
    musicHudBtn.classList.remove(`mood-${lastMoodAccent}`);
    lastMoodAccent = snap.moodAccent;
    musicHudBtn.classList.add(`mood-${lastMoodAccent}`);
  }

  const lvl = snap.levels;
  const act = snap.activity;
  const mutedGlobal = game.isMuted();
  const eqValues = [
    Math.max(lvl.strings, lvl.piano) * (0.65 + act.piano * 0.35),
    lvl.harp * (0.6 + act.harp * 0.4),
    lvl.bass * (0.6 + act.bass * 0.4),
    lvl.drums * (0.55 + act.drums * 0.45),
    Math.max(lvl.flute, lvl.biome) * (0.6 + Math.max(act.flute, act.biome) * 0.4),
    Math.max(lvl.arp, lvl.brass) * (0.6 + Math.max(act.arp, act.brass) * 0.4),
    Math.max(lvl.choir, lvl.celesta) * (0.65 + Math.max(act.choir, act.celesta) * 0.35),
  ];

  for (let i = 0; i < musicEqBars.length; i++) {
    const v = mutedGlobal ? 0.14 : Math.max(0.14, Math.min(1, eqValues[i] || 0));
    musicEqBars[i].style.transform = `scaleY(${v.toFixed(2)})`;
  }

  // 2. Update full 11-stem Mixer rows only when the popover is open
  if (!mixerOpen) return;

  mixerChordEl.textContent = snap.chordName;
  mixerBpmEl.textContent = `${snap.bpm} BPM`;
  mixerBiomeInstEl.textContent = snap.biomeInstrument;

  mixerPresetBtns.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.preset === snap.auditionPreset);
  });

  for (const [id, els] of Object.entries(stemRowEls)) {
    const isMuted = Boolean(snap.muted[id]);
    const isSolo = Boolean(snap.solo[id]);
    const rawLevel = mutedGlobal ? 0 : lvl[id] || 0;
    const bounce = rawLevel > 0.01 ? Math.min(1, rawLevel * (0.76 + (act[id] || 0) * 0.32)) : 0;

    if (id === 'biome') {
      els.titleEl.textContent = snap.biomeInstrument;
    }
    els.fillEl.style.transform = `scaleX(${bounce.toFixed(3)})`;
    els.row.classList.toggle('is-muted', isMuted);
    els.row.classList.toggle('is-solo', isSolo);
    els.muteBtn.classList.toggle('is-mute-on', isMuted);
    els.soloBtn.classList.toggle('is-solo-on', isSolo);
  }
}

buildMixerRows();

// Hydrate initial preferences & UI
const initialPrefs = game.getPrefs();
toggleComic.checked = initialPrefs.comicShaders;
toggleHalftone.checked = initialPrefs.halftone;
toggleInvert.checked = initialPrefs.invertPitch;
toggleQuality.checked = initialPrefs.quality === 'crisp';
toggleAdaptiveMusic.checked = initialPrefs.adaptiveMusic !== false;
const initVolPct = Math.round((typeof initialPrefs.musicVolume === 'number' ? initialPrefs.musicVolume : 0.88) * 100);
mixerVolSlider.value = String(initVolPct);
mixerVolPct.textContent = `${initVolPct}%`;

// Unlock cozy Home screen music cleanly on the first browser gesture
const unlockAudioOnce = () => {
  game.ensureAudioStarted();
};
window.addEventListener('pointerdown', unlockAudioOnce, { once: true, passive: true });
window.addEventListener('keydown', unlockAudioOnce, { once: true, passive: true });

syncProgressUI(game.getProgress());
syncModeUI(game.getMode());

function launchSpecificLevel(levelId) {
  if (mixerOpen) setMixerOpen(false);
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
  if (mixerOpen) setMixerOpen(false);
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

homeOverlay.addEventListener('click', (e) => {
  if (game.getMode() !== 'home') return;
  if (mixerOpen) {
    setMixerOpen(false);
    return;
  }
  if (!shopOverlay.classList.contains('hidden')) return;
  if (!levelsOverlay.classList.contains('hidden')) return;
  if (e.target.closest('.home-action-row, button, a, input')) return;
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
function runAdDoubleFlow(btn, labelEl, isVictory) {
  if (btn.disabled) return;
  game.playUiPop();
  btn.disabled = true;
  labelEl.textContent = 'SIMULATING AD...';

  adSimTimer = setTimeout(() => {
    const res = game.claimAdDoubleCoins();
    if (res.ok) {
      if (isVictory) renderVictoryScreen(res.summary);
      else renderDeathScreen(res.summary);
      showTextBubble('2× REWARD!', `Doubled your coins (+${res.bonus} bonus coins added to your bank)!`, 4200);
    }
  }, 650);
}

// Victory Menu events
victoryAdBtn.addEventListener('click', () => {
  runAdDoubleFlow(victoryAdBtn, victoryAdLabel, true);
});

victoryNextBtn.addEventListener('click', () => {
  clearTimeout(adSimTimer);
  if (victoryNextBtn.dataset.hasNext === 'true') {
    const res = game.startNextLevel();
    if (res.ok) {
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
  runAdDoubleFlow(adDoubleBtn, adDoubleLabel, false);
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

// Top bar, music mixer, pause & settings events
musicHudBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  game.ensureAudioStarted();
  game.playUiPop();
  setMixerOpen(!mixerOpen);
  musicHudBtn.blur();
});

closeMixerBtn.addEventListener('click', () => {
  game.playUiPop();
  setMixerOpen(false);
});

mixerPresetBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    game.ensureAudioStarted();
    game.playUiPop();
    const preset = btn.dataset.preset;
    game.setAuditionPreset(preset);
    if (preset === 'auto') {
      toggleAdaptiveMusic.checked = true;
    }
  });
});

mixerVolSlider.addEventListener('input', (e) => {
  const pct = Math.max(0, Math.min(100, Number(e.target.value) || 0));
  mixerVolPct.textContent = `${pct}%`;
  game.setMusicVolume(pct / 100);
});

mixerResetBtn.addEventListener('click', () => {
  game.playUiPop();
  game.resetMixerOverrides();
  toggleAdaptiveMusic.checked = true;
  showTextBubble('ADAPTIVE MIX', 'Restored automatic speed & above-the-clouds stem mixing!', 2800);
});

pauseMixerBtn.addEventListener('click', () => {
  game.ensureAudioStarted();
  game.playUiPop();
  setMixerOpen(!mixerOpen);
});

toggleAdaptiveMusic.addEventListener('change', (e) => {
  game.playUiPop();
  game.setAdaptiveMusic(e.target.checked);
  if (!e.target.checked) {
    showTextBubble('MANUAL MIXER', 'All 11 stems unlocked for custom mixing — press V to solo/mute!', 3200);
  }
});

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
    if (mixerOpen) {
      setMixerOpen(false);
      return;
    }
    if (!shopOverlay.classList.contains('hidden')) {
      closeShop();
      return;
    }
    if (!levelsOverlay.classList.contains('hidden')) {
      closeLevelsModal(true);
      return;
    }
    if (game.getMode() === 'playing') game.pauseGame();
    else if (game.getMode() === 'paused' && !game.wasPausedByPointerLockRecently()) {
      game.resumeGame();
    }
    return;
  }

  if (e.code === 'KeyP') {
    if (game.getMode() === 'playing') game.pauseGame();
    else if (game.getMode() === 'paused' && !game.wasPausedByPointerLockRecently()) {
      game.resumeGame();
    }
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
    if (mixerOpen || !shopOverlay.classList.contains('hidden') || !levelsOverlay.classList.contains('hidden')) return;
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

  if (e.code === 'KeyV' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    game.ensureAudioStarted();
    game.playUiPop();
    setMixerOpen(!mixerOpen);
    return;
  }

  if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    toggleFullscreen();
  }
});
