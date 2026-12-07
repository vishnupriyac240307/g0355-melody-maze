/**
 * G0355 – Melody Maze
 * Procedural Musical Sequence & Rhythm Generator.
 * Ensures every generated sequence is musically coherent and maps 1:1 to valid maze junctions.
 */

import { RHYTHM_TYPES } from './constants.js';

function createRng(seed) {
  let s = (seed >>> 0) || 1337;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Converts a string or numeric seed into a deterministic 32-bit integer seed and clean label.
 */
export function normalizeSeed(seedInput) {
  if (typeof seedInput === 'number' && Number.isFinite(seedInput)) {
    const num = Math.abs(Math.trunc(seedInput)) || 1337;
    return { numericSeed: num >>> 0, label: `#${num}` };
  }
  const raw = String(seedInput || '').trim();
  if (!raw) {
    const num = Math.floor(1000 + Math.random() * 900000);
    return { numericSeed: num >>> 0, label: `#${num}` };
  }
  if (/^\d+$/.test(raw)) {
    const num = Number(raw) || 1337;
    return { numericSeed: num >>> 0, label: `#${num}` };
  }
  const upper = raw.toUpperCase().slice(0, 18);
  let hash = 2166136261;
  for (let i = 0; i < upper.length; i++) {
    hash ^= upper.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return { numericSeed: hash >>> 0, label: upper };
}

/**
 * Returns today's deterministic Daily Challenge seed.
 */
export function getDailySeedInfo(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const dateKey = `${y}-${m}-${d}`;
  const label = `DAILY-${y}${m}${d}`;
  const { numericSeed } = normalizeSeed(label);
  return { dateKey, label, numericSeed };
}

/**
 * Generates a musical sequence for a single stage in a level.
 *
 * @param {object} options
 * @param {string[]} options.palette - Available note IDs for this stage
 * @param {number} options.length - Number of notes in the sequence
 * @param {string[]} [options.allowedRhythms] - ['steady'], ['steady','hold'], or ['fast','steady','hold']
 * @param {boolean} [options.enableEcho] - Whether to inject misleading echo notes
 * @param {boolean} [options.enableBassLayer] - Whether to add simultaneous bass harmony layer
 * @param {boolean} [options.allowRests] - Whether to insert brief musical rest pauses
 * @param {number} [options.seed] - Optional deterministic seed
 * @returns {{ steps: Array<object>, palette: string[] }}
 */
export function generateStageSequence({
  palette,
  length,
  allowedRhythms = ['steady'],
  enableEcho = false,
  enableBassLayer = false,
  allowRests = false,
  seed = Date.now(),
}) {
  const rng = createRng(seed);
  const steps = [];

  let prevIdx = Math.floor(rng() * palette.length);
  let repeatCount = 0;

  for (let i = 0; i < length; i++) {
    // Musical contour: favor stepwise/3rd motion, occasionally leap, avoid >1 consecutive repeat
    let candidateIdx;
    if (i === 0) {
      // Often start on tonic or fifth for strong tonal anchor
      candidateIdx = rng() < 0.6 ? 0 : Math.min(palette.length - 1, 2);
    } else if (i === length - 1) {
      // Cadence resolution: tonic or 5th, different from previous
      const finals = [0, Math.min(palette.length - 1, 2), palette.length - 1].filter((idx) => idx !== prevIdx);
      candidateIdx = finals.length ? finals[Math.floor(rng() * finals.length)] : (prevIdx + 1) % palette.length;
    } else {
      const candidates = [];
      for (let k = 0; k < palette.length; k++) {
        if (k === prevIdx && repeatCount >= 1) continue;
        const dist = Math.abs(k - prevIdx);
        const weight = dist === 1 ? 4 : dist === 2 ? 3 : dist === 0 ? 1 : 2;
        for (let w = 0; w < weight; w++) candidates.push(k);
      }
      candidateIdx = candidates[Math.floor(rng() * candidates.length)];
    }

    if (candidateIdx === prevIdx) repeatCount++;
    else repeatCount = 0;
    prevIdx = candidateIdx;

    const note = palette[candidateIdx];

    // Pick rhythm pattern
    let rhythmKey = allowedRhythms[Math.floor(rng() * allowedRhythms.length)];
    // Keep final note steady or held for satisfying resolution
    if (i === length - 1 && rhythmKey === 'fast') {
      rhythmKey = allowedRhythms.includes('hold') ? 'hold' : 'steady';
    }
    const rhythmDef =
      rhythmKey === 'fast'
        ? RHYTHM_TYPES.FAST
        : rhythmKey === 'hold'
          ? RHYTHM_TYPES.HOLD
          : RHYTHM_TYPES.STEADY;

    // Optional brief rest pause in middle of phrases (Level 3 & 4)
    const restBeforeBeats =
      allowRests && i > 1 && i < length - 1 && steps[i - 1]?.rhythm !== 'hold' && rng() < 0.25
        ? 0.5
        : 0;

    // Optional misleading echo distractor note (different pitch from true note!)
    let echoDistractor = null;
    if (enableEcho && i < length - 1 && rng() < 0.48) {
      const others = palette.filter((p) => p !== note);
      if (others.length > 0) {
        echoDistractor = others[Math.floor(rng() * others.length)];
      }
    }

    // Optional dual-layer bass harmony note (Level 4)
    let bassNote = null;
    if (enableBassLayer) {
      // Choose harmonic root / third / fifth from palette that differs from lead note
      const harmonicOptions = palette.filter((p) => p !== note);
      bassNote = harmonicOptions.length ? harmonicOptions[i % harmonicOptions.length] : palette[0];
    }

    steps.push({
      index: i,
      note,
      rhythm: rhythmDef.id,
      beats: rhythmDef.beats,
      toleranceMs: rhythmDef.toleranceMs,
      restBeforeBeats,
      echoDistractor,
      bassNote,
    });
  }

  return { steps, palette: [...palette] };
}

/**
 * Generates sequences for all stages of a level configuration.
 */
export function generateLevelSequences(levelConfig, baseSeed = Date.now()) {
  return levelConfig.stages.map((stageCfg, sIdx) =>
    generateStageSequence({
      palette: stageCfg.palette,
      length: stageCfg.sequenceLength,
      allowedRhythms: stageCfg.allowedRhythms,
      enableEcho: stageCfg.enableEcho,
      enableBassLayer: stageCfg.enableBassLayer,
      allowRests: stageCfg.allowRests,
      seed: baseSeed + levelConfig.id * 997 + sIdx * 131,
    })
  );
}
