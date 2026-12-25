import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { GET as getOverview } from '@/app/api/mobile/v1/overview/route';
import { GET as list, POST as create } from '@/app/api/mobile/v1/transactions/route';
import {
  DELETE as remove,
  GET as detail,
  PUT as update,
} from '@/app/api/mobile/v1/transactions/[id]/route';
import { closeDb, db } from '@/db';
import { account, mobileTransactionCreates } from '@/db/schema';
import { createCategory } from '@/features/categories/service';
import { deleteAccount } from '@/features/settings/service';
import {
  createTransaction,
  deleteTransaction,
  listTransactions,
  updateTransaction,
} from '@/features/transactions/service';
import { createWallet } from '@/features/wallets/service';
import { auth } from '@/lib/auth';
import { createTestUser, resetTestDb } from '../helpers/db';

const baseUrl = process.env.BETTER_AUTH_URL ?? 'http://localhost:3000';
const overviewPath = '/api/mobile/v1/overview';
const transactionsPath = '/api/mobile/v1/transactions';
const password = 'preview-password-123';
const occurredAt = '2026-11-30T17:30:00.000Z';

function request(path: string, options?: RequestInit) {
  return new Request(new URL(path, baseUrl), options);
}

async function signIn(id: string) {
  await createTestUser(id);
  const context = await auth.$context;
  await db.insert(account).values({
    id: randomUUID(),
    userId: id,
    accountId: id,
    providerId: 'credential',
    password: await context.password.hash(password),
  });
  const response = await auth.handler(
    request('/api/auth/sign-in/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', origin: new URL(baseUrl).origin },
      body: JSON.stringify({ email: `${id}@example.com`, password }),
    }),
  );
  expect(response.status).toBe(200);
  const cookie = response.headers
    .getSetCookie()
    .map((header) => header.split(';', 1)[0])
    .join('; ');
  expect(cookie).toContain('session_token=');
  return cookie;
}

function writeRequest(
  path: string,
  cookie: string,
  method: string,
  headers: Record<string, string>,
  input?: unknown,
) {
  return request(path, {
    method,
    headers: { cookie, 'Content-Type': 'application/json', ...headers },
    body: input === undefined ? undefined : JSON.stringify(input),
  });
}

