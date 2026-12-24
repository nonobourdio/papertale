import '@fontsource/manrope/600.css';
import '@fontsource/manrope/800.css';
import '@fontsource/ibm-plex-mono/700.css';
import './style.css';
import { createGame } from './game/game.js';
import { getUpgradeCost } from './game/progression.js';

const canvas = document.getElementById('game-canvas');

// Transition & pilot-free on-screen text bubble
const comicWipe = document.getElementById('comic-wipe');
const comicWipeText = document.getElementById('comic-wipe-text');
const speechToast = document.getElementById('speech-toast');
const speechSpeaker = document.getElementById('speech-speaker');
const speechText = document.getElementById('speech-text');

// Top bar & flight HUD
const flightHudLeft = document.getElementById('flight-hud-left');
const homeTopStats = document.getElementById('home-top-stats');
const homeCoinBank = document.getElementById('home-coin-bank');
const homeBestMeters = document.getElementById('home-best-meters');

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

// Home Menu
const homeOverlay = document.getElementById('home-overlay');
const startBtn = document.getElementById('start-btn');
const openShopBtn = document.getElementById('open-shop-btn');
const homeShopDot = document.getElementById('home-shop-dot');
const homePlanePill = document.getElementById('home-plane-pill');
const homeBiomeGrid = document.getElementById('home-biome-grid');
const homeNextMilestone = document.getElementById('home-next-milestone');

// Shop Modal
const shopOverlay = document.getElementById('shop-overlay');
const shopCoinBank = document.getElementById('shop-coin-bank');
const closeShopBtn = document.getElementById('close-shop-btn');
const shopTabs = document.querySelectorAll('.shop-tab[data-shop-tab]');
const shopPanelUpgrades = document.getElementById('shop-panel-upgrades');
const shopPanelPlanes = document.getElementById('shop-panel-planes');
const shopUpgradesList = document.getElementById('shop-upgrades-list');
const shopPlanesGrid = document.getElementById('shop-planes-grid');

// Death Menu
const deathOverlay = document.getElementById('death-overlay');
const deathBiomeBadge = document.getElementById('death-biome-badge');
const deathEnergyTag = document.getElementById('death-energy-tag');
const deathHeading = document.getElementById('death-heading');
const deathNewBest = document.getElementById('death-new-best');
const deathCoinsHero = document.querySelector('.death-coins-hero');
const deathRunCoins = document.getElementById('death-run-coins');
const deathBankTotal = document.getElementById('death-bank-total');
const deathMeters = document.getElementById('death-meters');
const deathBestMeters = document.getElementById('death-best-meters');
const deathRings = document.getElementById('death-rings');
const deathUnlockBanner = document.getElementById('death-unlock-banner');
const deathMilestoneBox = document.getElementById('death-milestone-box');
const deathMilestoneLabel = document.getElementById('death-milestone-label');
const deathMilestoneProgress = document.getElementById('death-milestone-progress');
const deathMilestoneFill = document.getElementById('death-milestone-fill');
const adDoubleBtn = document.getElementById('ad-double-btn');
const adDoubleLabel = document.getElementById('ad-double-label');
const deathRetryBtn = document.getElementById('death-retry-btn');
const deathShopBtn = document.getElementById('death-shop-btn');
const deathShopDot = document.getElementById('death-shop-dot');
const deathHomeBtn = document.getElementById('death-home-btn');

// Pause Menu
const pauseOverlay = document.getElementById('pause-overlay');
const pauseBiomeBadge = document.getElementById('pause-biome-badge');
const statCoins = document.getElementById('stat-coins');
const statMeters = document.getElementById('stat-meters');
const statBest = document.getElementById('stat-best');
const toggleComic = document.getElementById('toggle-comic');
const toggleHalftone = document.getElementById('toggle-halftone');
const toggleInvert = document.getElementById('toggle-invert');
const toggleMouse = document.getElementById('toggle-mouse');
const toggleQuality = document.getElementById('toggle-quality');
const resumeBtn = document.getElementById('resume-btn');
const pauseRetryBtn = document.getElementById('pause-retry-btn');
const restartBtn = document.getElementById('restart-btn');

