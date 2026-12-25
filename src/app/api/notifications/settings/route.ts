import { notificationRoute } from '@/features/notifications/http';
import { getNotificationSettings, updateNotificationSettings } from '@/features/notifications/service';
export function GET(request: Request) { return notificationRoute(request, getNotificationSettings); }
export function PATCH(request: Request) {
  return notificationRoute(request, async userId => {
    return updateNotificationSettings(userId, await request.json());
  });
}
