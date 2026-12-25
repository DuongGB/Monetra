import { useId } from 'react';
import { getHolidaySeason, type HolidaySeason } from '@/lib/holiday-season';

interface HeroDecorationProps {
  season?: HolidaySeason | null;
}

const SNOWFLAKE_ANGLES = [0, 60, 120, 180, 240, 300] as const;
const BLOSSOM_PETALS = [0, 72, 144, 216, 288] as const;

function Blossom({
  cx,
  cy,
  scale = 1,
  rotation = 0,
  petalFill,
  stroke,
  centerFill,
}: {
  cx: number;
  cy: number;
  scale?: number;
  rotation?: number;
  petalFill: string;
  stroke: string;
  centerFill: string;
}) {
  return (
    <g transform={`translate(${cx} ${cy}) rotate(${rotation}) scale(${scale})`}>
      {BLOSSOM_PETALS.map((angle) => (
        <g key={angle} transform={`rotate(${angle})`}>
          <path
            d="M 0 -4 C -8 -10 -12 -22 -4 -28 C -1 -30 1 -30 4 -28 C 12 -22 8 -10 0 -4 Z"
            fill={petalFill}
            stroke={stroke}
            strokeWidth="1.05"
            strokeLinejoin="round"
          />
          <line
            x1="0"
            y1="-7"
            x2="0"
            y2="-17"
            stroke={stroke}
            strokeWidth="0.7"
            strokeOpacity="0.65"
          />
          <circle cx="0" cy="-18.5" r="1.2" fill={centerFill} />
        </g>
      ))}
      <circle cx="0" cy="0" r="4.2" fill={centerFill} fillOpacity="0.9" />
      <circle cx="0" cy="0" r="6.8" fill="none" stroke={stroke} strokeWidth="0.75" strokeOpacity="0.55" />
    </g>
  );
}

function CrystalSnowflake({
  cx,
  cy,
  scale = 1,
  rotation = 0,
  stroke,
  coreFill,
}: {
  cx: number;
  cy: number;
  scale?: number;
  rotation?: number;
  stroke: string;
  coreFill: string;
}) {
  return (
    <g transform={`translate(${cx} ${cy}) rotate(${rotation}) scale(${scale})`}>
      {SNOWFLAKE_ANGLES.map((angle) => (
        <g key={angle} transform={`rotate(${angle})`}>
          <line x1="0" y1="-10" x2="0" y2="-66" stroke={stroke} strokeWidth="1.35" strokeLinecap="round" />
          <path
            d="M -11 -26 L 0 -37 L 11 -26"
            fill="none"
            stroke={stroke}
            strokeWidth="1.15"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M -14 -41 L 0 -55 L 14 -41"
            fill="none"
            stroke={stroke}
            strokeWidth="1.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M -6 -52 L 0 -61 L 6 -52"
            fill="none"
            stroke={stroke}
            strokeWidth="0.95"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polygon points="0,-72 3.5,-65 0,-60 -3.5,-65" fill={coreFill} stroke={stroke} strokeWidth="0.85" />
          <circle cx="0" cy="-21" r="1.6" fill={coreFill} />
        </g>
      ))}
      <polygon
        points="0,-16 13.8,-8 13.8,8 0,16 -13.8,8 -13.8,-8"
        fill={coreFill}
        fillOpacity="0.24"
        stroke={stroke}
        strokeWidth="1.15"
      />
      <polygon
        points="0,-9 7.8,-4.5 7.8,4.5 0,9 -7.8,4.5 -7.8,-4.5"
        fill="none"
        stroke={stroke}
        strokeWidth="0.85"
        strokeOpacity="0.7"
      />
      <circle cx="0" cy="0" r="2.8" fill={coreFill} />
    </g>
  );
}

