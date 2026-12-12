import { LoadingIntro, LoadingState, Skeleton } from "@/components/loading";

export default function Loading() {
  const label = "Cargando el panel de cifras";
  return (
    <LoadingState label={label}>
      <div className="flex flex-col lg:flex-row lg:gap-4">
        <div className="min-w-0 flex-1">
          <LoadingIntro label={label} title="¿Cuánto suma la cuenta?" lines={3} />
        </div>
        <div className="mb-6 flex h-14 w-full shrink-0 items-center gap-4 rounded-xl border border-line bg-subtle px-4 sm:h-12 sm:w-[26rem]">
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="h-4 w-1/5" />
          <Skeleton className="h-4 flex-1" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {["Importe", "Concesiones", "Convocatorias", "Beneficiarios"].map(metric => (
          <div key={metric} className="rounded-lg border border-ink bg-elev p-3 first:shadow-[3px_3px_0_var(--flame)] sm:p-5">
            <p className="font-mono text-[10px] font-bold tracking-wider text-muted uppercase sm:text-xs">{metric}</p>
            <Skeleton className="mt-3 h-6 w-3/4 sm:h-8" />
            <Skeleton className="mt-3 h-3 w-5/6" />
          </div>
        ))}
      </div>
      <div className="mt-5 space-y-3 rounded-xl border border-line bg-elev/70 p-4">
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-11/12" />
        <Skeleton className="h-3 w-2/5" />
      </div>
      <div className="mt-8 grid gap-5 xl:grid-cols-2">
        <div className="rounded-xl border border-line bg-elev p-4 sm:p-6">
          <p className="text-xl font-bold tracking-tight">Importe por año</p>
          <div className="mt-4 flex h-64 items-end gap-2 border-b border-line pb-3 sm:gap-3">
            {["h-1/3", "h-1/2", "h-2/5", "h-3/4", "h-3/5", "h-5/6", "h-2/3", "h-1/4"].map(height => (
              <Skeleton key={height} className={`flex-1 ${height}`} />
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-line bg-elev p-4 sm:p-6">
          <p className="text-xl font-bold tracking-tight">Por territorio</p>
          {["w-full", "w-4/5", "w-2/3", "w-1/2", "w-2/5", "w-1/4"].map(width => (
            <div key={width} className="mt-5">
              <Skeleton className="mb-2 h-3 w-1/4" />
              <Skeleton className={`h-2.5 ${width}`} />
            </div>
          ))}
        </div>
      </div>
    </LoadingState>
  );
}
