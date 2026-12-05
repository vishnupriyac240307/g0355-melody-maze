/**
 * G0355 – Melody Maze
 * Builds runtime 2D maze grid and maps generated musical sequences onto Note Pads & Gates.
 */

import { TILES, NOTE_DEFS } from '../core/constants.js';
import { generateLevelSequences } from '../core/sequenceGen.js';

function carveSegment(grid, x1, y1, x2, y2, tile = TILES.FLOOR) {
  const dx = Math.sign(x2 - x1);
  const dy = Math.sign(y2 - y1);
  let x = x1;
  let y = y1;
  grid[y][x] = tile;
  while (x !== x2 || y !== y2) {
    if (x !== x2) x += dx;
    else if (y !== y2) y += dy;
    grid[y][x] = tile;
  }
}

export function buildLevelRuntime(levelConfig, seed = Date.now()) {
  const { width, height } = levelConfig;
  const grid = Array.from({ length: height }, () => new Uint8Array(width).fill(TILES.WALL));

  // 1. Carve rectangular clearings (spawn, checkpoints, exit sanctums)
  for (const room of levelConfig.rooms || []) {
    for (let y = room.y; y < room.y + room.h; y++) {
      for (let x = room.x; x < room.x + room.w; x++) {
        if (y > 0 && y < height - 1 && x > 0 && x < width - 1) {
          grid[y][x] = TILES.FLOOR;
        }
      }
    }
  }

  // 2. Carve polyline corridors
  for (const poly of levelConfig.paths || []) {
    for (let i = 0; i < poly.length - 1; i++) {
      const [x1, y1] = poly[i];
      const [x2, y2] = poly[i + 1];
      carveSegment(grid, x1, y1, x2, y2, TILES.FLOOR);
    }
  }

  // 3. Carve void chasms
  for (const v of levelConfig.voids || []) {
    for (let y = v.y; y < v.y + v.h; y++) {
      for (let x = v.x; x < v.x + v.w; x++) {
        if (y > 0 && y < height - 1 && x > 0 && x < width - 1) {
          grid[y][x] = TILES.VOID;
        }
      }
    }
  }

  // 4. Place Spawn, Checkpoints, Exit, Bridges, Conduits
  grid[levelConfig.spawn.y][levelConfig.spawn.x] = TILES.SPAWN;

  const checkpoints = (levelConfig.checkpoints || []).map((cp) => {
    grid[cp.y][cp.x] = TILES.CHECKPOINT;
    return { ...cp, reached: false };
  });

  grid[levelConfig.exit.y][levelConfig.exit.x] = TILES.EXIT;

  const bridges = (levelConfig.bridges || []).map((b, idx) => {
    grid[b.y][b.x] = TILES.TEMP_BRIDGE;
    return { ...b, id: `bridge-${idx}`, solid: true, warning: false };
  });

  const conduits = (levelConfig.conduits || []).map((c) => {
    grid[c.y][c.x] = TILES.CONDUIT;
    return { ...c, activated: false };
  });

  const fragments = (levelConfig.fragments || []).map((f, idx) => ({
    id: `frag-${idx}`,
    x: f.x,
    y: f.y,
    collected: false,
  }));

  const barriers = (levelConfig.barriers || []).map((b, idx) => ({
    ...b,
    id: `barrier-${idx}`,
    closed: false,
    progress: 0,
  }));

  const platforms = (levelConfig.platforms || []).map((p, idx) => ({
    ...p,
    id: `plat-${idx}`,
    x: p.startX,
    y: p.startY,
    prevX: p.startX,
    prevY: p.startY,
  }));

  const waveHazards = (levelConfig.waveHazards || []).map((w, idx) => ({
    ...w,
    id: `wave-${idx}`,
    active: false,
    pulseScale: 0,
  }));

  const timedGates = (levelConfig.timedGates || []).map((tg, idx) => {
    grid[tg.gateY][tg.gateX] = TILES.GATE;
    return {
      ...tg,
      id: `tgate-${idx}`,
      open: false,
      remainingSec: 0,
    };
  });

  // 5. Generate musical sequences for every stage
  const stageSequences = generateLevelSequences(levelConfig, seed);

  // 6. Map sequences onto physical Note Pads and Gates
  const pads = [];
  const gates = [];
  const padLookup = new Map();
  const gateLookup = new Map();

  for (const junc of levelConfig.junctions) {
    const seq = stageSequences[junc.stage];
    const step = seq.steps[junc.step];
    const palette = seq.palette;

    // Assign winning note to the connecting corridor's Note Pad
    const winDef = NOTE_DEFS[step.note];
    grid[junc.winner.y][junc.winner.x] = TILES.NOTE_PAD;
    const winPad = {
      id: `pad-${junc.stage}-${junc.step}-win`,
      x: junc.winner.x,
      y: junc.winner.y,
      stage: junc.stage,
      step: junc.step,
      note: step.note,
      rhythm: step.rhythm,
      beats: step.beats,
      toleranceMs: step.toleranceMs,
      color: winDef.color,
      glow: winDef.glow,
      glyph: winDef.glyph,
      label: winDef.label,
      isWinner: true,
      solved: false,
      wrongFlash: 0,
      holdProgress: 0,
    };
    pads.push(winPad);
    padLookup.set(`${winPad.x},${winPad.y}`, winPad);

    // Assign distinct distractor notes from palette to decoy corridors
    const distractors = palette.filter((n) => n !== step.note);
    junc.decoys.forEach((dec, dIdx) => {
      const decNote = distractors[dIdx % distractors.length];
      const decDef = NOTE_DEFS[decNote];
      grid[dec.y][dec.x] = TILES.NOTE_PAD;
      const decPad = {
        id: `pad-${junc.stage}-${junc.step}-dec-${dIdx}`,
        x: dec.x,
        y: dec.y,
        stage: junc.stage,
        step: junc.step,
        note: decNote,
        rhythm: step.rhythm,
        beats: step.beats,
        toleranceMs: step.toleranceMs,
        color: decDef.color,
        glow: decDef.glow,
        glyph: decDef.glyph,
        label: decDef.label,
        isWinner: false,
        solved: false,
        wrongFlash: 0,
        holdProgress: 0,
      };
      pads.push(decPad);
      padLookup.set(`${decPad.x},${decPad.y}`, decPad);
    });

    // Place corresponding Musical Gate
    grid[junc.gate.y][junc.gate.x] = TILES.GATE;
    const gate = {
      id: `gate-${junc.stage}-${junc.step}`,
      x: junc.gate.x,
      y: junc.gate.y,
      stage: junc.stage,
      step: junc.step,
      note: step.note,
      color: winDef.color,
      open: false,
      requiresConduits: Boolean(junc.requiresConduits),
    };
    gates.push(gate);
    gateLookup.set(`${gate.x},${gate.y}`, gate);
  }

  return {
    config: levelConfig,
    width,
    height,
    grid,
    stageSequences,
    pads,
    gates,
    padLookup,
    gateLookup,
    checkpoints,
    fragments,
    barriers,
    bridges,
    platforms,
    waveHazards,
    conduits,
    timedGates,
    spawn: { ...levelConfig.spawn },
    exit: { ...levelConfig.exit },
  };
}
