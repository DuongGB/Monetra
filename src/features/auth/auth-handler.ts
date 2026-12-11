import { readBoundedJson } from '@/lib/bounded-json';

export async function boundedAuthPost(request: Request, handler: (request: Request) => Promise<Response>): Promise<Response> {
  const headers = { 'Cache-Control': 'no-store' };
  if (request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') return Response.json({ error: 'Yêu cầu phải dùng JSON.' }, { status: 415, headers });
  const body = await readBoundedJson(request, 8192);
  if (!body || typeof body !== 'object' || Array.isArray(body)) return Response.json({ error: 'Yêu cầu không hợp lệ.' }, { status: 400, headers });
  const forwardedHeaders = new Headers(request.headers); forwardedHeaders.delete('content-length');
  return handler(new Request(request.url, { method: 'POST', headers: forwardedHeaders, body: JSON.stringify(body) }));
}
