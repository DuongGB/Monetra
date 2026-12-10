import { notificationRoute } from '@/features/notifications/http';
import { registrationSchema } from '@/features/notifications/schema';
import { releaseRegistration } from '@/features/notifications/repository';
export function POST(request: Request) {
  return notificationRoute(request, async () => {
    await releaseRegistration(registrationSchema.parse(await request.json()));
    return { ok: true };
  });
}
