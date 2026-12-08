export default function SettingsLoading() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-8 w-36 rounded-xl bg-stone-200 dark:bg-stone-800" />
        <div className="h-4 w-72 rounded-lg bg-stone-200 dark:bg-stone-800" />
      </div>

      <div className="space-y-6">
        <div className="h-56 rounded-2xl bg-stone-200 dark:bg-stone-800" />
        <div className="h-80 rounded-2xl bg-stone-200 dark:bg-stone-800" />
        <div className="h-96 rounded-2xl bg-stone-200 dark:bg-stone-800" />
      </div>
    </div>
  );
}
