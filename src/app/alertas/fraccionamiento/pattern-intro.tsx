import Link from "next/link";
import { ChevronDown, ChartNoAxesColumn, Layers, Sigma } from "lucide-react";
import { alertQuery, type AlertFilters, type listFraccionamiento } from "@/lib/alerts";
import { formatNumber } from "@/lib/format";

const views = [
  { id: "todos", label: "Todos", icon: Layers },
  { id: "banda", label: "Cada ayuda", icon: ChartNoAxesColumn },
  { id: "suma", label: "La suma", icon: Sigma },
] as const;

export function PatternIntro({ filters, counts }: {
  filters: AlertFilters;
  counts: Awaited<ReturnType<typeof listFraccionamiento>>["counts"];
}) {
  return (
    <>
      <header className="relative border-t border-line-strong pt-6">
        <div aria-hidden className="absolute top-4 right-[1%] hidden aspect-square w-[20%] max-w-56 -rotate-6 bg-[url('/pagastu/archivo.webp')] bg-size-[200%] bg-top-left bg-no-repeat mix-blend-multiply md:block" />
        <div className="md:pr-[22%]">
          <h1 className="font-poster text-[clamp(2rem,4.5vw,4rem)] leading-[1.12] tracking-tight text-balance uppercase">
            ¿Qué ayudas se acercan a <span className="whitespace-nowrap text-accent">200.000 €?</span>
          </h1>
          <p className="mt-3 max-w-3xl leading-snug sm:leading-relaxed text-pretty sm:text-lg">
            Comparamos las ayudas que recibe un mismo beneficiario en una convocatoria, una a una o en conjunto.
          </p>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-pretty text-muted">
            Los 200.000 € son una referencia. Acercarse a esa cifra no demuestra fraccionamiento.
          </p>
        </div>
        <details className="group mt-2 text-sm">
          <summary className="inline-flex min-h-9 cursor-pointer list-none items-center gap-2 font-bold text-accent hover:underline [&::-webkit-details-marker]:hidden">
            Cómo se calcula <ChevronDown aria-hidden size={16} className="group-open:rotate-180" />
          </summary>
          <dl className="mt-2 grid gap-5 rounded-lg border border-line bg-elev p-5 leading-relaxed md:grid-cols-3">
            <div>
              <dt className="font-extrabold">Cada ayuda por separado</dt>
              <dd className="mt-1 text-muted">Al menos dos ayudas en un máximo de 90 días. Cada una alcanza los 180.000 € sin llegar a 200.000 €.</dd>
            </div>
            <div>
              <dt className="font-extrabold">La suma de las ayudas</dt>
              <dd className="mt-1 text-muted">Al menos dos ayudas de 50.000 € o más en un máximo de 180 días. Juntas alcanzan los 190.000 € sin llegar a 200.000 €.</dd>
            </div>
            <div>
              <dt className="font-extrabold">Qué revisar</dt>
              <dd className="mt-1 text-muted">Consulta las bases y el objeto de cada concesión. Un mismo beneficiario puede tener varios proyectos en la convocatoria.</dd>
            </div>
          </dl>
        </details>
      </header>
      <nav aria-label="Qué se acerca a 200.000 €" className="mt-5 mb-5 grid grid-cols-3 divide-x divide-ink overflow-hidden rounded-lg border border-ink bg-elev">
        {views.map(({ id, label, icon: Icon }) => {
          const tipo = id === "todos" ? "" : id;
          return (
            <Link key={id} href={`/alertas/fraccionamiento${alertQuery(filters, { tipo, page: 1, pagina: 1 })}`}
              aria-current={filters.tipo === tipo ? "page" : undefined}
              className="group flex flex-col items-center justify-center gap-1 px-1 py-3 text-center text-xs font-bold transition-colors hover:bg-highlight aria-[current=page]:bg-ink aria-[current=page]:text-paper focus-visible:-outline-offset-4 sm:flex-row sm:gap-3 sm:py-4 sm:text-base">
              <Icon size={19} aria-hidden className="hidden text-accent group-aria-[current=page]:text-flame md:block" />
              {label}
              <span className="rounded-full bg-subtle px-2 py-0.5 text-xs tabular-nums group-aria-[current=page]:bg-flame group-aria-[current=page]:text-ink sm:text-sm">
                {formatNumber(counts[id])}
              </span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
