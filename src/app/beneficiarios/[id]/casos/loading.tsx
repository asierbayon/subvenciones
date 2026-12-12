import { LoadingIntro, LoadingState, Skeleton } from "@/components/loading";

export default function Loading() {
  const label = "Cargando casos";
  return (
    <LoadingState label={label}>
      <Skeleton className="mb-6 h-4 w-32" />
      <LoadingIntro label={label} />
      <div className="divide-y divide-line rounded-xl border border-line bg-elev">
        {["w-2/3", "w-1/2", "w-3/5", "w-5/6", "w-3/4", "w-4/5"].map(width => (
          <div key={width} className="grid items-center gap-3 p-4 sm:grid-cols-[1fr_auto] sm:px-5">
            <div>
              <Skeleton className={`h-4 ${width}`} />
              <Skeleton className="mt-2 h-3 w-32" />
            </div>
            <Skeleton className="h-5 w-24" />
          </div>
        ))}
      </div>
    </LoadingState>
  );
}
