import { LoadingIntro, LoadingState, Skeleton } from "@/components/loading";

export default function FindingsLoading() {
  const label = "Cargando investigaciones";
  return (
    <LoadingState label={label}>
      <LoadingIntro label={label} title="Cruces del archivo" lines={4} />
      <div className="grid gap-x-8 md:grid-cols-2">
        {["w-4/5", "w-full", "w-2/3", "w-5/6", "w-3/4", "w-11/12"].map(width => (
          <div key={width} className="border-t border-line py-4">
            <Skeleton className="h-3 w-32" />
            <Skeleton className={`mt-2 h-4 ${width}`} />
          </div>
        ))}
      </div>
    </LoadingState>
  );
}
