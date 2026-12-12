import { BriefcaseBusiness, Building2, ChevronDown, Layers, Link2, MapPin, UserRound } from "lucide-react";
import Link from "@/components/result-link";
import { alertQuery, type AlertFilters } from "@/lib/alerts";
import { formatNumber } from "@/lib/format";

const views = [
  { id: "todos", label: "Todos los grupos", icon: Layers,
    question: "¿Qué tienen en común", accent: "estas empresas?",
    text: "Agrupamos empresas con distintos NIF que recibieron ayudas del mismo organismo. En el Registro Mercantil coinciden el nombre de un administrador, el de un socio único o el domicilio social." },
  { id: "administrador", label: "Administrador", icon: BriefcaseBusiness,
    question: "¿Dónde se repite el nombre de un", accent: "administrador?",
    text: "El Registro Mercantil publica el mismo nombre de administrador en varias empresas con distintos NIF. Todas recibieron ayudas del mismo organismo." },
  { id: "socio", label: "Socio único", icon: UserRound,
    question: "¿Dónde se repite el nombre del", accent: "socio único?",
    text: "Varias empresas con distintos NIF recibieron ayudas del mismo organismo. En sus anuncios del Registro Mercantil figura el mismo nombre de socio único." },
  { id: "domicilio", label: "Domicilio social", icon: MapPin,
    question: "¿Qué empresas comparten", accent: "domicilio social?",
    text: "El Registro Mercantil recoge una misma dirección para varias empresas con distintos NIF que recibieron ayudas del mismo organismo." },
] as const;

function RegistryFiles() {
  return (
    <svg aria-hidden viewBox="0 0 238 186" className="absolute top-4 right-[1%] hidden w-[22%] max-w-60 md:block">
      <defs>
        <pattern id="registry-dots" width="4" height="4" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.2" fill="currentColor" />
        </pattern>
        <g id="company-file">
          <path d="M0 0h94v117H0z" stroke="currentColor" strokeWidth="2.5" className="fill-paper" />
          <Building2 x="13" y="12" width="43" height="43" strokeWidth="2.3" />
          <path d="M13 63h68" stroke="currentColor" strokeWidth="6" />
          <path d="M13 76h68m-68 8h68m-68 8h68m-68 8h43" stroke="currentColor" strokeWidth="2" />
          <path d="M65 17h16v16H65z" fill="url(#registry-dots)" />
        </g>
      </defs>
      <g transform="translate(11 46) rotate(-13)">
        <path d="M-6 7h94v117H-6z" fill="url(#registry-dots)" />
        <use href="#company-file" />
      </g>
      <g transform="translate(134 29) rotate(10)">
        <path d="M6 7h94v117H6z" fill="url(#registry-dots)" />
        <use href="#company-file" />
      </g>
      <g transform="rotate(-35 120 108)">
        <circle cx="120" cy="108" r="39" className="fill-flame stroke-paper" strokeWidth="5" />
        <Link2 x="92" y="80" width="56" height="56" strokeWidth="3" />
      </g>
      <path d="m115 53-9-32 9-2 4 33zm10-1 3-25 8 2-8 24z" className="fill-flame" />
    </svg>
  );
}

export function RegistryIntro({ filters, counts }: {
  filters: AlertFilters; counts: Record<typeof views[number]["id"], number>;
}) {
  const view = views.find(({ id }) => id === filters.tipo) ?? views[0];
  return (
    <>
      <header className="relative border-t border-line-strong pt-6">
        <div className="md:pr-[24%]">
          <h1 className="font-poster text-[clamp(2rem,4.2vw,4rem)] leading-[1.12] tracking-tight text-balance uppercase">
            {view.question} <span className="text-accent">{view.accent}</span>
          </h1>
          <p className="mt-3 max-w-3xl leading-snug text-pretty sm:text-lg">{view.text}</p>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-pretty text-muted">
            Puede haber homónimos o empresas con la misma gestoría. Una coincidencia no demuestra que actúen juntas.
          </p>
        </div>
        <RegistryFiles />
        <div className="mt-2 flex flex-wrap items-center gap-x-5 text-sm">
          <details className="group open:w-full">
            <summary className="inline-flex min-h-9 cursor-pointer list-none items-center gap-2 font-bold text-accent hover:underline [&::-webkit-details-marker]:hidden">
              Cómo se calcula <ChevronDown aria-hidden size={16} className="group-open:rotate-180" />
            </summary>
            <dl className="my-2 grid gap-5 rounded-lg border border-line bg-elev p-5 leading-relaxed md:grid-cols-3">
              <div>
                <dt className="font-extrabold">Qué datos comparamos</dt>
                <dd className="mt-1 text-muted">Cruzamos las ayudas con anuncios del Boletín Oficial del Registro Mercantil (BORME) de 2016 a 2023. Solo incluimos empresas que identificamos con confianza alta. El nombre por sí solo no identifica a una persona.</dd>
              </div>
              <div>
                <dt className="font-extrabold">Cómo formamos los grupos</dt>
                <dd className="mt-1 text-muted">Cada grupo reúne de 2 a 12 empresas. Excluimos nombres presentes en más de 20 empresas y domicilios en más de 12. Una empresa puede figurar en varios grupos.</dd>
              </div>
              <div>
                <dt className="font-extrabold">Cómo leer los importes</dt>
                <dd className="mt-1 text-muted">El filtro de año se refiere a la última ayuda del grupo. Los importes suman todos los años. Cada porcentaje indica qué parte del total recibió esa empresa del organismo.</dd>
              </div>
            </dl>
          </details>
          <Link href="/aviso-legal#rectificaciones" className="font-semibold text-accent hover:underline">Comunicar un error</Link>
        </div>
      </header>
      <nav aria-label="Dato que coincide" className="my-5 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-ink bg-ink sm:grid-cols-4">
        {views.map(({ id, label, icon: Icon }) => (
          <Link key={id} href={`/alertas/registro${alertQuery(filters, { tipo: id === "todos" ? "" : id, page: 1, pagina: 1 })}`}
            aria-current={id === view.id ? "page" : undefined}
            className="group flex flex-col items-center justify-center gap-1.5 bg-elev px-1 py-3 text-center text-xs font-bold hover:bg-highlight focus-visible:-outline-offset-4 aria-[current=page]:bg-ink aria-[current=page]:text-paper sm:text-sm lg:flex-row lg:gap-2 lg:py-4 xl:gap-3 xl:text-base">
            <Icon size={18} aria-hidden className="hidden text-accent group-aria-[current=page]:text-flame lg:block" />
            <span>{label}</span>
            <span className="rounded-full bg-subtle px-2 py-0.5 text-xs tabular-nums group-aria-[current=page]:bg-flame group-aria-[current=page]:text-ink">
              {formatNumber(counts[id])}
            </span>
          </Link>
        ))}
      </nav>
    </>
  );
}
