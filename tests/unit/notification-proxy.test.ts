import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { proxy } from '@/proxy';
describe('notification routes bypass page login redirects', () => {
  it.each(['/api/cron/daily-summary', '/api/notifications/settings', '/monetra-push-sw.js'])('leaves %s to its own authorization', path => {
    expect(proxy(new NextRequest(`https://monetra.test${path}`)).headers.get('x-middleware-next')).toBe('1');
  });
});
