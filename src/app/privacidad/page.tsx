import { AnalyticsChoice } from "@/components/analytics";

export const metadata = {
  title: "Privacidad y cookies",
  description: "Elige si quieres compartir estadísticas de navegación con PagasTú.es.",
};

export default function PrivacyPage() {
  return (
    <article id="cookies" className="max-w-3xl space-y-5 leading-relaxed [&_a]:text-accent [&_a]:underline">
      <h1 className="section-title">Privacidad y cookies</h1>
      <p>Puedes consultar todo el archivo sin activar la analítica. No usamos cookies de seguimiento.</p>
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
    </article>
  );
}
