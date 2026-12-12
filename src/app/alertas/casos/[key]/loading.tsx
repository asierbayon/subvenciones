import { LoadingLabel, LoadingState, Skeleton } from "@/components/loading";

export default function CaseLoading() {
  return (
    <LoadingState label="Cargando el caso">
      <div className="mx-auto max-w-5xl">
        <div className="flex h-10 items-center justify-between">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-9 w-32 sm:w-48" />
        </div>
        <div className="my-6 sm:my-8">
          <LoadingLabel>Cargando el caso</LoadingLabel>
          <Skeleton className="mt-3 h-8 w-4/5 sm:h-12" />
          <Skeleton className="mt-5 h-4 w-full max-w-3xl" />
          <Skeleton className="mt-2 h-4 w-2/3 max-w-xl" />
        </div>
        <div className="mb-5 space-y-2 rounded-xl border border-terra-border bg-terra-soft p-4">
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-3/4" />
        </div>
        <div className="grid gap-6 lg:grid-cols-[1.8fr_1fr] lg:gap-10">
          <div className="rounded-lg border border-ink bg-elev p-5 shadow-[3px_3px_0_var(--ink)] sm:p-7">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="mt-3 h-10 w-2/3" />
            <Skeleton className="mt-6 h-4 w-full" />
            <Skeleton className="mt-2 h-4 w-5/6" />
            <Skeleton className="mt-2 h-4 w-1/2" />
          </div>
          <div className="space-y-3">
            <Skeleton className="h-5 w-1/3" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-3/5" />
            <div className="flex justify-between border-t border-line pt-4">
              <Skeleton className="h-3 w-1/4" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          </div>
        </div>
      </div>
    </LoadingState>
  );
}
