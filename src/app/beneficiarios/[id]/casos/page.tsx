import Link from "next/link";
import { notFound } from "next/navigation";
import { PageIntro, SetupNeeded } from "@/components/setup-needed";
import { listBeneficiaryCases } from "@/lib/cases";
import { getBeneficiario } from "@/lib/queries";
import { guard } from "@/lib/db";
import { parseRecordId } from "@/lib/record-id";
import { parsePageNumber } from "@/lib/page-number";
import { formatDate, formatEuro, formatNumber } from "@/lib/format";

export const metadata = { title: "Casos del beneficiario" };

const Page = async ({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>}) => {
  const id = parseRecordId((await params).id);
  if (id === null) notFound();
  const raw=(await searchParams).page;const page=parsePageNumber(Array.isArray(raw)?raw[0] ?? "":raw ?? "");
  const loaded=await guard(async () => ({beneficiary:await getBeneficiario(id),cases:await listBeneficiaryCases(id,page)}));
  if (loaded === "missing") return <SetupNeeded />;
  if (!loaded.beneficiary) notFound();
  if (!loaded.cases) return <PageIntro eyebrow="Casos" title="Proyección pendiente"><p>Los casos deben actualizarse antes de consultarlos.</p></PageIntro>;
  const {cases}=loaded;
  return <><PageIntro eyebrow="Casos del beneficiario" title={loaded.beneficiary.beneficiario.nombre}><p>{formatNumber(cases.total)} casos con patrones observados y fuentes relacionadas.</p></PageIntro>
    <ol className="grid gap-2">{cases.rows.map((row) => <li key={row.key} className="rounded-lg border border-line p-4 text-sm">
      <Link className="font-medium text-accent underline" href={`/alertas/casos/${row.key}`}>{row.authority}</Link> · {formatDate(row.date)} – {formatDate(row.endDate)} · {row.kind === 'procurement_lead' ? 'Títulos de expedientes por verificar' : row.kind === 'single_bidder' ? 'Ofertas frente a pares por verificar' : row.kind === 'procurement_cpv' ? <>{formatEuro(row.amount)} adjudicado sin IVA</> : <>{formatEuro(row.amount)} · {row.kind === "minor" ? "contratos (base no verificada)" : `${formatNumber(row.grantCount)} concesiones`}</>}
    </li>)}</ol>
    <nav className="mt-5 flex gap-4 text-sm" aria-label="Paginación de casos del beneficiario">{cases.page>1 ? <Link className="text-accent underline" href={`/beneficiarios/${id}/casos?page=${cases.page-1}`}>Anterior</Link> : null}{cases.page<cases.pages ? <Link className="text-accent underline" href={`/beneficiarios/${id}/casos?page=${cases.page+1}`}>Siguiente</Link> : null}</nav>
  </>;
};
export default Page;
