import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function LoadingState({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <span className="sr-only" role="status">{label}</span>
      <div aria-hidden="true">{children}</div>
    </>
  );
}

export function Skeleton({ className }: { className: string }) {
  return <span aria-hidden="true" className={cn("skeleton block rounded-md bg-ink/12", className)} />;
}

export function LoadingLabel({ children }: { children: ReactNode }) {
  return <p className="eyebrow loading-label wrap-anywhere">{children}</p>;
}

export function LoadingIntro({ label, title, lines = 2 }: { label: string; title?: string; lines?: number }) {
  return (
    <div className="mb-8 min-w-0">
      <div className="flex items-center gap-3">
        <LoadingLabel>{label}</LoadingLabel>
        <span className="grow border-t border-line-strong" />
        <Skeleton className="hidden h-3.5 w-24 sm:block" />
      </div>
      <p className="mt-4 max-w-5xl text-[clamp(2rem,4.3vw,3.6rem)] leading-[1.04] font-[850] tracking-[-.055em] wrap-anywhere text-balance">
        {title ?? <Skeleton className="h-[1em] w-4/5 max-w-3xl" />}
      </p>
      {lines > 0 && (
        <div className="mt-3 grid max-w-3xl gap-3 py-1.5">
          {Array.from({ length: lines }, (_, i) => <Skeleton key={i} className="h-3.5 last:w-2/3" />)}
        </div>
      )}
    </div>
  );
}

const widths = ["w-2/3", "w-5/6", "w-1/2", "w-3/4"];

export function TableSkeleton({ rows = 6, columns = 4 }: { rows?: number; columns?: number }) {
  return (
    <div className="grid gap-3 md:gap-0 md:divide-y md:divide-line md:overflow-hidden md:rounded-lg md:border md:border-ink md:bg-elev">
      {Array.from({ length: rows + 1 }, (_, row) => (
        <div key={row} className={cn(
          "grid grid-cols-2 gap-4 p-4 md:flex md:items-center md:gap-6",
          row === 0 ? "hidden bg-ink md:flex" : "max-md:rounded-lg max-md:border max-md:border-line max-md:bg-elev",
        )}>
          {Array.from({ length: columns }, (_, col) => (
            <div key={col} className="col-span-1 first:col-span-2 md:flex-1 md:first:flex-[2]">
              <Skeleton className={cn(widths[(col + row) % widths.length], row === 0 ? "h-3 bg-paper/30" : "h-4")} />
              {row > 0 && col === 0 && <Skeleton className="mt-2 h-3 w-2/5" />}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
