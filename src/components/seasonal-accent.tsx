import { getHolidaySeason, type HolidaySeason } from '@/lib/holiday-season';
import { HOLIDAY_THEMES } from '@/lib/holiday-theme';

interface BrandSeasonalEmblemProps {
  season?: HolidaySeason | null;
  size?: 'sm' | 'md';
  markOnly?: boolean;
}

interface SeasonalBadgeProps {
  season?: HolidaySeason | null;
  variant?: 'surface' | 'hero';
  className?: string;
}

function NewYearSpark({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
      <path d="M10 3Q11 12 20 13Q11 14 10 23Q9 14 0 13Q9 12 10 3ZM19 0Q20 4 24 5Q20 6 19 10Q18 6 14 5Q18 4 19 0Z" />
    </svg>
  );
}

function BrandEmblemSvg({ season }: { season: HolidaySeason }) {
  switch (season) {
    case 'new-year':
      return <NewYearSpark className="h-full w-full text-amber-300 drop-shadow-md" />;
    case 'christmas':
      // Sculpted crimson-velvet Santa hat with ivory trim
      return (
        <svg viewBox="0 0 28 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-full w-full drop-shadow-[0_1px_2px_rgba(0,0,0,0.28)]">
          <path
            d="M 4 17 C 6 8 13 3.5 22.5 5.5 C 19.5 8.5 18.8 12.2 19.5 16.5 Z"
            fill="#C8283B"
            stroke="#8F1727"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          <path
            d="M 8 13.5 C 10.5 8.8 14.5 6.8 19.2 6.8"
            stroke="#F4717F"
            strokeWidth="1.1"
            strokeLinecap="round"
            strokeOpacity="0.65"
          />
          <rect
            x="2.2"
            y="15.2"
            width="18.6"
            height="4.4"
            rx="2.2"
            fill="#FAF7F2"
            stroke="#DFD8CC"
            strokeWidth="0.85"
          />
          <circle cx="23.4" cy="6.6" r="2.6" fill="#FAF7F2" stroke="#DFD8CC" strokeWidth="0.8" />
        </svg>
      );
    case 'tet':
      // Gilded 5-petal Mai blossom (hoa mai)
      return (
        <svg viewBox="0 0 26 26" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-full w-full drop-shadow-[0_1px_2px_rgba(0,0,0,0.24)]">
          {[0, 72, 144, 216, 288].map((angle) => (
            <path
              key={angle}
              transform={`translate(13 13) rotate(${angle})`}
              d="M 0 -2 C -3.4 -4.5 -4.6 -8.8 -1.4 -10.8 C -0.4 -11.4 0.4 -11.4 1.4 -10.8 C 4.6 -8.8 3.4 -4.5 0 -2 Z"
              fill="#F6C85F"
              stroke="#C98A1E"
              strokeWidth="0.85"
              strokeLinejoin="round"
            />
          ))}
          <circle cx="13" cy="13" r="2.8" fill="#D94B38" />
          <circle cx="13" cy="13" r="1.2" fill="#FFF3C4" />
        </svg>
      );
    case 'mid-autumn':
      // Luminous harvest crescent moon & 4-point star
      return (
        <svg viewBox="0 0 26 26" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-full w-full drop-shadow-[0_1px_2px_rgba(0,0,0,0.24)]">
          <path
            d="M 15.8 4.2 A 8.8 8.8 0 1 0 21.2 18.6 A 6.6 6.6 0 1 1 15.8 4.2 Z"
            fill="#F3C655"
            stroke="#B47C1A"
            strokeWidth="1.05"
            strokeLinejoin="round"
          />
          <path
            d="M 19.5 6.2 L 20.4 8.6 L 22.8 9.5 L 20.4 10.4 L 19.5 12.8 L 18.6 10.4 L 16.2 9.5 L 18.6 8.6 Z"
            fill="#FFF3C4"
            stroke="#B47C1A"
            strokeWidth="0.7"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'halloween':
      // Sleek charcoal witch hat with burnished harvest-amber ribbon band
      return (
        <svg viewBox="0 0 28 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-full w-full drop-shadow-[0_1px_2px_rgba(0,0,0,0.3)]">
          <path
            d="M 7.5 16.8 L 13.5 3.6 C 14.3 2.2 16.2 2.4 16.8 3.9 L 19.8 6.8 L 16.4 7.5 L 19.5 16.8 Z"
            fill="#272226"
            stroke="#73676E"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          <path
            d="M 8.6 14.4 Q 13.8 15.6 18.8 14.4 L 19.4 16.8 Q 13.8 18 8 16.8 Z"
            fill="#E8933C"
          />
          <ellipse cx="13.8" cy="17.6" rx="11.2" ry="2.7" fill="#272226" stroke="#73676E" strokeWidth="0.9" />
          <rect x="12.3" y="14.6" width="3" height="2.2" rx="0.5" fill="#FDE68A" />
        </svg>
      );
  }
}

function BadgeMiniIcon({ season }: { season: HolidaySeason }) {
  switch (season) {
    case 'new-year':
      return <NewYearSpark className="h-3.5 w-3.5 shrink-0" />;
    case 'christmas':
      return (
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="h-3.5 w-3.5 shrink-0">
          {[0, 60, 120].map((angle) => (
            <g key={angle} transform={`translate(8 8) rotate(${angle})`}>
              <line x1="0" y1="-6.2" x2="0" y2="6.2" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
              <path d="M -2 -4.2 L 0 -2.4 L 2 -4.2" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M -2 4.2 L 0 2.4 L 2 4.2" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
            </g>
          ))}
        </svg>
      );
    case 'tet':
      return (
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="h-3.5 w-3.5 shrink-0">
          {[0, 72, 144, 216, 288].map((angle) => (
            <path
              key={angle}
              transform={`translate(8 8) rotate(${angle})`}
              d="M 0 -1.5 C -2 -3 -2.6 -5.5 -0.8 -6.6 C -0.2 -7 0.2 -7 0.8 -6.6 C 2.6 -5.5 2 -3 0 -1.5 Z"
              fill="currentColor"
              fillOpacity="0.22"
              stroke="currentColor"
              strokeWidth="1.05"
            />
          ))}
          <circle cx="8" cy="8" r="1.4" fill="currentColor" />
        </svg>
      );
    case 'mid-autumn':
      return (
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="h-3.5 w-3.5 shrink-0">
          <path
            d="M 9.6 2.4 A 5.6 5.6 0 1 0 13.4 11.4 A 4.2 4.2 0 1 1 9.6 2.4 Z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="1.15"
            strokeLinejoin="round"
          />
          <path
            d="M 12.2 3.5 L 12.8 5 L 14.3 5.6 L 12.8 6.2 L 12.2 7.7 L 11.6 6.2 L 10.1 5.6 L 11.6 5 Z"
            fill="currentColor"
          />
        </svg>
      );
    case 'halloween':
      // Miniature sculpted pumpkin icon
      return (
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="h-3.5 w-3.5 shrink-0">
          <path d="M 8 4.4 C 8 3 9 2.2 10.2 2.4" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" />
          <ellipse cx="5.4" cy="9.2" rx="3.2" ry="4" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.05" />
          <ellipse cx="10.6" cy="9.2" rx="3.2" ry="4" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.05" />
          <ellipse cx="8" cy="9.3" rx="2.3" ry="4.4" fill="currentColor" fillOpacity="0.26" stroke="currentColor" strokeWidth="1.1" />
        </svg>
      );
  }
}

export function BrandSeasonalEmblem({
  season: seasonOverride,
  size = 'md',
  markOnly = false,
}: BrandSeasonalEmblemProps) {
  const season = seasonOverride !== undefined ? seasonOverride : getHolidaySeason();
  if (!season) return null;

  const isHat = season === 'christmas' || season === 'halloween';
  const sizeClass =
    size === 'sm'
      ? isHat
        ? 'h-[14px] w-[16px]'
        : 'h-[13px] w-[13px]'
      : isHat
        ? 'h-[16px] w-[18px]'
        : 'h-[15px] w-[15px]';

  const positionClass = isHat
    ? markOnly
      ? '-top-[6px] -left-[4px] -rotate-[16deg]'
      : size === 'sm'
        ? '-top-[3px] -left-[3px] -rotate-[16deg]'
        : '-top-[3px] -left-[4px] -rotate-[16deg]'
    : markOnly
      ? '-top-[5px] -right-[5px]'
      : size === 'sm'
        ? '-top-[2px] -left-[4px]'
        : '-top-[2px] -left-[5px]';

  return (
    <span
      aria-hidden="true"
      data-holiday-brand={season}
      className={`pointer-events-none absolute z-10 select-none ${sizeClass} ${positionClass}`}
    >
      <BrandEmblemSvg season={season} />
    </span>
  );
}

export function SeasonalBadge({
  season: seasonOverride,
  variant = 'surface',
  className = '',
}: SeasonalBadgeProps) {
  const season = seasonOverride !== undefined ? seasonOverride : getHolidaySeason();
  if (!season) return null;

  const theme = HOLIDAY_THEMES[season];
  const toneClass = variant === 'hero' ? theme.heroBadgeClass : theme.surfaceBadgeClass;

  return (
    <span
      data-holiday-badge={season}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] leading-none font-medium tracking-[0.01em] ${toneClass} ${className}`}
    >
      <BadgeMiniIcon season={season} />
      <span>{theme.greeting}</span>
    </span>
  );
}
