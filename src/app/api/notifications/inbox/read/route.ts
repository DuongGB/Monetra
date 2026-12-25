import { notificationRoute } from '@/features/notifications/http';
import { markNotificationInboxRead } from '@/features/notifications/service';

export function POST(request: Request) {
  return notificationRoute(request, async (userId) => {
    return markNotificationInboxRead(userId, await request.json());
  });
}
