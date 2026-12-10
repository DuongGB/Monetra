'use client';
import { User as UserIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { updateProfileSchema } from '@/features/settings/schema';
import { authClient } from '@/lib/auth-client';
import type { SessionUser } from '@/lib/session';
import { CARD_CLASS, INPUT_CLASS, PRIMARY_BUTTON_CLASS } from './settings-styles';

export function ProfileCard({ user }: { user: SessionUser }) {
  const router = useRouter();
  const [name, setName] = useState(user.name);
  const [savedName, setSavedName] = useState(user.name);
  const [nameError, setNameError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const isUnchanged = name.trim() === savedName.trim();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setNameError(null);
    setFormError(null);

    const parsed = updateProfileSchema.safeParse({ name });
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message ?? 'Tên hiển thị không hợp lệ.';
      setNameError(msg);
      return;
    }

    setPending(true);
    try {
      const res = await authClient.updateUser({ name: parsed.data.name });
      if (res.error) {
        const msg = 'Không thể cập nhật tên hiển thị. Vui lòng thử lại.';
        setFormError(msg);
        toast.error(msg);
        return;
      }
      setName(parsed.data.name);
      setSavedName(parsed.data.name);
      toast.success('Đã cập nhật tên hiển thị.');
      router.refresh();
    } catch {
      const msg = 'Không thể kết nối máy chủ. Vui lòng thử lại.';
      setFormError(msg);
      toast.error(msg);
    } finally {
      setPending(false);
    }
  }

  return (
    <section aria-labelledby="settings-profile-heading" className={CARD_CLASS}>
      <div className="flex items-start gap-3.5">
        <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-50 text-accent-800 ring-1 ring-accent-200/70 dark:bg-accent-950/60 dark:text-accent-300 dark:ring-accent-800/50">
          <UserIcon className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2
            id="settings-profile-heading"
            className="text-base font-semibold tracking-tight text-[var(--text)]"
          >
            Hồ sơ cá nhân
          </h2>
          <p className="mt-0.5 text-sm text-[var(--muted)]">
            Cập nhật thông tin tài khoản hiển thị trên Monetra.
          </p>
        </div>
      </div>

      <form onSubmit={onSubmit} noValidate className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="settings-email"
            className="block text-sm font-medium text-[var(--text-secondary)]"
          >
            Email
          </label>
          <input
            id="settings-email"
            type="email"
            value={user.email}
            readOnly
            disabled
            className="mt-1.5 min-h-11 w-full cursor-not-allowed rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)]/80 px-3.5 py-2.5 text-base text-[var(--muted)] sm:min-h-10 sm:py-2 sm:text-sm"
          />
        </div>

        <div>
          <label
            htmlFor="settings-display-name"
            className="block text-sm font-medium text-[var(--text-secondary)]"
          >
            Tên hiển thị
          </label>
          <input
            id="settings-display-name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (nameError) setNameError(null);
              if (formError) setFormError(null);
            }}
            aria-invalid={Boolean(nameError)}
            aria-describedby={nameError ? 'settings-display-name-error' : undefined}
            className={INPUT_CLASS}
            placeholder="Nhập tên hiển thị"
          />
          {nameError && (
            <p
              id="settings-display-name-error"
              role="alert"
              className="mt-1.5 text-xs text-rose-600 dark:text-rose-400"
            >
              {nameError}
            </p>
          )}
        </div>

        {formError && (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-300"
          >
            {formError}
          </p>
        )}

        <div className="flex justify-end pt-1">
          <button type="submit" disabled={pending || isUnchanged} className={PRIMARY_BUTTON_CLASS}>
            {pending ? 'Đang lưu...' : 'Lưu thay đổi'}
          </button>
        </div>
      </form>
    </section>
  );
}
