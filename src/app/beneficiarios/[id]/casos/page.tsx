import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BeneficiaryCaseList } from "@/components/beneficiary-cases";
import { PageIntro, SetupNeeded } from "@/components/setup-needed";
import { StatusScreen } from "@/components/status-screen";
import { Button } from "@/components/ui/button";
import { listBeneficiaryCases } from "@/lib/cases";
import { getBeneficiario } from "@/lib/queries";
import { guard } from "@/lib/db";
import { parseRecordId } from "@/lib/record-id";
import { parsePageNumber } from "@/lib/page-number";
import { formatNumber } from "@/lib/format";

export const metadata = {
  title: "Casos del beneficiario",
  description: "Consulta las pistas de investigación y sus fuentes. Los patrones observados no demuestran una irregularidad.",
  robots: { index: false, follow: true },
};

const Page = async ({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) => {
  const id = parseRecordId((await params).id);
  if (id === null) notFound();
  const raw = (await searchParams).page;
  const page = parsePageNumber(Array.isArray(raw) ? raw[0] ?? "" : raw ?? "");
  const loaded = await guard(async () => ({
    beneficiary: await getBeneficiario(id),
    cases: await listBeneficiaryCases(id, page),
  }));
  if (loaded === "missing") return <SetupNeeded />;
  if (!loaded.beneficiary) notFound();

  const { cases } = loaded;
  const path = `/beneficiarios/${id}`;
  if (!cases) return (
    <StatusScreen
      illustration="archive"
      eyebrow="Casos del beneficiario"
      title="Casos pendientes de actualización"
      actions={<Button asChild size="lg"><Link href={path}>Volver a la ficha</Link></Button>}
    >
      Mientras se actualizan los casos, puedes consultar la ficha de{" "}
      <span className="wrap-anywhere">{loaded.beneficiary.beneficiario.nombre}</span>.
    </StatusScreen>
  );
  return (
    <>
      <Link href={path} className="section-link mb-5 text-accent">
        <ArrowLeft size={16} aria-hidden /> Volver a la ficha
      </Link>
      <PageIntro eyebrow="Casos del beneficiario" title={loaded.beneficiary.beneficiario.nombre}>
        <p>{formatNumber(cases.total)} {cases.total === 1 ? "caso" : "casos"} con patrones observados y fuentes relacionadas. Una alerta no demuestra una irregularidad.</p>
      </PageIntro>
      <BeneficiaryCaseList rows={cases.rows} />
      {cases.pages > 1 && (
        <nav className="mt-5 flex flex-wrap items-center justify-between gap-4 text-sm" aria-label="Paginación de casos del beneficiario">
          {cases.page > 1 && (
            <Link className="section-link" href={`${path}/casos?page=${cases.page - 1}`}><ArrowLeft size={16} aria-hidden /> Anterior</Link>
          )}
          <span className="text-muted">Página {formatNumber(cases.page)} de {formatNumber(cases.pages)}</span>
          {cases.page < cases.pages && (
            <Link className="section-link" href={`${path}/casos?page=${cases.page + 1}`}>Siguiente <ArrowRight size={16} aria-hidden /></Link>
          )}
        </nav>
      )}
    </>
  );
};

export default Page;
