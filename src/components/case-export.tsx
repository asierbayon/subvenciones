"use client";

import type { CaseEvidence, CaseRecord } from "@/lib/cases";

export const CaseExport = ({ record, evidence, metadata, grants, contractRefs, pieces, lineage, legacyMeta, sourceRefs, verifiedFacts }: { record: CaseRecord; evidence: CaseEvidence[]; metadata: Record<string,unknown>; grants: unknown[]; contractRefs: unknown[]; pieces: unknown[]; lineage: unknown[]; legacyMeta: unknown[]; sourceRefs: unknown[]; verifiedFacts: unknown[] }) => {
  const exportJson = () => {
    const blob = new Blob([JSON.stringify({version:"faro-case-export-v1",record,grants,evidence,contractRefs,pieces,lineage,legacyMeta,sourceRefs,verifiedFacts,metadata}, null, 2)], {type:"application/json"});
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `pagastu-caso-${record.key.slice(0,12)}.json`; a.click(); URL.revokeObjectURL(url);
  };
  return <section className="mt-8">
    <button type="button" className="rounded-lg border border-line-strong px-3 py-2 text-sm font-medium" onClick={exportJson}>Exportar evidencia</button>
  </section>;
};
