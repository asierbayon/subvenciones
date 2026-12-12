import Link from "@/components/result-link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { InstrumentBadge } from "@/components/instrument-badge";
import { EmptyState, SetupNeeded } from "@/components/setup-needed";
import { AuthorityPending } from "@/components/authority-pending";
import { cache } from "react";
import { pageMetadata } from "@/lib/seo";
import { unlistedRecord } from "@/lib/record-metadata";
import { getAuthority } from "@/lib/authority";
import { guard } from "@/lib/db";
import { formatDate, formatEuroExact, formatNumber, shorten } from "@/lib/format";
import { parsePageNumber } from "@/lib/page-number";
import type { SearchParams } from "@/lib/params";
import { authorityLabel, AuthorityPager } from "../shared";
import { Overview, type Profile } from "./overview";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> };

const loadAuthority = cache(getAuthority);

async function loadProfile({ params, searchParams }: Props) {
  const { id } = await params;
  if (!/^[a-f0-9]{64}$/.test(id)) notFound();
  const { tab, page } = await searchParams;
  const first = (v: SearchParams[string]) => (Array.isArray(v) ? v[0] : v) ?? "";
  return guard(() => loadAuthority(id, first(tab), parsePageNumber(first(page))));
}

export async function generateMetadata(props: Props) {
  const data = await loadProfile(props);
  if (!data || data === "missing" || data.missing) return unlistedRecord("Ficha del organismo");
  const { authority } = data;
  const { name } = authorityLabel(authority);
  const calls = `${formatNumber(authority.calls)} ${authority.calls === 1 ? "convocatoria" : "convocatorias"}`;
  const grants = `${formatNumber(authority.grants)} ${authority.grants === 1 ? "concesión" : "concesiones"}`;
  return pageMetadata(
    `/organismos/${authority.key}`,
    `${shorten(name, 52)} · Ayudas públicas`,
    `El archivo recoge ${calls} y ${grants} de ${shorten(name, 70)}. Consulta su actividad en la BDNS.`,
  );
}

function Activity(data: Profile) {
  const { authority, tab, rows } = data;
  const calls = tab === "convocatorias";
  const href = (section: string, n = 1) =>
    `/organismos/${authority.key}?tab=${section}${n > 1 ? `&page=${n}` : ""}#actividad`;
  const tabs = [
    { id: "concesiones", label: "Concesiones", count: authority.grants },
    { id: "convocatorias", label: "Convocatorias", count: authority.calls },
  ];

  return (
    <section id="actividad" aria-label="Actividad del organismo" className="mt-9">
      <nav aria-label="Actividad" className="flex gap-4 border-b border-line-strong sm:gap-8">
        {tabs.map(item => (
          <Link key={item.id} href={href(item.id)} aria-current={tab === item.id ? "page" : undefined}
            className="-mb-px flex flex-col gap-1 border-b-4 border-transparent pb-2 text-base font-extrabold tracking-tight text-muted hover:text-accent aria-[current=page]:border-flame aria-[current=page]:text-ink sm:flex-row sm:items-center sm:gap-3 sm:pb-3 sm:text-2xl">
            {item.label}
            <span className="w-fit rounded-full bg-subtle px-2.5 py-1 text-xs font-bold tabular-nums">{formatNumber(item.count)}</span>
          </Link>
        ))}
      </nav>
      <h2 className="sr-only">{calls ? "Convocatorias" : "Concesiones"}</h2>
      {rows.length ? (
        <>
          <ol className="divide-y divide-line border-b border-line">
            {rows.map(row => {
              const url = calls ? row.code && row.uniqueCode ? `/convocatorias/${row.code}` : null : `/concesiones/${row.id}`;
              const title = calls ? row.title || `Convocatoria ${row.id}` : row.beneficiary || `Concesión ${row.id}`;
              return (
                <li key={row.id} className="group relative grid items-center gap-x-5 gap-y-2 py-4 text-sm has-[a]:hover:bg-highlight/60 sm:px-3 md:grid-cols-[7rem_minmax(0,1fr)_auto]">
                  <span className="text-muted tabular-nums">{formatDate(row.date)}</span>
                  <div className="min-w-0 wrap-anywhere">
                    <h3 className="text-base leading-snug font-bold tracking-tight">
                      {url ? (
                        <Link href={url} prefetch={false} className="after:absolute after:inset-0 text-accent hover:underline md:text-ink md:hover:text-accent">
                          {title}
                        </Link>
                      ) : title}
                    </h3>
                    {!calls && row.title && <p className="mt-1 text-sm leading-snug text-muted">{row.title}</p>}
                    {calls && row.code && <p className="mt-1 text-xs text-muted">BDNS {row.code}{!row.uniqueCode && " · Código compartido"}</p>}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 md:justify-end">
                    {!calls && (
                      <>
                        <InstrumentBadge value={row.instrument} className="leading-tight wrap-anywhere whitespace-normal" />
                        <span className="ml-auto text-right text-base font-extrabold tabular-nums lg:min-w-36">{formatEuroExact(row.amount)}</span>
                      </>
                    )}
                    {url && <ArrowRight aria-hidden size={17} className="hidden text-accent transition-transform group-hover:translate-x-1 md:block" />}
                  </div>
                </li>
              );
            })}
          </ol>
          <AuthorityPager {...data} label="Paginación del organismo" href={n => href(tab, n)} />
        </>
      ) : (
        <div className="mt-5">
          <EmptyState compact title={calls ? "Sin convocatorias registradas" : "Sin concesiones registradas"}>
            {(calls ? authority.grants : authority.calls) > 0 ? (
              <Link className="section-link text-accent" href={href(calls ? "concesiones" : "convocatorias")}>
                Ver {calls ? "concesiones" : "convocatorias"} de este organismo
              </Link>
            ) : "El archivo aún no recoge actividad de este organismo."}
          </EmptyState>
        </div>
      )}
    </section>
  );
}

export default async function Organismo(props: Props) {
  const data = await loadProfile(props);
  if (data === "missing") return <SetupNeeded section="Organismos" />;
  if (!data) return <AuthorityPending section="Organismos" />;
  if (data.missing) notFound();
  return <><Overview {...data} /><Activity {...data} /></>;
}
