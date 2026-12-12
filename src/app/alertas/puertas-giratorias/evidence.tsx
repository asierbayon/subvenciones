"use client";

import { AlertEvidenceList } from "@/components/alert-ui";
import { ExternalLink } from "@/components/facts";
import { PartyBadge } from "@/components/party-badge";
import { verifiedExit } from "@/lib/evidence-quality";
import { formatDate } from "@/lib/format";
import type { appointmentEvidence } from "@/lib/match-evidence";

const COHERENCIA: Record<string, string> = {
  municipio: "Mismo municipio",
  mancomunidad: "Mancomunidad",
  isla: "Misma isla",
  provincia: "Misma provincia",
  ministerio: "Mismo ministerio",
  parlamento: "Parlamento",
};

export const Evidence = ({ alert, fuenteLista }: { alert: ReturnType<typeof appointmentEvidence>; fuenteLista?: string }) => (
  <div className="space-y-4 px-4 py-5 text-sm leading-relaxed sm:px-5">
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
        <div className="[&_li]:flex-col [&_li]:gap-1 [&_li>span]:max-w-full [&_li>span]:text-left">
          <AlertEvidenceList
            items={alert.items.map((item, index) => ({
              key: String(index),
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
