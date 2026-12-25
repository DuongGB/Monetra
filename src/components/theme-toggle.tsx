'use client';

import { Moon, Sun } from 'lucide-react';
import { toast } from 'sonner';
import { type ThemePreference, useTheme } from './theme-provider';
import { useOptionalUserPreferences } from './user-preferences-provider';

interface ThemeToggleProps {
  variant?: 'icon' | 'segmented';
  size?: 'sm' | 'md';
  surface?: 'default' | 'overlay';
}

const OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'light', label: 'Sáng' },
  { value: 'dark', label: 'Tối' },
  { value: 'system', label: 'Hệ thống' },
];

export function ThemeToggle({
  variant = 'icon',
  size = 'md',
  surface = 'default',
}: ThemeToggleProps) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const prefsCtx = useOptionalUserPreferences();

  const persistTheme = (next: ThemePreference) => {
    if (!prefsCtx) return;
    void prefsCtx.updatePreferences({ theme: next }).then((res) => {
      if (!res.ok) {
        toast.error(res.error.message);
      }
    });
  };

  const handleSelectTheme = (next: ThemePreference) => {
    if (prefsCtx) {
      persistTheme(next);
    } else {
      setTheme(next);
    }
  };

  const handleToggleTheme = () => {
    const next: ThemePreference = resolvedTheme === 'dark' ? 'light' : 'dark';
    if (prefsCtx) {
      persistTheme(next);
    } else {
      setTheme(next);
    }
  };

  if (variant === 'segmented') {
    return (
      <div
        role="group"
        aria-label="Chọn giao diện"
        className="grid grid-cols-3 gap-0.5 rounded-xl bg-[var(--surface-subtle)] p-1 ring-1 ring-[var(--border)]"
      >
        {OPTIONS.map((opt) => {
          const active = theme === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => handleSelectTheme(opt.value)}
              aria-pressed={active}
              className={`rounded-[9px] px-2 py-1.5 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400 ${
                active
                  ? 'bg-[var(--surface-elevated)] text-[var(--text)] shadow-xs ring-1 ring-[var(--border)]'
                  : 'text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    );
  }

  const sizeClass = size === 'sm' ? 'h-10 w-10 sm:h-9 sm:w-9' : 'h-10 w-10 sm:h-9 sm:w-9';
  const surfaceClass =
    surface === 'overlay'
      ? 'border border-white/24 bg-black/24 text-white/95 shadow-sm backdrop-blur-md transition-colors hover:bg-black/38 hover:text-white active:scale-95'
      : 'btn-luxury-secondary text-[var(--muted)] hover:text-[var(--text)]';

  return (
    <button
      type="button"
      onClick={handleToggleTheme}
      aria-label={
        resolvedTheme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'
      }
      title={resolvedTheme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'}
      className={`${surfaceClass} inline-flex ${sizeClass} shrink-0 touch-manipulation items-center justify-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400`}
    >
      {resolvedTheme === 'dark' ? (
        <Sun className="h-[17px] w-[17px]" />
      ) : (
        <Moon className="h-[17px] w-[17px]" />
      )}
    </button>
  );
}
