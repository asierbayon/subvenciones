import type { DatabaseSync } from "node:sqlite";
import type { CaseEvidence } from "./cases";

import { formatEuro } from "@/lib/format";

type Guide = { why: string; check: string; source?: "registro" | "cuota" | "contratos" };

// Describe one example per indicator. Several grants can reference the very same comparison.
export function caseGuides(db: DatabaseSync, evidence: CaseEvidence[]) {
  const examples = new Map<string, number>();
  for (const ref of evidence) {
    if (!examples.has(ref.detector)) examples.set(ref.detector, ref.detectorId);
  }
  const guides: (Guide & { detector: string })[] = [];
  for (const [detector, id] of examples) {
    const guide = explain(db, detector, id);
    if (guide) guides.push({ detector, ...guide });
  }
  return guides;
}

function explain(db: DatabaseSync, detector: string, id: number): Guide | undefined {
  // Older snapshots can retain references without the corresponding detail table.
  const example = (sql: string) => db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(detector)
    ? db.prepare(sql).get(id) : undefined;
  switch (detector) {
    case "alert_borme_vinculo": {
      const row = example("SELECT tipo, n_beneficiarios FROM alert_borme_vinculo WHERE id=?");
      const match = row?.tipo === "administrador" ? "el nombre de un administrador" :
        row?.tipo === "socio" ? "el nombre del socio único" : row?.tipo === "domicilio" ? "el domicilio social" : null;
      return {
        why: match
          ? `En el Registro Mercantil se repite ${match} en ${row?.n_beneficiarios} empresas que obtuvieron ayudas del mismo organismo.`
          : "Varias empresas con ayudas del mismo organismo comparten un dato del Registro Mercantil.",
        check: row?.tipo === "domicilio"
          ? "Comprueba si trabajaban en esa dirección o si solo compartían la dirección de una gestoría."
          : "Compara las fechas y los cargos en los anuncios. Dos personas pueden llamarse igual. La coincidencia no demuestra que las empresas actuaran juntas.",
        source: "registro",
      };
    }
    case "alert_borme_sociedad": {
      const rule = example("SELECT regla FROM alert_borme_sociedad WHERE id=?")?.regla;
      const why = rule === "importe_capital" ? "Una ayuda supera ampliamente el capital social publicado. El capital social no mide cuánto factura la empresa." :
        rule === "nueva_capital" ? "La ayuda figura cerca de la creación de una empresa con poco capital. A veces se crea una sociedad para un proyecto concreto." :
        rule === "disuelta_pronto" || rule === "nueva_disuelta" ? "Tras la ayuda aparece un posible cierre de la empresa. El proyecto podría haber terminado antes." :
        "El nombre de la entidad coincide con el de una sociedad que figura en el Registro Mercantil.";
      return { why, check: "Confirma que el anuncio corresponde a la beneficiaria. Compara las fechas y el capital con los requisitos de la ayuda.", source: "registro" };
    }
    case "alert_recurrente": {
      const row = example("SELECT n_anios, anio_min, anio_max, importe FROM alert_recurrente WHERE id=?");
      return {
        why: row
          ? `Entre ${row.anio_min} y ${row.anio_max}, la entidad obtuvo ayudas de este organismo en ${row.n_anios} años distintos. En ese periodo sumó ${formatEuro(Number(row.importe))}. Una convocatoria anual puede explicar la repetición.`
          : "La entidad figura entre los beneficiarios del mismo organismo en varios años. Algunas ayudas se convocan cada año.",
        check: "Compara los títulos de las convocatorias y los proyectos. ¿Se renovó el mismo programa o se financiaron trabajos distintos?",
      };
    }
    case "alert_outlier": {
      const row = example("SELECT importe, mediana FROM alert_outlier WHERE id=?");
      return {
        why: row
          ? `Hay una ayuda de ${formatEuro(Number(row.importe))}. En el mismo organismo, la mitad de las ayudas a entidades del mismo tipo no supera los ${formatEuro(Number(row.mediana))}.`
          : "Una ayuda es mucho mayor de lo habitual para este tipo de entidad en el mismo organismo.",
        check: "Comprueba el coste del proyecto y los criterios de la convocatoria. El grupo de comparación puede incluir proyectos de tamaños muy distintos.",
      };
    }
    case "alert_fraccion": {
      const row = example("SELECT regla, umbral FROM alert_fraccion WHERE id=?");
      return {
        why: row ? `Varias ayudas de una convocatoria se acercan a ${formatEuro(Number(row.umbral))} ${row.regla === "suma" ? "al sumarlas" : "cada una"}. Esa cifra es una referencia de búsqueda.` :
          "Varias ayudas de una misma convocatoria se acercan a una cifra de referencia.",
        check: "Mira si financian el mismo proyecto y si la convocatoria fija un máximo por proyecto o por beneficiario. La cifra por sí sola no demuestra que se dividiera una ayuda.",
      };
    }
    case "alert_contrato":
      return {
        why: "El mismo NIF aparece en una ayuda y en un contrato con un máximo de 180 días de diferencia. Pueden corresponder a actividades distintas.",
        check: "Compara quién concedió la ayuda, quién contrató y qué se financió en cada caso. El total del caso solo incluye ayudas.",
        source: "contratos",
      };
    case "alert_vinculo":
      return {
        why: "El nombre de una persona vinculada a la empresa coincide con el de un cargo público. Podrían ser personas distintas.",
        check: "Contrasta los nombres y las fechas. Busca en la resolución quién intervino en la decisión sobre la ayuda.",
        source: "registro",
      };
    case "alert_puerta":
      return {
        why: "Un nombre vinculado a un cargo público aparece también en un nombramiento de la empresa. La coincidencia no confirma la identidad ni la intervención en la ayuda.",
        check: "Verifica que sea la misma persona y compara las fechas del cargo público, la concesión y el nombramiento.",
        source: "registro",
      };
    case "programme_share":
      return {
        why: "A esta entidad le correspondió un porcentaje mayor del dinero de la convocatoria. Eso puede ocurrir incluso si el organismo repartió menos dinero en total.",
        check: "Compara los porcentajes y el dinero total concedido en cada año. Revisa si cambiaron los proyectos o las condiciones.",
        source: "cuota",
      };
    case "registry_extinction_lead":
      return {
        why: "El NIF figura en un anuncio de posible extinción anterior a la ayuda. Puede aparecer por el papel de otra sociedad en la operación.",
        check: "Comprueba qué sociedad se extinguió y si otra asumió sus derechos y obligaciones.",
      };
    case "sanction_overlap":
      return {
        why: "La fecha de la ayuda coincide con el periodo de una sanción asociada al mismo NIF. La sanción podría afectar a otra convocatoria.",
        check: "Lee la resolución de la sanción y comprueba qué ayudas abarcaba y si seguía vigente.",
      };
    case "case_verified_fact":
      return {
        why: "Otra fuente documenta un hecho relacionado con la concesión. Por sí solo no demuestra una irregularidad.",
        check: "Compara la fecha y el alcance del documento con las condiciones de la ayuda.",
      };
  }
}
