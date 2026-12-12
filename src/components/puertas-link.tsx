import Link from "next/link";
import { ArrowRight, Landmark, RefreshCw } from "lucide-react";
import { puertasLink } from "@/components/nav-items";
import { guard } from "@/lib/db";
import { formatNumber } from "@/lib/format";
import { countPuertas } from "@/lib/puertas";
import { cn } from "@/lib/utils";

export const PuertasLink = async ({ compact = false }: { compact?: boolean }) => {
  const total = await guard(countPuertas);
  if (total === "missing" || !total) return null;

  return (
    <Link
      href={puertasLink.href}
      className={cn(
        "group flex items-center gap-3 rounded-xl border-ink transition-colors hover:bg-highlight",
        compact
          ? "mt-5 max-w-[31rem] border bg-elev px-3 py-2.5 sm:mr-5 sm:px-4"
          : "gap-4 border-2 bg-elev p-4 shadow-[4px_4px_0_var(--flame)] sm:px-6",
      )}
    >
      <span aria-hidden="true" className={cn("relative grid shrink-0 place-items-center text-accent", compact ? "size-10" : "size-14 sm:size-20")}>
        <RefreshCw className="absolute size-full -rotate-12 transition-transform group-hover:rotate-12" strokeWidth={1.6} />
        <Landmark className="size-[45%] text-ink" />
      </span>
      <div>
        <h2 className={cn("font-poster leading-tight font-normal uppercase", compact ? "text-2xl" : "text-2xl sm:text-4xl")}>
          Puertas <span className="text-accent">giratorias</span>
        </h2>
        <p className={cn("mt-1 leading-snug text-pretty", compact ? "text-sm" : "text-sm sm:text-base")}>
          <strong>{formatNumber(total)}</strong> {total === 1 ? "coincidencia de nombre" : "coincidencias de nombre"} por verificar.
          {!compact && " Compara cargos públicos y nombramientos en empresas."}
        </p>
      </div>
      <ArrowRight className="ml-auto shrink-0 transition-transform group-hover:translate-x-1 max-[365px]:hidden" aria-hidden="true" />
    </Link>
  );
};
