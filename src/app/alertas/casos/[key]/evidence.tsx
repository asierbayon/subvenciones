import Link from "@/components/result-link";
import { CalendarDays, ChartNoAxesColumn, Files, Landmark, Library, Search } from "lucide-react";
import { ExternalLink } from "@/components/facts";
import type { getCase } from "@/lib/cases";
import { DETECTOR_LABELS, DETECTOR_LINKS, FAMILY_LABELS } from "@/lib/case-labels";
import { formatDate, formatEuro, formatEuroExact, formatNumber } from "@/lib/format";
import { ContractContext, ContractGuide, Guide } from "./guide";
import { Disclosure, Grants, limit, link, rows } from "./documents";

type Case = NonNullable<Awaited<ReturnType<typeof getCase>>>;
type Row = Record<string, unknown>;
const date = (value: unknown) => formatDate(String(value ?? ""));
const secure = (url: unknown) => String(url ?? "").startsWith("https://");
const list = (items: unknown) => Array.isArray(items) ? items as Row[] : [];
const percent = new Intl.NumberFormat("es-ES", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });

function GrantGuides({ data }: { data: Case }) {
  const [first, ...others] = data.guides;
  if (!first) return <p className="mt-4 text-sm">{data.record.reason}</p>;
  function renderGuide(guide: Case["guides"][number]) {
    const destination = guide.source === "registro" && data.sourceRefs.some(ref => secure(ref.url)) ? ["registro", "Consultar las fuentes"] :
      guide.source === "cuota" && data.programmeEvidence.length ? ["cuota", "Comparar los dos años"] :
      guide.source === "contratos" && data.contractRefs.some(ref => secure(ref.url)) ? ["contratos", "Ver los contratos"] :
      data.grants.length ? ["concesiones", "Ver las concesiones"] : [];
    return <Guide why={guide.why} check={guide.check} target={destination[0]} action={destination[1]} />;
  }
  return <>
    {renderGuide(first)}
    {others.map(guide => (
      <details key={guide.detector} className="mt-4 border-t border-line pt-3 text-sm">
        <summary className="cursor-pointer font-bold text-accent">Otro motivo · {DETECTOR_LABELS[guide.detector]}</summary>
        {renderGuide(guide)}
      </details>
    ))}
  </>;
}

