import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { AppError, err, ok, toActionError } from '@/lib/result';

describe('ActionResult helpers', () => {
  it('constructs ok and err results', () => {
    expect(ok({ id: '1' })).toEqual({ ok: true, data: { id: '1' } });
    expect(err('NOT_FOUND', 'Không tìm thấy.')).toEqual({
      ok: false,
      error: { code: 'NOT_FOUND', message: 'Không tìm thấy.', fieldErrors: undefined },
    });
  });

  it('maps AppError, ZodError, and unknown errors via toActionError', () => {
    const appErr = new AppError('CONFLICT', 'Đã tồn tại.', { name: ['Trùng tên'] });
    expect(toActionError(appErr)).toEqual({
      ok: false,
      error: {
        code: 'CONFLICT',
        message: 'Đã tồn tại.',
        fieldErrors: { name: ['Trùng tên'] },
      },
    });

    const parsed = z.object({ amount: z.number().positive('Phải lớn hơn 0') }).safeParse({
      amount: -1,
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(toActionError(parsed.error)).toEqual({
        ok: false,
        error: {
          code: 'VALIDATION',
          message: 'Dữ liệu không hợp lệ.',
          fieldErrors: { amount: ['Phải lớn hơn 0'] },
        },
      });
    }

    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(toActionError(new Error('boom'))).toEqual({
      ok: false,
      error: {
        code: 'INTERNAL',
        message: 'Đã xảy ra lỗi không mong muốn. Vui lòng thử lại.',
        fieldErrors: undefined,
      },
    });
    expect(consoleSpy).toHaveBeenCalledOnce();
    consoleSpy.mockRestore();
  });
});
