'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';

export function EmailVerificationForm() {
  const [email, setEmail] = useState(''); const [code, setCode] = useState('');
  const [sent, setSent] = useState(false); const [pending, setPending] = useState(false); const [message, setMessage] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault(); setPending(true); setMessage('');
    try {
      const response = await fetch('/api/auth/email-verification', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: sent ? 'complete' : 'send', email, ...(sent ? { code } : {}) }) });
      const result = await response.json();
      if (result.status === 'completed') { window.location.replace('/login'); return; }
      if (result.status === 'code') { setSent(true); setMessage('Đã yêu cầu email xác thực. Mã có hiệu lực trong 5 phút.'); }
      else setMessage('Chưa thể xác thực. Kiểm tra mã hoặc thử lại sau.');
    } catch { setMessage('Không thể kết nối. Vui lòng thử lại.'); }
    finally { setPending(false); }
  }
  return <form onSubmit={submit} className="mt-6 space-y-4">
    <label className="block">Email<input className="input-luxury mt-2 w-full rounded-xl p-3" type="email" autoComplete="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} readOnly={sent} /></label>
    {sent && <label className="block">Mã xác thực<input className="input-luxury mt-2 w-full rounded-xl p-3" autoComplete="one-time-code" inputMode="numeric" required pattern="[0-9]{6}" maxLength={6} value={code} onChange={e => setCode(e.target.value)} /></label>}
    {message && <p role="status">{message}</p>}
    <button className="btn-luxury-primary w-full rounded-xl p-3" disabled={pending}>{pending ? 'Đang xử lý…' : sent ? 'Xác thực email' : 'Yêu cầu mã xác thực'}</button>
    {sent && <button type="button" onClick={() => { setSent(false); setCode(''); }}>Đổi email hoặc yêu cầu mã mới</button>}
    <Link href="/login" className="block underline">Quay lại đăng nhập</Link>
  </form>;
}
