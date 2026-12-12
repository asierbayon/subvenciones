import Link from "next/link";
import { ChevronDown, Files, MapPin } from "lucide-react";
import type { ReactNode } from "react";
import type { BeneficiaryProfile } from "@/components/beneficiary-overview";
import { InstrumentBadge } from "@/components/instrument-badge";
import { formatDate, formatEuroExact, formatNumber } from "@/lib/format";
import { beneficiarySources } from "@/lib/official-sources";
import { redactPersonalIdentifiers } from "@/lib/redact-identifiers";

const Records = ({ title, count, children }: { title: string; count: number; children: ReactNode }) => (
  <details className="group border-t border-line text-sm">
    <summary className="flex cursor-pointer items-center gap-3 py-3 font-bold hover:text-accent">
      <span className="grow">{title}</span>
      <span className="font-mono text-xs text-muted">{formatNumber(count)}</span>
      <ChevronDown size={16} aria-hidden className="shrink-0 text-accent group-open:rotate-180" />
    </summary>
    <div className="space-y-3 pb-4 text-muted [&_li]:mt-2 [&_strong]:block [&_strong]:text-ink">
      {children}
    </div>
  </details>
);

const Consulted = ({ at }: { at: string }) => (
  <time className="block text-xs" dateTime={at} title={at}>Consulta del {formatDate(at.slice(0, 10))}</time>
);

export const BeneficiaryContext = async ({ profile }: { profile: BeneficiaryProfile }) => {
  const { beneficiario, territorios, aliases, bormeAliases } = profile;
  const data = await beneficiarySources(beneficiario.nif);
  const hasSources = data && (data.inventory.total || data.sanctions.total || data.grants.total);
  const highest = territorios[0]?.importe;

  return (
    <aside aria-label="Información complementaria" className="min-w-0 space-y-5 wrap-anywhere">
      <section className="rounded-xl border border-line bg-elev p-5">
        <h2 className="flex items-center gap-2 text-xl font-extrabold">
          <MapPin className="shrink-0 text-accent" size={20} aria-hidden /> Origen de las ayudas
        </h2>
        <p className="mt-1 text-xs text-muted">Por territorio · Todos los instrumentos</p>
        {territorios.length ? (
          <ul className="mt-4 space-y-4">
            {territorios.map(({ label, importe, n }) => (
              <li key={label}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm font-bold">
                  <span>{label}</span><span className="tabular-nums">{formatEuroExact(importe)}</span>
                </div>
                {highest > 0 && (
                  <div className="my-1.5 h-2 bg-subtle">
                    <div className="h-full bg-flame" style={{ width: `${Math.max(0, importe / highest) * 100}%` }} />
                  </div>
                )}
                <p className="text-xs text-muted">{formatNumber(n)} {n === 1 ? "concesión" : "concesiones"}</p>
              </li>
            ))}
          </ul>
        ) : <p className="mt-3 text-sm text-muted">Sin datos territoriales.</p>}
        {territorios.length === 8 && <p className="mt-3 text-xs text-muted">Se muestran hasta ocho territorios por importe.</p>}
      </section>
      {aliases.length > 1 || bormeAliases.length || hasSources ? (
        <section className="rounded-xl border border-line bg-subtle px-5 pt-5 pb-1">
          <h2 className="mb-3 flex items-center gap-2 text-xl font-extrabold">
            <Files className="shrink-0 text-accent" size={20} aria-hidden /> Nombres y fuentes
          </h2>
          {aliases.length > 1 && (
            <Records title="Denominaciones observadas" count={aliases.length}>
              <p>La ficha usa el nombre que figura en más concesiones. Una concesión puede tener varias denominaciones.</p>
              <ul>{aliases.map((alias) => (
                <li key={alias.nombre}>
                  <strong>{alias.nombre}</strong>
                  {formatNumber(alias.n)} IDs · {formatDate(alias.desde)} – {formatDate(alias.hasta)}
                </li>
              ))}</ul>
            </Records>
          )}
          {bormeAliases.length > 0 && (
            <Records title="Coincidencias en el BORME" count={bormeAliases.length}>
              <p>La coincidencia de nombres no confirma la identidad. Se incluyen resultados ambiguos.</p>
              <ul>{bormeAliases.map((alias, index) => (
                <li key={`${alias.nombre}-${alias.registro}-${index}`}>
                  <strong>{alias.nombre}</strong>
                  Hoja {alias.registro}{alias.desde && ` · ${formatDate(alias.desde)} – ${formatDate(alias.hasta)}`}
                </li>
              ))}</ul>
            </Records>
          )}
          {data && hasSources ? (
            <>
              <p className="border-t border-line py-3 text-xs leading-relaxed text-muted">
                Coincidencias por NIF en consultas guardadas. La cobertura puede ser parcial. Se muestran hasta 12 registros por fuente.{" "}
                <Link className="font-bold text-accent underline underline-offset-2" href="/fuentes">Ver cobertura</Link>
              </p>
              {data.inventory.total > 0 && (
                <Records title="INVENTE" count={data.inventory.total}>
                  <p>Estas consultas puntuales no determinan el porcentaje de titularidad ni su continuidad histórica.</p>
                  <ul>{data.inventory.rows.map((r) => (
                    <li key={`${r.source_id}-${r.requested_asof}`}>
                      <strong>{redactPersonalIdentifiers(String(r.name))}</strong>
                      {String(r.source_id)}{r.dir3 ? ` · DIR3 ${r.dir3}` : ""} · {r.requested_asof ? `fecha solicitada ${formatDate(String(r.requested_asof))}` : "consulta actual"}
                      <Consulted at={String(r.attempted_at)} />
                    </li>
                  ))}</ul>
                </Records>
              )}
              {data.sanctions.total > 0 && (
                <Records title="Sanciones" count={data.sanctions.total}>
                  <p>Hay que comprobar si la sanción se aplica a cada concesión.</p>
                  <ul>{data.sanctions.rows.map((r) => (
                    <li key={String(r.fingerprint)}>
                      <strong>Convocatoria {String(r.call_number ?? "—")}</strong>
                      {formatDate(String(r.start_date ?? ""))} – {formatDate(String(r.end_date ?? ""))}
                      <Consulted at={String(r.attempted_at)} />
                    </li>
                  ))}</ul>
                </Records>
              )}
              {data.grants.total > 0 && (
                <Records title="Concesiones recientes" count={data.grants.total}>
                  <p>Estos registros no se suman a los totales del volcado histórico.</p>
                  <ul>{data.grants.rows.map((r) => (
                    <li key={String(r.grant_id)}>
                      <strong>ID {String(r.grant_id)} · Convocatoria {String(r.call_number ?? "—")}</strong>
                      {formatDate(String(r.grant_date ?? ""))} · {r.instrument ? <InstrumentBadge value={String(r.instrument)} /> : "Instrumento no indicado"}
                      <p>Importe nominal {formatEuroExact(typeof r.amount === "number" ? r.amount : null)}</p>
                      <Consulted at={String(r.attempted_at)} />
                    </li>
                  ))}</ul>
                </Records>
              )}
            </>
          ) : null}
        </section>
      ) : null}
    </aside>
  );
};
