/* Browser push only: this worker deliberately has no fetch/cache handler. */
function reportPath(data) {
  if (data?.kind === 'test') return '/settings';
  if (data?.kind !== 'daily-summary' || typeof data.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data.day)) return null;
  const date = new Date(`${data.day}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== data.day) return null;
  return `/reports?preset=custom&from=${data.day}&to=${data.day}`;
}
self.addEventListener('push', event => {
  event.waitUntil((async () => {
    let payload;
    try { payload = event.data?.json(); } catch { return; }
    if (!payload || !reportPath(payload.data) || typeof payload.title !== 'string' || typeof payload.body !== 'string' || payload.title.length > 200 || payload.body.length > 2000 || !Number.isFinite(Date.parse(payload.expiresAt)) || Date.parse(payload.expiresAt) <= Date.now()) return;
    await self.registration.showNotification(payload.title, { body: payload.body, data: payload.data, tag: typeof payload.tag === 'string' ? payload.tag.slice(0, 100) : 'monetra', icon: '/icon.png' });
  })());
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const path = reportPath(event.notification.data); if (!path) return;
    const url = new URL(path, self.location.origin).href;
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if (new URL(client.url).origin === self.location.origin) { await client.navigate(url); await client.focus(); return; }
    }
    await self.clients.openWindow(url);
  })());
});
