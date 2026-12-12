import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { getDb, guard } from "@/lib/db";
import { findings, reviewedFindings } from "@/lib/findings";

const path = "/alertas/hallazgos";

export async function FindingHighlights() {
  const stories = await guard(async () => reviewedFindings(await getDb()));
  if (stories === "missing" || !stories.length) return null;
  const featured = stories.slice(0, 3);
  return (
    <section aria-labelledby="hallazgos" className="my-9">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="hallazgos" className="section-title">Cruces del archivo.</h2>
        <Link href={path} className="section-link">
          Ver todos los cruces ({stories.length}) <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </div>
      <p className="mt-2 mb-4 text-sm text-muted">
        Comparamos convocatorias, concesiones y documentos. Una discrepancia puede deberse a un error de registro.
      </p>
      <div className="grid gap-3 md:auto-cols-fr md:grid-flow-col">
        {featured.map(story => (
          <Link key={story.slug} href={`${path}#${story.slug}`} prefetch={false}
            className="group rounded-lg border border-ink bg-elev p-5 transition-colors first:shadow-[3px_3px_0_var(--flame)] hover:bg-highlight">
            <div className="flex items-start justify-between gap-2">
              <p className="font-mono text-xs font-bold tracking-wide text-accent uppercase">
                {story.explained && "Con explicación · "}{story.area}
              </p>
              <ArrowUpRight size={19} className="shrink-0" aria-hidden="true" />
            </div>
            <h3 className="mt-3 text-xl leading-tight font-extrabold text-pretty">{story.title}</h3>
          </Link>
        ))}
      </div>
    </section>
  );
}

export async function RelatedFinding({ code, grant }: { code: string; grant?: number }) {
  if (!findings.some(item => item.codes.includes(code))) return null;
  const story = reviewedFindings(await getDb(), code)
    .find(item => grant === undefined || item.rows.some(row => row.id === grant));
  if (!story) return null;
  return (
    <Link href={`${path}#${story.slug}`} className="group mb-5 flex items-center gap-4 rounded-lg border border-terra-border bg-terra-soft p-4">
      <span>
        <span className="block font-mono text-xs font-bold text-terra uppercase">
          {story.explained ? "Contexto documental" : "Cruce por aclarar"}
        </span>
        <span className="font-bold group-hover:underline">{story.title}</span>
      </span>
      <ArrowRight className="ml-auto shrink-0" aria-hidden="true" size={18} />
    </Link>
  );
}
