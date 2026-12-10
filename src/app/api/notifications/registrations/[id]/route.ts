import { notificationRoute } from '@/features/notifications/http';
import { disableDevice, getRegistration } from '@/features/notifications/service';
import { AppError } from '@/lib/result';
type Context = { params: Promise<{ id: string }> };
export function GET(request: Request, context: Context) {
  return notificationRoute(request, async userId => {
    const row = await getRegistration(userId, (await context.params).id);
    if (!row) throw new AppError('NOT_FOUND', 'Thiết bị không tồn tại.');
    return row;
  });
}
export function DELETE(request: Request, context: Context) {
  return notificationRoute(request, async userId => { await disableDevice(userId, (await context.params).id); return { ok: true }; });
}
