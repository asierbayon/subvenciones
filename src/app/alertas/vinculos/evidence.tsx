"use client";

import { ArrowUpRight } from "lucide-react";
import { AlertEvidenceList } from "@/components/alert-ui";
import { ExternalLink } from "@/components/facts";
import Link from "@/components/result-link";
import { formatEuro } from "@/lib/format";
import type { matchEvidence } from "@/lib/match-evidence";

type Evidence = ReturnType<typeof matchEvidence>;

export const CompanyName = ({ beneficiarioId, empresa }: Pick<Evidence, "beneficiarioId" | "empresa">) => {
  if (!beneficiarioId) return empresa;
  return (
    <Link
      href={`/beneficiarios/${beneficiarioId}`}
      className="inline-block max-w-full font-semibold text-accent hover:underline hover:underline-offset-4"
    >
      {empresa}&nbsp;
      <ArrowUpRight size={15} aria-hidden="true" className="inline" />
    </Link>
  );
};

export const MatchEvidence = ({ alert }: { alert: Evidence }) => {
  const grants = alert.items;
  return (
    <div className="space-y-5 p-4 text-sm leading-relaxed sm:p-5">
      <div>
        <h3 className="font-bold">Empresa beneficiaria</h3>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
          <CompanyName beneficiarioId={alert.beneficiarioId} empresa={alert.empresa} />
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
