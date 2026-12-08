export default function ReportsLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 w-48 rounded-xl bg-stone-200 dark:bg-stone-800" />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="h-24 rounded-2xl bg-stone-200 sm:h-28 dark:bg-stone-800" />
        <div className="h-24 rounded-2xl bg-stone-200 sm:h-28 dark:bg-stone-800" />
        <div className="h-24 rounded-2xl bg-stone-200 sm:h-28 dark:bg-stone-800" />
        <div className="h-24 rounded-2xl bg-stone-200 sm:h-28 dark:bg-stone-800" />
      </div>
      <div className="h-72 rounded-2xl bg-stone-200 dark:bg-stone-800" />
    </div>
  );
}
