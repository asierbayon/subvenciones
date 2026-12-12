import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Building2, ChevronDown, Landmark } from "lucide-react";
import { AlertBanner, IndicatorIntro, IndicatorUnavailable, type MethodologyItem } from "@/components/alert-banner";
import { AlertFilterForm, AlertPager, AlertViews } from "@/components/alert-filters";
import { AlertEvidenceList, AlertResultsBar } from "@/components/alert-ui";
import { ExternalLink } from "@/components/facts";
import { PartyBadge } from "@/components/party-badge";
import { EmptyState, SetupNeeded } from "@/components/setup-needed";
import { DatabaseMissingError, guard } from "@/lib/db";
import { parseAlertFilters, type AlertSearch } from "@/lib/alerts";
import { candidatura } from "@/lib/candidaturas";
import { formatDate, formatEuro, formatNumber } from "@/lib/format";
import { verifiedExit } from "@/lib/evidence-quality";
import { listPuertas, type PuertaAlert } from "@/lib/puertas";

export const metadata = { title: "Puertas giratorias · Coincidencias por verificar" };

const TIPOS = [
  { value: "despues", label: "Después del posible cese" },
  { value: "durante", label: "Durante el mandato estimado" },
];

const ROLES: Record<string, string> = {
  alcalde: "Alcaldía",
  concejal: "Concejalía",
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
    text: "Buscamos nombres coincidentes en la misma zona. La fecha del nombramiento corresponde al anuncio publicado en el Registro Mercantil.",
  },
  {
    label: "Fechas de referencia",
    text: "Para los cargos de 2015 que no repiten usamos el 14 de junio de 2019. Para los de 2019 usamos el 16 de junio de 2023. No sabemos si renovaron en 2023. Los ceses publicados proceden del BOE.",
  },
  {
    label: "Importes de las empresas",
    text: "Sumamos las ayudas y contratos vinculados a la empresa hasta la fecha del anuncio. Una misma operación puede aparecer en varias coincidencias.",
  },
];

const timing = (alert: PuertaAlert) => {
  const confirmed = verifiedExit(alert.supuesto);
  if (alert.tipo === "durante") return confirmed ? "Durante el mandato" : "Durante el mandato estimado";
  const end = confirmed ? "cese publicado" : "fin estimado";
  if (alert.dias === 0) return `El día del ${end}`;
  return `${formatNumber(alert.dias)} ${alert.dias === 1 ? "día" : "días"} tras el ${end}`;
};

const funding = ({ nAyudas, nContratos }: PuertaAlert) =>
  [
    nAyudas && `${formatNumber(nAyudas)} ${nAyudas === 1 ? "ayuda" : "ayudas"}`,
    nContratos && `${formatNumber(nContratos)} ${nContratos === 1 ? "contrato" : "contratos"}`,
  ]
    .filter(Boolean)
    .join(" y ");

const CompanyName = ({ alert }: { alert: PuertaAlert }) => {
  // Keep the exact registered spelling in the expanded record.
  const name =
    alert.empresa === alert.empresa.toLocaleUpperCase("es")
      ? alert.empresa.replace(/,\s*/g, ", ").replace(/\p{Lu}+/gu, (word, offset) => {
          if (offset && /^(DE|DEL|LA|EL|LAS|LOS|Y|EN|I)$/.test(word)) return word.toLowerCase();
          return word.length < 3 ? word : word[0] + word.slice(1).toLocaleLowerCase("es");
        })
      : alert.empresa;

  if (!alert.beneficiarioId) return name;

  return (
    <Link
      href={`/beneficiarios/${alert.beneficiarioId}`}
      className="hover:text-accent hover:underline hover:underline-offset-4"
    >
      {name}&nbsp;
      <ArrowUpRight className="inline text-accent" size={16} aria-hidden="true" />
    </Link>
  );
};

