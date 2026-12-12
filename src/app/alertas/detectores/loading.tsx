import { LoadingIntro, LoadingState, Skeleton } from "@/components/loading";

export default function CatalogLoading() {
  const label = "Cargando indicadores";
  return (
    <LoadingState label={label}>
      <LoadingIntro label={label} title="¿Qué quieres saber?" />
      <div className="grid gap-8 lg:grid-cols-2">
        {["Reparto, fechas e importes", "Empresas, contratos y cargos públicos"].map(group => (
          <div key={group}>
            <p className="mb-3 text-2xl font-extrabold tracking-[-.035em]">{group}</p>
            <div className="divide-y divide-line rounded-xl border border-ink bg-elev">
              {["w-4/5", "w-full", "w-2/3", "w-5/6", "w-3/4"].map(width => (
                <div key={width} className="flex min-h-24 items-center gap-3 px-3 py-4 sm:gap-4 sm:px-5 lg:min-h-27">
                  <Skeleton className="size-9 shrink-0 rounded-full bg-accent-soft sm:size-11" />
                  <div className="flex-1">
                    <Skeleton className={`h-5 ${width}`} />
                    <Skeleton className="mt-3 h-3 w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </LoadingState>
  );
}
