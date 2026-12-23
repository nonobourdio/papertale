import '@fontsource/manrope/600.css';
import '@fontsource/manrope/800.css';
import '@fontsource/ibm-plex-mono/700.css';
import './style.css';
import { createGame } from './game/game.js';

const canvas = document.getElementById('game-canvas');
const titleOverlay = document.getElementById('title-overlay');
const startBtn = document.getElementById('start-btn');
const startMutedBtn = document.getElementById('start-muted-btn');
const titleSoundBadge = document.getElementById('title-sound-badge');
const titleSoundOn = document.getElementById('title-sound-on');
const titleSoundOff = document.getElementById('title-sound-off');

const comicWipe = document.getElementById('comic-wipe');
const comicWipeText = document.getElementById('comic-wipe-text');

const menuBtn = document.getElementById('menu-btn');
const menuIconBars = document.getElementById('menu-icon-bars');
const menuIconClose = document.getElementById('menu-icon-close');

const hudScore = document.getElementById('hud-score');
const chimeCountEl = document.getElementById('chime-count');
const streakBadge = document.getElementById('streak-badge');
const streakText = document.getElementById('streak-text');
const streakFill = document.getElementById('streak-fill');

const biomePill = document.getElementById('biome-pill');
const biomeCodeEl = document.getElementById('biome-code');
const biomeNameEl = document.getElementById('biome-name');

const eventBtn = document.getElementById('event-btn');
const eventPillCode = document.getElementById('event-pill-code');
const eventPillLabel = document.getElementById('event-pill-label');
const eventPillFill = document.getElementById('event-pill-fill');

const soundBtn = document.getElementById('sound-btn');
const soundIconOn = document.getElementById('sound-icon-on');
const soundIconOff = document.getElementById('sound-icon-off');

const speechToast = document.getElementById('speech-toast');
const speechSpeaker = document.getElementById('speech-speaker');
const speechText = document.getElementById('speech-text');

const hudBottom = document.getElementById('hud-bottom');
const hudSpd = document.getElementById('hud-spd');
const hudAlt = document.getElementById('hud-alt');
const breezeFill = document.getElementById('breeze-fill');
const touchBoostBtn = document.getElementById('touch-boost-btn');

const dragIndicator = document.getElementById('drag-indicator');
const dragKnob = document.getElementById('drag-knob');

const pauseOverlay = document.getElementById('pause-overlay');
const pauseBiomeBadge = document.getElementById('pause-biome-badge');
const statChimes = document.getElementById('stat-chimes');
const statBest = document.getElementById('stat-best');
const statDistance = document.getElementById('stat-distance');
const biomeNavButtons = document.querySelectorAll('.mesq-pill[data-biome]');
const eventChipButtons = document.querySelectorAll('.event-chip[data-event]');

const toggleComic = document.getElementById('toggle-comic');
const toggleHalftone = document.getElementById('toggle-halftone');
const toggleInvert = document.getElementById('toggle-invert');
const toggleMouse = document.getElementById('toggle-mouse');
const toggleQuality = document.getElementById('toggle-quality');
const resumeBtn = document.getElementById('resume-btn');
const restartBtn = document.getElementById('restart-btn');

const isTouchDevice =
  window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

let scorePopTimer = null;
let speechTimer = null;
let wipeTimer = null;
let startPrefMuted = false;

function triggerComicWipe(label) {
  comicWipeText.textContent = label;
  comicWipe.classList.remove('active');
  void comicWipe.offsetWidth;
  comicWipe.classList.add('active');
  clearTimeout(wipeTimer);
  wipeTimer = setTimeout(() => comicWipe.classList.remove('active'), 760);
}

function showSpeech(speaker, message, durationMs = 5400) {
  speechSpeaker.textContent = speaker;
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
  titleSoundOn.classList.toggle('hidden', muted);
  titleSoundOff.classList.toggle('hidden', !muted);
}

