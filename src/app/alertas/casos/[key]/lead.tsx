import Link from "next/link";
import { CalendarDays, Landmark, ListChecks, ScrollText } from "lucide-react";
import { ExternalLink } from "@/components/facts";
import type { DiscoveryLead, getDiscoveryForCase } from "@/lib/discovery";
import { formatDate, formatEuro, formatNumber } from "@/lib/format";
import { ContractContext, ContractGuide } from "./guide";
import { Disclosure, Grants, limit, link, rows } from "./documents";

type Selection = NonNullable<Awaited<ReturnType<typeof getDiscoveryForCase>>>;
const numberAt = (values: unknown, index: number) =>
  Array.isArray(values) && typeof values[index] === "number" ? Number(values[index]) : NaN;
const percent = new Intl.NumberFormat("es-ES", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const date = (value: unknown) => formatDate(String(value ?? ""));
const days = (start: unknown, end: unknown) => Math.round((Date.parse(String(end)) - Date.parse(String(start))) / 86400000);
const events: Record<string, string> = {
  voluntaria: "disolución voluntaria", concurso: "concurso", extincion: "extinción",
  disolucion: "disolución", provisional: "cierre provisional de la hoja",
};
const metric = "text-4xl font-black tracking-[-.05em] tabular-nums sm:text-5xl";

function ShareComparison({ info }: { info: DiscoveryLead["info"] }) {
  return (
    <figure>
      <figcaption className="font-bold">Cuota del importe concedido</figcaption>
      {[0, 1].map(i => {
        const share = numberAt(info.shares, i);
        return (
          <div key={i} className="mt-5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="font-mono text-sm font-bold">{yearAt(info.years, i)}</span>
              <strong className={`text-2xl font-black tracking-tight tabular-nums sm:text-3xl ${i ? "text-accent" : ""}`}>
                {Number.isFinite(share) ? percent.format(share) : "—"}
              </strong>
            </div>
            <div aria-hidden className="my-2 h-4 overflow-hidden rounded-sm bg-subtle">
              <div className={i ? "h-full bg-flame" : "h-full bg-ink"} style={{width: Number.isFinite(share) ? `${Math.max(0, Math.min(1, share)) * 100}%` : "0%"}} />
            </div>
            <p className="text-sm tabular-nums text-muted">
              <strong className="text-ink">{formatEuro(numberAt(info.recipient_amounts, i))}</strong> de {formatEuro(numberAt(info.pool_amounts, i))}
            </p>
          </div>
        );
      })}
    </figure>
  );
}

function yearAt(years: unknown, i: number) {
  return Array.isArray(years) ? String(years[i] ?? "—") : "—";
}

function ContractDates({ lead, entries }: Selection) {
  const span = days(lead.start, lead.end);
  const counts = new Map<string, number>();
  for (const entry of entries) {
    const day = String(entry.fecha ?? "");
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  const maxCount = Math.max(1, ...counts.values());
  return (
    <figure>
      <figcaption className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xl font-bold tracking-tight">
        <strong className={metric}>{formatNumber(lead.evidenceCount)}</strong>
        expedientes{Number.isFinite(span) && (span === 0 ? " el mismo día" : ` en ${span} ${span === 1 ? "día" : "días"}`)}
      </figcaption>
      <ContractContext />
      <div aria-hidden className="relative mx-1 mt-6 h-14 border-b-2 border-ink">
        {[...counts].map(([day, n]) => {
          const offset = days(lead.start, day);
          if (!Number.isFinite(span) || !Number.isFinite(offset) || offset < 0 || offset > span) return null;
          return <span key={day} className="absolute bottom-0 w-1.5 -translate-x-1/2 rounded-t-sm bg-flame sm:w-2"
            style={{left: span ? `${100 * offset / span}%` : "50%", height: `${100 * n / maxCount}%`}}
            title={`${date(day)} · ${n}`} />;
        })}
      </div>
      <div className="mt-2 flex justify-between text-xs font-semibold tabular-nums">
        <span>{date(lead.start)}</span><span>{date(lead.end)}</span>
      </div>
      <p className="mt-3 text-sm text-muted">
        Cada barra marca un día. Cuanto más alta, más expedientes.
        {lead.info.award_dates === lead.evidenceCount ? " Todas las fechas son de adjudicación." :
          lead.info.publication_dates === lead.evidenceCount ? " Todas las fechas son de publicación." :
          ` Fechas de adjudicación (${String(lead.info.award_dates ?? 0)}) y de publicación (${String(lead.info.publication_dates ?? 0)}).`}
        {" "}Importes sin verificar.
      </p>
    </figure>
  );
}

function RegistryTimeline({ info }: { info: DiscoveryLead["info"] }) {
  const confirmed = info.same_act_supported === true;
  const gap = days(info.grant_date, info.source_event_date);
  const event = String(info.source_event_type ?? "").split("+").map(part => events[part]).filter(Boolean).join(" y ");
  const items = [
    [info.grant_date, "Concesión"],
    ...(confirmed ? [
      [info.source_event_date, `${info.source_date_role === "inscription" ? "Inscripción" : "Publicación"} de ${event || "acto registral"}`],
      ...(info.source_publication_date !== info.source_event_date ? [[info.source_publication_date, "Publicación en el BORME"]] : []),
    ] : [[info.dissolution_date || info.registry_date, "Fecha registral por confirmar"]]),
  ];
  return (
    <>
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 font-bold"><strong className={metric}>{formatEuro(Number(info.grant_amount))}</strong> concedidos</p>
      <ol className="mt-6">
        {items.map(([when, label], i) => (
          <li key={i} className="relative ml-1 flex flex-wrap gap-x-3 border-l border-line-strong pb-4 pl-5 text-sm last:border-transparent last:pb-0">
            <span aria-hidden className={`absolute top-1 -left-1.5 size-3 rounded-full border border-ink ${i ? "bg-elev" : "bg-flame"}`} />
            <strong className="w-24 tabular-nums">{date(when)}</strong>
            <span className="min-w-36 flex-1">{String(label)}
              {confirmed && i === 1 && gap > 0 && <span className="block font-semibold text-accent">{formatNumber(gap)} {gap === 1 ? "día" : "días"} después</span>}
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-sm text-muted">El nombre coincide. Falta confirmar el NIF{!confirmed && " y si la fecha es de inscripción o publicación"}.</p>
    </>
  );
}

export function LeadSummary({ selected }: { selected: Selection }) {
  const { lead } = selected;
  const { info } = lead;
  if (lead.kind === "procurement") return <>
    <ContractDates {...selected} />
    <ContractGuide title={info.object} routine={!!info.routine_context} target="expedientes" />
  </>;
  return (
    <>
      {lead.kind === "programme" ? <ShareComparison info={info} /> : <RegistryTimeline info={info} />}
      <div className="mt-6 flex items-start gap-3 border-t border-line pt-4 text-sm leading-relaxed">
        <ListChecks aria-hidden className="shrink-0 text-accent" size={21} />
        <div>
          <h2 className="font-bold">Qué comprobar</h2>
          <p>{String(info.next_check ?? "")}</p>
          {lead.kind === "programme" && <p className="text-muted">Las concesiones registradas no acreditan pagos.</p>}
          {!!info.expected_scheme_terms && <p className="text-muted">La convocatoria menciona creación, empleo o COVID.</p>}
        </div>
      </div>
    </>
  );
}

export function LeadSources({ selected }: { selected: Selection }) {
  const { lead, entries, grants } = selected;
  const { info } = lead;
  if (lead.kind === "programme") return (
    <>
      <Disclosure title="Concesiones de la entidad" count={grants.length} icon={Landmark}>
        <Grants grants={grants} />
        {lead.otherCaseKey && <Link href={`/alertas/casos/${lead.otherCaseKey}`} className={link}>Ver el caso del año anterior</Link>}
      </Disclosure>
      <Disclosure title="Cifras de la convocatoria" icon={CalendarDays}>
        {[0, 1].map(i => <p key={i} className="mb-1">
          <strong>{yearAt(info.years, i)}</strong> · {formatNumber(numberAt(info.recipients, i))} destinatarios · {formatNumber(numberAt(info.grants, i))} concesiones
        </p>)}
        {!!info.fiscal_public_prefix && <p>El prefijo fiscal del NIF no acredita titularidad pública.</p>}
      </Disclosure>
    </>
  );
  if (lead.kind === "procurement") return (
    <Disclosure title="Expedientes del periodo" count={entries.length}>
      <p id="expedientes" className="text-muted">Abre los enlaces para consultar los documentos originales. No hemos verificado que todos estén disponibles.</p>
      <ul className={rows}>
        {entries.slice(0, limit).map((entry, i) => (
          <li key={i} className="flex flex-wrap justify-between gap-x-3 gap-y-1">
            {String(entry.url ?? "").startsWith("https://")
              ? <ExternalLink href={String(entry.url)}>Expediente {String(entry.expediente)}</ExternalLink>
              : <span>Expediente {String(entry.expediente)} · sin enlace</span>}
            <span className="text-muted">{entry.fecha_tipo === "publicacion" ? "Publicación" : entry.fecha_tipo === "adjudicacion" ? "Adjudicación" : "Fecha sin precisar"} · {date(entry.fecha)}</span>
          </li>
        ))}
      </ul>
    </Disclosure>
  );
  return (
    <Disclosure title="Concesión y anuncios del BORME" icon={ScrollText}>
      <div className="grid justify-items-start gap-3">
        <Link className={link} href={`/concesiones/${info.grant_id}`}>Concesión {String(info.grant_id)}</Link>
        {info.same_act_supported === true && String(info.source_url).startsWith("https://")
          ? <ExternalLink href={String(info.source_url)}>Anuncio {String(info.source_announcement ?? "")}</ExternalLink>
          : <p>Hoja {String(info.registry_sheet ?? "sin determinar")}. Comprueba si el acto del extracto ({events[String(info.dissolution_cause_in_aggregate)] || "sin clasificar"}) corresponde al anuncio.</p>}
        {["registry_cve", "dissolution_cve"].map(field => {
          const cve = String(info[field] ?? "");
          return /^BORME-[A-Z]-[0-9-]+$/.test(cve) && <ExternalLink key={field} href={`https://www.boe.es/diario_borme/txt.php?id=${encodeURIComponent(cve)}`}>{cve}</ExternalLink>;
        })}
      </div>
    </Disclosure>
  );
}
