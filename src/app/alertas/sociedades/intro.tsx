import Link from "@/components/result-link";
import { ChevronDown, Landmark, Minus, Plus } from "lucide-react";
import { alertQuery, type AlertFilters } from "@/lib/alerts";
import { formatNumber } from "@/lib/format";

const views = [
  { id: "", label: "Todas", title: "¿Qué ayudas reciben las", accent: "sociedades?",
    text: "Comparamos las ayudas con el capital social y las fechas de constitución y cierre que publica el Registro Mercantil. Una sociedad puede aparecer por varios motivos." },
  { id: "importe_capital", label: "Ayuda y capital", title: "¿Cuántas veces supera la ayuda al", accent: "capital social?",
    text: "La ayuda equivale al menos a diez veces el capital publicado. Si hay varias, destacamos la que representa el mayor múltiplo del capital." },
  { id: "nueva_capital", label: "Primer año y poco capital", title: "¿Qué ayudas llegan en el", accent: "primer año?",
    text: "Estas sociedades recibieron ayudas durante los primeros 365 días desde su constitución y tenían un capital de hasta 3.100 €. Destacamos la ayuda de mayor importe." },
  { id: "nueva_disuelta", label: "Creación y cierre", title: "¿Qué sociedades de reciente creación", accent: "cerraron?",
    text: "La sociedad recibió una ayuda en sus primeros 365 días y el Registro publicó su cierre en los 730 días siguientes a esa ayuda." },
  { id: "disuelta_pronto", label: "Cierre tras la ayuda", title: "¿Qué sociedades cerraron tras", accent: "recibir ayudas?",
    text: "El Registro publicó el cierre en los 540 días posteriores a una ayuda de al menos 10.000 €. Mostramos la ayuda del grupo más cercana al cierre." },
];

const path = "/alertas/sociedades";

export function societyHref(filters: AlertFilters, includeVehicles: boolean) {
  const query = new URLSearchParams(alertQuery(filters, { page: 1, pagina: 1 }));
  if (includeVehicles) query.set("vehiculos", "1");
  return query.size ? `${path}?${query}` : path;
}

function RegistryIllustration() {
  return (
    <svg aria-hidden viewBox="0 0 232 203" className="absolute top-3 right-[1%] hidden w-[21%] max-w-56 md:block">
      <defs>
        <pattern id="print-dots" width="4" height="4" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="currentColor" />
        </pattern>
      </defs>
      <g transform="rotate(-12 114 98)" stroke="currentColor" strokeWidth="2">
        <rect x="37" y="28" width="128" height="151" fill="url(#print-dots)" />
        <rect x="43" y="20" width="128" height="151" className="fill-paper" />
        <path d="M53 31h108v129H53z" fill="none" strokeWidth="1" />
        <text x="107" y="65" textAnchor="middle" fontSize="31" className="fill-ink font-poster" stroke="none">BORME</text>
        <path d="M62 73h90M62 78h90M62 95h24m8 0h58M62 103h24m8 0h58M62 111h24m8 0h58M62 119h24m8 0h58M62 127h24m8 0h58M62 135h24m8 0h58M62 143h24m8 0h58" />
        <path d="M62 88h24m8 0h58" strokeWidth="4" />
      </g>
      <g transform="rotate(13 162 136)">
        <circle cx="162" cy="136" r="44" className="fill-flame stroke-paper" strokeWidth="5" />
        <circle cx="162" cy="136" r="37" stroke="currentColor" strokeWidth="4" fill="none" />
        <circle cx="162" cy="136" r="31" stroke="currentColor" strokeWidth="2" strokeDasharray="2 3" fill="none" />
        <Landmark x="141" y="114" width="42" height="42" strokeWidth="2.5" />
      </g>
      <path d="m173 48 8-22 8 4-13 20zm8 11 29-17 4 9-31 12zm4 13 26 1-1 8-25-5z" className="fill-flame" />
    </svg>
  );
}

