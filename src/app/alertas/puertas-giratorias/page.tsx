import Link from "next/link";
import { AlertBanner, IndicatorIntro, IndicatorUnavailable, type MethodologyItem } from "@/components/alert-banner";
import { AlertFilterForm, AlertPager } from "@/components/alert-filters";
import {
  AlertCard,
  AlertDisclosure,
  AlertEvidenceList,
  AlertFlow,
  AlertMetaRow,
  AlertResultsBar,
  alertLinkClass,
} from "@/components/alert-ui";
import { ExternalLink } from "@/components/facts";
import { EmptyState, SetupNeeded } from "@/components/setup-needed";
import { Badge } from "@/components/ui/badge";
import { DatabaseMissingError, guard } from "@/lib/db";
import { parseAlertFilters, type AlertSearch } from "@/lib/alerts";
import { formatDate, formatNumber } from "@/lib/format";
import { verifiedExit } from "@/lib/evidence-quality";
import { listPuertas, type PuertaAlert } from "@/lib/puertas";

export const metadata = { title: "Trayectorias por verificar" };

const TIPOS = [
  { value: "despues", label: "Después del posible cese" },
  { value: "durante", label: "Durante el mandato estimado" },
];

const ROLES: Record<string, string> = {
  alcalde: "Alcaldía",
  concejal: "Concejal electo",
  consejero_insular: "Cabildo",
  diputado: "Diputado autonómico",
  alto_cargo: "Alto cargo",
};

const COHERENCIA: Record<string, string> = {
  municipio: "Mismo municipio",
  mancomunidad: "Mancomunidad",
  isla: "Misma isla",
  provincia: "Misma provincia",
  ministerio: "Mismo ministerio",
  parlamento: "Parlamento",
};

const METHODOLOGY: MethodologyItem[] = [
  {
    label: "Patrón detectado",
    text: "Coincidencias de nombre entre cargos públicos y nombramientos en sociedades que recibieron ayudas o contratos; algunas fechas de cese son hipótesis.",
  },
  {
    label: "Ceses supuestos",
    text: "Los electos de 2015 no repetidos cierran el 14 jun 2019; los de 2019 cierran el 16 jun 2023 (sin padrón de 2023). Altos cargos salen de la sección II.A del BOE.",
  },
  {
    label: "Límites",
    text: "Un homónimo basta para coincidir el nombre, quien repitió en 2023 puede figurar como cesado y las fechas de concejal son las del mandato, no la dimisión.",
  },
];

const roleLabel = (rol: string) => ROLES[rol] ?? rol;

const coherenciaLabel = (value: string) => COHERENCIA[value] ?? value;


const CompanyName = ({ alert }: { alert: PuertaAlert }) => {
  if (!alert.beneficiarioId) {
    return alert.empresa;
  }
  return (
    <Link href={`/beneficiarios/${alert.beneficiarioId}`} className={alertLinkClass}>
      {alert.empresa}
    </Link>
  );
};

const connectorText = (alert: PuertaAlert) => {
  if (alert.tipo === "durante") {
    return "Durante el mandato estimado";
  }
  return verifiedExit(alert.supuesto) ? `+${formatNumber(alert.dias)} días tras cese publicado` : "Cese no verificado";
};

