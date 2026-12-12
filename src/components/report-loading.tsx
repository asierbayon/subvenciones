import { LoadingIntro, LoadingState, Skeleton } from "@/components/loading";

export function ReportLoading({ label, title }: { label: string; title: string }) {
  return (
    <LoadingState label={label}>
      <LoadingIntro label={label} title={title} />
      <Skeleton className="mb-5 h-4 w-4/5" />
      <div className="grid gap-3">
        {["w-1/3", "w-1/2", "w-2/5", "w-1/4"].map(width => (
          <div key={width} className="grid gap-3 rounded-xl border border-line bg-elev p-4">
            <Skeleton className={`h-4 ${width}`} />
            <Skeleton className="h-3 w-5/6" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        ))}
      </div>
    </LoadingState>
  );
}
