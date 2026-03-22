function PropertyCardSkeleton() {
  return (
    <article className="panel flex h-full flex-col overflow-hidden">
      <div className="h-44 shrink-0 animate-shimmer bg-gradient-to-r from-slate-200 via-white to-slate-200 bg-[length:200%_100%] sm:h-48" />
      <div className="flex flex-1 flex-col space-y-3 p-4">
        <div className="h-6 w-3/4 animate-shimmer rounded-lg bg-gradient-to-r from-slate-200 via-white to-slate-200 bg-[length:200%_100%]" />
        <div className="h-4 w-1/2 animate-shimmer rounded bg-gradient-to-r from-slate-200 via-white to-slate-200 bg-[length:200%_100%]" />
        <div className="h-4 w-full animate-shimmer rounded bg-gradient-to-r from-slate-200 via-white to-slate-200 bg-[length:200%_100%]" />
        <div className="h-8 w-full animate-shimmer rounded-xl bg-gradient-to-r from-slate-200 via-white to-slate-200 bg-[length:200%_100%]" />
        <div className="grid grid-cols-2 gap-2">
          <div className="h-4 animate-shimmer rounded bg-gradient-to-r from-slate-200 via-white to-slate-200 bg-[length:200%_100%]" />
          <div className="h-4 animate-shimmer rounded bg-gradient-to-r from-slate-200 via-white to-slate-200 bg-[length:200%_100%]" />
          <div className="h-4 animate-shimmer rounded bg-gradient-to-r from-slate-200 via-white to-slate-200 bg-[length:200%_100%]" />
          <div className="h-4 animate-shimmer rounded bg-gradient-to-r from-slate-200 via-white to-slate-200 bg-[length:200%_100%]" />
        </div>
        <div className="h-8 w-2/3 animate-shimmer rounded-full bg-gradient-to-r from-slate-200 via-white to-slate-200 bg-[length:200%_100%]" />
        <div className="mt-auto grid grid-cols-2 gap-2 pt-1">
          <div className="h-10 animate-shimmer rounded-[16px] bg-gradient-to-r from-slate-200 via-white to-slate-200 bg-[length:200%_100%]" />
          <div className="h-10 animate-shimmer rounded-[16px] bg-gradient-to-r from-slate-200 via-white to-slate-200 bg-[length:200%_100%]" />
        </div>
      </div>
    </article>
  );
}

export default PropertyCardSkeleton;
