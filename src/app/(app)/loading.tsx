export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-9 w-44 rounded-xl bg-stone-200 dark:bg-stone-800" />
      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12">
        <div className="h-44 rounded-2xl bg-stone-200 lg:col-span-7 dark:bg-stone-800" />
        <div className="h-44 rounded-2xl bg-stone-200 lg:col-span-5 dark:bg-stone-800" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="h-24 rounded-2xl bg-stone-200 dark:bg-stone-800" />
        <div className="h-24 rounded-2xl bg-stone-200 dark:bg-stone-800" />
        <div className="col-span-2 h-20 rounded-2xl bg-stone-200 sm:col-span-1 sm:h-24 dark:bg-stone-800" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12">
        <div className="h-72 rounded-2xl bg-stone-200 lg:col-span-7 dark:bg-stone-800" />
        <div className="h-72 rounded-2xl bg-stone-200 lg:col-span-5 dark:bg-stone-800" />
      </div>
    </div>
  );
}
