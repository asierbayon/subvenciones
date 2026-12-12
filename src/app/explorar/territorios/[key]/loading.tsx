import { LoadingIntro, LoadingState, Skeleton } from "@/components/loading";

export default function Loading() {
  const label = "Cargando la ficha territorial";
  return (
    <LoadingState label={label}>
      <Skeleton className="mb-6 h-4 w-2/3 max-w-lg" />
      <LoadingIntro label={label} />
      <div className="grid gap-x-5 gap-y-4 border-y-2 border-ink py-5 max-sm:grid-cols-2 sm:grid-cols-[2fr_1fr_1fr]">
        {["Subvenciones dinerarias", "Concesiones", "Convocatorias"].map(metric => (
          <div key={metric} className="max-sm:first:col-span-2">
            <p className="text-sm font-semibold text-muted">{metric}</p>
            <Skeleton className="mt-2 h-7 w-2/3 sm:h-10" />
          </div>
        ))}
      </div>
      <Skeleton className="mt-4 h-3 w-5/6" />
      <div className="mt-10 grid gap-10 lg:grid-cols-[1.45fr_1fr]">
        {["Últimas concesiones", "Quién concede"].map(title => (
          <div key={title}>
            <p className="section-title mb-4">{title}</p>
            {["w-4/5", "w-3/5", "w-2/3"].map(width => (
              <div key={width} className="space-y-3 border-t border-line py-5">
                <Skeleton className={`h-5 ${width}`} />
                <Skeleton className="h-3 w-1/3" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </LoadingState>
  );
}
