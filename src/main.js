import '@fontsource/manrope/600.css';
import '@fontsource/manrope/800.css';
import '@fontsource/ibm-plex-mono/700.css';
import './style.css';
import { createGame } from './game/game.js';
import { getUpgradeCost } from './game/progression.js';
import { createCampaignMap } from './ui/campaignMap.js';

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
const hudSpd = document.getElementById('hud-spd');
const hudAlt = document.getElementById('hud-alt');
const hudAltWrap = document.getElementById('hud-alt-wrap');
const breezeTrack = document.getElementById('breeze-track');
const breezeFill = document.getElementById('breeze-fill');
const breezeFillStripes = document.getElementById('breeze-fill-stripes');
const rollPillBtn = document.getElementById('roll-pill-btn');
const rollFill = document.getElementById('roll-fill');
const touchRollBtn = document.getElementById('touch-roll-btn');
const touchRollFill = document.getElementById('touch-roll-fill');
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

// Fullscreen Campaign Map Overlay
const levelsOverlay = document.getElementById('levels-overlay');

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
const victoryStarsRow = document.getElementById('victory-stars-row');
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
const resumeBtn = document.getElementById('resume-btn');
const pauseRetryBtn = document.getElementById('pause-retry-btn');
const pauseLevelsBtn = document.getElementById('pause-levels-btn');
const restartBtn = document.getElementById('restart-btn');

const isTouchDevice =
  window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

let scorePopTimer = null;
let scorePopRaf = null;
let speechTimer = null;
let wipeTimer = null;
let adSimTimer = null;
let activeShopTab = 'upgrades';
let shopReturnTarget = 'home'; // 'home' | 'dead' | 'victory'
let levelsReturnTarget = 'home'; // 'home' | 'dead' | 'victory' | 'paused'

function formatMeters(m) {
  const n = Math.max(0, Math.floor(m));
  if (n < 1000) return `${n}m`;
  const s = String(n);
  let out = '';
  const len = s.length;
  for (let i = 0; i < len; i++) {
    if (i > 0 && (len - i) % 3 === 0) out += ',';
    out += s[i];
  }
  return `${out}m`;
}

function triggerComicWipe(label) {
  comicWipeText.textContent = label;
  comicWipe.classList.remove('active');
  void comicWipe.offsetWidth;
  comicWipe.classList.add('active');
  clearTimeout(wipeTimer);
  wipeTimer = setTimeout(() => comicWipe.classList.remove('active'), 760);
}

