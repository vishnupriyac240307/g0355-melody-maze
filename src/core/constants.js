/**
 * G0355 – Melody Maze
 * Core constants, musical note registry, tile definitions, and theme palettes.
 */

export const TILE_SIZE = 48;

export const TILES = {
  VOID: 0,
  WALL: 1,
  FLOOR: 2,
  NOTE_PAD: 3,      // Interactive musical pathway tile
  GATE: 4,          // Locked musical gate (opens when sequence/stage unlocks)
  CHECKPOINT: 5,    // Resonance fountain / stage checkpoint
  EXIT: 6,          // Final level harmony gate / crystal
  TEMP_BRIDGE: 7,   // Beat-synced temporary pathway over void
  CONDUIT: 8,       // Secondary harmonic conduit mechanism (Level 3 & 4)
  SPAWN: 9,
};

export const NOTE_DEFS = {
  C4:  { id: 'C4',  label: 'C4',  solfege: 'Do',  freq: 261.63, color: '#22d3ee', glow: 'rgba(34, 211, 238, 0.55)', glyph: '♩' },
  D4:  { id: 'D4',  label: 'D4',  solfege: 'Re',  freq: 293.66, color: '#a855f7', glow: 'rgba(168, 85, 247, 0.55)', glyph: '♪' },
  Eb4: { id: 'Eb4', label: 'E♭4', solfege: 'Me',  freq: 311.13, color: '#f472b6', glow: 'rgba(244, 114, 182, 0.55)', glyph: '◈' },
  E4:  { id: 'E4',  label: 'E4',  solfege: 'Mi',  freq: 329.63, color: '#ec4899', glow: 'rgba(236, 72, 153, 0.55)', glyph: '♫' },
  F4:  { id: 'F4',  label: 'F4',  solfege: 'Fa',  freq: 349.23, color: '#38bdf8', glow: 'rgba(56, 189, 248, 0.55)', glyph: '✧' },
  Fs4: { id: 'Fs4', label: 'F♯4', solfege: 'Fi',  freq: 369.99, color: '#34d399', glow: 'rgba(52, 211, 153, 0.55)', glyph: '⬢' },
  G4:  { id: 'G4',  label: 'G4',  solfege: 'Sol', freq: 392.00, color: '#facc15', glow: 'rgba(250, 204, 21, 0.55)', glyph: '♬' },
  Gs4: { id: 'Gs4', label: 'G♯4', solfege: 'Si',  freq: 415.30, color: '#fb7185', glow: 'rgba(251, 113, 133, 0.55)', glyph: '❖' },
  Ab4: { id: 'Ab4', label: 'A♭4', solfege: 'Le',  freq: 415.30, color: '#c084fc', glow: 'rgba(192, 132, 252, 0.55)', glyph: '❖' },
  A4:  { id: 'A4',  label: 'A4',  solfege: 'La',  freq: 440.00, color: '#2dd4bf', glow: 'rgba(45, 212, 191, 0.55)', glyph: '✦' },
  Bb4: { id: 'Bb4', label: 'B♭4', solfege: 'Te',  freq: 466.16, color: '#f59e0b', glow: 'rgba(245, 158, 11, 0.55)', glyph: '▲' },
  B4:  { id: 'B4',  label: 'B4',  solfege: 'Ti',  freq: 493.88, color: '#818cf8', glow: 'rgba(129, 140, 248, 0.55)', glyph: '◆' },
  C5:  { id: 'C5',  label: 'C5',  solfege: 'Do↑', freq: 523.25, color: '#67e8f9', glow: 'rgba(103, 232, 249, 0.55)', glyph: '𝄞' },
  Cs5: { id: 'Cs5', label: 'C♯5', solfege: 'Di↑', freq: 554.37, color: '#e879f9', glow: 'rgba(232, 121, 249, 0.55)', glyph: '✶' },
  D5:  { id: 'D5',  label: 'D5',  solfege: 'Re↑', freq: 587.33, color: '#fde047', glow: 'rgba(253, 224, 71, 0.55)', glyph: '✹' },
  E5:  { id: 'E5',  label: 'E5',  solfege: 'Mi↑', freq: 659.25, color: '#f9a8d4', glow: 'rgba(249, 168, 212, 0.55)', glyph: '★' },
};

export function formatNoteLabel(noteId, notationMode = 'pitch', palette = null) {
  const def = NOTE_DEFS[noteId];
  if (!def) return String(noteId || '');
  if (notationMode === 'solfege') return def.solfege;
  if (notationMode === 'degree' && Array.isArray(palette)) {
    const idx = palette.indexOf(noteId);
    if (idx !== -1) return `#${idx + 1}`;
  }
  return def.label;
}

export const RHYTHM_TYPES = {
  FAST:   { id: 'fast',   beats: 0.5, label: 'Quick ♪',  badge: '⚡', toleranceMs: 280 },
  STEADY: { id: 'steady', beats: 1.0, label: 'Steady ♩', badge: '●',  toleranceMs: 320 },
  HOLD:   { id: 'hold',   beats: 2.0, label: 'Hold 𝅗𝅥',   badge: '━',  toleranceMs: 360 },
};

export const SCORING = {
  CORRECT_NOTE: 150,
  RHYTHM_PERFECT: 120,
  RHYTHM_GOOD: 60,
  FRAGMENT_PICKUP: 200,
  CONDUIT_ACTIVATE: 250,
  STAGE_NO_MISTAKE_BONUS: 400,
  LEVEL_COMPLETE_BASE: 600,
  ATTEMPT_REMAINING_BONUS: 150,
};

export const PLAYER_ANIMS = {
  IDLE: 'idle',
  WALK: 'walk',
  RUN: 'run',
  SELECT: 'select',
  CELEBRATE: 'celebrate',
  ERROR: 'error',
  VICTORY: 'victory',
};

export const GAME_STATES = {
  MENU: 'menu',
  INTRO: 'intro',
  PLAYBACK: 'playback',
  PLAYING: 'playing',
  PAUSED: 'paused',
  STAGE_CLEAR: 'stage_clear',
  LEVEL_COMPLETE: 'level_complete',
  GAME_OVER: 'game_over',
  VICTORY: 'victory',
};
