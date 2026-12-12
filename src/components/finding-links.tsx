import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getDb } from "@/lib/db";
import { findings, reviewedFindings } from "@/lib/findings";

const path = "/alertas/hallazgos";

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
