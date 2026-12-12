import { LoadingIntro, LoadingState, Skeleton, TableSkeleton } from "@/components/loading";

export function DirectoryLoading({ label, title, columns }: { label: string; title: string; columns: number }) {
  return (
    <LoadingState label={label}>
      <LoadingIntro label={label} title={title} />
      <div className="mb-6 flex h-14 items-center justify-between rounded-lg border border-ink bg-elev px-5">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="size-4" />
      </div>
      <TableSkeleton rows={6} columns={columns} />
    </LoadingState>
  );
}

export function RecordLoading({ kind }: { kind: "concesión" | "convocatoria" }) {
  const label = `Cargando ${kind}`;
  const issuer = kind === "concesión" ? "Quién concede" : "Quién convoca";
  return (
    <LoadingState label={label}>
      <LoadingIntro label={label} />
      <div className="mb-6 rounded-lg border border-ink bg-elev shadow-[3px_3px_0_var(--flame)]">
        <div className="grid gap-5 p-4 sm:p-5 md:grid-cols-2">
          {[issuer, "Quién gobernaba"].map(heading => (
            <div key={heading}>
              <p className="eyebrow">{heading}</p>
              <Skeleton className="mt-3 h-4 w-5/6" />
              <Skeleton className="mt-2 h-3 w-3/5" />
            </div>
          ))}
        </div>
        <div className="border-t border-line px-5 py-3.5">
          <Skeleton className="h-3 w-3/4 max-w-md" />
        </div>
      </div>
      <div className="mb-5 flex gap-2">
        <Skeleton className="h-6 w-24 rounded-full" />
        <Skeleton className="h-6 w-36 rounded-full" />
      </div>
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
        {["w-5/6", "w-1/2", "w-2/3", "w-3/4", "w-3/5", "w-full"].map(width => (
          <div key={width} className="rounded-xl border border-line bg-elev p-4">
            <Skeleton className="h-3 w-24" />
            <Skeleton className={`mt-2 h-5 ${width}`} />
          </div>
        ))}
      </div>
    </LoadingState>
  );
}

export function ProfileLoading({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <LoadingState label={label}>
      <LoadingIntro label={label} lines={1} />
      <div className="grid overflow-hidden rounded-xl border border-ink bg-elev lg:grid-cols-[39%_1fr]">
        <div className="grid content-center gap-4 bg-ink p-5 sm:p-8">
          <Skeleton className="h-3 w-32 bg-paper/25" />
          <Skeleton className="h-12 w-5/6 bg-paper/30" />
          <Skeleton className="h-4 w-3/5 bg-paper/25" />
          <Skeleton className="mt-2 h-11 w-40 bg-flame/50" />
        </div>
        <div className="p-5 sm:p-7">{children}</div>
      </div>
    </LoadingState>
  );
}
