import { Skeleton } from "@/components/loading";

export function SearchSkeleton() {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-line-strong bg-elev p-2 pl-4">
      <Skeleton className="size-5 rounded-full" />
      <Skeleton className="h-4 w-2/5" />
      <Skeleton className="ml-auto h-10 w-20 bg-flame/25" />
    </div>
  );
}
