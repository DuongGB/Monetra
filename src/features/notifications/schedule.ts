const DAY = 86_400_000;
const VIETNAM_OFFSET = 7 * 3_600_000;
export const NOTIFICATION_TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export function vietnamDay(now: Date): string {
  return new Date(now.getTime() + VIETNAM_OFFSET).toISOString().slice(0, 10);
}

export function nextNotificationAt(time: string, now: Date): Date {
  if (!NOTIFICATION_TIME_PATTERN.test(time) || !Number.isFinite(now.getTime())) throw new Error('Invalid notification schedule');
  const candidate = new Date(`${vietnamDay(now)}T${time}:00+07:00`);
  return candidate > now ? candidate : new Date(candidate.getTime() + DAY);
}

export function getOccurrence(scheduledAt: Date) {
  return { day: vietnamDay(new Date(new Date(`${vietnamDay(scheduledAt)}T00:00:00+07:00`).getTime() - DAY)), expiresAt: new Date(scheduledAt.getTime() + 3_600_000) };
}

export const NOTIFICATION_RETENTION_DAYS = 30;

export function getRetentionCutoff(now: Date): Date {
  if (!Number.isFinite(now.getTime())) throw new Error('Invalid cleanup reference date');
  return new Date(now.getTime() - NOTIFICATION_RETENTION_DAYS * DAY);
}