function syncBiomeUI(biome) {
  if (!biome) return;
  biomeCodeEl.textContent = biome.code;
  biomeNameEl.textContent = biome.name.toUpperCase();
  pauseBiomeBadge.textContent = `${biome.code} ${biome.name.split(' ')[0].toUpperCase()}`;
  biomeNavButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.biome === biome.id);
  });
}

function syncModeUI(mode) {
  if (mode === 'title') {
    titleOverlay.classList.remove('hidden', 'is-hiding');
    menuBtn.classList.add('hidden');
    hudScore.classList.add('hidden');
    biomePill.classList.add('hidden');
    eventBtn.classList.add('hidden');
    hudBottom.classList.add('hidden');
    touchBoostBtn.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    speechToast.classList.add('hidden');
    menuIconBars.classList.remove('hidden');
    menuIconClose.classList.add('hidden');
  } else if (mode === 'playing') {
    titleOverlay.classList.add('is-hiding');
    setTimeout(() => {
      if (game.getMode() !== 'title') titleOverlay.classList.add('hidden');
    }, 450);
    menuBtn.classList.remove('hidden');
    hudScore.classList.remove('hidden');
    biomePill.classList.remove('hidden');
    eventBtn.classList.remove('hidden');
    hudBottom.classList.remove('hidden');
    pauseOverlay.classList.add('hidden');
    menuIconBars.classList.remove('hidden');
    menuIconClose.classList.add('hidden');
    if (isTouchDevice) touchBoostBtn.classList.remove('hidden');
  } else if (mode === 'paused') {
    pauseOverlay.classList.remove('hidden');
    touchBoostBtn.classList.add('hidden');
    menuIconBars.classList.add('hidden');
    menuIconClose.classList.remove('hidden');
  }
}

const game = createGame(canvas, {
  onModeChange(mode) {
    syncModeUI(mode);
  },

  onScorePop(_chimes, streak) {
    hudScore.classList.remove('pop');
    void hudScore.offsetWidth;
    hudScore.classList.add('pop');
    clearTimeout(scorePopTimer);
    scorePopTimer = setTimeout(() => hudScore.classList.remove('pop'), 260);
    if (streak === 5) {
      showSpeech('FLOW ×5', 'Unstoppable paper-plane rhythm! Keep riding the breeze!', 3800);
    }
  },

  onBiomeChange(biome) {
    syncBiomeUI(biome);
    showSpeech(`BIOME ${biome.code}`, `${biome.name} — ${biome.subtitle}`, 5200);
  },

  onEventStart(ev) {
    showSpeech(ev.speaker, ev.message, 6200);
  },

  onEventEnd(ev) {
    showSpeech('SKY LOG', `${ev.name} drifted away. Clear skies ahead!`, 3400);
  },

  onHudUpdate(data) {
    chimeCountEl.textContent = String(data.chimes);
    statChimes.textContent = String(data.chimes);
    statBest.textContent = String(data.bestChimes);
    statDistance.textContent = `${data.distanceKm}km`;

    hudSpd.textContent = String(data.speed);
    hudAlt.textContent = `${data.altitude}m`;
    breezeFill.style.transform = `scaleX(${Math.max(0.03, data.breeze).toFixed(3)})`;

    if (data.streak >= 2) {
      streakBadge.classList.remove('hidden');
      streakText.textContent = `×${data.streak}`;
      streakFill.style.transform = `scaleX(${data.streakRatio.toFixed(3)})`;
    } else {
      streakBadge.classList.add('hidden');
    }

    syncBiomeUI(data.biome);

    if (data.event) {
      eventBtn.classList.add('is-live');
      eventPillCode.textContent = data.event.code;
      eventPillLabel.textContent = `${data.event.name.toUpperCase()} · ${data.eventRemaining}s`;
      eventPillFill.style.transform = `scaleX(${data.eventProgress.toFixed(3)})`;
    } else {
      eventBtn.classList.remove('is-live');
      eventPillCode.textContent = 'EV';
      eventPillLabel.textContent = 'EVENT (E)';
      eventPillFill.style.transform = 'scaleX(0)';
    }

    if (data.drag && data.drag.active && data.mode === 'playing') {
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

// Hydrate saved preferences
const initialPrefs = game.getPrefs();
toggleComic.checked = initialPrefs.comicShaders;
toggleHalftone.checked = initialPrefs.halftone;
toggleInvert.checked = initialPrefs.invertPitch;
toggleMouse.checked = initialPrefs.mouseFollow;
toggleQuality.checked = initialPrefs.quality === 'crisp';
syncBiomeUI(game.getBiome());
syncModeUI(game.getMode());

function launchGame(muted = false) {
  triggerComicWipe('TAKING FLIGHT!');
  game.startFlight({ muted });
  syncSoundIcons(muted);
  setTimeout(() => {
    showSpeech(
      'PILOT',
      'Glide through golden rings, explore 4 biomes, or tap E to trigger a sky event!',
      5600
    );
  }, 550);
}

startBtn.addEventListener('click', () => launchGame(startPrefMuted));
startMutedBtn.addEventListener('click', () => launchGame(true));

titleSoundBadge.addEventListener('click', () => {
  startPrefMuted = !startPrefMuted;
  syncSoundIcons(startPrefMuted);
});

soundBtn.addEventListener('click', () => {
  const muted = game.toggleMute();
  startPrefMuted = muted;
  syncSoundIcons(muted);
});

menuBtn.addEventListener('click', () => {
  if (game.getMode() === 'playing') game.pauseGame();
  else if (game.getMode() === 'paused') game.resumeGame();
});

biomePill.addEventListener('click', () => {
  if (game.getMode() === 'playing') game.pauseGame();
});

eventBtn.addEventListener('click', () => {
  if (game.getMode() === 'playing') {
    game.triggerNextEvent();
  }
});

speechToast.addEventListener('click', () => {
  speechToast.classList.add('hidden');
});

biomeNavButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const id = btn.dataset.biome;
    const label = btn.textContent.trim().toUpperCase();
    triggerComicWipe(label);
    game.warpToBiome(id);
  });
});

eventChipButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const id = btn.dataset.event;
    triggerComicWipe(`EVENT // ${btn.textContent.trim().toUpperCase()}`);
    game.triggerEventById(id);
  });
});

resumeBtn.addEventListener('click', () => game.resumeGame());
restartBtn.addEventListener('click', () => {
  triggerComicWipe('PAPERTALE');
  game.returnToTitle();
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

// Touch Boost button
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

  if ((e.code === 'Space' || e.code === 'Enter') && game.getMode() === 'title') {
    e.preventDefault();
    launchGame(startPrefMuted);
    return;
  }

  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (game.getMode() === 'playing') game.pauseGame();
    else if (game.getMode() === 'paused') game.resumeGame();
    return;
  }

  if (e.code === 'KeyE' && game.getMode() === 'playing') {
    game.triggerNextEvent();
    return;
  }

  if (e.code === 'Digit1' && game.getMode() === 'playing') {
    triggerComicWipe('01 COBALT MEADOW');
    game.warpToBiome('cobalt');
    return;
  }
  if (e.code === 'Digit2' && game.getMode() === 'playing') {
    triggerComicWipe('02 SAKURA CANYON');
    game.warpToBiome('sakura');
    return;
  }
  if (e.code === 'Digit3' && game.getMode() === 'playing') {
    triggerComicWipe('03 MINT ARCHIPELAGO');
    game.warpToBiome('mint');
    return;
  }
  if (e.code === 'Digit4' && game.getMode() === 'playing') {
    triggerComicWipe('04 STARLIGHT INDIGO');
    game.warpToBiome('starlight');
    return;
  }

  if (e.code === 'KeyM') {
    const muted = game.toggleMute();
    startPrefMuted = muted;
    syncSoundIcons(muted);
  }
});
