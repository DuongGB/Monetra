import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { db, type Db } from '@/db';
import { account, registrationAttempt, user } from '@/db/schema';
import { seedDefaultUserData } from '@/db/seed-user';

export type Attempt = typeof registrationAttempt.$inferSelect;

async function accountExists(database: Pick<Db, 'select'>, email: string) {
  const [existingUser] = await database
    .select({ id: user.id })
    .from(user)
    .where(sql`lower(btrim(${user.email}) collate "C") = ${email}`)
    .limit(1);
  return Boolean(existingUser);
}

export async function pruneRegistrationAttempts(before: Date) {
  await db.execute(sql`
    delete from ${registrationAttempt} where ${registrationAttempt.emailKey} in (
      select email_key from ${registrationAttempt} where retain_until <= ${before.toISOString()}
      order by retain_until limit 100 for update skip locked
    )
  `);
}

export function withRegistrationAttempt<T>(
  emailKey: string,
  work: (repository: RegistrationAttemptRepository) => Promise<T>,
) {
  return db.transaction((tx) =>
    work({
      database: tx,
      async verifyEmail(email) {
        const updated = await tx
          .update(user)
          .set({ emailVerified: true })
          .where(sql`lower(btrim(${user.email}) collate "C") = ${email}`)
          .returning({ id: user.id });
        return updated.length > 0;
      },
      async initialize(retainUntil) {
        await tx
          .insert(registrationAttempt)
          .values({ emailKey, retainUntil })
          .onConflictDoNothing();
      },
      async lock() {
        const [attempt] = await tx
          .select()
          .from(registrationAttempt)
          .where(eq(registrationAttempt.emailKey, emailKey))
          .for('update');
        return attempt;
      },
      async update(changes) {
        await tx
          .update(registrationAttempt)
          .set(changes)
          .where(eq(registrationAttempt.emailKey, emailKey));
      },
      async remove() {
        await tx.delete(registrationAttempt).where(eq(registrationAttempt.emailKey, emailKey));
      },
      accountExists(email) {
        return accountExists(tx, email);
      },
      async createAccount({ email, name, hashPassword }) {
        if (await accountExists(tx, email)) return false;

        const id = randomUUID();
        const [created] = await tx
          .insert(user)
          .values({ id, email, name, emailVerified: true })
          .onConflictDoNothing({ target: user.email })
          .returning({ id: user.id });
        if (!created) return false;
        await tx.insert(account).values({
          id: randomUUID(),
          userId: id,
          accountId: id,
          providerId: 'credential',
          password: await hashPassword(),
        });
        await seedDefaultUserData(id, tx);
        return true;
      },
    }),
  );
}

export interface RegistrationAttemptRepository {
  database: Pick<Db, 'insert' | 'select'>;
  verifyEmail(email: string): Promise<boolean>;
  initialize(retainUntil: Date): Promise<void>;
  lock(): Promise<Attempt | undefined>;
  update(changes: Partial<Omit<Attempt, 'emailKey'>>): Promise<void>;
  remove(): Promise<void>;
  accountExists(email: string): Promise<boolean>;
  createAccount(input: {
    email: string;
    name: string;
    hashPassword: () => Promise<string>;
  }): Promise<boolean>;
}
