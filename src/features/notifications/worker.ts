import * as repo from './delivery-repository';
import { sendExpoPush } from './providers/expo';
import { sendWebPush } from './providers/web-push';

export async function runDailySummaryBatch(now = new Date()) {
  const started = Date.now();
  const clock = () => new Date(now.getTime() + Date.now() - started);
  const result = { discovered: 0, attempted: 0, accepted: 0, remaining: false };
  if (!Number.isFinite(now.getTime())) return result;
  const deadline = started + 20000;
  const workDeadline = deadline - 2000;
  const page = await repo.materializePage(clock(), 200, workDeadline);
  result.discovered = page.discovered;
  let claimed = 0;
  // Four held send connections leave room in the production six-connection
  // pool for revocations and completion. Never preclaim a whole unsent page.
  while (claimed < 200 && Date.now() < deadline - 12000) {
    const claims = await repo.claimDeliveries(clock(), 4, workDeadline);
    if (!claims.length) break; claimed += claims.length;
    await Promise.all(claims.map(async claim => {
      let outcome;
      try {
        outcome = await repo.withClaimSubmission(claim, clock(), async payload => {
          result.attempted++;
          return payload.registration.platform === 'web' ? sendWebPush(payload.registration, payload.message) : sendExpoPush(payload.registration, payload.message);
        }, workDeadline);
      } catch { outcome = { status: 'unknown' as const }; }
      await repo.completeDelivery(claim, outcome ?? { status: 'failed' }, clock(), workDeadline);
      if (outcome?.status === 'accepted') result.accepted++;
    }));
  }
  // Receipt service/lock delays cannot block this tick's due notifications.
  let receiptsRemaining = true;
  if (Date.now() < deadline - 9000) {
    try { receiptsRemaining = await repo.checkReceipts(clock(), workDeadline); } catch { /* Retry receipt work on the next tick. */ }
  }
  let deliveriesRemaining = true;
  if (Date.now() < workDeadline) {
    try { deliveriesRemaining = await repo.hasRemainingDeliveries(clock(), workDeadline); } catch { /* Conservatively report more work. */ }
  }
  if (Date.now() < workDeadline - 1500 && typeof repo.cleanupExpiredNotifications === 'function') {
    try { await repo.cleanupExpiredNotifications(clock(), workDeadline); } catch { /* Retry 30-day retention cleanup on a later tick. */ }
  }
  result.remaining = !page.complete || deliveriesRemaining || receiptsRemaining;
  return result;
}
