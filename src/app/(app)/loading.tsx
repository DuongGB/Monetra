export default function DashboardLoading() {
  return (
    <div className="space-y-6 lg:space-y-7" aria-hidden="true">
      <div className="flex items-end justify-between gap-3">
        <div className="space-y-2">
          <div className="luxury-shimmer h-9 w-40 rounded-xl" />
          <div className="luxury-shimmer h-4 w-56 rounded-lg" />
        </div>
        <div className="luxury-shimmer h-10 w-28 rounded-xl" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12">
        <div className="luxury-shimmer h-56 rounded-2xl lg:col-span-7" />
        <div className="luxury-shimmer h-56 rounded-2xl lg:col-span-5" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="luxury-shimmer h-24 rounded-2xl" />
        <div className="luxury-shimmer h-24 rounded-2xl" />
        <div className="luxury-shimmer col-span-2 h-24 rounded-2xl sm:col-span-1" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12">
        <div className="luxury-shimmer h-72 rounded-2xl lg:col-span-7" />
        <div className="luxury-shimmer h-72 rounded-2xl lg:col-span-5" />
      </div>
    </div>
  );
}
