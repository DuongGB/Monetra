export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.NODE_ENV !== 'development') return;

  const { startDevNotificationScheduler } = await import('@/features/notifications/dev-scheduler');
  startDevNotificationScheduler();
}
