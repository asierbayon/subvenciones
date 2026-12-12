import { ProjectBanner } from "@/components/project-links";
import { Suspense } from "react";
import { Skeleton } from "@/components/loading";
import Image from "next/image";
import Link from "next/link";
import { projectPath } from "@/components/nav-items";
import { ArrowRight, Banknote, ChartNoAxesColumn, Files, MapPin, Megaphone, ScanSearch, UsersRound } from "lucide-react";
import { PuertasSection } from "@/components/puertas-link";
import { TerritoryBanner } from "@/components/territory-search";
import { Categories } from "@/components/categories";
import { DiscoveryPreview } from "@/components/discovery-list";
import { Button } from "@/components/ui/button";
import { guard } from "@/lib/db";
import { listDiscovery } from "@/lib/discovery";
import { formatCompactEuro, formatDate, formatEuroExact, formatNumber } from "@/lib/format";
import { featuredProjects } from "@/lib/projects";
import { getMeta, type Meta } from "@/lib/queries";
import { pageMetadata, siteUrl } from "@/lib/seo";

const description = "Consulta las subvenciones públicas en España. Busca quién concede cada ayuda, quién la recibe y por qué importe, con datos y documentos de la BDNS.";

export const metadata = pageMetadata("/", "PagasTú.es · Buscador de subvenciones públicas en España", description);

const website = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "PagasTú.es",
  alternateName: "PagasTú",
  url: siteUrl.href,
  inLanguage: "es",
  description,
};

const Hero = () => (
  <section className="grid items-center gap-y-8 pb-8 md:grid-cols-[48%_52%] lg:pb-12">
    <div>
      <h1 className="slogan">
        Ellos gastan.<br />
        <span className="relative inline-block pt-[.15em] text-flame">
          Pagas tú.
          <svg className="absolute top-full -left-[1%] w-[102%] fill-ink" viewBox="0 0 400 21" aria-hidden="true">
            <path d="M2 14C78 2 274 -4 391 6l-9 1 17 3-7 2C284 7 142 11 12 20l3-2-14-1 9-2Z" />
            <path d="M98 18C186 9 308 5 390 12l-3 2c-100-4-182 0-289 4Z" />
          </svg>
        </span>
      </h1>
      <p className="mt-7 max-w-[29rem] text-[17px] leading-snug font-medium text-pretty sm:mt-9 md:pr-6 lg:pr-0 lg:text-[20px]">
        Investiga quién reparte el dinero público, quién se lo lleva y cuánto nos cuesta la fiesta.
      </p>
      <div className="mt-6 flex flex-wrap gap-3 lg:mt-7 lg:gap-4">
        <Button asChild size="lg" className="group">
          <Link href={projectPath}>Ver proyectos <ArrowRight size={19} strokeWidth={2.5} className="transition-transform group-hover:translate-x-1" aria-hidden="true" /></Link>
        </Button>
        <Button asChild size="lg" variant="outline" className="bg-transparent">
          <Link href="/explorar">Explorar datos</Link>
        </Button>
        <Link href="/alertas" className="section-link min-h-10"><ScanSearch size={18} aria-hidden="true" /> Investigaciones</Link>
      </div>
    </div>
    <Image
      src="/pagastu/fiesta.webp"
      width={1536}
      height={1024}
      sizes="(min-width: 1280px) 632px, (min-width: 768px) 50vw, 95vw"
      preload
      alt="Un cerdo de traje y gorrito de fiesta sopla un matasuegras entre billetes de euro."
      className="mx-auto w-full max-w-lg mix-blend-multiply md:max-w-none"
    />
  </section>
);

const Figures = ({ meta }: { meta?: Meta }) => {
  const years = [meta?.fechaMin, meta?.fechaMax].map(date => date?.slice(0, 4));
  const period = years.every(Boolean) ? [...new Set(years)].join("–") : "";
  const figures = [
    { icon: Banknote, value: meta && formatCompactEuro(meta.importeSubvencion), label: "Subvenciones", href: "/explorar/panel" },
    { icon: Files, value: meta && formatNumber(meta.nConcesiones), label: "Concesiones", href: "/concesiones" },
    { icon: UsersRound, value: meta && formatNumber(meta.nBeneficiarios), label: "Beneficiarios", href: "/beneficiarios" },
    { icon: Megaphone, value: meta && formatNumber(meta.nConvocatorias), label: "Convocatorias", href: "/convocatorias" },
  ];
  return (
    <nav aria-label="El archivo en cifras" className="figures">
      {figures.map(({ icon: Icon, value, label, href }) => (
        <Link key={href} href={href} className="group flex items-center justify-center gap-2 sm:gap-4">
          <Icon className="size-6 shrink-0 text-flame transition-transform group-hover:-rotate-12 sm:size-9 lg:size-10" strokeWidth={1.8} aria-hidden="true" />
          <span>
            <strong className="block font-poster text-[clamp(1.4rem,3vw,2.4rem)] leading-tight font-normal group-hover:text-flame">
              {value ?? <Skeleton className="my-[.125em] h-[1em] w-[4em] bg-white/25" />}
            </strong>
            <span className="mt-1 block font-mono text-[10px] font-semibold tracking-wider uppercase lg:text-xs">
              {label}{href === "/explorar/panel" && <span className="max-lg:sr-only"> {period}</span>}
            </span>
          </span>
        </Link>
      ))}
    </nav>
  );
};

