import type { CSSProperties } from 'react';
import type { HolidaySeason } from '@/lib/holiday-season';

interface HolidayParticlesProps {
  season: HolidaySeason;
  density?: 'compact' | 'full';
}

interface FallingParticle {
  id: string;
  left: string;
  size: number;
  duration: string;
  delay: string;
  opacity: number;
  drift: string;
  color?: string;
}

interface StarParticle {
  id: string;
  left: string;
  top: string;
  size: number;
  duration: string;
  delay: string;
  color: string;
}

const SNOW_PARTICLES: readonly FallingParticle[] = [
  { id: 's1', left: '8%', size: 3.5, duration: '11s', delay: '-1.2s', opacity: 0.72, drift: '14px' },
  { id: 's2', left: '19%', size: 2.5, duration: '14s', delay: '-5.8s', opacity: 0.55, drift: '-10px' },
  { id: 's3', left: '31%', size: 4.5, duration: '9.5s', delay: '-3.1s', opacity: 0.8, drift: '18px' },
  { id: 's4', left: '44%', size: 2.5, duration: '13s', delay: '-8.4s', opacity: 0.52, drift: '-12px' },
  { id: 's5', left: '56%', size: 4, duration: '10.5s', delay: '-2.0s', opacity: 0.78, drift: '16px' },
  { id: 's6', left: '68%', size: 3, duration: '12.5s', delay: '-6.5s', opacity: 0.65, drift: '-14px' },
  { id: 's7', left: '79%', size: 4.5, duration: '9.8s', delay: '-4.2s', opacity: 0.82, drift: '12px' },
  { id: 's8', left: '91%', size: 3, duration: '13.5s', delay: '-9.1s', opacity: 0.6, drift: '-16px' },
  { id: 's9', left: '14%', size: 3, duration: '12s', delay: '-7.3s', opacity: 0.58, drift: '10px' },
  { id: 's10', left: '38%', size: 3.5, duration: '11.5s', delay: '-0.6s', opacity: 0.66, drift: '-12px' },
  { id: 's11', left: '62%', size: 2.5, duration: '14.5s', delay: '-10.2s', opacity: 0.5, drift: '14px' },
  { id: 's12', left: '85%', size: 3.5, duration: '10.8s', delay: '-3.9s', opacity: 0.74, drift: '-10px' },
  { id: 's13', left: '25%', size: 2, duration: '15s', delay: '-4.7s', opacity: 0.45, drift: '8px' },
  { id: 's14', left: '73%', size: 2.5, duration: '12.8s', delay: '-1.9s', opacity: 0.56, drift: '-8px' },
];

const PETAL_PARTICLES: readonly FallingParticle[] = [
  { id: 'p1', left: '12%', size: 7, duration: '11.5s', delay: '-1.4s', opacity: 0.75, drift: '36px', color: '#fde047' },
  { id: 'p2', left: '28%', size: 6, duration: '13.5s', delay: '-5.2s', opacity: 0.62, drift: '28px', color: '#fda4af' },
  { id: 'p3', left: '46%', size: 8, duration: '10.2s', delay: '-2.8s', opacity: 0.78, drift: '42px', color: '#facc15' },
  { id: 'p4', left: '64%', size: 6.5, duration: '12.4s', delay: '-7.6s', opacity: 0.7, drift: '32px', color: '#fecdd3' },
  { id: 'p5', left: '78%', size: 7.5, duration: '10.8s', delay: '-3.9s', opacity: 0.8, drift: '38px', color: '#fde68a' },
  { id: 'p6', left: '90%', size: 6, duration: '13s', delay: '-9.1s', opacity: 0.64, drift: '30px', color: '#fda4af' },
  { id: 'p7', left: '20%', size: 5.5, duration: '14s', delay: '-8.3s', opacity: 0.56, drift: '24px', color: '#fef08a' },
  { id: 'p8', left: '54%', size: 7, duration: '11.8s', delay: '-0.8s', opacity: 0.72, drift: '34px', color: '#fb7185' },
  { id: 'p9', left: '72%', size: 6, duration: '12.8s', delay: '-6.1s', opacity: 0.66, drift: '26px', color: '#fde047' },
  { id: 'p10', left: '36%', size: 6.5, duration: '11.2s', delay: '-4.5s', opacity: 0.68, drift: '32px', color: '#fecdd3' },
  { id: 'p11', left: '84%', size: 5.5, duration: '13.6s', delay: '-10.4s', opacity: 0.58, drift: '28px', color: '#facc15' },
  { id: 'p12', left: '6%', size: 6, duration: '12.2s', delay: '-2.1s', opacity: 0.6, drift: '30px', color: '#fde68a' },
];

