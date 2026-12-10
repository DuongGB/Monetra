export default function CategoriesLoading() {
  return (
    <div className="space-y-6 lg:space-y-7" aria-hidden="true">
      <div className="flex items-end justify-between gap-3">
        <div className="space-y-2">
          <div className="luxury-shimmer h-9 w-52 rounded-xl" />
          <div className="luxury-shimmer h-4 w-64 rounded-lg" />
        </div>
        <div className="luxury-shimmer h-10 w-28 rounded-xl" />
      </div>
      <div className="luxury-shimmer h-11 w-72 rounded-xl" />
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        <div className="luxury-shimmer h-20 rounded-2xl" />
        <div className="luxury-shimmer h-20 rounded-2xl" />
        <div className="luxury-shimmer h-20 rounded-2xl" />
        <div className="luxury-shimmer h-20 rounded-2xl" />
        <div className="luxury-shimmer h-20 rounded-2xl" />
        <div className="luxury-shimmer h-20 rounded-2xl" />
      </div>
    </div>
  );
}
