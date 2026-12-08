'use client';

import { Moon, Sun } from 'lucide-react';
import { toast } from 'sonner';
import { type ThemePreference, useTheme } from './theme-provider';
import { useOptionalUserPreferences } from './user-preferences-provider';

interface ThemeToggleProps {
  variant?: 'icon' | 'segmented';
  size?: 'sm' | 'md';
}

const OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'light', label: 'Sáng' },
  { value: 'dark', label: 'Tối' },
  { value: 'system', label: 'Hệ thống' },
];

export function ThemeToggle({ variant = 'icon', size = 'md' }: ThemeToggleProps) {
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
        className="grid grid-cols-3 gap-0.5 rounded-full bg-stone-100 p-1 dark:bg-stone-800/90"
      >
        {OPTIONS.map((opt) => {
          const active = theme === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => handleSelectTheme(opt.value)}
              aria-pressed={active}
              className={`rounded-full px-2 py-1.5 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400 ${
                active
                  ? 'bg-white text-stone-900 shadow-xs dark:bg-stone-950 dark:text-stone-100'
                  : 'text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    );
  }

  const sizeClass =
    size === 'sm' ? 'h-8 w-8 min-[400px]:h-9 min-[400px]:w-9' : 'h-10 w-10 sm:h-9 sm:w-9';

  return (
    <button
      type="button"
      onClick={handleToggleTheme}
      aria-label={
        resolvedTheme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'
      }
      title={resolvedTheme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'}
      className={`inline-flex ${sizeClass} shrink-0 touch-manipulation items-center justify-center rounded-xl border border-stone-200/90 bg-white text-stone-600 shadow-2xs transition-all hover:bg-stone-100 hover:text-stone-900 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800 dark:hover:text-stone-100 dark:focus-visible:ring-accent-400`}
    >
      {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}