const RISING_MOTES: Record<'mid-autumn' | 'halloween', readonly FallingParticle[]> = {
  'mid-autumn': [
    { id: 'm1', left: '16%', size: 3.5, duration: '10.5s', delay: '-1.5s', opacity: 0.72, drift: '12px', color: '#fef08a' },
    { id: 'm2', left: '34%', size: 2.5, duration: '13s', delay: '-6.2s', opacity: 0.56, drift: '-10px', color: '#fde68a' },
    { id: 'm3', left: '52%', size: 4, duration: '9.8s', delay: '-3.4s', opacity: 0.78, drift: '14px', color: '#fbbf24' },
    { id: 'm4', left: '68%', size: 3, duration: '11.8s', delay: '-7.8s', opacity: 0.68, drift: '-12px', color: '#fef3c7' },
    { id: 'm5', left: '82%', size: 3.5, duration: '10.2s', delay: '-2.1s', opacity: 0.76, drift: '10px', color: '#fde047' },
    { id: 'm6', left: '92%', size: 2.5, duration: '12.5s', delay: '-8.9s', opacity: 0.58, drift: '-8px', color: '#fef08a' },
    { id: 'm7', left: '24%', size: 3, duration: '11.4s', delay: '-4.8s', opacity: 0.62, drift: '8px', color: '#fde68a' },
    { id: 'm8', left: '60%', size: 3, duration: '12.2s', delay: '-0.9s', opacity: 0.64, drift: '-10px', color: '#fbbf24' },
    { id: 'm9', left: '75%', size: 2.5, duration: '13.4s', delay: '-5.5s', opacity: 0.54, drift: '12px', color: '#fef3c7' },
    { id: 'm10', left: '42%', size: 3, duration: '11s', delay: '-9.3s', opacity: 0.6, drift: '-8px', color: '#fde047' },
  ],
  halloween: [
    { id: 'h1', left: '14%', size: 3.5, duration: '10.2s', delay: '-1.1s', opacity: 0.74, drift: '14px', color: '#fdba74' },
    { id: 'h2', left: '30%', size: 2.5, duration: '12.8s', delay: '-5.6s', opacity: 0.58, drift: '-12px', color: '#fb923c' },
    { id: 'h3', left: '49%', size: 4, duration: '9.6s', delay: '-3.2s', opacity: 0.8, drift: '16px', color: '#fde68a' },
    { id: 'h4', left: '65%', size: 3, duration: '11.5s', delay: '-7.1s', opacity: 0.7, drift: '-14px', color: '#f97316' },
    { id: 'h5', left: '80%', size: 4, duration: '10.4s', delay: '-2.3s', opacity: 0.82, drift: '12px', color: '#fed7aa' },
    { id: 'h6', left: '91%', size: 2.5, duration: '13.2s', delay: '-8.4s', opacity: 0.6, drift: '-10px', color: '#fdba74' },
    { id: 'h7', left: '22%', size: 3, duration: '11.8s', delay: '-4.4s', opacity: 0.62, drift: '10px', color: '#fde68a' },
    { id: 'h8', left: '58%', size: 3, duration: '12.4s', delay: '-0.7s', opacity: 0.68, drift: '-10px', color: '#fb923c' },
    { id: 'h9', left: '73%', size: 2.5, duration: '13.6s', delay: '-6.3s', opacity: 0.56, drift: '12px', color: '#fed7aa' },
    { id: 'h10', left: '39%', size: 3, duration: '10.9s', delay: '-9.0s', opacity: 0.64, drift: '-8px', color: '#fdba74' },
  ],
};

