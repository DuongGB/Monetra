import Image from 'next/image';
import ribbon from '@/app/icon.png';
import wordmarkDark from '@/assets/monetra-wordmark-dark.png';
import wordmarkLight from '@/assets/monetra-wordmark.png';
import { BrandSeasonalEmblem } from '@/components/seasonal-accent';
import type { HolidaySeason } from '@/lib/holiday-season';

interface BrandLogoProps {
  size?: 'sm' | 'md';
  inverted?: boolean;
  markOnly?: boolean;
  season?: HolidaySeason | null;
}

export function BrandLogo({
  size = 'md',
  inverted = false,
  markOnly = false,
  season,
}: BrandLogoProps) {
  const heightClass = size === 'sm' ? 'h-7' : 'h-8';
  const ribbonClass = size === 'sm' ? 'size-7 rounded-lg' : 'size-8 rounded-xl';
  const wordmarkClass = size === 'sm' ? 'w-24' : 'w-26';

  if (markOnly) {
    return (
      <span className={`relative inline-flex ${heightClass} shrink-0 items-center align-middle`}>
        <BrandSeasonalEmblem season={season} size={size} markOnly />
        <Image
          src={ribbon}
          alt="Monetra"
          className={`${ribbonClass} ${inverted ? 'bg-white/95 p-0.5 shadow-xs' : ''}`}
          unoptimized
        />
      </span>
    );
  }

  return (
    <span className={`relative inline-flex ${heightClass} shrink-0 items-center align-middle`}>
      <BrandSeasonalEmblem season={season} size={size} />
      {!inverted && (
        <Image
          src={wordmarkLight}
          alt="Monetra"
          className={`${wordmarkClass} h-auto dark:hidden`}
          unoptimized
        />
      )}
      <Image
        src={wordmarkDark}
        alt="Monetra"
        className={`${wordmarkClass} h-auto ${inverted ? 'block drop-shadow-[0_1px_10px_rgba(0,0,0,0.4)]' : 'hidden dark:block'}`}
        unoptimized
      />
    </span>
  );
}
