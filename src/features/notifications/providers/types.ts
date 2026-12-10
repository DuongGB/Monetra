export type SendOutcome = { status: 'accepted'; receiptId?: string }
  | { status: 'retryable'; retryAfterSeconds?: number }
  | { status: 'invalid' | 'failed' | 'unknown' };
