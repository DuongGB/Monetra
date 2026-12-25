import { notificationRoute } from '@/features/notifications/http';
import { getNotificationInbox } from '@/features/notifications/service';

export function GET(request: Request) {
  return notificationRoute(request, getNotificationInbox);
}
