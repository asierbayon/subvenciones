import { ArrowUpRight, Building2, Landmark } from "lucide-react";
import Link from "@/components/result-link";
import { IndicatorIntro, IndicatorUnavailable, type MethodologyItem } from "@/components/alert-banner";
import { AlertFilterForm, AlertPager, AlertViews } from "@/components/alert-filters";
import { AlertEvidenceList, AlertResultsBar } from "@/components/alert-ui";
import { ExternalLink } from "@/components/facts";
import { MatchDialog } from "@/components/match-dialog";
import { PartyBadge } from "@/components/party-badge";
import { EmptyState, SetupNeeded } from "@/components/setup-needed";
import { DatabaseMissingError, guard } from "@/lib/db";
import { listVinculos, parseAlertFilters, type AlertSearch, type VinculoAlert } from "@/lib/alerts";
import { formatDate, formatEuro, formatNumber } from "@/lib/format";

export const metadata = { title: "Coincidencias de nombres" };

const ROLES = [
  { value: "alcalde", label: "Alcaldía" },
  { value: "concejal", label: "Concejal electo" },
  { value: "consejero_insular", label: "Cabildo" },
  { value: "diputado", label: "Diputado autonómico" },
  { value: "alto_cargo", label: "Alto cargo" },
];

const METHODOLOGY: MethodologyItem[] = [
  {
    label: "Qué cruza",
    text: "Administradores societarios del BORME con cargos electos y altos cargos del organismo que concede la ayuda, con fechas societarias que pueden ser desconocidas.",
  },
  {
    label: "Filtro de confianza",
    text: "Se filtran coincidencias por una puntuación de nombre y frecuencia. No se ha verificado la titularidad pública o privada de las empresas.",
  },
  {
    label: "Límites",
    text: "Las listas públicas no llevan DNI: un homónimo puede coincidir en nombre y apellidos. No implica voto ni intervención en el expediente.",
  },
];

const roleLabel = (rol: string) => ROLES.find((item) => item.value === rol)?.label ?? rol;

const CompanyName = ({ alert }: { alert: VinculoAlert }) => {
  if (!alert.beneficiarioId) return alert.empresa;
  return (
    <Link
      href={`/beneficiarios/${alert.beneficiarioId}`}
      className="inline-block max-w-full font-semibold text-accent hover:underline hover:underline-offset-4"
    >
      {alert.empresa}&nbsp;
      <ArrowUpRight size={15} aria-hidden="true" className="inline" />
    </Link>
  );
};

const companyEvents = ({ adminDesde, adminHasta }: VinculoAlert) => {
  if (adminDesde && adminHasta) return `BORME · ${formatDate(adminDesde)} y ${formatDate(adminHasta)}`;
  if (adminDesde) return `BORME · Inicio ${formatDate(adminDesde)} · Sin fecha de fin`;
  if (adminHasta) return `BORME · Fin ${formatDate(adminHasta)} · Sin fecha de inicio`;
  return "Sin fechas de nombramiento";
};

