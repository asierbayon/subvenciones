import Link from "next/link";
import { ExternalLink } from "@/components/facts";
import { EmptyState, PageIntro } from "@/components/setup-needed";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { formatEuroExact } from "@/lib/format";
import { parsePageNumber } from "@/lib/page-number";
import { channels, compare, filters, selectRows, sources, type Support } from "@/lib/publicidad";

export const metadata = {
  title: "¿Cómo cambió la publicidad institucional en Madrid?",
  description: "Compara la inversión del Ayuntamiento de Madrid en internet, radio y prensa antes y después del relevo de 2019. Consulta los importes por año y las filas originales.",
};

const path = "/explorar/publicidad";
const examples = {
  Internet: ["OKDIARIO", "PUBLICO.ES", "elDiario.es"],
  Radio: ["RADIO MADRID OM Y FM", "ESRADIO MADRID", "COPE Madrid"],
  Prensa: ["La Razón · Madrid", "20 Minutos · Madrid", "El País · Madrid"],
};
const money = (cents: number) => formatEuroExact(cents / 100);
const decimal = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const percent = (share: number) => share > 0 && share < 0.005 ? "<0,01 %" : decimal.format(share) + " %";

function Evidence({ row }: { row: Support }) {
  return (
    <div className="border-t border-line bg-subtle px-4 py-3 text-sm">
      <p className="mb-2 font-semibold">Inversión anual sin IVA · Ficheros del Ayuntamiento</p>
      {sources.map(({ year, url, sheet }) => {
        const entries = row.entries.filter(e => e.year === year);
        return (
          <div key={year} className="grid gap-x-4 gap-y-1 border-t border-line py-2 sm:grid-cols-[7rem_9rem_1fr]">
            <ExternalLink href={url}>{year} · XLSX</ExternalLink>
            {entries.length ? <>
              <span className="font-bold tabular-nums">{money(entries.reduce((sum, e) => sum + e.cents, 0))}</span>
              <div className="text-xs leading-relaxed text-muted wrap-anywhere">
                {entries.map(e => <p key={e.label}><strong>{e.label}</strong> · {money(e.cents)} · {sheet} · Filas {e.lines.join(", ")}</p>)}
              </div>
            </> : <span className="text-muted sm:col-span-2">Sin registro con este nombre</span>}
          </div>
        );
      })}
    </div>
  );
}

function Figure({ value, period, scale, dark }: {
  value: Support["start"]; period: string; scale: number; dark?: boolean;
}) {
  return (
    <div className="min-w-0">
      <span className="text-xs text-muted md:hidden">{period}</span>
      {value ? <>
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 tabular-nums">
          <span className="font-extrabold">{percent(value.share)}</span>
          <span className="text-xs text-muted">{money(value.cents)}</span>
        </div>
        <div aria-hidden="true" className="mt-1.5 h-2 rounded-xs bg-line/60">
          <div className={dark ? "h-full rounded-xs bg-ink" : "h-full rounded-xs bg-flame"}
            style={{ width: `${100 * value.share / scale}%` }} />
        </div>
        {value.years === 1 && <p className="mt-1 text-xs text-muted">Solo figura un año</p>}
      </> : <p className="text-sm text-muted">Sin registro</p>}
    </div>
  );
}

const grid = "grid grid-cols-2 items-center gap-x-4 gap-y-2 px-4 md:grid-cols-[1fr_1fr_1fr_7rem] lg:gap-x-8";

function Comparison({ rows, period, scale }: { rows: Support[]; period: string; scale: number }) {
  return (
    <div className="divide-y divide-line overflow-hidden rounded-lg border border-ink bg-elev">
      <div className={grid + " hidden bg-subtle py-3 text-sm font-bold md:grid"}>
        <span>Soporte</span><span>2017–2018 · Carmena</span><span>{period} · Almeida</span><span>Cambio</span>
      </div>
      {rows.map(row => (
        <details key={row.name} className="group">
          <summary className={grid + " cursor-pointer list-none py-3 hover:bg-highlight [&::-webkit-details-marker]:hidden"}>
            <div className="col-span-2 flex items-baseline justify-between gap-2 md:col-span-1 md:block">
              <h3 className="text-base leading-snug font-extrabold wrap-anywhere">{row.name}</h3>
              <span className="shrink-0 text-xs font-semibold text-accent group-open:hidden">Ver filas +</span>
              <span className="hidden shrink-0 text-xs font-semibold text-accent group-open:inline">Cerrar −</span>
            </div>
            <Figure value={row.start} period="2017–2018" scale={scale} dark />
            <Figure value={row.end} period={period} scale={scale} />
            <p className="col-span-2 text-sm font-bold tabular-nums md:col-span-1">
              {row.change === null ? <span className="font-normal text-muted">Serie incompleta</span>
                : <>{row.change > 0 && "+"}{decimal.format(row.change)} puntos</>}
            </p>
          </summary>
          <Evidence row={row} />
        </details>
      ))}
    </div>
  );
}