const STARS_BY_SEASON: Record<HolidaySeason, readonly StarParticle[]> = {
  'new-year': [
    { id: 'n1', left: '64%', top: '16%', size: 10, duration: '4s', delay: '-2s', color: '#ffde97' },
    { id: 'n2', left: '87%', top: '58%', size: 13, duration: '5s', delay: '-1s', color: '#fff3ce' },
    { id: 'n3', left: '47%', top: '76%', size: 8, duration: '6s', delay: '-4s', color: '#ffd483' },
    { id: 'n4', left: '95%', top: '26%', size: 7, duration: '5s', delay: '-3s', color: '#fff3ce' },
    { id: 'n5', left: '12%', top: '35%', size: 12, duration: '4s', delay: '-1s', color: '#ffd483' },
    { id: 'n6', left: '22%', top: '12%', size: 8, duration: '6s', delay: '-2s', color: '#fff3ce' },
  ],
  christmas: [
    { id: 'cs1', left: '16%', top: '14%', size: 8, duration: '4.6s', delay: '-0.8s', color: '#fff7d6' },
    { id: 'cs2', left: '42%', top: '20%', size: 6, duration: '5.4s', delay: '-2.1s', color: '#e0f2fe' },
    { id: 'cs3', left: '66%', top: '12%', size: 9, duration: '4.2s', delay: '-1.5s', color: '#fef3c7' },
    { id: 'cs4', left: '84%', top: '22%', size: 7, duration: '5.8s', delay: '-3.4s', color: '#ffffff' },
    { id: 'cs5', left: '28%', top: '34%', size: 5.5, duration: '5.0s', delay: '-2.8s', color: '#dbeafe' },
    { id: 'cs6', left: '76%', top: '36%', size: 6.5, duration: '4.9s', delay: '-0.4s', color: '#fef3c7' },
  ],
  tet: [
    { id: 'ts1', left: '22%', top: '16%', size: 8, duration: '4.4s', delay: '-0.6s', color: '#fef08a' },
    { id: 'ts2', left: '54%', top: '14%', size: 7, duration: '5.2s', delay: '-2.3s', color: '#fde68a' },
    { id: 'ts3', left: '78%', top: '18%', size: 9, duration: '4.1s', delay: '-1.4s', color: '#fffbeb' },
    { id: 'ts4', left: '89%', top: '28%', size: 6.5, duration: '5.6s', delay: '-3.1s', color: '#fde047' },
    { id: 'ts5', left: '38%', top: '28%', size: 6, duration: '4.8s', delay: '-1.9s', color: '#fef3c7' },
    { id: 'ts6', left: '67%', top: '32%', size: 7, duration: '5.0s', delay: '-2.7s', color: '#fef08a' },
  ],
  'mid-autumn': [
    { id: 'ms1', left: '14%', top: '14%', size: 8, duration: '4.5s', delay: '-0.5s', color: '#fef3c7' },
    { id: 'ms2', left: '36%', top: '18%', size: 6, duration: '5.5s', delay: '-2.4s', color: '#e0f2fe' },
    { id: 'ms3', left: '58%', top: '12%', size: 9, duration: '4.3s', delay: '-1.7s', color: '#fef08a' },
    { id: 'ms4', left: '82%', top: '16%', size: 7, duration: '5.2s', delay: '-3.2s', color: '#ffffff' },
    { id: 'ms5', left: '25%', top: '30%', size: 6, duration: '4.9s', delay: '-1.1s', color: '#fde68a' },
    { id: 'ms6', left: '72%', top: '28%', size: 7, duration: '5.1s', delay: '-2.9s', color: '#fffbeb' },
  ],
  halloween: [
    { id: 'hs1', left: '18%', top: '14%', size: 7.5, duration: '4.8s', delay: '-0.7s', color: '#fed7aa' },
    { id: 'hs2', left: '44%', top: '18%', size: 6, duration: '5.6s', delay: '-2.6s', color: '#e9d5ff' },
    { id: 'hs3', left: '64%', top: '12%', size: 8.5, duration: '4.4s', delay: '-1.3s', color: '#fef3c7' },
    { id: 'hs4', left: '86%', top: '20%', size: 6.5, duration: '5.3s', delay: '-3.0s', color: '#fdba74' },
    { id: 'hs5', left: '30%', top: '30%', size: 5.5, duration: '5.1s', delay: '-1.8s', color: '#f3e8ff' },
    { id: 'hs6', left: '76%', top: '32%', size: 6.5, duration: '4.7s', delay: '-2.2s', color: '#fde68a' },
  ],
};

