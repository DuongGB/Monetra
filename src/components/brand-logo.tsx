interface BrandLogoProps {
  size?: 'sm' | 'md';
  inverted?: boolean;
}

export function BrandLogo({ size = 'md', inverted = false }: BrandLogoProps) {
  const iconClass = size === 'sm' ? 'h-7 w-7 rounded-lg' : 'h-8 w-8 rounded-xl';
  const textClass = size === 'sm' ? 'text-lg' : 'text-[1.25rem]';

  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className={`inline-flex ${iconClass} items-center justify-center shadow-xs ${
          inverted
            ? 'bg-white/15 text-white ring-1 ring-white/20'
            : 'bg-emerald-900 text-white dark:bg-emerald-500 dark:text-stone-950'
        }`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M4.5 18V6.5l7.5 7 7.5-7V18" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span
        className={`${textClass} font-bold tracking-tight ${
          inverted ? 'text-white' : 'text-stone-900 dark:text-stone-50'
        }`}
      >
        Monetra
      </span>
    </span>
  );
}
