import { LoadingIntro, LoadingState, Skeleton } from "@/components/loading";

export default function InvestigationsLoading() {
  const label = "Cargando investigaciones";
  return (
    <LoadingState label={label}>
      <LoadingIntro label={label} />
      <div className="my-7 grid gap-5 lg:grid-cols-2">
        {["w-2/3", "w-5/6"].map(width => (
          <div key={width} className="flex items-center gap-3 rounded-xl border-2 border-ink bg-elev p-4 shadow-[4px_4px_0_var(--flame)] sm:gap-6 sm:px-6">
            <Skeleton className="aspect-3/2 w-20 shrink-0 max-[365px]:w-16 sm:w-36" />
            <div className="flex-1">
              <Skeleton className={`h-7 sm:h-9 ${width}`} />
              <Skeleton className="mt-3 h-3.5 w-full" />
              <Skeleton className="mt-2 h-3.5 w-3/5" />
            </div>
          </div>
        ))}
      </div>
      <Skeleton className="h-6 w-44" />
      <Skeleton className="mt-2 mb-4 h-3.5 w-5/6 max-w-2xl" />
      <div className="rounded-xl border border-line bg-elev p-4">
        <Skeleton className="mb-5 h-4 w-28" />
        <div className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_8rem]">
          {["w-12", "w-20", "w-10"].map(width => (
            <div key={width}>
              <Skeleton className={`mb-2.5 h-3 ${width}`} />
              <Skeleton className="h-11 w-full" />
            </div>
          ))}
          <Skeleton className="h-11 w-full bg-accent-soft" />
        </div>
      </div>
      <div className="mt-10 grid gap-3">
        {["w-3/4", "w-5/6", "w-2/3"].map(width => (
          <div key={width} className="flex items-start gap-3 rounded-lg border border-line bg-elev p-5">
            <Skeleton className="size-10 shrink-0 rounded-full bg-accent-soft" />
            <div className="flex-1">
              <Skeleton className="h-3 w-1/4" />
              <Skeleton className={`mt-2 h-4 ${width}`} />
              <Skeleton className="mt-2 h-3 w-1/2" />
            </div>
            <Skeleton className="hidden h-6 w-40 self-center sm:block" />
          </div>
        ))}
      </div>
    </LoadingState>
  );
}
