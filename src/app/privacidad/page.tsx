import Link from "next/link";
import { AnalyticsChoice } from "@/components/analytics";
import { Contact, LegalPage, Operator } from "@/components/legal-page";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata(
  "/privacidad",
  "Privacidad y cookies",
  "Datos públicos, navegación, opciones de analítica y derechos de protección de datos en PagasTú.es.",
);

const sections = [
  {
    id: "responsable",
    title: "Responsable",
    content: <Operator />,
  },
  {
    id: "cookies",
    title: "Cookies y analítica",
    content: <>
      <p>
        La aplicación no instala cookies publicitarias ni de seguimiento. Puedes rechazar la analítica
        y seguir utilizando todo el sitio.
      </p>
      <p>
        <strong>Solo con tu consentimiento</strong> usamos Umami Cloud para contar las visitas por sección.
        Enviamos el dominio y la sección, sin nombres de fichas, identificadores de expedientes, términos de
        búsqueda ni página de procedencia. Umami procesa la IP y datos del navegador para estimar la ubicación
        y distinguir visitas mediante un identificador temporal.
      </p>
      <AnalyticsChoice />
      <p>
        Guardamos tu elección y la fecha en este navegador (<code>pagastu.analytics.v1</code>) durante 180 días,
        tanto si aceptas como si rechazas. Puedes cambiarla aquí o borrar los datos del sitio.
        Retirar el consentimiento no afecta a la licitud del tratamiento anterior. El plazo de conservación de las estadísticas
        depende del <a href="https://docs.umami.is/docs/cloud/faq">plan de Umami Cloud</a>.
      </p>
    </>,
  },
  {
    id: "archivo",
    title: "Si apareces en el archivo",
    content: <>
      <p>
        Nuestro interés legítimo es facilitar el control ciudadano del gasto público. El índice de ayudas
        se centra en entidades jurídicas. Los boletines oficiales, el Registro Mercantil, los portales de
        contratación, las listas electorales y las actas públicas pueden identificar a personas por su nombre,
        cargo, candidatura, nombramientos, fechas o intervención en acuerdos. También pueden figurar
        domicilios sociales y los nombres de administradores y socios únicos.
      </p>
      <p>
        Los datos y cruces que publicamos son accesibles a cualquier persona, incluidos los buscadores.
        Conservamos los registros históricos mientras sean necesarios para reconstruir las decisiones y
        comprobar el destino de los fondos. Puedes pedir que revisemos la exactitud o la necesidad de mantener
        un dato concreto.
      </p>
      <p>
        Las coincidencias automáticas son pistas para comprobar. No tomamos decisiones automatizadas
        con efectos jurídicos sobre las personas. Consulta las <Link href="/fuentes">fuentes</Link> y
        la <Link href="/metodologia">metodología</Link>.
      </p>
    </>,
  },
  {
    id: "navegacion",
    title: "Navegación y consultas",
    content: <>
      <p>
        Para servir las páginas y prevenir abusos tratamos la IP, la dirección solicitada y datos técnicos
        del navegador por interés legítimo en la seguridad y disponibilidad del sitio. El servidor mantiene
        contadores temporales en memoria por IP o prefijo de red. Los descarta al recuperar el cupo y limpiar
        los contadores inactivos, o al reiniciarse.
      </p>
      <p>
        Las búsquedas y filtros forman parte de la dirección de la página. Pueden quedar en el historial,
        en registros técnicos o en enlaces que compartas. Evita introducir datos privados.
      </p>
      <p>
        Si nos escribes, usamos tu dirección, el mensaje y los documentos que aportes para atender la consulta
        por interés legítimo o cumplir las obligaciones legales de protección de datos y rectificación.
        Conservamos lo necesario para tramitarla y, si procede, atender responsabilidades durante los plazos legales.
      </p>
    </>,
  },
  {
    id: "proveedores",
    title: "Proveedores y transferencias",
    content: <p>
      Intervienen proveedores de alojamiento y distribución como <a href="https://vercel.com/legal/dpa">Vercel</a>,
      de correo como <a href="https://policies.google.com/privacy/frameworks?hl=es">Google</a> si nos escribes,
      y <a href="https://umami.is/dpa">Umami</a> si activas la analítica. Pueden tratar datos fuera del
      Espacio Económico Europeo, incluido Estados Unidos. Sus condiciones detallan las garantías aplicables,
      como decisiones de adecuación o cláusulas contractuales tipo. Puedes solicitar una copia de las
      garantías al responsable.
    </p>,
  },
  {
    id: "derechos",
    title: "Tus derechos",
    content: <>
      <p>
        Escribe a <Contact subject="Protección de datos" /> para pedir acceso, rectificación, supresión,
        limitación o, cuando proceda, portabilidad de tus datos. <strong>Puedes oponerte al tratamiento
        basado en interés legítimo</strong> por motivos relacionados con tu situación particular.
      </p>
      <p>
        Indica qué solicitas y, si se trata de una publicación, incluye su enlace. Evita adjuntar tu DNI
        de entrada. Si hay dudas razonables sobre tu identidad, podremos pedir la información necesaria
        para verificarla.
      </p>
      <p>
        Puedes reclamar ante la <a href="https://www.aepd.es/preguntas-frecuentes/13-reclamaciones-ante-aepd-y-ante-otros-organismos-competentes/FAQ-1301-como-puedo-interponer-una-reclamacion-si-han-vulnerado-mis-datos-de-caracter-personal">Agencia Española de Protección de Datos</a>{" "}
        u otra autoridad de control competente. Para avisarnos de un error en una ficha, consulta{" "}
        <Link href="/aviso-legal#rectificaciones">Contacto y rectificaciones</Link>.
      </p>
    </>,
  },
];

export default function Page() {
  return <LegalPage title="Privacidad y cookies" intro="Puedes consultar todo el archivo sin registrarte y sin activar la analítica." sections={sections} />;
}
