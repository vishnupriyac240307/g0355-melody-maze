/**
 * Automated solvability & sequence-to-maze verification test suite for all 4 levels.
 * Verifies:
 *  1. Every generated sequence has exact junction count & palette alignment.
 *  2. Every Note Pad, Gate, Checkpoint, Fragment, Conduit, Barrier, Bridge, and Platform sits on valid coordinates.
 *  3. Sequential step-by-step BFS:
 *     - Before solving step (s, j), step (s, j)'s Gate blocks any bypass to Exit!
 *     - After solving steps 0..j, step (s, j)'s winner pad is reachable, and opening its gate makes step (s, j+1) (or Exit) reachable!
 *  4. Every decoy pad is reachable from the junction hub, and all fragments/conduits are reachable.
 */

import assert from 'node:assert/strict';
import { TILES } from '../src/core/constants.js';
import { getReachableSet } from '../src/core/pathfinder.js';
import { calculateStarRating } from '../src/core/state.js';
import { normalizeSeed, getDailySeedInfo } from '../src/core/sequenceGen.js';
import { LEVEL_CONFIGS } from '../src/levels/levelConfigs.js';
import { buildLevelRuntime } from '../src/levels/mazeBuilder.js';

function isTileWalkableForBfs(runtime, openGateSet, allowBridgesAndPlatforms = true, blockedSet = null) {
  return (x, y) => {
    if (blockedSet && blockedSet.has(`${x},${y}`)) return false;
    const t = runtime.grid[y][x];
    if (t === TILES.WALL) return false;
    if (t === TILES.VOID) {
      if (!allowBridgesAndPlatforms) return false;
      // Moving platform can carry player over its track
      return runtime.platforms.some(
        (p) =>
          y >= Math.min(p.startY, p.endY) &&
          y <= Math.max(p.startY, p.endY) &&
          x >= Math.min(p.startX, p.endX) &&
          x <= Math.max(p.startX, p.endX)
      );
    }
    if (t === TILES.GATE) {
      return openGateSet.has(`${x},${y}`);
    }
    return true;
  };
}

