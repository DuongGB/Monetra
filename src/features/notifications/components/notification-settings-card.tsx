'use client';
import { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { CARD_CLASS, PRIMARY_BUTTON_CLASS } from '@/features/settings/components/settings-styles';
import { bindNotificationAccount, getNotificationDeviceClient } from '../client';
import { notificationApi } from '../client-state';
import type { DeviceStatus, NotificationSettings } from '../contract';

const messages: Record<DeviceStatus, string> = {
  unsupported: 'Trình duyệt này chưa hỗ trợ. Hãy dùng ứng dụng Monetra trên điện thoại hoặc trình duyệt hỗ trợ thông báo.',
  prompt: 'Bật để nhận tổng thu, tổng chi và mức thay đổi so với hôm qua.',
  denied: 'Thông báo đang bị chặn. Mở cài đặt trình duyệt hoặc thiết bị để cho phép Monetra gửi thông báo.',
  disabled: 'Thiết bị này chưa nhận tổng kết hằng ngày.',
  enabled: 'Thiết bị này sẽ nhận tổng kết mỗi tối, kể cả khi bạn không mở Monetra.',
  unavailable: 'Thông báo chưa sẵn sàng trên thiết bị này. Vui lòng thử lại sau.',
};
export function NotificationSettingsCard({ viewerId }: { viewerId: string }) {
  const [status, setStatus] = useState<DeviceStatus | null>(null);
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    let cancelled = false; bindNotificationAccount(viewerId);
    const refresh = () => {
      Promise.all([getNotificationDeviceClient().getStatus(), notificationApi<NotificationSettings>('settings')]).then(([next, values]) => {
        if (!cancelled) { setStatus(next); setSettings(values); }
      }).catch(() => { if (!cancelled) { setStatus('unavailable'); setNotice('Không thể tải cài đặt thông báo. Vui lòng tải lại trang.'); } });
    };
    refresh(); window.addEventListener('monetra-native-ready', refresh); window.addEventListener('focus', refresh);
    return () => { cancelled = true; window.removeEventListener('monetra-native-ready', refresh); window.removeEventListener('focus', refresh); };
  }, [viewerId]);
  async function act(action: 'enable' | 'disable' | 'sendTest') {
    setBusy(true); setNotice('');
    try {
      const client = getNotificationDeviceClient(); await client[action]();
      setStatus(await client.getStatus());
      setNotice(action === 'sendTest' ? 'Đã gửi thông báo thử. Kiểm tra thông báo trên thiết bị.' : action === 'enable' ? 'Đã bật tổng kết hằng ngày trên thiết bị này.' : 'Đã tắt thông báo trên thiết bị này.');
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Không thể cập nhật thông báo.'); }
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
  return <section className={CARD_CLASS} aria-labelledby="notification-heading">
    <div className="flex items-start gap-3">
      <Bell className="mt-0.5 h-5 w-5 shrink-0 text-accent-700 dark:text-accent-400" aria-hidden="true" />
      <div><h2 id="notification-heading" className="text-base font-semibold">Thông báo tổng kết hằng ngày</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">23:59 mỗi ngày · Giờ Việt Nam</p></div>
    </div>
    <p className="mt-4 text-sm leading-relaxed text-[var(--text-secondary)]">{status ? messages[status] : 'Đang kiểm tra thông báo…'}</p>
    <div className="mt-4 flex flex-wrap gap-3">
      {status === 'enabled' ? <>
        <button type="button" disabled={busy} className={PRIMARY_BUTTON_CLASS} onClick={() => void act('sendTest')}>Gửi thông báo thử</button>
        <button type="button" disabled={busy} className="btn-luxury-secondary min-h-11 rounded-xl px-4 py-2 text-sm font-medium disabled:opacity-50" onClick={() => void act('disable')}>Tắt trên thiết bị này</button>
      </> : <button type="button" disabled={busy || !status || status === 'unsupported' || status === 'unavailable' || status === 'denied'} className={PRIMARY_BUTTON_CLASS} onClick={() => void act('enable')}>{busy ? 'Đang cập nhật…' : 'Bật thông báo trên thiết bị này'}</button>}
    </div>
    <label className="mt-5 flex min-h-11 cursor-pointer items-start gap-3 border-t border-[var(--border)] pt-4 text-sm">
      <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent-700)]" checked={settings?.hideAmounts ?? false} disabled={busy || !settings} onChange={() => void togglePrivacy()} />
      <span><span className="font-medium">Ẩn số tiền trong thông báo</span><span className="mt-1 block text-xs leading-relaxed text-[var(--muted)]">Áp dụng cho mọi thiết bị. Mở Monetra để xem tổng kết chi tiết.</span></span>
    </label>
    <p role="status" aria-live="polite" className="mt-3 text-sm text-[var(--text-secondary)]">{notice}</p>
  </section>;
}
