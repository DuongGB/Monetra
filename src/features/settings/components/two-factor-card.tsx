'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth-client';
import { disableMfaSecureAction, replaceRecoveryCodesSecureAction } from '@/features/auth/security-actions';
import { FactorField } from '@/features/auth/components/factor-field';
import { CARD_CLASS, PRIMARY_BUTTON_CLASS, INPUT_CLASS } from './settings-styles';
import { MAX_PASSWORD_INPUT_LENGTH } from '@/lib/password-policy';

export function TwoFactorCard({ enabled, enrollmentAllowed }: { enabled: boolean; enrollmentAllowed: boolean }) {
  const router = useRouter();
  const [password, setPassword] = useState(''); const [code, setCode] = useState(''); const [recovery, setRecovery] = useState(false);
  const [uri, setUri] = useState(''); const [codes, setCodes] = useState<string[]>([]); const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false); const [message, setMessage] = useState('');
  async function perform(operation: 'enable' | 'confirm' | 'disable' | 'replace') {
    if (pending) return; setPending(true); setMessage('');
    try {
      if (operation === 'enable') {
        const result = await authClient.twoFactor.enable({ password });
        if (result.error || result.data?.method !== 'totp') { setMessage('Chưa thể bật xác thực. Kiểm tra mật khẩu hoặc thử lại sau.'); return; }
        setUri(result.data.totpURI); setCodes(result.data.backupCodes || []); setSaved(false);
      } else if (operation === 'confirm') {
        const result = await authClient.twoFactor.verifyTotp({ code, trustDevice: false });
        if (result.error) { setMessage('Mã xác thực không hợp lệ. Vui lòng thử lại.'); return; }
        setUri(''); setCodes([]); setPassword(''); setCode(''); setMessage('Đã bật xác thực hai bước.'); router.refresh();
      } else {
        const proof = { password, factor: { kind: recovery ? 'recovery' as const : 'totp' as const, code } };
        if (operation === 'disable') {
          const result = await disableMfaSecureAction(proof);
          if (!result.ok) { setMessage(result.error.message); return; }
          setCodes([]); setMessage('Đã tắt xác thực hai bước.'); window.location.replace('/settings');
        } else {
          const result = await replaceRecoveryCodesSecureAction(proof);
          if (!result.ok) { setMessage(result.error.message); return; }
          setCodes(result.data); setSaved(false); setMessage('Mã cũ đã được thay thế. Lưu mã khôi phục mới.');
        }
        setPassword(''); setCode('');
      }
    } catch { setMessage('Không thể cập nhật bảo mật. Vui lòng thử lại hoặc đăng nhập lại.'); }
    finally { setPending(false); }
  }
  return <section className={CARD_CLASS} aria-labelledby="mfa-heading"><h2 id="mfa-heading" className="font-semibold">Xác thực hai bước</h2>
    <p className="mt-2 text-sm text-[var(--muted)]">{enabled ? 'Đang bảo vệ bằng ứng dụng xác thực.' : 'Thêm mã ứng dụng xác thực khi đăng nhập.'} Nếu mất cả ứng dụng và mã khôi phục, bạn sẽ không thể tự lấy lại quyền truy cập.</p>
    {(enabled || enrollmentAllowed) && <div className="mt-4 space-y-4">
      <label className="block text-sm">Mật khẩu hiện tại<input className={INPUT_CLASS} type="password" autoComplete="current-password" maxLength={MAX_PASSWORD_INPUT_LENGTH} value={password} onChange={e => setPassword(e.target.value)} /></label>
      {uri && <div className="space-y-2"><p className="text-sm">Nhập khóa này vào ứng dụng xác thực, chọn mã theo thời gian:</p><input aria-label="Khóa thiết lập xác thực" className={`${INPUT_CLASS} font-mono`} readOnly value={new URL(uri).searchParams.get('secret') || ''} onFocus={e => e.target.select()} /></div>}
      {(enabled || uri) && <FactorField code={code} onChange={setCode} recovery={enabled && recovery} onRecoveryChange={setRecovery} allowRecovery={enabled} />}
      {codes.length > 0 && <div className="rounded-xl border border-[var(--border)] p-4"><p className="text-sm">Lưu các mã này ở nơi an toàn. Mỗi mã chỉ dùng được một lần.</p><pre className="mt-2 whitespace-pre-wrap text-sm">{codes.join('\n')}</pre><label className="mt-3 flex gap-2 text-sm"><input type="checkbox" checked={saved} onChange={e => setSaved(e.target.checked)} />Tôi đã lưu mã khôi phục</label>{enabled && saved && <button type="button" className="mt-2 underline" onClick={() => setCodes([])}>Ẩn mã khôi phục</button>}</div>}
      {!enabled && !uri && <button type="button" className={PRIMARY_BUTTON_CLASS} disabled={pending || !password} onClick={() => void perform('enable')}>Thiết lập ứng dụng xác thực</button>}
      {uri && <button type="button" className={PRIMARY_BUTTON_CLASS} disabled={pending || !saved || !code} onClick={() => void perform('confirm')}>Xác nhận và bật</button>}
      {enabled && <div className="flex flex-wrap gap-4"><button type="button" className={PRIMARY_BUTTON_CLASS} disabled={pending || !password || !code} onClick={() => void perform('replace')}>Tạo mã khôi phục mới</button><button type="button" className="text-sm underline" disabled={pending || !password || !code} onClick={() => void perform('disable')}>Tắt xác thực hai bước</button></div>}
    </div>}
    {!enabled && !enrollmentAllowed && <p className="mt-3 text-sm text-[var(--muted)]">Tính năng đang được chuẩn bị.</p>}
    {message && <p role="status" className="mt-3 text-sm">{message}</p>}
  </section>;
}
