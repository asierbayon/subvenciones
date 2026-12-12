import Link from "@/components/result-link";
import { StatusScreen } from "@/components/status-screen";
import { EmptyState, PageIntro, SetupNeeded } from "@/components/setup-needed";
import { guard } from "@/lib/db";
import { recentOfficialGrants } from "@/lib/official-sources";
import type { SearchParams } from "@/lib/params";
import { parsePageNumber } from "@/lib/page-number";
import { InstrumentBadge } from "@/components/instrument-badge";
import { formatDate, formatEuro, formatNumber } from "@/lib/format";
import { listingMetadata } from "@/lib/seo";

export function generateMetadata({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return listingMetadata(
    "/fuentes/concesiones",
    "Concesiones recientes de la BDNS",
    "Consulta una muestra de ayudas recientes a entidades jurídicas y compara sus fechas, importes y beneficiarios con los del archivo histórico.",
    searchParams,
  );
}

const labels: Record<string,string> = {matched:"Coincide en campos",changed:"Campos cambiados",identity_conflict:"Identidad en conflicto",insufficient:"Identidad por comprobar",not_in_history:"ID ausente del histórico",unavailable:"Enlace sin calcular"};
const Page = async ({searchParams}:{searchParams:Promise<Record<string,string | string[] | undefined>>}) => {
  const raw=(await searchParams).page;const page=parsePageNumber(Array.isArray(raw)?raw[0] ?? "":raw ?? "");
  const data=await guard(() => recentOfficialGrants(page));
  if (data === "missing") return <SetupNeeded />;
  if (!data) return (
    <StatusScreen
      illustration="archive"
      eyebrow="BDNS reciente"
      title="Aún no hay una página consultada"
      actions={<Link href="/fuentes" className="section-link">Ver el estado de las fuentes →</Link>}
    >
      La cobertura estará disponible cuando se recupere una página oficial.
    </StatusScreen>
  );
  return <>
    <PageIntro eyebrow="BDNS reciente" title="Concesiones de la página consultada"><p>Consulta realizada el {data.at}. Son registros recientes separados del volcado histórico; los importes son concesiones, no pagos acreditados.</p></PageIntro>
    <p className="rounded-xl border border-line bg-subtle p-4 text-sm text-muted">El servicio declaró {formatNumber(Number(data.coverage.reported_total ?? 0))} registros para esa búsqueda. Se muestran {formatNumber(data.total)} registros con identificador de entidad jurídica válido de una sola página, no una serie completa. La equivalencia de espacios de ID sigue pendiente de comprobación oficial.</p>
    {data.rows.length === 0 && (
      <div className="mt-5">
        <EmptyState title="Sin concesiones en esta página" action={<Link href="/concesiones">Consultar el histórico</Link>}>
          No encontramos registros con un identificador válido de entidad jurídica.
        </EmptyState>
      </div>
    )}
    <ol className="mt-5 grid gap-3">{data.rows.map((row) => <li key={row.id} className="rounded-xl border border-line bg-elev p-4 text-sm">
      <p className="font-semibold">{row.name}</p>
      <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-muted">
        <span>ID {row.id}</span>
        <span aria-hidden="true">·</span>
        <span>convocatoria BDNS {row.callNumber}</span>
        <span aria-hidden="true">·</span>
        <span>concesión {formatDate(row.date)}</span>
        <span aria-hidden="true">·</span>
        <span>registro {formatDate(row.registered)}</span>
        <span aria-hidden="true">·</span>
        {row.instrument ? <InstrumentBadge value={row.instrument} /> : <span>Instrumento no indicado</span>}
        <span aria-hidden="true">·</span>
        <span className="tabular-nums">importe nominal {formatEuro(row.amount)}</span>
      </p>
      <p className="mt-1 text-xs text-muted">{labels[row.status] ?? row.status}: {row.reason}</p>
      {row.status !== "not_in_history" && row.status !== "unavailable" ? <Link href={`/concesiones/${row.id}`} className="text-accent underline">Ver ID histórico para comparar</Link> : null}
    </li>)}</ol>
    <nav className="mt-5 flex gap-4 text-sm" aria-label="Paginación de concesiones recientes">{data.page>1 ? <Link href={`/fuentes/concesiones?page=${data.page-1}`} className="text-accent underline">Anterior</Link> : null}{data.page<data.pages ? <Link href={`/fuentes/concesiones?page=${data.page+1}`} className="text-accent underline">Siguiente</Link> : null}</nav>
  </>;
};
export default Page;
