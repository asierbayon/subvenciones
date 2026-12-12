import { CallBudget } from "@/components/call-budget";
import Link from "next/link";
import Image from "next/image";
import { projectPath } from "@/components/nav-items";
import { Amphora, ArrowLeft, ArrowRight, ArrowUpRight, ChevronDown, Coffee, Globe2, Layers3, MapPin, Search, SlidersHorizontal } from "lucide-react";
import { CopyLink } from "@/components/copy-link";
import { CleanGetForm } from "@/components/clean-get-form";
import { ExternalLink } from "@/components/facts";
import { ProjectReason, ProjectTags } from "@/components/project-links";
import { EmptyState, PageIntro, SetupNeeded } from "@/components/setup-needed";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { guard } from "@/lib/db";
import { formatDate, formatEuroExact, formatNumber } from "@/lib/format";
import type { SearchParams } from "@/lib/params";
import {
  grantGroups, projectOrders, projectReasons, searchProjects, type ProjectResults,
} from "@/lib/projects";
import { bdnsConvocatoriaUrl } from "@/lib/utils";

export const metadata = {
  title: "Proyectos bajo la lupa",
  description: "Del café en Etiopía al agua en Guatemala. Explora subvenciones públicas por tema, país e importe y comprueba quién recibe el dinero en la BDNS.",
  twitter: { card: "summary_large_image" },
};

const field = "grid min-w-0 gap-1.5 text-xs font-semibold text-muted";
const link = "font-semibold text-accent underline decoration-accent/35 underline-offset-4 hover:decoration-accent";
const options = (labels: Record<string, string>) =>
  Object.entries(labels).map(([id, label]) => <option key={id} value={id}>{label}</option>);

function ProjectHeader({ data }: { data: ProjectResults }) {
  return (
    <header className="mb-6 grid grid-cols-[55%_45%] items-center gap-y-4 sm:grid-cols-[65%_35%] lg:mb-8">
      <h1 className="font-poster text-[10vw] leading-[1.1] font-normal tracking-[-.025em] uppercase sm:text-[min(5.9vw,4.75rem)]">
        Proyectos <span className="relative inline-block text-flame">bajo la lupa
          <svg className="absolute top-full -left-[1%] w-full fill-ink" viewBox="0 0 400 16" aria-hidden="true">
            <path d="M1 11Q150 -6 400 5l-15 2 10 3Q158 5 6 16Z" />
          </svg>
        </span>
      </h1>
      <Image src="/pagastu/proyectos.webp" width={1080} height={720} alt="" preload
        sizes="(min-width: 1280px) 426px, (min-width: 640px) 35vw, 45vw"
        className="hero-print col-start-2 row-start-1 w-full mix-blend-multiply sm:row-span-3" />
      <p className="col-span-2 max-w-xl text-base leading-snug font-medium text-pretty sm:col-span-1 sm:pr-4 lg:text-xl">
        Del café en Etiopía al agua en Guatemala. <span className="sm:block">¿Quién recibe tu dinero y para qué?</span>
      </p>
      <dl className="col-span-2 flex flex-wrap gap-x-1.5 gap-y-2 min-[380px]:gap-x-3 sm:col-span-1 lg:gap-x-6">
        {[
          ["Convocatorias", formatNumber(data.total)],
          ["Subvenciones", formatNumber(data.grants)],
          ["Total concedido", formatEuroExact(data.cents == null ? null : data.cents / 100)],
        ].map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse gap-1 border-line-strong not-first:border-l not-first:pl-1.5 min-[380px]:not-first:pl-3 lg:not-first:pl-6">
            <dt className="font-mono text-[clamp(.55rem,2.6vw,.625rem)] font-bold sm:tracking-wide text-muted uppercase lg:text-xs">{label}</dt>
            <dd className="font-poster text-[clamp(1rem,4.9vw,1.5rem)] tracking-tight sm:text-[min(2.8vw,2.25rem)]">{value}</dd>
          </div>
        ))}
      </dl>
    </header>
  );
}

const examples = [
  { label: "Café y clima", query: "q=caf%C3%A9+clima", icon: Coffee },
  { label: "Cerámica", query: "q=ceramica", icon: Amphora },
  { label: "Varias ayudas", detail: " a una entidad", query: "ayudas=varias", icon: Layers3 },
];

