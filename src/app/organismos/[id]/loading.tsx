import { ProfileLoading } from "@/components/archive-loading";
import { Skeleton } from "@/components/loading";

export default function Loading() {
  return (
    <ProfileLoading label="Cargando organismo">
      <p className="text-2xl leading-tight font-extrabold tracking-tight">Principales beneficiarios</p>
      <Skeleton className="mt-2 mb-4 h-3 w-5/6" />
      <div className="divide-y divide-line">
        {["w-full", "w-4/5", "w-2/3", "w-1/2", "w-2/5"].map(width => (
          <div key={width} className="py-3">
            <div className="mb-2 flex justify-between">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-1/5" />
            </div>
            <Skeleton className={`h-1.5 ${width}`} />
          </div>
        ))}
      </div>
    </ProfileLoading>
  );
}
