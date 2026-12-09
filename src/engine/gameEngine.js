/**
 * G0355 – Melody Maze
 * Core Game Engine: rAF loop, beat clock, collision, sequence playback,
 * rhythm validation, dynamic obstacles, scoring, and progression.
 */

import {
  TILE_SIZE,
  TILES,
  SCORING,
  PLAYER_ANIMS,
  GAME_STATES,
  NOTE_DEFS,
  formatNoteLabel,
} from '../core/constants.js';
import { findGridPath } from '../core/pathfinder.js';
import { calculateStarRating } from '../core/state.js';
import { LEVEL_CONFIGS } from '../levels/levelConfigs.js';
import { buildLevelRuntime } from '../levels/mazeBuilder.js';
import { Player } from './player.js';
import { MazeRenderer } from './renderer.js';

export class GameEngine {
  constructor({ canvas, audio, onHudUpdate, onStateChange, onAnnounce }) {
    this.canvas = canvas;
    this.audio = audio;
    this.renderer = new MazeRenderer(canvas);

    this.onHudUpdate = onHudUpdate;
    this.onStateChange = onStateChange;
    this.onAnnounce = onAnnounce;

    this.state = GAME_STATES.MENU;
    this.levelIndex = 0;
    this.level = null;
    this.player = null;

    this.time = 0;
    this.playElapsedSec = 0;
    this.beatPhase = 0;
    this.lastBeatNumber = -1;
    this.currentBpm = 84;

    this.currentStage = 0;
    this.currentStep = 0;
    this.replaysLeft = Infinity;
    this.hintsLeft = Infinity;
    this.hintsUsed = 0;
    this.activeHint = null;
    this.softCluedSteps = new Set();
    this.revealedHintSteps = new Set();
    this.clueHistory = [];
    this.attemptsLeft = 6;
    this.practiceMode = false;
    this.playbackSpeed = 1;
    this.beatSnapAssist = true;
    this.latencyOffsetMs = 0;
    this.reducedMotion = false;
    this.visualHints = true;
    this.notationMode = 'pitch';
    this.canvasZoom = 1;
    this.uiTheme = 'astral';
    this.pendingBeatSnap = null;
    this.lastCheckpointSnapshot = null;
    this.seedValue = 0;
    this.seedLabel = '';
    this.isDailyRun = false;
    this.mistakes = 0;
    this.stageMistakes = 0;
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.rhythmSamples = [];
    this.fragmentsCollected = 0;
    this.tutorialStepIndex = 0;

    this.activePlaybackNote = null;
    this.playbackHighlightTimer = 0;
    this.activePadCooldownKey = null;
    this.holdTonePlayingFor = null;
    this.victoryAnimTimer = 0;
    this.stageTransitionTimer = 0;
    this.stageTransitionTitle = '';
    this.fragmentRadarTarget = null;
    this.clueHistory = [];

    this.particles = [];
    this.floatingTexts = [];
    this.playbackRipples = [];

    this.keys = new Set();
    this.touchDir = { x: 0, y: 0 };
    this.touchRun = false;

    this.rafId = null;
    this.lastFrameTime = performance.now();
    this.hudSyncTimer = 0;
  }

