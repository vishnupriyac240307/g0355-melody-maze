/**
 * End-to-End Gameplay & Feature Verification Suite for G0355 – Melody Maze.
 * Tests:
 *  1. Notation formatting (pitch, solfege, scale degree)
 *  2. Time formatting & default state integrity
 *  3. Full Player A* path-walkthrough simulation from Spawn -> Checkpoints -> Conduits -> Exit
 *     across all 4 levels!
 */

import assert from 'node:assert/strict';
import { TILES, GAME_STATES, formatNoteLabel } from '../src/core/constants.js';
import { UI_THEMES, getThemeConfig } from '../src/core/themes.js';
import { findGridPath } from '../src/core/pathfinder.js';
import { createDefaultSettings, createDefaultProgress, formatDuration } from '../src/core/state.js';
import { LEVEL_CONFIGS } from '../src/levels/levelConfigs.js';
import { buildLevelRuntime } from '../src/levels/mazeBuilder.js';
import { Player } from '../src/engine/player.js';
import { GameEngine } from '../src/engine/gameEngine.js';

function testNotationAndState() {
  const palette = ['C4', 'D4', 'E4', 'G4'];
  assert.equal(formatNoteLabel('C4', 'pitch', palette), 'C4');
  assert.equal(formatNoteLabel('E4', 'solfege', palette), 'Mi');
  assert.equal(formatNoteLabel('G4', 'degree', palette), '#4');

  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatDuration(75), '1:15');

  const settings = createDefaultSettings();
  assert.equal(settings.notationMode, 'pitch');
  assert.equal(settings.canvasZoom, 1);
  assert.equal(settings.latencyOffsetMs, 0);
  assert.equal(settings.beatSnapAssist, true);

  const prog = createDefaultProgress();
  assert.equal(prog.unlockedLevel, 1);
  assert.equal(Object.keys(prog.levels).length, 4);
  console.log('PASS Notation, formatting, and default state checks passed!');
}

function walkPlayerToTile(player, runtime, targetX, targetY) {
  const cur = player.getTile();
  const isPathable = (x, y) => {
    const t = runtime.grid[y][x];
    if (t === TILES.WALL) return false;
    if (t === TILES.GATE) {
      const g = runtime.gateLookup.get(`${x},${y}`) || runtime.timedGates.find((tg) => tg.gateX === x && tg.gateY === y);
      return Boolean(g && g.open);
    }
    if (t === TILES.VOID) {
      return runtime.platforms.some(
        (p) =>
          y >= Math.min(p.startY, p.endY) &&
          y <= Math.max(p.startY, p.endY) &&
          x >= Math.min(p.startX, p.endX) &&
          x <= Math.max(p.startX, p.endX)
      );
    }
    return true;
  };

  const path = findGridPath(runtime.width, runtime.height, isPathable, cur.x, cur.y, targetX, targetY);
  assert.ok(path !== null, `Expected valid path from (${cur.x},${cur.y}) to (${targetX},${targetY})`);

  // Step Player smoothly along the path using Player.update()
  player.setPath(path);
  const canOccupy = (wx, wy, radius) => {
    const minX = Math.floor(wx - radius);
    const maxX = Math.floor(wx + radius);
    const minY = Math.floor(wy - radius);
    const maxY = Math.floor(wy + radius);
    for (let ty = minY; ty <= maxY; ty++) {
      for (let tx = minX; tx <= maxX; tx++) {
        if (!isPathable(tx, ty)) return false;
      }
    }
    return true;
  };

  let ticks = 0;
  while (player.pathQueue.length > 0 && ticks < 2000) {
    player.update(0.05, { x: 0, y: 0 }, true, canOccupy);
    ticks++;
  }
  const endTile = player.getTile();
  assert.equal(endTile.x, targetX, `Player X mismatch: expected ${targetX}, got ${endTile.x}`);
  assert.equal(endTile.y, targetY, `Player Y mismatch: expected ${targetY}, got ${endTile.y}`);
}