export function CaseSummary({ data }: { data: Case }) {
  const { record, pieces, lineage } = data;
  const grant = record.kind === "grant";
  const minor = record.kind === "minor";
  if (record.kind === "procurement_lead") {
    const title = String(data.contractRefs[0]?.titulo ?? "");
    return <>
      <h2 className="text-xl font-extrabold">{formatNumber(data.contractRefs.length)} expedientes con el mismo título</h2>
      {title && <p className="mt-2">{title}</p>}
      <p className="mt-2 text-sm text-muted">{formatDate(record.date)} – {formatDate(record.endDate)}</p>
      <ContractContext multiplePeriods={data.leadWindows.length > 1} />
      <p className="mt-1 text-sm text-muted">Importes sin verificar.</p>
      <ContractGuide title={title} target={data.contractRefs.some(ref => secure(ref.url)) ? "contratos" : undefined} />
    </>;
  }
  const caption = grant ? "Importe concedido" : minor ? "Importe histórico de contratos menores" :
    record.kind === "procurement_cpv" ? "Adjudicado sin IVA · cada expediente cuenta una vez" : "";
  return (
    <>
      {caption && <>
        <p className="text-sm font-semibold text-muted">{caption}</p>
        <p className="mt-1 text-[clamp(1.6rem,5vw,3rem)] leading-tight font-black tracking-[-.05em] tabular-nums">{formatEuroExact(record.amount)}</p>
      </>}
      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        {grant && <strong>{formatNumber(record.grantCount)} {record.grantCount === 1 ? "concesión" : "concesiones"}</strong>}
        <span className="inline-flex items-center gap-1.5 text-muted">
          <CalendarDays size={16} aria-hidden /> {formatDate(record.date)}
          {record.endDate && record.endDate !== record.date && ` – ${formatDate(record.endDate)}`}
        </span>
      </p>
      {grant && <>
        {!!data.grants[0]?.titulo && String(data.grants[0].titulo).length <= 170 && data.grants.every(g => g.id_convocatoria === data.grants[0].id_convocatoria) &&
          <p className="mt-3 text-sm text-muted">{String(data.grants[0].titulo)}</p>}
        <GrantGuides data={data} />
      </>}
      {minor && <>
        <p className="mt-2 text-sm text-muted">{lineage.length ? "Agrupación archivada. " : ""}El importe se contabiliza aparte de las subvenciones.</p>
        <Guide
          why="El mismo organismo adjudicó al mismo proveedor varios contratos menores por importes similares. Podrían cubrir necesidades distintas."
          check="Compara qué se compró en cada expediente. Antes de sumar las cifras, confirma el tipo de contrato y si los importes incluyen IVA."
          target={pieces.length ? "piezas" : undefined}
          action="Comparar los encargos"
        />
      </>}
      {record.kind === "single_bidder" && <Guide
        why="En la muestra, este proveedor ganó concursos con una sola oferta con más frecuencia que otros proveedores comparables. Puede haber pocos especialistas."
        check="Compara el número de ofertas y revisa qué requisitos y plazos tenía cada concurso."
        target={data.bidderEvidence.length ? "ofertas" : undefined}
        action="Comparar las ofertas"
      />}
      {record.kind === "procurement_cpv" && <Guide
        why="El mismo organismo adjudicó varios contratos menores de la misma categoría al mismo proveedor en poco tiempo. El código de categoría (CPV) puede agrupar trabajos diferentes."
        check="Compara las descripciones y las fechas. ¿Se encargaron trabajos independientes o partes de un único proyecto?"
        target={data.cpvEvidence.length ? "categoria" : undefined}
        action="Comparar los contratos"
      />}
    </>
  );
}

function Windows({ windows }: { windows: Row[] }) {
  return (
    <ul className={rows}>
      {windows.slice(0, limit).map(window => (
        <li key={String(window.window_key)} className="flex flex-wrap justify-between gap-2">
          <span>{!!window.cpv && `CPV ${window.cpv} · `}{date(window.desde)} – {date(window.hasta)}</span>
          <strong>{formatNumber(Number(window.n))} expedientes</strong>
        </li>
      ))}
    </ul>
  );
}

