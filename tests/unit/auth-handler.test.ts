import { describe, expect, it } from 'vitest';
import { boundedAuthPost } from '@/features/auth/auth-handler';
const handler = async () => new Response('handled');
describe('public auth request admission', () => {
  it('rejects oversized credential requests before the auth handler', async () => {
    const request = new Request('http://localhost/api/auth/sign-in/email', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: 'a'.repeat(9000) }) });
    expect((await boundedAuthPost(request, handler)).status).toBe(400);
  });
  it('rejects non-JSON credential submissions', async () => {
    expect((await boundedAuthPost(new Request('http://localhost', { method: 'POST', body: 'password=secret' }), handler)).status).toBe(415);
  });
  it('passes bounded JSON and cookies through to authentication', async () => {
    const request = new Request('http://localhost', { method: 'POST', headers: { 'content-type': 'application/json', cookie: 'session=opaque' }, body: '{"email":"a@example.com"}' });
    const response = await boundedAuthPost(request, async forwarded => Response.json({ cookie: forwarded.headers.get('cookie'), body: await forwarded.json() }));
    expect(await response.json()).toEqual({ cookie: 'session=opaque', body: { email: 'a@example.com' } });
  });
});
