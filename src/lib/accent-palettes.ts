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

export function applyAccentVariables(
  root: HTMLElement,
  accent: AccentColor,
  isDark: boolean,
): void {
  const palette = ACCENT_PALETTES[accent];
  for (const shade of SHADES) {
    const value = palette[shade];
    root.style.setProperty(`--accent-${shade}`, value);
    root.style.setProperty(`--color-accent-${shade}`, value);
  }
  const [heroFrom, heroVia, heroTo] = isDark ? palette.heroDark : palette.heroLight;
  root.style.setProperty('--hero-from', heroFrom);
  root.style.setProperty('--hero-via', heroVia);
  root.style.setProperty('--hero-to', heroTo);
  root.style.setProperty(
    '--selection-bg',
    isDark ? palette.selectionDark : palette.selectionLight,
  );
}

export function clearAccentVariables(root: HTMLElement): void {
  for (const shade of SHADES) {
    root.style.removeProperty(`--accent-${shade}`);
    root.style.removeProperty(`--color-accent-${shade}`);
  }
  root.style.removeProperty('--hero-from');
  root.style.removeProperty('--hero-via');
  root.style.removeProperty('--hero-to');
  root.style.removeProperty('--selection-bg');
}