const MatchEvidence = ({ alert }: { alert: VinculoAlert }) => {
  const grants = alert.items.slice(0, 12);
  return (
    <div className="space-y-5 p-4 text-sm leading-relaxed sm:p-5">
      <div>
        <h3 className="font-bold">Empresa beneficiaria</h3>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
          <CompanyName alert={alert} />
          <span className="text-muted">NIF {alert.nif}</span>
        </p>
        <p className="text-muted">{alert.adminNombre} · {alert.adminCargo || "Cargo no informado"}</p>
      </div>
      {grants.length > 0 && (
        <div>
          <h3 className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 font-bold">
            <span>{grants.length < alert.n ? "Ejemplos de ayudas" : "Ayudas a la empresa"}</span>
            <span className="text-base tabular-nums">Total en {alert.anio} · {formatEuro(alert.importeSuma)}</span>
          </h3>
          <div className="[&_li]:flex-col [&_li]:gap-1 [&_li>span]:max-w-full [&_li>span]:text-left">
            <AlertEvidenceList
              items={grants.map((item) => ({
                key: String(item.concesionId),
                amount: item.importe,
                date: item.fecha,
                title: item.titulo,
                href: `/concesiones/${item.concesionId}`,
              }))}
            />
          </div>
        </div>
      )}
      <div>
        <h3 className="font-bold">Por qué aparece aquí</h3>
        <p className="mt-1 text-muted">{alert.motivo}</p>
      </div>
      {(alert.fuente || alert.fuenteUrl) && (
        <div>
          <h3 className="font-bold">
            {alert.fuenteUrl ? <ExternalLink href={alert.fuenteUrl}>Fuente del cargo</ExternalLink> : "Fuente del cargo"}
          </h3>
          {alert.fuente && <p className="mt-1 text-muted">{alert.fuente}</p>}
        </div>
      )}
    </div>
  );
};

const MatchCard = ({ alert }: { alert: VinculoAlert }) => {
  const heading = `coincidencia-${alert.id}`;

  return (
    <article
      aria-labelledby={heading}
      className="flex h-full flex-col rounded-xl border border-line-strong bg-elev wrap-anywhere"
    >
      <div className="@container grow p-4 sm:p-5">
        <div className="grid gap-x-3 gap-y-5 min-[440px]:grid-cols-[2.25rem_1fr] @4xl:grid-cols-[2.25rem_1fr_2.25rem_1fr]">
          <div className="relative hidden justify-center min-[440px]:flex after:absolute after:top-10 after:-bottom-4 after:border-l after:border-dashed after:border-line-strong @4xl:after:hidden">
            <span className="grid size-9 place-items-center rounded-full bg-subtle">
              <Landmark size={18} aria-hidden="true" />
            </span>
          </div>
          <div>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <p className="text-xs font-bold tracking-wider text-muted uppercase">1 · Cargo público</p>
              <p className="rounded bg-terra-soft px-2 py-0.5 text-xs font-medium text-terra">Identidad sin confirmar</p>
            </div>
            <h2 id={heading} className="mt-1 text-[1.35rem] leading-tight font-extrabold sm:text-2xl">
              {alert.politicoNombre}
              <span className="sr-only"> · {alert.empresa} · {alert.anio}</span>
            </h2>
            <p className="mt-1 text-sm leading-snug">
              {[roleLabel(alert.rol), alert.cuerpo].filter(Boolean).join(" · ")}{" "}
              {alert.partido && <PartyBadge party={alert.partido} />}
            </p>
            <p className="mt-1 text-sm text-muted tabular-nums">
              Mandato · {formatDate(alert.mandatoDesde)} – {formatDate(alert.mandatoHasta)}
            </p>
          </div>
          <span className="hidden size-9 place-items-center rounded-full bg-accent-soft text-accent min-[440px]:grid">
            <Building2 size={19} aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-bold tracking-wider text-muted uppercase">2 · Nombre en el Registro Mercantil</p>
            <p className="mt-1 text-base leading-tight font-bold tracking-tight">{alert.adminNombre}</p>
            <p className="mt-1 text-sm leading-snug">
              {alert.adminCargo ? `${alert.adminCargo} en` : "Cargo no informado en"} <CompanyName alert={alert} />
            </p>
            <p className="mt-1 text-sm text-muted tabular-nums">{companyEvents(alert)}</p>
          </div>
        </div>
        {alert.lugares > 1 && <p className="mt-3 text-sm text-terra">Nombre repetido en otro órgano</p>}
      </div>
      <MatchDialog
        title={`${alert.politicoNombre} · ${alert.anio}`}
        summary={
          <span>
            <span className="mb-1 block text-xs font-bold tracking-wider text-muted uppercase">3 · Ayudas a la empresa</span>
            <span className="flex flex-wrap items-baseline gap-x-3">
              <strong className="text-xl font-extrabold tracking-tight tabular-nums sm:text-2xl">{formatEuro(alert.importeSuma)}</strong>
              <span className="text-sm font-semibold">
                {formatNumber(alert.n)} {alert.n === 1 ? "concesión" : "concesiones"} en {alert.anio}
              </span>
            </span>
            <span className="mt-0.5 block text-sm text-muted">
              {[alert.organismo, alert.ccaa].filter(Boolean).join(" · ")}
              {alert.fechaInicio && (
                <span className="mt-1 block">
                  {alert.fechaFin && alert.fechaFin !== alert.fechaInicio
                    ? `Del ${formatDate(alert.fechaInicio)} al ${formatDate(alert.fechaFin)}`
                    : `Concesión del ${formatDate(alert.fechaInicio)}`}
                </span>
              )}
            </span>
          </span>
        }
      >
        <MatchEvidence alert={alert} />
      </MatchDialog>
    </article>
  );
};

