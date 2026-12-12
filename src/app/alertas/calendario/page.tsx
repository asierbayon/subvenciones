import Link from "next/link";
import { IndicatorIntro, IndicatorUnavailable, type MethodologyItem } from "@/components/alert-banner";
import { AlertFilterForm, AlertPager } from "@/components/alert-filters";
import {
  AlertCard,
  AlertDisclosure,
  AlertMetaRow,
  AlertResultsBar,
  alertLinkClass,
} from "@/components/alert-ui";
import { EmptyState, SetupNeeded } from "@/components/setup-needed";
import { Badge } from "@/components/ui/badge";
import { listCalendario, parseAlertFilters, type AlertSearch } from "@/lib/alerts";
import { DatabaseMissingError, guard } from "@/lib/db";
import { formatDate, formatEuro, formatNumber } from "@/lib/format";

export const metadata = { title: "Calendario de concesiones" };

const TIPOS = [
  { value: "elecciones", label: "Antes de elecciones" },
  { value: "diciembre", label: "Diciembre" },
  { value: "gobierno", label: "Tras un cambio de gobierno" },
  { value: "reemplazo", label: "Relevo de beneficiarios" },
];

const METHODOLOGY: MethodologyItem[] = [
  {
    label: "Elecciones y gobierno",
    text: "Compara los 45 días previos a una elección (o posteriores a un cambio de gobierno) con los 45 días anteriores, exigiendo al menos el doble de concesiones.",
  },
  {
    label: "Cambio de beneficiarios",
    text: "De todos los beneficiarios de dos años consecutivos, menos del 30 % recibió ayudas en ambos. Se exige un mínimo de 15 beneficiarios cada año.",
  },
  {
    label: "Diciembre (oculto por defecto)",
    text: "Elige «Diciembre» en los filtros para ver cuándo se triplica la media de los demás meses con ayudas.",
  },
];

const tipoLabel = (tipo: string) => TIPOS.find((item) => item.value === tipo)?.label ?? tipo;

const overlapLabel = (ratio: number) => {
  if (ratio > 0 && ratio < 0.01) return "Menos del 1 %";
  return ratio.toLocaleString("es-ES", { style: "percent", maximumFractionDigits: 1 });
};

const concesionesHref = (organismo: string, desde: string, hasta: string) => {
  const params = new URLSearchParams();
  params.set("organismo", organismo);
  if (desde) {
    params.set("desde", desde);
  }
  if (hasta) {
    params.set("hasta", hasta);
  }
  return `/concesiones?${params.toString()}`;
};

const CalendarioPage = async ({ searchParams }: { searchParams: Promise<AlertSearch> }) => {
  const filters = parseAlertFilters(await searchParams);
  const loaded = await guard(async () => {
    try {
      return await listCalendario(filters);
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
      <IndicatorUnavailable id="calendario">
        <p>
          Ejecuta <code>python3 pipeline/alerts.py calendario</code>.
        </p>
      </IndicatorUnavailable>
    );
  }

  return (
    <>
      <IndicatorIntro
        id="calendario"
        methodology={METHODOLOGY}
        note="Los plazos de tramitación o el cierre del presupuesto pueden explicar un aumento."
      >
        {filters.tipo === "diciembre"
          ? "Estos organismos concedieron en diciembre al menos el triple de ayudas que en un mes habitual de ese año."
          : "Buscamos aumentos de ayudas cerca de elecciones o cambios de gobierno y años en los que pocos beneficiarios repiten."}
      </IndicatorIntro>
      <AlertFilterForm
        action="/alertas/calendario"
        filters={filters}
        ccaa={loaded.ccaa}
        anios={loaded.anios}
        organismos={loaded.organismos}
        tipos={TIPOS}
      />
      <AlertResultsBar
        total={loaded.total}
        shown={loaded.rows.length}
        page={filters.page}
        pageSize={loaded.pageSize}
        singular="episodio"
        plural="episodios"
      />
      {loaded.rows.length === 0 ? (
        <EmptyState>Ningún indicador de calendario con estos filtros.</EmptyState>
      ) : (
        <ol className="grid gap-4">
          {loaded.rows.map((row) => {
            const isReemplazo = row.tipo === "reemplazo";
            const reference = row.referencia.toLocaleString("es-ES", { maximumFractionDigits: 1 });

            return (
              <li key={row.id}>
                <AlertCard
                  tone={row.tipo === "diciembre" ? "accent" : "terra"}
                  badges={
                    <>
                      <Badge tone={row.tipo === "diciembre" ? "neutral" : "terra"}>{tipoLabel(row.tipo)}</Badge>
                      {!isReemplazo && row.tipo !== "diciembre" && <Badge>{row.anio}</Badge>}
                    </>
                  }
                  title={row.organismo}
                  subtitle={
                    <AlertMetaRow items={[
                      row.ccaa,
                      row.etiqueta,
                      !isReemplazo && row.tipo !== "diciembre" && `${formatDate(row.fechaInicio)} – ${formatDate(row.fechaFin)}`,
                    ]} />
                  }
                  metric={isReemplazo ? overlapLabel(row.referencia) : `${formatNumber(row.n)} ayudas`}
                  metricLabel={isReemplazo ? "de los beneficiarios repitieron" : formatEuro(row.importe)}
                  footer={
                    <>
                      <Link
                        href={concesionesHref(row.organismo, row.fechaInicio, row.fechaFin)}
                        className={`w-fit text-sm ${alertLinkClass}`}
                      >
                        {isReemplazo ? `Ver ayudas de ${row.anio}` : "Ver ayudas de este periodo"}
                      </Link>
                      <AlertDisclosure label="Por qué aparece aquí">
                        <p className="text-sm leading-relaxed text-muted">
                          {isReemplazo
                            ? "Contamos a cada beneficiario una sola vez entre los dos años. Menos del 30 % recibió ayudas en ambos."
                            : row.motivo}
                        </p>
                      </AlertDisclosure>
                    </>
                  }
                >
                  <p className="text-sm">
                    {isReemplazo
                      ? `En ${row.anio} hubo ${formatNumber(row.n)} beneficiarios.`
                      : row.tipo === "diciembre"
                        ? `En los demás meses con ayudas, la media fue de ${reference} al mes.`
                        : `En los 45 días anteriores a este periodo, el organismo concedió ${reference} ${row.referencia === 1 ? "ayuda" : "ayudas"}.`}
                  </p>
                </AlertCard>
              </li>
            );
          })}
        </ol>
      )}
      <AlertPager path="/alertas/calendario" filters={filters} total={loaded.total} pageSize={loaded.pageSize} />
    </>
  );
};

export default CalendarioPage;
