export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  if (process.env.NODE_ENV !== 'development' || process.env.NOTIFICATION_DEV_SCHEDULER === 'false' || process.env.VITEST) return;

  const { startDevNotificationScheduler } = await import('@/features/notifications/dev-scheduler');
  startDevNotificationScheduler();
}
