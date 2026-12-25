import Image from 'next/image';
import { HolidayParticles } from '@/components/holiday-particles';
import { getHolidaySeason, type HolidaySeason } from '@/lib/holiday-season';
import { HOLIDAY_THEMES } from '@/lib/holiday-theme';

export type HeroDecorationVariant = 'hero' | 'banner' | 'auth';

interface HeroDecorationProps {
  season?: HolidaySeason | null;
  variant?: HeroDecorationVariant;
}

export function HeroDecoration({
  season: seasonOverride,
  variant = 'hero',
}: HeroDecorationProps = {}) {
  const season = seasonOverride !== undefined ? seasonOverride : getHolidaySeason();

  if (!season) {
    return (
      <div aria-hidden="true" className="hero-grid-overlay pointer-events-none absolute inset-0" />
    );
  }

  const theme = HOLIDAY_THEMES[season];
  const src = variant === 'auth' ? theme.authImage : theme.heroImage;
  const isBanner = variant === 'banner';
  const imagePositionClass =
    variant === 'auth'
      ? 'object-cover object-[50%_18%]'
      : isBanner
        ? 'object-cover object-[80%_46%]'
        : 'object-cover object-right';

  return (
    <div
      aria-hidden="true"
      className="holiday-decoration pointer-events-none absolute inset-0 overflow-hidden"
      data-holiday={season}
      data-holiday-variant={variant}
    >
      {isBanner ? (
        <div className="holiday-banner-art absolute inset-y-0 right-0 w-[min(100%,340px)] sm:w-[min(65%,440px)]">
          <Image
            src={src}
            alt=""
            fill
            loading="eager"
            fetchPriority="high"
            unoptimized
            sizes="(min-width: 640px) 440px, 340px"
            className={`holiday-scene-img ${imagePositionClass} select-none`}
          />
        </div>
      ) : (
        <Image
          src={src}
          alt=""
          fill
          loading="eager"
          fetchPriority="high"
          unoptimized
          sizes={
            variant === 'auth'
              ? '(min-width: 1024px) 50vw, 100vw'
              : '(min-width: 1024px) 60vw, 100vw'
          }
          className={`holiday-scene-img ${imagePositionClass} select-none`}
        />
      )}
      <div className={`holiday-scrim holiday-scrim-${variant}`} />
      <HolidayParticles season={season} density={variant === 'auth' ? 'full' : 'compact'} />
    </div>
  );
}
