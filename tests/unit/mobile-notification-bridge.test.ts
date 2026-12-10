import { describe, expect, it } from 'vitest';
import { parseNotificationRequest, notificationReportPath, PendingNotificationTarget } from '../../apps/mobile/src/notification-bridge';
describe('native push bridge boundary', () => {
  const message = JSON.stringify({ channel: 'monetra-notifications', requestId: 'request-1', action: 'enable' });
  it('accepts only known messages from the trusted current top-level URL', () => {
    expect(parseNotificationRequest(message, 'https://monetra.test/settings', 'https://monetra.test')?.action).toBe('enable');
    expect(parseNotificationRequest(message, 'https://evil.test', 'https://monetra.test')).toBeNull();
    expect(parseNotificationRequest('{broken', 'https://monetra.test', 'https://monetra.test')).toBeNull();
    expect(parseNotificationRequest(message.replace('enable', 'eval'), 'https://monetra.test', 'https://monetra.test')).toBeNull();
    expect(parseNotificationRequest(message.slice(0, -1) + ',"callback":"evil()"}', 'https://monetra.test', 'https://monetra.test')).toBeNull();
    expect(parseNotificationRequest('x'.repeat(5000), 'https://monetra.test', 'https://monetra.test')).toBeNull();
    expect(parseNotificationRequest(message, 'https://monetra.test', 'https://monetra.test', 'nonce')).toBeNull();
    expect(parseNotificationRequest(JSON.stringify({ channel: 'monetra-notifications', requestId: 'ack', action: 'registered', token: 'not-a-token', nonce: 'nonce' }), 'https://monetra.test', 'https://monetra.test', 'nonce')).toBeNull();
  });
  it('ignores arbitrary URLs and validates actual calendar dates for taps', () => {
    expect(notificationReportPath({ kind: 'daily-summary', day: '2026-12-10', url: 'https://evil.test' })).toBe('/reports?preset=custom&from=2026-12-10&to=2026-12-10');
    expect(notificationReportPath({ kind: 'daily-summary', day: '2026-02-30' })).toBeNull();
    expect(notificationReportPath({ kind: 'test' })).toBe('/settings');
  });
  it('holds cold-start taps until the WebView is ready and clears them on account changes', () => {
    const target = new PendingNotificationTarget();
    target.set({ kind: 'daily-summary', day: '2026-12-10' });
    expect(target.take(false)).toBeNull();
    expect(target.take(true)).toContain('from=2026-12-10');
    expect(target.take(true)).toBeNull();
    target.set({ kind: 'daily-summary', day: '2026-12-10' }); target.clear();
    expect(target.take(true)).toBeNull();
  });
});
