import {
  Candy,
  Flower2,
  Ghost,
  Gift,
  Mail,
  MoonStar,
  Snowflake,
  Sparkle,
  Star,
  TreePine,
  type LucideIcon,
} from 'lucide-react';
import { getHolidaySeason, type HolidaySeason } from '@/lib/holiday-season';

const HOLIDAY_MOTIFS: Record<HolidaySeason, readonly [LucideIcon, LucideIcon, LucideIcon]> = {
  tet: [Flower2, Mail, Flower2],
  'mid-autumn': [Star, MoonStar, Sparkle],
  halloween: [Ghost, Candy, MoonStar],
  christmas: [TreePine, Gift, Snowflake],
};

export function HeroDecoration() {
  const season = getHolidaySeason();

  if (!season) {
    return (
      <div aria-hidden="true" className="hero-grid-overlay pointer-events-none absolute inset-0" />
    );
  }

  const [MainMotif, LowerMotif, UpperMotif] = HOLIDAY_MOTIFS[season];

  return (
    <div
      aria-hidden="true"
      className="holiday-decoration pointer-events-none absolute inset-0"
      data-holiday={season}
    >
      <div className="holiday-decoration-art">
        <span className="holiday-decoration-medallion">
          <MainMotif strokeWidth={1.15} />
        </span>
        <LowerMotif className="holiday-decoration-lower" strokeWidth={1.2} />
        <UpperMotif className="holiday-decoration-upper" strokeWidth={1.2} />
        <Sparkle className="holiday-decoration-sparkle" strokeWidth={1.2} />
      </div>
    </div>
  );
}
