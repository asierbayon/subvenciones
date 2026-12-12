import Link from "next/link";
import Image from "next/image";
import { projectPath } from "@/components/nav-items";
import { ArrowRight, Globe2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { projectEvidence, projectReasons, type ProjectEvidence } from "@/lib/projects";
import { formatNumber } from "@/lib/format";

export function ProjectBanner() {
  return (
    <Link href={projectPath} className="group my-7 flex items-center gap-3 rounded-xl border-2 border-ink bg-elev p-4 shadow-[4px_4px_0_var(--flame)] transition-colors hover:bg-highlight sm:gap-6 sm:px-6">
      <Image src="/pagastu/proyectos.webp" width={1080} height={720} sizes="(min-width: 640px) 144px, 80px" alt=""
        className="hero-print w-20 max-[365px]:w-16 shrink-0 mix-blend-multiply transition-transform group-hover:-rotate-3 sm:w-36" />
      <div>
        <h2 className="font-poster text-2xl leading-tight font-normal uppercase sm:text-4xl">Proyectos <span className="inline-block text-flame">bajo la lupa</span></h2>
        <p className="mt-1 text-sm sm:text-base">Descubre qué se financia con tu dinero. Busca por país, tema o importe.</p>
      </div>
      <ArrowRight className="ml-auto shrink-0 transition-transform group-hover:translate-x-1 max-[365px]:hidden" aria-hidden="true" />
    </Link>
  );
}

export function ProjectTags({ data, topicsOnly }: { data: ProjectEvidence; topicsOnly?: boolean }) {
  return <div className="flex flex-wrap items-center gap-1.5">
    {!topicsOnly && data.countries.map(country => (
      <Link key={country} href={`${projectPath}?pais=${encodeURIComponent(country)}`} prefetch={false} className="hover:underline">
        <Badge tone="accent">{country}</Badge>
      </Link>
    ))}
    {data.topics.map(topic => (
      <Link key={topic} href={`${projectPath}?tema=${encodeURIComponent(topic)}`} prefetch={false} className="hover:underline">
        <Badge>{topic}</Badge>
      </Link>
    ))}
  </div>;
}

export function ProjectReason({ data }: { data: ProjectEvidence }) {
  return <p className="text-sm text-muted">
    <strong>{projectReasons[data.basis]}</strong>
    {data.official > 0 && <> · {formatNumber(data.official)} de {formatNumber(data.grants)} en la consulta oficial</>}
    {data.terms.length > 0 && <> · {data.terms.map(term => `«${term}»`).join(", ")}</>}
  </p>;
}

export async function RelatedProjects({ callId }: { callId: number }) {
  const data = await projectEvidence(callId);
  if (!data) return null;
  return <aside className="my-5 space-y-2 rounded-xl border border-line bg-elev p-4">
    <Link href={projectPath} className="section-link">
      <Globe2 size={18} aria-hidden="true" /> Explorar proyectos similares <ArrowRight size={16} aria-hidden="true" />
    </Link>
    <ProjectTags data={data} />
    <ProjectReason data={data} />
    <p className="text-xs text-muted">Las etiquetas describen la convocatoria. Los países mencionados en el título pueden diferir del lugar de ejecución.</p>
  </aside>;
}
