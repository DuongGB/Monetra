'use client';
import { Check, Monitor, Moon, Palette, Sun } from 'lucide-react';
import { toast } from 'sonner';
import { useUserPreferences } from '@/components/user-preferences-provider';
import {
  ACCENT_LABELS,
  AUTOMATIC_WALLET_LABEL,
  THEME_LABELS,
  TRANSACTION_TYPE_LABELS,
} from '@/features/settings/preference-labels';
import {
  ACCENT_COLORS,
  THEME_PREFERENCES,
  type AccentColor,
  type DefaultTransactionType,
  type ThemePreference,
  type UpdatePreferencesInput,
} from '@/features/settings/schema';
import type { WalletOptionDto } from '@/features/wallets/schema';
import { CARD_CLASS, INPUT_CLASS } from './settings-styles';

const THEME_META: Record<ThemePreference, { label: string; icon: typeof Sun }> = {
  light: { label: THEME_LABELS.light, icon: Sun },
  dark: { label: THEME_LABELS.dark, icon: Moon },
  system: { label: THEME_LABELS.system, icon: Monitor },
};

const ACCENT_META: Record<AccentColor, { label: string; hex: string }> = {
  emerald: { label: ACCENT_LABELS.emerald, hex: '#0f7a53' },
  blue: { label: ACCENT_LABELS.blue, hex: '#2359c8' },
  violet: { label: ACCENT_LABELS.violet, hex: '#663ec6' },
  amber: { label: ACCENT_LABELS.amber, hex: '#ab6214' },
  rose: { label: ACCENT_LABELS.rose, hex: '#b62a50' },
};

const DEFAULT_TX_OPTIONS: { value: DefaultTransactionType; label: string }[] = [
  { value: 'expense', label: TRANSACTION_TYPE_LABELS.expense },
  { value: 'income', label: TRANSACTION_TYPE_LABELS.income },
];

