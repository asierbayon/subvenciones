import { SearchSkeleton } from "@/components/explore-loading";
import { LoadingIntro, LoadingState, Skeleton } from "@/components/loading";

export default function Loading() {
  const label = "Cargando territorios";
  return (
    <LoadingState label={label}>
      <LoadingIntro label={label} title="¿Qué pasa en tu zona?" />
      <div className="max-w-2xl"><SearchSkeleton /></div>
      <Skeleton className="mt-10 h-8 w-4/5 max-w-xl" />
      <Skeleton className="mt-4 mb-6 h-3 w-11/12 max-w-4xl" />
      <div className="grid gap-x-8 md:grid-cols-2">
        {["w-3/4", "w-1/2", "w-4/5", "w-2/3", "w-full", "w-3/5", "w-5/6", "w-2/5"].map(width => (
          <div key={width} className="flex items-center justify-between border-t border-line py-4">
            <div className="w-1/2">
              <Skeleton className="h-3 w-2/3" />
              <Skeleton className={`mt-2 h-5 ${width}`} />
            </div>
            <Skeleton className="h-4 w-1/4" />
          </div>
        ))}
      </div>
    </LoadingState>
  );
}