function Method() {
  return (
    <section id="metodo" className="mt-10 grid gap-6 border-t-2 border-ink pt-6 text-sm leading-relaxed md:grid-cols-2 md:gap-10">
      <div className="space-y-3">
        <h2 className="text-xl font-extrabold">¿Quién decide dónde se anuncia?</h2>
        <p>El <ExternalLink href="https://sede.madrid.es/portal/site/tramites/menuitem.b4c91589e7f6a5d829da39e5a8a409a0/?numPagina=2&target=texto&vgnextchannel=257865dd72ede410VgnVCM1000000b205a0aRCRD&vgnextfmt=default&vgnextoid=2ef5a48cd6dec510VgnVCM2000001f4a900aRCRD">procedimiento municipal de 2017</ExternalLink> encargaba a la Dirección General de Comunicación preparar un plan con los soportes, la inversión y el alcance de cada campaña. La unidad solicitante debía dar su conformidad y tramitar la orden de compra.</p>
        <p>El 31 de mayo de 2022, el <ExternalLink href="https://transparencia.madrid.es/UnidadesDescentralizadas/UDCPleno/Actividad/Pleno/2022/2022-05-31/AC_PO_31_05_22.pdf#page=19">Pleno de Madrid, punto 29</ExternalLink>, aprobó pedir que el reparto volviera a basarse en audiencias u otros criterios objetivos aprobados por el Pleno. El acuerdo por sí solo no acredita su aplicación.</p>
        <p><strong>Para investigar un posible trato de favor</strong> hay que contrastar el plan inicial con la orden final, los cambios y sus fechas. ¿Quién pidió incluir o retirar el medio? ¿Lo explican su audiencia, tarifa o público objetivo? Para vincularlo a una publicación concreta harían falta además pruebas de esa relación.</p>
      </div>
      <div className="space-y-3">
        <h2 className="text-xl font-extrabold">Cómo leer las cifras</h2>
        <p>Sumamos la inversión nacional sin IVA que el Ayuntamiento atribuye a cada soporte y la dividimos por toda la inversión de su canal en esos dos años. Las barras comparten escala dentro de cada canal. Los puntos miden la diferencia entre las dos cuotas sin redondear.</p>
        <p>Solo calculamos el cambio si hay registros en los cuatro años. Una ausencia puede deberse a otro nombre o a compras agrupadas. Un cero corresponde a un importe publicado. Agrupamos variantes de nombre y conservamos aparte las redes, los paquetes y las ediciones especiales. Abre cada fila para comprobar las equivalencias y los cinco años.</p>
        <p>Excluimos 2019 porque cambió la alcaldía el 15 de junio. Consulta las sesiones de investidura de <ExternalLink href="https://transparencia.madrid.es/UnidadesDescentralizadas/UDCPleno/Actividad/Pleno/2015/13%20junio%202015%20-%20Sesi%C3%B3n%20constitutiva/DS%20_1155_PC_13_06_15.pdf#page=10">2015</ExternalLink> y <ExternalLink href="https://transparencia.madrid.es/UnidadesDescentralizadas/UDCPleno/Actividad/Pleno/2019/2019-06-15%20SC/DS_1768_15_06_19_SC.pdf#page=10">2019</ExternalLink>.</p>
        <p>Elaboración propia a partir de <ExternalLink href="https://datos.madrid.es/dataset/300024-0-publicidad-institucional">Publicidad institucional del Ayuntamiento de Madrid</ExternalLink> · <ExternalLink href="https://creativecommons.org/licenses/by/4.0/deed.es">CC BY 4.0</ExternalLink>. Son inversiones declaradas, sin información sobre la línea editorial ni el cobro final.</p>
      </div>
    </section>
  );
}

