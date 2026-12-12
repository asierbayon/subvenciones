import assert from "node:assert/strict";
import { test } from "node:test";

// Run against a production build with a populated snapshot. Measure the entire
// decoded document, including the React payload, as link preview crawlers see it.
const server = process.env.TEST_SITE_URL;
const maxBytes = 500 * 1024;

for (const route of ["puertas-giratorias", "vinculos", "registro", "contratos", "fraccionamiento", "sociedades"]) {
  test(`Initial HTML for /alertas/${route} stays under 500 KiB with results`, { skip: !server }, async () => {
    const response = await fetch(new URL(`/alertas/${route}`, server), {
      headers: { "user-agent": "Twitterbot/1.0" },
      redirect: "error",
    });
    assert.equal(response.status, 200);
    const html = await response.text();
    const bytes = Buffer.byteLength(html);
    assert.ok(bytes < maxBytes, `Received ${bytes} bytes`);
    assert.ok(html.includes('aria-label="Paginación de alertas"'), "Expected a populated result page");
    if (route === "puertas-giratorias" || route === "vinculos") {
      assert.ok(html.includes('aria-haspopup="dialog"'));
      assert.ok(!html.includes("<dialog"), "Closed dialogs should render only on demand");
    }
  });
}
