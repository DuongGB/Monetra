'use client';
import type { WalletOptionDto } from '@/features/wallets/schema';
import { APP_META } from '@/lib/app-meta';
import type { SessionUser } from '@/lib/session';
import { ProfileCard } from './profile-card';
import { PasswordCard } from './password-card';
import { PersonalizationCard } from './personalization-card';
import { AccountDeletionCard } from './account-deletion-card';
import { NotificationSettingsCard } from '@/features/notifications/components/notification-settings-card';
import { TwoFactorCard } from './two-factor-card';

export function SettingsView({ user, wallets, mfaEnrollmentAllowed = false }: { user: SessionUser; wallets: WalletOptionDto[]; mfaEnrollmentAllowed?: boolean }) {
  return (
    <div className="mx-auto max-w-3xl space-y-6 lg:space-y-7">
      <header>
        <h1 className="font-editorial text-[1.875rem] leading-[1.12] font-medium text-[var(--text)] sm:text-[2.25rem]">
          Cài đặt
        </h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Quản lý hồ sơ, bảo mật và tùy chỉnh trải nghiệm Monetra
        </p>
      </header>

      <div className="space-y-5">
        <ProfileCard user={user} />
        <PasswordCard mfaEnabled={Boolean(user.twoFactorEnabled)} />
        <TwoFactorCard key={`mfa-${user.id}-${user.twoFactorEnabled}`} enabled={Boolean(user.twoFactorEnabled)} enrollmentAllowed={mfaEnrollmentAllowed} />
        <PersonalizationCard wallets={wallets} />
        <NotificationSettingsCard key={`notifications-${user.id}`} viewerId={user.id} />
        <AccountDeletionCard key={user.id} accountId={user.id} mfaEnabled={Boolean(user.twoFactorEnabled)} />
      </div>

      <footer className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 pt-2 pb-4 text-xs text-[var(--muted)]">
        <span className="font-medium text-[var(--text-secondary)]">{APP_META.name}</span>
        <span aria-hidden="true">·</span>
        <span className="tabular-nums">{APP_META.version}</span>
        <span aria-hidden="true">·</span>
        <span>Phát triển bởi {APP_META.author}</span>
      </footer>
    </div>
  );
}
