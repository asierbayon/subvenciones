"use client";

import { useSyncExternalStore } from "react";
import type { CaseEvidence, CaseRecord } from "@/lib/cases";

type Status = "pendiente" | "guardado" | "explicado" | "identidad_no_coincide";
const validStatuses: Status[] = ["pendiente", "guardado", "explicado", "identidad_no_coincide"];
const subscribe = (notify: () => void) => {
  window.addEventListener("storage", notify);
  window.addEventListener("faro-case-update", notify);
  return () => { window.removeEventListener("storage", notify); window.removeEventListener("faro-case-update", notify); };
};
export const CaseNotes = ({ record, evidence, metadata, grants, contractRefs, pieces, lineage, legacyMeta, sourceRefs, verifiedFacts }: { record: CaseRecord; evidence: CaseEvidence[]; metadata: Record<string,unknown>; grants: unknown[]; contractRefs: unknown[]; pieces: unknown[]; lineage: unknown[]; legacyMeta: unknown[]; sourceRefs: unknown[]; verifiedFacts: unknown[] }) => {
  const storageKey = `faro-case-v1:${record.key}`;
  const raw = useSyncExternalStore(subscribe, () => {
    try { return localStorage.getItem(storageKey) || "{}"; } catch { return "{}"; }
  }, () => "{}");
  let status: Status = "pendiente";
  let note = "";
  try {
    const saved = JSON.parse(raw);
    if (validStatuses.includes(saved.status)) status = saved.status;
    if (typeof saved.note === "string") note = saved.note;
  } catch { /* Invalid local data is ignored. */ }
  const save = (nextStatus: Status, nextNote: string) => {
    try { localStorage.setItem(storageKey, JSON.stringify({status: nextStatus, note: nextNote})); window.dispatchEvent(new Event("faro-case-update")); }
    catch { window.alert("No se pudo guardar en este navegador. Comprueba el almacenamiento disponible."); }
  };
  const exportJson = () => {
    const blob = new Blob([JSON.stringify({version:"faro-case-export-v1",record,grants,evidence,contractRefs,pieces,lineage,legacyMeta,sourceRefs,verifiedFacts,metadata,review:{status,note}}, null, 2)], {type:"application/json"});
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `faro-caso-${record.key.slice(0,12)}.json`; a.click(); URL.revokeObjectURL(url);
  };
  return <section className="mt-8 rounded-xl border border-line bg-subtle p-4">
    <h2 className="font-display text-lg font-bold">Revisión personal</h2>
    <p className="mt-1 text-sm text-muted">El estado y las notas se guardan solo en este navegador. Exporta una copia para conservarlos o compartirlos.</p>
    <label className="mt-4 block text-sm font-medium">Estado
      <select className="mt-1 block w-full rounded-lg border border-line bg-elev p-2" value={status} onChange={(e) => save(e.target.value as Status, note)}>
        <option value="pendiente">Pendiente</option><option value="guardado">Guardado</option><option value="explicado">Explicado</option><option value="identidad_no_coincide">Identidad no coincide</option>
      </select>
    </label>
    <label className="mt-3 block text-sm font-medium">Notas
      <textarea className="mt-1 block w-full rounded-lg border border-line bg-elev p-2" rows={4} value={note} onChange={(e) => save(status, e.target.value)} />
    </label>
    <button type="button" className="mt-3 rounded-lg border border-line-strong px-3 py-2 text-sm font-medium" onClick={exportJson}>Exportar caso y notas</button>
  </section>;
};
