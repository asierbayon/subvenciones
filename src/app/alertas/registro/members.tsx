"use client";

import { useState } from "react";
import Link from "@/components/result-link";
import { AlertDisclosure, AlertEvidenceList, alertLinkClass } from "@/components/alert-ui";
import { ExternalLink } from "@/components/facts";
import { formatEuro, formatNumber } from "@/lib/format";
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

const MemberRow = ({ miembro, total, fallback }: { miembro: VinculoMiembro; total: number; fallback?: string }) => (
  <li className="px-3.5 py-2.5 text-sm">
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
        <MemberDisclosure label="Ver ayudas de ejemplo" count={miembro.items.length} fallback={fallback}>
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
      </div>
    ) : null}
  </li>
);

export function Members({ members, total, fallback, remaining }: {
  members: VinculoMiembro[];
  total: number;
  fallback?: string;
  remaining?: boolean;
}) {
  if (!members.length) return null;
  const list = (
    <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-subtle/35">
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