function Filters({ data }: { data: ProjectResults }) {
  const { filters, countries, topics } = data;
  const advanced = Boolean(filters.min || filters.origen || filters.ayudas || filters.orden !== "destacadas");
  const filtered = advanced || filters.q || filters.tema || filters.pais;
  return (
    <CleanGetForm action={projectPath} key={JSON.stringify(filters)} omitValues={{ orden: "destacadas" }}
      className="grid grid-cols-2 items-center gap-3 rounded-xl border-2 border-ink bg-elev p-3 shadow-[4px_4px_0_var(--ink)] sm:p-5 md:grid-cols-[2fr_1.2fr_1.2fr_auto]">
      <label className="relative col-span-2 md:col-span-1">
        <span className="sr-only">Buscar por título, entidad, organismo o código BDNS</span>
        <Search size={19} className="absolute top-3 left-3.5 text-muted" aria-hidden="true" />
        <Input className="h-11 pl-10 text-base" type="search" name="q" defaultValue={filters.q} maxLength={120} placeholder="Título, entidad o BDNS" />
      </label>
      <label className="min-w-0">
        <span className="sr-only">Tema</span>
        <Select className="h-11 max-[380px]:pl-2 max-[380px]:text-xs" name="tema" defaultValue={filters.tema}><option value="">Cualquier tema</option>
          {topics.map(value => <option key={value}>{value}</option>)}
        </Select>
      </label>
      <label className="min-w-0">
        <span className="sr-only">País en el título</span>
        <Select className="h-11 max-[380px]:pl-2 max-[380px]:text-xs" name="pais" defaultValue={filters.pais}>
          <option value="">Cualquier país</option><option value="sin-pais">Sin país reconocido</option>
          {countries.map(value => <option key={value}>{value}</option>)}
        </Select>
      </label>
      <Button type="submit" className="col-start-2 row-start-3 z-10 h-11 self-start text-base md:col-start-4 md:row-start-1 lg:px-7">Buscar <ArrowRight size={18} aria-hidden="true" /></Button>
      <details className="group col-span-full row-start-3 min-w-0 md:row-start-2" open={advanced}>
        <summary className="flex h-11 w-fit cursor-pointer items-center gap-2 text-sm font-bold hover:text-accent md:h-8">
          <SlidersHorizontal size={16} aria-hidden="true" /> Más filtros <ChevronDown size={15} aria-hidden="true" className="group-open:rotate-180" />
        </summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className={field}>Mínimo concedido (€)
            <Input name="min" inputMode="decimal" defaultValue={filters.min} placeholder="Ej. 100.000" />
          </label>
          <label className={field}>Motivo de selección
            <Select name="origen" defaultValue={filters.origen}><option value="">Todos los motivos</option>{options(projectReasons)}</Select>
          </label>
          <label className={field}>Concesiones
            <Select name="ayudas" defaultValue={filters.ayudas}><option value="">Todas las convocatorias</option>{options(grantGroups)}</Select>
          </label>
          <label className={field}>Orden
            <Select name="orden" defaultValue={filters.orden}>{options(projectOrders)}</Select>
          </label>
        </div>
      </details>
      <div className="col-span-full flex flex-wrap items-center gap-1.5 text-sm sm:gap-2 md:col-start-2 md:row-start-2 md:self-start md:justify-end">
        {filtered ? <Link className={`inline-flex min-h-8 items-center ${link}`} href={projectPath}>Limpiar filtros</Link> : examples.map(({ label, detail, query, icon: Icon }) => (
          <Link key={query} href={`${projectPath}?${query}`} prefetch={false}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-subtle px-2 text-xs font-semibold hover:bg-accent-soft hover:text-accent max-[370px]:px-1.5 max-[370px]:text-[11px] sm:px-3 lg:text-sm">
            <Icon size={15} aria-hidden="true" className="max-sm:hidden" /><span>{label}{detail && <span className="max-lg:sr-only">{detail}</span>}</span>
          </Link>
        ))}
      </div>
    </CleanGetForm>
  );
}