const VinculosPage = async ({ searchParams }: { searchParams: Promise<AlertSearch> }) => {
  const filters = parseAlertFilters(await searchParams);
  if (!ROLES.some(item => item.value === filters.tipo)) filters.tipo = "";
  const loaded = await guard(async () => {
    try {
      return await listVinculos(filters);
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
      <IndicatorUnavailable id="vinculos">
        <p>
          Hace falta la tabla de cargos públicos y, cuando exista, la de administradores societarios. En la raíz del
          proyecto: <code>python3 pipeline/politicos.py</code> y después <code>python3 pipeline/vinculos.py</code>. El
          segundo comando no escribe nada hasta que el índice tiene la tabla <code>borme_admins</code>.
        </p>
      </IndicatorUnavailable>
    );
  }

  return (
    <>
      <IndicatorIntro
        id="vinculos"
        methodology={METHODOLOGY}
        note="Puede tratarse de personas distintas. La coincidencia no demuestra que el cargo interviniera en la concesión."
      >
        Cada ficha compara dos nombres. Uno figura en un cargo público y el otro en el Registro Mercantil de una empresa que recibió ayudas de ese organismo.
      </IndicatorIntro>
      <Link href="/alertas/puertas-giratorias/consejos" className="section-link mb-6 text-pretty">
        ¿Hay más coincidencias entre las empresas que repiten o reciben más dinero?
        <ArrowUpRight size={16} aria-hidden="true" className="shrink-0" />
      </Link>
      <AlertViews action="/alertas/vinculos" label="Cargo público" filters={filters} tipos={ROLES.filter(item => loaded.roles.includes(item.value) || item.value === filters.tipo)} all="Todos los cargos" />
      <AlertFilterForm
        key={filters.tipo}
        hiddenFields={{ tipo: filters.tipo }}
        clearHref={filters.tipo ? `/alertas/vinculos?tipo=${filters.tipo}` : undefined}
        action="/alertas/vinculos"
        filters={filters}
        ccaa={loaded.ccaa}
        anios={loaded.anios}
        organismos={loaded.organismos}
      />
      <AlertResultsBar
        total={loaded.total}
        shown={loaded.alerts.length}
        page={filters.page}
        pageSize={loaded.pageSize}
        singular="coincidencia"
        plural="coincidencias"
      />
      {loaded.alerts.length === 0 ? (
        <EmptyState title="Sin coincidencias de nombres">
          Prueba con otro organismo o cambia el tipo de vínculo.
        </EmptyState>
      ) : (
        <ol className="grid gap-5 lg:grid-cols-2">
          {loaded.alerts.map((alert) => (
            <li key={alert.id} className="min-w-0 lg:last:odd:col-span-2">
              <MatchCard alert={alert} />
            </li>
          ))}
        </ol>
      )}
      <AlertPager path="/alertas/vinculos" filters={filters} total={loaded.total} pageSize={loaded.pageSize} />
    </>
  );
};

export default VinculosPage;
