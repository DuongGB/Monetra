import type { HolidaySeason } from '@/lib/holiday-season';
import { formatDateYmd } from '@/lib/date';

export interface HolidayTheme {
  season: HolidaySeason;
  authImage: string;
  heroImage: string;
  greeting: string;
  skyTopHex: string;
  skyBottomHex: string;
  surfaceBadgeClass: string;
  heroBadgeClass: string;
}

export const HOLIDAY_THEMES: Record<HolidaySeason, HolidayTheme> = {
  'new-year': {
    season: 'new-year',
    authImage: '/holidays/new-year-auth.webp',
    heroImage: '/holidays/new-year-hero.webp',
    get greeting() {
      const date = formatDateYmd(new Date());
      const year = Number(date.slice(0, 4));
      return `Chúc mừng năm mới ${date.slice(5, 7) === '12' ? year + 1 : year}`;
    },
    skyTopHex: '#07142e',
    skyBottomHex: '#17345e',
    surfaceBadgeClass:
      'border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-200/25 dark:bg-amber-950/50 dark:text-amber-100',
    heroBadgeClass: 'border-amber-200/40 bg-slate-950/50 text-amber-100',
  },
  christmas: {
    season: 'christmas',
    authImage: '/holidays/christmas-auth.webp',
    heroImage: '/holidays/christmas-hero.webp',
    greeting: 'Giáng Sinh an lành',
    skyTopHex: '#0c1632',
    skyBottomHex: '#1c2e5a',
    surfaceBadgeClass:
      'border-sky-200/90 bg-sky-50/90 text-sky-950 dark:border-sky-400/25 dark:bg-sky-950/50 dark:text-sky-200',
    heroBadgeClass:
      'border-white/22 bg-[#0d1c44]/45 text-[#fef3c7] backdrop-blur-md',
  },
  tet: {
    season: 'tet',
    authImage: '/holidays/tet-auth.webp',
    heroImage: '/holidays/tet-hero.webp',
    greeting: 'Chúc mừng năm mới',
    skyTopHex: '#300d18',
    skyBottomHex: '#3f101a',
    surfaceBadgeClass:
      'border-amber-300/85 bg-amber-50/90 text-amber-950 dark:border-amber-400/30 dark:bg-amber-950/50 dark:text-amber-200',
    heroBadgeClass:
      'border-amber-200/28 bg-[#3d0a16]/50 text-[#fef08a] backdrop-blur-md',
  },
  'mid-autumn': {
    season: 'mid-autumn',
    authImage: '/holidays/mid-autumn-auth.webp',
    heroImage: '/holidays/mid-autumn-hero.webp',
    greeting: 'Trung Thu đoàn viên',
    skyTopHex: '#0a152c',
    skyBottomHex: '#152244',
    surfaceBadgeClass:
      'border-amber-200/90 bg-amber-50/85 text-amber-950 dark:border-amber-400/25 dark:bg-amber-950/45 dark:text-amber-200',
    heroBadgeClass:
      'border-amber-200/25 bg-[#0d1a3d]/48 text-[#fef08a] backdrop-blur-md',
  },
  halloween: {
    season: 'halloween',
    authImage: '/holidays/halloween-auth.webp',
    heroImage: '/holidays/halloween-hero.webp',
    greeting: 'Mùa lễ hội Halloween',
    skyTopHex: '#1a1730',
    skyBottomHex: '#1f1634',
    surfaceBadgeClass:
      'border-orange-200/90 bg-orange-50/85 text-orange-950 dark:border-orange-400/25 dark:bg-orange-950/45 dark:text-orange-200',
    heroBadgeClass:
      'border-orange-200/25 bg-[#1b1133]/50 text-[#fed7aa] backdrop-blur-md',
  },
};