function SparkleStar({ star }: { star: StarParticle }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className="holiday-twinkle absolute"
      style={{
        left: star.left,
        top: star.top,
        width: `${star.size}px`,
        height: `${star.size}px`,
        animationDuration: star.duration,
        animationDelay: star.delay,
      }}
    >
      <path
        d="M8 0.5 Q8.8 7.2 15.5 8 Q8.8 8.8 8 15.5 Q7.2 8.8 0.5 8 Q7.2 7.2 8 0.5 Z"
        fill={star.color}
      />
    </svg>
  );
}

export function HolidayParticles({ season, density = 'compact' }: HolidayParticlesProps) {
  const starCount = density === 'full' ? 6 : 4;
  const stars = STARS_BY_SEASON[season].slice(0, starCount);

  return (
    <div
      aria-hidden="true"
      className="holiday-particles pointer-events-none absolute inset-0 overflow-hidden"
    >
      {stars.map((star) => (
        <SparkleStar key={star.id} star={star} />
      ))}

      {season === 'new-year' && (
        <>
          <span className="holiday-firework" />
          <span className="holiday-firework holiday-firework-secondary" />
        </>
      )}

      {season === 'christmas' &&
        SNOW_PARTICLES.slice(0, density === 'full' ? 14 : 8).map((p) => (
          <span
            key={p.id}
            className="holiday-snow-dot absolute top-0 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.7)]"
            style={
              {
                left: p.left,
                width: `${p.size}px`,
                height: `${p.size}px`,
                opacity: p.opacity,
                animationDuration: p.duration,
                animationDelay: p.delay,
                '--holiday-drift': p.drift,
                '--holiday-opacity': String(p.opacity),
              } as CSSProperties
            }
          />
        ))}

      {(season === 'tet' || season === 'new-year') &&
        PETAL_PARTICLES.slice(0, density === 'full' ? 12 : 7).map((p) => (
          <span
            key={p.id}
            className="holiday-petal absolute top-0 rounded-[80%_20%_80%_20%] shadow-[0_0_6px_rgba(253,224,71,0.45)]"
            style={
              {
                left: p.left,
                width: `${p.size}px`,
                height: `${Math.round(p.size * 0.65)}px`,
                backgroundColor: season === 'new-year' ? '#ffe3a1' : p.color,
                borderRadius: season === 'new-year' ? '1px' : undefined,
                opacity: p.opacity,
                animationDuration: p.duration,
                animationDelay: p.delay,
                '--holiday-drift': p.drift,
                '--holiday-opacity': String(p.opacity),
              } as CSSProperties
            }
          />
        ))}

      {(season === 'mid-autumn' || season === 'halloween') &&
        RISING_MOTES[season].slice(0, density === 'full' ? 10 : 6).map((p) => (
          <span
            key={p.id}
            className="holiday-mote absolute bottom-0 rounded-full"
            style={
              {
                left: p.left,
                width: `${p.size}px`,
                height: `${p.size}px`,
                backgroundColor: p.color,
                boxShadow: `0 0 ${p.size * 2.4}px ${p.color}`,
                opacity: p.opacity,
                animationDuration: p.duration,
                animationDelay: p.delay,
                '--holiday-drift': p.drift,
                '--holiday-opacity': String(p.opacity),
              } as CSSProperties
            }
          />
        ))}
    </div>
  );
}
