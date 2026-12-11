import { and, eq, ne } from 'drizzle-orm';
import { db } from '@/db';
import { session, sessionFactor, twoFactor, user } from '@/db/schema';

/** Check persisted state, including sessions inserted from an old user snapshot. */
export async function hasSessionFactor(sessionId: string): Promise<boolean> {
  const [row] = await db.select({ enabled: user.twoFactorEnabled, factor: twoFactor.id, verified: twoFactor.verified, assurance: sessionFactor.factorId })
    .from(session).innerJoin(user, eq(user.id, session.userId))
    .leftJoin(twoFactor, eq(twoFactor.userId, user.id))
    .leftJoin(sessionFactor, eq(sessionFactor.sessionId, session.id)).where(eq(session.id, sessionId));
  return Boolean(row && (!row.enabled || (row.verified && row.factor && row.assurance === row.factor)));
}

/** Called only after an actual factor check or the server's verified mutation. */
export async function grantSessionFactor(sessionId: string, userId: string, revokeOthers = false): Promise<void> {
  await db.transaction(async tx => {
    const [factor] = await tx.select().from(twoFactor).where(eq(twoFactor.userId, userId)).for('update');
    const [owner] = await tx.select().from(user).where(eq(user.id, userId));
    if (!factor?.verified || !owner?.twoFactorEnabled) return;
    const [active] = await tx.select().from(session).where(and(eq(session.id, sessionId), eq(session.userId, userId)));
    if (!active) return;
    await tx.insert(sessionFactor).values({ sessionId, factorId: factor.id }).onConflictDoUpdate({ target: sessionFactor.sessionId, set: { factorId: factor.id } });
    if (revokeOthers) await tx.delete(session).where(and(eq(session.userId, userId), ne(session.id, sessionId)));
  });
}