function Project({ row }: { row: ProjectResults["rows"][number] }) {
  const href = row.code ? `/convocatorias/${row.code}` : "";
  return (
    <article className="flex min-w-0 flex-col rounded-xl border border-ink bg-elev transition-shadow hover:shadow-[4px_4px_0_var(--flame)]">
      <div className="flex grow flex-col p-5 lg:p-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {row.countries.length ? row.countries.map(country => (
              <Link key={country} href={`${projectPath}?pais=${encodeURIComponent(country)}`} prefetch={false}
                className="inline-flex items-center gap-1 font-mono text-xs font-bold tracking-wider text-accent uppercase hover:underline">
                <MapPin size={16} aria-hidden="true" />{country}
              </Link>
            )) : <span className="inline-flex items-center gap-1 text-xs text-muted"><Globe2 size={16} aria-hidden="true" />Sin país reconocido</span>}
          </div>
          {row.code && <div className="-my-1 flex items-center gap-2 text-xs">
            <ExternalLink href={bdnsConvocatoriaUrl(row.code)}>BDNS {row.code}</ExternalLink>
            <CopyLink href={href} label={`Copiar enlace a la convocatoria ${row.code}`} />
          </div>}
        </div>
        <h3 className="mt-4 text-lg leading-snug font-bold text-pretty">
          {href ? <Link href={href} className="group block hover:text-accent" prefetch={false}>
            <span className="mb-3 flex items-center justify-between gap-2">
              <Amount row={row} />
              <ArrowUpRight size={24} className="shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
            </span>
            {row.title}
          </Link> : <><Amount row={row} />{row.title}</>}
        </h3>
        {row.topics.length > 0 && <div className="mt-auto pt-4"><ProjectTags data={row} topicsOnly /></div>}
      </div>
      <details className="group border-t border-dashed border-line-strong">
        <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-2 rounded-b-xl bg-subtle/60 px-5 py-3 text-sm font-bold hover:bg-highlight lg:px-6">
          {row.grants ? <span>{formatNumber(row.grants)} {row.grants === 1 ? "concesión" : "concesiones"} · {formatNumber(row.recipients)} {row.recipients === 1 ? "entidad" : "entidades"}</span> : "Sin concesiones en el archivo"}
          <ChevronDown size={18} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
        </summary>
        <div className="space-y-4 p-5 text-sm wrap-anywhere lg:p-6">
          <p className="font-semibold">{row.authority}</p>
          <ProjectReason data={row} />
          {row.details.map(grant => (
            <div key={grant.id} className="grid gap-1 border-t border-line pt-3">
              <span className="text-xs text-muted">{formatDate(grant.date)}</span>
              {grant.recipientId ? <Link href={`/beneficiarios/${grant.recipientId}`} className="font-semibold hover:underline" prefetch={false}>{grant.recipient}</Link> : grant.recipient}
              <Link href={`/concesiones/${grant.id}`} className={`${link} tabular-nums`} prefetch={false}>
                {formatEuroExact(grant.amount)} <span className="ml-2 text-xs font-normal text-muted">ID {grant.id}</span>
              </Link>
            </div>
          ))}
          {row.grants > row.details.length && <p className="text-muted">Se muestran las tres mayores subvenciones.</p>}
          {href && <Link className={link} href={href} prefetch={false}>Ver convocatoria completa</Link>}
        </div>
      </details>
    </article>
  );
}

function Amount({ row }: { row: ProjectResults["rows"][number] }) {
  if (row.cents == null) return <CallBudget id={row.id} code={row.code} variant="primary" />;
  return <span className="block">
    <span className="block font-mono text-xs font-bold tracking-normal text-muted uppercase">Concedido en el archivo</span>
    <span className="block font-poster text-[clamp(1.65rem,3vw,2.4rem)] leading-tight font-normal tracking-tight wrap-anywhere">
      {formatEuroExact(row.cents / 100)}
    </span>
    <CallBudget id={row.id} code={row.code} variant="secondary" />
  </span>;
}

