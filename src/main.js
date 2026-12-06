/**
 * G0355 – Melody Maze
 * Application Entry Point: UI Navigation, Dialog Lifecycle, Input Wiring, & Menu Backdrop.
 */

import { GAME_STATES } from './core/constants.js';
import { AudioEngine } from './core/audioEngine.js';
import { loadSaveData, persistSaveData } from './core/state.js';
import { LEVEL_CONFIGS } from './levels/levelConfigs.js';
import { GameEngine } from './engine/gameEngine.js';
import { HudController } from './ui/hudController.js';

const saveData = loadSaveData();
const audio = new AudioEngine(saveData.settings);

// Screens & HUD
const menuScreen = document.getElementById('menu-screen');
const gameScreen = document.getElementById('game-screen');
const menuBgCanvas = document.getElementById('menu-bg-canvas');
const gameCanvas = document.getElementById('game-canvas');
const announcer = document.getElementById('live-announcer');
const touchControls = document.getElementById('touch-controls');

// Dialogs
const dialogLevels = document.getElementById('dialog-levels');
const dialogHowTo = document.getElementById('dialog-howto');
const dialogSettings = document.getElementById('dialog-settings');
const dialogIntro = document.getElementById('dialog-intro');
const dialogPause = document.getElementById('dialog-pause');
const dialogResult = document.getElementById('dialog-result');

// Tutorial Coach
const tutorialCoach = document.getElementById('tutorial-coach');
const tutorialTitle = document.getElementById('tutorial-title');
const tutorialStepCount = document.getElementById('tutorial-step-count');
const tutorialBody = document.getElementById('tutorial-body');
const btnTutorialNext = document.getElementById('btn-tutorial-next');
const btnTutorialClose = document.getElementById('btn-tutorial-close');

// Settings Controls
const setMaster = document.getElementById('set-master');
const setMusic = document.getElementById('set-music');
const setSfx = document.getElementById('set-sfx');
const setMuted = document.getElementById('set-muted');
const setTouch = document.getElementById('set-touch');
const outMaster = document.getElementById('out-master');
const outMusic = document.getElementById('out-music');
const outSfx = document.getElementById('out-sfx');

const hudController = new HudController();

let activeTutorialSteps = [];
let activeTutorialIdx = 0;

function announce(text) {
  announcer.textContent = '';
  window.requestAnimationFrame(() => {
    announcer.textContent = text;
  });
}

const game = new GameEngine({
  canvas: gameCanvas,
  audio,
  onHudUpdate: (hud) => hudController.update(hud),
  onAnnounce: announce,
  onStateChange: (newState, payload) => handleGameStateChange(newState, payload),
});

game.startLoop();

// ===========================================================================
// FALLBACK FOR <dialog closedby="any"> ON BROWSERS WITHOUT NATIVE SUPPORT
// ===========================================================================
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const outside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = outside(e, dialog);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e, dialog)) dialog.close();
    });
  }
}

// ===========================================================================
// ANIMATED MENU BACKGROUND
// ===========================================================================
let menuRaf = null;
const menuNotes = Array.from({ length: 24 }, (_, i) => ({
  x: Math.random(),
  y: Math.random(),
  speed: 0.015 + Math.random() * 0.025,
  phase: Math.random() * Math.PI * 2,
  glyph: ['♩', '♪', '♫', '♬', '𝄞', '✦'][i % 6],
  color: ['#22d3ee', '#a855f7', '#ec4899', '#facc15'][i % 4],
  size: 16 + (i % 4) * 5,
}));

