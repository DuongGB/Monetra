import { notificationRoute } from '@/features/notifications/http';
import { registerDevice } from '@/features/notifications/service';
export function POST(request: Request) { return notificationRoute(request, async userId => registerDevice(userId, await request.json())); }
