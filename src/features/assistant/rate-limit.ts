import { reserveRequestQuota } from '@/lib/request-quota';

const MAX_REQUESTS = 20;
const WINDOW_MS = 60_000;

export function reserveAssistantRequest(userId: string): Promise<number | null> {
  return reserveRequestQuota(`monetra:assistant:provider:${userId}`, MAX_REQUESTS, WINDOW_MS);
}
