import { z } from 'zod';
import {
  getMobileTransactions,
  mobileJson,
  mobileRoute,
  readMobileJson,
} from '@/features/mobile/api';
import { createTransactionOnce } from '@/features/transactions/service';

const idempotencyKey = z.uuid('Yêu cầu thiếu mã chống lưu trùng hợp lệ.');

export function GET(request: Request) {
  return mobileRoute(request, async (userId) =>
    mobileJson(await getMobileTransactions(userId, new URL(request.url).searchParams)),
  );
}

export function POST(request: Request) {
  return mobileRoute(request, async (userId) => {
    const key = idempotencyKey.parse(request.headers.get('idempotency-key'));
    const { id, created } = await createTransactionOnce(userId, key, await readMobileJson(request));
    return mobileJson({ id }, created ? 201 : 200);
  });
}