function FourPointStar({
  x,
  y,
  r,
  fill,
  className,
}: {
  x: number;
  y: number;
  r: number;
  fill: string;
  className?: string;
}) {
  const inner = r * 0.28;
  const d = `M ${x} ${y - r} Q ${x + inner * 0.4} ${y - inner * 0.4} ${x + r} ${y} Q ${x + inner * 0.4} ${y + inner * 0.4} ${x} ${y + r} Q ${x - inner * 0.4} ${y + inner * 0.4} ${x - r} ${y} Q ${x - inner * 0.4} ${y - inner * 0.4} ${x} ${y - r} Z`;
  return <path d={d} fill={fill} className={className} />;
}

function ChristmasArtwork({ id }: { id: string }) {
  const glowId = `${id}-xmas-glow`;
  const goldId = `${id}-xmas-gold`;
  const frostId = `${id}-xmas-frost`;
  const baubleGoldId = `${id}-xmas-bauble-gold`;
  const baubleFrostId = `${id}-xmas-bauble-frost`;

  return (
    <svg
      viewBox="0 0 360 320"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="holiday-decoration-svg"
    >
      <defs>
        <radialGradient id={glowId} cx="68%" cy="40%" r="52%">
          <stop offset="0%" stopColor="#fef3c7" stopOpacity="0.24" />
          <stop offset="48%" stopColor="#d1fae5" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#d1fae5" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={goldId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fff4d6" />
          <stop offset="55%" stopColor="#f3cf85" />
          <stop offset="100%" stopColor="#d5a454" />
        </linearGradient>
        <linearGradient id={frostId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="60%" stopColor="#dcfce7" stopOpacity="0.78" />
          <stop offset="100%" stopColor="#a7f3d0" stopOpacity="0.55" />
        </linearGradient>
        <radialGradient id={baubleGoldId} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#fff8e1" stopOpacity="0.52" />
          <stop offset="55%" stopColor="#eab96a" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#b88435" stopOpacity="0.1" />
        </radialGradient>
        <radialGradient id={baubleFrostId} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.46" />
          <stop offset="55%" stopColor="#d1fae5" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#6ee7b7" stopOpacity="0.08" />
        </radialGradient>
      </defs>

      {/* Atmospheric starlight halo */}
      <circle cx="246" cy="128" r="145" fill={`url(#${glowId})`} />

      {/* Architectural celestial rings */}
      <circle
        cx="246"
        cy="128"
        r="96"
        stroke={`url(#${goldId})`}
        strokeWidth="0.75"
        strokeOpacity="0.28"
        strokeDasharray="3 5"
      />
      <circle
        cx="246"
        cy="128"
        r="118"
        stroke="#ffffff"
        strokeWidth="0.6"
        strokeOpacity="0.14"
      />

      {/* Minimalist sculpted alpine pine in lower-right */}
      <g opacity="0.34">
        <path
          d="M 308 186 L 336 226 L 320 226 L 346 258 L 326 258 L 354 292 L 262 292 L 290 258 L 270 258 L 296 226 L 280 226 Z"
          fill={`url(#${baubleFrostId})`}
          stroke={`url(#${goldId})`}
          strokeWidth="0.95"
          strokeLinejoin="round"
        />
        <line x1="308" y1="192" x2="308" y2="288" stroke={`url(#${goldId})`} strokeWidth="0.75" strokeOpacity="0.5" />
        <FourPointStar x={308} y={178} r={6.5} fill="#fff3cf" className="holiday-twinkle" />
      </g>

      {/* Hero crystal snowflake */}
      <g opacity="0.82" className="holiday-float-slow">
        <CrystalSnowflake
          cx={252}
          cy={124}
          scale={0.96}
          rotation={15}
          stroke={`url(#${frostId})`}
          coreFill="#ffffff"
        />
      </g>

      {/* Secondary delicate snowflake */}
      <g opacity="0.46" className="holiday-float">
        <CrystalSnowflake
          cx={192}
          cy={220}
          scale={0.34}
          rotation={30}
          stroke={`url(#${frostId})`}
          coreFill="#e2f7ee"
        />
      </g>

      {/* Hanging gilded bauble (left-mid) */}
      <g className="holiday-sway">
        <line x1="154" y1="0" x2="154" y2="82" stroke={`url(#${goldId})`} strokeWidth="0.9" strokeOpacity="0.65" />
        <rect x="148.5" y="81" width="11" height="6" rx="1.5" fill={`url(#${goldId})`} fillOpacity="0.72" />
        <circle
          cx="154"
          cy="106"
          r="19"
          fill={`url(#${baubleGoldId})`}
          stroke={`url(#${goldId})`}
          strokeWidth="1.15"
        />
        <path
          d="M 136 106 Q 154 114 172 106"
          stroke={`url(#${goldId})`}
          strokeWidth="0.85"
          strokeOpacity="0.6"
        />
        <path
          d="M 137 100 Q 154 108 171 100"
          stroke={`url(#${goldId})`}
          strokeWidth="0.7"
          strokeOpacity="0.4"
          strokeDasharray="2 3"
        />
        <path
          d="M 145 94 A 13 13 0 0 1 153 91"
          stroke="#ffffff"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeOpacity="0.7"
        />
      </g>

      {/* Hanging frosted bauble (far-right) */}
      <g className="holiday-sway-delayed">
        <line x1="326" y1="0" x2="326" y2="148" stroke={`url(#${goldId})`} strokeWidth="0.8" strokeOpacity="0.52" />
        <rect x="321.5" y="147" width="9" height="5" rx="1.2" fill={`url(#${goldId})`} fillOpacity="0.68" />
        <circle
          cx="326"
          cy="168"
          r="16"
          fill={`url(#${baubleFrostId})`}
          stroke={`url(#${frostId})`}
          strokeWidth="1"
        />
        <FourPointStar x={326} y={168} r={6} fill="#ffffff" />
        <path
          d="M 318 159 A 10 10 0 0 1 325 156"
          stroke="#ffffff"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeOpacity="0.65"
        />
      </g>

      {/* Twinkling starlight & soft snow motes */}
      <FourPointStar x={182} y={54} r={6.5} fill="#fff3cf" className="holiday-twinkle" />
      <FourPointStar x={98} y={156} r={4.5} fill="#e2f7ee" className="holiday-twinkle-delayed" />
      <FourPointStar x={218} y={266} r={5} fill="#f3cf85" className="holiday-twinkle" />
      <circle cx="156" cy="176" r="2.2" fill="#ffffff" fillOpacity="0.55" />
      <circle cx="304" cy="68" r="1.8" fill="#fef3c7" fillOpacity="0.65" />
      <circle cx="232" cy="212" r="1.6" fill="#ffffff" fillOpacity="0.48" />
      <circle cx="114" cy="222" r="1.4" fill="#d1fae5" fillOpacity="0.45" />
    </svg>
  );
}

function TetArtwork({ id }: { id: string }) {
  const glowId = `${id}-tet-glow`;
  const goldId = `${id}-tet-gold`;
  const petalId = `${id}-tet-petal`;
  const lanternId = `${id}-tet-lantern`;

  return (
    <svg
      viewBox="0 0 360 320"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="holiday-decoration-svg"
    >
      <defs>
        <radialGradient id={glowId} cx="72%" cy="42%" r="55%">
          <stop offset="0%" stopColor="#fde68a" stopOpacity="0.28" />
          <stop offset="50%" stopColor="#fb923c" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#fb923c" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={goldId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fff5d4" />
          <stop offset="52%" stopColor="#f6cc76" />
          <stop offset="100%" stopColor="#d99a44" />
        </linearGradient>
        <radialGradient id={petalId} cx="50%" cy="65%" r="65%">
          <stop offset="0%" stopColor="#fff3c4" stopOpacity="0.52" />
          <stop offset="65%" stopColor="#f8b98a" stopOpacity="0.26" />
          <stop offset="100%" stopColor="#f29979" stopOpacity="0.12" />
        </radialGradient>
        <radialGradient id={lanternId} cx="45%" cy="40%" r="65%">
          <stop offset="0%" stopColor="#fff4c7" stopOpacity="0.52" />
          <stop offset="55%" stopColor="#f59e6c" stopOpacity="0.26" />
          <stop offset="100%" stopColor="#dc5e47" stopOpacity="0.12" />
        </radialGradient>
      </defs>

      {/* Warm golden spring aura */}
      <circle cx="256" cy="136" r="148" fill={`url(#${glowId})`} />

      {/* Moon-gate auspicious medallion ring */}
      <circle
        cx="248"
        cy="138"
        r="92"
        stroke={`url(#${goldId})`}
        strokeWidth="0.9"
        strokeOpacity="0.34"
      />
      <circle
        cx="248"
        cy="138"
        r="102"
        stroke={`url(#${goldId})`}
        strokeWidth="0.7"
        strokeOpacity="0.24"
        strokeDasharray="4 5"
      />

      {/* Auspicious cloud wisps (vân mây) */}
      <g opacity="0.42" stroke={`url(#${goldId})`} strokeWidth="1.05" strokeLinecap="round">
        <path d="M 96 248 H 148 C 156 248 160 242 156 237 C 152 232 144 234 144 240" />
        <path d="M 118 258 H 178 C 188 258 192 250 186 245 C 180 240 171 244 172 251" />
        <path d="M 278 274 H 334 C 342 274 346 268 341 263" />
      </g>

      {/* Sweeping Mai/Đào blossom branch */}
      <g stroke={`url(#${goldId})`} strokeLinecap="round" strokeLinejoin="round">
        <path
          d="M 362 42 C 322 58 292 84 252 106 C 218 124 184 134 142 144"
          strokeWidth="2.1"
          strokeOpacity="0.72"
        />
        <path
          d="M 284 86 C 266 64 244 52 214 48"
          strokeWidth="1.35"
          strokeOpacity="0.6"
        />
        <path
          d="M 232 115 C 246 138 254 156 266 172"
          strokeWidth="1.2"
          strokeOpacity="0.54"
        />
      </g>

      {/* Unopened blossom buds */}
      <ellipse cx="212" cy="48" rx="4.5" ry="2.8" transform="rotate(-14 212 48)" fill={`url(#${petalId})`} stroke={`url(#${goldId})`} strokeWidth="0.9" />
      <ellipse cx="140" cy="145" rx="4.5" ry="2.8" transform="rotate(-12 140 145)" fill={`url(#${petalId})`} stroke={`url(#${goldId})`} strokeWidth="0.9" />
      <ellipse cx="332" cy="60" rx="4" ry="2.6" transform="rotate(-32 332 60)" fill={`url(#${petalId})`} stroke={`url(#${goldId})`} strokeWidth="0.85" />

      {/* Layered 5-petal Tết blossoms */}
      <Blossom cx={232} cy={112} scale={1.06} rotation={-12} petalFill={`url(#${petalId})`} stroke={`url(#${goldId})`} centerFill="#fff2bd" />
      <Blossom cx={292} cy={76} scale={0.78} rotation={24} petalFill={`url(#${petalId})`} stroke={`url(#${goldId})`} centerFill="#fff2bd" />
      <Blossom cx={176} cy={136} scale={0.68} rotation={10} petalFill={`url(#${petalId})`} stroke={`url(#${goldId})`} centerFill="#fde68a" />
      <Blossom cx={256} cy={166} scale={0.56} rotation={38} petalFill={`url(#${petalId})`} stroke={`url(#${goldId})`} centerFill="#fde68a" />

      {/* Hanging silk Tết lantern */}
      <g className="holiday-sway">
        <line x1="308" y1="84" x2="308" y2="138" stroke={`url(#${goldId})`} strokeWidth="0.95" strokeOpacity="0.72" />
        <rect x="299" y="138" width="18" height="5" rx="1.6" fill={`url(#${goldId})`} fillOpacity="0.8" />
        <ellipse
          cx="308"
          cy="169"
          rx="23"
          ry="26"
          fill={`url(#${lanternId})`}
          stroke={`url(#${goldId})`}
          strokeWidth="1.2"
        />
        {/* Lantern silk ribs */}
        <ellipse cx="308" cy="169" rx="13" ry="26" stroke={`url(#${goldId})`} strokeWidth="0.85" strokeOpacity="0.58" />
        <line x1="308" y1="143" x2="308" y2="195" stroke={`url(#${goldId})`} strokeWidth="0.8" strokeOpacity="0.5" />
        <polygon
          points="308,161 314.5,169 308,177 301.5,169"
          fill="#fff3c4"
          fillOpacity="0.34"
          stroke={`url(#${goldId})`}
          strokeWidth="0.8"
        />
        <rect x="300" y="194" width="16" height="4.5" rx="1.5" fill={`url(#${goldId})`} fillOpacity="0.8" />
        {/* Flowing silk tassel */}
        <circle cx="308" cy="202" r="2.4" fill={`url(#${goldId})`} />
        <line x1="308" y1="205" x2="308" y2="229" stroke={`url(#${goldId})`} strokeWidth="1.1" strokeOpacity="0.78" />
        <line x1="305" y1="206" x2="303" y2="225" stroke={`url(#${goldId})`} strokeWidth="0.8" strokeOpacity="0.55" />
        <line x1="311" y1="206" x2="313" y2="225" stroke={`url(#${goldId})`} strokeWidth="0.8" strokeOpacity="0.55" />
      </g>

      {/* Drifting golden petals & sparkles */}
      <g className="holiday-float">
        <path d="M 122 184 C 127 178 134 180 132 187 C 128 190 123 189 122 184 Z" fill="#fde68a" fillOpacity="0.55" />
        <path d="M 206 218 C 211 213 217 215 215 221 C 211 224 207 222 206 218 Z" fill="#f8b98a" fillOpacity="0.5" />
      </g>
      <FourPointStar x={174} y={76} r={6} fill="#fff3c4" className="holiday-twinkle" />
      <FourPointStar x={144} y={208} r={4.5} fill="#f6cc76" className="holiday-twinkle-delayed" />
      <FourPointStar x={246} y={232} r={5} fill="#fff3c4" className="holiday-twinkle" />
      <circle cx="198" cy="184" r="1.8" fill="#fde68a" fillOpacity="0.62" />
      <circle cx="332" cy="116" r="1.6" fill="#fff3c4" fillOpacity="0.55" />
    </svg>
  );
}

function MidAutumnArtwork({ id }: { id: string }) {
  const glowId = `${id}-ma-glow`;
  const moonId = `${id}-ma-moon`;
  const goldId = `${id}-ma-gold`;
  const cloudId = `${id}-ma-cloud`;

  return (
    <svg
      viewBox="0 0 360 320"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="holiday-decoration-svg"
    >
      <defs>
        <radialGradient id={glowId} cx="70%" cy="38%" r="54%">
          <stop offset="0%" stopColor="#fef08a" stopOpacity="0.3" />
          <stop offset="48%" stopColor="#e0f2fe" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#e0f2fe" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={moonId} cx="38%" cy="34%" r="68%">
          <stop offset="0%" stopColor="#fffbeb" stopOpacity="0.72" />
          <stop offset="58%" stopColor="#f7d582" stopOpacity="0.36" />
          <stop offset="100%" stopColor="#e2b454" stopOpacity="0.16" />
        </radialGradient>
        <linearGradient id={goldId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fff7d6" />
          <stop offset="55%" stopColor="#f5d27e" />
          <stop offset="100%" stopColor="#cfa04d" />
        </linearGradient>
        <linearGradient id={cloudId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.06" />
          <stop offset="50%" stopColor="#eef6ff" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#fde68a" stopOpacity="0.12" />
        </linearGradient>
      </defs>

      {/* Luminous harvest moon aura */}
      <circle cx="256" cy="116" r="144" fill={`url(#${glowId})`} />

      {/* Astronomical halo rings */}
      <circle cx="256" cy="116" r="82" stroke={`url(#${goldId})`} strokeWidth="0.75" strokeOpacity="0.32" strokeDasharray="2 5" />
      <circle cx="256" cy="116" r="104" stroke="#eef6ff" strokeWidth="0.65" strokeOpacity="0.16" />

      {/* Full Harvest Moon */}
      <circle
        cx="256"
        cy="116"
        r="56"
        fill={`url(#${moonId})`}
        stroke={`url(#${goldId})`}
        strokeWidth="1.2"
        strokeOpacity="0.78"
      />
      {/* Subtle inner moon shimmer */}
      <path
        d="M 226 84 A 44 44 0 0 1 282 80"
        stroke="#ffffff"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeOpacity="0.5"
      />
      <circle cx="274" cy="108" r="9" fill="#ffffff" fillOpacity="0.09" />
      <circle cx="242" cy="134" r="6" fill="#ffffff" fillOpacity="0.08" />

      {/* Layered scrolled clouds drifting across the moon */}
      <g className="holiday-float-slow">
        <path
          d="M 186 164 C 194 150 212 148 224 155 C 234 142 256 142 268 153 C 280 148 296 153 302 164 C 314 164 322 172 318 180 H 180 C 174 174 178 164 186 164 Z"
          fill={`url(#${cloudId})`}
          stroke={`url(#${goldId})`}
          strokeWidth="0.95"
          strokeOpacity="0.56"
        />
        <path
          d="M 214 196 H 294 C 304 196 310 189 304 184 C 299 180 291 183 292 189"
          stroke={`url(#${goldId})`}
          strokeWidth="0.95"
          strokeLinecap="round"
          strokeOpacity="0.46"
        />
        <path
          d="M 232 208 H 326 C 334 208 338 202 333 198"
          stroke="#eef6ff"
          strokeWidth="0.8"
          strokeLinecap="round"
          strokeOpacity="0.34"
        />
      </g>

      {/* Vietnamese Star Lantern (Đèn Ông Sao) */}
      <g className="holiday-sway">
        <line x1="170" y1="0" x2="170" y2="122" stroke={`url(#${goldId})`} strokeWidth="0.9" strokeOpacity="0.65" />
        <circle cx="170" cy="124" r="2.8" fill="none" stroke={`url(#${goldId})`} strokeWidth="1" />
        {/* 5-point star lantern */}
        <g transform="translate(170 158) scale(0.86)">
          <polygon
            points="0,-38 10,-12 37,-12 15,5 23,31 0,15 -23,31 -15,5 -37,-12 -10,-12"
            fill={`url(#${moonId})`}
            fillOpacity="0.72"
            stroke={`url(#${goldId})`}
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
          {/* Bamboo frame cross-lines */}
          <line x1="0" y1="-38" x2="0" y2="15" stroke={`url(#${goldId})`} strokeWidth="0.7" strokeOpacity="0.55" />
          <line x1="37" y1="-12" x2="-23" y2="31" stroke={`url(#${goldId})`} strokeWidth="0.7" strokeOpacity="0.45" />
          <line x1="-37" y1="-12" x2="23" y2="31" stroke={`url(#${goldId})`} strokeWidth="0.7" strokeOpacity="0.45" />
          <circle cx="0" cy="-2" r="6" fill="#fffbeb" fillOpacity="0.55" />
          <circle cx="0" cy="-2" r="2.2" fill="#ffffff" />
        </g>
        {/* Tassel below star lantern */}
        <line x1="170" y1="175" x2="170" y2="206" stroke={`url(#${goldId})`} strokeWidth="1" strokeOpacity="0.7" />
        <line x1="167" y1="186" x2="165" y2="202" stroke={`url(#${goldId})`} strokeWidth="0.8" strokeOpacity="0.48" />
        <line x1="173" y1="186" x2="175" y2="202" stroke={`url(#${goldId})`} strokeWidth="0.8" strokeOpacity="0.48" />
      </g>

      {/* Distant floating sky lantern */}
      <g className="holiday-float" opacity="0.52">
        <path
          d="M 284 240 C 284 232 298 232 298 240 L 296 254 H 286 Z"
          fill={`url(#${moonId})`}
          stroke={`url(#${goldId})`}
          strokeWidth="0.9"
        />
        <ellipse cx="291" cy="254" rx="5" ry="1.8" fill="#fffbeb" fillOpacity="0.65" />
      </g>

      {/* Starlight motes */}
      <FourPointStar x={196} y={62} r={6} fill="#fff7d6" className="holiday-twinkle" />
      <FourPointStar x={106} y={122} r={4.5} fill="#eef6ff" className="holiday-twinkle-delayed" />
      <FourPointStar x={224} y={248} r={5.5} fill="#f5d27e" className="holiday-twinkle" />
      <circle cx="322" cy="72" r="2" fill="#fffbeb" fillOpacity="0.7" />
      <circle cx="176" cy="244" r="1.6" fill="#eef6ff" fillOpacity="0.52" />
      <circle cx="122" cy="198" r="1.4" fill="#fde68a" fillOpacity="0.48" />
    </svg>
  );
}

function HalloweenArtwork({ id }: { id: string }) {
  const glowId = `${id}-hw-glow`;
  const amberId = `${id}-hw-amber`;
  const moonId = `${id}-hw-moon`;
  const pumpkinId = `${id}-hw-pumpkin`;

  return (
    <svg
      viewBox="0 0 360 320"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="holiday-decoration-svg"
    >
      <defs>
        <radialGradient id={glowId} cx="68%" cy="42%" r="55%">
          <stop offset="0%" stopColor="#fdba74" stopOpacity="0.26" />
          <stop offset="52%" stopColor="#f59e0b" stopOpacity="0.09" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={amberId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffedd5" />
          <stop offset="50%" stopColor="#f6b868" />
          <stop offset="100%" stopColor="#d97736" />
        </linearGradient>
        <radialGradient id={moonId} cx="42%" cy="38%" r="65%">
          <stop offset="0%" stopColor="#fff7ed" stopOpacity="0.7" />
          <stop offset="60%" stopColor="#fed7aa" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#fb923c" stopOpacity="0.1" />
        </radialGradient>
        <radialGradient id={pumpkinId} cx="50%" cy="45%" r="60%">
          <stop offset="0%" stopColor="#ffedd5" stopOpacity="0.46" />
          <stop offset="55%" stopColor="#f59e42" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#c2591a" stopOpacity="0.1" />
        </radialGradient>
      </defs>

      {/* Atmospheric autumn ember aura */}
      <circle cx="248" cy="134" r="144" fill={`url(#${glowId})`} />

      {/* Art-Deco geometric cobweb in top-right corner */}
      <g stroke={`url(#${amberId})`} strokeWidth="0.75" strokeOpacity="0.34">
        <line x1="360" y1="0" x2="250" y2="24" />
        <line x1="360" y1="0" x2="274" y2="70" />
        <line x1="360" y1="0" x2="316" y2="108" />
        <line x1="360" y1="0" x2="348" y2="124" />
        <path d="M 322 8 Q 326 24 334 36 Q 344 42 356 44" />
        <path d="M 290 15 Q 298 40 314 58 Q 332 68 353 74" />
        <path d="M 258 22 Q 272 56 296 84 Q 322 98 350 106" />
      </g>

      {/* Celestial arc framing crescent moon */}
      <circle cx="242" cy="100" r="76" stroke={`url(#${amberId})`} strokeWidth="0.7" strokeOpacity="0.26" strokeDasharray="3 5" />

      {/* Luminous Harvest Crescent Moon */}
      <path
        d="M 262 54 A 46 46 0 1 0 285 128 A 34 34 0 1 1 262 54 Z"
        fill={`url(#${moonId})`}
        stroke={`url(#${amberId})`}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />

      {/* Silhouetted bats in graceful flight across the moonbeam */}
      <g fill="#ffedd5" fillOpacity="0.62" className="holiday-float-slow">
        <path d="M 190 88 Q 180 78 168 85 Q 177 87 182 93 Q 187 89 190 93 Q 193 89 198 93 Q 203 87 212 85 Q 200 78 190 88 Z" />
        <path
          d="M 222 60 Q 215 53 206 58 Q 213 59 216 64 Q 220 61 222 64 Q 224 61 228 64 Q 231 59 238 58 Q 229 53 222 60 Z"
          fillOpacity="0.46"
        />
        <path
          d="M 156 120 Q 150 114 142 118 Q 148 119 151 123 Q 154 121 156 123 Q 158 121 161 123 Q 164 119 170 118 Q 162 114 156 120 Z"
          fillOpacity="0.38"
        />
      </g>

      {/* Sculpted botanical harvest pumpkin lantern (lower-right, clear of footer link) */}
      <g transform="translate(280 202) scale(0.84)">
        {/* Curled botanical stem & tendril */}
        <path
          d="M -2 -34 C -2 -46 6 -52 14 -50 C 10 -46 6 -42 6 -34"
          stroke={`url(#${amberId})`}
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M 8 -40 C 18 -46 28 -42 26 -34 C 24 -28 18 -30 20 -35"
          stroke={`url(#${amberId})`}
          strokeWidth="0.95"
          strokeLinecap="round"
          strokeOpacity="0.65"
        />
        {/* Outer pumpkin ribs */}
        <ellipse cx="-24" cy="0" rx="22" ry="30" fill={`url(#${pumpkinId})`} stroke={`url(#${amberId})`} strokeWidth="1.05" />
        <ellipse cx="24" cy="0" rx="22" ry="30" fill={`url(#${pumpkinId})`} stroke={`url(#${amberId})`} strokeWidth="1.05" />
        <ellipse cx="-11" cy="1" rx="20" ry="33" fill={`url(#${pumpkinId})`} stroke={`url(#${amberId})`} strokeWidth="1.15" />
        <ellipse cx="11" cy="1" rx="20" ry="33" fill={`url(#${pumpkinId})`} stroke={`url(#${amberId})`} strokeWidth="1.15" />
        <ellipse cx="0" cy="2" rx="14" ry="35" fill={`url(#${pumpkinId})`} stroke={`url(#${amberId})`} strokeWidth="1.3" />
        {/* Warm inner diamond ember glow */}
        <polygon points="0,-10 7,2 0,14 -7,2" fill="#fff7ed" fillOpacity="0.36" />
      </g>

      {/* Drifting autumn ember & starlight motes */}
      <FourPointStar x={162} y={62} r={5.5} fill="#ffedd5" className="holiday-twinkle" />
      <FourPointStar x={122} y={182} r={4.5} fill="#f6b868" className="holiday-twinkle-delayed" />
      <FourPointStar x={196} y={236} r={5} fill="#ffedd5" className="holiday-twinkle" />
      <circle cx="314" cy="158" r="2" fill="#fed7aa" fillOpacity="0.6" />
      <circle cx="182" cy="172" r="1.6" fill="#ffedd5" fillOpacity="0.48" />
      <circle cx="222" cy="272" r="1.5" fill="#f6b868" fillOpacity="0.46" />
    </svg>
  );
}

const SEASON_ARTWORK: Record<HolidaySeason, ({ id }: { id: string }) => React.JSX.Element> = {
  christmas: ChristmasArtwork,
  tet: TetArtwork,
  'mid-autumn': MidAutumnArtwork,
  halloween: HalloweenArtwork,
};

export function HeroDecoration({ season: seasonOverride }: HeroDecorationProps = {}) {
  const uid = useId();
  const season = seasonOverride !== undefined ? seasonOverride : getHolidaySeason();

  if (!season) {
    return (
      <div aria-hidden="true" className="hero-grid-overlay pointer-events-none absolute inset-0" />
    );
  }

  const Artwork = SEASON_ARTWORK[season];

  return (
    <div
      aria-hidden="true"
      className="holiday-decoration pointer-events-none absolute inset-0"
      data-holiday={season}
    >
      <div className="holiday-decoration-grid" />
      <div className="holiday-decoration-art">
        <Artwork id={uid} />
      </div>
    </div>
  );
}
