'use client';
import { Trash2 } from 'lucide-react';
import { useState, useTransition } from 'react';
import { AlertDialog } from '@/components/ui/alert-dialog';
import { deleteAccountAction } from '@/features/settings/actions';
import { ACCOUNT_DELETION_CONFIRMATION } from '@/features/settings/schema';
import { INPUT_CLASS } from './settings-styles';
import { FactorField } from '@/features/auth/components/factor-field';
import { MAX_PASSWORD_INPUT_LENGTH } from '@/lib/password-policy';

export function AccountDeletionCard({ accountId, mfaEnabled = false }: { accountId: string; mfaEnabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState(''); const [code, setCode] = useState(''); const [recovery, setRecovery] = useState(false);
  const [pending, startTransition] = useTransition();
  const canConfirm = confirmation === ACCOUNT_DELETION_CONFIRMATION && Boolean(password) && (!mfaEnabled || Boolean(code));

  function closeDialog() {
    setOpen(false);
    setConfirmation('');
    setPassword(''); setCode(''); setRecovery(false);
    setError(null);
  }

  function confirmDeletion() {
    if (!canConfirm || pending) return;

    setError(null);
    startTransition(async () => {
      try {
        const result = await deleteAccountAction({ accountId, confirmation, password, ...(mfaEnabled ? { factor: { kind: recovery ? 'recovery' : 'totp', code } } : {}) });
        if (!result.ok) {
          setError(result.error.message);
          return;
        }
        window.location.replace('/login');
      } catch {
        setError('Không thể xóa tài khoản. Vui lòng thử lại.');
      }
    });
  }

  return (
    <section
      aria-labelledby="settings-delete-account-heading"
      className="card-surface rounded-2xl border border-rose-200/80 p-5 sm:p-6 dark:border-rose-900/50"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-700 ring-1 ring-rose-600/15 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-400/20">
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="settings-delete-account-heading"
              className="text-base font-semibold tracking-tight text-[var(--text)]"
            >
              Xóa tài khoản
            </h2>
            <p className="mt-0.5 text-sm text-[var(--muted)]">
              Xóa vĩnh viễn tài khoản và dữ liệu của bạn.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-11 touch-manipulation items-center justify-center rounded-xl border border-rose-200/90 bg-rose-50/70 px-4 py-2 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-100 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 sm:min-h-10 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
        >
          Xóa tài khoản
        </button>
      </div>

      <AlertDialog
        open={open}
        onClose={closeDialog}
        onConfirm={confirmDeletion}
        title="Xóa tài khoản vĩnh viễn?"
        description="Tài khoản, thông tin đăng nhập, toàn bộ giao dịch, ví, danh mục và tùy chọn của bạn sẽ bị xóa vĩnh viễn. Bạn sẽ được đăng xuất trên mọi thiết bị."
        confirmLabel="Xóa tài khoản"
        confirmDisabled={!canConfirm}
        pending={pending}
      >
        <div className="mt-4">
          <label className="mb-4 block text-sm">Mật khẩu hiện tại<input type="password" autoComplete="current-password" maxLength={MAX_PASSWORD_INPUT_LENGTH} className={INPUT_CLASS} value={password} disabled={pending} onChange={e => setPassword(e.target.value)} /></label>
          {mfaEnabled && <FactorField code={code} onChange={setCode} recovery={recovery} onRecoveryChange={setRecovery} />}
          <label
            htmlFor="settings-delete-account-confirmation"
            className="block text-sm font-medium text-[var(--text-secondary)]"
          >
            Nhập{' '}
            <code className="font-semibold text-[var(--text)]">
              {ACCOUNT_DELETION_CONFIRMATION}
            </code>{' '}
            để xác nhận
          </label>
          <input
            id="settings-delete-account-confirmation"
            type="text"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            disabled={pending}
            value={confirmation}
            onChange={(event) => {
              setConfirmation(event.target.value);
              setError(null);
            }}
            className={INPUT_CLASS}
          />
          {error && (
            <p role="alert" className="mt-2 text-sm text-rose-700 dark:text-rose-300">
              {error}
            </p>
          )}
        </div>
      </AlertDialog>
    </section>
  );
}