function Contracts({ data }: { data: Case }) {
  const { leadWindows, bidderEvidence, cpvEvidence, pieces } = data;
  return <>
    <Disclosure title="Encargos de la agrupación" count={pieces.length} icon={Files}>
      <ul id="piezas" className={rows}>
        {pieces.slice(0, limit).map((piece, i) => (
          <li key={i}>
            <p>{String(piece.titulo ?? "")}</p>
            <p className="mt-1">{date(piece.fecha)} · {formatEuroExact(typeof piece.importe === "number" ? piece.importe : null)}</p>
            {secure(piece.url) && <ExternalLink href={String(piece.url)}>Expediente {String(piece.expediente)}</ExternalLink>}
          </li>
        ))}
      </ul>
    </Disclosure>
    <Disclosure title="Periodos con expedientes compartidos" count={leadWindows.length} icon={CalendarDays}>
      <p>Cada periodo abarca hasta 90 días. Los que comparten expedientes pueden sumar más tiempo.</p>
      <Windows windows={leadWindows} />
    </Disclosure>
    {!!bidderEvidence.length && <Disclosure title="Adjudicaciones con una oferta" icon={ChartNoAxesColumn}>
      <p id="ofertas" className="text-muted">Comparamos beneficiarios de la BDNS con el mismo DIR3, tipo, CPV, procedimiento y año. La muestra no cubre toda la contratación.</p>
      {bidderEvidence.map(item => (
        <section key={String(item.key)} className="mt-4">
          <h3 className="font-bold">{String(item.anio)} · CPV {String(item.cpv)} · Procedimiento {String(item.procedimiento)}</h3>
          <p>Beneficiario · {formatNumber(Number(item.target_single_count))} de {formatNumber(Number(item.target_count))}</p>
          <p>Otros beneficiarios · {formatNumber(Number(item.peer_single_count))} de {formatNumber(Number(item.peer_count))}</p>
          <ul className={rows}>
            {list(item.items).filter(ref => ref.rol === "target" && secure(ref.url)).slice(0, limit).map((ref, i) => (
              <li key={i}><ExternalLink href={String(ref.url)}>Expediente {String(ref.expediente)}</ExternalLink> · {date(ref.fecha)} · {String(ref.ofertas)} ofertas</li>
            ))}
          </ul>
        </section>
      ))}
      <p className="text-xs text-muted">Hasta 12 enlaces por grupo. El JSON incluye la comparación completa.</p>
    </Disclosure>}
    {!!cpvEvidence.length && <Disclosure title="Contratos por CPV y periodo" icon={Files}>
      <p id="categoria" className="text-muted">Los periodos de hasta 90 días por CPV se agrupan si comparten expedientes. El JSON incluye todos los periodos y expedientes.</p>
      {cpvEvidence.map(item => (
        <div key={String(item.key)}>
          <Windows windows={list(item.windows)} />
          <ul className={rows}>
            {list(item.items).filter(ref => secure(ref.url)).slice(0, limit).map((ref, i) => (
              <li key={i}><ExternalLink href={String(ref.url)}>Expediente {String(ref.expediente)}</ExternalLink> · {formatEuro(Number(ref.importe_sin_iva))} sin IVA</li>
            ))}
          </ul>
        </div>
      ))}
    </Disclosure>}
  </>;
}

