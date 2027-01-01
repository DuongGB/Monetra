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
  size?: 'xs' | 'sm' | 'md';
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
        className="inline-flex h-10 w-10 shrink-0 touch-manipulation items-center justify-center rounded-full bg-white/12 text-white ring-1 ring-white/20 backdrop-blur-md transition-all hover:bg-white/22 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 sm:h-9 sm:w-9"
      >
        {balancesHidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
      </button>
    );
  }

  const sizeClass =
    size === 'xs'
      ? 'h-8 w-8 rounded-full'
      : size === 'sm'
        ? 'h-10 w-10 rounded-xl sm:h-9 sm:w-9'
        : 'h-10 w-10 rounded-xl sm:h-9 sm:w-9';
  const iconClass = size === 'xs' ? 'h-3.5 w-3.5' : 'h-[17px] w-[17px]';

  return (
    <button
      type="button"
      onClick={toggleBalancesHidden}
      aria-label={label}
      aria-pressed={balancesHidden}
      title={label}
      className={`btn-luxury-secondary inline-flex ${sizeClass} shrink-0 touch-manipulation items-center justify-center text-[var(--muted)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400`}
    >
      {balancesHidden ? <Eye className={iconClass} /> : <EyeOff className={iconClass} />}
    </button>
  );
}
