import { describe, expect, it, vi } from 'vitest';
import { classifyHttpStatus, classifyExpoResult, sendExpoPush } from '@/features/notifications/providers/expo';
describe('push submission outcomes', () => {
  it('separates acceptance, invalid destinations, rejection and ambiguous replies', () => {
    expect(classifyHttpStatus(201).status).toBe('accepted');
    expect(classifyHttpStatus(410).status).toBe('invalid');
    expect(classifyHttpStatus(429).status).toBe('retryable');
    expect(classifyHttpStatus(302).status).toBe('failed');
    expect(classifyExpoResult({ status: 'ok', id: 'receipt-1' })).toEqual({ status: 'accepted', receiptId: 'receipt-1' });
    expect(classifyExpoResult({ status: 'error', details: { error: 'DeviceNotRegistered' } }).status).toBe('invalid');
    expect(classifyExpoResult({ status: 'error', details: { error: 'MessageRateExceeded' } }).status).toBe('retryable');
    expect(classifyExpoResult({ unexpected: true }).status).toBe('unknown');
  });
  it('does not retry an ambiguous timeout after submission', async () => {
    vi.stubGlobal('fetch', async () => { throw new Error('timeout'); });
    const outcome = await sendExpoPush({ platform: 'expo', token: 'ExpoPushToken[abc]', os: 'ios' }, { title: 'Test', body: 'Test', data: { kind: 'test' }, tag: 'test', expiresAt: new Date(Date.now() + 60000).toISOString() });
    expect(outcome.status).toBe('unknown'); vi.unstubAllGlobals();
  });
});
