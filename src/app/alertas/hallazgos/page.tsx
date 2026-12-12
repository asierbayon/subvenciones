import Link from "next/link";
import { ArrowUp } from "lucide-react";
import { ExternalLink } from "@/components/facts";
import { EmptyState, PageIntro, SetupNeeded } from "@/components/setup-needed";
import { getDb, guard } from "@/lib/db";
import { reviewedFindings, type Evidence } from "@/lib/findings";
import { formatDate, formatEuroExact } from "@/lib/format";
import { bdnsConvocatoriaUrl } from "@/lib/utils";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata(
  "/alertas/hallazgos",
  "Subvenciones de la BDNS y documentos originales",
  "Contrasta importes y beneficiarios de la BDNS con convenios y resoluciones. Revisa qué diferencias tienen explicación y cuáles quedan por aclarar.",
);

type Story = ReturnType<typeof reviewedFindings>[number];
const link = "font-semibold text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent";

function Records({ rows }: { rows: Evidence[] }) {
  // Put exact matches side by side, keeping each individual grant accessible.
  const groups = new Map<string, Evidence[]>();
  for (const row of rows) {
    const key = [row.nif, row.date, row.cents].join("/");
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  }
  return (
    <ul className="divide-y divide-line">
      {Array.from(groups.values()).sort(([a], [b]) => a.nif.localeCompare(b.nif) || a.date.localeCompare(b.date)).map(group => {
        const first = group[0];
        return (
          <li key={first.id} className="grid items-center gap-2 py-3 text-sm md:grid-cols-[minmax(0,1fr)_auto_auto] md:gap-5">
            <div>
              <p className="font-semibold wrap-anywhere">{first.name}</p>
              <p className="text-xs text-muted">{first.nif} · {formatDate(first.date)}</p>
            </div>
            <span className="font-bold tabular-nums">
              {formatEuroExact(first.cents / 100)}{group.length > 1 && " por registro"}
            </span>
            <div className="flex flex-wrap gap-x-5 gap-y-2 md:w-60">
              {group.map(row => (
                <Link key={row.id} prefetch={false} href={`/concesiones/${row.id}`} className={link}>
                  <span className="block text-xs text-muted">BDNS {row.code}</span>
                  <span className="sr-only">Concesión </span>{row.id}
                </Link>
              ))}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function Article({ story }: { story: Story }) {
  return (
    <article id={story.slug} className="border-t-2 border-ink py-8">
      <div className="grid gap-6 lg:grid-cols-[3fr_2fr] lg:gap-10">
        <div>
          <p className="eyebrow">{story.area}</p>
          <h2 className="mt-3 text-2xl leading-tight font-extrabold text-balance sm:text-3xl">{story.title}</h2>
          <p className="mt-4 text-lg leading-snug font-medium">{story.summary}</p>
          <p className="mt-3 leading-relaxed text-muted">{story.context}</p>
          <div className="mt-5 border-l-4 border-flame pl-4">
            <h3 className="font-bold">{story.explained ? "Qué aclaran los documentos" : "Qué falta por comprobar"}</h3>
            <p className="mt-1 text-sm leading-relaxed">{story.followUp}</p>
          </div>
        </div>
        <aside className="self-start rounded-lg border border-line bg-elev p-5">
          <h3 className="text-lg font-bold">Convocatorias y documentos</h3>
          {story.codes.map(code => {
            const call = story.rows.find(row => row.code === code)!;
            return (
              <div key={code} className="border-b border-line py-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                  <Link className={link} href={`/convocatorias/${code}`} prefetch={false}>BDNS {code}</Link>
                  <ExternalLink href={bdnsConvocatoriaUrl(code)}>Ficha oficial</ExternalLink>
                </div>
                <p className="mt-1 text-xs text-muted">Registro de la convocatoria · {formatDate(call.registered)}</p>
                <p className="mt-2 text-sm leading-snug wrap-anywhere">{call.title}</p>
              </div>
            );
          })}
          <ul className="mt-4 space-y-2 text-sm">
            {story.sources.map(([label, url]) => (
              <li key={url}><ExternalLink href={url}>{label}</ExternalLink></li>
            ))}
          </ul>
        </aside>
      </div>
      <details className="mt-5 rounded-lg border border-line bg-subtle px-4" open={story.rows.length <= 4}>
        <summary className="cursor-pointer py-3 font-bold hover:text-accent">
          {story.rows.length === 1 ? "Concesión analizada" : `Comparar las ${story.rows.length} concesiones`}
        </summary>
        <Records rows={story.rows} />
      </details>
      <a className="section-link mt-5" href="#indice"><ArrowUp size={15} aria-hidden="true" /> Volver al índice</a>
    </article>
  );
}

export default async function FindingsPage() {
  const stories = await guard(async () => reviewedFindings(await getDb()));
  if (stories === "missing") return <SetupNeeded section="Cruces del archivo" />;
  return (
    <>
      <PageIntro eyebrow="Investigaciones" title="Cruces del archivo">
        <p>¿Qué pasa cuando dos convocatorias comparten una lista entera? ¿Y si el importe del convenio y el de la concesión difieren? Compara los registros con los documentos originales.</p>
        <p>Una concesión no acredita un pago. Estas coincidencias, por sí solas, tampoco prueban una irregularidad.</p>
      </PageIntro>
      {stories.length > 0 && <nav id="indice" aria-label="Índice de cruces" className="mb-6 grid gap-x-8 md:grid-cols-2">
        {stories.map(story => (
          <a key={story.slug} href={`#${story.slug}`} className="border-t border-line py-3 font-bold hover:text-accent">
            <span className="mb-1 block font-mono text-xs text-accent uppercase">
              {story.explained ? "Con explicación" : "Por aclarar"} · {story.area}
            </span>
            {story.title}
          </a>
        ))}
      </nav>}
      <details className="mb-8 max-w-3xl text-sm leading-relaxed text-muted">
        <summary className="cursor-pointer font-semibold text-accent">Cómo se eligieron estos cruces · 12 dic 2026</summary>
        <p className="mt-2">Buscamos listas que se repiten entre convocatorias, importes iguales en distintas administraciones, diferencias entre títulos y concesiones y desfases de fechas. Contrastamos una selección con la BDNS y los documentos enlazados. Se puede consultar cada identificador por separado. Solo agrupamos en una fila los que comparten NIF, fecha e importe al céntimo.</p>
        <p className="mt-2">La selección es puntual y no asigna una puntuación de riesgo. Si cambian los registros comparados en el índice local, retiramos el cruce hasta revisarlo. <Link className={link} href="/calidad">Cobertura de los datos</Link></p>
      </details>
      {stories.length === 0 && (
        <EmptyState
          title="Sin cruces disponibles"
          action={<Link className={link} href="/alertas">Ver otras investigaciones</Link>}
        >
          El índice actual no contiene los registros tal como se revisaron.
        </EmptyState>
      )}
      {stories.map(story => <Article key={story.slug} story={story} />)}
    </>
  );
}
