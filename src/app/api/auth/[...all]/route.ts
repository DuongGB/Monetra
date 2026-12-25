import { toNextJsHandler } from 'better-auth/next-js';
import { auth } from '@/lib/auth';
import { boundedAuthPost } from '@/features/auth/auth-handler';

const handler = toNextJsHandler(auth);
export const GET = handler.GET;
export async function POST(request: Request) { return boundedAuthPost(request, handler.POST); }