export function Evidence({ data }: { data: Case }) {
  const { grants, evidence, verifiedFacts, programmeEvidence, registryEvidence, sanctionEvidence, sourceRefs, contractRefs } = data;
  const sources = sourceRefs.filter(ref => secure(ref.url));
  const contracts = contractRefs.filter(ref => secure(ref.url));
  return (
    <>
      <Disclosure title="Concesiones del caso" count={grants.length} icon={Landmark}>
        <div id="concesiones"><Grants grants={grants} /></div>
      </Disclosure>
      <Contracts data={data} />
      {!!programmeEvidence.length && <Disclosure title="Cuota en la convocatoria" icon={ChartNoAxesColumn}>
        <p id="cuota" className="text-muted">Dos años completos con el mismo destinatario. Las concesiones proceden del mismo archivo y no acreditan pagos.</p>
        <ul className={rows}>
          {programmeEvidence.map(item => (
            <li key={String(item.key)}>
              {!item.codigo_bdns ? "Convocatoria sin código BDNS" : item.code_count === 1 ? (
                <Link className={link} href={`/convocatorias/${encodeURIComponent(String(item.codigo_bdns))}`}>
                  Convocatoria {String(item.codigo_bdns)}
                </Link>
              ) : `Código BDNS ${item.codigo_bdns} compartido por varias convocatorias`}
              {["anterior", "actual"].map(year => (
                <p key={year} className="mt-1 tabular-nums">
                  {String(item[`anio_${year}`])} · <strong>{percent.format(Number(item[`cuota_${year}`]))}</strong> de {formatEuro(Number(item[`total_${year}`]))}
                </p>
              ))}
            </li>
          ))}
        </ul>
      </Disclosure>}
      <Disclosure title="Anuncios registrales por verificar" count={registryEvidence.length}>
        <p>El NIF figura en un anuncio de posible extinción anterior a la concesión. Hay que comprobar el papel de la entidad, la sucesión y la elegibilidad.</p>
        <ul className={rows}>
          {registryEvidence.slice(0, limit).map((item, i) => (
            <li key={i}>{secure(item.source_url) ? <ExternalLink href={String(item.source_url)}>{String(item.cve)}</ExternalLink> : "Fuente no disponible"} · Publicación del {date(item.fecha_publicacion)}</li>
          ))}
        </ul>
      </Disclosure>
      <Disclosure title="Intervalos sancionadores por verificar" count={sanctionEvidence.length}>
        <p>Coinciden el NIF y la fecha. Hay que verificar el alcance y la situación jurídica de la sanción.</p>
        <ul className={rows}>
          {sanctionEvidence.slice(0, limit).map((item, i) => (
            <li key={i}>
              <Link className={link} href={`/concesiones/${item.grant_id}`}>Concesión {String(item.grant_id)}</Link>
              {" · "}{date(item.start_date)} – {date(item.end_date)} · {item.scope_relation === "misma_convocatoria" ? "Misma convocatoria" : "Convocatoria distinta o sin indicar"}
              {secure(item.source_url) && <> · <ExternalLink href={String(item.source_url)}>Consulta oficial</ExternalLink></>}
            </li>
          ))}
        </ul>
      </Disclosure>
      {!!verifiedFacts.length && <Disclosure title="Hechos externos verificados">
        <ul className={rows}>
          {verifiedFacts.map((fact, i) => (
            <li key={i}>
              {String(fact.kind)} · concesión {String(fact.grant_id)} · {date(fact.fecha)} · {fact.source_url
                ? <ExternalLink href={String(fact.source_url)}>{String(fact.source_id)}</ExternalLink>
                : "Fuente omitida por privacidad"}
            </li>
          ))}
        </ul>
      </Disclosure>}
      <Disclosure title="Fuentes publicadas" count={sources.length} icon={Library}>
        <ul id="registro" className={rows}>
          {sources.slice(0, limit).map((ref, i) => <li key={i}>
            <ExternalLink href={ref.url}>{ref.cve || `${DETECTOR_LABELS[ref.detector] || "Fuente"} · ${ref.id}`}</ExternalLink>
          </li>)}
        </ul>
      </Disclosure>
      <Disclosure title="Contratos publicados" count={contracts.length} icon={Files}>
        <ul id="contratos" className={rows}>
          {contracts.slice(0, limit).map((ref, i) => (
            <li key={i} className="flex flex-wrap justify-between gap-1">
              <ExternalLink href={String(ref.url)}>Contrato {String(ref.expediente ?? "")} {String(ref.lote ?? "")}</ExternalLink>
              {!!ref.fecha_contrato && <span>{ref.fecha_tipo === "publicacion" ? "Publicación" : ref.fecha_tipo === "adjudicacion" ? "Adjudicación" : ""} {date(ref.fecha_contrato)}</span>}
            </li>
          ))}
        </ul>
      </Disclosure>
      <Disclosure title="Referencias de los indicadores" count={evidence.length} icon={Search}>
        {data.record.reason !== "" && <p className="mb-2">{data.record.reason}</p>}
        <p className="text-muted">Una referencia no confirma la identidad ni implica una comprobación independiente.</p>
        <ul className={rows}>
          {evidence.slice(0, limit).map((ref, i) => {
            const name = DETECTOR_LABELS[ref.detector] || ref.detector;
            return <li key={i} className="flex flex-wrap items-baseline justify-between gap-x-3">
              {DETECTOR_LINKS[ref.detector] ? <Link href={DETECTOR_LINKS[ref.detector]} className={link}>{name}</Link> : name}
              <span className="text-xs text-muted">{FAMILY_LABELS[ref.family] || ref.family}{ref.detectorId !== 0 && ` · Indicador ${ref.detectorId}`}</span>
            </li>;
          })}
        </ul>
      </Disclosure>
    </>
  );
}
