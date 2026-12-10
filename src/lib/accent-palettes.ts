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
    50: '#eefaf4',
    100: '#d5f2e4',
    200: '#ade4cb',
    300: '#76cfa9',
    400: '#3eb586',
    500: '#199768',
    600: '#0f7a53',
    700: '#0d6143',
    800: '#0c4d36',
    900: '#0a3d2b',
    950: '#052419',
    heroLight: ['#062417', '#0c3b27', '#135238'],
    heroDark: ['#04170f', '#092a1c', '#103e2b'],
    selectionLight: 'rgba(10, 61, 43, 0.16)',
    selectionDark: 'rgba(62, 181, 134, 0.28)',
  },
  blue: {
    50: '#eff5fe',
    100: '#dbe8fc',
    200: '#bfd6fa',
    300: '#93bbf6',
    400: '#5d98ef',
    500: '#3574e2',
    600: '#2359c8',
    700: '#1d47a4',
    800: '#1b3b83',
    900: '#173069',
    950: '#0e1d42',
    heroLight: ['#0d1b3e', '#14295c', '#1d3c82'],
    heroDark: ['#08122b', '#102048', '#17316c'],
    selectionLight: 'rgba(29, 71, 164, 0.16)',
    selectionDark: 'rgba(93, 152, 239, 0.28)',
  },
  violet: {
    50: '#f5f2fe',
    100: '#eae4fc',
    200: '#d7cbf9',
    300: '#baa5f4',
    400: '#9a7aea',
    500: '#7b53dd',
    600: '#663ec6',
    700: '#5531a8',
    800: '#46288a',
    900: '#392170',
    950: '#211145',
    heroLight: ['#1e1040', '#311a66', '#44248a'],
    heroDark: ['#13092b', '#23124a', '#351c6e'],
    selectionLight: 'rgba(85, 49, 168, 0.16)',
    selectionDark: 'rgba(154, 122, 234, 0.28)',
  },
  amber: {
    50: '#fdf8ee',
    100: '#faedd3',
    200: '#f4d9a4',
    300: '#ebbe6c',
    400: '#df9d3a',
    500: '#c97e1c',
    600: '#ab6214',
    700: '#8a4a12',
    800: '#703c14',
    900: '#5b3113',
    950: '#351a07',
    heroLight: ['#2d1505', '#4a2309', '#6a340f'],
    heroDark: ['#1c0d03', '#331706', '#4e250a'],
    selectionLight: 'rgba(138, 74, 18, 0.18)',
    selectionDark: 'rgba(223, 157, 58, 0.28)',
  },
  rose: {
    50: '#fdf1f3',
    100: '#fbe2e7',
    200: '#f6c8d3',
    300: '#ee9fb2',
    400: '#e26c8a',
    500: '#cf4267',
    600: '#b62a50',
    700: '#971f41',
    800: '#7d1b38',
    900: '#681931',
    950: '#3b0918',
    heroLight: ['#330916', '#541026', '#741836'],
    heroDark: ['#20050d', '#3a0a19', '#571128'],
    selectionLight: 'rgba(151, 31, 65, 0.16)',
    selectionDark: 'rgba(226, 108, 138, 0.28)',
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
