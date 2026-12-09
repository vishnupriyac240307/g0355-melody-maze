/**
 * G0355 – Melody Maze
 * Structured persistent game state & progression storage.
 */

const STORAGE_KEY = 'g0355_melody_maze_save_v1';

export function createDefaultSettings() {
  return {
    masterVolume: 0.85,
    musicVolume: 0.55,
    sfxVolume: 0.85,
    muted: false,
    visualHints: true,
    reducedMotion: false,
    beatSnapAssist: true,
    playbackSpeed: 1,
    practiceMode: false,
    latencyOffsetMs: 0,
    notationMode: 'pitch',
    canvasZoom: 1,
    uiTheme: 'astral',
    showTouchControls: false,
  };
}

export function createDefaultProgress() {
  const emptyLevel = () => ({
    bestScore: 0,
    stars: 0,
    completed: false,
    bestAccuracy: 0,
    bestTimeSec: null,
    leastHints: null,
    restoredMelody: null,
  });
  return {
    unlockedLevel: 1,
    levels: {
      1: emptyLevel(),
      2: emptyLevel(),
      3: emptyLevel(),
      4: emptyLevel(),
    },
  };
}

export function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '—';
  const total = Math.round(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function loadSaveData() {
  try {
    const raw = window.localStorage?.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        settings: createDefaultSettings(),
        progress: createDefaultProgress(),
      };
    }
    const parsed = JSON.parse(raw);
    return {
      settings: { ...createDefaultSettings(), ...(parsed.settings || {}) },
      progress: {
        unlockedLevel: Math.max(1, Math.min(4, Number(parsed.progress?.unlockedLevel) || 1)),
        levels: {
          1: { ...createDefaultProgress().levels[1], ...(parsed.progress?.levels?.[1] || {}) },
          2: { ...createDefaultProgress().levels[2], ...(parsed.progress?.levels?.[2] || {}) },
          3: { ...createDefaultProgress().levels[3], ...(parsed.progress?.levels?.[3] || {}) },
          4: { ...createDefaultProgress().levels[4], ...(parsed.progress?.levels?.[4] || {}) },
        },
      },
    };
  } catch {
    return {
      settings: createDefaultSettings(),
      progress: createDefaultProgress(),
    };
  }
}

export function persistSaveData(saveData) {
  try {
    window.localStorage?.setItem(STORAGE_KEY, JSON.stringify(saveData));
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}

export function calculateStarRating({ accuracy, mistakes, fragmentsCollected, totalFragments }) {
  let stars = 1;
  if (accuracy >= 70 && mistakes <= 3) stars = 2;
  const fragmentRatio = totalFragments > 0 ? fragmentsCollected / totalFragments : 1;
  if (accuracy >= 85 && mistakes <= 1 && fragmentRatio >= 0.5) stars = 3;
  return stars;
}
