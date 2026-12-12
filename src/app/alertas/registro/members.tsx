"use client";

import { ArrowUpRight } from "lucide-react";
import { useState } from "react";
import Link from "@/components/result-link";
import { AlertDisclosure, AlertEvidenceList, alertLinkClass } from "@/components/alert-ui";
import { ExternalLink } from "@/components/facts";
import { formatEuroExact, formatNumber } from "@/lib/format";
import type { VinculoMiembro } from "@/lib/registro";

// Keep closed lists out of the initial HTML. A direct group link also
// renders the examples on the server for visitors without JavaScript.
function MemberDisclosure({ label, count, fallback, children }: {
  label: string;
  count?: number;
  fallback?: string;
  children: React.ReactNode;
}) {
  const [opened, setOpened] = useState(false);
  return (
    <AlertDisclosure label={label} count={count} onOpen={() => setOpened(true)}>
      {opened || !fallback ? children : (
        <noscript><a href={fallback} className={alertLinkClass}>Cargar los detalles del grupo</a></noscript>
      )}
    </AlertDisclosure>
  );
}

const MemberRow = ({ miembro, total, fallback }: { miembro: VinculoMiembro; total: number; fallback?: string }) => {
  const share = total > 0 ? miembro.importe / total : 0;
  return (
    <li className="py-3 text-sm">
      <div className="grid gap-x-5 gap-y-2 md:grid-cols-[minmax(0,1fr)_20%_11rem] md:items-center">
        <div>
          {miembro.beneficiarioId ? (
            <Link href={`/beneficiarios/${miembro.beneficiarioId}`} className="font-bold hover:text-accent hover:underline">
              {miembro.nombre} <ArrowUpRight aria-hidden size={15} className="inline text-accent" />
            </Link>
          ) : <span className="font-bold">{miembro.nombre}</span>}
          <p className="mt-1 text-xs text-muted">
            <span className="font-mono">{miembro.nif}</span> · {formatNumber(miembro.n)} {miembro.n === 1 ? "ayuda" : "ayudas"}
          </p>
        </div>
        <div className="flex items-center gap-2 tabular-nums">
          <div className="h-2.5 grow overflow-hidden bg-line" aria-hidden>
            <div className="h-full bg-flame" style={{ width: `${100 * share}%` }} />
          </div>
          <span className="w-14 text-right text-xs font-bold">
            {share > 0 && share < 0.001 ? "<0,1 %" : share.toLocaleString("es-ES", { style: "percent", maximumFractionDigits: 1 })}
            <span className="sr-only"> del grupo</span>
          </span>
        </div>
        <p className="text-base font-extrabold tabular-nums md:text-right">{formatEuroExact(miembro.importe)}</p>
      </div>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-5 gap-y-1">
        {miembro.fuenteUrl && <ExternalLink href={miembro.fuenteUrl}>Ver BORME</ExternalLink>}
        {miembro.items.length > 0 && (
          <MemberDisclosure label={miembro.items.length < miembro.n ? "Ver muestra de ayudas" : "Ver ayudas"} count={miembro.items.length} fallback={fallback}>
            <AlertEvidenceList
              items={miembro.items.map((item) => ({
                key: String(item.concesionId),
                amount: item.importe,
                date: item.fecha,
                title: item.titulo || "Concesión",
                href: `/concesiones/${item.concesionId}`,
              }))}
            />
          </MemberDisclosure>
        )}
      </div>
    </li>
  );
};

export function Members({ members, total, fallback, remaining }: {
  members: VinculoMiembro[];
  total: number;
  fallback?: string;
  remaining?: boolean;
}) {
  if (!members.length) return null;
  const list = (
    <ul className="divide-y divide-line">
      {members.map(miembro => (
        <MemberRow key={miembro.beneficiarioId ?? miembro.nif} miembro={miembro} total={total} fallback={fallback} />
      ))}
    </ul>
  );
  if (!remaining) return list;
  const label = members.length === 1
    ? "Mostrar 1 sociedad restante"
    : `Mostrar las ${formatNumber(members.length)} sociedades restantes`;
  return <MemberDisclosure label={label} fallback={fallback}>{list}</MemberDisclosure>;
}
