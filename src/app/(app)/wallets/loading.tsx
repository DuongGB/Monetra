export default function WalletsLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 w-44 rounded-xl bg-stone-200 dark:bg-stone-800" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="h-36 rounded-2xl bg-stone-200 dark:bg-stone-800" />
        <div className="h-36 rounded-2xl bg-stone-200 dark:bg-stone-800" />
      </div>
    </div>
  );
}
