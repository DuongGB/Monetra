'use client';
import { useEffect, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import { toast } from 'sonner';
import { CARD_CLASS, PRIMARY_BUTTON_CLASS } from '@/features/settings/components/settings-styles';
import { bindNotificationAccount, getNotificationDeviceClient } from '../client';
import { invalidateNotificationDeviceStatus, loadNotificationDeviceStatus, loadNotificationSettings, saveNotificationSettings } from '../settings-cache';
import type { DeviceStatus, NotificationSettings, NotificationUnavailableReason } from '../contract';
import { getNotificationStatusView } from '../status-view';
import { NOTIFICATION_TIME_PATTERN } from '../schedule';
export function NotificationSettingsCard({ viewerId }: { viewerId: string }) {
  const [status, setStatus] = useState<DeviceStatus | null>(null);
  const [reason, setReason] = useState<NotificationUnavailableReason | null>(null);
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [draftTime, setDraftTime] = useState<string | null>(null);
  const busyRef = useRef(false);
  const deviceVersion = useRef(0);
  const settingsVersion = useRef(0);
  useEffect(() => {
    let cancelled = false; bindNotificationAccount(viewerId);
    const refresh = (force = false) => {
      if (busyRef.current) return;
      const deviceRequest = ++deviceVersion.current;
      const settingsRequest = ++settingsVersion.current;
      const currentDevice = () => !cancelled && deviceRequest === deviceVersion.current;
      const currentSettings = () => !cancelled && settingsRequest === settingsVersion.current;
      const client = getNotificationDeviceClient();
      // Account preferences remain editable when this device cannot receive push.
      void loadNotificationDeviceStatus(viewerId, client, force).then(next => {
        if (currentDevice()) { setStatus(next.status); setReason(next.reason); }
      }).catch(() => { if (currentDevice()) { setStatus('unavailable'); setReason(client.getUnavailableReason?.() ?? null); } });
      void loadNotificationSettings(viewerId, force).then(values => {
        if (currentSettings()) setSettings(values);
      }).catch(() => { if (currentSettings()) setNotice('Không thể tải cài đặt thông báo. Vui lòng tải lại trang.'); });
    };
    const refreshExternalChanges = () => refresh(true);
    refresh(); window.addEventListener('monetra-native-ready', refreshExternalChanges); window.addEventListener('focus', refreshExternalChanges);
    return () => { cancelled = true; window.removeEventListener('monetra-native-ready', refreshExternalChanges); window.removeEventListener('focus', refreshExternalChanges); };
  }, [viewerId]);
  async function act(action: 'enable' | 'disable' | 'sendTest') {
    if (busyRef.current) return;
    busyRef.current = true; deviceVersion.current++;
    if (action !== 'sendTest') invalidateNotificationDeviceStatus(viewerId);
    setBusy(true); setNotice('');
    try {
      const client = getNotificationDeviceClient(); await client[action]();
      if (action === 'sendTest') {
        toast('Monetra · Thông báo thử', { id: 'monetra-test', description: 'Đây là thông báo thử trên thiết bị này.', duration: 6000 });
        setNotice('Đã yêu cầu hiển thị thông báo thử trên thiết bị này.');
      } else {
        const next = await loadNotificationDeviceStatus(viewerId, client);
        setStatus(next.status);
        setReason(next.reason);
        setNotice(action === 'enable' ? 'Đã bật tổng kết hằng ngày trên thiết bị này.' : 'Đã tắt thông báo trên thiết bị này.');
      }
    } catch (error) { setReason(getNotificationDeviceClient().getUnavailableReason?.() ?? null); setNotice(error instanceof Error ? error.message : 'Không thể cập nhật thông báo.'); }
    finally { busyRef.current = false; setBusy(false); }
  }
  async function togglePrivacy() {
    if (!settings || busyRef.current) return;
    busyRef.current = true; settingsVersion.current++; setBusy(true); setNotice('');
    const previous = settings;
    setSettings({ ...previous, hideAmounts: !previous.hideAmounts });
    try { setSettings(await saveNotificationSettings(viewerId, { hideAmounts: !previous.hideAmounts })); }
    catch { setSettings(previous); setNotice('Không thể lưu quyền riêng tư. Vui lòng thử lại.'); }
    finally { busyRef.current = false; setBusy(false); }
  }
  async function saveTime() {
    if (!settings || busyRef.current || draftTime === null) return;
    if (!NOTIFICATION_TIME_PATTERN.test(draftTime)) { setNotice('Chọn giờ thông báo hợp lệ.'); return; }
    busyRef.current = true; settingsVersion.current++; setBusy(true); setNotice('');
    try {
      setSettings(await saveNotificationSettings(viewerId, { notificationTime: draftTime }));
      setDraftTime(null); setNotice('Đã lưu giờ nhận tổng kết hằng ngày cho mọi thiết bị đã bật thông báo.');
    } catch { setDraftTime(null); setNotice('Không thể lưu giờ thông báo. Vui lòng thử lại.'); }
    finally { busyRef.current = false; setBusy(false); }
  }
  const view = getNotificationStatusView(status, reason);
  return <section className={CARD_CLASS} aria-labelledby="notification-heading">
    <div className="flex items-start gap-3">
      <Bell className="mt-0.5 h-5 w-5 shrink-0 text-accent-700 dark:text-accent-400" aria-hidden="true" />
      <div><h2 id="notification-heading" className="text-base font-semibold">Thông báo tổng kết hằng ngày</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">{settings?.notificationTime ?? '00:00'} mỗi ngày · Giờ Việt Nam</p>
        <span aria-label="Trạng thái thông báo" aria-live="polite" className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${status === 'enabled' ? 'bg-accent-50 text-accent-800 dark:bg-accent-950 dark:text-accent-300' : 'bg-[var(--surface-subtle)] text-[var(--text-secondary)]'}`}>{view.label}</span></div>
    </div>
    <p className="mt-4 text-sm leading-relaxed text-[var(--text-secondary)]">{view.description}</p>
    <form className="mt-5 border-t border-[var(--border)] pt-4" onSubmit={event => { event.preventDefault(); void saveTime(); }}>
      <label htmlFor="notification-time" className="block text-sm font-medium">Giờ nhận thông báo</label>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <input id="notification-time" type="time" required step={60} aria-describedby="notification-time-help" value={draftTime ?? settings?.notificationTime ?? '00:00'} disabled={busy || !settings} onChange={event => setDraftTime(event.target.value)} className="min-h-11 min-w-32 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-base text-[var(--text)] disabled:opacity-50" />
        <button type="submit" disabled={busy || !settings || draftTime === null || draftTime === settings.notificationTime} className="btn-luxury-secondary min-h-11 rounded-xl px-4 py-2 text-sm font-medium disabled:opacity-50">Lưu giờ</button>
      </div>
      <p id="notification-time-help" className="mt-2 text-xs leading-relaxed text-[var(--muted)]">Giờ Việt Nam. Tổng kết trọn ngày hôm qua, áp dụng cho mọi thiết bị đã bật thông báo.</p>
      {settings?.nextNotificationAt && <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">Lần kế tiếp: {new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'short', hour12: false }).format(new Date(settings.nextNotificationAt))}.</p>}
    </form>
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
