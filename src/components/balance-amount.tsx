'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useUserPreferences } from '@/components/user-preferences-provider';
import { formatVnd } from '@/lib/money';

interface BalanceAmountProps {
  amount: number;
  className?: string;
}

export function BalanceAmount({ amount, className }: BalanceAmountProps) {
  const { balancesHidden } = useUserPreferences();

  if (balancesHidden) {
    return (
      <span className={className} aria-label="Số dư đang ẩn">
        •••••• ₫
      </span>
    );
  }

  return <span className={className}>{formatVnd(amount)}</span>;
}

interface PrivacyToggleButtonProps {
  variant?: 'icon' | 'hero';
  size?: 'sm' | 'md';
}

export function PrivacyToggleButton({ variant = 'icon', size = 'md' }: PrivacyToggleButtonProps) {
  const { balancesHidden, toggleBalancesHidden } = useUserPreferences();
  const label = balancesHidden ? 'Hiện số dư' : 'Ẩn số dư';

  if (variant === 'hero') {
    return (
      <button
        type="button"
        onClick={toggleBalancesHidden}
        aria-label={label}
        aria-pressed={balancesHidden}
        title={label}
        className="inline-flex h-8 w-8 shrink-0 touch-manipulation items-center justify-center rounded-full bg-white/15 text-white ring-1 ring-white/20 transition-all hover:bg-white/25 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
      >
        {balancesHidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
      </button>
    );
  }

  const sizeClass =
    size === 'sm' ? 'h-8 w-8 min-[400px]:h-9 min-[400px]:w-9' : 'h-10 w-10 sm:h-9 sm:w-9';

  return (
    <button
      type="button"
      onClick={toggleBalancesHidden}
      aria-label={label}
      aria-pressed={balancesHidden}
      title={label}
      className={`inline-flex ${sizeClass} shrink-0 touch-manipulation items-center justify-center rounded-xl border border-stone-200/90 bg-white text-stone-600 shadow-2xs transition-all hover:bg-stone-100 hover:text-stone-900 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800 dark:hover:text-stone-100 dark:focus-visible:ring-accent-400`}
    >
      {balancesHidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
    </button>
  );
}