const isTouchDevice =
  window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

let scorePopTimer = null;
let speechTimer = null;
let wipeTimer = null;
let adSimTimer = null;
let activeShopTab = 'upgrades';
let shopReturnTarget = 'home'; // 'home' | 'dead'

function formatMeters(m) {
  return `${Math.max(0, Math.floor(m)).toLocaleString('en-US')}m`;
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

function renderBiomeGrid(progress) {
  const biomes = game.getBiomeList();
  homeBiomeGrid.innerHTML = '';

  biomes.forEach((b) => {
    const unlocked = progress.unlockedBiomes.includes(b.id);
    const active = progress.selectedBiome === b.id;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `biome-card${active ? ' active' : ''}${unlocked ? '' : ' is-locked'}`;
    btn.dataset.biome = b.id;

    const ratio = b.unlockMeters > 0 ? Math.min(1, progress.bestMeters / b.unlockMeters) : 1;
    const statusHtml = unlocked
      ? `<span class="biome-card-status">${active ? 'SELECTED' : 'UNLOCKED'}</span>`
      : `<span class="biome-card-status">LOCKED · REACH ${formatMeters(b.unlockMeters)}</span>
         <div class="biome-lock-bar"><span class="biome-lock-fill" style="width:${Math.round(ratio * 100)}%"></span></div>`;

    btn.innerHTML = `
      <div class="biome-card-top">
        <span class="biome-card-num">${b.code}</span>
        <span class="biome-coin-badge">+${b.coinValue} COIN${b.coinValue > 1 ? 'S' : ''}</span>
      </div>
      <div class="biome-card-name">${b.name}</div>
      <div class="biome-card-meta">${statusHtml}</div>
    `;

    btn.addEventListener('click', () => {
      const res = game.selectBiome(b.id);
      if (res.ok) {
        showTextBubble(
          `BIOME ${b.code}`,
          `${b.name} selected — every golden ring grants +${game.getProgress().coinsPerRing} coins!`,
          3800
        );
      } else if (res.reason === 'locked') {
        game.playUiPop();
        const remaining = Math.max(0, b.unlockMeters - game.getProgress().bestMeters);
        showTextBubble(
          'LOCKED BIOME',
          `Fly ${formatMeters(b.unlockMeters)} in a single run to unlock ${b.name} (${formatMeters(remaining)} more than your best). Upgrade in Shop!`,
          4800
        );
      }
    });

    homeBiomeGrid.appendChild(btn);
  });

  if (progress.nextLockedBiome) {
    homeNextMilestone.textContent = `NEXT: ${progress.nextLockedBiome.name.split(' ')[0].toUpperCase()} AT ${formatMeters(progress.nextLockedBiome.unlockMeters)}`;
  } else {
    homeNextMilestone.textContent = 'ALL 4 BIOMES UNLOCKED!';
  }
}

function renderShop(progress) {
  shopCoinBank.textContent = String(progress.coins);

  // 1. Upgrades tab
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

  // 2. Planes tab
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
  if (from === 'dead') {
    deathOverlay.classList.add('hidden');
  }
  shopOverlay.classList.remove('hidden');
}

function closeShop() {
  game.playUiPop();
  shopOverlay.classList.add('hidden');
  if (shopReturnTarget === 'dead' && game.getMode() === 'dead') {
    renderDeathScreen(game.getRunSummary());
    deathOverlay.classList.remove('hidden');
  }
}

function renderDeathScreen(summary) {
  clearTimeout(adSimTimer);
  deathBiomeBadge.textContent = `${summary.biome.code} ${summary.biome.name.toUpperCase()}`;
  deathEnergyTag.classList.toggle('hidden', !summary.crashOutOfEnergy);
  deathHeading.textContent = summary.crashSurface === 'water' ? 'SPLASHED!' : 'CRASHED!';
  deathNewBest.classList.toggle('hidden', !summary.isNewBest);

  deathRunCoins.textContent = String(summary.runCoins);
  deathBankTotal.textContent = `TOTAL BANK: ${summary.totalCoins} COINS`;
  deathMeters.textContent = formatMeters(summary.runMeters);
  deathBestMeters.textContent = formatMeters(summary.bestMeters);
  deathRings.textContent = String(summary.runRings);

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

  deathShopDot.classList.toggle('hidden', !summary.canAffordShop);

  // Configure Placeholder Watch Ad 2x Coins button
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

function syncProgressUI(progress) {
  homeCoinBank.textContent = String(progress.coins);
  homeBestMeters.textContent = formatMeters(progress.bestMeters);
  homeShopDot.classList.toggle('hidden', !progress.canAffordShop);
  deathShopDot.classList.toggle('hidden', !progress.canAffordShop);

  renderBiomeGrid(progress);
  if (!shopOverlay.classList.contains('hidden')) {
    renderShop(progress);
  }
}

function syncBiomeHeader(biome) {
  if (!biome) return;
  biomeCodeEl.textContent = biome.code;
  biomeNameEl.textContent = biome.name.toUpperCase();
  pauseBiomeBadge.textContent = `${biome.code} ${biome.name.split(' ')[0].toUpperCase()}`;
}

function syncModeUI(mode) {
  if (mode === 'home') {
    homeOverlay.classList.remove('hidden', 'is-hiding');
    homeTopStats.classList.remove('hidden');
    flightHudLeft.classList.add('hidden');
    biomePill.classList.add('hidden');
    hudBottom.classList.add('hidden');
    touchRollBtn.classList.add('hidden');
    touchBoostBtn.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    deathOverlay.classList.add('hidden');
    menuIconBars.classList.remove('hidden');
    menuIconClose.classList.add('hidden');
    syncProgressUI(game.getProgress());
  } else if (mode === 'playing') {
    homeOverlay.classList.add('is-hiding');
    setTimeout(() => {
      if (game.getMode() !== 'home') homeOverlay.classList.add('hidden');
    }, 380);
    shopOverlay.classList.add('hidden');
    deathOverlay.classList.add('hidden');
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
    pauseOverlay.classList.remove('hidden');
    touchRollBtn.classList.add('hidden');
    touchBoostBtn.classList.add('hidden');
    menuIconBars.classList.add('hidden');
    menuIconClose.classList.remove('hidden');
  } else if (mode === 'dead') {
    homeOverlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    shopOverlay.classList.add('hidden');
    hudBottom.classList.add('hidden');
    touchRollBtn.classList.add('hidden');
    touchBoostBtn.classList.add('hidden');
    flightHudLeft.classList.add('hidden');
    biomePill.classList.add('hidden');
    homeTopStats.classList.remove('hidden');
    deathOverlay.classList.remove('hidden');
  }
}

let lastMilestoneToastAt = 0;
let lastEnergyToastAt = 0;
let energyRefillPopTimer = null;

const game = createGame(canvas, {
  onModeChange(mode) {
    syncModeUI(mode);
  },

  onProgressChange(progress) {
    syncProgressUI(progress);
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
    // Avoid stomping over a freshly shown biome unlock milestone toast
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
      `${biome.name} unlocked! Select it in the Home Menu for +${biome.coinValue} coins per ring!`,
      5800
    );
  },

  onNewBestMeters(meters) {
    showTextBubble('NEW RECORD!', `Passed your best flight at ${formatMeters(meters)} — keep gliding!`, 3600);
  },

  onPlayerDied(summary) {
    renderDeathScreen(summary);
  },

  onHudUpdate(data) {
    runCoinCountEl.textContent = String(data.runCoins);
    coinRateTagEl.textContent = `+${data.coinsPerRing}`;
    runMetersVal.textContent = formatMeters(data.runMeters);

    statCoins.textContent = String(data.runCoins);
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

    // Flight Energy bar (steering up drains it; empty = falling; golden circles refill it)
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

    syncBiomeHeader(data.biome);

    if (data.drag && data.drag.active && isPlaying) {
      dragIndicator.classList.add('active');
      dragIndicator.style.left = `${data.drag.startX}px`;
      dragIndicator.style.top = `${data.drag.startY}px`;
      const dx = Math.max(-34, Math.min(34, (data.drag.curX - data.drag.startX) * 0.45));
      const dy = Math.max(-34, Math.min(34, (data.drag.curY - data.drag.startY) * 0.45));
      dragKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    } else {
      dragIndicator.classList.remove('active');
    }
  },
});

// Hydrate initial preferences & UI
const initialPrefs = game.getPrefs();
toggleComic.checked = initialPrefs.comicShaders;
toggleHalftone.checked = initialPrefs.halftone;
toggleInvert.checked = initialPrefs.invertPitch;
toggleMouse.checked = initialPrefs.mouseFollow;
toggleQuality.checked = initialPrefs.quality === 'crisp';
syncBiomeHeader(game.getBiome());
syncProgressUI(game.getProgress());
syncModeUI(game.getMode());

function launchRun() {
  const b = game.getBiome();
  const prog = game.getProgress();
  lastEnergyToastAt = 0;
  triggerComicWipe(`${b.code} ${b.name.toUpperCase()}`);
  game.startFlight();
  setTimeout(() => {
    if (game.getMode() !== 'playing') return;
    const goalText = prog.nextLockedBiome
      ? `Reach ${formatMeters(prog.nextLockedBiome.unlockMeters)} to unlock ${prog.nextLockedBiome.name}!`
      : 'Chain golden circles to keep climbing and set a new distance record!';
    showTextBubble(
      `+${prog.coinsPerRing} COIN${prog.coinsPerRing > 1 ? 'S' : ''} · ENERGY REFILL`,
      `Climbing drains Energy — pass through golden circles to refill or you'll fall! ${goalText}`,
      5000
    );
  }, 520);
}

// Home Menu events (tap anywhere on open screen or prompt to start)
startBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  if (game.getMode() !== 'home') return;
  launchRun();
});
homeOverlay.addEventListener('click', (e) => {
  if (game.getMode() !== 'home') return;
  if (!shopOverlay.classList.contains('hidden')) return;
  if (e.target.closest('.home-action-row, .home-biome-deck, button, a, input')) return;
  launchRun();
});
openShopBtn.addEventListener('click', () => openShop('upgrades', 'home'));
homePlanePill.addEventListener('click', () => openShop('planes', 'home'));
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

