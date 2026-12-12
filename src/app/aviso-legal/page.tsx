import Link from "next/link";
import { Contact, LegalPage, Operator } from "@/components/legal-page";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata(
  "/aviso-legal",
  "Aviso legal y rectificaciones",
  "Quién publica PagasTú.es, cómo comunicar errores y qué límites tienen los datos y las alertas.",
);

const sections = [
  {
    id: "titular",
    title: "Quién publica",
    content: <>
      <Operator />
      <p>
        PagasTú.es es un proyecto independiente de información sobre el gasto público en España.
        No representa a ninguna administración ni tramita ayudas, recursos o denuncias.
        Para un trámite o un plazo, acude a la sede del organismo competente.
      </p>
    </>,
  },
  {
    id: "rectificaciones",
    title: "Rectificaciones y contacto",
    content: <div className="space-y-3 border-l-4 border-flame bg-subtle p-5">
      <p>
        <strong>¿Hay un error o te afecta una publicación?</strong> Escribe a{" "}
        <Contact subject="Rectificación" /> con el enlace, el dato que quieres revisar y, si la conoces,
        la corrección. Una resolución o referencia pública nos ayuda a comprobarlo.
      </p>
      <p>
        Puedes pedir una aclaración, actualización o retirada, también si se han confundido dos personas.
        Evita enviar documentos de identidad o datos de terceros. Para ejercer tus derechos sobre datos
        personales, consulta <Link href="/privacidad#derechos">Privacidad</Link>.
      </p>
      <p>
        Podemos corregir lo que publicamos aquí. Para cambiar el registro de origen, contacta también
        con el organismo que lo publicó. Si ejerces el{" "}
        <a href="https://www.boe.es/eli/es/lo/1984/03/26/2/con">derecho de rectificación</a>,
        dirige el escrito al titular y conserva constancia de la fecha y de su recepción.
      </p>
    </div>,
  },
  {
    id: "interpretacion",
    title: "Cómo leer los datos",
    content: <>
      <p>
        <strong>Una concesión no acredita un pago.</strong> Tampoco una adjudicación acredita que se haya
        ejecutado el contrato. Los registros pueden ser parciales, contener errores o haber cambiado
        desde la consulta. Si hay diferencias, comprueba la resolución y sus modificaciones en la fuente oficial.
      </p>
      <p>
        <strong>Una alerta no prueba fraude, favoritismo ni otra irregularidad.</strong> Los cruces
        automáticos pueden confundir a personas con el mismo nombre. Ocupar un cargo en una fecha
        no demuestra que se interviniera en una decisión. Figurar en una candidatura tampoco acredita
        la afiliación a un partido.
      </p>
      <p>
        Consulta la <Link href="/metodologia">metodología</Link> y la{" "}
        <Link href="/calidad">calidad de los datos</Link> antes de sacar conclusiones.
        Esta información no sustituye el asesoramiento jurídico ni una auditoría.
      </p>
    </>,
  },
  {
    id: "reutilizacion",
    title: "Reutilización y créditos",
    content: <>
      <p>
        Los cálculos, cruces y resúmenes son de PagasTú.es. Al compartirlos, distingue el análisis
        de los documentos originales, cita las <Link href="/fuentes">fuentes y fechas</Link> y conserva
        sus avisos y condiciones. Respeta la privacidad de las personas y evita difundir datos innecesarios.
      </p>
      <p>
        Si la información del Sistema Nacional de Publicidad de Subvenciones y Ayudas Públicas contiene
        datos personales, su reutilización se limita al control de la actividad pública para mejorar
        su gestión, al archivo en interés público, a la investigación científica o histórica y a fines
        estadísticos, según el <a href="https://www.boe.es/eli/es/rd/2019/03/08/130/con#ar-7">artículo 7.7 del Real Decreto 130/2019</a>.
      </p>
      <p>
        Los anuncios del BOE y del BORME se combinan con otras fuentes conforme a las{" "}
        <a href="https://www.boe.es/informacion/aviso_legal/index.php#reutilizacion">condiciones de reutilización de la Agencia Estatal Boletín Oficial del Estado</a>.
        Solo la edición oficial de cada boletín tiene valor auténtico.
      </p>
      <p>
        Los logotipos identifican candidaturas y no implican respaldo al proyecto. Los de{" "}
        <a href="https://commons.wikimedia.org/wiki/File:LogoMenu.png">PSOE Andalucía</a> y{" "}
        <a href="https://commons.wikimedia.org/wiki/File:Logotip_Guanyem_Girona.jpg">Guanyem Girona</a>,
        de sus respectivas formaciones, se han reducido y convertido a WebP y conservan la licencia{" "}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Consulta los{" "}
        <a href="/partidos/README.md">créditos de los logotipos</a>.
      </p>
    </>,
  },
];

export default function Page() {
  return <LegalPage title="Aviso legal" intro="Conoce los límites de los datos y cómo pedir que revisemos una publicación." sections={sections} />;
}
