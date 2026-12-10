import { ZodError } from 'zod';
import { auth } from '@/lib/auth';
import { AppError } from '@/lib/result';

export async function notificationRoute(request: Request, handler: (userId: string) => Promise<unknown>): Promise<Response> {
  const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
  try {
    if (request.method !== 'GET') {
      if (request.headers.get('origin') !== new URL(request.url).origin) return json({ error: 'Yêu cầu không hợp lệ.' }, 403);
      if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return json({ error: 'Yêu cầu phải dùng JSON.' }, 415);
    }
    const session = await auth.api.getSession({ headers: request.headers, query: { disableCookieCache: true, disableRefresh: true } });
    if (!session) return json({ error: 'Vui lòng đăng nhập.' }, 401);
    return json(await handler(session.user.id));
  } catch (error) {
    if (error instanceof ZodError || error instanceof SyntaxError) return json({ error: 'Dữ liệu không hợp lệ.' }, 400);
    if (error instanceof AppError) return json({ error: error.message }, error.code === 'NOT_FOUND' ? 404 : error.code === 'CONFLICT' ? 409 : 400);
    // Subscription/provider errors can contain credentials and financial payloads.
    return json({ error: 'Không thể cập nhật thông báo. Vui lòng thử lại.' }, 500);
  }
}
