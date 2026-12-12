import { LoadingLabel, LoadingState, Skeleton, TableSkeleton } from "@/components/loading";

export default function Loading() {
  const label = "Cargando organismos";
  return (
    <LoadingState label={label}>
      <LoadingLabel>{label}</LoadingLabel>
      <div className="relative mt-5 md:pr-[27%]">
        <div className="absolute right-[2%] bottom-0 aspect-square w-[23%] max-w-60 bg-[url('/pagastu/archivo.webp')] bg-size-[200%] bg-bottom-right bg-no-repeat mix-blend-multiply max-md:top-0 max-md:right-0 max-md:w-[min(24%,6rem)] max-[370px]:hidden" />
        <p className="font-poster text-[clamp(2.7rem,5.6vw,5rem)] leading-[1.08] tracking-tight text-balance uppercase min-[370px]:max-md:pr-[25%]">
          ¿Quién reparte el dinero?
        </p>
        <div className="mt-3 max-w-2xl space-y-3 py-1.5">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
        </div>
        <div className="mt-5 flex max-w-2xl gap-3">
          <Skeleton className="h-12 flex-1" />
          <Skeleton className="h-12 w-24" />
        </div>
      </div>
      <Skeleton className="mt-10 mb-4 h-8 w-1/2 max-w-64" />
      <TableSkeleton rows={5} columns={5} />
    </LoadingState>
  );
}
