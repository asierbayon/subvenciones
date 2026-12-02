"use client";
import { useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { FAMILY_LABELS } from "@/lib/case-labels";
import type { CaseRecord } from "@/lib/cases";
import { formatDate, formatEuro, formatNumber } from "@/lib/format";

type Page = {rows: CaseRecord[]; total:number; page:number; pages:number; detector:string; scope:string};
const labels: Record<string,string> = { pendiente:"Pendiente", guardado:"Guardado", explicado:"Explicado", identidad_no_coincide:"Identidad no coincide" };
const subscribe = (notify: () => void) => {
  window.addEventListener("storage", notify); window.addEventListener("faro-case-update", notify);
  return () => {window.removeEventListener("storage", notify); window.removeEventListener("faro-case-update", notify);};
};
const snapshot = () => {
  try { return JSON.stringify(Object.keys(localStorage).filter((k) => k.startsWith("faro-case-v1:")).sort().map((k) => [k,localStorage.getItem(k)])); } catch { return "[]"; }
};
const reviewEntries = (raw:string) => {
  try { return (JSON.parse(raw) as [string,string|null][]).map(([key,value]) => {
    try { const parsed=JSON.parse(value || "{}"); return {key:key.slice("faro-case-v1:".length),status:labels[parsed.status] ? parsed.status : "pendiente"}; }
    catch { return {key:key.slice("faro-case-v1:".length),status:"pendiente"}; }
  }); } catch { return []; }
};
export const CaseQueueRows = ({initial}:{initial:Page}) => {
  const [filter,setFilter] = useState("");
  const [result,setResult] = useState<Page | null>(null);
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  const sequence = useRef(0);
  const stored = useSyncExternalStore(subscribe, snapshot, () => "[]");
  const entries = reviewEntries(stored);
  const page = filter ? result : initial;
  const request = async (state:string, pageNumber:number) => {
    const current = ++sequence.current;
    if (!state) {setBusy(false); setResult(null); setError(""); return;}
    const excluded = state === "pendiente";
    const keys = entries.filter((e) => excluded ? e.status !== "pendiente" : e.status === state).map((e) => e.key);
    if (keys.length > 5000) {setBusy(false);setError("El filtro admite hasta 5.000 estados guardados en este navegador.");setResult(null);return;}
    setBusy(true); setResult(null); setError("");
    try {
      const response=await fetch("/api/casos/filtro", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({keys,exclude:excluded,page:pageNumber,detector:initial.detector,scope:initial.scope})});
      if (!response.ok) throw new Error();
      const value = await response.json();
      if (sequence.current === current) setResult(value);
    } catch {if (sequence.current === current) {setResult(null);setError("No se pudo aplicar el filtro de estado.");}} finally {if (sequence.current === current) setBusy(false);}
  };
  const pageUrl = (n:number) => {const q=new URLSearchParams();if(initial.detector) q.set("detector",initial.detector);if(initial.scope !== "review") q.set("scope",initial.scope);if(n>1) q.set("page",String(n));return `/alertas${q.size ? `?${q}` : ""}`;};
  return <>
    <label className="mt-4 block text-sm font-medium">Estado en este navegador
      <select className="ml-2 rounded-lg border border-line bg-elev p-2" value={filter} onChange={(e) => {const next=e.target.value;setFilter(next);void request(next,1);}}>
        <option value="">Todos</option>{Object.entries(labels).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </label>
    <p className="mt-1 text-xs text-muted">El filtro envía al servidor solo identificadores de casos, nunca las notas.</p>
    {error ? <p role="alert" className="mt-3 text-sm text-terra">{error}</p> : null}
    {busy ? <p className="mt-3 text-sm text-muted">Buscando…</p> : null}
    {page ? <><p className="mt-5 text-sm text-muted">{formatNumber(page.total)} casos · página {formatNumber(page.page)} de {formatNumber(page.pages)}</p>
      {page.rows.length ? <ol className="mt-3 grid gap-3">{page.rows.map((row) => {
        const state=entries.find((entry) => entry.key===row.key)?.status || "pendiente";
        return <li key={row.key} className="rounded-xl border border-line bg-elev p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2"><Link className="font-semibold text-accent underline" href={`/alertas/casos/${row.key}`}>{row.name}</Link>{!['procurement_lead','single_bidder'].includes(row.kind) ? <span className="font-semibold tabular-nums">{formatEuro(row.amount)} <span className="font-normal text-muted">{row.kind === 'procurement_cpv' ? 'adjudicado sin IVA' : row.kind === "minor" ? "contratos, base no verificada" : "concedido"}</span></span> : null}</div>
          <p className="mt-1 text-sm text-muted">{row.nif} · {row.authority} · {formatDate(row.date)} – {formatDate(row.endDate)} · {row.kind === 'procurement_lead' ? 'Títulos repetidos por verificar' : row.kind === 'single_bidder' ? 'Ofertas frente a pares por verificar' : row.kind === 'procurement_cpv' ? 'Contratos por CPV y periodo' : row.kind === "minor" ? "Contratos menores: importe histórico sin verificar" : `${formatNumber(row.grantCount)} concesiones`}</p>
          <p className="mt-2 text-xs text-muted">{labels[state]} · Prioridad {row.priority} · {row.families.map((f) => FAMILY_LABELS[f] ?? f).join(" · ")}</p><p className="mt-1 text-xs text-muted">{row.reason}</p>
        </li>;
      })}</ol> : <p className="mt-4 text-sm text-muted">No hay casos con este filtro.</p>}
      <nav aria-label="Paginación de casos" className="mt-5 flex gap-4 text-sm">
        {page.page > 1 ? filter ? <button className="text-accent underline" onClick={() => void request(filter,page.page-1)}>Anterior</button> : <Link className="text-accent underline" href={pageUrl(page.page-1)}>Anterior</Link> : null}
        {page.page < page.pages ? filter ? <button className="text-accent underline" onClick={() => void request(filter,page.page+1)}>Siguiente</button> : <Link className="text-accent underline" href={pageUrl(page.page+1)}>Siguiente</Link> : null}
      </nav></> : null}
  </>;
};
