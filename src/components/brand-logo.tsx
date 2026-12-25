import Image from 'next/image';
import ribbon from '@/app/icon.png';
import wordmark from '@/assets/monetra-wordmark.png';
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
  const wordmarkClass = size === 'sm' ? 'w-26' : 'w-30';
  const textClass = size === 'sm' ? 'text-lg' : 'text-[1.2rem]';

  if (markOnly) {
    return (
      <span className={`relative inline-flex ${heightClass} items-center align-middle`}>
        <BrandSeasonalEmblem season={season} size={size} markOnly />
        <Image
          src={ribbon}
          alt="Monetra"
          className={`${ribbonClass} ${inverted ? 'bg-white p-0.5' : ''}`}
          unoptimized
        />
      </span>
    );
  }

  return (
    <span className={`relative inline-flex ${heightClass} items-center align-middle`}>
      <BrandSeasonalEmblem season={season} size={size} />
      {!inverted && (
        <Image
          src={wordmark}
          alt="Monetra"
          className={`${wordmarkClass} h-auto dark:hidden`}
          unoptimized
        />
      )}
      <span
        className={`${inverted ? 'inline-flex' : 'hidden dark:inline-flex'} items-center gap-2.5 text-white`}
      >
        <Image
          src={ribbon}
          alt=""
          className={`${ribbonClass} ${inverted ? 'bg-white p-0.5 shadow-xs' : ''}`}
          unoptimized
        />
        <span className={`${textClass} font-semibold tracking-tight`}>Monetra</span>
      </span>
    </span>
  );
}
