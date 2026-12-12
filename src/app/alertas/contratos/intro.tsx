import Link from "next/link";
import { ChevronDown, Files, Layers, Link2 } from "lucide-react";
import { alertQuery, type AlertFilters } from "@/lib/alerts";
import { formatNumber } from "@/lib/format";

const views = [
  { id: "todos", label: "Todos", icon: Layers },
  { id: "menor_umbral", label: "Contratos menores repetidos", icon: Files },
  { id: "con_ayuda", label: "Contrato y ayuda", icon: Link2 },
] as const;

type View = typeof views[number]["id"];

const copy = {
  todos: {
    title: "¿Qué se repite en los",
    accent: "contratos públicos?",
    summary: "Buscamos proveedores que acumulan contratos menores de importes similares y adjudicatarios que reciben una ayuda hasta 180 días antes o después de un contrato.",
  },
  menor_umbral: {
    title: "¿Quién acumula",
    accent: "contratos menores?",
    summary: "Cada serie reúne al menos cinco contratos de importes similares que un mismo órgano adjudicó al mismo proveedor. Comparamos la media por contrato con una cifra de referencia.",
  },
  con_ayuda: {
    title: "¿Quién recibe",
    accent: "contratos y ayudas?",
    summary: "El mismo NIF aparece en un contrato y en una o varias ayudas. Mostramos cuántos días separan la fecha del contrato de la ayuda más cercana.",
  },
};

function Coverage({ meta }: { meta: Record<string, string> }) {
  const total = Number(meta.organismos);
  if (!Number.isFinite(total) || total <= 0) return null;
  const share = (value: string) => {
    const n = Number(value || 0);
    const pct = (n / total).toLocaleString("es-ES", { style: "percent", maximumFractionDigits: 1 });
    return `${formatNumber(n)} (${pct})`;
  };
  return (
    <div>
      <dt className="font-extrabold">Cómo identificamos los organismos</dt>
      <dd className="mt-1 text-muted">
        De {formatNumber(total)} organismos, {share(meta.organismos_nombre)} coinciden por nombre y {share(meta.organismos_dir3)} por código DIR3 único.
      </dd>
    </div>
  );
}

export function ContractsIntro({ filters, view, counts, meta }: {
  filters: AlertFilters; view: View; counts: Record<View, number>; meta: Record<string, string>;
}) {
  const text = copy[view];
  return (
    <>
      <header className="relative border-t border-line-strong pt-6">
        <div className="md:pr-[21%]">
          <h1 className="font-poster text-[clamp(2rem,4.2vw,4rem)] leading-[1.12] tracking-tight text-balance uppercase">
            {text.title} <span className="text-accent">{text.accent}</span>
          </h1>
          <p className="mt-3 max-w-3xl leading-snug text-pretty sm:text-lg">{text.summary}</p>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted">
            La identificación del organismo es aproximada. Estas coincidencias por sí solas no demuestran una irregularidad.
          </p>
        </div>
        <div aria-hidden className="absolute top-1 right-[1%] hidden aspect-square w-1/5 max-w-56 bg-[url('/pagastu/archivo.webp')] bg-size-[200%] bg-top-right bg-no-repeat mix-blend-multiply md:block" />
        <div className="mt-2 flex flex-wrap items-center gap-x-5 text-sm">
          <details className="group open:w-full">
            <summary className="inline-flex min-h-9 cursor-pointer list-none items-center gap-2 font-bold text-accent hover:underline [&::-webkit-details-marker]:hidden">
              Cómo se calcula <ChevronDown aria-hidden size={16} className="group-open:rotate-180" />
            </summary>
            <dl className="my-2 grid gap-5 rounded-lg border border-line bg-elev p-5 leading-relaxed md:grid-flow-col md:auto-cols-fr">
              <div>
                <dt className="font-extrabold">Contratos menores repetidos</dt>
                <dd className="mt-1 text-muted">Agrupamos cinco o más contratos del mismo órgano y proveedor desde el 90 % de una referencia de 15.000 € o 40.000 €, sin alcanzarla. Los datos históricos no siempre permiten verificar el tipo de contrato ni el IVA.</dd>
              </div>
              <div>
                <dt className="font-extrabold">Contrato y ayuda</dt>
                <dd className="mt-1 text-muted">Buscamos el mismo NIF en ayudas y contratos con hasta 180 días de diferencia. Comparamos órganos relacionados y, en contratos menores o sin convocatoria abierta, también organismos de la misma administración.</dd>
              </div>
              <Coverage meta={meta} />
            </dl>
          </details>
          <Link prefetch={false} href="/aviso-legal#rectificaciones" className="font-semibold text-accent hover:underline">
            Comunicar un error
          </Link>
        </div>
      </header>
      <nav aria-label="Comparaciones de contratos" className="my-5 grid grid-cols-3 divide-x divide-ink overflow-hidden rounded-lg border border-ink bg-elev">
        {views.map(({ id, label, icon: Icon }) => (
          <Link key={id} prefetch={false}
            href={`/alertas/contratos${alertQuery(filters, { tipo: id === "todos" ? "" : id, page: 1, pagina: 1 })}`}
            aria-current={id === view ? "page" : undefined}
            className="group flex flex-col items-center justify-between gap-1.5 px-1 py-3 text-center text-xs font-bold hover:bg-highlight aria-[current=page]:bg-ink aria-[current=page]:text-paper focus-visible:-outline-offset-4 sm:text-base lg:flex-row lg:justify-center lg:gap-3 lg:py-4">
            <Icon size={18} aria-hidden className="hidden text-accent group-aria-[current=page]:text-flame lg:block" />
            <span className="my-auto text-balance">{label}</span>
            <span className="rounded-full bg-subtle px-2 py-0.5 text-xs tabular-nums group-aria-[current=page]:bg-flame group-aria-[current=page]:text-ink">
              {formatNumber(counts[id])}
            </span>
          </Link>
        ))}
      </nav>
    </>
  );
}
