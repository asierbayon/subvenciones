import { BriefcaseBusiness, CalendarDays, MapPin, UserRound } from "lucide-react";
import { formatEuroExact, formatNumber } from "@/lib/format";
import { vinculoLabel, type VinculoAlert } from "@/lib/registro";

function GroupTotal({ alert }: { alert: VinculoAlert }) {
  const first = alert.miembros[0];
  const share = first && alert.importe > 0 ? first.importe / alert.importe : null;
  return (
    <div className="flex items-center gap-3 border-t border-line pt-4 sm:gap-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
      {share !== null && (
        <svg aria-hidden viewBox="0 0 44 44" className="size-11 shrink-0 -rotate-90 min-[365px]:size-16 sm:size-20">
          <circle cx="22" cy="22" r="17" strokeWidth="8" className="fill-none stroke-ink" />
          <circle cx="22" cy="22" r="17" strokeWidth="8" pathLength="100" strokeDasharray={`${100 * share} 100`}
            className="fill-none stroke-flame" />
        </svg>
      )}
      <div>
        <p className="text-xs font-semibold text-muted">Total del grupo · Todos los años</p>
        <p className="my-1 text-[clamp(1.3rem,2.1vw,2rem)] max-[365px]:text-lg leading-tight font-[850] tracking-[-.045em] tabular-nums">
          {formatEuroExact(alert.importe)}
        </p>
        {share !== null && (
          <p className="text-sm max-[365px]:text-xs">
            <strong className="text-accent">{share.toLocaleString("es-ES", { style: "percent", maximumFractionDigits: 1 })}</strong> para la primera empresa
          </p>
        )}
      </div>
    </div>
  );
}

export function GroupHeader({ alert }: { alert: VinculoAlert }) {
  const Icon = alert.tipo === "domicilio" ? MapPin : alert.tipo === "socio" ? UserRound : BriefcaseBusiness;
  return (
    <header className="grid items-center gap-4 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_39%] lg:gap-7">
      <div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-semibold text-muted">
          <span className="inline-flex items-center gap-1.5 font-mono font-bold tracking-wide text-accent uppercase">
            <Icon size={16} aria-hidden /> {vinculoLabel(alert.tipo)}
          </span>
          <span>{formatNumber(alert.nBeneficiarios)} empresas</span>
          {alert.anio > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays size={14} aria-hidden /> Última ayuda en {alert.anio}
            </span>
          )}
        </div>
        <h2 className="mt-2 text-xl leading-tight font-extrabold text-pretty sm:text-2xl">
          <span className="sr-only">{vinculoLabel(alert.tipo)} en común · </span>{alert.etiqueta}
        </h2>
        <p className="mt-2 text-sm leading-snug font-semibold">{alert.organismo}</p>
        <p className="mt-1 text-xs text-muted">{alert.ccaa}</p>
      </div>
      <GroupTotal alert={alert} />
    </header>
  );
}