  startLoop() {
    if (this.rafId) return;
    this.lastFrameTime = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;
      this.update(dt);
      if (this.level && this.state !== GAME_STATES.MENU) {
        this.renderer.render(this);
      }
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  stopLoop() {
    if (this.rafId) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  setState(newState, payload = null) {
    this.state = newState;
    this.onStateChange?.(newState, payload);
    this.emitHud();
  }

  startLevel(levelNumber, options = {}) {
    const opts = typeof options === 'number' ? { seed: options } : (options || {});
    const seed = opts.seed ?? Date.now();
    const cfg = LEVEL_CONFIGS.find((l) => l.id === levelNumber) || LEVEL_CONFIGS[0];
    this.levelIndex = LEVEL_CONFIGS.indexOf(cfg);
    this.level = buildLevelRuntime(cfg, seed);
    this.player = new Player(this.level.spawn.x, this.level.spawn.y);

    this.seedValue = seed;
    this.seedLabel = opts.seedLabel || `#${seed}`;
    this.isDailyRun = Boolean(opts.isDaily);
    this.practiceMode = Boolean(opts.practiceMode);
    this.playbackSpeed = opts.playbackSpeed === 0.75 ? 0.75 : 1;
    this.beatSnapAssist = opts.beatSnapAssist !== undefined ? Boolean(opts.beatSnapAssist) : true;
    this.latencyOffsetMs = Number.isFinite(opts.latencyOffsetMs) ? opts.latencyOffsetMs : 0;
    this.reducedMotion = Boolean(opts.reducedMotion);
    this.visualHints = opts.visualHints !== undefined ? Boolean(opts.visualHints) : true;
    this.notationMode = opts.notationMode || 'pitch';
    this.uiTheme = opts.uiTheme || this.uiTheme || 'astral';
    this.setZoom(opts.canvasZoom ?? this.canvasZoom ?? 1);
    this.pendingBeatSnap = null;
    this.lastCheckpointSnapshot = null;

    this.currentStage = 0;
    this.currentStep = 0;
    this.currentBpm = cfg.stages[0].bpm;
    this.replaysLeft = this.practiceMode ? Infinity : cfg.replaysPerStage;
    this.hintsLeft = this.practiceMode ? Infinity : (cfg.hintsPerStage ?? 2);
    this.hintsUsed = 0;
    this.activeHint = null;
    this.softCluedSteps = new Set();
    this.revealedHintSteps = new Set();
    this.clueHistory = [];
    this.attemptsLeft = this.practiceMode ? Infinity : cfg.maxAttempts;
    this.mistakes = 0;
    this.stageMistakes = 0;
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.rhythmSamples = [];
    this.fragmentsCollected = 0;
    this.tutorialStepIndex = 0;
    this.activePlaybackNote = null;
    this.activePadCooldownKey = null;
    this.holdTonePlayingFor = null;
    this.victoryAnimTimer = 0;
    this.stageTransitionTimer = 0;
    this.stageTransitionTitle = '';
    this.fragmentRadarTarget = null;
    this.clueHistory = [];
    this.particles = [];
    this.floatingTexts = [];
    this.playbackRipples = [];
    this.stageTransitionTimer = 1.6;
    this.stageTransitionTitle = `${cfg.stages[0].name} • ${cfg.stages[0].bpm} BPM`;
    this.fragmentRadarTarget = null;
    this.playElapsedSec = 0;
    this.beatPhase = 0;
    this.lastBeatNumber = -1;
    this.renderer.camX = 0;
    this.renderer.camY = 0;

    this.audio.ensureContext();
    this.audio.startAmbience(cfg.theme, this.currentBpm);

    this.setState(GAME_STATES.INTRO, {
      level: cfg,
      seedLabel: this.seedLabel,
      isDaily: this.isDailyRun,
      practiceMode: this.practiceMode,
    });
  }

  setZoom(zoom) {
    this.canvasZoom = Math.max(0.75, Math.min(1.5, Math.round(Number(zoom) * 100) / 100 || 1));
    this.renderer.setZoom(this.canvasZoom);
    this.emitHud();
    return this.canvasZoom;
  }

  adjustZoom(delta) {
    return this.setZoom(this.canvasZoom + delta);
  }

  togglePlaybackSpeed() {
    this.playbackSpeed = this.playbackSpeed === 1 ? 0.75 : 1;
    this.spawnFloatingText(
      this.player?.x ?? 4,
      (this.player?.y ?? 4) - 0.8,
      `Playback ${this.playbackSpeed}×`,
      '#38bdf8'
    );
    this.emitHud();
    return this.playbackSpeed;
  }

  setPracticeMode(enabled) {
    this.practiceMode = Boolean(enabled);
    if (this.level) {
      if (this.practiceMode) {
        this.attemptsLeft = Infinity;
        this.replaysLeft = Infinity;
        this.hintsLeft = Infinity;
      } else {
        this.attemptsLeft = Math.min(this.level.config.maxAttempts, this.attemptsLeft === Infinity ? this.level.config.maxAttempts : this.attemptsLeft);
        this.replaysLeft = this.level.config.replaysPerStage;
        this.hintsLeft = this.level.config.hintsPerStage ?? 2;
      }
      this.emitHud();
    }
  }

  beginStagePlayback(isReplay = false) {
    if (!this.level) return;
    if (isReplay) {
      if (this.replaysLeft <= 0) {
        this.spawnFloatingText(this.player.x, this.player.y - 0.8, 'No Replays Left!', '#fb7185');
        return;
      }
      if (!this.practiceMode && Number.isFinite(this.replaysLeft)) this.replaysLeft--;
    }

    const stageCfg = this.level.config.stages[this.currentStage];
    const seqData = this.level.stageSequences[this.currentStage];
    const playbackBpm = Math.round(stageCfg.bpm * this.playbackSpeed);
    this.currentBpm = stageCfg.bpm;
    this.pendingBeatSnap = null;
    this.player.clearPath();

    this.setState(GAME_STATES.PLAYBACK, {
      stage: stageCfg,
      sequence: seqData,
      isReplay,
      playbackSpeed: this.playbackSpeed,
    });

    this.onAnnounce?.(`Playing melody for ${stageCfg.name} at ${this.playbackSpeed}x speed`);

    this.audio.playSequence(seqData, {
      timbre: this.level.config.timbre,
      bpm: playbackBpm,
      onNoteEvent: (evt) => {
        if (evt.type === 'lead') {
          this.activePlaybackNote = {
            stage: this.currentStage,
            index: evt.index,
            note: evt.step.note,
            rhythm: evt.step.rhythm,
          };
          this.playbackHighlightTimer = (evt.durationMs || 350) / 1000;
          const noteColor = NOTE_DEFS[evt.step.note]?.color || '#38bdf8';
          this.spawnNoteBurst(this.player.x, this.player.y - 0.4, noteColor, 5);
          this.playbackRipples.push({
            kind: 'lead',
            x: this.player.x,
            y: this.player.y,
            color: noteColor,
            life: 0.75,
            maxLife: 0.75,
          });
          if (evt.bassNote) {
            this.playbackRipples.push({
              kind: 'bass',
              x: this.player.x,
              y: this.player.y,
              color: '#818cf8',
              life: 0.85,
              maxLife: 0.85,
            });
          }
          this.emitHud();
        } else if (evt.type === 'echo') {
          this.spawnFloatingText(this.player.x + 0.6, this.player.y - 0.9, 'Echo~', '#c084fc');
          this.playbackRipples.push({
            kind: 'echo',
            x: this.player.x + 0.45,
            y: this.player.y - 0.25,
            color: '#c084fc',
            life: 0.65,
            maxLife: 0.65,
          });
        }
      },
      onComplete: () => {
        this.activePlaybackNote = null;
        if (this.state === GAME_STATES.PLAYBACK) {
          this.setState(GAME_STATES.PLAYING);
          this.onAnnounce?.('Your turn! Navigate the matching musical pathway.');
        }
      },
    });
  }

  togglePause() {
    if (this.state === GAME_STATES.PLAYING) {
      this.setState(GAME_STATES.PAUSED);
    } else if (this.state === GAME_STATES.PAUSED) {
      this.setState(GAME_STATES.PLAYING);
    }
  }

  dismissHint() {
    if (!this.activeHint) return;
    this.activeHint = null;
    this.emitHud();
  }

  requestHint() {
    if (!this.level || this.state !== GAME_STATES.PLAYING) return;
    this.audio.ensureContext();

    const stageCfg = this.level.config.stages[this.currentStage];
    const seq = this.level.stageSequences[this.currentStage];
    const pt = this.player.getTile();
    const stepKey = `${this.currentStage}-${this.currentStep}`;
    const isEscalate = this.currentStep < seq.steps.length && this.softCluedSteps.has(stepKey);

    if (!isEscalate && this.hintsLeft <= 0) {
      this.spawnFloatingText(this.player.x, this.player.y - 0.8, 'No Hints Left This Stage!', '#fb7185');
      this.onAnnounce?.('No hints remaining for this stage.');
      return;
    }

    if (!isEscalate) {
      if (!this.practiceMode && Number.isFinite(this.hintsLeft)) this.hintsLeft--;
      this.hintsUsed++;
    }

    const formatCompass = (tx, ty) => {
      const dx = tx - pt.x;
      const dy = ty - pt.y;
      const parts = [];
      if (dy < -1) parts.push('North');
      else if (dy > 1) parts.push('South');
      if (dx > 1) parts.push('East');
      else if (dx < -1) parts.push('West');
      return parts.length > 0 ? parts.join('-') : 'nearby';
    };

    if (this.currentStep < seq.steps.length) {
      const winPad = this.level.pads.find(
        (p) => p.stage === this.currentStage && p.step === this.currentStep && p.isWinner
      );
      if (winPad) {
        this.audio.playNoteNow(winPad.note, this.level.config.timbre, 0.55, 0.42);
        const prevStep = this.currentStep > 0 ? seq.steps[this.currentStep - 1] : null;
        let contour = '';
        if (prevStep) {
          const prevFreq = NOTE_DEFS[prevStep.note]?.freq || 0;
          const curFreq = NOTE_DEFS[winPad.note]?.freq || 0;
          contour = curFreq > prevFreq ? ' (Higher ↑)' : curFreq < prevFreq ? ' (Lower ↓)' : ' (Same pitch →)';
        }

        const rhythmTip =
          this.level.config.rhythmStrict && winPad.rhythm === 'hold'
            ? ' • Stand & Hold 2 beats (━)'
            : this.level.config.rhythmStrict && winPad.rhythm === 'fast'
              ? ' • Step on fast pulse (⚡)'
              : '';

        const dir = formatCompass(winPad.x, winPad.y);
        const stageTip = stageCfg.clue ? ` Tip: ${stageCfg.clue}` : '';

        if (!isEscalate) {
          // Tier 1: Soft Musical & Directional Clue + Eliminate 1 wrong decoy branch
          this.softCluedSteps.add(stepKey);
          const decoyToEliminate = this.level.pads.find(
            (p) => p.stage === this.currentStage && p.step === this.currentStep && !p.isWinner && !p.eliminatedByClue
          );
          let elimMsg = '';
          if (decoyToEliminate) {
            decoyToEliminate.eliminatedByClue = true;
            const elimLabel = formatNoteLabel(decoyToEliminate.note, this.notationMode, seq.palette);
            elimMsg = ` (${elimLabel} decoy crossed out ✕)`;
          }
          const text = `Soft Clue ${this.currentStep + 1}/${seq.steps.length}: Listen to pitch${contour} — Head ${dir}${rhythmTip}.${elimMsg}${stageTip} (Press H again for exact path)`;
          this.activeHint = {
            tier: 1,
            text,
            targetX: winPad.x,
            targetY: winPad.y,
            path: [],
            timer: 7.0,
            maxTimer: 7.0,
          };
          this.recordClue(this.activeHint);
          this.onAnnounce?.(text);
          this.emitHud();
          return;
        }

        // Tier 2: Exact Note + Full Golden A* Path Reveal
        this.revealedHintSteps.add(stepKey);
        this.spawnNoteBurst(winPad.x + 0.5, winPad.y + 0.5, '#facc15', 10);
        const path = findGridPath(
          this.level.width,
          this.level.height,
          (x, y) => this.isTilePathfindable(x, y),
          pt.x,
          pt.y,
          winPad.x,
          winPad.y
        );
        const noteDisplay = formatNoteLabel(winPad.note, this.notationMode, seq.palette);
        const text = `Exact Clue ${this.currentStep + 1}/${seq.steps.length}: Step on ${winPad.glyph} ${noteDisplay}${contour} (${dir})${rhythmTip}.`;
        this.activeHint = {
          tier: 2,
          text,
          targetX: winPad.x,
          targetY: winPad.y,
          path: path || [],
          timer: 7.5,
          maxTimer: 7.5,
        };
        this.recordClue(this.activeHint);
        this.onAnnounce?.(text);
        this.emitHud();
        return;
      }
    }

    // All sequence notes in this stage solved: point to Conduit, Checkpoint, or Exit
    const pendingConduit = this.level.conduits.find((c) => !c.activated);
    const nextCheckpoint = this.level.checkpoints.find((cp) => !cp.reached && cp.stageIndex > this.currentStage);
    const target = pendingConduit || nextCheckpoint || this.level.exit;
    const label = pendingConduit
      ? `${pendingConduit.label} (✦)`
      : nextCheckpoint
        ? 'Checkpoint Fountain (✦)'
        : 'Exit Harmony Crystal';

    const dir = formatCompass(target.x, target.y);
    const path = findGridPath(
      this.level.width,
      this.level.height,
      (x, y) => this.isTilePathfindable(x, y),
      pt.x,
      pt.y,
      target.x,
      target.y
    );

    const text = `Stage Clue: Head ${dir} to reach the ${label}!`;
    this.activeHint = {
      text,
      targetX: target.x,
      targetY: target.y,
      path: path || [],
      timer: 6.5,
      maxTimer: 6.5,
    };
    this.recordClue(this.activeHint);
    this.audio.playFragmentPickup();
    this.spawnNoteBurst(target.x + 0.5, target.y + 0.5, '#facc15', 10);
    this.onAnnounce?.(text);
    this.emitHud();
  }

  /** Store generated clue in stage history for free re-reading later. */
  recordClue(clue) {
    if (!clue?.text) return;
    const latest = this.clueHistory[this.clueHistory.length - 1];
    if (latest?.text === clue.text) return;
    this.clueHistory.push({
      tier: clue.tier || 1,
      text: clue.text,
      targetX: clue.targetX,
      targetY: clue.targetY,
      path: clue.path || [],
    });
  }

  /** Re-open the most recent clue from this stage without spending a Hint. */
  recallLastClue() {
    if (!this.level || this.state !== GAME_STATES.PLAYING) return false;
    if (this.clueHistory.length === 0) {
      this.spawnFloatingText(this.player.x, this.player.y - 0.8, 'No clues unlocked yet (Press H)', '#94a3b8');
      this.onAnnounce?.('No clues unlocked in this stage yet. Press H for a hint.');
      return false;
    }
    const last = this.clueHistory[this.clueHistory.length - 1];
    this.activeHint = {
      ...last,
      timer: 6.5,
      maxTimer: 6.5,
    };
    this.onAnnounce?.(`Re-opened last clue: ${last.text}`);
    this.emitHud();
    return true;
  }

  triggerFragmentRadar() {
    if (!this.level || this.state !== GAME_STATES.PLAYING) return;
    this.audio.ensureContext();
    const uncollected = this.level.fragments.filter((f) => !f.collected);
    if (uncollected.length === 0) {
      this.spawnFloatingText(this.player.x, this.player.y - 0.8, 'All Fragments Collected! ✦', '#34d399');
      this.onAnnounce?.('All sound fragments in this realm have already been collected.');
      return;
    }

    let nearest = uncollected[0];
    let bestDist = Infinity;
    for (const f of uncollected) {
      const d = Math.hypot(f.x + 0.5 - this.player.x, f.y + 0.5 - this.player.y);
      if (d < bestDist) {
        bestDist = d;
        nearest = f;
      }
    }

    const dx = nearest.x + 0.5 - this.player.x;
    const dy = nearest.y + 0.5 - this.player.y;
    const dirs = [];
    if (dy < -0.8) dirs.push('North');
    else if (dy > 0.8) dirs.push('South');
    if (dx > 0.8) dirs.push('East');
    else if (dx < -0.8) dirs.push('West');
    const dirLabel = dirs.length > 0 ? dirs.join('-') : 'Nearby';
    const tileDist = Math.max(1, Math.round(bestDist));

    this.fragmentRadarTarget = {
      x: nearest.x,
      y: nearest.y,
      timer: 4.5,
      maxTimer: 4.5,
    };
    this.audio.playNoteNow('A5', 'bell', 0.25, 0.24);
    this.spawnFloatingText(this.player.x, this.player.y - 0.85, `♪ Fragment ${tileDist}t ${dirLabel}`, '#facc15');
    this.onAnnounce?.(`Fragment radar ping: ${tileDist} tiles ${dirLabel}.`);
  }

  triggerResonateAction() {
    if (!this.level || this.state !== GAME_STATES.PLAYING) return;
    const t = this.player.getTile();
    const pad = this.level.padLookup.get(`${t.x},${t.y}`);
    if (pad && !pad.solved) {
      this.activePadCooldownKey = null;
      this.evaluatePadStep(pad, true);
    } else {
      // Visual pulse feedback around Explorer
      this.player.triggerAnim(PLAYER_ANIMS.SELECT, 0.35);
      this.spawnNoteBurst(this.player.x, this.player.y, '#38bdf8', 6);
    }
  }

  handleCanvasClick(clientX, clientY, options = {}) {
    if (!this.level || this.state !== GAME_STATES.PLAYING) return;
    this.audio.ensureContext();
    const tile = this.renderer.screenToWorldTile(clientX, clientY);
    if (tile.x < 0 || tile.y < 0 || tile.x >= this.level.width || tile.y >= this.level.height) return;

    const clickedPad = this.level.padLookup.get(`${tile.x},${tile.y}`);
    if ((options.preview || (options.altKey && this.practiceMode)) && clickedPad) {
      this.audio.playNoteNow(clickedPad.note, this.level.config.timbre, 0.5, 0.36);
      this.spawnNoteBurst(clickedPad.x + 0.5, clickedPad.y + 0.5, clickedPad.color, 6);
      this.spawnFloatingText(clickedPad.x + 0.5, clickedPad.y + 0.2, `Preview ${clickedPad.label}`, clickedPad.color);
      return;
    }

    this.pendingBeatSnap = null;
    const pt = this.player.getTile();
    if (tile.x === pt.x && tile.y === pt.y) {
      this.triggerResonateAction();
      return;
    }

    const path = findGridPath(
      this.level.width,
      this.level.height,
      (x, y) => this.isTilePathfindable(x, y),
      pt.x,
      pt.y,
      tile.x,
      tile.y
    );

    if (path && path.length > 0) {
      // Beat-Snap Assist: when clicking an unsolved Note Pad in strict rhythm levels,
      // stop 1 tile before the pad and step onto it automatically on the next beat!
      if (
        this.beatSnapAssist &&
        this.level.config.rhythmStrict &&
        clickedPad &&
        !clickedPad.solved &&
        clickedPad.rhythm !== 'hold'
      ) {
        const approach = path.slice(0, -1);
        this.player.setPath(approach);
        this.pendingBeatSnap = { pad: clickedPad, announced: false };
      } else {
        this.player.setPath(path);
      }
    } else {
      this.spawnFloatingText(tile.x + 0.5, tile.y + 0.3, 'Blocked', '#94a3b8');
    }
  }

  isTilePathfindable(x, y) {
    const t = this.level.grid[y][x];
    if (t === TILES.WALL) return false;
    if (t === TILES.GATE) {
      const g = this.findGateAt(x, y);
      return Boolean(g && g.open);
    }
    if (t === TILES.VOID) {
      // Allow clicking across platform chasms if platform is currently near or part of path
      return this.level.platforms.some(
        (p) =>
          y >= Math.min(p.startY, p.endY) &&
          y <= Math.max(p.startY, p.endY) &&
          x >= Math.min(p.startX, p.endX) &&
          x <= Math.max(p.startX, p.endX)
      );
    }
    return true;
  }

  findGateAt(x, y) {
    const g = this.level.gateLookup.get(`${x},${y}`);
    if (g) return g;
    return this.level.timedGates.find((tg) => tg.gateX === x && tg.gateY === y) || null;
  }

  canPlayerOccupy(wx, wy, radius) {
    const minX = Math.floor(wx - radius);
    const maxX = Math.floor(wx + radius);
    const minY = Math.floor(wy - radius);
    const maxY = Math.floor(wy + radius);

    for (let ty = minY; ty <= maxY; ty++) {
      for (let tx = minX; tx <= maxX; tx++) {
        if (tx < 0 || ty < 0 || tx >= this.level.width || ty >= this.level.height) return false;
        const t = this.level.grid[ty][tx];
        if (t === TILES.WALL) return false;

        if (t === TILES.GATE) {
          const g = this.findGateAt(tx, ty);
          if (!g || !g.open) return false;
        }

        if (t === TILES.TEMP_BRIDGE) {
          const b = this.level.bridges.find((br) => br.x === tx && br.y === ty);
          if (!b || !b.solid) return false;
        }

        if (t === TILES.VOID) {
          // Only walkable if standing over a moving platform
          const onPlat = this.level.platforms.some(
            (p) => Math.abs(wx - (p.x + 0.5)) < 0.72 && Math.abs(wy - (p.y + 0.5)) < 0.72
          );
          if (!onPlat) return false;
        }

        // Moving barriers block when closed
        const blockedByBarrier = this.level.barriers.some(
          (b) => b.closed && b.x === tx && b.y === ty
        );
        if (blockedByBarrier) return false;
      }
    }
    return true;
  }

  update(dt) {
    this.time += dt;

    if (this.playbackHighlightTimer > 0) {
      this.playbackHighlightTimer = Math.max(0, this.playbackHighlightTimer - dt);
      if (this.playbackHighlightTimer === 0) this.activePlaybackNote = null;
    }

    if (this.stageTransitionTimer > 0) {
      this.stageTransitionTimer = Math.max(0, this.stageTransitionTimer - dt);
    }

    if (this.fragmentRadarTarget) {
      this.fragmentRadarTarget.timer = Math.max(0, this.fragmentRadarTarget.timer - dt);
      if (this.fragmentRadarTarget.timer === 0) {
        this.fragmentRadarTarget = null;
      }
    }

    if (this.activeHint && this.state === GAME_STATES.PLAYING) {
      this.activeHint.timer = Math.max(0, this.activeHint.timer - dt);
      if (this.activeHint.timer === 0) {
        this.activeHint = null;
        const nextStageCfg = this.level.config.stages[cp.stageIndex];
        this.stageTransitionTimer = 1.8;
        this.stageTransitionTitle = `${nextStageCfg.name} • ${nextStageCfg.bpm} BPM`;
        this.emitHud();
      }
    }

    // Update particles & floating texts even during victory/clear
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 0.75 * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
    for (let i = this.playbackRipples.length - 1; i >= 0; i--) {
      this.playbackRipples[i].life -= dt;
      if (this.playbackRipples[i].life <= 0) this.playbackRipples.splice(i, 1);
    }

    if (!this.level) return;

    // Victory celebration choreography for Level 4
    if (this.victoryAnimTimer > 0) {
      this.victoryAnimTimer -= dt;
      if (Math.random() < 0.35) {
        const colors = ['#facc15', '#22d3ee', '#ec4899', '#a855f7'];
        this.spawnNoteBurst(
          this.level.exit.x + 0.5 + (Math.random() - 0.5) * 4,
          this.level.exit.y + 0.5 + (Math.random() - 0.5) * 4,
          colors[Math.floor(Math.random() * colors.length)],
          2
        );
      }
      if (this.victoryAnimTimer <= 0) {
        this.victoryAnimTimer = 0;
    this.stageTransitionTimer = 0;
    this.stageTransitionTitle = '';
    this.fragmentRadarTarget = null;
    this.clueHistory = [];
        this.finishLevelCompletion(true);
      }
      return;
    }

    if (this.state !== GAME_STATES.PLAYING && this.state !== GAME_STATES.PLAYBACK) {
      return;
    }

    this.playElapsedSec += dt;

    // Beat clock update (with user audio latency calibration offset)
    const beatsPerSec = this.currentBpm / 60;
    const calibratedTime = Math.max(0, this.time - (this.latencyOffsetMs || 0) / 1000);
    const totalBeats = calibratedTime * beatsPerSec;
    this.beatPhase = totalBeats % 1;
    const beatNum = Math.floor(totalBeats);
    if (beatNum !== this.lastBeatNumber) {
      this.lastBeatNumber = beatNum;
      if (this.state === GAME_STATES.PLAYING && this.level.config.rhythmStrict) {
        this.audio.playBeatTick(beatNum % 4 === 0);
      }
    }

    // Update dynamic obstacles & platforms
    this.updateWorldMechanics(dt, totalBeats);

    if (this.state === GAME_STATES.PLAYING) {
      const inputDir = this.getInputDirection();
      if (Math.abs(inputDir.x) > 0.05 || Math.abs(inputDir.y) > 0.05) {
        this.pendingBeatSnap = null;
      }

      if (this.pendingBeatSnap && this.player.pathQueue.length === 0) {
        const { pad } = this.pendingBeatSnap;
        const beatDist =
          pad.rhythm === 'fast'
            ? Math.min((this.beatPhase * 2) % 1, 1 - ((this.beatPhase * 2) % 1)) * 0.5
            : Math.min(this.beatPhase, 1 - this.beatPhase);
        if (!this.pendingBeatSnap.announced) {
          this.pendingBeatSnap.announced = true;
          this.spawnFloatingText(pad.x + 0.5, pad.y + 0.15, 'Snapping to Beat...', '#22d3ee');
        }
        if (beatDist <= 0.14) {
          this.player.setPath([{ x: pad.x, y: pad.y }]);
          this.pendingBeatSnap = null;
        }
      }

      const wantRun = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchRun;
      this.player.update(dt, inputDir, wantRun, (x, y, r) => this.canPlayerOccupy(x, y, r));
      this.checkWorldInteractions(dt);
    }

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.08) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  getInputDirection() {
    let x = this.touchDir.x;
    let y = this.touchDir.y;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    return { x, y };
  }

  updateWorldMechanics(dt, totalBeats) {
    // 1. Moving Barriers
    for (const b of this.level.barriers) {
      const cycle = ((totalBeats / b.periodBeats) + b.phase) % 1;
      const shouldClose = cycle < b.closedRatio;
      b.closed = shouldClose;
      const target = shouldClose ? 1 : 0;
      b.progress += (target - b.progress) * Math.min(1, dt * 10);

      // Push player gently out if barrier closes on them
      if (b.closed) {
        const pt = this.player.getTile();
        if (pt.x === b.x && pt.y === b.y) {
          this.player.setPositionTile(this.player.safeTile.x, this.player.safeTile.y);
          this.damagePlayer('Barrier Impact!', true);
        }
      }
    }

    // 2. Temporary Beat Bridges
    for (const br of this.level.bridges) {
      const cycle = ((totalBeats / br.periodBeats) + br.phase) % 1;
      br.solid = cycle < br.onRatio;
      br.warning = br.solid && cycle > br.onRatio - 0.18;

      if (!br.solid) {
        const pt = this.player.getTile();
        if (pt.x === br.x && pt.y === br.y) {
          this.player.setPositionTile(this.player.safeTile.x, this.player.safeTile.y);
          this.damagePlayer('Bridge Phased Out!', true);
        }
      }
    }

    // 3. Moving Platforms
    for (const p of this.level.platforms) {
      p.prevX = p.x;
      p.prevY = p.y;
      const cycle = ((totalBeats / p.periodBeats) + p.phase) % 1;
      const pingPong = 0.5 - 0.5 * Math.cos(cycle * Math.PI * 2);
      p.x = p.startX + (p.endX - p.startX) * pingPong;
      p.y = p.startY + (p.endY - p.startY) * pingPong;

      const dx = p.x - p.prevX;
      const dy = p.y - p.prevY;
      if (Math.abs(this.player.x - (p.prevX + 0.5)) < 0.72 && Math.abs(this.player.y - (p.prevY + 0.5)) < 0.72) {
        this.player.x += dx;
        this.player.y += dy;
      }
    }

    // 4. Rotating Wave Hazards (pulse on beat 0 & 2)
    for (const w of this.level.waveHazards) {
      const cycle = ((totalBeats / w.periodBeats) + w.phase) % 1;
      w.active = cycle < 0.22;
      w.pulseScale = w.active ? cycle / 0.22 : 0;

      if (w.active && this.player.invulnTimer <= 0) {
        const dist = Math.hypot(this.player.x - (w.x + 0.5), this.player.y - (w.y + 0.5));
        if (dist <= w.radius * w.pulseScale + 0.18) {
          this.damagePlayer('Sonic Wave Hit!', false);
        }
      }
    }

    // 5. Timed Musical Gates
    for (const tg of this.level.timedGates) {
      if (tg.open) {
        tg.remainingSec = Math.max(0, tg.remainingSec - dt);
        if (tg.remainingSec === 0) {
          tg.open = false;
          this.audio.playIncorrect();
          this.spawnFloatingText(tg.gateX + 0.5, tg.gateY + 0.3, 'Timed Gate Closed!', '#fb7185');
        }
      }
    }

    // 6. Decay wrongFlash on Note Pads
    for (const pad of this.level.pads) {
      if (pad.wrongFlash > 0) pad.wrongFlash = Math.max(0, pad.wrongFlash - dt);
    }
  }

  checkWorldInteractions(dt) {
    const pt = this.player.getTile();
    const tileType = this.level.grid[pt.y]?.[pt.x];

    // Record safe respawn tile on normal floor / checkpoint / solved pad
    if (tileType === TILES.FLOOR || tileType === TILES.CHECKPOINT || tileType === TILES.SPAWN) {
      this.player.safeTile = { x: pt.x, y: pt.y };
    }

    // Timed Gate Switch activation
    for (const tg of this.level.timedGates) {
      if (pt.x === tg.switchX && pt.y === tg.switchY) {
        if (!tg.open || tg.remainingSec < tg.durationSec - 1.5) {
          tg.open = true;
          tg.remainingSec = tg.durationSec;
          this.audio.playGateUnlock();
          this.spawnFloatingText(tg.gateX + 0.5, tg.gateY + 0.2, `Gate Open ${tg.durationSec}s!`, '#2dd4bf');
        }
      }
    }

    // Sound Fragment collection
    for (const f of this.level.fragments) {
      if (!f.collected && Math.hypot(this.player.x - (f.x + 0.5), this.player.y - (f.y + 0.5)) < 0.58) {
        f.collected = true;
        this.fragmentsCollected++;
        this.score += SCORING.FRAGMENT_PICKUP;
        this.audio.playFragmentPickup();
        this.spawnNoteBurst(f.x + 0.5, f.y + 0.5, '#fde047', 10);
        this.spawnFloatingText(f.x + 0.5, f.y + 0.2, `+${SCORING.FRAGMENT_PICKUP} Fragment`, '#fde047');
      }
    }

    // Harmonic Conduit activation
    for (const c of this.level.conduits) {
      if (!c.activated && pt.x === c.x && pt.y === c.y) {
        c.activated = true;
        this.score += SCORING.CONDUIT_ACTIVATE;
        this.audio.playConduitActivate();
        this.spawnNoteBurst(c.x + 0.5, c.y + 0.5, '#34d399', 14);
        this.spawnFloatingText(c.x + 0.5, c.y + 0.2, `${c.label} Powered!`, '#34d399');
        this.tryUnlockConduitGates();
      }
    }

    // Checkpoint Fountain -> triggers next Stage
    for (const cp of this.level.checkpoints) {
      if (!cp.reached && pt.x === cp.x && pt.y === cp.y) {
        cp.reached = true;
        this.player.safeTile = { x: cp.x, y: cp.y };
        this.currentStage = cp.stageIndex;
        this.currentStep = 0;
        this.stageMistakes = 0;
        this.replaysLeft = this.practiceMode ? Infinity : this.level.config.replaysPerStage;
        this.hintsLeft = this.practiceMode ? Infinity : (this.level.config.hintsPerStage ?? 2);
        this.activeHint = null;
        this.clueHistory = [];
        const nextStageCfg = this.level.config.stages[cp.stageIndex];
        this.stageTransitionTimer = 1.8;
        this.stageTransitionTitle = `${nextStageCfg.name} • ${nextStageCfg.bpm} BPM`;
        this.lastCheckpointSnapshot = {
          stageIndex: cp.stageIndex,
          x: cp.x,
          y: cp.y,
          score: this.score,
          mistakes: this.mistakes,
          maxCombo: this.maxCombo,
          fragmentsCollected: this.fragmentsCollected,
          rhythmSamples: [...this.rhythmSamples],
          solvedPadIds: this.level.pads.filter((p) => p.solved).map((p) => p.id),
          openGateIds: this.level.gates.filter((g) => g.open).map((g) => g.id),
          activatedConduitIds: this.level.conduits.filter((c) => c.activated).map((c) => c.id),
          collectedFragmentIds: this.level.fragments.filter((f) => f.collected).map((f) => f.id),
          reachedCheckpointStages: this.level.checkpoints.filter((c) => c.reached).map((c) => c.stageIndex),
        };
        this.spawnNoteBurst(cp.x + 0.5, cp.y + 0.5, '#38bdf8', 14);
        this.spawnFloatingText(cp.x + 0.5, cp.y + 0.2, 'Checkpoint! New Melody', '#38bdf8');
        this.beginStagePlayback(false);
        return;
      }
    }

    // Note Pad interaction
    const padKey = `${pt.x},${pt.y}`;
    const pad = this.level.padLookup.get(padKey);

    if (pad && !pad.solved) {
      // Handle Hold note charging if currently active
      if (pad.isWinner && pad.stage === this.currentStage && pad.step === this.currentStep && pad.rhythm === 'hold' && this.level.config.rhythmStrict) {
        if (this.holdTonePlayingFor !== pad.id) {
          this.holdTonePlayingFor = pad.id;
          this.audio.playCorrectNote(pad.note, this.level.config.timbre, 'hold');
        }
        pad.holdProgress = Math.min(1, pad.holdProgress + dt / 0.62);
        if (pad.holdProgress >= 1) {
          this.holdTonePlayingFor = null;
          this.completeCorrectPad(pad, 'perfect');
        }
      } else if (this.activePadCooldownKey !== padKey) {
        this.activePadCooldownKey = padKey;
        this.evaluatePadStep(pad, false);
      }
    } else {
      this.activePadCooldownKey = null;
      this.holdTonePlayingFor = null;
      for (const p of this.level.pads) {
        if (p.holdProgress > 0 && !p.solved) p.holdProgress = 0;
      }
    }

    // Exit / Central Harmony Crystal reached!
    if (pt.x === this.level.exit.x && pt.y === this.level.exit.y) {
      const allGatesSolved = this.level.gates.every((g) => g.open);
      if (allGatesSolved) {
        this.onReachExit();
      }
    }
  }

  evaluatePadStep(pad, manualTrigger) {
    if (pad.stage !== this.currentStage || pad.step !== this.currentStep) {
      // Decoy or future pad stepped prematurely
      if (!pad.isWinner) {
        this.handleWrongPad(pad);
      }
      return;
    }

    if (!pad.isWinner) {
      this.handleWrongPad(pad);
      return;
    }

    // Winning note! Check rhythm timing in strict levels (or bonus in relaxed levels)
    const strict = this.level.config.rhythmStrict;
    if (pad.rhythm === 'hold' && strict) {
      // Hold pads lock in once held for 0.62s in checkWorldInteractions
      return;
    }

    let beatDist;
    if (pad.rhythm === 'fast') {
      const subPhase = (this.beatPhase * 2) % 1;
      beatDist = Math.min(subPhase, 1 - subPhase) * 0.5;
    } else {
      beatDist = Math.min(this.beatPhase, 1 - this.beatPhase);
    }

    if (strict && !manualTrigger && beatDist > 0.34) {
      // Gentle rhythm nudge without full heart loss!
      pad.wrongFlash = 0.32;
      this.combo = 0;
      this.rhythmSamples.push(0.45);
      this.audio.playBeatTick(false);
      this.spawnFloatingText(pad.x + 0.5, pad.y + 0.2, 'Off-Beat! Tap Space on Pulse', '#fbbf24');
      this.emitHud();
      return;
    }

    const timingQuality = beatDist <= 0.18 ? 'perfect' : 'good';
    this.completeCorrectPad(pad, timingQuality);
  }

  completeCorrectPad(pad, timingQuality) {
    pad.solved = true;
    pad.holdProgress = 0;
    this.activeHint = null;
    this.player.triggerAnim(PLAYER_ANIMS.SELECT, 0.45);
    this.audio.playCorrectNote(pad.note, this.level.config.timbre, timingQuality);

    this.combo++;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;

    const accuracyScore = timingQuality === 'perfect' ? 1.0 : 0.8;
    this.rhythmSamples.push(accuracyScore);

    const mult = 1 + Math.min(4, Math.floor((this.combo - 1) / 2)) * 0.25;
    const rhythmBonus = timingQuality === 'perfect' ? SCORING.RHYTHM_PERFECT : SCORING.RHYTHM_GOOD;
    const pts = Math.round((SCORING.CORRECT_NOTE + rhythmBonus) * mult);
    this.score += pts;

    this.spawnNoteBurst(pad.x + 0.5, pad.y + 0.5, pad.color, 12);
    this.spawnFloatingText(
      pad.x + 0.5,
      pad.y + 0.15,
      `${timingQuality === 'perfect' ? 'PERFECT' : 'GOOD'} ${pad.label} +${pts}`,
      pad.color
    );

    // Unlock corresponding gate (if conduits satisfied)
    const gate = this.level.gates.find((g) => g.stage === pad.stage && g.step === pad.step);
    if (gate) {
      if (gate.requiresConduits && !this.level.conduits.every((c) => c.activated)) {
        gate.pendingConduits = true;
        this.spawnFloatingText(gate.x + 0.5, gate.y + 0.2, 'Power Conduits (✦) First!', '#f59e0b');
      } else {
        gate.open = true;
        this.audio.playGateUnlock();
        this.spawnNoteBurst(gate.x + 0.5, gate.y + 0.5, '#34d399', 10);
      }
    }

    this.currentStep++;
    const stageLen = this.level.config.stages[this.currentStage].sequenceLength;
    if (this.currentStep >= stageLen) {
      if (this.stageMistakes === 0) {
        this.score += SCORING.STAGE_NO_MISTAKE_BONUS;
        this.spawnFloatingText(this.player.x, this.player.y - 0.8, `Flawless Stage! +${SCORING.STAGE_NO_MISTAKE_BONUS}`, '#facc15');
      }
      this.audio.playStageClear();
      this.player.triggerAnim(PLAYER_ANIMS.CELEBRATE, 0.75);
      this.onAnnounce?.(`Stage complete! Proceed forward.`);
    }

    this.emitHud();
  }

  tryUnlockConduitGates() {
    if (!this.level.conduits.every((c) => c.activated)) return;
    for (const g of this.level.gates) {
      if (g.pendingConduits && !g.open) {
        g.open = true;
        g.pendingConduits = false;
        this.audio.playGateUnlock();
        this.spawnNoteBurst(g.x + 0.5, g.y + 0.5, '#facc15', 16);
        this.spawnFloatingText(g.x + 0.5, g.y + 0.2, 'Final Gate Unlocked!', '#facc15');
      }
    }
  }

  handleWrongPad(pad) {
    pad.wrongFlash = 0.55;
    if (pad.stage === this.currentStage && pad.step === this.currentStep && !pad.isWinner) {
      pad.eliminatedByClue = true;
    }
    this.rhythmSamples.push(0);

    const seq = this.level.stageSequences[this.currentStage];
    const expectedNote = seq?.steps?.[this.currentStep]?.note;
    const pickedFreq = NOTE_DEFS[pad.note]?.freq || 0;
    const expectedFreq = NOTE_DEFS[expectedNote]?.freq || 0;
    let coachTip = `Wrong Note (${pad.label})!`;
    if (pickedFreq > 0 && expectedFreq > 0 && pad.note !== expectedNote) {
      coachTip = pickedFreq < expectedFreq
        ? `${pad.label} Too Low! Listen Higher ↑`
        : `${pad.label} Too High! Listen Lower ↓`;
    } else if (pad.stage !== this.currentStage || pad.step !== this.currentStep) {
      coachTip = `${pad.label} — Out of Order!`;
    }

    this.damagePlayer(coachTip, true);
    this.audio.playIncorrect();
    if (this.level.config.stages[this.currentStage].enableEcho) {
      this.audio.playEchoWarning(pad.note);
    }
  }

  damagePlayer(label, pushToSafe) {
    if (this.player.invulnTimer > 0 && !pushToSafe) return;

    this.mistakes++;
    this.stageMistakes++;
    this.combo = 0;
    if (!this.practiceMode && Number.isFinite(this.attemptsLeft)) {
      this.attemptsLeft = Math.max(0, this.attemptsLeft - 1);
    }
    this.player.invulnTimer = 1.0;
    this.player.triggerAnim(PLAYER_ANIMS.ERROR, 0.5);
    if (!this.reducedMotion) {
      this.renderer.triggerShake(7, 0.28);
    }

    if (pushToSafe) {
      this.pendingBeatSnap = null;
      this.player.clearPath();
      this.player.setPositionTile(this.player.safeTile.x, this.player.safeTile.y);
    }

    const attemptsText = Number.isFinite(this.attemptsLeft) ? this.attemptsLeft : 'Unlimited';
    this.spawnFloatingText(this.player.x, this.player.y - 0.6, label, '#fb7185');
    this.onAnnounce?.(`${label} Remaining attempts: ${attemptsText}`);

    if (!this.practiceMode && this.attemptsLeft <= 0) {
      this.audio.stopAmbience();
      const cpStageName = this.lastCheckpointSnapshot
        ? this.level.config.stages[this.lastCheckpointSnapshot.stageIndex]?.name
        : null;
      this.setState(GAME_STATES.GAME_OVER, {
        level: this.level.config,
        score: this.score,
        mistakes: this.mistakes,
        seedLabel: this.seedLabel,
        canRetryCheckpoint: Boolean(this.lastCheckpointSnapshot),
        checkpointStageName: cpStageName,
      });
    } else {
      this.emitHud();
    }
  }

  retryFromCheckpoint() {
    if (!this.level || !this.lastCheckpointSnapshot) return false;
    const snap = this.lastCheckpointSnapshot;
    const solvedSet = new Set(snap.solvedPadIds);
    const gateSet = new Set(snap.openGateIds);
    const conduitSet = new Set(snap.activatedConduitIds);
    const fragSet = new Set(snap.collectedFragmentIds);
    const cpSet = new Set(snap.reachedCheckpointStages);

    for (const pad of this.level.pads) {
      pad.solved = solvedSet.has(pad.id);
      pad.wrongFlash = 0;
      pad.holdProgress = 0;
    }
    for (const gate of this.level.gates) {
      gate.open = gateSet.has(gate.id);
      gate.pendingConduits = false;
    }
    for (const tg of this.level.timedGates) {
      tg.open = false;
      tg.remainingSec = 0;
    }
    for (const c of this.level.conduits) {
      c.activated = conduitSet.has(c.id);
    }
    for (const f of this.level.fragments) {
      f.collected = fragSet.has(f.id);
    }
    for (const cp of this.level.checkpoints) {
      cp.reached = cpSet.has(cp.stageIndex);
    }

    this.currentStage = snap.stageIndex;
    this.currentStep = 0;
    this.stageMistakes = 0;
    this.combo = 0;
    this.score = Math.max(0, snap.score - 150);
    this.fragmentsCollected = snap.fragmentsCollected;
    this.rhythmSamples = [...snap.rhythmSamples];
    this.attemptsLeft = this.practiceMode ? Infinity : Math.max(2, Math.ceil(this.level.config.maxAttempts / 2));
    this.replaysLeft = this.practiceMode ? Infinity : this.level.config.replaysPerStage;
    this.hintsLeft = this.practiceMode ? Infinity : (this.level.config.hintsPerStage ?? 2);
    this.activeHint = null;
    this.pendingBeatSnap = null;
    this.activePadCooldownKey = null;

    this.player.setPositionTile(snap.x, snap.y);
    const stageCfg = this.level.config.stages[this.currentStage];
    this.currentBpm = stageCfg.bpm;
    this.audio.ensureContext();
    this.audio.startAmbience(this.level.config.theme, this.currentBpm);
    this.beginStagePlayback(false);
    return true;
  }

  onReachExit() {
    this.player.clearPath();
    this.audio.stopAmbience();

    if (this.level.config.id === 4) {
      // Spectacular Level 4 Harmonia Restoration Victory Sequence!
      this.player.anim = PLAYER_ANIMS.VICTORY;
      this.victoryAnimTimer = 3.2;
      this.audio.playVictoryFanfare();
      this.spawnFloatingText(this.level.exit.x + 0.5, this.level.exit.y - 0.5, 'HARMONIA RESTORED!', '#facc15');
      return;
    }

    this.audio.playLevelComplete();
    this.finishLevelCompletion(false);
  }

  finishLevelCompletion(isFinalVictory) {
    const attemptBonus = Number.isFinite(this.attemptsLeft)
      ? this.attemptsLeft * SCORING.ATTEMPT_REMAINING_BONUS
      : 0;
    this.score += SCORING.LEVEL_COMPLETE_BASE + attemptBonus;

    const accuracy = this.getRhythmAccuracy();
    const stars = calculateStarRating({
      accuracy,
      mistakes: this.mistakes,
      fragmentsCollected: this.fragmentsCollected,
      totalFragments: this.level.fragments.length,
    });

    const summary = {
      level: this.level.config,
      score: this.score,
      stars,
      accuracy,
      mistakes: this.mistakes,
      hintsUsed: this.hintsUsed,
      elapsedSec: Math.round(this.playElapsedSec),
      maxCombo: this.maxCombo,
      fragmentsCollected: this.fragmentsCollected,
      totalFragments: this.level.fragments.length,
      attemptBonus,
      practiceMode: this.practiceMode,
      seedLabel: this.seedLabel,
      isDaily: this.isDailyRun,
      restoredMelody: this.level.stageSequences[0] || null,
    };

    this.setState(isFinalVictory ? GAME_STATES.VICTORY : GAME_STATES.LEVEL_COMPLETE, summary);
  }

  getRhythmAccuracy() {
    if (this.rhythmSamples.length === 0) return 100;
    const sum = this.rhythmSamples.reduce((a, b) => a + b, 0);
    return Math.round((sum / this.rhythmSamples.length) * 100);
  }

  spawnNoteBurst(x, y, color, count = 8) {
    const glyphs = ['♩', '♪', '♫', '✦'];
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 0.8 + Math.random() * 2.0;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.65 + Math.random() * 0.35,
        maxLife: 1.0,
        color,
        glyph: i % 2 === 0 ? glyphs[i % glyphs.length] : null,
        size: 13,
      });
    }
  }

  spawnFloatingText(x, y, text, color = '#facc15') {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 1.35,
      maxLife: 1.35,
    });
  }

  emitHud() {
    if (!this.level) return;
    const stageCfg = this.level.config.stages[this.currentStage];
    const seq = this.level.stageSequences[this.currentStage];
    this.onHudUpdate?.({
      state: this.state,
      level: this.level.config,
      stageIndex: this.currentStage,
      totalStages: this.level.config.stages.length,
      stageName: stageCfg.name,
      bpm: this.currentBpm,
      sequence: seq,
      currentStep: this.currentStep,
      activePlaybackNote: this.activePlaybackNote,
      mistakes: this.mistakes,
      attemptsLeft: this.attemptsLeft,
      maxAttempts: this.level.config.maxAttempts,
      replaysLeft: this.replaysLeft,
      hintsLeft: this.hintsLeft,
      activeHint: this.activeHint,
      hasClueHistory: this.clueHistory.length > 0,
      revealedHintSteps: this.revealedHintSteps,
      playbackSpeed: this.playbackSpeed,
      practiceMode: this.practiceMode,
      beatSnapAssist: this.beatSnapAssist,
      reducedMotion: this.reducedMotion,
      visualHints: this.visualHints,
      notationMode: this.notationMode,
      canvasZoom: this.canvasZoom,
      uiTheme: this.uiTheme,
      pendingBeatSnap: this.pendingBeatSnap,
      seedLabel: this.seedLabel,
      isDaily: this.isDailyRun,
      score: this.score,
      combo: this.combo,
      accuracy: this.getRhythmAccuracy(),
      fragmentsCollected: this.fragmentsCollected,
      totalFragments: this.level.fragments.length,
      gatesOpened: this.level.gates.filter((g) => g.open).length,
      totalGates: this.level.gates.length,
      conduitsDone: this.level.conduits.filter((c) => c.activated).length,
      totalConduits: this.level.conduits.length,
      beatPhase: this.beatPhase,
    });
  }
}
