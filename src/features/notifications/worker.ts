import { getDueSummaryDay } from './summary';
import * as repo from './delivery-repository';
import { sendExpoPush } from './providers/expo';
import { sendWebPush } from './providers/web-push';

export async function runDailySummaryBatch(now = new Date()) {
  const day = getDueSummaryDay(now);
  const result = { day, discovered: 0, attempted: 0, accepted: 0, remaining: false };
  if (!day) return result;
  const deadline = Date.now() + 45000;
  const page = await repo.materializePage(day, now, 200);
  result.discovered = page.discovered;
  const claims = await repo.claimDeliveries(day, now, 200);
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(10, claims.length) }, async () => {
    while (cursor < claims.length && Date.now() < deadline - 5000) {
      const claim = claims[cursor++]!;
      const payload = await repo.loadClaimMessage(claim, now);
      if (!payload) { await repo.completeDelivery(claim, { status: 'failed' }, now); continue; }
      result.attempted++;
      const outcome = payload.registration.platform === 'web' ? await sendWebPush(payload.registration, payload.message) : await sendExpoPush(payload.registration, payload.message);
      await repo.completeDelivery(claim, outcome, now);
      if (outcome.status === 'accepted') result.accepted++;
    }
  }));
  // Unstarted claims are definitely unsent and can be retried; submitted claims
  // left by a process crash become unknown instead of being blindly replayed.
  for (const claim of claims.slice(cursor)) await repo.completeDelivery(claim, { status: 'retryable' }, now);
  if (Date.now() < deadline - 5000) await repo.checkReceipts(day, now);
  result.remaining = !page.complete || claims.length === 200 || result.attempted < claims.length;
  return result;
}
