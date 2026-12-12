import Link from "@/components/result-link";
import { ArrowRight, ArrowDownWideNarrow, Search, X } from "lucide-react";
import { CopyLink } from "@/components/copy-link";
import { EmptyState, SetupNeeded } from "@/components/setup-needed";
import { AuthorityPending } from "@/components/authority-pending";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { searchAuthorities, type Authority } from "@/lib/authority";
import { guard } from "@/lib/db";
import { formatEuro, formatNumber } from "@/lib/format";
import { listingMetadata } from "@/lib/seo";
import { parsePageNumber } from "@/lib/page-number";
import type { SearchParams } from "@/lib/params";
import { authorityLabel, AuthorityPager } from "./shared";

export function generateMetadata({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return listingMetadata(
    "/organismos",
    "Organismos que conceden subvenciones en España",
    "Busca un organismo por nombre o siglas y compara cuánto concede en subvenciones, cuántas convocatorias publica y qué entidades reciben las ayudas.",
    searchParams,
  );
}

const columns = "lg:grid-cols-[3rem_minmax(0,1fr)_8rem_8rem_13rem_19px]";

function DirectoryRow({ row, rank, maxCash }: { row: Authority; rank: number; maxCash: number }) {
  const { name, context } = authorityLabel(row);
  return (
    <li>
      <Link href={`/organismos/${row.key}`} prefetch={false}
        className={`group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 py-5 hover:bg-highlight/60 sm:gap-x-5 sm:px-3 ${columns}`}>
        <span className="self-start font-mono text-sm font-bold text-accent lg:self-center">
          {String(rank).padStart(2, "0")}
        </span>
        <div className="wrap-anywhere">
          <h3 className="text-base leading-tight font-extrabold group-hover:text-accent sm:text-lg">{name}</h3>
          {context && <p className="mt-1.5 text-xs leading-relaxed text-muted">{context}</p>}
        </div>
        <div className="col-span-2 col-start-2 flex flex-wrap items-baseline gap-x-4 gap-y-2 text-xs tabular-nums lg:contents">
          <span className="text-right lg:text-base">
            {formatNumber(row.calls)} <span className="text-muted lg:sr-only">{row.calls === 1 ? "convocatoria" : "convocatorias"}</span>
          </span>
          <span className="text-right lg:text-base">
            {formatNumber(row.beneficiaries)} <span className="text-muted lg:sr-only">{row.beneficiaries === 1 ? "beneficiario" : "beneficiarios"}</span>
          </span>
          <span className="order-first w-full text-lg font-extrabold tracking-tight lg:order-none lg:pl-4 lg:text-right lg:text-xl">
            {row.cashCount ? formatEuro(row.cash) : <span className="text-sm font-semibold text-muted">Sin subvenciones</span>}
            {!!row.cashCount && <span className="sr-only"> en subvenciones</span>}
            {row.cash > 0 && maxCash > 0 && (
              <span aria-hidden className="mt-1.5 block h-1.5 bg-subtle">
                <span className="block h-full bg-flame" style={{ width: `${100 * row.cash / maxCash}%` }} />
              </span>
            )}
          </span>
        </div>
        <ArrowRight size={19} aria-hidden className="col-start-3 row-start-1 text-accent transition-transform group-hover:translate-x-1 lg:col-start-6" />
      </Link>
    </li>
  );
}

export default async function Organismos({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { q, page } = await searchParams;
  const first = (v: SearchParams[string]) => (Array.isArray(v) ? v[0] : v) ?? "";
  const data = await guard(() => searchAuthorities(first(q), parsePageNumber(first(page))));
  if (data === "missing") return <SetupNeeded section="Organismos" />;
  if (!data) return <AuthorityPending section="Organismos" />;

  const href = (n: number) => {
    const params = new URLSearchParams();
    if (data.q) params.set("q", data.q);
    if (n > 1) params.set("page", String(n));
    return `/organismos${params.size ? `?${params}` : ""}#resultados`;
  };

  return (
    <>
      <header>
        <div className="flex flex-wrap items-center gap-3">
          <p className="eyebrow">Organismos</p>
          <span className="grow border-t border-line-strong" />
          <CopyLink />
        </div>
        <div className="relative mt-5 md:pr-[27%]">
          <div aria-hidden className="absolute right-[2%] bottom-0 aspect-square w-[23%] max-w-60 max-md:top-0 max-md:right-0 max-md:w-[min(24%,6rem)] max-[370px]:hidden bg-[url('/pagastu/archivo.webp')] bg-size-[200%] bg-bottom-right bg-no-repeat mix-blend-multiply" />
          <h1 className="font-poster text-[clamp(2.7rem,5.6vw,5rem)] leading-[1.08] tracking-tight text-balance uppercase min-[370px]:max-md:pr-[25%]">
            ¿Quién reparte el dinero?
          </h1>
          <p className="mt-3 max-w-2xl text-pretty text-muted sm:text-lg">
            Compara cuánto concede cada organismo y descubre quién recibe las ayudas. Cada ficha identifica una administración, un departamento y un órgano.
          </p>
          <form action="/organismos" role="search" aria-label="Organismos" className="mt-5 flex max-w-2xl gap-2 sm:gap-3">
            <label htmlFor="authority-search" className="relative min-w-0 flex-1">
              <span className="sr-only">Buscar organismo</span>
              <Search aria-hidden size={19} className="absolute top-1/2 left-4 hidden -translate-y-1/2 text-muted sm:block" />
              <Input id="authority-search" type="search" name="q" key={data.q} defaultValue={data.q} maxLength={150}
                className="h-full min-h-12 border-ink text-base sm:pl-11" placeholder="Nombre o siglas" />
            </label>
            <Button type="submit" size="lg" className="max-[365px]:w-auto">Buscar</Button>
          </form>
        </div>
      </header>
      <section id="resultados" className="mt-10">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-extrabold tracking-tight wrap-anywhere sm:text-3xl">
            {formatNumber(data.total)} {data.total === 1 ? "organismo" : "organismos"}
            {data.q && <span className="text-muted"> para «{data.q}»</span>}
          </h2>
          {data.q && <Link href="/organismos" className="section-link"><X size={16} aria-hidden /> Borrar búsqueda</Link>}
          {data.total > 0 && (
            <p className="flex items-center gap-2 text-sm text-muted">
              <ArrowDownWideNarrow size={17} aria-hidden /> De mayor a menor importe en subvenciones
            </p>
          )}
        </div>
        {data.total ? (
          <>
            <div aria-hidden className={`hidden items-center gap-5 rounded-t-lg bg-ink px-3 py-3 text-right text-sm font-bold text-paper lg:grid ${columns}`}>
              <span className="text-left">N.º</span><span className="text-left">Organismo</span>
              <span>Convocatorias</span><span>Beneficiarios</span><span>Subvenciones</span>
            </div>
            <ol start={data.offset + 1} className="divide-y divide-line border-y border-ink lg:border-t-0">
              {data.rows.map((row, index) => (
                <DirectoryRow key={row.key} row={row} rank={data.offset + index + 1} maxCash={data.maxCash} />
              ))}
            </ol>
            <AuthorityPager {...data} href={href} label="Paginación de organismos" />
          </>
        ) : <EmptyState>Prueba con una parte del nombre, las siglas del órgano o su administración.</EmptyState>}
      </section>
    </>
  );
}
