import {
  mobileJson,
  mobileNoContent,
  mobileRoute,
  readMobileJson,
  readRevision,
  serializeTransaction,
} from '@/features/mobile/api';
import {
  deleteTransaction,
  getTransaction,
  updateTransaction,
} from '@/features/transactions/service';

type Context = { params: Promise<{ id: string }> };

export function GET(request: Request, { params }: Context) {
  return mobileRoute(request, async (userId) => {
    const { id } = await params;
    const row = await getTransaction(userId, id);
    return mobileJson({ ...serializeTransaction(row), revision: row.revision });
  });
}

export function PUT(request: Request, { params }: Context) {
  return mobileRoute(request, async (userId) => {
    const { id } = await params;
    const revision = readRevision(request);
    await updateTransaction(userId, id, await readMobileJson(request), revision);
    return mobileNoContent();
  });
}

export function DELETE(request: Request, { params }: Context) {
  return mobileRoute(request, async (userId) => {
    const { id } = await params;
    await deleteTransaction(userId, id, readRevision(request));
    return mobileNoContent();
  });
}