const AlertList = ({ alerts }: { alerts: PuertaAlert[] }) => {
  if (alerts.length === 0) {
    return <EmptyState>No hay resultados con estos filtros.</EmptyState>;
  }
  return (
    <ol className="grid gap-4">
      {alerts.map((alert) => {
        const partyText = alert.partido ? `${alert.cuerpo} · ${alert.partido}` : alert.cuerpo;
        const movementsCount = Math.min(12, alert.items.length);

        return (
          <li key={alert.id}>
            <AlertCard
              tone={alert.tipo === "despues" ? "terra" : "accent"}
              badges={
                <>
                  {alert.tipo === "durante" ? (
                    <Badge tone="accent">Durante el mandato estimado</Badge>
                  ) : (
                    <Badge tone="terra">{verifiedExit(alert.supuesto) ? "Tras cese publicado" : "Cese no verificado"}</Badge>
                  )}
                  <Badge tone="terra">{roleLabel(alert.rol)}</Badge>
                  <Badge>Identidad sin verificar</Badge>
                  <Badge>{coherenciaLabel(alert.coherencia)}</Badge>
                </>
              }
              title={alert.politicoNombre}
              subtitle={
                <AlertMetaRow
                  items={[
                    <CompanyName key="co" alert={alert} />,
                    <span key="nif" className="font-mono">{alert.nif}</span>,
                    alert.organismo,
                  ]}
                />
              }
              metric={`${formatNumber(alert.nAyudas)} ${alert.nAyudas === 1 ? "ayuda" : "ayudas"}`}
              metricLabel={`${formatNumber(alert.nContratos)} ${alert.nContratos === 1 ? "contrato" : "contratos"}`}
              footer={
                <>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                    {alert.fuenteUrl ? (
                      <ExternalLink href={alert.fuenteUrl}>
                        {alert.fuenteBorme ? `Anuncio ${alert.fuenteBorme}` : "Anuncio en el BORME"}
                      </ExternalLink>
                    ) : (
                      <span className="text-muted">BORME sin identificador</span>
                    )}
                    {alert.fuentePoliticoUrl ? (
                      <ExternalLink href={alert.fuentePoliticoUrl}>Fuente del cargo</ExternalLink>
                    ) : null}
                  </div>
                  {movementsCount > 0 ? (
                    <AlertDisclosure label="Ver muestra de subvenciones y contratos" count={movementsCount}>
                      <AlertEvidenceList
                        items={alert.items.slice(0, 12).map((item) => ({
                          key: `${item.clase}-${item.ref}-${item.fecha}`,
                          amount: item.importe,
                          date: item.fecha,
                          title: item.titulo,
                          tag: item.clase === "contrato" ? "Contrato" : "Subvención",
                          href:
                            item.clase === "contrato"
                              ? item.url || undefined
                              : item.ref
                                ? `/concesiones/${item.ref}`
                                : undefined,
                          external: item.clase === "contrato",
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
              <div className="grid gap-3">
                <AlertFlow
                  connector={connectorText(alert)}
                  connectorTone={alert.tipo === "despues" ? "terra" : "accent"}
                  left={{
                    eyebrow: "Cargo público",
                    title: partyText,
                    detail: `${verifiedExit(alert.supuesto) ? "Cese publicado" : "Posible cese"}: ${formatDate(alert.cese)}`,
                    dates: `Mandato: ${formatDate(alert.mandatoDesde)} – ${formatDate(alert.mandatoHasta)}`,
                  }}
                  right={{
                    eyebrow: "Cargo en la empresa",
                    title: alert.adminCargo || "Administrador",
                    detail: `${alert.adminNombre} · ${alert.empresa}`,
                    dates: `Nombramiento BORME: ${formatDate(alert.nombramiento)}`,
                  }}
                />
              </div>
            </AlertCard>
          </li>
        );
      })}
    </ol>
  );
};

const PartialNote = ({ parcial }: { parcial: boolean }) => {
  if (!parcial) {
    return null;
  }
  return (
    <AlertBanner title="Cálculo parcial">
      Estos resultados solo cubren una muestra de anuncios del Registro Mercantil.
    </AlertBanner>
  );
};

const PuertasPage = async ({ searchParams }: { searchParams: Promise<AlertSearch> }) => {
  const filters = parseAlertFilters(await searchParams);
  const loaded = await guard(async () => {
    try {
      return await listPuertas(filters);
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
      <IndicatorUnavailable id="puertas-giratorias">
        <p>
          Hace falta el índice, los cargos y el extracto del BORME con la tabla <code>acto</code> (fechas de anuncio).
          En la raíz del proyecto: <code>python3 pipeline/puertas_giratorias.py</code>. No reconstruye la base ni vuelve
          a bajar el BORME.
        </p>
      </IndicatorUnavailable>
    );
  }

  return (
    <>
      <IndicatorIntro
        id="puertas-giratorias"
        methodology={METHODOLOGY}
        note="La identidad está por confirmar y algunas fechas de cese son estimaciones."
      >
        Comparamos las fechas de los cargos públicos con los nombramientos de personas del mismo nombre en empresas con ayudas o contratos.
      </IndicatorIntro>
      <PartialNote parcial={loaded.meta.parcial} />
      <AlertFilterForm
        action="/alertas/puertas-giratorias"
        filters={filters}
        ccaa={loaded.ccaa}
        anios={loaded.anios}
        organismos={loaded.organismos}
        tipos={TIPOS}
      />
      <AlertResultsBar
        total={loaded.total}
        shown={loaded.alerts.length}
        page={filters.page}
        pageSize={loaded.pageSize}
        singular="caso"
        plural="casos"
      />
      <AlertList alerts={loaded.alerts} />
      <AlertPager
        path="/alertas/puertas-giratorias"
        filters={filters}
        total={loaded.total}
        pageSize={loaded.pageSize}
      />
    </>
  );
};

export default PuertasPage;
