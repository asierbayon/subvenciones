import Link from "next/link";
import { IndicatorIntro, IndicatorUnavailable, type MethodologyItem } from "@/components/alert-banner";
import { AlertFilterForm, AlertPager } from "@/components/alert-filters";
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
import { formatDate, formatEuro, formatNumber } from "@/lib/format";

export const metadata = { title: "Patrones de importes" };

const METHODOLOGY: MethodologyItem[] = [
  { label: "Referencia numérica", text: "Importes de 180.000–200.000 € en 90 días, o sumas de 190.000–200.000 € en 180 días. Son bandas exploratorias, no un límite legal acreditado." },
  { label: "Alcance", text: "Se agrupan concesiones de la misma convocatoria y organismo. Las tablas antiguas pueden excluir entidades públicas, universidades o grupos numerosos; hay que reconstruirlas para ampliar la cobertura." },
  { label: "Límites", text: "Sin conocer el régimen de la convocatoria y las reglas de acumulación no se puede concluir que sea de minimis ni que exista fraccionamiento." },
];

const FraccionamientoPage = async ({ searchParams }: { searchParams: Promise<AlertSearch> }) => {
  const filters = parseAlertFilters(await searchParams);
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
        note="Usamos esa cifra para comparar importes. Por sí sola no demuestra que se haya dividido una ayuda."
      >
        Un mismo beneficiario recibe varias ayudas de una convocatoria. Cada ayuda o la suma de varias se acerca a 200.000 €.
      </IndicatorIntro>
      <AlertFilterForm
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
            const average = alert.importeSuma / alert.n;

            return (
              <li key={alert.id}>
                <AlertCard
                  tone="terra"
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
                  metric={formatEuro(sum ? alert.importeSuma : average)}
                  metricLabel={sum ? "Suma de las ayudas" : "Media por ayuda"}
                  footer={
                    <>
                      {alert.items.length > 0 ? (
                        <AlertDisclosure label="Ver ayudas" count={alert.items.length}>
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
                    <strong>{formatNumber(alert.n)} ayudas</strong>{" "}
                    {sameDay ? `el ${formatDate(alert.fechaInicio)}` : `del ${formatDate(alert.fechaInicio)} al ${formatDate(alert.fechaFin)}`}.
                    {" "}{sum
                      ? `Juntas se acercan a ${formatEuro(alert.umbral)}.`
                      : `Cada una se acerca a ${formatEuro(alert.umbral)}. En total suman ${formatEuro(alert.importeSuma)}.`}
                  </p>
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
