'use client';
export function FactorField({ code, onChange, recovery, onRecoveryChange }: { code: string; onChange: (code: string) => void; recovery: boolean; onRecoveryChange: (value: boolean) => void }) {
  return <div className="space-y-2">
    <label className="block text-sm">{recovery ? 'Mã khôi phục' : 'Mã ứng dụng xác thực'}<input className="input-luxury mt-2 w-full rounded-xl p-3" value={code} onChange={event => onChange(event.target.value)} required autoComplete="one-time-code" inputMode={recovery ? 'text' : 'numeric'} maxLength={recovery ? 64 : 6} /></label>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={recovery} onChange={event => { onRecoveryChange(event.target.checked); onChange(''); }} />Dùng mã khôi phục một lần</label>
  </div>;
}
