"use client";

import { Download } from "lucide-react";
import type { CaseEvidence, CaseRecord } from "@/lib/cases";

export const CaseExport = ({ record, evidence, metadata, grants, contractRefs, pieces, lineage, legacyMeta, sourceRefs, verifiedFacts }: { record: CaseRecord; evidence: CaseEvidence[]; metadata: Record<string,unknown>; grants: unknown[]; contractRefs: unknown[]; pieces: unknown[]; lineage: unknown[]; legacyMeta: unknown[]; sourceRefs: unknown[]; verifiedFacts: unknown[] }) => {
  const exportJson = () => {
    const blob = new Blob([JSON.stringify({version:"faro-case-export-v1",record,grants,evidence,contractRefs,pieces,lineage,legacyMeta,sourceRefs,verifiedFacts,metadata}, null, 2)], {type:"application/json"});
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `pagastu-caso-${record.key.slice(0,12)}.json`; a.click(); URL.revokeObjectURL(url);
  };
  return (
    <button type="button" onClick={exportJson} title="Exportar evidencia en JSON"
      className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-ink px-3 text-xs font-bold hover:bg-highlight sm:text-sm">
      <Download aria-hidden="true" size={16} /> Exportar<span className="hidden sm:inline">JSON</span>
    </button>
  );
};
