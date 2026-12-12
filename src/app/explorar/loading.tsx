import { SearchSkeleton } from "@/components/explore-loading";
import { LoadingIntro, LoadingState, Skeleton } from "@/components/loading";

export default function Loading() {
  const label = "Cargando el explorador";
  return (
    <LoadingState label={label}>
      <LoadingIntro label={label} title="¿Dónde va tu dinero?" />
      <div className="mb-10 max-w-3xl"><SearchSkeleton /></div>
      <div className="my-8 grid items-center gap-4 rounded-xl border border-ink bg-accent-soft p-4 sm:p-6 md:grid-cols-2 lg:gap-10">
        <div>
          <Skeleton className="h-7 w-3/5" />
          <Skeleton className="mt-3 h-4 w-11/12" />
        </div>
        <SearchSkeleton />
      </div>
      <div className="border-y border-line py-8">
        <p className="section-title mb-5">La cuenta, por partes.</p>
        <div className="pointer-events-none grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {["concesiones", "convocatorias", "beneficiarios", "organismos"].map(category => (
            <div key={category} className="category" data-category={category}>
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="mt-2 h-3 w-1/2" />
            </div>
          ))}
        </div>
      </div>
    </LoadingState>
  );
}
