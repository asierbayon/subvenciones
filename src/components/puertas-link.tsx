import Link from "next/link";
import { ArrowRight, Landmark, RefreshCw } from "lucide-react";
import { puertasLink } from "@/components/nav-items";
import { guard } from "@/lib/db";
import { formatNumber } from "@/lib/format";
import { countPuertas } from "@/lib/puertas";

export const PuertasLink = async () => {
  const total = await guard(countPuertas);
  if (total === "missing" || !total) return null;

  return (
    <Link
      href={puertasLink.href}
      className="group flex items-center gap-4 rounded-xl border-2 border-ink bg-elev p-4 shadow-[4px_4px_0_var(--flame)] transition-colors hover:bg-highlight sm:px-6"
    >
      <span aria-hidden="true" className="relative grid size-14 shrink-0 place-items-center text-accent sm:size-20">
        <RefreshCw className="absolute size-full -rotate-12 transition-transform group-hover:rotate-12" strokeWidth={1.6} />
        <Landmark className="size-[45%] text-ink" />
      </span>
      <div>
        <h2 className="font-poster text-2xl leading-tight font-normal uppercase sm:text-4xl">
          Puertas <span className="text-accent">giratorias</span>
        </h2>
        <p className="mt-1 text-sm leading-snug text-pretty sm:text-base">
          <strong>{formatNumber(total)}</strong> {total === 1 ? "coincidencia de nombre" : "coincidencias de nombre"} por verificar.
          Compara cargos públicos y nombramientos en empresas.
        </p>
      </div>
      <ArrowRight className="ml-auto shrink-0 transition-transform group-hover:translate-x-1 max-[365px]:hidden" aria-hidden="true" />
    </Link>
  );
};
