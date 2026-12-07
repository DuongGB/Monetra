import { ZodError } from 'zod';

export type ErrorCode = 'VALIDATION' | 'UNAUTHORIZED' | 'NOT_FOUND' | 'CONFLICT' | 'INTERNAL';

export interface ActionError {
  code: ErrorCode;
  message: string;
  fieldErrors?: Record<string, string[]>;
}

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: ActionError };

export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function ok<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

export function err(
  code: ErrorCode,
  message: string,
  fieldErrors?: Record<string, string[]>,
): ActionResult<never> {
  return { ok: false, error: { code, message, fieldErrors } };
}

export function toActionError(error: unknown): ActionResult<never> {
  if (error instanceof AppError) {
    return err(error.code, error.message, error.fieldErrors);
  }
  if (error instanceof ZodError) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of error.issues) {
      const key = issue.path.join('.') || '_form';
      fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message];
    }
    return err('VALIDATION', 'Dữ liệu không hợp lệ.', fieldErrors);
  }
  console.error('[Monetra internal error]', error);
  return err('INTERNAL', 'Đã xảy ra lỗi không mong muốn. Vui lòng thử lại.');
}
