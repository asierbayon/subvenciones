import Link from "next/link";
import { ArrowLeft, Download } from "lucide-react";
import { ExternalLink } from "@/components/facts";
import { PageIntro } from "@/components/setup-needed";
import { formatDate, formatEuroExact, formatNumber } from "@/lib/format";
import data from "../../../../../public/consejos.json";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata(
  "/alertas/puertas-giratorias/consejos",
  "Subvenciones y antiguos cargos públicos",
  "¿Coinciden más nombres de antiguos cargos en las empresas que reciben más ayudas? Al comparar empresas similares no encontramos una relación clara.",
);

const decimal = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const percent = (rate: number) => decimal.format(100 * rate) + " %";
const { sample, repeat, largest } = data;
const link = "font-semibold text-accent underline underline-offset-4";

function Comparison({ title, result, labels, children }: {
  title: string;
  result: typeof repeat;
  labels: string[];
  children: React.ReactNode;
}) {
  const { selected, reference, adjusted, odds, comparable } = result;
  return (
    <section className="flex flex-col rounded-xl border border-ink bg-elev p-4 sm:p-6">
      <h2 className="text-2xl font-extrabold">{title}</h2>
      <p className="mt-2 grow text-sm leading-relaxed text-muted">{children}</p>
      <table className="mt-5 w-full table-fixed text-right text-sm tabular-nums">
        <caption className="sr-only">Empresas con coincidencia de nombre en la primera concesión</caption>
        <thead className="text-muted">
          <tr>
            <th scope="col" className="w-[44%] pb-2 text-left">Empresas</th>
            <th scope="col" className="pb-2">Sin ajustar</th>
            <th scope="col" className="pb-2 text-accent">Ajustado</th>
          </tr>
        </thead>
        <tbody>
          {[selected, reference].map((group, index) => (
            <tr key={labels[index]} className="border-t border-line">
              <th scope="row" className="py-4 text-left">
                {labels[index]}
                <span className="mt-1 block text-xs font-normal text-muted">
                  {formatNumber(group.matches)} de {formatNumber(group.companies)}
                </span>
              </th>
              {[group.matches / group.companies, adjusted[index]].map((rate, column) => (
                <td key={column} className={column ? "pl-2 font-bold text-accent" : "pl-2"}>
                  <span className="text-base sm:text-xl">{percent(rate)}</span>
                  <div aria-hidden="true" className="mt-1 h-1.5 rounded-full bg-subtle">
                    <div className={column ? "h-full rounded-full bg-flame" : "h-full rounded-full bg-muted"}
                      style={{ width: Math.min(100, rate * 10000) + "%" }} />
                  </div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="border-t border-line pt-3 text-xs leading-relaxed text-muted">
        Barras de 0 a 1 %. Ajuste sobre {formatNumber(comparable)} empresas comparables.
      </p>
      {odds && (
        <p className="mt-2 text-sm tabular-nums">
          Razón de momios ajustada <strong>{decimal.format(odds.ratio)}</strong>
          {" · "}IC del 95 % de {decimal.format(odds.low)} a {decimal.format(odds.high)}
        </p>
      )}
    </section>
  );
}

export default function ConsejosPage() {
  return (
    <>
      <Link href="/alertas/puertas-giratorias" className="section-link mb-5">
        <ArrowLeft size={16} aria-hidden="true" /> Puertas giratorias
      </Link>
      <PageIntro eyebrow={`Subvenciones · ${formatDate(data.start)} – ${formatDate(data.end)}`}
        title="¿Aparecen más antiguos cargos públicos en las empresas que más ayudas reciben?">
        <p>
          <strong className="text-ink">No encontramos una relación clara al comparar empresas similares.</strong>{" "}
          Los nombres coinciden más a menudo entre las que repiten y las que más dinero reciben.
          La diferencia se reduce a cerca de 0,01 puntos porcentuales al ajustar por año, sector de la ayuda
          y número de administradores observados.
        </p>
      </PageIntro>
      <p className="mb-4 max-w-4xl leading-relaxed">
        En <strong>{formatNumber(sample.matches)} de {formatNumber(sample.companies)} empresas</strong>,
        un nombre en la administración de la sociedad coincidía con el de un antiguo cargo público al recibir
        la primera subvención del periodo. Puede tratarse de personas distintas.
      </p>
      <div className="grid gap-5 lg:grid-cols-2">
        <Comparison title="¿Quién repite?" result={repeat} labels={["Dos o más convocatorias", "Una convocatoria"]}>
          Contamos convocatorias distintas. Varias concesiones de la misma convocatoria cuentan una sola vez.
        </Comparison>
        <Comparison title="¿Quién recibe más dinero?" result={largest} labels={["10 % superior", "Resto de empresas"]}>
          Las empresas que acumulan al menos {formatEuroExact(data.thresholdCents / 100)} concentran
          el {percent(largest.selected.cents / sample.cents)} del importe de la muestra.
        </Comparison>
      </div>
      <p className="mt-4 max-w-4xl text-sm leading-relaxed text-muted">
        Ambos intervalos de confianza incluyen el 1, que representa la ausencia de asociación.
        Solo estudiamos empresas beneficiarias. Estos datos no permiten saber si un vínculo aumenta
        las probabilidades de obtener una ayuda ni si alguien influyó en la decisión.
      </p>

      <section className="my-8 max-w-4xl space-y-3 border-l-4 border-flame pl-5 leading-relaxed">
        <h2 className="text-2xl font-bold">Un ejemplo en una empresa pública</h2>
        <p>
          <Link className={link} href="/beneficiarios/556860">Navarra de Suelo y Vivienda</Link> recibió
          una <Link className={link} href="/concesiones/48406855">subvención de 5.500 € el 28 de abril de 2020</Link>.
          El Registro Mercantil publicó el nombramiento de su presidente en enero de 2020 y su cese en noviembre de 2023.
        </p>
        <p>
          Según su biografía oficial, había dejado la alcaldía de Lekunberri en 2015 y en 2019 pasó a ser
          vicepresidente del Gobierno de Navarra. Haber dejado un cargo local no significa haber dejado la política.
          La participación institucional en una sociedad pública puede explicar la coincidencia.
        </p>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <ExternalLink href="https://www.navarra.es/es/-/altos-cargos/consejero-de-desarrollo-rural-y-medio-ambiente?back=true&pageBackId=2573674">Biografía oficial</ExternalLink>
          <ExternalLink href="https://www.boe.es/diario_borme/txt.php?id=BORME-A-2020-2-31">Nombramiento · acto 2155</ExternalLink>
          <ExternalLink href="https://www.boe.es/diario_borme/txt.php?id=BORME-A-2023-225-31">Cese · acto 505705</ExternalLink>
        </div>
      </section>

      <section className="max-w-4xl space-y-3 text-[15px] leading-relaxed">
        <h2 className="text-2xl font-bold">Qué podemos comprobar</h2>
        <p>
          De {formatNumber(data.universe)} beneficiarias con NIF que empieza por A o B, el {percent(sample.companies / data.universe)}
          {" "}entra en la muestra. Exigimos un cruce de confianza alta con una única hoja mercantil y al menos un
          administrador o directivo identificable en la primera concesión. El registro puede estar incompleto.
        </p>
        <p>
          En {sample.local} empresas el nombre coincide con un antiguo cargo local de la misma provincia
          y en {sample.national} con un alto cargo con cese publicado en el BOE.
          En {sample.bounded} de las {sample.matches} tenemos además un cese mercantil posterior a la ayuda.
          En las demás solo sabemos que no encontramos un cese que descarte el cargo en esa fecha.
        </p>
        <details className="rounded-lg border border-line bg-elev p-4">
          <summary className="cursor-pointer font-bold">Fuentes, filtros y cálculo del ajuste</summary>
          <div className="mt-4 space-y-3 text-muted">
            <p>
              <strong>Subvenciones.</strong> Sumamos las concesiones positivas de la BDNS con convocatoria identificada,
              sin préstamos, garantías ni contratos. Contamos cada empresa una vez. Si buscáramos coincidencias
              en todas las fechas encontraríamos {sample.anyDate} empresas, pero las que repiten tendrían más
              oportunidades de coincidir.
            </p>
            <p>
              <strong>Administración de la sociedad.</strong> Usamos las publicaciones del BORME de 2016 a 2023.
              Exigimos un nombramiento o reelección anterior a la ayuda y descartamos ceses conocidos hasta ese día,
              salvo que conste un nuevo nombramiento posterior al cese y anterior a la ayuda. El extracto resume los
              cambios y puede omitir interrupciones. Excluimos socios sin cargo de administración.
            </p>
            <p>
              <strong>Cargos previos.</strong> Comparamos nombre y apellidos normalizados con los ficheros de electos
              locales y alcaldías. Excluimos nombres de varios municipios y apellidos que reaparecen en el mismo
              municipio en 2019. El fin del mandato es una estimación. En el BOE buscamos ceses publicados desde 2018
              de ministros, secretarios de Estado, subsecretarios, directores generales y delegados del Gobierno.
              Descartamos nombramientos posteriores conocidos hasta la concesión.
            </p>
            <p>
              <strong>Comparación.</strong> Formamos grupos con el mismo año, sector de la primera ayuda y número
              de administradores observados. Solo usamos grupos con empresas de ambos lados. Si hay a y b empresas
              a cada lado, el peso común para ambas tasas es a × b / (a + b). Calculamos la razón de momios de
              Mantel-Haenszel con intervalos aproximados que suponen empresas independientes. El ajuste no contempla
              el tamaño real de la empresa ni su titularidad pública o privada.
            </p>
            <p>Datos del {formatDate(data.snapshot.slice(0, 10))}. Los porcentajes se redondean al final.</p>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              <Link className={link} href="/fuentes">Fuentes del proyecto</Link>
              <ExternalLink href="https://www.statsmodels.org/stable/generated/statsmodels.stats.contingency_tables.StratifiedTable.html">Método estadístico</ExternalLink>
              <a href="/consejos.json" download className="section-link"><Download size={15} aria-hidden="true" /> Descargar resultados (JSON)</a>
            </div>
          </div>
        </details>
      </section>
    </>
  );
}
