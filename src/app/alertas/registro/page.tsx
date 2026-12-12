import Link from "@/components/result-link";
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
import { ExternalLink } from "@/components/facts";
import { EmptyState, SetupNeeded } from "@/components/setup-needed";
import { Badge } from "@/components/ui/badge";
import { DatabaseMissingError, guard } from "@/lib/db";
import { formatEuro, formatNumber } from "@/lib/format";
import {
  listVinculos,
  parseAlertFilters,
  vinculoLabel,
  VINCULO_TIPOS,
  type AlertSearch,
  type VinculoMiembro,
} from "@/lib/registro";

export const metadata = { title: "Registro Mercantil" };

const METHODOLOGY: MethodologyItem[] = [
  {
    label: "Qué agrupa",
    text: "Buscamos empresas con distintos NIF que recibieron ayudas del mismo organismo. Comparamos los datos publicados en el Registro Mercantil entre 2016 y 2023.",
  },
  {
    label: "Confianza y filtros",
    text: "Solo entran sociedades con cruce de confianza alta. Se excluyen personas presentes en más de 20 empresas y domicilios en más de 12.",
  },
  {
    label: "Límites",
    text: "El BORME no incluye DNI (pueden existir homónimos) y una gestoría puede compartir domicilio con empresas sin relación entre sí.",
  },
];

const MemberRow = ({ alertId, miembro, total }: { alertId: number; miembro: VinculoMiembro; total: number }) => (
  <li key={`${alertId}-${miembro.beneficiarioId ?? miembro.nif}`} className="px-3.5 py-2.5 text-sm">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <div className="min-w-0">
        {miembro.beneficiarioId ? (
          <Link href={`/beneficiarios/${miembro.beneficiarioId}`} className={alertLinkClass}>
            {miembro.nombre}
          </Link>
        ) : (
          <span className="font-semibold text-ink">{miembro.nombre}</span>
        )}
        <span className="ml-2 text-muted">
          <span className="font-mono">{miembro.nif}</span> · {formatNumber(miembro.n)}{" "}
          {miembro.n === 1 ? "ayuda" : "ayudas"}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        {miembro.fuenteUrl ? <ExternalLink href={miembro.fuenteUrl}>Ver anuncio del BORME</ExternalLink> : null}
        <span className="font-semibold text-ink tabular-nums">{formatEuro(miembro.importe)}</span>
      </div>
    </div>
    {total > 0 && (
      <div className="mt-1.5 flex items-center gap-3">
        <div className="h-1.5 grow overflow-hidden rounded-sm bg-line" aria-hidden="true">
          <div className="h-full bg-accent" style={{ width: `${100 * miembro.importe / total}%` }} />
        </div>
        <span className="text-xs text-muted tabular-nums">
          {(miembro.importe / total).toLocaleString("es-ES", { style: "percent", maximumFractionDigits: 1 })} del grupo
        </span>
      </div>
    )}
    {miembro.items.length > 0 ? (
      <div className="mt-2">
        <AlertDisclosure label="Ver ayudas de ejemplo" count={Math.min(12, miembro.items.length)}>
          <AlertEvidenceList
            items={miembro.items.slice(0, 12).map((item) => ({
              key: String(item.concesionId),
              amount: item.importe,
              date: item.fecha,
              title: item.titulo || "Concesión",
              href: `/concesiones/${item.concesionId}`,
            }))}
          />
        </AlertDisclosure>
      </div>
    ) : null}
  </li>
);

const RegistroPage = async ({ searchParams }: { searchParams: Promise<AlertSearch> }) => {
  const filters = parseAlertFilters(await searchParams);
  if (!VINCULO_TIPOS.some(item => item.value === filters.tipo)) filters.tipo = "";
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
      <IndicatorUnavailable id="registro">
        <p>
          Ejecuta <code>python3 pipeline/borme.py run</code>. Hace falta el índice de concesiones y el extracto del
          BORME. El paso es opcional.
        </p>
      </IndicatorUnavailable>
    );
  }

  return (
    <>
      <IndicatorIntro
        id="registro"
        methodology={METHODOLOGY}
        note="Puede haber homónimos o empresas con la misma gestoría. Una coincidencia no demuestra que actúen juntas."
      >
        Agrupamos empresas con distinto NIF que recibieron ayudas del mismo organismo y comparten algún dato en el Registro Mercantil. El año indica la última ayuda del grupo. El total incluye todos los años.
      </IndicatorIntro>
      <AlertViews action="/alertas/registro" label="Dato que coincide" filters={filters} tipos={VINCULO_TIPOS} all="Todos los grupos" />
      <AlertFilterForm
        key={filters.tipo}
        hiddenFields={{ tipo: filters.tipo }}
        clearHref={filters.tipo ? `/alertas/registro?tipo=${filters.tipo}` : undefined}
        action="/alertas/registro"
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
        singular="grupo"
        plural="grupos"
      />
      {loaded.alerts.length === 0 ? (
        <EmptyState title="Sin grupos de empresas">
          Prueba con otro año o cambia el dato que comparten las empresas.
        </EmptyState>
      ) : (
        <ol className="grid gap-4">
          {loaded.alerts.map((alert) => {
            const previewMembers = alert.miembros.slice(0, 3);
            const remainingMembers = alert.miembros.slice(3);

            return (
              <li key={alert.id}>
                <AlertCard
                  tone="terra"
                  badges={
                    <>
                      <Badge tone="terra">{vinculoLabel(alert.tipo)}</Badge>
                      <Badge tone="accent">{formatNumber(alert.nBeneficiarios)} sociedades</Badge>
                    </>
                  }
                  title={<><span className="block text-sm font-medium tracking-normal text-muted">Dato que coincide en el Registro Mercantil</span>{alert.etiqueta}</>}
                  subtitle={<AlertMetaRow items={[alert.organismo, alert.ccaa, alert.anio > 0 && `Última ayuda en ${alert.anio}`]} />}
                  metric={formatEuro(alert.importe)}
                  metricLabel="Total de las empresas · Todos los años"
                  footer={
                    <>
                      {remainingMembers.length > 0 ? (
                        <AlertDisclosure
                          label={
                            remainingMembers.length === 1
                              ? "Mostrar 1 sociedad restante"
                              : `Mostrar las ${formatNumber(remainingMembers.length)} sociedades restantes`
                          }
                        >
                          <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-subtle/35">
                            {remainingMembers.map((miembro) => (
                              <MemberRow
                                key={`${alert.id}-${miembro.beneficiarioId ?? miembro.nif}`}
                                alertId={alert.id} total={alert.importe}
                                miembro={miembro}
                              />
                            ))}
                          </ul>
                        </AlertDisclosure>
                      ) : null}
                      <AlertDisclosure label="Por qué aparece aquí">
                        <p className="text-sm leading-relaxed text-muted">{alert.motivo}</p>
                      </AlertDisclosure>
                    </>
                  }
                >
                  <p className="mb-2 text-sm font-semibold">Cuánto recibió cada empresa de este organismo</p>
                  {previewMembers.length > 0 ? (
                    <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-subtle/35">
                      {previewMembers.map((miembro) => (
                        <MemberRow
                          key={`${alert.id}-${miembro.beneficiarioId ?? miembro.nif}`}
                          alertId={alert.id} total={alert.importe}
                          miembro={miembro}
                        />
                      ))}
                    </ul>
                  ) : null}
                </AlertCard>
              </li>
            );
          })}
        </ol>
      )}
      <AlertPager path="/alertas/registro" filters={filters} total={loaded.total} pageSize={loaded.pageSize} />
    </>
  );
};

export default RegistroPage;
