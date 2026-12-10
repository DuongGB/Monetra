import { getDueSummaryDay } from './summary';
import * as repo from './delivery-repository';
import { sendExpoPush } from './providers/expo';
import { sendWebPush } from './providers/web-push';

export async function runDailySummaryBatch(now = new Date()) {
  const started = Date.now();
  const clock = () => new Date(now.getTime() + Date.now() - started);
  const day = getDueSummaryDay(now);
  const result = { day, discovered: 0, attempted: 0, accepted: 0, remaining: false };
  const receiptsRemaining = await repo.checkReceipts(clock());
  result.remaining = receiptsRemaining;
  if (!day) return result;
  const deadline = started + 45000;
  const page = await repo.materializePage(day, clock(), 200);
  result.discovered = page.discovered;
  let claimed = 0;
  // Four held send connections leave room in the production six-connection
  // pool for revocations and completion. Never preclaim a whole unsent page.
  while (claimed < 200 && Date.now() < deadline - 15000) {
    const claims = await repo.claimDeliveries(day, clock(), 4);
    if (!claims.length) break; claimed += claims.length;
    await Promise.all(claims.map(async claim => {
      let outcome;
      try {
        outcome = await repo.withClaimSubmission(claim, clock(), async payload => {
          result.attempted++;
          return payload.registration.platform === 'web' ? sendWebPush(payload.registration, payload.message) : sendExpoPush(payload.registration, payload.message);
        });
      } catch { outcome = { status: 'unknown' as const }; }
      await repo.completeDelivery(claim, outcome ?? { status: 'failed' }, clock());
      if (outcome?.status === 'accepted') result.accepted++;
    }));
  }
  result.remaining = !page.complete || await repo.hasRemainingDeliveries(day) || receiptsRemaining;
  return result;
}
