export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-9 w-44 rounded-xl bg-slate-200 dark:bg-slate-800" />
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="h-44 rounded-2xl bg-slate-200 lg:col-span-7 dark:bg-slate-800" />
        <div className="h-44 rounded-2xl bg-slate-200 lg:col-span-5 dark:bg-slate-800" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="h-24 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-24 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-24 rounded-2xl bg-slate-200 dark:bg-slate-800" />
      </div>
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="h-72 rounded-2xl bg-slate-200 lg:col-span-7 dark:bg-slate-800" />
        <div className="h-72 rounded-2xl bg-slate-200 lg:col-span-5 dark:bg-slate-800" />
      </div>
    </div>
  );
}
