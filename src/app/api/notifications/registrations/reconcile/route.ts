import { notificationRoute } from '@/features/notifications/http';
import { reconcileDevice } from '@/features/notifications/service';
export function POST(request: Request) { return notificationRoute(request, async userId => reconcileDevice(userId, await request.json())); }