function renderMenuBg(ts) {
  if (!menuScreen.hidden) {
    const rect = menuBgCanvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (menuBgCanvas.width !== w || menuBgCanvas.height !== h) {
      menuBgCanvas.width = w;
      menuBgCanvas.height = h;
    }
    const ctx = menuBgCanvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const vw = rect.width;
    const vh = rect.height;
    const t = ts / 1000;

    ctx.clearRect(0, 0, vw, vh);

    // Soundwave ribbons
    for (let layer = 0; layer < 3; layer++) {
      ctx.beginPath();
      ctx.strokeStyle =
        layer === 0
          ? 'rgba(34, 211, 238, 0.16)'
          : layer === 1
            ? 'rgba(168, 85, 247, 0.16)'
            : 'rgba(236, 72, 153, 0.12)';
      ctx.lineWidth = 2.5;
      const cy = vh * (0.3 + layer * 0.2);
      for (let x = 0; x <= vw; x += 20) {
        const y = cy + Math.sin(x * 0.009 + t * (1.2 + layer * 0.35)) * 28;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const n of menuNotes) {
      const py = ((n.y - t * n.speed) % 1 + 1) % 1;
      const px = n.x + Math.sin(t * 0.7 + n.phase) * 0.02;
      ctx.globalAlpha = 0.28 + 0.15 * Math.sin(t * 2 + n.phase);
      ctx.fillStyle = n.color;
      ctx.font = `bold ${n.size}px system-ui, sans-serif`;
      ctx.fillText(n.glyph, px * vw, py * vh);
    }
    ctx.globalAlpha = 1;
  }
  menuRaf = window.requestAnimationFrame(renderMenuBg);
}
menuRaf = window.requestAnimationFrame(renderMenuBg);

// ===========================================================================
// UI HELPERS & NAVIGATION
// ===========================================================================
function closeAllGameDialogs() {
  for (const d of [dialogIntro, dialogPause, dialogResult]) {
    if (d.open) d.close();
  }
}

function showMainMenu() {
  closeAllGameDialogs();
  audio.stopSequencePlayback();
  audio.stopAmbience();
  game.setState(GAME_STATES.MENU);
  gameScreen.hidden = true;
  menuScreen.hidden = false;
  tutorialCoach.hidden = true;
  refreshMenuSummary();
}

function launchLevel(levelNumber) {
  closeAllGameDialogs();
  if (dialogLevels.open) dialogLevels.close();
  menuScreen.hidden = true;
  gameScreen.hidden = false;
  game.startLevel(levelNumber);
}

function refreshMenuSummary() {
  const totalStars = Object.values(saveData.progress.levels).reduce((acc, l) => acc + (l.stars || 0), 0);
  document.getElementById('menu-best-summary').textContent = `Progress: ${totalStars} / 12 Stars Collected`;
  const nextLvl = saveData.progress.unlockedLevel;
  document.getElementById('btn-play-label').textContent =
    nextLvl > 1 ? `Continue (Level ${nextLvl})` : 'Play Adventure';
}

function populateLevelSelect() {
  const grid = document.getElementById('level-cards-grid');
  grid.innerHTML = '';

  for (const cfg of LEVEL_CONFIGS) {
    const info = saveData.progress.levels[cfg.id];
    const unlocked = cfg.id <= saveData.progress.unlockedLevel;
    const card = document.createElement('article');
    card.className = `level-card ${unlocked ? '' : 'is-locked'}`;

    const starsStr = '★'.repeat(info.stars || 0) + '☆'.repeat(3 - (info.stars || 0));
    card.innerHTML = `
      <div class="level-card-top">
        <h2>${cfg.title}</h2>
        <span class="diff-pill">${cfg.difficulty}</span>
      </div>
      <p>${cfg.subtitle}</p>
      <div class="level-card-stats">
        <span>${starsStr}</span>
        <span>Best: ${info.bestScore ? info.bestScore.toLocaleString() : '—'}</span>
      </div>
    `;

    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = `btn btn-small ${unlocked ? 'btn-primary' : 'btn-glass'}`;
    playBtn.disabled = !unlocked;
    playBtn.textContent = unlocked ? `Play Level ${cfg.id}` : `Complete Level ${cfg.id - 1} to Unlock`;
    playBtn.addEventListener('click', () => {
      audio.ensureContext();
      launchLevel(cfg.id);
    });

    card.appendChild(playBtn);
    grid.appendChild(card);
  }
}

function openTutorial(steps) {
  if (!steps || steps.length === 0) {
    tutorialCoach.hidden = true;
    return;
  }
  activeTutorialSteps = steps;
  activeTutorialIdx = 0;
  renderTutorialStep();
  tutorialCoach.hidden = false;
}

function renderTutorialStep() {
  const step = activeTutorialSteps[activeTutorialIdx];
  if (!step) return;
  tutorialTitle.textContent = step.title;
  tutorialBody.textContent = step.body;
  tutorialStepCount.textContent = `${activeTutorialIdx + 1} / ${activeTutorialSteps.length}`;
  btnTutorialNext.textContent =
    activeTutorialIdx + 1 < activeTutorialSteps.length ? 'Next Tip' : 'Got It!';
}

// ===========================================================================
// GAME STATE -> MODAL DIALOGS
// ===========================================================================
function handleGameStateChange(state, payload) {
  if (state === GAME_STATES.INTRO && payload?.level) {
    const cfg = payload.level;
    document.getElementById('intro-diff').textContent = `${cfg.difficulty} • ${cfg.bpm} BPM`;
    document.getElementById('intro-title').textContent = cfg.title;
    document.getElementById('intro-subtitle').textContent = cfg.subtitle;
    document.getElementById('intro-story').textContent = cfg.storyIntro;
    document.getElementById('intro-meta').innerHTML = `
      <span>Stages: ${cfg.stages.length}</span>
      <span>Attempts: ${cfg.maxAttempts}</span>
      <span>Replays: ${Number.isFinite(cfg.replaysPerStage) ? cfg.replaysPerStage + '/stage' : 'Unlimited'}</span>
      <span>Rhythm Mode: ${cfg.rhythmStrict ? 'Strict Pulse' : 'Guided'}</span>
    `;
    if (!dialogIntro.open) dialogIntro.showModal();
  } else if (state === GAME_STATES.PAUSED) {
    if (!dialogPause.open) dialogPause.showModal();
  } else if (state === GAME_STATES.PLAYING) {
    if (dialogPause.open) dialogPause.close();
    if (dialogIntro.open) dialogIntro.close();
  } else if (state === GAME_STATES.GAME_OVER && payload) {
    showResultModal({
      isVictory: false,
      isGameOver: true,
      summary: payload,
    });
  } else if (state === GAME_STATES.LEVEL_COMPLETE && payload) {
    recordCompletion(payload);
    showResultModal({
      isVictory: false,
      isGameOver: false,
      summary: payload,
    });
  } else if (state === GAME_STATES.VICTORY && payload) {
    recordCompletion(payload);
    showResultModal({
      isVictory: true,
      isGameOver: false,
      summary: payload,
    });
  }
}

function recordCompletion(summary) {
  const lvlId = summary.level.id;
  const prev = saveData.progress.levels[lvlId];
  prev.completed = true;
  prev.bestScore = Math.max(prev.bestScore || 0, summary.score);
  prev.stars = Math.max(prev.stars || 0, summary.stars);
  prev.bestAccuracy = Math.max(prev.bestAccuracy || 0, summary.accuracy);

  if (lvlId < 4 && saveData.progress.unlockedLevel < lvlId + 1) {
    saveData.progress.unlockedLevel = lvlId + 1;
  }
  persistSaveData(saveData);
}

function showResultModal({ isVictory, isGameOver, summary }) {
  const kicker = document.getElementById('result-kicker');
  const title = document.getElementById('result-title');
  const starsEl = document.getElementById('result-stars');
  const msg = document.getElementById('result-message');
  const stats = document.getElementById('result-stats');
  const btnNext = document.getElementById('btn-res-next');
  const btnRetry = document.getElementById('btn-res-retry');

  if (isGameOver) {
    kicker.textContent = 'Resonance Depleted';
    title.textContent = 'Harmony Disrupted';
    starsEl.textContent = '☆☆☆';
    msg.textContent = 'Too many discordant steps destabilized the maze. Listen closely to the melody and try again!';
    stats.innerHTML = `
      <div><dt>Level</dt><dd>${summary.level.title}</dd></div>
      <div><dt>Score</dt><dd>${summary.score.toLocaleString()}</dd></div>
      <div><dt>Mistakes</dt><dd>${summary.mistakes}</dd></div>
      <div><dt>Tip</dt><dd>Use Replay [R]</dd></div>
    `;
    btnNext.hidden = true;
    btnRetry.textContent = 'Retry Level';
  } else if (isVictory) {
    kicker.textContent = 'Final Victory • All Four Realms Restored';
    title.textContent = 'Harmonia Reborn!';
    starsEl.textContent = '★'.repeat(summary.stars) + '☆'.repeat(3 - summary.stars);
    msg.textContent =
      'You restored the Central Harmony Crystal! All four musical realms resonate in radiant unison once more.';
    stats.innerHTML = `
      <div><dt>Final Score</dt><dd>${summary.score.toLocaleString()}</dd></div>
      <div><dt>Rhythm Accuracy</dt><dd>${summary.accuracy}%</dd></div>
      <div><dt>Max Combo</dt><dd>${summary.maxCombo}x</dd></div>
      <div><dt>Sound Fragments</dt><dd>${summary.fragmentsCollected}/${summary.totalFragments}</dd></div>
    `;
    btnNext.hidden = true;
    btnRetry.textContent = 'Replay Finale';
  } else {
    kicker.textContent = 'Realm Harmonized!';
    title.textContent = `${summary.level.title} Complete`;
    starsEl.textContent = '★'.repeat(summary.stars) + '☆'.repeat(3 - summary.stars);
    msg.textContent =
      summary.stars === 3
        ? 'Masterful listening and rhythm precision! The pathway to the next realm shines brightly.'
        : 'Well navigated! Replay anytime to collect every Sound Fragment and earn 3 stars.';
    stats.innerHTML = `
      <div><dt>Level Score</dt><dd>${summary.score.toLocaleString()}</dd></div>
      <div><dt>Rhythm Accuracy</dt><dd>${summary.accuracy}%</dd></div>
      <div><dt>Mistakes</dt><dd>${summary.mistakes}</dd></div>
      <div><dt>Fragments</dt><dd>${summary.fragmentsCollected}/${summary.totalFragments}</dd></div>
    `;
    btnNext.hidden = summary.level.id >= 4;
    btnRetry.textContent = 'Play Again';
  }

  if (!dialogResult.open) dialogResult.showModal();
}

// ===========================================================================
// SETTINGS & VOLUME SYNC
// ===========================================================================
function syncSettingsUI() {
  const s = saveData.settings;
  setMaster.value = String(s.masterVolume);
  setMusic.value = String(s.musicVolume);
  setSfx.value = String(s.sfxVolume);
  setMuted.checked = Boolean(s.muted);
  setTouch.checked = Boolean(s.showTouchControls);

  outMaster.textContent = `${Math.round(s.masterVolume * 100)}%`;
  outMusic.textContent = `${Math.round(s.musicVolume * 100)}%`;
  outSfx.textContent = `${Math.round(s.sfxVolume * 100)}%`;

  const muteBtnMenu = document.getElementById('btn-menu-mute');
  const muteBtnHud = document.getElementById('btn-hud-mute');
  muteBtnMenu.setAttribute('aria-pressed', String(s.muted));
  muteBtnHud.setAttribute('aria-pressed', String(s.muted));
  document.getElementById('menu-mute-icon').textContent = s.muted ? '🔇' : '🔊';
  document.getElementById('menu-mute-label').textContent = s.muted ? 'Sound: Muted' : 'Sound: On';
  muteBtnHud.textContent = s.muted ? '🔇' : '🔊';

  touchControls.classList.toggle('is-visible', Boolean(s.showTouchControls));
}

function updateSetting(patch) {
  Object.assign(saveData.settings, patch);
  audio.applySettings(saveData.settings);
  persistSaveData(saveData);
  syncSettingsUI();
}

setMaster.addEventListener('input', () => updateSetting({ masterVolume: Number(setMaster.value) }));
setMusic.addEventListener('input', () => updateSetting({ musicVolume: Number(setMusic.value) }));
setSfx.addEventListener('input', () => updateSetting({ sfxVolume: Number(setSfx.value) }));
setMuted.addEventListener('change', () => updateSetting({ muted: setMuted.checked }));
setTouch.addEventListener('change', () => updateSetting({ showTouchControls: setTouch.checked }));

document.getElementById('btn-menu-mute').addEventListener('click', () => {
  audio.ensureContext();
  updateSetting({ muted: !saveData.settings.muted });
});
document.getElementById('btn-hud-mute').addEventListener('click', () => {
  audio.ensureContext();
  updateSetting({ muted: !saveData.settings.muted });
});

// ===========================================================================
// BUTTON & DIALOG EVENT WIRING
// ===========================================================================
document.getElementById('btn-play').addEventListener('click', () => {
  audio.ensureContext();
  launchLevel(saveData.progress.unlockedLevel);
});

document.getElementById('btn-levels').addEventListener('click', () => {
  audio.ensureContext();
  populateLevelSelect();
  dialogLevels.showModal();
});

document.getElementById('btn-how-to-play').addEventListener('click', () => {
  dialogHowTo.showModal();
});

document.getElementById('btn-settings').addEventListener('click', () => {
  syncSettingsUI();
  dialogSettings.showModal();
});

document.getElementById('btn-intro-menu').addEventListener('click', showMainMenu);
document.getElementById('btn-intro-start').addEventListener('click', () => {
  audio.ensureContext();
  dialogIntro.close();
  openTutorial(game.level?.config?.tutorialSteps);
  game.beginStagePlayback(false);
});

document.getElementById('btn-replay-seq').addEventListener('click', () => {
  audio.ensureContext();
  game.beginStagePlayback(true);
});

document.getElementById('btn-hint').addEventListener('click', () => {
  game.requestHint();
});

document.getElementById('btn-hint-dismiss').addEventListener('click', () => {
  game.dismissHint();
});

document.getElementById('btn-pause').addEventListener('click', () => game.togglePause());
document.getElementById('btn-pause-resume').addEventListener('click', () => game.togglePause());
document.getElementById('btn-pause-replay').addEventListener('click', () => {
  dialogPause.close();
  game.setState(GAME_STATES.PLAYING);
  game.beginStagePlayback(true);
});
document.getElementById('btn-pause-hint').addEventListener('click', () => {
  dialogPause.close();
  game.setState(GAME_STATES.PLAYING);
  game.requestHint();
});
document.getElementById('btn-pause-restart').addEventListener('click', () => {
  const curId = game.level?.config?.id || 1;
  launchLevel(curId);
});
document.getElementById('btn-pause-settings').addEventListener('click', () => {
  syncSettingsUI();
  dialogSettings.showModal();
});
document.getElementById('btn-pause-menu').addEventListener('click', showMainMenu);

document.getElementById('btn-res-menu').addEventListener('click', showMainMenu);
document.getElementById('btn-res-retry').addEventListener('click', () => {
  const curId = game.level?.config?.id || 1;
  launchLevel(curId);
});
document.getElementById('btn-res-next').addEventListener('click', () => {
  const nextId = Math.min(4, (game.level?.config?.id || 1) + 1);
  launchLevel(nextId);
});

btnTutorialNext.addEventListener('click', () => {
  if (activeTutorialIdx + 1 < activeTutorialSteps.length) {
    activeTutorialIdx++;
    renderTutorialStep();
  } else {
    tutorialCoach.hidden = true;
  }
});
btnTutorialClose.addEventListener('click', () => {
  tutorialCoach.hidden = true;
});

// ===========================================================================
// KEYBOARD, MOUSE & TOUCH INPUT
// ===========================================================================
window.addEventListener('keydown', (e) => {
  if (dialogLevels.open || dialogHowTo.open || dialogSettings.open || dialogIntro.open || dialogResult.open) {
    return;
  }

  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (game.state === GAME_STATES.PLAYING || game.state === GAME_STATES.PAUSED) {
      e.preventDefault();
      game.togglePause();
    }
    return;
  }

  if (game.state !== GAME_STATES.PLAYING && game.state !== GAME_STATES.PLAYBACK) return;

  if (e.code === 'KeyR') {
    e.preventDefault();
    game.beginStagePlayback(true);
    return;
  }

  if (e.code === 'KeyH') {
    e.preventDefault();
    game.requestHint();
    return;
  }

  if (e.code === 'Space') {
    e.preventDefault();
    game.triggerResonateAction();
    return;
  }

  if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'].includes(e.code)) {
    if (e.code.startsWith('Arrow')) e.preventDefault();
    game.keys.add(e.code);
  }
});

