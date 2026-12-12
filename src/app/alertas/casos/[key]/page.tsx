import Link from "@/components/result-link";
import { notFound } from "next/navigation";
import { SetupNeeded } from "@/components/setup-needed";
import { AlertBanner } from "@/components/alert-banner";
import { CaseExport } from "@/components/case-export";
import { CaseSummary, Evidence } from "./evidence";
import { guard } from "@/lib/db";
import { getCase } from "@/lib/cases";
import { parsePageNumber } from "@/lib/page-number";
import { investigationHref } from "@/lib/case-labels";
import { getDiscoveryForCase } from '@/lib/discovery';
import { ArrowLeft, ArrowUpRight, FolderOpen, Landmark } from "lucide-react";
import { CopyLink } from "@/components/copy-link";
import { Disclosure } from "./documents";
import { LeadSources, LeadSummary } from "./lead";

export const metadata = {
  title: "Pista de investigación",
  description: "Consulta las fuentes, las fechas y los importes de esta pista. Los cruces de datos no demuestran una irregularidad.",
  robots: { index: false, follow: true },
};

type Props = {
  params: Promise<{ key: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const CasePage = async ({ params, searchParams }: Props) => {
  const { key } = await params;
  const search = await searchParams;
  const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] ?? "" : value ?? "";
  const leadKey = first(search.lead);
  const loaded = await guard(() => getCase(key));
  if (loaded === "missing") return <SetupNeeded />;
  if (!loaded) notFound();
  const selected = leadKey ? await getDiscoveryForCase(leadKey, key) : null;
  const { record, evidence, metadata, grants, contractRefs, pieces, lineage, legacyMeta, sourceRefs, verifiedFacts } = loaded;
  const page = parsePageNumber(first(search.page));
  const scope = record.priority !== "contexto" ? "review" : record.quality === "concesion_identificada" ? "context" : "verify";
  const backHref = selected
    ? investigationHref({ page, filters: { kind: first(search.tipo), q: first(search.q), sort: first(search.orden) } })
    : investigationHref({ page, scope, detector: first(search.detector) });
  const lead = selected?.lead;
  const category = lead?.kind === "programme" ? "Cuota en convocatoria" :
    lead?.kind === "procurement" ? "Contratación" : lead ? "Registro y concesión" :
    record.kind === "grant" ? "Subvenciones" : "Contratos públicos";
  const programme = lead?.kind === "programme"
    ? loaded.programmeEvidence.find(item => item.key === lead.info.source_key && item.code_count === 1)
    : undefined;
  const subject = lead?.info.call_title || lead?.info.object || lead?.info.grant_title;
  return (
    <article className="mx-auto max-w-5xl wrap-anywhere">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <Link href={selected ? `${backHref}#pistas-destacadas` : backHref} className="inline-flex min-h-10 items-center gap-2 text-sm font-bold hover:text-accent">
          <ArrowLeft size={17} aria-hidden /> {selected ? "Pistas" : "Casos"}
        </Link>
        <div className="flex flex-wrap items-center gap-3 max-[350px]:[&_button:first-child_span]:sr-only max-[350px]:[&_button:first-child]:size-10 sm:gap-5">
          <CopyLink />
          <CaseExport record={record} evidence={evidence} metadata={{...metadata,selectedDiscovery:selected}} grants={grants} contractRefs={contractRefs} pieces={pieces} lineage={lineage} legacyMeta={legacyMeta} sourceRefs={sourceRefs} verifiedFacts={verifiedFacts} />
        </div>
      </div>
      <header className="mt-6 mb-6 sm:mt-8 sm:mb-8">
        <p className="eyebrow">{category}</p>
        <h1 className="mt-2 text-3xl leading-tight text-balance font-black tracking-[-.05em] sm:text-5xl">{record.name}</h1>
        {!!subject && (String(subject).length > 170
          ? <details className="mt-3 max-w-3xl text-muted">
              <summary className="cursor-pointer font-semibold text-accent">{lead?.kind === "procurement" ? "Objeto del contrato" : "Título de la convocatoria"}</summary>
              <p className="mt-1">{String(subject)}</p>
            </details>
          : <p className="mt-3 max-w-3xl leading-snug text-muted sm:text-lg">{String(subject)}</p>)}
      </header>
      <AlertBanner title="Pista de investigación">
        Este cruce no demuestra una irregularidad. Comprueba las identidades, fechas e importes en los documentos originales.
        Antes de compartir el archivo, revisa los datos personales y las{" "}
        <Link className="underline underline-offset-2" href="/aviso-legal#reutilizacion">condiciones de reutilización</Link>.{" "}
        <Link className="font-semibold underline underline-offset-2" href="/aviso-legal#rectificaciones">Comunicar un error</Link>
      </AlertBanner>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)] lg:gap-10">
        <section aria-label="Resumen" className="min-w-0 rounded-lg border border-ink bg-elev p-5 shadow-[3px_3px_0_var(--ink)] sm:p-7">
          {selected ? <LeadSummary selected={selected} /> : <CaseSummary data={loaded} />}
        </section>
        <aside className="min-w-0 self-start text-sm">
          <h2 className="flex items-center gap-2 text-base font-bold"><Landmark size={18} aria-hidden className="text-accent" /> Organismo</h2>
          <p className="mt-2 font-semibold">{lead?.authority || record.authority}</p>
          {!!programme?.codigo_bdns && (
            <Link className="mt-3 inline-flex items-center gap-1 font-bold text-accent hover:underline"
              href={`/convocatorias/${encodeURIComponent(String(programme.codigo_bdns))}`}>
              Convocatoria BDNS {String(programme.codigo_bdns)} <ArrowUpRight size={16} aria-hidden />
            </Link>
          )}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
            {record.nif && <span className="font-mono text-xs text-muted">NIF {record.nif}</span>}
            {record.beneficiaryId && <Link href={`/beneficiarios/${record.beneficiaryId}`} className="inline-flex items-center gap-1 font-bold text-accent hover:underline">
              Ver beneficiario <ArrowUpRight size={16} aria-hidden />
            </Link>}
          </div>
        </aside>
      </div>
      <section className="mt-9 border-t-2 border-ink sm:mt-11" aria-label="Documentación">
        {selected ? <>
          <LeadSources selected={selected} />
          <Disclosure title="Contexto del caso e indicadores" icon={FolderOpen}>
            <div className="mb-3 rounded-lg bg-subtle p-4">
              <p className="mb-3 font-bold">{record.authority}</p>
              <CaseSummary data={loaded} />
            </div>
            <Evidence data={loaded} />
          </Disclosure>
        </> : <Evidence data={loaded} />}
      </section>
    </article>
  );
};
export default CasePage;
