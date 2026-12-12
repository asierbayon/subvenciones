import Link from "@/components/result-link";
import {
  ArrowRight,
  Building2,
  CalendarDays,
  ChartColumn,
  ChartPie,
  Files,
  FileSignature,
  Landmark,
  Network,
  UserRoundSearch,
  Users,
  type LucideIcon,
} from "lucide-react";
import { EmptyState, PageIntro } from "@/components/setup-needed";
import { DatabaseMissingError, getDb, guard } from "@/lib/db";
import { formatNumber } from "@/lib/format";
import { indicators, type Indicator } from "@/lib/indicators";
import { countPuertas } from "@/lib/puertas";
import { countBormeAlerts } from "@/lib/registro";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata(
  "/alertas/detectores",
  "Indicadores para analizar subvenciones públicas",
  "Explora el reparto de ayudas por fecha e importe y consulta los cruces con contratos, datos del Registro Mercantil y listas de cargos públicos.",
);

type Entry = {
  id: Indicator;
  icon: LucideIcon;
  count: number | null;
  singular: string;
  plural: string;
};

const IndicatorGroup = ({ id, title, entries }: { id: string; title: string; entries: Entry[] }) => (
  <section id={id} aria-labelledby={id + "-title"}>
    <h2 id={id + "-title"} className="mb-3 text-2xl font-extrabold">
      {title}
    </h2>
    <ul className="divide-y divide-line rounded-xl border border-ink bg-elev">
      {entries.map(({ id, icon: Icon, count, singular, plural }) => (
        <li key={id} id={id} className="target:ring-2 target:ring-accent">
          <Link
            href={`/alertas/${id}`}
            className="group flex min-h-24 items-center gap-3 rounded-lg px-3 py-4 transition-colors hover:bg-highlight focus-visible:bg-highlight sm:gap-4 sm:px-5 lg:min-h-27"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent transition-colors group-hover:bg-flame group-hover:text-black sm:size-11">
              <Icon size={21} aria-hidden="true" />
            </span>
            <div className="grow">
              <h3 className="text-[17px] leading-tight font-bold text-pretty sm:text-xl">{indicators[id].question}</h3>
              <p className="mt-1 text-sm leading-snug text-muted">
                {count === null ? (
                  `${indicators[id].label} · Sin datos`
                ) : (
                  <>
                    <strong className="text-accent tabular-nums">{formatNumber(count)}</strong>{" "}
                    {count === 1 ? singular : plural}
                  </>
                )}
              </p>
            </div>
            <ArrowRight
              aria-hidden="true"
              size={19}
              className="shrink-0 transition-transform group-hover:translate-x-1"
            />
          </Link>
        </li>
      ))}
    </ul>
  </section>
);

