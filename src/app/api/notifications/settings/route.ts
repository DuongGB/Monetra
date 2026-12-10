import { notificationRoute } from '@/features/notifications/http';
import { getNotificationSettings, setHideAmounts } from '@/features/notifications/service';
import { notificationSettingsSchema } from '@/features/notifications/schema';
export function GET(request: Request) { return notificationRoute(request, getNotificationSettings); }
export function PATCH(request: Request) {
  return notificationRoute(request, async userId => {
    const input = notificationSettingsSchema.parse(await request.json());
    await setHideAmounts(userId, input.hideAmounts);
    return getNotificationSettings(userId);
  });
}
