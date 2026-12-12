import { ProfileLoading } from "@/components/archive-loading";
import { Skeleton } from "@/components/loading";

export default function Loading() {
  return (
    <ProfileLoading label="Cargando beneficiario">
      <p className="text-xl font-extrabold tracking-tight">Importe por año</p>
      <Skeleton className="mt-1 h-3 w-1/2" />
      <div className="mt-4 flex h-32 items-end gap-3 border-b border-ink sm:h-40 sm:gap-5">
        {["h-1/3", "h-3/5", "h-1/2", "h-4/5", "h-3/4", "h-5/6", "h-2/3", "h-2/5"].map(height => (
          <Skeleton key={height} className={`flex-1 ${height}`} />
        ))}
      </div>
      <Skeleton className="mt-6 h-4 w-32" />
    </ProfileLoading>
  );
}
