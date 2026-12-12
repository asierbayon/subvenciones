import { LoadingIntro, LoadingState, Skeleton } from "@/components/loading";

export function IndicatorLoading() {
  const label = "Cargando indicador";
  return (
    <LoadingState label={label}>
      <LoadingIntro label={label} />
      <div className="mb-4 flex min-h-10 flex-wrap-reverse items-center justify-between gap-3">
        <Skeleton className="h-5 w-44" />
        <Skeleton className="h-10 w-40" />
      </div>
      <div className="grid gap-4">
        {["w-2/3", "w-4/5", "w-1/2"].map(width => (
          <div key={width} className="rounded-xl border border-line border-l-[3px] border-l-accent-border bg-elev p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-between">
              <Skeleton className={`h-5 ${width}`} />
              <Skeleton className="h-6 w-32" />
            </div>
            <Skeleton className="mt-3 h-3.5 w-2/5" />
            <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg bg-subtle/65 p-3 lg:grid-cols-4">
              {["w-1/2", "w-2/3", "w-3/5", "w-1/3"].map(size => (
                <div key={size}>
                  <Skeleton className="h-3 w-3/4" />
                  <Skeleton className={`mt-2 h-4 ${size}`} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </LoadingState>
  );
}
