import { z } from 'zod';
import { notificationRoute } from '@/features/notifications/http';
import { sendTestNotification } from '@/features/notifications/service';
const inputSchema = z.object({ registrationId: z.string().uuid() }).strict();
export function POST(request: Request) {
  return notificationRoute(request, async userId => {
    const input = inputSchema.parse(await request.json());
    await sendTestNotification(userId, input.registrationId);
    return { ok: true };
  });
}
