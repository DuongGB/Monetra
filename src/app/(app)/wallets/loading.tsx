export default function WalletsLoading() {
  return (
    <div className="space-y-6 lg:space-y-7" aria-hidden="true">
      <div className="flex items-end justify-between gap-3">
        <div className="space-y-2">
          <div className="luxury-shimmer h-9 w-48 rounded-xl" />
          <div className="luxury-shimmer h-4 w-64 rounded-lg" />
        </div>
        <div className="luxury-shimmer h-10 w-28 rounded-xl" />
      </div>
      <div className="luxury-shimmer h-28 rounded-2xl" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="luxury-shimmer h-44 rounded-2xl" />
        <div className="luxury-shimmer h-44 rounded-2xl" />
        <div className="luxury-shimmer h-44 rounded-2xl" />
      </div>
    </div>
  );
}