function simulateFullLevelWalkthrough(cfg) {
  const runtime = buildLevelRuntime(cfg, 2026 + cfg.id);
  const player = new Player(runtime.spawn.x, runtime.spawn.y);

  for (let sIdx = 0; sIdx < cfg.stages.length; sIdx++) {
    // Visit checkpoint if entering stage > 0
    if (sIdx > 0) {
      const cp = runtime.checkpoints.find((c) => c.stageIndex === sIdx);
      assert.ok(cp, `Missing checkpoint for L${cfg.id} Stage ${sIdx}`);
      walkPlayerToTile(player, runtime, cp.x, cp.y);
      cp.reached = true;
    }

    const stagePads = runtime.pads
      .filter((p) => p.stage === sIdx && p.isWinner)
      .sort((a, b) => a.step - b.step);

    for (const pad of stagePads) {
      // Activate any reachable timed gate switches before proceeding
      for (const tg of runtime.timedGates) {
        if (!tg.open) {
          const cur = player.getTile();
          const swPath = findGridPath(
            runtime.width,
            runtime.height,
            (x, y) => runtime.grid[y][x] !== TILES.WALL && (runtime.grid[y][x] !== TILES.GATE || Boolean(runtime.gateLookup.get(`${x},${y}`)?.open)),
            cur.x,
            cur.y,
            tg.switchX,
            tg.switchY
          );
          if (swPath !== null) {
            walkPlayerToTile(player, runtime, tg.switchX, tg.switchY);
            tg.open = true;
          }
        }
      }

      walkPlayerToTile(player, runtime, pad.x, pad.y);
      pad.solved = true;

      const gate = runtime.gates.find((g) => g.stage === pad.stage && g.step === pad.step);
      if (gate) {
        if (gate.requiresConduits) {
          for (const cond of runtime.conduits) {
            if (!cond.activated) {
              walkPlayerToTile(player, runtime, cond.x, cond.y);
              cond.activated = true;
            }
          }
        }
        gate.open = true;
      }
    }
  }

  // Walk to Exit Crystal!
  walkPlayerToTile(player, runtime, runtime.exit.x, runtime.exit.y);
  assert.ok(runtime.gates.every((g) => g.open), `L${cfg.id}: Not all gates opened!`);
  assert.ok(runtime.conduits.every((c) => c.activated), `L${cfg.id}: Not all conduits activated!`);
  console.log(`PASS End-to-End Player Walkthrough completed for ${cfg.title}!`);
}

testNotationAndState();

function testThemeConfigs() {
  const ids = Object.keys(UI_THEMES);
  assert.ok(ids.includes('astral') && ids.includes('cyber') && ids.includes('sanctuary') && ids.includes('sakura'));
  for (const id of ids) {
    const cfg = getThemeConfig(id);
    assert.equal(cfg.id, id);
    assert.ok(cfg.vars && typeof cfg.vars['--cyan'] === 'string');
    assert.ok(typeof cfg.canvasAccent === 'string' && typeof cfg.ribbonA === 'string');
    assert.ok(typeof cfg.swatch === 'string' && cfg.swatch.length > 0);
  }
  assert.equal(getThemeConfig('nonexistent').id, 'astral');
  console.log('PASS Theme configuration checks passed!');
}

function testHintClueAndRadarFeatures() {
  const fakeCanvas = { getContext: () => ({}) };
  const fakeAudio = {
    ensureContext() {},
    startAmbience() {},
    stopAmbience() {},
    playNoteNow() {},
    playFragmentPickup() {},
    playIncorrect() {},
    playEchoWarning() {},
    playCorrectNote() {},
    playGateUnlock() {},
    playStageClear() {},
  };
  const announcements = [];
  const engine = new GameEngine({
    canvas: fakeCanvas,
    audio: fakeAudio,
    onHudUpdate: () => {},
    onStateChange: () => {},
    onAnnounce: (msg) => announcements.push(msg),
  });

  engine.startLevel(1, { seed: 42 });
  engine.state = GAME_STATES.PLAYING;
  const startHints = engine.hintsLeft;

  // Tier 1 Soft Clue
  engine.requestHint();
  assert.equal(engine.activeHint?.tier, 1);
  assert.equal(engine.hintsLeft, startHints - 1);
  const crossedDecoys = engine.level.pads.filter((p) => p.stage === 0 && p.step === 0 && !p.isWinner && p.eliminatedByClue);
  assert.equal(crossedDecoys.length, 1, 'Tier 1 Soft Clue must cross out one decoy branch');

  // Tier 2 Free Escalation Clue
  engine.requestHint();
  assert.equal(engine.activeHint?.tier, 2);
  assert.equal(engine.hintsLeft, startHints - 1, 'Tier 2 escalation must not cost a second hint');
  assert.ok(engine.revealedHintSteps.has('0-0'));

  // Free Last Clue Recall
  engine.activeHint = null;
  assert.ok(engine.clueHistory.length >= 2);
  const recalled = engine.recallLastClue();
  assert.equal(recalled, true);
  assert.ok(engine.activeHint && engine.activeHint.text.length > 0);
  assert.equal(engine.hintsLeft, startHints - 1);

  // Fragment Radar
  engine.triggerFragmentRadar();
  assert.ok(engine.fragmentRadarTarget && engine.fragmentRadarTarget.timer > 0);

  // Smart Wrong Pad Pitch Coaching Clue
  const wrongPad = engine.level.pads.find((p) => p.stage === 0 && p.step === 0 && !p.isWinner);
  assert.ok(wrongPad);
  engine.handleWrongPad(wrongPad);
  const lastCoach = engine.floatingTexts[engine.floatingTexts.length - 1]?.text || '';
  assert.ok(lastCoach.includes('Listen') || lastCoach.includes('Order'), `Expected pitch coaching message, got "${lastCoach}"`);

  console.log('PASS Hint escalation, decoy cross-out, clue recall, radar & pitch coaching tests passed!');
}

testThemeConfigs();
testHintClueAndRadarFeatures();
for (const cfg of LEVEL_CONFIGS) {
  simulateFullLevelWalkthrough(cfg);
}
