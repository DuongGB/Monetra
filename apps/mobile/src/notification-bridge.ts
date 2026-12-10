export type NotificationBridgeRequest = { channel: 'monetra-notifications'; requestId: string; action: 'status' | 'binding' | 'registered' | 'enable' | 'disable' | 'account-ready'; nonce?: string; token?: string };
export function parseNotificationRequest(raw: string, currentUrl: string, trustedOrigin: string, nonce?: string): NotificationBridgeRequest | null {
  if (raw.length > 4096) return null;
  try {
    if (new URL(currentUrl).origin !== trustedOrigin) return null;
    const value = JSON.parse(raw);
    if (!value || value.channel !== 'monetra-notifications' || typeof value.requestId !== 'string' || !/^[a-zA-Z0-9-]{1,80}$/.test(value.requestId) || !['status', 'binding', 'registered', 'enable', 'disable', 'account-ready'].includes(value.action) || Object.keys(value).some(k => !['channel', 'requestId', 'action', 'nonce', 'token'].includes(k)) || (nonce !== undefined && value.nonce !== nonce)) return null;
    if (value.action === 'registered' ? typeof value.token !== 'string' || !/^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]$/.test(value.token) || value.token.length > 256 : value.token !== undefined) return null;
    return value;
  } catch { return null; }
}
export function notificationReportPath(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const value = data as { kind?: unknown; day?: unknown };
  if (value.kind === 'test') return '/settings';
  if (value.kind !== 'daily-summary' || typeof value.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.day)) return null;
  const date = new Date(`${value.day}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value.day) return null;
  return `/reports?preset=custom&from=${value.day}&to=${value.day}`;
}
export class PendingNotificationTarget {
  private path: string | null = null;
  set(data: unknown) { this.path = notificationReportPath(data); }
  clear() { this.path = null; }
  take(ready: boolean) { if (!ready) return null; const result = this.path; this.path = null; return result; }
}