function context(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe('mobile ledger API', () => {
  beforeEach(resetTestDb);
  afterAll(closeDb);

  it('revokes the mobile session on sign-out', async () => {
    const cookie = await signIn('mobile-sign-out');
    const response = await auth.handler(
      request('/api/auth/sign-out', {
        method: 'POST',
        headers: { cookie, origin: new URL(baseUrl).origin },
      }),
    );
    expect(response.status).toBe(200);
    expect((await getOverview(request(overviewPath, { headers: { cookie } }))).status).toBe(401);
  });

  it('shows the same data as the web, with Vietnam month boundaries and isolated accounts', async () => {
    const cookie = await signIn('mobile-one');
    const otherCookie = await signIn('mobile-two');
    const origin = await createWallet('mobile-one', {
      name: 'Nguồn',
      type: 'bank',
      openingBalance: 120_000,
    });
    const destination = await createWallet('mobile-one', {
      name: 'Đích',
      type: 'cash',
      openingBalance: 500,
    });
    const input = {
      type: 'transfer',
      amount: 20_000,
      walletId: origin.id,
      toWalletId: destination.id,
      occurredAt,
    };
    const tx = await createTransaction('mobile-one', input);

    const anonymous = await getOverview(request(overviewPath));
    expect(anonymous.status).toBe(401);
    expect(anonymous.headers.get('cache-control')).toBe('private, no-store');
    const overview = await getOverview(request(overviewPath, { headers: { cookie } }));
    expect(await overview.json()).toMatchObject({
      totalBalance: 120_500,
      wallets: expect.arrayContaining([
        expect.objectContaining({ id: origin.id, balance: 100_000 }),
        expect.objectContaining({ id: destination.id, balance: 20_500 }),
      ]),
      lastUsedCategoryIds: { expense: null, income: null },
      recent: [expect.objectContaining({ id: tx.id })],
    });

    const food = await createCategory('mobile-one', {
      name: 'Ăn uống',
      kind: 'expense',
      icon: 'utensils',
      color: '#ef4444',
    });
    await createTransaction('mobile-one', {
      type: 'expense',
      amount: 10_000,
      walletId: origin.id,
      categoryId: food.id,
      occurredAt: '2026-11-29T10:00:00.000Z',
    });
    const overviewWithCategory = await getOverview(request(overviewPath, { headers: { cookie } }));
    expect(await overviewWithCategory.json()).toMatchObject({
      lastUsedCategoryIds: { expense: food.id, income: null },
    });
    const query = await list(
      request(`${transactionsPath}?month=2026-12&walletId=${destination.id}`, {
        headers: { cookie },
      }),
    );
    expect(await query.json()).toMatchObject({ items: [{ id: tx.id }], nextCursor: null });
    const other = await list(request(transactionsPath, { headers: { cookie: otherCookie } }));
    expect(await other.json()).toEqual({ items: [], nextCursor: null });

    const path = `${transactionsPath}/${tx.id}`;
    expect(
      (await detail(request(path, { headers: { cookie: otherCookie } }), context(tx.id))).status,
    ).toBe(404);
    expect(
      (
        await update(
          writeRequest(path, otherCookie, 'PUT', { 'If-Match': '"1"' }, input),
          context(tx.id),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await remove(
          writeRequest(path, otherCookie, 'DELETE', { 'If-Match': '"1"' }),
          context(tx.id),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await create(
          writeRequest(
            transactionsPath,
            otherCookie,
            'POST',
            { 'Idempotency-Key': randomUUID() },
            input,
          ),
        )
      ).status,
    ).toBe(404);
  });

  it('commits one create across concurrent retries and retains the receipt after a web deletion', async () => {
    const cookie = await signIn('mobile-create');
    const wallet = await createWallet('mobile-create', { name: 'Tiền mặt', type: 'cash' });
    const category = await createCategory('mobile-create', {
      name: 'Ăn uống',
      kind: 'expense',
      icon: 'utensils',
      color: '#113322',
    });
    const input = {
      type: 'expense',
      amount: 30_000,
      walletId: wallet.id,
      categoryId: category.id,
      occurredAt,
    };
    const headers = { 'Idempotency-Key': randomUUID() };
    const post = (body: unknown) =>
      create(writeRequest(transactionsPath, cookie, 'POST', headers, body));
    const otherOrigin = writeRequest(
      transactionsPath,
      cookie,
      'POST',
      {
        ...headers,
        origin: 'https://unrelated.example.test',
      },
      input,
    );
    expect((await create(otherOrigin)).status).toBe(403);

    expect((await post({ ...input, categoryId: randomUUID() })).status).toBe(404);
    const responses = await Promise.all([post(input), post(input)]);
    expect(responses.map(({ status }) => status).sort()).toEqual([200, 201]);
    const [{ id }, replay] = await Promise.all(responses.map((result) => result.json()));
    expect(replay).toEqual({ id });
    const internal = new Request('http://next-internal' + transactionsPath, {
      method: 'POST',
      headers: {
        ...headers,
        'Content-Type': 'application/json',
        cookie,
        origin: new URL(baseUrl).origin,
      },
      body: JSON.stringify(input),
    });
    expect((await create(internal)).status).toBe(200);
    expect((await listTransactions('mobile-create')).items).toHaveLength(1);
    expect((await post({ ...input, amount: 40_000 })).status).toBe(409);

    await deleteTransaction('mobile-create', id);
    const afterDelete = await post(input);
    expect(afterDelete.status).toBe(200);
    expect(await afterDelete.json()).toEqual({ id });
    expect((await listTransactions('mobile-create')).items).toHaveLength(0);
    await deleteAccount('mobile-create', { accountId: 'mobile-create', confirmation: 'delete' });
    expect(await db.select().from(mobileTransactionCreates)).toHaveLength(0);
    expect((await getOverview(request(overviewPath, { headers: { cookie } }))).status).toBe(401);
  });

  it('requires a fresh revision for edits and deletes, and accounts for web edits', async () => {
    const cookie = await signIn('mobile-edit');
    const wallet = await createWallet('mobile-edit', { name: 'Tiền mặt', type: 'cash' });
    const category = await createCategory('mobile-edit', {
      name: 'Lương',
      kind: 'income',
      icon: 'wallet',
      color: '#113322',
    });
    const input = {
      type: 'income',
      amount: 30_000,
      walletId: wallet.id,
      categoryId: category.id,
      occurredAt,
    };
    const tx = await createTransaction('mobile-edit', input);
    const path = `${transactionsPath}/${tx.id}`;
    const get = () => detail(request(path, { headers: { cookie } }), context(tx.id));
    expect(await (await get()).json()).toMatchObject({ revision: 1 });

    await updateTransaction('mobile-edit', tx.id, { ...input, amount: 55_000 });
    expect(
      (await update(writeRequest(path, cookie, 'PUT', {}, input), context(tx.id))).status,
    ).toBe(400);
    expect(
      (
        await update(
          writeRequest(path, cookie, 'PUT', { 'If-Match': '"1"' }, input),
          context(tx.id),
        )
      ).status,
    ).toBe(409);
    expect(
      (await remove(writeRequest(path, cookie, 'DELETE', { 'If-Match': '"1"' }), context(tx.id)))
        .status,
    ).toBe(409);
    expect(await (await get()).json()).toMatchObject({ revision: 2, amount: 55_000 });

    const edits = await Promise.all(
      [30_000, 40_000].map((amount) =>
        update(
          writeRequest(path, cookie, 'PUT', { 'If-Match': '"2"' }, { ...input, amount }),
          context(tx.id),
        ),
      ),
    );
    expect(edits.map(({ status }) => status).sort()).toEqual([204, 409]);
    expect(
      (await remove(writeRequest(path, cookie, 'DELETE', { 'If-Match': '"3"' }), context(tx.id)))
        .status,
    ).toBe(204);
    expect((await get()).status).toBe(404);
  });
});
