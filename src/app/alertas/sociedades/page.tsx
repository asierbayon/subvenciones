import Link from "@/components/result-link";
import { IndicatorIntro, IndicatorUnavailable, type MethodologyItem } from "@/components/alert-banner";
import { AlertFilterForm, AlertPager, AlertViews } from "@/components/alert-filters";
import {
  AlertCard,
  AlertDisclosure,
  AlertEvidenceList,
  AlertFactStrip,
  AlertMetaRow,
  AlertResultsBar,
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
    label: "Capital y antigüedad",
    text: "Comparamos ayudas con un capital de hasta 3.100 €. Buscamos ayudas de al menos diez veces el capital o concedidas en los primeros 365 días de vida de la empresa.",
  },
  {
    label: "Vehículos de proyecto",
    text: "Algunas empresas se crean para ejecutar un proyecto. Puedes incluir los casos de capital que apartamos por su relación con el IDAE o con incentivos regionales.",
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
  if (!SOCIEDAD_REGLAS.some(item => item.value === filters.tipo)) filters.tipo = "";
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
        {filters.tipo === "importe_capital" ? "Una de las ayudas equivale al menos a diez veces el capital social publicado. El total de la ficha puede incluir varias ayudas."
          : filters.tipo === "nueva_capital" ? "La sociedad recibió ayudas en sus primeros 365 días de vida y tenía un capital social de hasta 3.100 €."
          : filters.tipo === "nueva_disuelta" ? "La empresa recibió una ayuda durante su primer año y el Registro publicó su cierre en los 730 días siguientes a la ayuda."
          : filters.tipo === "disuelta_pronto" ? "El Registro publicó el cierre de la empresa en los 540 días siguientes a una ayuda de al menos 10.000 €."
          : "Cada ficha compara una ayuda con el capital de la empresa o con las fechas de constitución y cierre publicadas en el Registro Mercantil."}
      </IndicatorIntro>
      <AlertViews action="/alertas/sociedades" label="Motivo de la comparación" filters={filters}
        tipos={SOCIEDAD_REGLAS} all="Todos" extra={includeVehicles ? { vehiculos: "1" } : undefined} />
      <Link href={includeVehicles ? mainTabHref : vehiclesTabHref} className={`mb-4 inline-block text-sm ${alertLinkClass}`}>
        {includeVehicles ? "Excluir posibles empresas de proyecto" : "Incluir posibles empresas de proyecto"}
      </Link>
      <AlertFilterForm
        key={filters.tipo}
        action="/alertas/sociedades"
        filters={filters}
        ccaa={loaded.ccaa}
        anios={loaded.anios}
        organismos={loaded.organismos}
        hiddenFields={includeVehicles ? { vehiculos: "1", tipo: filters.tipo } : { tipo: filters.tipo }}
        clearHref={`/alertas/sociedades?tipo=${filters.tipo}&vehiculos=${includeVehicles ? "1" : "0"}`}
      />
      <AlertResultsBar
        singular="comparación"
        plural="comparaciones"
        total={loaded.total}
        shown={loaded.alerts.length}
        page={filters.page}
        pageSize={loaded.pageSize}
      />
      {loaded.alerts.length === 0 ? (
        <EmptyState title="Sin sociedades que coincidan">
          Prueba con otro año o cambia el criterio de comparación.
        </EmptyState>
      ) : (
        <ol className="grid gap-4">
          {loaded.alerts.map((alert) => {
            const ratioLabel = ratioText(alert.ratio);
            const amount = alert.capital && alert.ratio ? alert.capital * alert.ratio : null;
            const cited = amount ? alert.items.find(item =>
              Math.abs(item.importe - amount) < 0.005 && (!alert.fechaConstitucion || alert.dias === null ||
                Date.parse(item.fecha) - Date.parse(alert.fechaConstitucion) === alert.dias * 86_400_000)
            ) : null;
            const first = alert.items[0];

            const facts: AlertFactItem[] = [
              { label: "Constitución", value: alert.fechaConstitucion ? formatDate(alert.fechaConstitucion) : "Sin fecha" },
              { label: alert.items.length === 1 ? "Fecha de la ayuda" : "Primera ayuda del grupo", value: formatDate(first?.fecha) },
              ...(alert.fechaDisolucion
                ? [{ label: "Cierre publicado", value: formatDate(alert.fechaDisolucion), highlight: true }]
                : alert.capital !== null ? [{ label: "Capital social", value: formatEuro(alert.capital) }] : []),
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
                        alert.anio > 0 && `Primera ayuda del grupo en ${alert.anio}`,
                      ]}
                    />
                  }
                  metric={formatEuro(alert.importe)}
                  metricLabel={alert.items.length === 1 ? "Importe de la ayuda" : `Total de ${formatNumber(alert.items.length)} ayudas del grupo`}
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
                  {amount && ratioLabel ? (
                    <AlertFactStrip columns={3} items={[
                      { label: "Capital social publicado", value: formatEuro(alert.capital) },
                      { label: "Ayuda comparada", value: cited
                        ? <Link className={alertLinkClass} href={`/concesiones/${cited.concesionId}`}>{formatEuro(cited.importe)}</Link>
                        : formatEuro(amount), hint: cited ? formatDate(cited.fecha) : undefined },
                      { label: "Esta ayuda equivale a", value: ratioLabel, highlight: true },
                    ]} />
                  ) : <AlertFactStrip columns={3} items={facts} />}
                  {alert.dias !== null && alert.dias >= 0 && (
                    <p className="mt-2 text-sm text-muted">
                      {alert.regla === "disuelta_pronto"
                        ? `Transcurrieron ${formatNumber(alert.dias)} días entre la última ayuda del grupo y el cierre publicado.`
                        : `La empresa tenía ${formatNumber(alert.dias)} días cuando recibió la ayuda de referencia.`}
                      {amount && alert.fechaConstitucion ? ` Se constituyó el ${formatDate(alert.fechaConstitucion)}.` : ""}
                    </p>
                  )}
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
