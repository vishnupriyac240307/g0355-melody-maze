/**
 * G0355 – Melody Maze
 * Selectable Global UI & Atmosphere Themes.
 */

export const UI_THEMES = {
  astral: {
    id: 'astral',
    name: 'Astral Violet',
    swatch: 'linear-gradient(135deg, #22d3ee, #a855f7, #ec4899)',
    vars: {
      '--bg-deep': '#060714',
      '--bg-indigo': '#0e102b',
      '--bg-violet': '#1b103b',
      '--cyan': '#22d3ee',
      '--purple': '#a855f7',
      '--magenta': '#ec4899',
      '--gold': '#facc15',
      '--border-glow': 'rgba(139, 92, 246, 0.42)',
    },
    canvasAccent: '#22d3ee',
    canvasSecondary: '#a855f7',
    ribbonA: 'rgba(34, 211, 238, 0.11)',
    ribbonB: 'rgba(236, 72, 153, 0.09)',
  },
  cyber: {
    id: 'cyber',
    name: 'Cyber Neon Cyan',
    swatch: 'linear-gradient(135deg, #06b6d4, #3b82f6, #10b981)',
    vars: {
      '--bg-deep': '#030a14',
      '--bg-indigo': '#07172b',
      '--bg-violet': '#0b2239',
      '--cyan': '#38bdf8',
      '--purple': '#34d399',
      '--magenta': '#60a5fa',
      '--gold': '#fde047',
      '--border-glow': 'rgba(34, 211, 238, 0.45)',
    },
    canvasAccent: '#38bdf8',
    canvasSecondary: '#34d399',
    ribbonA: 'rgba(56, 189, 248, 0.13)',
    ribbonB: 'rgba(52, 211, 153, 0.1)',
  },
  sanctuary: {
    id: 'sanctuary',
    name: 'Golden Sanctuary',
    swatch: 'linear-gradient(135deg, #f59e0b, #fbbf24, #c084fc)',
    vars: {
      '--bg-deep': '#0a0714',
      '--bg-indigo': '#1b122b',
      '--bg-violet': '#2b1635',
      '--cyan': '#fbbf24',
      '--purple': '#c084fc',
      '--magenta': '#f59e0b',
      '--gold': '#fef08a',
      '--border-glow': 'rgba(250, 204, 21, 0.42)',
    },
    canvasAccent: '#fbbf24',
    canvasSecondary: '#c084fc',
    ribbonA: 'rgba(251, 191, 36, 0.12)',
    ribbonB: 'rgba(192, 132, 252, 0.1)',
  },
  sakura: {
    id: 'sakura',
    name: 'Sakura Twilight',
    swatch: 'linear-gradient(135deg, #f472b6, #e879f9, #67e8f9)',
    vars: {
      '--bg-deep': '#100616',
      '--bg-indigo': '#210b2c',
      '--bg-violet': '#32103d',
      '--cyan': '#f472b6',
      '--purple': '#e879f9',
      '--magenta': '#fb7185',
      '--gold': '#fde047',
      '--border-glow': 'rgba(244, 114, 182, 0.45)',
    },
    canvasAccent: '#f472b6',
    canvasSecondary: '#67e8f9',
    ribbonA: 'rgba(244, 114, 182, 0.12)',
    ribbonB: 'rgba(103, 232, 249, 0.1)',
  },
};

export function getThemeConfig(themeId) {
  return UI_THEMES[themeId] || UI_THEMES.astral;
}

export function applyThemeToDocument(themeId, root = document.documentElement) {
  const theme = getThemeConfig(themeId);
  if (!root || !root.style) return theme;
  for (const [prop, val] of Object.entries(theme.vars)) {
    root.style.setProperty(prop, val);
  }
  root.dataset.uiTheme = theme.id;
  return theme;
}
