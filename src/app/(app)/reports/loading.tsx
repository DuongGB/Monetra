export default function ReportsLoading() {
  return (
    <div className="space-y-6 lg:space-y-7" aria-hidden="true">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <div className="luxury-shimmer h-9 w-56 rounded-xl" />
          <div className="luxury-shimmer h-4 w-72 rounded-lg" />
        </div>
        <div className="luxury-shimmer h-10 w-44 rounded-xl" />
      </div>
      <div className="flex gap-2">
        <div className="luxury-shimmer h-9 w-24 rounded-full" />
        <div className="luxury-shimmer h-9 w-28 rounded-full" />
        <div className="luxury-shimmer h-9 w-20 rounded-full" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="luxury-shimmer h-28 rounded-2xl" />
        <div className="luxury-shimmer h-28 rounded-2xl" />
        <div className="luxury-shimmer h-28 rounded-2xl" />
        <div className="luxury-shimmer h-28 rounded-2xl" />
      </div>
      <div className="luxury-shimmer h-80 rounded-2xl" />
    </div>
  );
}
