import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { IndicatorIntro, IndicatorUnavailable, type MethodologyItem } from "@/components/alert-banner";
import { AlertFilterForm, AlertPager, AlertViews } from "@/components/alert-filters";
import {
  AlertCard,
  AlertDisclosure,
  AlertEvidenceList,
  AlertMetaRow,
  AlertResultsBar,
  alertLinkClass,
} from "@/components/alert-ui";
import { EmptyState, SetupNeeded } from "@/components/setup-needed";
import { DatabaseMissingError, guard } from "@/lib/db";
import { listFraccionamiento, parseAlertFilters, type AlertSearch } from "@/lib/alerts";
import { formatDate, formatEuro, formatEuroExact, formatNumber } from "@/lib/format";

export const metadata = { title: "Patrones de importes" };

const TIPOS = [
  { value: "banda", label: "Cada ayuda por separado" },
  { value: "suma", label: "La suma de las ayudas" },
];

const METHODOLOGY: MethodologyItem[] = [
  { label: "Cada ayuda", text: "Al menos dos ayudas de 180.000 € o más, cada una por debajo de 200.000 €, en un máximo de 90 días." },
  { label: "La suma", text: "Al menos dos ayudas de 50.000 € o más en un máximo de 180 días. Juntas alcanzan 190.000 € sin llegar a 200.000 €." },
  { label: "Qué revisar", text: "Consulta la convocatoria y el objeto de cada concesión. Un mismo beneficiario puede tener varios proyectos." },
];

const FraccionamientoPage = async ({ searchParams }: { searchParams: Promise<AlertSearch> }) => {
  const filters = parseAlertFilters(await searchParams);
  if (!TIPOS.some(item => item.value === filters.tipo)) filters.tipo = "";
  const loaded = await guard(async () => {
    try {
      return await listFraccionamiento(filters);
    } catch (error) {
      if (error instanceof DatabaseMissingError) {
        throw error;
      }
      const message = error instanceof Error ? error.message : "";
      if (message.includes("no such table")) {
        return null;
      }
      throw error;
    }
  });
  if (loaded === "missing") {
    return <SetupNeeded />;
  }
  if (!loaded) {
    return (
      <IndicatorUnavailable id="fraccionamiento">
        <p>
          El índice de concesiones está, pero todavía no se ha generado la tabla de alertas. En la raíz del proyecto:{" "}
          <code>python3 pipeline/alerts.py fraccionamiento</code>.
        </p>
      </IndicatorUnavailable>
    );
  }

  return (
    <>
      <IndicatorIntro
        id="fraccionamiento"
        methodology={METHODOLOGY}
        note="Los 200.000 € son una referencia para comparar. La proximidad a esa cifra no demuestra que se haya dividido una ayuda."
      >
        Cada grupo reúne ayudas de la misma convocatoria para un solo beneficiario.{" "}
        {filters.tipo === "suma" ? "Juntas suman entre 190.000 € y menos de 200.000 €."
          : filters.tipo === "banda" ? "Cada ayuda alcanza los 180.000 € sin llegar a 200.000 €."
            : "En unos grupos se acerca a 200.000 € cada ayuda. En otros, se acerca la suma."}
      </IndicatorIntro>
      <AlertViews action="/alertas/fraccionamiento" label="Qué se acerca a 200.000 €" filters={filters} tipos={TIPOS} />
      <AlertFilterForm
        key={filters.tipo}
        hiddenFields={{ tipo: filters.tipo }}
        clearHref={filters.tipo ? `/alertas/fraccionamiento?tipo=${filters.tipo}` : undefined}
        action="/alertas/fraccionamiento"
        filters={filters}
        ccaa={loaded.ccaa}
        anios={loaded.anios}
        organismos={loaded.organismos}
      />
      <AlertResultsBar
        total={loaded.total}
        singular="grupo de ayudas"
        plural="grupos de ayudas"
        shown={loaded.alerts.length}
        page={filters.page}
        pageSize={loaded.pageSize}
      />
      {loaded.alerts.length === 0 ? (
        <EmptyState>No hay resultados con estos filtros.</EmptyState>
      ) : (
        <ol className="grid gap-4">
          {loaded.alerts.map((alert) => {
            const sameDay = alert.fechaInicio === alert.fechaFin;
            const sum = alert.regla === "suma";
            const call = alert.items[0]?.codigoBdns;

            return (
              <li key={alert.id}>
                <AlertCard
                  tone="terra"
                  badges={<Badge tone="terra">{sum ? "La suma se acerca a 200.000 €" : "Cada ayuda se acerca a 200.000 €"}</Badge>}
                  title={
                    alert.beneficiarioId ? (
                      <Link href={`/beneficiarios/${alert.beneficiarioId}`} className={alertLinkClass}>
                        {alert.nombre}
                      </Link>
                    ) : (
                      alert.nombre
                    )
                  }
                  subtitle={
                    <AlertMetaRow
                      items={[alert.organismo, alert.ccaa, <span key="nif" className="font-mono">{alert.nif}</span>]}
                    />
                  }
                  metric={formatEuroExact(alert.importeSuma)}
                  metricLabel={`Total de las ${formatNumber(alert.n)} ayudas`}
                  footer={
                    <>
                      {call && <Link href={`/convocatorias/${encodeURIComponent(call)}`} prefetch={false} className={`text-sm ${alertLinkClass}`}>Ver convocatoria {call}</Link>}
                      {alert.items.length > 0 ? (
                        <AlertDisclosure label="Ver fechas y expedientes" count={alert.items.length}>
                          <AlertEvidenceList
                            items={alert.items.map((item) => ({
                              key: String(item.concesionId),
                              amount: item.importe,
                              date: item.fecha,
                              title: item.titulo,
                              href: `/concesiones/${item.concesionId}`,
                            }))}
                          />
                        </AlertDisclosure>
                      ) : null}
                      <AlertDisclosure label="Por qué aparece aquí">
                        <p className="text-sm leading-relaxed text-muted">
                          {alert.motivo} Puntuación descriptiva de {Math.round(alert.puntuacion)} sobre 100.
                          {alert.medianaOrganismo > 0 && ` El 75 % de las ayudas a privados de este organismo no supera los ${formatEuro(alert.medianaOrganismo)}.`}
                        </p>
                      </AlertDisclosure>
                    </>
                  }
                >
                  <p className="text-sm leading-relaxed">
                    {sameDay ? `Concedidas el ${formatDate(alert.fechaInicio)}` : `Del ${formatDate(alert.fechaInicio)} al ${formatDate(alert.fechaFin)}`}
                    {sum && ` · La suma queda a ${formatEuroExact(alert.umbral - alert.importeSuma)} de los ${formatEuro(alert.umbral)}.`}
                  </p>
                  <ul aria-label="Importes individuales" className="mt-2 flex flex-wrap gap-2">
                    {alert.items.slice(0, 10).map((item) => (
                      <li key={item.concesionId}>
                        <Link prefetch={false} className="inline-block rounded-md bg-subtle px-2 py-1.5 text-sm font-semibold text-accent tabular-nums hover:underline" href={`/concesiones/${item.concesionId}`}>
                          {formatEuroExact(item.importe)}
                        </Link>
                      </li>
                    ))}
                    {alert.items.length > 10 && <li className="self-center text-sm">y {formatNumber(alert.items.length - 10)} más</li>}
                  </ul>
                </AlertCard>
              </li>
            );
          })}
        </ol>
      )}
      <AlertPager path="/alertas/fraccionamiento" filters={filters} total={loaded.total} pageSize={loaded.pageSize} />
    </>
  );
};

export default FraccionamientoPage;