const Evidence = ({ alert, fuenteLista }: { alert: PuertaAlert; fuenteLista?: string }) => (
  <div className="space-y-4 border-t border-line px-4 py-5 text-sm leading-relaxed sm:px-6">
    <p className="text-muted">
      El nombre coincide, pero podría tratarse de otra persona.
      {!verifiedExit(alert.supuesto) && " Usamos el fin del mandato como referencia porque el cese no está confirmado."}
    </p>
    <dl className="space-y-3">
      <div>
        <dt className="font-bold">Cargo público</dt>
        <dd>{alert.cuerpo} {!fuenteLista && alert.partido && <PartyBadge party={alert.partido} />}</dd>
        {fuenteLista && (
          <dd>
            <ExternalLink href={fuenteLista}>Fuente de la candidatura de 2019</ExternalLink>
          </dd>
        )}
        <dd>
          {verifiedExit(alert.supuesto) ? "Cese publicado" : "Fin estimado"} el {formatDate(alert.cese)}
        </dd>
        {alert.fuentePoliticoUrl && (
          <dd>
            <ExternalLink href={alert.fuentePoliticoUrl}>Fuente del cargo</ExternalLink>
          </dd>
        )}
      </div>
      <div>
        <dt className="font-bold">Nombre en el Registro Mercantil</dt>
        <dd>
          {alert.adminNombre} · {alert.adminCargo || "Cargo sin especificar"}
        </dd>
        <dd>
          {alert.empresa} · NIF {alert.nif}
        </dd>
        {alert.fuenteUrl && (
          <dd>
            <ExternalLink href={alert.fuenteUrl}>
              {alert.fuenteBorme ? `Anuncio ${alert.fuenteBorme}` : "Anuncio del Registro Mercantil"}
            </ExternalLink>
          </dd>
        )}
      </div>
      <div>
        <dt className="font-bold">Organismo con mayor importe</dt>
        <dd>
          {alert.organismo} · {COHERENCIA[alert.coherencia] ?? alert.coherencia}
        </dd>
      </div>
    </dl>
    {alert.items.length > 0 && (
      <div>
        <h3 className="font-bold">Ayudas y contratos de la empresa</h3>
        <p className="mb-2 text-muted">Hasta el {formatDate(alert.nombramiento)}, incluido ese día.</p>
        <div className="max-h-80 overflow-y-auto overscroll-contain [&_li]:flex-col [&_li]:gap-1 [&_li>span]:max-w-full [&_li>span]:text-left">
          <AlertEvidenceList
            items={alert.items.map((item) => ({
              key: `${item.clase}-${item.ref}-${item.fecha}`,
              amount: item.importe,
              date: item.fecha,
              title: item.titulo,
              tag: item.clase === "contrato" ? "Contrato" : "Subvención",
              href:
                item.clase === "contrato" ? item.url || undefined : item.ref ? `/concesiones/${item.ref}` : undefined,
              external: item.clase === "contrato",
            }))}
          />
        </div>
      </div>
    )}
  </div>
);

