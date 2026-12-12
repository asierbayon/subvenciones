import Link from "next/link";
import { IndicatorIntro, IndicatorUnavailable, type MethodologyItem } from "@/components/alert-banner";
import { AlertFilterForm, AlertPager } from "@/components/alert-filters";
import {
  AlertCard,
  AlertDisclosure,
  AlertEvidenceList,
  AlertFactStrip,
  AlertMetaRow,
  AlertResultsBar,
  AlertTabs,
  alertLinkClass,
  type AlertFactItem,
} from "@/components/alert-ui";
import { ExternalLink } from "@/components/facts";
import { EmptyState, SetupNeeded } from "@/components/setup-needed";
import { Badge } from "@/components/ui/badge";
import { alertQuery } from "@/lib/alerts";
import { DatabaseMissingError, guard } from "@/lib/db";
import { formatDate, formatEuro, formatNumber } from "@/lib/format";
import {
  confianzaLabel,
  listSociedades,
  parseAlertFilters,
  reglaLabel,
  SOCIEDAD_REGLAS,
  type AlertSearch,
} from "@/lib/registro";

export const metadata = { title: "Sociedades" };

const METHODOLOGY: MethodologyItem[] = [
  {
    label: "Reglas BORME (2016–2023)",
    text: "Subvención dineraria ≥ 10.000 € a sociedad recién constituida con capital ≤ 3.100 €, disuelta poco después o cuya ayuda supera 10× su capital.",
  },
  {
    label: "Vehículos de proyecto",
    text: "En convocatorias de IDAE e incentivos regionales es habitual crear una sociedad vehículo con capital mínimo; se incluyen al activar vehículos de proyecto.",
  },
  {
    label: "Cruce por nombre",
    text: "El BORME rara vez publica el NIF, así que el emparejamiento se hace por denominación normalizada e indica si la confianza es alta o media.",
  },
];

const ratioText = (ratio: number | null) => {
  if (ratio === null || ratio <= 0) {
    return null;
  }
  return `${ratio.toLocaleString("es-ES", { maximumFractionDigits: ratio >= 10 ? 0 : 1 })} veces el capital`;
};

const SociedadesPage = async ({ searchParams }: { searchParams: Promise<AlertSearch> }) => {
  const raw = await searchParams;
  const filters = parseAlertFilters(raw);
  const vehiculos = raw.vehiculos;
  const includeVehicles = vehiculos === "1" || (Array.isArray(vehiculos) && vehiculos[0] === "1");
  const loaded = await guard(async () => {
    try {
      return await listSociedades(filters, includeVehicles);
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
      <IndicatorUnavailable id="sociedades">
        <p>
          El índice de concesiones está, pero todavía no se ha cruzado con el BORME. En la raíz del proyecto:{" "}
          <code>python3 pipeline/borme.py run</code>. El paso es opcional: el índice base se construye sin él.
        </p>
      </IndicatorUnavailable>
    );
  }

  const baseQuery = alertQuery(filters, { page: 1 });
  const mainTabHref = `/alertas/sociedades${baseQuery}`;
  const vehiclesTabHref = baseQuery
    ? `/alertas/sociedades${baseQuery}&vehiculos=1`
    : "/alertas/sociedades?vehiculos=1";

  return (
    <>
      <IndicatorIntro
        id="sociedades"
        methodology={METHODOLOGY}
        note="El capital social no indica cuánto factura la empresa ni cuánto vale."
      >
        Comparamos las ayudas con el capital social. También mostramos empresas recién creadas o que cerraron poco después.
      </IndicatorIntro>
      <AlertTabs
        label="Incluir empresas de proyecto"
        items={[
          { href: mainTabHref, label: "Vista general", active: !includeVehicles },
          { href: vehiclesTabHref, label: "Incluir empresas de proyecto", active: includeVehicles },
        ]}
      />
      <AlertFilterForm
        action="/alertas/sociedades"
        filters={filters}
        ccaa={loaded.ccaa}
        anios={loaded.anios}
        organismos={loaded.organismos}
        tipos={SOCIEDAD_REGLAS}
        hiddenFields={includeVehicles ? { vehiculos: "1" } : undefined}
        clearHref={includeVehicles ? "/alertas/sociedades?vehiculos=1" : "/alertas/sociedades"}
      />
      <AlertResultsBar
        total={loaded.total}
        shown={loaded.alerts.length}
        page={filters.page}
        pageSize={loaded.pageSize}
      />
      {loaded.alerts.length === 0 ? (
        <EmptyState>No hay resultados con estos filtros.</EmptyState>
      ) : (
        <ol className="grid gap-4">
          {loaded.alerts.map((alert) => {
            const ratioLabel = ratioText(alert.ratio);
            const facts: AlertFactItem[] = [
              {
                label: "Capital social",
                value: alert.capital !== null ? formatEuro(alert.capital) : "—",
                hint: ratioLabel ? `Una ayuda equivale a ${ratioLabel}` : undefined,
              },
              {
                label: "Constitución",
                value: alert.fechaConstitucion ? formatDate(alert.fechaConstitucion) : "—",
              },
              {
                label: alert.fechaDisolucion ? "Cierre publicado" : "Días hasta la ayuda",
                value: alert.fechaDisolucion
                  ? formatDate(alert.fechaDisolucion)
                  : alert.dias !== null
                    ? formatNumber(alert.dias)
                    : "—",
                highlight: Boolean(alert.fechaDisolucion),
              },
            ];

            return (
              <li key={alert.id}>
                <AlertCard
                  tone="terra"
                  badges={
                    <>
                      <Badge tone="terra">{reglaLabel(alert.regla)}</Badge>
                      <Badge tone={alert.confianza === "alta" ? "accent" : "neutral"}>
                        {confianzaLabel(alert.confianza)} en el nombre
                      </Badge>
                    </>
                  }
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
                      items={[
                        alert.organismo,
                        alert.ccaa,
                        <span key="nif" className="font-mono">{alert.nif}</span>,
                        alert.anio || "sin año",
                      ]}
                    />
                  }
                  metric={formatEuro(alert.importe)}
                  metricLabel="Total de ayudas"
                  footer={
                    <>
                      {alert.fuenteUrl ? (
                        <div className="text-xs">
                          <ExternalLink href={alert.fuenteUrl}>Ver anuncio del Registro Mercantil</ExternalLink>
                        </div>
                      ) : null}
                      {alert.items.length > 0 ? (
                        <AlertDisclosure label="Ver ayudas de ejemplo" count={Math.min(12, alert.items.length)}>
                          <AlertEvidenceList
                            items={alert.items.slice(0, 12).map((item) => ({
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
                        <p className="text-sm leading-relaxed text-muted">{alert.motivo}</p>
                      </AlertDisclosure>
                    </>
                  }
                >
                  <AlertFactStrip columns={3} items={facts} />
                </AlertCard>
              </li>
            );
          })}
        </ol>
      )}
      <AlertPager
        path="/alertas/sociedades"
        filters={filters}
        total={loaded.total}
        pageSize={loaded.pageSize}
        extraParams={includeVehicles ? { vehiculos: "1" } : undefined}
      />
    </>
  );
};

export default SociedadesPage;
