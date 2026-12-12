// Run with Node 24. Resume an interrupted verification by reusing the same output file.
import { DatabaseSync } from "node:sqlite";
import { openBudgets, verifyBudget, cachedBudget } from "../src/lib/project-budget.ts";

if (!process.env.BDNS_BUDGETS_DB) throw new Error("Indica BDNS_BUDGETS_DB para guardar los presupuestos");
const source = new DatabaseSync(process.env.BDNS_DB || "data/bdns.sqlite", { readOnly: true });
const cache = openBudgets(process.env.BDNS_BUDGETS_DB);
const calls = source.prepare(`SELECT v.id,v.codigo_bdns AS code,p.cents IS NULL AS missing
  FROM project_call p JOIN convocatoria v ON v.id=p.call_id
  ORDER BY missing DESC, (p.search LIKE '%cafe%' AND p.search LIKE '%clima%') DESC,
    (p.search LIKE '%ceramica%') DESC, p.cents DESC,p.call_id DESC`).all();
source.close();
let failed = 0;
for (const call of calls) {
  if (cachedBudget(cache, call)) continue;
  try {
    if (!await verifyBudget(cache, call, true)) throw new Error("Sin respuesta verificada");
  } catch (error) {
    console.warn(call.code, error.message);
    failed++;
  }
}
console.log("Convocatorias:", calls.length, "sin verificar:", failed);
cache.close();
if (failed) process.exitCode = 1;