export function PersonalizationCard({ wallets }: { wallets: WalletOptionDto[] }) {
  const { preferences, updatePreferences } = useUserPreferences();
  const activeWallets = wallets.filter((w) => !w.archivedAt);

  const selectedWalletValue =
    preferences.defaultWalletId && activeWallets.some((w) => w.id === preferences.defaultWalletId)
      ? preferences.defaultWalletId
      : '';

  async function applyPreference(patch: UpdatePreferencesInput) {
    const res = await updatePreferences(patch);
    if (!res.ok) {
      toast.error(res.error.message);
    }
  }

  return (
    <section aria-labelledby="settings-personalization-heading" className={CARD_CLASS}>
      <div className="flex items-start gap-3.5">
        <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-50 text-accent-800 ring-1 ring-accent-200/70 dark:bg-accent-950/60 dark:text-accent-300 dark:ring-accent-800/50">
          <Palette className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2
            id="settings-personalization-heading"
            className="text-base font-semibold tracking-tight text-[var(--text)]"
          >
            Cá nhân hóa
          </h2>
          <p className="mt-0.5 text-sm text-[var(--muted)]">
            Tùy chỉnh giao diện, màu nhấn, quyền riêng tư và giá trị mặc định khi ghi chép.
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-6">
        {/* Theme */}
        <div>
          <span className="block text-sm font-medium text-[var(--text-secondary)]">Giao diện</span>
          <div
            role="group"
            aria-label="Giao diện"
            className="mt-2 grid grid-cols-3 gap-1 rounded-xl bg-[var(--surface-subtle)] p-1 ring-1 ring-[var(--border)]"
          >
            {THEME_PREFERENCES.map((value) => {
              const { label, icon: Icon } = THEME_META[value];
              const active = preferences.theme === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => void applyPreference({ theme: value })}
                  className={`inline-flex min-h-10 touch-manipulation items-center justify-center gap-1.5 rounded-[9px] px-3 py-2 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400 ${
                    active
                      ? 'bg-[var(--surface-elevated)] text-[var(--text)] shadow-xs ring-1 ring-[var(--border)]'
                      : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Accent Color */}
        <div>
          <span className="block text-sm font-medium text-[var(--text-secondary)]">Màu nhấn</span>
          <div
            role="group"
            aria-label="Màu nhấn"
            className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-5"
          >
            {ACCENT_COLORS.map((value) => {
              const { label, hex } = ACCENT_META[value];
              const active = preferences.accentColor === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => void applyPreference({ accentColor: value })}
                  className={`flex min-h-11 touch-manipulation items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-sm font-medium transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400 ${
                    active
                      ? 'border-accent-700 bg-accent-50/80 text-[var(--text)] ring-1 ring-accent-700/25 dark:border-accent-400 dark:bg-accent-950/50 dark:ring-accent-400/30'
                      : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
                  }`}
                >
                  <span
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-white shadow-xs ring-2 ring-white/40 dark:ring-black/30"
                    style={{ backgroundColor: hex }}
                    aria-hidden="true"
                  >
                    {active && <Check className="h-3 w-3 stroke-[3]" />}
                  </span>
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Privacy Mode — iOS-style tactile switch */}
        <div className="flex items-start justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)]/65 p-4">
          <div className="space-y-1">
            <p id="settings-privacy-label" className="text-sm font-medium text-[var(--text)]">
              Ẩn số dư mặc định khi mở ứng dụng
            </p>
            <p id="settings-privacy-desc" className="text-xs leading-relaxed text-[var(--muted)]">
              Tự động che tổng số dư và số dư từng ví trên Tổng quan và trang Ví khi bạn mở ứng
              dụng.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preferences.hideBalancesByDefault}
            aria-labelledby="settings-privacy-label"
            aria-describedby="settings-privacy-desc"
            onClick={() =>
              void applyPreference({
                hideBalancesByDefault: !preferences.hideBalancesByDefault,
              })
            }
            className={`relative mt-0.5 inline-flex h-7 w-12 shrink-0 cursor-pointer touch-manipulation items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 focus-visible:ring-offset-2 dark:focus-visible:ring-accent-400 dark:focus-visible:ring-offset-stone-900 ${
              preferences.hideBalancesByDefault
                ? 'bg-accent-800 dark:bg-accent-500'
                : 'bg-[var(--border-strong)]'
            }`}
          >
            <span
              aria-hidden="true"
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                preferences.hideBalancesByDefault ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* Default Wallet */}
        <div>
          <label
            htmlFor="settings-default-wallet"
            className="block text-sm font-medium text-[var(--text-secondary)]"
          >
            Ví mặc định khi thêm giao dịch
          </label>
          <select
            id="settings-default-wallet"
            value={selectedWalletValue}
            onChange={(e) => {
              const val = e.target.value;
              void applyPreference({ defaultWalletId: val === '' ? null : val });
            }}
            className={INPUT_CLASS}
          >
            <option value="">{AUTOMATIC_WALLET_LABEL}</option>
            {activeWallets.map((wallet) => (
              <option key={wallet.id} value={wallet.id}>
                {wallet.name}
              </option>
            ))}
          </select>
        </div>

        {/* Default Transaction Type */}
        <div>
          <span className="block text-sm font-medium text-[var(--text-secondary)]">
            Loại giao dịch mặc định
          </span>
          <div
            role="group"
            aria-label="Loại giao dịch mặc định"
            className="mt-2 grid grid-cols-2 gap-1 rounded-xl bg-[var(--surface-subtle)] p-1 ring-1 ring-[var(--border)]"
          >
            {DEFAULT_TX_OPTIONS.map((opt) => {
              const active = preferences.defaultTransactionType === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => void applyPreference({ defaultTransactionType: opt.value })}
                  className={`min-h-10 touch-manipulation rounded-[9px] px-3 py-2 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400 ${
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
        </div>
      </div>
    </section>
  );
}
