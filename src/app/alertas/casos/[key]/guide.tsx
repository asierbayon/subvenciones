import type { ReactNode } from "react";
import { ArrowDown } from "lucide-react";
import { link } from "./documents";

export function Guide({ why, check, target, action }: {
  why: ReactNode;
  check: ReactNode;
  target?: string;
  action?: string;
}) {
  return (
    <div className="mt-5 space-y-4 border-t border-line pt-4 text-sm leading-relaxed">
      <div>
        <h2 className="text-base font-extrabold">¿Por qué llama la atención?</h2>
        <p className="mt-1">{why}</p>
      </div>
      <div>
        <h2 className="text-base font-extrabold">Qué mirar</h2>
        <p className="mt-1">{check}</p>
        {target && action && <a className={`mt-2 inline-flex items-center gap-1 ${link}`} href={`#${target}`}>
          {action} <ArrowDown size={15} aria-hidden />
        </a>}
      </div>
    </div>
  );
}

export function ContractContext({ multiplePeriods = false }: { multiplePeriods?: boolean }) {
  return (
    <p className="mt-2 text-sm leading-relaxed">
      Coinciden el organismo, el proveedor y el título del encargo. Cambia el número de expediente.
      Agrupamos los casos con 3 o más expedientes en un máximo de 90 días.
      {multiplePeriods && " Aquí se unen varios periodos porque comparten expedientes."}
    </p>
  );
}

export function ContractGuide({ title, routine, target }: { title: unknown; routine?: boolean; target?: string }) {
  const repairs = /\breparaci[oó]n(es)?\b/i.test(String(title));
  return (
    <Guide
      why={<><strong>La repetición por sí sola no indica una irregularidad.</strong> {repairs
        ? "Cada reparación podría responder a una avería distinta."
        : routine ? "El título sugiere un gasto que se repite con regularidad." : "Pueden ser encargos independientes."} La duda es si se dividió un único encargo, lo que podría reducir la competencia.</>}
      check={<>Compara qué se pidió, cuándo y por cuánto dinero. {repairs
        ? "¿Qué se reparó en cada caso? ¿Cuándo se detectó cada avería?"
        : "¿Surgió cada necesidad por separado o ya se conocían todas desde el principio?"}</>}
      target={target}
      action="Comparar expedientes"
    />
  );
}
