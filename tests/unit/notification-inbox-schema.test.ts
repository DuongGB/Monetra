import { describe, expect, it } from 'vitest';
import { markInboxReadSchema } from '@/features/notifications/schema';

describe('markInboxReadSchema', () => {
  it('accepts a single notification UUID', () => {
    const parsed = markInboxReadSchema.parse({
      id: '11111111-1111-4111-8111-111111111111',
    });
    expect(parsed).toEqual({ id: '11111111-1111-4111-8111-111111111111' });
  });

  it('accepts marking all notifications as read', () => {
    const parsed = markInboxReadSchema.parse({ all: true });
    expect(parsed).toEqual({ all: true });
  });

  it.each([
    {},
    { all: false },
    { id: 'not-a-uuid' },
    { id: '11111111-1111-4111-8111-111111111111', all: true },
    { id: '11111111-1111-4111-8111-111111111111', extra: 1 },
  ])('rejects invalid payload %o', (payload) => {
    expect(markInboxReadSchema.safeParse(payload).success).toBe(false);
  });
});