const AppointmentCard = ({ alert }: { alert: PuertaAlert }) => {
  const role = ROLES[alert.rol] ?? alert.rol;
  const lista = candidatura(alert);
  const place = alert.cuerpo === `Municipio de ${alert.municipio}` ? alert.municipio : alert.cuerpo;
  const heading = `coincidencia-${alert.id}`;

  return (
    <article
      aria-labelledby={heading}
      className="flex h-full min-w-0 flex-col rounded-xl border border-line-strong bg-elev wrap-anywhere"
    >
      <div className="grow p-4 sm:p-6">
        <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <h2 id={heading} className="text-[1.35rem] leading-tight font-extrabold tracking-[-0.04em] sm:text-2xl">
            {alert.politicoNombre}
          </h2>
          <span className="text-[13px] text-muted">Identidad sin confirmar</span>
        </header>
        <dl className="mt-5 grid grid-cols-[2.25rem_1fr] gap-x-3">
          <dt className="relative flex justify-center after:absolute after:inset-y-0 after:border-l after:border-dashed after:border-line-strong">
            {lista?.logo ? (
              <Image
                src={`/partidos/${lista.logo}.webp`}
                alt=""
                width={36}
                height={36}
                unoptimized
                className="z-10 size-9 rounded-lg bg-white object-contain"
              />
            ) : (
              <span className="z-10 grid size-9 place-items-center rounded-full bg-subtle">
                <Landmark size={18} aria-hidden="true" />
              </span>
            )}
            <span className="sr-only">Cargo público</span>
          </dt>
          <dd className="pb-4">
            <p className="mb-1 text-xs font-bold tracking-wider text-muted uppercase">Cargo público</p>
            <p className="font-bold leading-snug">
              {role} en {place}
            </p>
            {lista && (
              <p className="mt-0.5 text-sm font-semibold">
                <span className="font-normal text-muted">{lista.fuente2019 ? "Lista de 2019" : "Lista"} · </span>
                <PartyBadge party={lista.logo ?? alert.partido}>{lista.nombre}</PartyBadge>
              </p>
            )}
            <p className="mt-0.5 text-sm text-muted">
              {formatDate(alert.mandatoDesde)} – {formatDate(alert.mandatoHasta)}
              {!verifiedExit(alert.supuesto) && " (fin estimado)"}
            </p>
          </dd>
          <dt className="grid size-9 place-items-center rounded-full bg-accent-soft text-accent">
            <Building2 size={19} aria-hidden="true" />
            <span className="sr-only">Empresa</span>
          </dt>
          <dd>
            <p className="mb-1 text-xs font-bold tracking-wider text-muted uppercase">Anuncio del Registro Mercantil</p>
            <p className="font-semibold leading-snug">{alert.adminNombre}{alert.adminCargo && ` · ${alert.adminCargo}`}</p>
            <p className="mt-1 font-bold leading-snug text-pretty">
              <CompanyName alert={alert} />
            </p>
            <p className="mt-0.5 text-sm text-muted">Anuncio del {formatDate(alert.nombramiento)}</p>
            <p className="mt-1 text-[15px] font-bold text-accent">{timing(alert)}</p>
          </dd>
        </dl>
      </div>
      <details className="group rounded-b-xl border-t border-line bg-subtle/40 open:bg-elev">
        <summary className="flex min-h-16 cursor-pointer list-none flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-b-xl px-4 py-3 hover:bg-highlight sm:px-6 [&::-webkit-details-marker]:hidden">
          <span>
            <span className="block text-sm text-muted">{funding(alert)} a la empresa hasta el anuncio</span>
            <strong className="text-lg tracking-tight tabular-nums">{formatEuro(alert.importePrevio)}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5 text-sm font-bold">
            <span className="group-open:hidden">Ver fuentes</span>
            <span className="hidden group-open:inline">Ocultar fuentes</span>
            <ChevronDown
              aria-hidden="true"
              size={17}
              className="text-accent transition-transform group-open:rotate-180"
            />
          </span>
        </summary>
        <Evidence alert={alert} fuenteLista={lista?.fuente2019} />
      </details>
    </article>
  );
};

const AlertList = ({ alerts }: { alerts: PuertaAlert[] }) => {
  if (alerts.length === 0) {
    return <EmptyState>No hay resultados con estos filtros.</EmptyState>;
  }
  return (
    <ol className="grid gap-5 has-[details[open]]:items-start lg:grid-cols-2">
      {alerts.map((alert) => (
        <li key={alert.id} className="min-w-0">
          <AppointmentCard alert={alert} />
        </li>
      ))}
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
  if (!TIPOS.some(item => item.value === filters.tipo)) filters.tipo = "";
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
        title="¿Cuándo aparece el nombre del cargo en la empresa?"
        methodology={METHODOLOGY}
        note="La identidad está sin confirmar. Algunas fechas de cese son estimadas. Los importes corresponden a la empresa."
      >
        Buscamos posibles puertas giratorias comparando nombres de cargos públicos con nombramientos en empresas que recibieron ayudas o contratos.{" "}
        {filters.tipo === "despues" ? "El anuncio mercantil se publicó tras la fecha de cese que usamos como referencia."
          : filters.tipo === "durante" ? "El anuncio se publicó durante el periodo de mandato que figura en los datos."
            : "Las fechas muestran si el anuncio se publicó durante el mandato o después de su posible fin."}
      </IndicatorIntro>
      <Link href="/alertas/puertas-giratorias/consejos" className="section-link mb-6 text-pretty">
        ¿Hay más coincidencias entre las empresas que repiten o reciben más dinero?
        <ArrowUpRight size={16} aria-hidden="true" className="shrink-0" />
      </Link>
      <PartialNote parcial={loaded.meta.parcial} />
      <AlertViews action="/alertas/puertas-giratorias" label="Fecha del anuncio mercantil" filters={filters} tipos={TIPOS} all="Todos" />
      <AlertFilterForm
        key={filters.tipo}
        hiddenFields={{ tipo: filters.tipo }}
        clearHref={filters.tipo ? `/alertas/puertas-giratorias?tipo=${filters.tipo}` : undefined}
        action="/alertas/puertas-giratorias"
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
        singular="coincidencia de nombre"
        plural="coincidencias de nombre"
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
