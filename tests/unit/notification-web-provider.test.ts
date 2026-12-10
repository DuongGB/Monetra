import { describe, expect, it, vi } from 'vitest';
vi.mock('@/features/notifications/providers/endpoint', async importOriginal => {
  const actual = await importOriginal<typeof import('@/features/notifications/providers/endpoint')>();
  return { ...actual, resolvePushEndpoint: vi.fn() };
});
import { resolvePushEndpoint } from '@/features/notifications/providers/endpoint';
import { sendWebPush } from '@/features/notifications/providers/web-push';
describe('Web Push pre-submission failures', () => {
  it('does not permanently revoke a destination on a transient DNS failure', async () => {
    vi.stubEnv('WEB_PUSH_PUBLIC_KEY', 'configured'); vi.stubEnv('WEB_PUSH_PRIVATE_KEY', 'configured'); vi.stubEnv('WEB_PUSH_SUBJECT', 'mailto:test@example.com');
    vi.mocked(resolvePushEndpoint).mockRejectedValue(Object.assign(new Error('DNS unavailable'), { code: 'EAI_AGAIN' }));
    expect((await sendWebPush({ platform: 'web', endpoint: 'https://push.test/id', keys: { auth: 'auth', p256dh: 'key' } }, { title: 'test', body: 'test', data: { kind: 'test' }, tag: 'test', expiresAt: new Date(Date.now() + 60000).toISOString() })).status).toBe('retryable');
    vi.unstubAllEnvs();
  });
});
