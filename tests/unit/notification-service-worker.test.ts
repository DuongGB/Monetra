import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
describe('push service worker', () => {
  function worker() {
    const listeners: Record<string, (e: unknown) => void> = {}; const shown: unknown[] = []; const opened: string[] = [];
    runInNewContext(readFileSync('public/monetra-push-sw.js', 'utf8'), { self: { location: { origin: 'https://monetra.test' }, addEventListener: (n: string, cb: (e: unknown) => void) => { listeners[n] = cb; }, registration: { showNotification: async (title: string, options: unknown) => { shown.push({ title, options }); } }, clients: { matchAll: async () => [], openWindow: async (url: string) => { opened.push(url); } } }, URL, Date, Promise });
    return { listeners, shown, opened };
  }
  it('displays valid pushes but ignores expired financial summaries', async () => {
    const w = worker(); let work: Promise<unknown> | undefined;
    const payload = { title: 'Monetra', body: 'Thu 500.000', data: { kind: 'daily-summary', day: '2026-12-10' }, tag: 'daily-summary-2026-12-10', expiresAt: new Date(Date.now() + 60000).toISOString() };
    w.listeners.push!({ data: { json: () => payload }, waitUntil: (p: Promise<unknown>) => { work = p; } }); await work;
    expect(w.shown).toHaveLength(1);
    w.listeners.push!({ data: { json: () => ({ ...payload, expiresAt: '2000-01-01' }) }, waitUntil: (p: Promise<unknown>) => { work = p; } }); await work;
    expect(w.shown).toHaveLength(1);
  });
  it('constructs only same-origin date paths even when a payload supplies a foreign URL', async () => {
    const w = worker(); let work: Promise<unknown> | undefined;
    w.listeners.notificationclick!({ notification: { data: { kind: 'daily-summary', day: '2026-12-10', url: 'https://evil.test' }, close() {} }, waitUntil: (p: Promise<unknown>) => { work = p; } }); await work;
    expect(w.opened).toEqual(['https://monetra.test/reports?preset=custom&from=2026-12-10&to=2026-12-10']);
  });
});
