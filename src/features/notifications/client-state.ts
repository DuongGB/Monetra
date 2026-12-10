import type { RegistrationDto } from './contract';
export const DEVICE_KEY = 'monetra-notification-device';
let account: string | null = null;
export function bindAccount(userId: string) { account = userId; }
export function currentAccount() { if (!account) throw new Error('Vui lòng đăng nhập lại.'); return account; }
export function storedDevice(): { id: string; userId: string } | null {
  try { const value = JSON.parse(window.localStorage.getItem(DEVICE_KEY) ?? 'null'); return value && typeof value.id === 'string' && typeof value.userId === 'string' ? value : null; } catch { return null; }
}
export function ownDevice() { const saved = storedDevice(); return saved?.userId === account ? saved : null; }
export function saveDevice(row: RegistrationDto) { window.localStorage.setItem(DEVICE_KEY, JSON.stringify({ id: row.id, userId: currentAccount() })); }
export function forgetDevice() { window.localStorage.removeItem(DEVICE_KEY); }
export class NotificationApiError extends Error { constructor(message: string, public status: number) { super(message); } }
export async function notificationApi<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(`/api/notifications/${path}`, { method, credentials: 'same-origin', headers: method === 'GET' ? undefined : { 'Content-Type': 'application/json' }, ...(method === 'GET' ? {} : { body: JSON.stringify(body ?? {}) }) });
  const value = await response.json();
  if (!response.ok) throw new NotificationApiError(typeof value.error === 'string' ? value.error : 'Không thể cập nhật thông báo. Vui lòng thử lại.', response.status);
  return value;
}
export async function deactivateStoredDevice() {
  const saved = ownDevice();
  if (saved) {
    try { await notificationApi(`registrations/${encodeURIComponent(saved.id)}`, 'DELETE'); }
    catch (error) { if (!(error instanceof NotificationApiError && error.status === 404)) throw error; }
  }
}
