import { LoadingIntro, LoadingState, Skeleton } from "@/components/loading";

export default function Loading() {
  const label = "Buscando en el archivo";
  return (
    <LoadingState label={label}>
      <LoadingIntro label={label} lines={1} />
      <div className="mb-10 flex max-w-3xl items-center gap-3 rounded-xl border border-line-strong bg-elev p-2 pl-4">
        <Skeleton className="h-4 w-2/5" />
        <Skeleton className="ml-auto h-10 w-20" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {["Convocatorias", "Beneficiarios"].map(title => (
          <div key={title} className="rounded-xl border border-line bg-elev p-5">
            <p className="mb-3 text-xl font-bold tracking-tight">{title}</p>
            {["w-4/5", "w-3/5", "w-11/12", "w-2/3", "w-3/4"].map(width => (
              <div key={width} className="border-t border-line py-4">
                <Skeleton className={`h-4 ${width}`} />
                <Skeleton className="mt-2 h-3 w-2/5" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </LoadingState>
  );
}