// Death Menu events
adDoubleBtn.addEventListener('click', () => {
  if (adDoubleBtn.disabled) return;
  game.playUiPop();
  adDoubleBtn.disabled = true;
  adDoubleLabel.textContent = 'SIMULATING AD...';

  adSimTimer = setTimeout(() => {
    const res = game.claimAdDoubleCoins();
    if (res.ok) {
      renderDeathScreen(res.summary);
      deathCoinsHero.classList.remove('pop');
      void deathCoinsHero.offsetWidth;
      deathCoinsHero.classList.add('pop');
      setTimeout(() => deathCoinsHero.classList.remove('pop'), 350);
      showTextBubble('2× REWARD!', `Doubled your run coins (+${res.bonus} bonus coins added to your bank)!`, 4200);
    }
  }, 650);
});

deathRetryBtn.addEventListener('click', () => {
  clearTimeout(adSimTimer);
  launchRun();
});

deathShopBtn.addEventListener('click', () => {
  clearTimeout(adSimTimer);
  openShop('upgrades', 'dead');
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
    if (game.getMode() === 'playing') game.pauseGame();
    else if (game.getMode() === 'paused') game.resumeGame();
    return;
  }

  if (e.code === 'KeyP') {
    if (game.getMode() === 'playing') game.pauseGame();
    else if (game.getMode() === 'paused') game.resumeGame();
    return;
  }

  if (e.code === 'Space' || e.code === 'Enter') {
    if (!shopOverlay.classList.contains('hidden')) return;
    if (game.getMode() === 'home' || game.getMode() === 'dead') {
      e.preventDefault();
      launchRun();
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