function hideTextBubble() {
  clearTimeout(speechTimer);
  speechToast.classList.add('hidden');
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

const comicCalloutEls = Array.from(document.querySelectorAll('#comic-fx-layer .comic-pop-callout'));
comicCalloutEls.forEach((el) => {
  el.addEventListener('animationend', () => el.classList.remove('is-active'));
});
let comicCalloutCursor = 0;

function triggerComicCallout(spec) {
  if (!spec || !spec.text || comicCalloutEls.length === 0) return;
  const el = comicCalloutEls[comicCalloutCursor];
  comicCalloutCursor = (comicCalloutCursor + 1) % comicCalloutEls.length;

  const badge = el.querySelector('.comic-pop-badge');
  const sub = el.querySelector('.comic-pop-sub');
  if (badge) badge.textContent = spec.text;
  if (sub) sub.textContent = spec.sub || '';

  // Anchor cleanly off-center so the paper plane in the viewport center stays unobstructed!
  const sideBias = comicCalloutCursor % 2 === 0 ? -1 : 1;
  const xPct = typeof spec.xPct === 'number' ? spec.xPct : 50 + sideBias * (17 + Math.random() * 10);
  const yPct = typeof spec.yPct === 'number' ? spec.yPct : 26 + Math.random() * 14;
  el.style.left = `${xPct.toFixed(1)}%`;
  el.style.top = `${yPct.toFixed(1)}%`;

  const tilt = sideBias * (4 + Math.random() * 6);
  el.style.setProperty('--pop-rot-start', `${(tilt * 1.8).toFixed(1)}deg`);
  el.style.setProperty('--pop-rot-mid', `${(-tilt * 0.6).toFixed(1)}deg`);
  el.style.setProperty('--pop-rot-end', `${(tilt * 0.45).toFixed(1)}deg`);

  el.classList.remove('is-active', 'tone-star', 'tone-cyan', 'tone-pink', 'tone-paper');
  el.classList.add(`tone-${spec.tone || 'star'}`);
  void el.offsetWidth;
  el.classList.add('is-active');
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
  if (plane.shape === 'crane') {
    return `
      <svg viewBox="0 0 88 54" width="76" height="46" fill="none" aria-hidden="true">
        <path d="M72 15L8 24L32 33L72 15Z" fill="${c.wing}" stroke="${c.ink}" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M72 15L32 33L38 45L72 15Z" fill="${c.keel}" stroke="${c.ink}" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M62 18L79 7L71 19Z" fill="${c.nose}" stroke="${c.ink}" stroke-width="2.1" stroke-linejoin="round"/>
        <path d="M26 25L12 11L34 23Z" fill="${c.leftStripe}" stroke="${c.ink}" stroke-width="2.1" stroke-linejoin="round"/>
        <path d="M72 15L47 36L66 40L72 15Z" fill="${c.rightStripe}" stroke="${c.ink}" stroke-width="2" stroke-linejoin="round"/>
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
  if (plane.shape === 'comet') {
    return `
      <svg viewBox="0 0 88 54" width="76" height="46" fill="none" aria-hidden="true">
        <path d="M80 14L10 26L34 34L80 14Z" fill="${c.wing}" stroke="${c.ink}" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M80 14L34 34L40 46L80 14Z" fill="${c.keel}" stroke="${c.ink}" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M64 17L55 9L52 19Z" fill="${c.leftStripe}" stroke="${c.ink}" stroke-width="2" stroke-linejoin="round"/>
        <path d="M35 23L27 11L43 21Z" fill="${c.rightStripe}" stroke="${c.ink}" stroke-width="2" stroke-linejoin="round"/>
        <path d="M80 14L48 37L67 42L80 14Z" fill="${c.leftStripe}" stroke="${c.ink}" stroke-width="2.1" stroke-linejoin="round"/>
        <path d="M80 14L62 20L67 23L80 14Z" fill="${c.nose}"/>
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
// FULLSCREEN CAMPAIGN MAP OVERLAY (BIOME-ILLUSTRATED SCROLLABLE ATLAS)
// =========================================================================

const campaignMap = createCampaignMap({
  getLevels: () => game.getLevelList(),
  getChapters: () => game.getChapterList(),
  getBiomes: () => game.getBiomeList(),
  getProgress: () => game.getProgress(),
  onSelectLevel: (levelId) => {
    game.selectLevel(levelId);
  },
  onLaunchLevel: (levelId) => {
    closeLevelsModal(false);
    launchSpecificLevel(levelId);
  },
  onLaunchEndlessBiome: (biomeId) => {
    const b = game.getBiomeList().find((item) => item.id === biomeId);
    game.selectBiome(biomeId);
    closeLevelsModal(false);
    triggerComicWipe(`FREE FLIGHT · ${(b ? b.name : biomeId).toUpperCase()}`);
    game.startEndless();
  },
  onToggleUnlockAll: () => {
    const unlockedAll = game.toggleUnlockAllPreview();
    const total = game.getLevelList().length;
    showTextBubble(
      unlockedAll ? 'PREVIEW UNLOCK ON' : 'CAMPAIGN LOCKS RESTORED',
      unlockedAll
        ? `All ${total} levels unlocked for level design testing & preview!`
        : 'Sequential level progression restored.',
      3200
    );
  },
  onClose: () => closeLevelsModal(true),
  onPlayUiPop: () => game.playUiPop(),
  onNotify: (tag, msg) => showTextBubble(tag, msg, 4000),
});

function openLevelsModal(from = 'home') {
  levelsReturnTarget = from;
  game.playUiPop();
  if (from === 'dead') deathOverlay.classList.add('hidden');
  if (from === 'victory') victoryOverlay.classList.add('hidden');
  if (from === 'paused') pauseOverlay.classList.add('hidden');
  game.setRenderSuspended(true);
  campaignMap.open(game.getProgress(), game.getActiveLevel());
}

function closeLevelsModal(restoreOverlay = true) {
  game.playUiPop();
  campaignMap.hide();
  game.setRenderSuspended(false);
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

  // Animate 1–3 stars
  const starEls = victoryStarsRow.querySelectorAll('.victory-star');
  starEls.forEach((el, idx) => {
    el.classList.remove('is-earned');
    void el.offsetWidth;
    if (idx < summary.stars) {
      el.classList.add('is-earned');
    }
  });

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
    deathHeading.textContent = summary.crashSurface === 'water' ? 'SPLASHED!' : 'CRASHED!';
    deathNewBest.classList.add('hidden');
    deathUnlockBanner.classList.add('hidden');
    deathRetryLabel.textContent = `RETRY LVL ${lvl.code}`;
  } else {
    deathBiomeBadge.textContent = `${summary.biome.code} ${summary.biome.name.toUpperCase()}`;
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
  campaignMap.syncProgress(progress);
}

let lastHeaderCode = '';
let lastHeaderName = '';
let lastPauseBadge = '';

function syncHeaderTag(data) {
  let code = lastHeaderCode;
  let name = lastHeaderName;
  let badge = lastPauseBadge;
  if (data.isLevelMode && data.level) {
    code = `LVL ${data.level.code}`;
    name = data.level.name.toUpperCase();
    badge = code;
  } else if (data.biome) {
    code = data.biome.code;
    name = data.biome.name.toUpperCase();
    badge = `${data.biome.code} ${data.biome.name.split(' ')[0].toUpperCase()}`;
  }
  if (code !== lastHeaderCode) {
    lastHeaderCode = code;
    biomeCodeEl.textContent = code;
  }
  if (name !== lastHeaderName) {
    lastHeaderName = name;
    biomeNameEl.textContent = name;
  }
  if (badge !== lastPauseBadge) {
    lastPauseBadge = badge;
    pauseBiomeBadge.textContent = badge;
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
    hideTextBubble();
    shopOverlay.classList.add('hidden');
    campaignMap.hide();
    game.setRenderSuspended(false);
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
    campaignMap.hide();
    game.setRenderSuspended(false);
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
    campaignMap.hide();
    game.setRenderSuspended(false);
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
let waypointLastX = NaN;
let waypointLastY = NaN;

function hideWaypointIndicator() {
  if (waypointVisible) {
    waypointVisible = false;
    waypointLastX = NaN;
    waypointLastY = NaN;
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
    waypointLastX = NaN;
    waypointLastY = NaN;
    waypointIndicator.classList.remove('hidden');
  }

  if (waypointKind !== wp.kind) {
    waypointKind = wp.kind;
    waypointIndicator.classList.toggle('is-roll', wp.kind === 'roll');
    waypointIndicator.classList.toggle('is-ring', wp.kind === 'ring');
  }

  const px = wp.screenX * viewportW;
  const py = wp.screenY * viewportH;
  if (
    Number.isNaN(waypointLastX) ||
    Math.abs(px - waypointLastX) > 0.25 ||
    Math.abs(py - waypointLastY) > 0.25
  ) {
    waypointLastX = px;
    waypointLastY = py;
    waypointIndicator.style.transform = `translate3d(${px.toFixed(2)}px, ${py.toFixed(2)}px, 0) translate(-50%, -50%)`;
  }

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

const hudCache = {
  runCoins: -1,
  coinsPerRing: -1,
  runMetersText: '',
  meterGoalText: '',
  meterScale: '',
  speed: -1,
  altitude: -9999,
  lowAlt: false,
  breezeShift: '',
  isExhausted: false,
  isBoosting: false,
  rollScale: '',
  rollReadyState: null,
  isRolling: false,
  rollLeft: false,
  rollRight: false,
  rollRecharging: false,
  statCoins: '',
  statMeters: '',
  statBest: '',
};

const game = createGame(canvas, {
  onDragUpdate(drag) {
    updateDragJoystick(drag);
  },

  onWaypointUpdate(wp) {
    updateWaypointIndicator(wp);
  },

  onComicCallout(spec) {
    triggerComicCallout(spec);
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

  onOffCourseWarning() {
    showTextBubble('OFF COURSE!', 'Follow the floating arrow pointer back toward the Finish Gate!', 3200);
  },

  onCoinCollect(info) {
    const stylish = Boolean(info && info.stylish);
    hudScore.classList.remove('pop', 'stylish-pop');
    clearTimeout(scorePopTimer);
    if (scorePopRaf !== null) cancelAnimationFrame(scorePopRaf);
    scorePopRaf = requestAnimationFrame(() => {
      scorePopRaf = null;
      hudScore.classList.add(stylish ? 'stylish-pop' : 'pop');
      scorePopTimer = setTimeout(
        () => hudScore.classList.remove('pop', 'stylish-pop'),
        stylish ? 420 : 260
      );
    });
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

  onAboveCloudsDiscovered() {
    showTextBubble(
      'ABOVE THE CLOUDS!',
      'Welcome to the Cloud Sea — surf the sunlit swells and climb the towering sky peaks!',
      4400
    );
  },

  onLevelComplete(summary) {
    renderVictoryScreen(summary);
  },

  onPlayerDied(summary) {
    renderDeathScreen(summary);
  },

  onHudUpdate(data) {
    const isPlaying = data.mode === 'playing';
    const isPaused = data.mode === 'paused';

    // Flight HUD elements are hidden on home/dead/victory overlays
    if (!isPlaying && !isPaused) {
      syncHeaderTag(data);
      return;
    }

    if (data.runCoins !== hudCache.runCoins) {
      hudCache.runCoins = data.runCoins;
      runCoinCountEl.textContent = String(data.runCoins);
    }
    if (data.coinsPerRing !== hudCache.coinsPerRing) {
      hudCache.coinsPerRing = data.coinsPerRing;
      coinRateTagEl.textContent = `+${data.coinsPerRing}`;
    }

    let nextMetersText;
    let nextGoalText;
    let nextMeterScale;
    let nextStatMeters = '';
    let nextStatBest = '';

    if (data.isLevelMode && data.level) {
      nextMetersText = `${data.runRings}/${data.levelTotalRings} RINGS`;
      nextGoalText = `${data.levelDistToGate}m GATE`;
      nextMeterScale = Math.max(0, Math.min(1, data.levelProgressRatio)).toFixed(3);
      if (isPaused) {
        nextStatMeters = `${data.runRings}/${data.levelTotalRings}`;
        nextStatBest = `${data.levelDistToGate}m`;
      }
    } else {
      nextMetersText = formatMeters(data.runMeters);
      if (data.nextLockedBiome) {
        const goal = data.nextLockedBiome.unlockMeters;
        const ratio = Math.min(1, data.runMeters / goal);
        nextGoalText = `→ ${formatMeters(goal)} ${data.nextLockedBiome.name.split(' ')[0].toUpperCase()}`;
        nextMeterScale = ratio.toFixed(3);
      } else {
        const bestStr = formatMeters(data.bestMeters);
        nextGoalText = `BEST ${bestStr}`;
        const ratio = data.bestMeters > 0 ? Math.min(1, data.runMeters / data.bestMeters) : 1;
        nextMeterScale = ratio.toFixed(3);
      }
      if (isPaused) {
        nextStatMeters = nextMetersText;
        nextStatBest = formatMeters(data.bestMeters);
      }
    }

    if (nextMetersText !== hudCache.runMetersText) {
      hudCache.runMetersText = nextMetersText;
      runMetersVal.textContent = nextMetersText;
    }
    if (nextGoalText !== hudCache.meterGoalText) {
      hudCache.meterGoalText = nextGoalText;
      meterGoalLbl.textContent = nextGoalText;
    }
    if (nextMeterScale !== hudCache.meterScale) {
      hudCache.meterScale = nextMeterScale;
      meterFill.style.transform = `scaleX(${nextMeterScale})`;
    }

    // Only write Pause Flight Deck stats when actually paused (never 20x/sec during flight!)
    if (isPaused) {
      const nextStatCoins = String(data.runCoins);
      if (nextStatCoins !== hudCache.statCoins) {
        hudCache.statCoins = nextStatCoins;
        statCoins.textContent = nextStatCoins;
      }
      if (nextStatMeters !== hudCache.statMeters) {
        hudCache.statMeters = nextStatMeters;
        statMeters.textContent = nextStatMeters;
      }
      if (nextStatBest !== hudCache.statBest) {
        hudCache.statBest = nextStatBest;
        statBest.textContent = nextStatBest;
      }
    }

    if (data.speed !== hudCache.speed) {
      hudCache.speed = data.speed;
      hudSpd.textContent = String(data.speed);
    }
    if (data.altitude !== hudCache.altitude) {
      hudCache.altitude = data.altitude;
      hudAlt.textContent = `${data.altitude}m`;
    }
    const lowAlt = isPlaying && data.altitude <= 5;
    if (lowAlt !== hudCache.lowAlt) {
      hudCache.lowAlt = lowAlt;
      hudAltWrap.classList.toggle('is-low-alt', lowAlt);
    }

    const breezeRatio = Math.max(0, Math.min(1, data.breeze));
    const breezeShift = ((1 - breezeRatio) * 100).toFixed(2);
    if (breezeShift !== hudCache.breezeShift) {
      hudCache.breezeShift = breezeShift;
      breezeFill.style.transform = `translate3d(-${breezeShift}%, 0, 0)`;
      if (breezeFillStripes) {
        breezeFillStripes.style.transform = `translate3d(${breezeShift}%, 0, 0)`;
      }
    }

    const isExhausted = isPlaying && Boolean(data.boostExhausted);
    if (isExhausted !== hudCache.isExhausted) {
      hudCache.isExhausted = isExhausted;
      breezeTrack.classList.toggle('is-exhausted', isExhausted);
      touchBoostBtn.classList.toggle('is-exhausted', isExhausted);
    }
    const isBoosting = isPlaying && Boolean(data.isBoosting);
    if (isBoosting !== hudCache.isBoosting) {
      hudCache.isBoosting = isBoosting;
      breezeTrack.classList.toggle('is-boosting', isBoosting);
      touchBoostBtn.classList.toggle('is-boosting', isBoosting);
    }

    const rollReady = typeof data.barrelRollReady === 'number' ? data.barrelRollReady : 1;
    const isRolling = Boolean(data.isBarrelRolling);
    const nextRollScale = Math.max(0, Math.min(1, isRolling ? 1 : rollReady)).toFixed(3);
    if (nextRollScale !== hudCache.rollScale) {
      hudCache.rollScale = nextRollScale;
      rollFill.style.transform = `scaleX(${nextRollScale})`;
      if (touchRollFill) {
        touchRollFill.style.transform = `scaleY(${nextRollScale})`;
      }
    }
    const rollReadyState = !isRolling && rollReady >= 0.999;
    if (rollReadyState !== hudCache.rollReadyState) {
      hudCache.rollReadyState = rollReadyState;
      rollPillBtn.classList.toggle('is-ready', rollReadyState);
    }
    if (isRolling !== hudCache.isRolling) {
      hudCache.isRolling = isRolling;
      rollPillBtn.classList.toggle('is-rolling', isRolling);
      touchRollBtn.classList.toggle('is-rolling', isRolling);
    }
    const rollLeft = isRolling && data.barrelRollDir < 0;
    if (rollLeft !== hudCache.rollLeft) {
      hudCache.rollLeft = rollLeft;
      rollPillBtn.classList.toggle('roll-left', rollLeft);
      touchRollBtn.classList.toggle('roll-left', rollLeft);
    }
    const rollRight = isRolling && data.barrelRollDir >= 0;
    if (rollRight !== hudCache.rollRight) {
      hudCache.rollRight = rollRight;
      rollPillBtn.classList.toggle('roll-right', rollRight);
      touchRollBtn.classList.toggle('roll-right', rollRight);
    }
    const rollRecharging = !isRolling && rollReady < 0.999;
    if (rollRecharging !== hudCache.rollRecharging) {
      hudCache.rollRecharging = rollRecharging;
      touchRollBtn.classList.toggle('is-recharging', rollRecharging);
    }

    syncHeaderTag(data);
  },
});

// Hydrate initial preferences & UI
const initialPrefs = game.getPrefs();
toggleComic.checked = initialPrefs.comicShaders;
toggleHalftone.checked = initialPrefs.halftone;
toggleInvert.checked = initialPrefs.invertPitch;
toggleQuality.checked = initialPrefs.quality === 'crisp';
syncSoundIcons(game.isMuted());

syncProgressUI(game.getProgress());
syncModeUI(game.getMode());

function launchSpecificLevel(levelId) {
  const res = game.startLevel(levelId);
  if (!res.ok) return;
  const lvl = res.level;
  triggerComicWipe(`LVL ${lvl.code} · ${lvl.name.toUpperCase()}`);
}

function launchRun() {
  const prog = game.getProgress();
  if (prog.playMode === 'level') {
    launchSpecificLevel(prog.selectedLevelId);
    return;
  }
  const b = game.getBiome();
  triggerComicWipe(`${b.code} ${b.name.toUpperCase()}`);
  game.startEndless();
  setTimeout(() => {
    if (game.getMode() !== 'playing') return;
    const goalText = prog.nextLockedBiome
      ? `Reach ${formatMeters(prog.nextLockedBiome.unlockMeters)} to unlock ${prog.nextLockedBiome.name}!`
      : 'Collect golden rings and ride thermals to set a new distance record!';
    showTextBubble(
      `FREE FLIGHT · +${prog.coinsPerRing} COINS`,
      `Glide through golden circles & thermals — watch the ground! ${goalText}`,
      4600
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
    if (campaignMap.isOpen()) {
      closeLevelsModal(true);
      return;
    }
    if (game.getMode() === 'playing') game.pauseGame();
    else if (game.getMode() === 'paused' && !game.wasPausedByPointerLockRecently()) {
      game.resumeGame();
    }
    return;
  }

  if (campaignMap.isOpen()) {
    if (campaignMap.handleKeyDown(e)) return;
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
