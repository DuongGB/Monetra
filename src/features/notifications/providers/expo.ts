import type { PushMessage, RegistrationInput } from '../contract';
import type { SendOutcome } from './types';

export function classifyHttpStatus(status: number): SendOutcome {
  if (status >= 200 && status < 300) return { status: 'accepted' };
  if (status === 404 || status === 410) return { status: 'invalid' };
  if (status === 429 || status === 503) return { status: 'retryable' };
  return { status: 'failed' };
}
export function classifyExpoResult(value: unknown): SendOutcome {
  if (!value || typeof value !== 'object') return { status: 'unknown' };
  const item = value as { status?: unknown; id?: unknown; details?: { error?: unknown } };
  if (item.status === 'ok') return typeof item.id === 'string' ? { status: 'accepted', receiptId: item.id } : { status: 'accepted' };
  if (item.status !== 'error') return { status: 'unknown' };
  if (item.details?.error === 'DeviceNotRegistered') return { status: 'invalid' };
  if (item.details?.error === 'MessageRateExceeded') return { status: 'retryable' };
  return { status: 'failed' };
}

async function expoRequest(action: 'send' | 'getReceipts', body: unknown) {
  const response = await fetch(`https://exp.host/--/api/v2/push/${action}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(process.env.EXPO_ACCESS_TOKEN ? { Authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}` } : {}) },
    body: JSON.stringify(body), signal: AbortSignal.timeout(5000), redirect: 'error',
  });
  if (!response.ok) {
    const outcome = classifyHttpStatus(response.status);
    const header = response.headers.get('retry-after');
    const delay = header && /^\d+$/.test(header) ? Number(header) : header ? Math.ceil((Date.parse(header) - Date.now()) / 1000) : 60;
    return { outcome: outcome.status === 'retryable' ? { ...outcome, retryAfterSeconds: Number.isFinite(delay) ? Math.max(60, delay) : 60 } : outcome };
  }
  const reader = response.body?.getReader();
  if (!reader) return { outcome: { status: 'unknown' } as SendOutcome };
  const chunks: Uint8Array[] = []; let size = 0;
  while (true) {
    const part = await reader.read(); if (part.done) break;
    size += part.value.length; if (size > 65536) { await reader.cancel(); throw new Error('Response too large'); }
    chunks.push(part.value);
  }
  return { data: (JSON.parse(Buffer.concat(chunks).toString()) as { data?: unknown }).data };
}

export async function sendExpoPush(input: Extract<RegistrationInput, { platform: 'expo' }>, message: PushMessage): Promise<SendOutcome> {
  try {
    const ttl = Math.floor((Date.parse(message.expiresAt) - Date.now()) / 1000);
    if (ttl <= 0) return { status: 'failed' };
    const result = await expoRequest('send', { to: input.token, title: message.title, body: message.body, data: message.data, sound: 'default', channelId: 'daily-summary', ttl });
    if (result.outcome) return result.outcome;
    const ticket = Array.isArray(result.data) ? result.data[0] : result.data;
    const outcome = classifyExpoResult(ticket);
    return outcome.status === 'accepted' && !outcome.receiptId ? { status: 'unknown' } : outcome;
  } catch { return { status: 'unknown' }; }
}
export async function getExpoReceipts(ids: string[]): Promise<Record<string, SendOutcome>> {
  if (!ids.length) return {};
  try {
    const result = await expoRequest('getReceipts', { ids: ids.slice(0, 200) });
    if (!result.data || typeof result.data !== 'object' || Array.isArray(result.data)) return {};
    return Object.fromEntries(Object.entries(result.data).filter(([id]) => ids.includes(id)).map(([id, receipt]) => [id, classifyExpoResult(receipt)]));
  } catch { return {}; }
}