const HomeData = async () => {
  const [data, meta, projects] = await Promise.all([
    guard(() => listDiscovery(1, { kind: "", q: "", sort: "relevance" })),
    guard(getMeta),
    guard(featuredProjects),
  ]);
  const leads = data && data !== "missing" ? data.rows.slice(0, 3) : [];

  return (
    <>
      {meta !== "missing" && <Figures meta={meta} />}
      <TerritoryBanner />
      {projects === "missing" || !projects.length ? <ProjectBanner /> : (
        <section className="mt-9 mb-8" aria-labelledby="proyectos">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="section-title" id="proyectos">Proyectos bajo la lupa</h2>
            <Link className="section-link" href={projectPath}>Ver todos los proyectos <ArrowRight size={17} aria-hidden="true" /></Link>
          </div>
          <p className="mt-2 mb-4 text-sm text-muted">
            Varias subvenciones a una misma entidad en cada convocatoria. Consulta los importes y quién los concede.
          </p>
          <ul className="grid gap-4 md:grid-cols-3">
            {projects.map(project => <li key={project.code}>
              <Link href={`/convocatorias/${project.code}`} prefetch={false}
                className="group flex h-full flex-col gap-3 rounded-xl border border-ink bg-elev p-5 transition-shadow hover:shadow-[4px_4px_0_var(--flame)]">
                <span className="flex items-center gap-1.5 font-mono text-xs font-bold tracking-wider text-accent uppercase">
                  <MapPin size={16} aria-hidden="true" /> {project.countries.join(" · ")}
                </span>
                <span className="font-poster text-3xl leading-tight tracking-tight lg:text-4xl">{formatEuroExact(project.amount)}</span>
                <h3 className="line-clamp-4 leading-snug font-semibold group-hover:underline">{project.title}</h3>
                <span className="mt-auto flex items-center justify-between pt-2 text-sm text-muted">
                  {formatNumber(project.grants)} concesiones · BDNS {project.code} <ArrowRight size={16} aria-hidden="true" />
                </span>
              </Link>
            </li>)}
          </ul>
        </section>
      )}
      <PuertasSection />
      <section className="pt-8 lg:pt-10" aria-labelledby="datos">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 id="datos" className="section-title">La cuenta, por favor.</h2>
          <Link href="/explorar/panel" className="section-link">
            <ChartNoAxesColumn size={18} strokeWidth={2.5} aria-hidden="true" /> Ver panel de cifras <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>
        <Categories />
        {meta !== "missing" && (
          <p className="mt-4 text-sm leading-relaxed text-muted">
            El importe suma subvenciones dinerarias concedidas a entidades{meta.fechaMin && meta.fechaMax && (
              <> entre el {formatDate(meta.fechaMin)} y el {formatDate(meta.fechaMax)}</>
            )}. No incluye avales ni acredita pagos.
            Los recuentos abarcan todo el archivo. <Link href="/fuentes" className="underline underline-offset-4 hover:text-accent">Ver fuentes y cobertura</Link>
          </p>
        )}
      </section>
      <section className="mt-12 border-t border-line pt-9" aria-labelledby="destacadas">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 id="destacadas" className="section-title">{leads.length ? "Tira del hilo." : "¿Por dónde empiezo?"}</h2>
          <Link href={leads.length ? "/alertas" : "/alertas/detectores"} className="section-link">
            {leads.length ? "Todas las pistas" : "Todos los indicadores"} <ArrowRight aria-hidden="true" size={17} />
          </Link>
        </div>
        {leads.length ? (
          <ul className="grid gap-3">
            {leads.map(lead => <li key={lead.key}><DiscoveryPreview lead={lead} /></li>)}
          </ul>
        ) : (
          <ul className="divide-y divide-line">
            {[
              ["concentracion", "¿Qué entidades concentran más ayudas?"],
              ["calendario", "¿Cuándo se acumulan las concesiones?"],
              ["contratos", "¿Quién recibe ayudas y contratos del mismo organismo?"],
            ].map(([path, question], index) => (
              <li key={path}>
                <Link href={data === "missing" ? `/alertas/detectores#${path}` : `/alertas/${path}`} className="group flex items-center gap-5 py-5 font-semibold hover:text-accent sm:text-lg">
                  <span className="font-mono text-sm text-accent">0{index + 1}</span>
                  {question}
                  <ArrowRight className="ml-auto shrink-0 transition-transform group-hover:translate-x-1" size={20} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-5 text-sm leading-relaxed text-muted">
          Antes de compartir el titular, <Link href="/metodologia" className="underline underline-offset-4 hover:text-accent">comprueba las fuentes y el método</Link>.
        </p>
      </section>
    </>
  );
};

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{
        __html: JSON.stringify(website).replace(/</g, "\\u003c"),
      }} />
      <Hero />
      <Suspense fallback={<><span role="status" className="sr-only">Cargando cifras del archivo</span><Figures /></>}>
        <HomeData />
      </Suspense>
    </>
  );
}