const size = 12;
type Search = Record<string, string | string[] | undefined>;
export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const channel = channels.find(c => c === params.canal) ?? "Internet";
  const later = params.desde === "2021";
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const filter = typeof params.filtro === "string" && Object.hasOwn(filters, params.filtro)
    ? params.filtro as keyof typeof filters : "todos";
  const { rows, first, last } = compare(channel, later);
  const period = last.years.join("–");
  const matches = selectRows(rows, q, filter);
  const pages = Math.max(1, Math.ceil(matches.length / size));
  const page = Math.min(pages, parsePageNumber(String(params.page ?? "")));
  const scale = Math.max(...rows.flatMap(row => [row.start?.share ?? 0, row.end?.share ?? 0]));
  const featured = examples[channel].map(name => rows.find(row => row.name === name)!);
  const href = (n: number) => path + "?" + new URLSearchParams({
    canal: channel, desde: String(last.years[0]), q, filtro: filter, page: String(n),
  }) + "#resultados";
  return (
    <>
      <PageIntro eyebrow="Publicidad institucional · Ayuntamiento de Madrid" title="Cambió la alcaldía. ¿Cómo se repartió la publicidad?">
        <p>Compara el gasto con Manuela Carmena (Ahora Madrid) y José Luis Martínez-Almeida (PP, en coalición con Ciudadanos). Un cambio de cuota permite investigar el reparto. Por sí solo no demuestra un premio o castigo editorial.</p>
        <a className="section-link" href="#metodo">Quién decide y qué documentos pedir ↓</a>
      </PageIntro>
      <form action={path + "#comparar"} id="comparar" className="mb-6 grid items-end gap-3 text-sm font-semibold sm:grid-cols-2 lg:grid-cols-[1fr_1.4fr_1.5fr_1.4fr_auto]">
        <label>Canal<Select className="mt-1" name="canal" defaultValue={channel}>{channels.map(c => <option key={c}>{c}</option>)}</Select></label>
        <label>Tras el relevo<Select className="mt-1" name="desde" defaultValue={String(last.years[0])}>
          <option value="2020">2020–2021</option><option value="2021">2021–2022 · Sin 2020</option>
        </Select></label>
        <label>Medio o soporte<Input className="mt-1" name="q" type="search" maxLength={100} defaultValue={q} placeholder="Nombre del soporte" /></label>
        <label>Qué ha cambiado<Select className="mt-1" name="filtro" defaultValue={filter}>
          {Object.entries(filters).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
        </Select></label>
        <Button type="submit">Comparar</Button>
      </form>
      <section>
        <h2 className="section-title">{channel} · Cuota del gasto municipal</h2>
        <p className="mt-2 mb-4 text-sm text-muted">Inversión del canal sin IVA en 2017–2018 <strong className="text-ink">{money(first.total)}</strong> · En {period} <strong className="text-ink">{money(last.total)}</strong>. Los filtros mantienen estos totales.</p>
        {!q && filter === "todos" && page === 1 && <>
          <h3 className="mb-2 font-bold">Tres ejemplos del reparto</h3>
          <Comparison rows={featured} period={period} scale={scale} />
        </>}
        <p className="my-4 border-l-4 border-flame pl-3 text-sm"><strong>Sin registro</strong> indica que el soporte no figura con los nombres consultados. Puede haber inversión a través de intermediarios.</p>
      </section>
      <section id="resultados" className="mt-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-extrabold">{filters[filter]} · {matches.length}</h2>
          {(q || filter !== "todos") && <Link className="section-link" href={`${path}?canal=${channel}&desde=${last.years[0]}#comparar`}>Quitar filtros</Link>}
        </div>
        {matches.length ? <>
          <p className="mb-3 text-sm text-muted">Primero los mayores cambios de cuota en valor absoluto. Después, las series incompletas por importe. Incluye plataformas y redes publicitarias.</p>
          <Comparison rows={matches.slice((page - 1) * size, page * size)} period={period} scale={scale} />
          {pages > 1 && <nav aria-label="Páginas de soportes" className="mt-5 flex flex-wrap justify-between gap-2 text-sm">
            {page > 1 && <Link className="section-link" href={href(page - 1)}>← Anterior</Link>}
            <span>Página {page} de {pages}</span>
            {page < pages && <Link className="section-link" href={href(page + 1)}>Siguiente →</Link>}
          </nav>}
        </> : <EmptyState>Sin coincidencias en {channel}. Prueba con otro nombre o canal.</EmptyState>}
      </section>
      <Method />
    </>
  );
}