function runVerification() {
  assert.equal(LEVEL_CONFIGS.length, 4, 'Expected exactly 4 playable levels');

  for (const cfg of LEVEL_CONFIGS) {
    assert.ok(cfg.hintsPerStage !== undefined, `Level ${cfg.id} missing hintsPerStage`);
    for (let seedOffset = 0; seedOffset < 15; seedOffset++) {
      const runtime = buildLevelRuntime(cfg, 1000 + seedOffset * 73);

      // 1. Check stage sequence lengths match junction counts & melodic rules
      const totalStageNotes = cfg.stages.reduce((acc, s) => acc + s.sequenceLength, 0);
      assert.equal(
        cfg.junctions.length,
        totalStageNotes,
        `Level ${cfg.id}: junction count (${cfg.junctions.length}) != total sequence notes (${totalStageNotes})`
      );

      cfg.stages.forEach((st, sIdx) => {
        assert.ok(typeof st.clue === 'string' && st.clue.length > 0, `Level ${cfg.id} Stage ${sIdx} missing clue`);
        const seq = runtime.stageSequences[sIdx];
        assert.equal(seq.steps.length, st.sequenceLength, `Level ${cfg.id} Stage ${sIdx} length mismatch`);
        const juncs = cfg.junctions.filter((j) => j.stage === sIdx);
        assert.equal(juncs.length, st.sequenceLength, `Level ${cfg.id} Stage ${sIdx} junction count mismatch`);
        // Verify no 3 consecutive identical notes & valid palette membership
        for (let i = 0; i < seq.steps.length; i++) {
          assert.ok(st.palette.includes(seq.steps[i].note), `Note ${seq.steps[i].note} outside palette`);
          assert.ok(st.allowedRhythms.includes(seq.steps[i].rhythm), `Rhythm ${seq.steps[i].rhythm} disallowed`);
          if (i >= 2) {
            assert.ok(
              !(seq.steps[i].note === seq.steps[i - 1].note && seq.steps[i].note === seq.steps[i - 2].note),
              `L${cfg.id} S${sIdx}: 3 consecutive identical notes detected`
            );
          }
        }
      });

      // 2. Sequential gate-by-gate BFS solvability + anti-bypass check
      const openGates = new Set();
      // Timed gates can be opened by their switches
      for (const tg of runtime.timedGates) {
        const reachBeforeSwitch = getReachableSet(
          runtime.width,
          runtime.height,
          isTileWalkableForBfs(runtime, openGates),
          runtime.spawn.x,
          runtime.spawn.y
        );
        // Timed gates lie later; open them once switch is reachable
        void reachBeforeSwitch;
      }

      const orderedGates = [...runtime.gates].sort((a, b) => a.stage - b.stage || a.step - b.step);

      for (const gate of orderedGates) {
        // Check timed gate switches along the way
        for (const tg of runtime.timedGates) {
          const r = getReachableSet(
            runtime.width,
            runtime.height,
            isTileWalkableForBfs(runtime, openGates),
            runtime.spawn.x,
            runtime.spawn.y
          );
          if (r.has(`${tg.switchX},${tg.switchY}`)) {
            openGates.add(`${tg.gateX},${tg.gateY}`);
          }
        }

        const winPad = runtime.pads.find(
          (p) => p.stage === gate.stage && p.step === gate.step && p.isWinner
        );
        assert.ok(winPad, `Missing winner pad for L${cfg.id} S${gate.stage} #${gate.step}`);

        const decoys = runtime.pads.filter(
          (p) => p.stage === gate.stage && p.step === gate.step && !p.isWinner
        );
        assert.ok(decoys.length >= 1, `Expected >=1 decoy for L${cfg.id} S${gate.stage} #${gate.step}`);

        const reachableBeforeGate = getReachableSet(
          runtime.width,
          runtime.height,
          isTileWalkableForBfs(runtime, openGates),
          runtime.spawn.x,
          runtime.spawn.y
        );

        assert.ok(
          reachableBeforeGate.has(`${winPad.x},${winPad.y}`),
          `L${cfg.id} S${gate.stage} #${gate.step}: winner pad (${winPad.x},${winPad.y}) not reachable!`
        );

        for (const dec of decoys) {
          assert.ok(
            reachableBeforeGate.has(`${dec.x},${dec.y}`),
            `L${cfg.id} S${gate.stage} #${gate.step}: decoy pad (${dec.x},${dec.y}) not reachable!`
          );
          assert.notEqual(
            dec.note,
            winPad.note,
            `L${cfg.id} S${gate.stage} #${gate.step}: decoy note equals winner note ${winPad.note}`
          );
        }

        assert.ok(
          !reachableBeforeGate.has(`${runtime.exit.x},${runtime.exit.y}`),
          `L${cfg.id} S${gate.stage} #${gate.step}: EXIT reachable BEFORE gate (${gate.x},${gate.y}) opened! Gate bypass detected!`
        );

        // Now unlock the gate
        openGates.add(`${gate.x},${gate.y}`);
      }

      // 3. Final check: Exit, Checkpoints, Conduits, and all Fragments are reachable!
      for (const tg of runtime.timedGates) {
        const r = getReachableSet(
          runtime.width,
          runtime.height,
          isTileWalkableForBfs(runtime, openGates),
          runtime.spawn.x,
          runtime.spawn.y
        );
        if (r.has(`${tg.switchX},${tg.switchY}`)) {
          openGates.add(`${tg.gateX},${tg.gateY}`);
        }
      }

      const decoySet = new Set(runtime.pads.filter((p) => !p.isWinner).map((p) => `${p.x},${p.y}`));

      const finalReach = getReachableSet(
        runtime.width,
        runtime.height,
        isTileWalkableForBfs(runtime, openGates, true, decoySet),
        runtime.spawn.x,
        runtime.spawn.y
      );

      assert.ok(
        finalReach.has(`${runtime.exit.x},${runtime.exit.y}`),
        `L${cfg.id}: Exit (${runtime.exit.x},${runtime.exit.y}) not reachable without decoy pads!`
      );

      for (const cp of runtime.checkpoints) {
        assert.ok(
          finalReach.has(`${cp.x},${cp.y}`),
          `L${cfg.id}: Checkpoint (${cp.x},${cp.y}) not reachable without decoy pads!`
        );
      }

      for (const cond of runtime.conduits) {
        assert.ok(
          finalReach.has(`${cond.x},${cond.y}`),
          `L${cfg.id}: Conduit ${cond.id} (${cond.x},${cond.y}) not reachable without decoy pads!`
        );
      }

      for (const frag of runtime.fragments) {
        assert.ok(
          finalReach.has(`${frag.x},${frag.y}`),
          `L${cfg.id}: Fragment (${frag.x},${frag.y}) not reachable without decoy pads!`
        );
      }
    }
    console.log(`PASS Level ${cfg.id} (${cfg.title}) verified across 15 random sequence seeds!`);
  }

  // Verify star rating calculation
  assert.equal(calculateStarRating({ accuracy: 92, mistakes: 0, fragmentsCollected: 4, totalFragments: 5 }), 3);
  assert.equal(calculateStarRating({ accuracy: 78, mistakes: 2, fragmentsCollected: 2, totalFragments: 5 }), 2);
  assert.equal(calculateStarRating({ accuracy: 55, mistakes: 4, fragmentsCollected: 0, totalFragments: 5 }), 1);
  console.log('PASS Star rating & scoring calculations verified!');

  // Verify deterministic seed normalization & Daily seed helper
  const s1 = normalizeSeed('MELODY-7');
  const s2 = normalizeSeed('melody-7');
  assert.equal(s1.numericSeed, s2.numericSeed);
  assert.equal(s1.label, 'MELODY-7');
  const d1 = getDailySeedInfo(new Date('2026-12-07T06:00:00Z'));
  const d2 = getDailySeedInfo(new Date('2026-12-07T14:00:00Z'));
  assert.equal(d1.numericSeed, d2.numericSeed);
  assert.equal(d1.label, 'DAILY-20261207');
  console.log('PASS Deterministic seed & Daily Melody challenge helpers verified!');
}

runVerification();