window.addEventListener('keyup', (e) => {
  game.keys.delete(e.code);
});

window.addEventListener('blur', () => {
  game.keys.clear();
  game.touchDir = { x: 0, y: 0 };
});

gameCanvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  game.handleCanvasClick(e.clientX, e.clientY);
});

// Touch D-pad bindings
const dpadVectors = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

for (const btn of document.querySelectorAll('.dpad-btn[data-dir]')) {
  const dir = dpadVectors[btn.dataset.dir];
  const press = (e) => {
    e.preventDefault();
    audio.ensureContext();
    game.touchDir = { ...dir };
  };
  const release = (e) => {
    e.preventDefault();
    game.touchDir = { x: 0, y: 0 };
  };
  btn.addEventListener('pointerdown', press);
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
  btn.addEventListener('pointerleave', release);
}

document.getElementById('btn-touch-resonate').addEventListener('click', () => game.triggerResonateAction());
document.getElementById('btn-touch-action').addEventListener('click', () => game.triggerResonateAction());
const btnTouchRun = document.getElementById('btn-touch-run');
btnTouchRun.addEventListener('click', () => {
  game.touchRun = !game.touchRun;
  btnTouchRun.setAttribute('aria-pressed', String(game.touchRun));
  btnTouchRun.textContent = game.touchRun ? 'Run: ON' : 'Run';
});

// Initial sync
syncSettingsUI();
refreshMenuSummary();
