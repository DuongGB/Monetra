export default function ReportsLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 w-48 rounded-xl bg-stone-200 dark:bg-stone-800" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="h-28 rounded-2xl bg-stone-200 dark:bg-stone-800" />
        <div className="h-28 rounded-2xl bg-stone-200 dark:bg-stone-800" />
        <div className="h-28 rounded-2xl bg-stone-200 dark:bg-stone-800" />
        <div className="h-28 rounded-2xl bg-stone-200 dark:bg-stone-800" />
      </div>
      <div className="h-72 rounded-2xl bg-stone-200 dark:bg-stone-800" />
    </div>
  );
}
