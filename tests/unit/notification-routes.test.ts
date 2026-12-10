import { describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/auth', () => ({ auth: { api: { getSession: vi.fn() } } }));
import { auth } from '@/lib/auth';
import { notificationRoute } from '@/features/notifications/http';
describe('notification route boundary', () => {
  it('requires a session', async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(null);
    const result = await notificationRoute(new Request('https://monetra.test/api/notifications/settings'), async () => ({}));
    expect(result.status).toBe(401);
  });
  it('rejects foreign mutation origins before doing work', async () => {
    const result = await notificationRoute(new Request('https://monetra.test/api/notifications/settings', { method: 'PATCH', headers: { origin: 'https://evil.test', 'content-type': 'application/json' }, body: '{}' }), async () => ({}));
    expect(result.status).toBe(403);
  });
});
