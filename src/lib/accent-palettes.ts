import type { CSSProperties } from 'react';
import type { AccentColor } from '@/features/settings/schema';

export interface AccentPalette {
  50: string;
  100: string;
  200: string;
  300: string;
  400: string;
  500: string;
  600: string;
  700: string;
  800: string;
  900: string;
  950: string;
  heroLight: [string, string, string];
  heroDark: [string, string, string];
  selectionLight: string;
  selectionDark: string;
}

export const ACCENT_PALETTES: Record<AccentColor, AccentPalette> = {
  emerald: {
    50: '#ecfdf5',
    100: '#d1fae5',
    200: '#a7f3d0',
    300: '#6ee7b7',
    400: '#34d399',
    500: '#10b981',
    600: '#059669',
    700: '#047857',
    800: '#065f46',
    900: '#064e3b',
    950: '#022c22',
    heroLight: ['#0f3d23', '#14532d', '#166534'],
    heroDark: ['#072614', '#0d3a1f', '#14532d'],
    selectionLight: 'rgba(20, 83, 45, 0.18)',
    selectionDark: 'rgba(34, 197, 94, 0.28)',
  },
  blue: {
    50: '#eff6ff',
    100: '#dbeafe',
    200: '#bfdbfe',
    300: '#93c5fd',
    400: '#60a5fa',
    500: '#3b82f6',
    600: '#2563eb',
    700: '#1d4ed8',
    800: '#1e40af',
    900: '#1e3a8a',
    950: '#172554',
    heroLight: ['#172554', '#1e3a8a', '#1e40af'],
    heroDark: ['#0b1636', '#172554', '#1e3a8a'],
    selectionLight: 'rgba(37, 99, 235, 0.18)',
    selectionDark: 'rgba(96, 165, 250, 0.28)',
  },
  violet: {
    50: '#f5f3ff',
    100: '#ede9fe',
    200: '#ddd6fe',
    300: '#c4b5fd',
    400: '#a78bfa',
    500: '#8b5cf6',
    600: '#7c3aed',
    700: '#6d28d9',
    800: '#5b21b6',
    900: '#4c1d95',
    950: '#2e1065',
    heroLight: ['#2e1065', '#4c1d95', '#5b21b6'],
    heroDark: ['#1b093d', '#2e1065', '#4c1d95'],
    selectionLight: 'rgba(124, 58, 237, 0.18)',
    selectionDark: 'rgba(167, 139, 250, 0.28)',
  },
  amber: {
    50: '#fffbeb',
    100: '#fef3c7',
    200: '#fde68a',
    300: '#fcd34d',
    400: '#fbbf24',
    500: '#f59e0b',
    600: '#d97706',
    700: '#b45309',
    800: '#92400e',
    900: '#78350f',
    950: '#451a03',
    heroLight: ['#451a03', '#78350f', '#92400e'],
    heroDark: ['#2b1002', '#451a03', '#78350f'],
    selectionLight: 'rgba(217, 119, 6, 0.2)',
    selectionDark: 'rgba(251, 191, 36, 0.28)',
  },
  rose: {
    50: '#fff1f2',
    100: '#ffe4e6',
    200: '#fecdd3',
    300: '#fda4af',
    400: '#fb7185',
    500: '#f43f5e',
    600: '#e11d48',
    700: '#be123c',
    800: '#9f1239',
    900: '#881337',
    950: '#4c0519',
    heroLight: ['#4c0519', '#881337', '#9f1239'],
    heroDark: ['#2e030f', '#4c0519', '#881337'],
    selectionLight: 'rgba(225, 29, 72, 0.18)',
    selectionDark: 'rgba(251, 113, 133, 0.28)',
  },
};

const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
const RUNTIME_STYLE_ID = 'monetra-accent-runtime';

function buildAccentEntries(accent: AccentColor, isDark: boolean): Array<[string, string]> {
  const palette = ACCENT_PALETTES[accent];
  const entries: Array<[string, string]> = [];
  for (const shade of SHADES) {
    const value = palette[shade];
    entries.push([`--accent-${shade}`, value]);
    entries.push([`--color-accent-${shade}`, value]);
  }
  const [heroFrom, heroVia, heroTo] = isDark ? palette.heroDark : palette.heroLight;
  entries.push(['--hero-from', heroFrom]);
  entries.push(['--hero-via', heroVia]);
  entries.push(['--hero-to', heroTo]);
  entries.push(['--selection-bg', isDark ? palette.selectionDark : palette.selectionLight]);
  return entries;
}

export function getAccentShadeStyleVars(accent: AccentColor): CSSProperties {
  const palette = ACCENT_PALETTES[accent];
  const style: Record<string, string> = {};
  for (const shade of SHADES) {
    const value = palette[shade];
    style[`--accent-${shade}`] = value;
    style[`--color-accent-${shade}`] = value;
  }
  return style as CSSProperties;
}

function setVarsOnElement(el: HTMLElement | null, entries: Array<[string, string]>): void {
  if (!el) return;
  for (const [key, value] of entries) {
    el.style.setProperty(key, value);
  }
}

function clearVarsOnElement(el: HTMLElement | null): void {
  if (!el) return;
  for (const shade of SHADES) {
    el.style.removeProperty(`--accent-${shade}`);
    el.style.removeProperty(`--color-accent-${shade}`);
  }
  el.style.removeProperty('--hero-from');
  el.style.removeProperty('--hero-via');
  el.style.removeProperty('--hero-to');
  el.style.removeProperty('--selection-bg');
}

export function applyAccentVariables(
  root: HTMLElement,
  accent: AccentColor,
  isDark: boolean,
): void {
  const entries = buildAccentEntries(accent, isDark);
  setVarsOnElement(root, entries);

  if (typeof document !== 'undefined') {
    setVarsOnElement(document.body, entries);

    // Updating a dedicated <style> sheet invalidates WebKit's MatchedPropertiesCache
    // so iOS Safari repaints Tailwind v4 var(--accent-*) & color-mix() rules immediately.
    const decls = entries.map(([k, v]) => `${k}:${v};`).join('');
    const cssText = `:root,html,body{${decls}}`;
    let styleEl = document.getElementById(RUNTIME_STYLE_ID) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = RUNTIME_STYLE_ID;
      document.head.appendChild(styleEl);
    }
    if (styleEl.textContent !== cssText) {
      styleEl.textContent = cssText;

      // Synchronous reflow flush for iOS Safari composited sticky/fixed layers.
      void root.offsetHeight;
      if (document.body) {
        void document.body.offsetHeight;
      }
    }
  }
}

export function clearAccentVariables(root: HTMLElement): void {
  clearVarsOnElement(root);
  if (typeof document !== 'undefined') {
    clearVarsOnElement(document.body);
    document.getElementById(RUNTIME_STYLE_ID)?.remove();
  }
}
