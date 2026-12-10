'use client';
import { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { CARD_CLASS, PRIMARY_BUTTON_CLASS } from '@/features/settings/components/settings-styles';
import { bindNotificationAccount, getNotificationDeviceClient } from '../client';
import { notificationApi } from '../client-state';
import type { DeviceStatus, NotificationSettings, NotificationUnavailableReason } from '../contract';
import { getNotificationStatusView } from '../status-view';
export function NotificationSettingsCard({ viewerId }: { viewerId: string }) {
  const [status, setStatus] = useState<DeviceStatus | null>(null);
  const [reason, setReason] = useState<NotificationUnavailableReason | null>(null);
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    let cancelled = false; bindNotificationAccount(viewerId);
    const refresh = () => {
      const client = getNotificationDeviceClient();
      Promise.all([client.getStatus(), notificationApi<NotificationSettings>('settings')]).then(([next, values]) => {
        if (!cancelled) { setStatus(next); setReason(client.getUnavailableReason?.() ?? null); setSettings(values); }
      }).catch(() => { if (!cancelled) { setStatus('unavailable'); setReason(client.getUnavailableReason?.() ?? null); setNotice('Không thể tải cài đặt thông báo. Vui lòng tải lại trang.'); } });
    };
    refresh(); window.addEventListener('monetra-native-ready', refresh); window.addEventListener('focus', refresh);
    return () => { cancelled = true; window.removeEventListener('monetra-native-ready', refresh); window.removeEventListener('focus', refresh); };
  }, [viewerId]);
  async function act(action: 'enable' | 'disable' | 'sendTest') {
    setBusy(true); setNotice('');
    try {
      const client = getNotificationDeviceClient(); await client[action]();
      setStatus(await client.getStatus());
      setReason(client.getUnavailableReason?.() ?? null);
      setNotice(action === 'sendTest' ? 'Đã gửi thông báo thử. Kiểm tra thông báo trên thiết bị.' : action === 'enable' ? 'Đã bật tổng kết hằng ngày trên thiết bị này.' : 'Đã tắt thông báo trên thiết bị này.');
    } catch (error) { setReason(getNotificationDeviceClient().getUnavailableReason?.() ?? null); setNotice(error instanceof Error ? error.message : 'Không thể cập nhật thông báo.'); }
    finally { setBusy(false); }
  }
  async function togglePrivacy() {
    if (!settings) return; setBusy(true); setNotice('');
    const previous = settings;
    setSettings({ ...previous, hideAmounts: !previous.hideAmounts });
    try { setSettings(await notificationApi<NotificationSettings>('settings', 'PATCH', { hideAmounts: !previous.hideAmounts })); }
    catch { setSettings(previous); setNotice('Không thể lưu quyền riêng tư. Vui lòng thử lại.'); }
    finally { setBusy(false); }
  }
  const view = getNotificationStatusView(status, reason);
  return <section className={CARD_CLASS} aria-labelledby="notification-heading">
    <div className="flex items-start gap-3">
      <Bell className="mt-0.5 h-5 w-5 shrink-0 text-accent-700 dark:text-accent-400" aria-hidden="true" />
      <div><h2 id="notification-heading" className="text-base font-semibold">Thông báo tổng kết hằng ngày</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">23:59 mỗi ngày · Giờ Việt Nam</p>
        <span aria-label="Trạng thái thông báo" aria-live="polite" className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${status === 'enabled' ? 'bg-accent-50 text-accent-800 dark:bg-accent-950 dark:text-accent-300' : 'bg-[var(--surface-subtle)] text-[var(--text-secondary)]'}`}>{view.label}</span></div>
    </div>
    <p className="mt-4 text-sm leading-relaxed text-[var(--text-secondary)]">{view.description}</p>
    <div className="mt-4 flex flex-wrap gap-3">
      {status === 'enabled' ? <>
        <button type="button" disabled={busy} className={PRIMARY_BUTTON_CLASS} onClick={() => void act('sendTest')}>Gửi thông báo thử</button>
        <button type="button" disabled={busy} className="btn-luxury-secondary min-h-11 rounded-xl px-4 py-2 text-sm font-medium disabled:opacity-50" onClick={() => void act('disable')}>Tắt trên thiết bị này</button>
      </> : <button type="button" disabled={busy || !status || status === 'unsupported' || status === 'unavailable' || status === 'denied'} className={PRIMARY_BUTTON_CLASS} onClick={() => void act('enable')}>{busy ? 'Đang cập nhật…' : view.enableLabel}</button>}
    </div>
    <label className="mt-5 flex min-h-11 cursor-pointer items-start gap-3 border-t border-[var(--border)] pt-4 text-sm">
      <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent-700)]" checked={settings?.hideAmounts ?? false} disabled={busy || !settings} onChange={() => void togglePrivacy()} />
      <span><span className="font-medium">Ẩn số tiền trong thông báo</span><span className="mt-1 block text-xs leading-relaxed text-[var(--muted)]">Áp dụng cho mọi thiết bị. Mở Monetra để xem tổng kết chi tiết.</span></span>
    </label>
    <p role="status" aria-live="polite" className="mt-3 text-sm text-[var(--text-secondary)]">{notice}</p>
  </section>;
}