export function SocietyIntro({ filters, includeVehicles, counts }: {
  filters: AlertFilters; includeVehicles: boolean; counts: Record<string, number>;
}) {
  const current = views.find(view => view.id === filters.tipo) ?? views[0];
  return (
    <>
      <header className="relative border-t border-line-strong pt-6">
        <div className="md:pr-[23%]">
          <h1 className="font-poster text-[clamp(2rem,4.2vw,4rem)] leading-[1.12] tracking-tight text-balance uppercase">
            {current.title} <span className="text-accent">{current.accent}</span>
          </h1>
          <p className="mt-3 max-w-3xl leading-snug text-pretty sm:text-lg">{current.text}</p>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted">
            El capital social no mide la facturación ni el valor de la empresa. Una coincidencia no demuestra una irregularidad.
          </p>
        </div>
        <RegistryIllustration />
        <div className="mt-2 flex flex-wrap items-center gap-x-5 text-sm">
          <details className="group open:w-full">
            <summary className="inline-flex min-h-9 cursor-pointer list-none items-center gap-2 font-bold text-accent hover:underline [&::-webkit-details-marker]:hidden">
              Cómo se calcula <ChevronDown aria-hidden size={16} className="group-open:rotate-180" />
            </summary>
            <dl className="my-2 grid gap-5 rounded-lg border border-line bg-elev p-5 leading-relaxed md:grid-cols-3">
              <div>
                <dt className="font-extrabold">Cómo identificamos la sociedad</dt>
                <dd className="mt-1 text-muted">El Boletín Oficial del Registro Mercantil (BORME) rara vez incluye el NIF. Comparamos nombres normalizados e indicamos la confianza en la coincidencia. Puede haber empresas homónimas.</dd>
              </div>
              <div>
                <dt className="font-extrabold">Qué ayudas se agrupan</dt>
                <dd className="mt-1 text-muted">Cada ficha agrupa ayudas del mismo organismo a la misma sociedad por un mismo motivo. Al menos una alcanza 10.000 €. El filtro de año usa la primera ayuda del grupo.</dd>
              </div>
              <div>
                <dt className="font-extrabold">Capital y empresas de proyecto</dt>
                <dd className="mt-1 text-muted">En las dos comparaciones de capital usamos un máximo de 3.100 €. Por defecto apartamos posibles sociedades creadas para un proyecto del IDAE o de incentivos regionales. Puedes incluirlas en la lista.</dd>
              </div>
            </dl>
          </details>
          <Link href="/aviso-legal#rectificaciones" className="font-semibold text-accent hover:underline">Comunicar un error</Link>
        </div>
      </header>
      <nav aria-label="Motivo de la comparación" className="my-5 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-ink bg-ink sm:grid-cols-[0.65fr_1fr_1.25fr_1fr_1fr]">
        {views.map(({ id, label }) => (
          <Link key={id} href={societyHref({ ...filters, tipo: id }, includeVehicles)}
            aria-current={current.id === id ? "page" : undefined}
            className="group flex items-center justify-between gap-1 bg-elev px-3 py-3 text-xs font-bold hover:bg-highlight focus-visible:-outline-offset-4 aria-[current=page]:bg-ink aria-[current=page]:text-paper max-sm:first:col-span-2 sm:flex-col sm:px-1 sm:text-center sm:text-sm lg:gap-2 lg:py-4 lg:text-base xl:flex-row xl:justify-center">
            <span className="my-auto text-balance">{label}</span>
            <span className="rounded-full bg-subtle px-2 py-0.5 text-xs tabular-nums group-aria-[current=page]:bg-flame group-aria-[current=page]:text-ink">
              {formatNumber(counts[id || "todos"] ?? 0)}
            </span>
          </Link>
        ))}
      </nav>
    </>
  );
}

export function ProjectToggle({ filters, includeVehicles, vehicles }: {
  filters: AlertFilters; includeVehicles: boolean; vehicles: number;
}) {
  const Icon = includeVehicles ? Minus : Plus;
  return (
    <Link href={societyHref(filters, !includeVehicles)}
      className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold hover:text-accent">
      <span aria-hidden className={`grid size-5 shrink-0 place-items-center rounded border border-ink ${includeVehicles ? "bg-flame" : "bg-elev"}`}>
        <Icon size={14} strokeWidth={3} />
      </span>
      {includeVehicles ? "Excluir posibles empresas de proyecto" : "Incluir posibles empresas de proyecto"}
      {vehicles > 0 && <span className="text-xs text-muted tabular-nums">{includeVehicles ? "−" : "+"}{formatNumber(vehicles)}</span>}
    </Link>
  );
}