function Pager({ data }: { data: ProjectResults }) {
  const href = (page: number) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(data.filters)) {
      if (value && !(key === "orden" && value === "destacadas")) query.set(key, value);
    }
    if (page > 1) query.set("page", String(page));
    return projectPath + (query.size ? "?" + query : "");
  };
  return <nav aria-label="Paginación" className="flex flex-wrap items-center justify-between gap-3 pt-5 text-sm">
    <span>{formatNumber(data.current)} / {formatNumber(data.pages)}</span>
    <div className="flex gap-2">
      {data.current > 1 && <Button asChild variant="outline"><Link href={href(data.current - 1)}><ArrowLeft size={16} aria-hidden="true" /> Anterior</Link></Button>}
      {data.current < data.pages && <Button asChild variant="outline"><Link href={href(data.current + 1)}>Siguiente <ArrowRight size={16} aria-hidden="true" /></Link></Button>}
    </div>
  </nav>;
}

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const data = await guard(() => searchProjects(params));
  if (data === "missing") return <SetupNeeded section="Proyectos" />;
  if (!data) return <PageIntro eyebrow="Explorar" title="Proyectos bajo la lupa">
    <p>La clasificación de esta edición del archivo está pendiente. Puedes consultar las <Link className={link} href="/convocatorias">convocatorias</Link>.</p>
  </PageIntro>;

  const order = data.filters.orden;
  const heading = order === "importe" || order === "fecha"
    ? projectOrders[order]
    : <><span className="max-sm:sr-only">Convocatorias </span><span className="inline-block max-sm:first-letter:uppercase">destacadas</span></>;
  return <>
    <ProjectHeader data={data} />
    <Filters data={data} />
    <div className="mt-6 mb-2 flex sm:mt-8 flex-wrap items-center justify-between gap-3">
      <h2 className="section-title">{data.total ? heading : "Resultados"}</h2>
      <CopyLink />
    </div>
    <p className="text-sm text-muted">El presupuesto es la dotación de la convocatoria. El total concedido solo suma las subvenciones del archivo. Una concesión no acredita un pago.</p>
    <details className="mt-1.5 mb-5 text-sm leading-relaxed text-muted">
      <summary className="w-fit cursor-pointer font-bold text-accent">Cómo se seleccionan y ordenan</summary>
      <div className="mt-2 max-w-4xl space-y-2">
        <p>Una convocatoria puede financiar varios proyectos. Una concesión no acredita el pago, la ejecución ni una irregularidad.</p>
        <p>La selección incluye {formatNumber(data.pending)} convocatorias sin concesiones registradas. El archivo no incluye todas las concesiones de la BDNS. Si faltan concesiones, mostramos el presupuesto oficial cuando se ha podido verificar. La fecha junto al presupuesto indica cuándo se consultó la ficha. Los presupuestos quedan fuera del total, del filtro de importe y del orden por importe.</p>
        <p>Primero se identifican las convocatorias con alguna concesión en la consulta de cooperación internacional de la BDNS (finalidad 20). Después se buscan órganos especializados, menciones de cooperación en los títulos, países junto a un tema o actividad y, en cualquier administración, actividades como talleres o campañas junto a un tema. Cada ficha muestra el primer criterio que cumple.</p>
        <p>Los temas y países se estiman por palabras en el título y su versión cooficial. Puede haber omisiones y coincidencias accidentales. Un país mencionado no confirma el destino del dinero. Incluso si buscas una entidad o filtras por finalidad 20, el total incluye todas las subvenciones de las convocatorias seleccionadas.</p>
        <p>«Destacadas» prioriza una sola entidad con país y dos o más temas, seguida de una sola entidad con algún tema. Dentro de cada grupo prima el importe. Para contrastarlo, abre la ficha de la BDNS y consulta la resolución y las memorias de ejecución. <Link href="/calidad" className={link}>Ver cobertura del archivo</Link>.</p>
      </div>
    </details>
    {data.total ? <>
      <div className="grid gap-5 has-[details[open]]:items-start md:grid-cols-2 lg:grid-cols-3">{data.rows.map(row => <Project key={row.id} row={row} />)}</div>
      <Pager data={data} />
    </> : <EmptyState>Sin coincidencias con estos filtros. <Link className={link} href={projectPath}>Ver toda la selección</Link></EmptyState>}
  </>;
}