const countTable = async (sql: string) => {
  const db = await getDb();
  try {
    const row = db.prepare(sql).get() as { n: number } | undefined;
    return Number(row?.n ?? 0);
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
};

const AlertasPage = async () => {
  const counts = await guard(async () => {
    const fraccion = await countTable("SELECT COUNT(*) AS n FROM alert_fraccion");
    const concentracion = await countTable(
      "SELECT COUNT(*) AS n FROM alert_concentracion WHERE anio = 0 AND alerta = 1",
    );
    const calendario = await countTable("SELECT COUNT(*) AS n FROM alert_calendario");
    const outliers = await countTable("SELECT COUNT(*) AS n FROM alert_outlier");
    const directa = await countTable("SELECT COUNT(*) AS n FROM alert_directa");
    const contratos = await countTable("SELECT COUNT(*) AS n FROM alert_contrato");
    const vinculo = await countTable("SELECT COUNT(*) AS n FROM alert_vinculo");
    const puertas = await countPuertas();
    let sociedad: number | null = null;
    let registro: number | null = null;
    try {
      const borme = await countBormeAlerts();
      sociedad = borme.sociedad;
      registro = borme.vinculo;
    } catch (error) {
      if (error instanceof DatabaseMissingError) {
        throw error;
      }
      const message = error instanceof Error ? error.message : "";
      if (!message.includes("no such table")) {
        throw error;
      }
    }
    return {
      fraccion,
      concentracion,
      calendario,
      outliers,
      directa,
      contratos,
      vinculo,
      puertas,
      sociedad,
      registro,
    };
  });
  const data = counts === "missing" ? null : counts;
  return (
    <>
      <PageIntro eyebrow="Indicadores" title="¿Qué quieres saber?">
        <p>Cada indicador responde a una pregunta distinta. Abre una comparación para ver los importes, las fechas y las fuentes. Un mismo expediente puede aparecer en varios indicadores.</p>
      </PageIntro>
      {!data && (
        <div className="mb-5">
          <EmptyState compact title="Indicadores sin datos">
            Puedes explorar las preguntas del catálogo. Para ver los resultados hace falta el{" "}
            <Link className="text-accent underline" href="/concesiones">índice de subvenciones</Link>.
          </EmptyState>
        </div>
      )}
      <div className="grid gap-8 lg:grid-cols-2">
        <IndicatorGroup
          id="grupo-01"
          title="Reparto, fechas e importes"
          entries={[
            {
              id: "concentracion",
              icon: ChartPie,
              count: data?.concentracion ?? null,
              singular: "organismo con reparto concentrado",
              plural: "organismos con reparto concentrado",
            },
            {
              id: "calendario",
              icon: CalendarDays,
              count: data?.calendario ?? null,
              singular: "cambio de ritmo o de beneficiarios",
              plural: "cambios de ritmo o de beneficiarios",
            },
            {
              id: "directa",
              icon: FileSignature,
              count: data?.directa ?? null,
              singular: "organismo con menciones en los títulos",
              plural: "organismos con menciones en los títulos",
            },
            {
              id: "fraccionamiento",
              icon: Files,
              count: data?.fraccion ?? null,
              singular: "grupo de ayudas de la misma convocatoria",
              plural: "grupos de ayudas de la misma convocatoria",
            },
            {
              id: "estadistica",
              icon: ChartColumn,
              count: data?.outliers ?? null,
              singular: "ayuda de importe inusualmente alto",
              plural: "ayudas por encima de lo habitual",
            },
          ]}
        />
        <div id="grupo-02">
          <IndicatorGroup
            id="grupo-03"
            title="Empresas, contratos y cargos públicos"
            entries={[
              {
                id: "contratos",
                icon: Landmark,
                count: data?.contratos ?? null,
                singular: "resultado en contratos públicos",
                plural: "resultados en contratos públicos",
              },
              {
                id: "sociedades",
                icon: Building2,
                count: data?.sociedad ?? null,
                singular: "resultado por fechas o capital social",
                plural: "resultados por fechas o capital social",
              },
              {
                id: "registro",
                icon: Network,
                count: data?.registro ?? null,
                singular: "grupo de empresas con datos en común",
                plural: "grupos de empresas con datos en común",
              },
              {
                id: "vinculos",
                icon: Users,
                count: data?.vinculo ?? null,
                singular: "coincidencia de nombre por verificar",
                plural: "coincidencias de nombre por verificar",
              },
              {
                id: "puertas-giratorias",
                icon: UserRoundSearch,
                count: data?.puertas ?? null,
                singular: "nombramiento por verificar",
                plural: "nombramientos por verificar",
              },
            ]}
          />
        </div>
      </div>
      <p className="mt-6 text-sm leading-relaxed text-muted">
        Comparamos subvenciones, contratos, datos del Registro Mercantil y listas de cargos públicos.{" "}
        <Link className="font-semibold text-accent underline underline-offset-4" href="/fuentes">
          Ver fuentes y fechas
        </Link>
      </p>
    </>
  );
};

export default AlertasPage;
