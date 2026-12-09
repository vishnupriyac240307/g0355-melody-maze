/**
 * G0355 – Melody Maze
 * Application Entry Point: UI Navigation, Dialog Lifecycle, Input Wiring, & Menu Backdrop.
 */

import { GAME_STATES } from './core/constants.js';
import { AudioEngine } from './core/audioEngine.js';
import { loadSaveData, persistSaveData, formatDuration } from './core/state.js';
import { UI_THEMES, applyThemeToDocument, getThemeConfig } from './core/themes.js';
import { normalizeSeed, getDailySeedInfo, generateLevelSequences } from './core/sequenceGen.js';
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
const dialogArchive = document.getElementById('dialog-archive');
const dialogHowTo = document.getElementById('dialog-howto');
const dialogSettings = document.getElementById('dialog-settings');
const dialogIntro = document.getElementById('dialog-intro');
const dialogPause = document.getElementById('dialog-pause');
const dialogResult = document.getElementById('dialog-result');
const dialogShortcuts = document.getElementById('dialog-shortcuts');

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
const setLatency = document.getElementById('set-latency');
const setTheme = document.getElementById('set-theme');
const setNotation = document.getElementById('set-notation');
const setMuted = document.getElementById('set-muted');
const setTouch = document.getElementById('set-touch');
const setBeatSnap = document.getElementById('set-beatsnap');
const setPractice = document.getElementById('set-practice');
const setVisualHints = document.getElementById('set-visual-hints');
const setReducedMotion = document.getElementById('set-reduced-motion');
const setLevelsPractice = document.getElementById('set-levels-practice');
const inputSeed = document.getElementById('input-seed');
const outMaster = document.getElementById('out-master');
const outMusic = document.getElementById('out-music');
const outSfx = document.getElementById('out-sfx');
const outLatency = document.getElementById('out-latency');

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

    const activeTheme = getThemeConfig(saveData.settings.uiTheme);
    // Soundwave ribbons
    for (let layer = 0; layer < 3; layer++) {
      ctx.beginPath();
      ctx.strokeStyle =
        layer === 0
          ? activeTheme.ribbonA
          : layer === 1
            ? activeTheme.ribbonB
            : 'rgba(250, 204, 21, 0.12)';
      ctx.lineWidth = 2.5;
      const cy = vh * (0.3 + layer * 0.2);
      for (let x = 0; x <= vw; x += 20) {
        const y = cy + Math.sin(x * 0.009 + t * (1.2 + layer * 0.35)) * 28;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Horizon Equalizer Bars
    if (!saveData.settings.reducedMotion) {
      const bars = 36;
      const barW = vw / bars;
      for (let i = 0; i < bars; i++) {
        const amp = 10 + 26 * Math.abs(Math.sin(t * 2.2 + i * 0.38) * Math.cos(t * 1.1 - i * 0.2));
        ctx.fillStyle = i % 2 === 0 ? activeTheme.canvasAccent : activeTheme.canvasSecondary;
        ctx.globalAlpha = 0.16;
        ctx.fillRect(i * barW + 2, vh - amp, Math.max(2, barW - 5), amp);
      }
      ctx.globalAlpha = 1;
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

let lastLaunchOptions = null;

function launchLevel(levelNumber, customOpts = {}) {
  closeAllGameDialogs();
  if (dialogLevels.open) dialogLevels.close();
  menuScreen.hidden = true;
  gameScreen.hidden = false;

  const rawSeed = customOpts.seedInput !== undefined ? customOpts.seedInput : inputSeed.value;
  const dailyInfo = getDailySeedInfo();
  const isDaily = Boolean(customOpts.isDaily) || rawSeed.trim().toUpperCase() === dailyInfo.label;
  const seedInfo = isDaily
    ? { numericSeed: dailyInfo.numericSeed, label: dailyInfo.label }
    : normalizeSeed(rawSeed);

  lastLaunchOptions = {
    seed: customOpts.seed ?? seedInfo.numericSeed,
    seedLabel: customOpts.seedLabel ?? seedInfo.label,
    isDaily,
    practiceMode: customOpts.practiceMode ?? Boolean(saveData.settings.practiceMode),
    beatSnapAssist: saveData.settings.beatSnapAssist !== false,
    playbackSpeed: saveData.settings.playbackSpeed || 1,
    latencyOffsetMs: Number(saveData.settings.latencyOffsetMs) || 0,
    reducedMotion: Boolean(saveData.settings.reducedMotion),
    visualHints: saveData.settings.visualHints !== false,
    notationMode: saveData.settings.notationMode || 'pitch',
    canvasZoom: Number(saveData.settings.canvasZoom) || 1,
    uiTheme: saveData.settings.uiTheme || 'astral',
  };

  game.startLevel(levelNumber, lastLaunchOptions);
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

  const timbreLabels = {
    garden: 'Garden Harp',
    temple: 'Temple Bell',
    labyrinth: 'Cyber Synth',
    harmonia: 'Harmonia Choir',
  };

  for (const cfg of LEVEL_CONFIGS) {
    const info = saveData.progress.levels[cfg.id];
    const unlocked = cfg.id <= saveData.progress.unlockedLevel;
    const card = document.createElement('article');
    card.className = `level-card ${unlocked ? '' : 'is-locked'}`;
    card.style.setProperty('--card-accent', cfg.colors.accent);

    const starsStr = '★'.repeat(info.stars || 0) + '☆'.repeat(3 - (info.stars || 0));
    const timeStr = info.bestTimeSec !== null && info.bestTimeSec !== undefined ? formatDuration(info.bestTimeSec) : '—';
    const hintsStr = info.leastHints !== null && info.leastHints !== undefined ? `${info.leastHints} hints` : '';
    card.innerHTML = `
      <div class="level-card-top">
        <h2>${cfg.title}</h2>
        <span class="diff-pill">${cfg.difficulty}</span>
      </div>
      <p>${cfg.subtitle}</p>
      <div class="level-card-badges">
        <span>&#9835; ${timbreLabels[cfg.timbre] || cfg.timbre}</span>
        <span>${cfg.bpm} BPM</span>
        <span>${cfg.stages.length} Stages</span>
      </div>
      <div class="level-card-stats">
        <span>${starsStr}</span>
        <span>Best: ${info.bestScore ? info.bestScore.toLocaleString() : '—'} • ${timeStr}${hintsStr ? ` (${hintsStr})` : ''}</span>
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

function populateArchiveModal() {
  const grid = document.getElementById('archive-grid');
  grid.innerHTML = '';

  for (const cfg of LEVEL_CONFIGS) {
    const info = saveData.progress.levels[cfg.id];
    const completed = Boolean(info.completed);
    const card = document.createElement('article');
    card.className = `archive-card ${completed ? '' : 'is-locked'}`;

    const starsStr = '★'.repeat(info.stars || 0) + '☆'.repeat(3 - (info.stars || 0));
    const timeStr = info.bestTimeSec !== null && info.bestTimeSec !== undefined ? formatDuration(info.bestTimeSec) : '—';
    const hintsStr = info.leastHints !== null && info.leastHints !== undefined ? `${info.leastHints} hints` : '—';

    card.innerHTML = `
      <h2>${cfg.title}</h2>
      <p>${completed ? cfg.storyIntro : `Complete ${cfg.title} to archive its restored melody.`}</p>
      <div class="archive-meta">
        <span>${starsStr}</span>
        <span>Best: ${info.bestScore ? info.bestScore.toLocaleString() : '—'}</span>
        <span>Time: ${timeStr}</span>
        <span>Fewest Hints: ${hintsStr}</span>
      </div>
    `;

    const listenBtn = document.createElement('button');
    listenBtn.type = 'button';
    listenBtn.className = `btn btn-small ${completed ? 'btn-primary' : 'btn-glass'}`;
    listenBtn.disabled = !completed;
    listenBtn.textContent = completed ? 'Play Restored Melody ♫' : 'Locked';
    listenBtn.addEventListener('click', () => {
      audio.ensureContext();
      const seq = info.restoredMelody || generateLevelSequences(cfg, 1000 + cfg.id)[0];
      listenBtn.textContent = 'Playing... ♪';
      listenBtn.disabled = true;
      audio.playSequence(seq, {
        timbre: cfg.timbre,
        bpm: cfg.stages[0].bpm,
        onComplete: () => {
          listenBtn.textContent = 'Play Restored Melody ♫';
          listenBtn.disabled = false;
        },
      });
    });

    card.appendChild(listenBtn);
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
      <span>Attempts: ${payload.practiceMode ? '∞ (Practice)' : cfg.maxAttempts}</span>
      <span>Replays: ${payload.practiceMode || !Number.isFinite(cfg.replaysPerStage) ? 'Unlimited' : cfg.replaysPerStage + '/stage'}</span>
      <span>Seed: ${payload.seedLabel || 'Random'}</span>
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
  if (summary.practiceMode) {
    return;
  }
  const lvlId = summary.level.id;
  const prev = saveData.progress.levels[lvlId];
  prev.completed = true;
  prev.bestScore = Math.max(prev.bestScore || 0, summary.score);
  prev.stars = Math.max(prev.stars || 0, summary.stars);
  prev.bestAccuracy = Math.max(prev.bestAccuracy || 0, summary.accuracy);
  if (Number.isFinite(summary.elapsedSec)) {
    prev.bestTimeSec =
      prev.bestTimeSec === null || prev.bestTimeSec === undefined
        ? summary.elapsedSec
        : Math.min(prev.bestTimeSec, summary.elapsedSec);
  }
  if (Number.isFinite(summary.hintsUsed)) {
    prev.leastHints =
      prev.leastHints === null || prev.leastHints === undefined
        ? summary.hintsUsed
        : Math.min(prev.leastHints, summary.hintsUsed);
  }
  if (summary.restoredMelody) {
    prev.restoredMelody = summary.restoredMelody;
  }

  if (lvlId < 4 && saveData.progress.unlockedLevel < lvlId + 1) {
    saveData.progress.unlockedLevel = lvlId + 1;
  }
  persistSaveData(saveData);
}

let lastResultShareText = '';

function showResultModal({ isVictory, isGameOver, summary }) {
  const kicker = document.getElementById('result-kicker');
  const title = document.getElementById('result-title');
  const starsEl = document.getElementById('result-stars');
  const msg = document.getElementById('result-message');
  const stats = document.getElementById('result-stats');
  const btnNext = document.getElementById('btn-res-next');
  const btnRetry = document.getElementById('btn-res-retry');
  const btnCheckpoint = document.getElementById('btn-res-checkpoint');
  const btnShare = document.getElementById('btn-res-share');

  btnCheckpoint.hidden = true;
  if (btnShare) btnShare.hidden = isGameOver;

  if (isGameOver) {
    kicker.textContent = 'Resonance Depleted';
    title.textContent = 'Harmony Disrupted';
    starsEl.textContent = '☆☆☆';
    msg.textContent = summary.canRetryCheckpoint
      ? `Continue from "${summary.checkpointStageName}" checkpoint (-150 score) or restart the full level.`
      : 'Too many discordant steps destabilized the maze. Listen closely to the melody and try again!';
    stats.innerHTML = `
      <div><dt>Level</dt><dd>${summary.level.title}</dd></div>
      <div><dt>Score</dt><dd>${summary.score.toLocaleString()}</dd></div>
      <div><dt>Mistakes</dt><dd>${summary.mistakes}</dd></div>
      <div><dt>Seed</dt><dd>${summary.seedLabel || '—'}</dd></div>
    `;
    btnNext.hidden = true;
    btnCheckpoint.hidden = !summary.canRetryCheckpoint;
    btnRetry.textContent = 'Restart Level';
  } else if (isVictory) {
    kicker.textContent = summary.practiceMode
      ? 'Practice Victory • All Four Realms Restored'
      : 'Final Victory • All Four Realms Restored';
    title.textContent = 'Harmonia Reborn!';
    starsEl.textContent = '★'.repeat(summary.stars) + '☆'.repeat(3 - summary.stars);
    msg.textContent =
      'You restored the Central Harmony Crystal! All four musical realms resonate in radiant unison once more.';
    stats.innerHTML = `
      <div><dt>Final Score</dt><dd>${summary.score.toLocaleString()}</dd></div>
      <div><dt>Clear Time</dt><dd>${formatDuration(summary.elapsedSec)}</dd></div>
      <div><dt>Rhythm Accuracy</dt><dd>${summary.accuracy}%</dd></div>
      <div><dt>Hints Used</dt><dd>${summary.hintsUsed ?? 0}</dd></div>
    `;
    btnNext.hidden = true;
    btnRetry.textContent = 'Replay Finale';
  } else {
    kicker.textContent = summary.practiceMode ? 'Practice Run Complete!' : 'Realm Harmonized!';
    title.textContent = `${summary.level.title} Complete`;
    starsEl.textContent = '★'.repeat(summary.stars) + '☆'.repeat(3 - summary.stars);
    msg.textContent = summary.practiceMode
      ? 'Great practice session! Disable Practice Mode to record official stars and unlock the next realm.'
      : summary.stars === 3
        ? 'Masterful listening and rhythm precision! The pathway to the next realm shines brightly.'
        : 'Well navigated! Replay anytime to collect every Sound Fragment and earn 3 stars.';
    stats.innerHTML = `
      <div><dt>Level Score</dt><dd>${summary.score.toLocaleString()}</dd></div>
      <div><dt>Clear Time</dt><dd>${formatDuration(summary.elapsedSec)}</dd></div>
      <div><dt>Rhythm Accuracy</dt><dd>${summary.accuracy}%</dd></div>
      <div><dt>Hints / Mistakes</dt><dd>${summary.hintsUsed ?? 0} / ${summary.mistakes}</dd></div>
    `;
    btnNext.hidden = summary.level.id >= 4 || summary.practiceMode;
    btnRetry.textContent = 'Play Again';
  }

  if (!isGameOver) {
    const starRow = '★'.repeat(summary.stars || 0) + '☆'.repeat(3 - (summary.stars || 0));
    lastResultShareText = [
      `G0355 – Melody Maze | Level ${summary.level.id}: ${summary.level.title}`,
      `${starRow} | Score: ${summary.score.toLocaleString()} | Accuracy: ${summary.accuracy}% | Time: ${formatDuration(summary.elapsedSec)} | Hints: ${summary.hintsUsed ?? 0}${summary.isDaily ? ' | Daily Challenge' : ''}`,
    ].join('\n');
  } else {
    lastResultShareText = '';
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
  setLatency.value = String(s.latencyOffsetMs || 0);
  setTheme.value = s.uiTheme || 'astral';
  setNotation.value = s.notationMode || 'pitch';
  applyThemeToDocument(s.uiTheme || 'astral');
  renderThemeSwatches();
  setMuted.checked = Boolean(s.muted);
  setTouch.checked = Boolean(s.showTouchControls);
  setBeatSnap.checked = s.beatSnapAssist !== false;
  setPractice.checked = Boolean(s.practiceMode);
  setVisualHints.checked = s.visualHints !== false;
  setReducedMotion.checked = Boolean(s.reducedMotion);
  setLevelsPractice.checked = Boolean(s.practiceMode);
  document.documentElement.dataset.reducedMotion = String(Boolean(s.reducedMotion));

  outMaster.textContent = `${Math.round(s.masterVolume * 100)}%`;
  outMusic.textContent = `${Math.round(s.musicVolume * 100)}%`;
  outSfx.textContent = `${Math.round(s.sfxVolume * 100)}%`;
  const lat = Number(s.latencyOffsetMs) || 0;
  outLatency.textContent = `${lat > 0 ? '+' : ''}${lat} ms`;

  const muteBtnMenu = document.getElementById('btn-menu-mute');
  const muteBtnHud = document.getElementById('btn-hud-mute');
  muteBtnMenu.setAttribute('aria-pressed', String(s.muted));
  muteBtnHud.setAttribute('aria-pressed', String(s.muted));
  document.getElementById('menu-mute-icon').textContent = s.muted ? '🔇' : '🔊';
  document.getElementById('menu-mute-label').textContent = s.muted ? 'Sound: Muted' : 'Sound: On';
  muteBtnHud.textContent = s.muted ? '🔇' : '🔊';

  touchControls.classList.toggle('is-visible', Boolean(s.showTouchControls));
}

function renderThemeSwatches() {
  const container = document.getElementById('menu-theme-swatches');
  if (!container) return;
  const activeId = saveData.settings.uiTheme || 'astral';
  container.innerHTML = '';
  for (const theme of Object.values(UI_THEMES)) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `theme-swatch-btn ${theme.id === activeId ? 'is-active' : ''}`;
    btn.style.background = theme.swatch;
    btn.setAttribute('aria-label', `Theme: ${theme.name}`);
    btn.setAttribute('aria-pressed', String(theme.id === activeId));
    btn.addEventListener('click', () => updateSetting({ uiTheme: theme.id }));
    container.appendChild(btn);
  }
}

function updateSetting(patch) {
  Object.assign(saveData.settings, patch);
  audio.applySettings(saveData.settings);
  if ('beatSnapAssist' in patch) game.beatSnapAssist = saveData.settings.beatSnapAssist !== false;
  if ('practiceMode' in patch) game.setPracticeMode(Boolean(saveData.settings.practiceMode));
  if ('latencyOffsetMs' in patch) game.latencyOffsetMs = Number(saveData.settings.latencyOffsetMs) || 0;
  if ('reducedMotion' in patch) game.reducedMotion = Boolean(saveData.settings.reducedMotion);
  if ('visualHints' in patch) {
    game.visualHints = saveData.settings.visualHints !== false;
    game.emitHud();
  }
  if ('notationMode' in patch) {
    game.notationMode = saveData.settings.notationMode || 'pitch';
    game.emitHud();
    hudController.showToast(`Notation: ${game.notationMode}`, 'info');
  }
  if ('uiTheme' in patch) {
    game.uiTheme = saveData.settings.uiTheme || 'astral';
    game.emitHud();
    const themeLabel = UI_THEMES[game.uiTheme]?.name || game.uiTheme;
    hudController.showToast(`Theme: ${themeLabel}`, 'gold');
  }
  persistSaveData(saveData);
  syncSettingsUI();
}

setMaster.addEventListener('input', () => updateSetting({ masterVolume: Number(setMaster.value) }));
setMusic.addEventListener('input', () => updateSetting({ musicVolume: Number(setMusic.value) }));
setSfx.addEventListener('input', () => updateSetting({ sfxVolume: Number(setSfx.value) }));
setLatency.addEventListener('input', () => updateSetting({ latencyOffsetMs: Number(setLatency.value) }));
setTheme.addEventListener('change', () => updateSetting({ uiTheme: setTheme.value }));
setNotation.addEventListener('change', () => updateSetting({ notationMode: setNotation.value }));
setMuted.addEventListener('change', () => updateSetting({ muted: setMuted.checked }));
setTouch.addEventListener('change', () => updateSetting({ showTouchControls: setTouch.checked }));
setBeatSnap.addEventListener('change', () => updateSetting({ beatSnapAssist: setBeatSnap.checked }));
setPractice.addEventListener('change', () => updateSetting({ practiceMode: setPractice.checked }));
setVisualHints.addEventListener('change', () => updateSetting({ visualHints: setVisualHints.checked }));
setReducedMotion.addEventListener('change', () => updateSetting({ reducedMotion: setReducedMotion.checked }));
setLevelsPractice.addEventListener('change', () => updateSetting({ practiceMode: setLevelsPractice.checked }));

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

document.getElementById('btn-daily-challenge').addEventListener('click', () => {
  audio.ensureContext();
  const daily = getDailySeedInfo();
  const lvl = Math.min(saveData.progress.unlockedLevel, 4);
  launchLevel(lvl, { seed: daily.numericSeed, seedLabel: daily.label, isDaily: true, practiceMode: false });
});

document.getElementById('btn-seed-daily').addEventListener('click', () => {
  inputSeed.value = getDailySeedInfo().label;
});

document.getElementById('btn-seed-random').addEventListener('click', () => {
  inputSeed.value = String(Math.floor(1000 + Math.random() * 900000));
});

document.getElementById('btn-levels').addEventListener('click', () => {
  audio.ensureContext();
  syncSettingsUI();
  populateLevelSelect();
  dialogLevels.showModal();
});

document.getElementById('btn-archive').addEventListener('click', () => {
  audio.ensureContext();
  populateArchiveModal();
  dialogArchive.showModal();
});

dialogArchive.addEventListener('close', () => {
  audio.stopSequencePlayback();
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

document.getElementById('btn-zoom-out').addEventListener('click', () => {
  const z = game.adjustZoom(-0.25);
  updateSetting({ canvasZoom: z });
});

document.getElementById('btn-zoom-in').addEventListener('click', () => {
  const z = game.adjustZoom(0.25);
  updateSetting({ canvasZoom: z });
});

document.getElementById('btn-speed-toggle').addEventListener('click', () => {
  audio.ensureContext();
  const nextSpeed = game.togglePlaybackSpeed();
  updateSetting({ playbackSpeed: nextSpeed });
  hudController.showToast(`Playback Speed: ${nextSpeed}×`, 'info');
});

document.getElementById('btn-replay-seq').addEventListener('click', () => {
  audio.ensureContext();
  game.beginStagePlayback(true);
});

document.getElementById('btn-hint').addEventListener('click', () => {
  game.requestHint();
});

document.getElementById('btn-fragment-radar')?.addEventListener('click', () => {
  game.triggerFragmentRadar();
  hudController.showToast('Fragment Sonar Pinged ♪', 'gold', 1800);
});

document.getElementById('btn-last-clue')?.addEventListener('click', () => {
  if (game.recallLastClue()) {
    hudController.showToast('Re-opened Last Clue 📜', 'gold', 1800);
  }
});

document.getElementById('btn-hint-dismiss').addEventListener('click', () => {
  game.dismissHint();
});

document.getElementById('scale-ref-bar')?.addEventListener('click', (e) => {
  const chip = e.target.closest('.scale-chip[data-note]');
  if (!chip || !game.level) return;
  const noteId = chip.dataset.note;
  if (!game.practiceMode) {
    hudController.showToast('Enable Practice Mode to audition notes by ear.', 'info', 2200);
    return;
  }
  audio.ensureContext();
  audio.playNoteNow(noteId, game.level.config.timbre, 0.5, 0.36);
  chip.classList.add('is-active');
  window.setTimeout(() => chip.classList.remove('is-active'), 420);
  hudController.showToast(`Audition: ${chip.textContent}`, 'info', 1400);
});

document.getElementById('btn-pause').addEventListener('click', () => game.togglePause());
document.getElementById('btn-shortcuts')?.addEventListener('click', () => {
  if (dialogShortcuts?.open) dialogShortcuts.close();
  else dialogShortcuts?.showModal();
});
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
document.getElementById('btn-res-share')?.addEventListener('click', async () => {
  if (!lastResultShareText) return;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(lastResultShareText);
      hudController.showToast('Copied Run Card to clipboard! ✦', 'success');
    } else {
      hudController.showToast('Clipboard unavailable in this context.', 'info');
    }
  } catch {
    hudController.showToast('Unable to access clipboard.', 'info');
  }
});
document.getElementById('btn-res-checkpoint').addEventListener('click', () => {
  dialogResult.close();
  game.retryFromCheckpoint();
});
document.getElementById('btn-res-retry').addEventListener('click', () => {
  const curId = game.level?.config?.id || 1;
  launchLevel(curId, lastLaunchOptions || {});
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
  if (e.key === '?' || (e.code === 'Slash' && e.shiftKey)) {
    if (dialogShortcuts) {
      e.preventDefault();
      if (dialogShortcuts.open) dialogShortcuts.close();
      else dialogShortcuts.showModal();
    }
    return;
  }

  if (dialogLevels.open || dialogArchive.open || dialogHowTo.open || dialogSettings.open || dialogIntro.open || dialogResult.open || dialogShortcuts?.open) {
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

  if (e.code === 'KeyT') {
    e.preventDefault();
    const nextSpeed = game.togglePlaybackSpeed();
    updateSetting({ playbackSpeed: nextSpeed });
    return;
  }

  if (e.code === 'KeyH') {
    e.preventDefault();
    game.requestHint();
    return;
  }
  if (e.code === 'KeyF') {
    e.preventDefault();
    game.triggerFragmentRadar();
    return;
  }
  if (e.code === 'KeyL') {
    e.preventDefault();
    game.recallLastClue();
    return;
  }

  if (e.code === 'BracketLeft') {
    e.preventDefault();
    updateSetting({ canvasZoom: game.adjustZoom(-0.25) });
    return;
  }

  if (e.code === 'BracketRight') {
    e.preventDefault();
    updateSetting({ canvasZoom: game.adjustZoom(0.25) });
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
  if (e.button === 2 && game.practiceMode) {
    e.preventDefault();
    game.handleCanvasClick(e.clientX, e.clientY, { preview: true });
    return;
  }
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  game.handleCanvasClick(e.clientX, e.clientY, { altKey: e.altKey });
});

gameCanvas.addEventListener('contextmenu', (e) => {
  if (game.practiceMode) e.preventDefault();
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
