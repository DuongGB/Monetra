'use client';
import { useState, type FormEvent } from 'react';
import { authClient } from '@/lib/auth-client';
import { FactorField } from './factor-field';
export function TwoFactorForm() {
  const [code, setCode] = useState(''); const [recovery, setRecovery] = useState(false); const [pending, setPending] = useState(false); const [error, setError] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault(); setPending(true); setError('');
    try {
      const result = recovery ? await authClient.twoFactor.verifyBackupCode({ code, trustDevice: false }) : await authClient.twoFactor.verifyTotp({ code, trustDevice: false });
      if (result.error) setError('Mã không hợp lệ, đã hết hạn hoặc bạn đã thử quá nhiều lần. Vui lòng thử lại hoặc đăng nhập lại.');
      else { window.location.replace('/'); return; }
    } catch { setError('Không thể kết nối. Vui lòng thử lại.'); }
    finally { setPending(false); }
  }
  async function cancel() {
    if (pending) return; setPending(true); setError('');
    try {
      const response = await fetch('/api/auth/two-factor/cancel', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      if (!response.ok) throw new Error('Cancellation unavailable');
      setCode(''); window.location.replace('/login');
    } catch { setError('Chưa thể hủy xác thực. Vui lòng thử lại.'); setPending(false); }
  }
  return <form onSubmit={submit} className="mt-6 space-y-4"><FactorField code={code} onChange={setCode} recovery={recovery} onRecoveryChange={setRecovery} />
    {error && <p role="alert">{error}</p>}<button className="btn-luxury-primary w-full rounded-xl p-3" disabled={pending}>{pending ? 'Đang xác thực…' : 'Xác thực và đăng nhập'}</button><button type="button" className="block underline" disabled={pending} onClick={() => void cancel()}>Quay lại đăng nhập</button></form>;
}
