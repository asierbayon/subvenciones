import assert from "node:assert/strict";
import { test } from "node:test";
import { cachedBudget, openBudgets, parseBudget, verifyBudget } from "../src/lib/project-budget.ts";

const call = { id: 927973, code: "726413" };
const payload = { id: 927973, codigoBDNS: "726413", presupuestoTotal: 100000 };
const response = fields => JSON.stringify({ ...payload, ...fields });

test("budgets require both identifiers, exact cents and explicit amounts", () => {
  assert.equal(parseBudget(response({}), call), 10000000);
  assert.equal(parseBudget(response({ presupuestoTotal: 0 }), call), 0);
  assert.equal(parseBudget(response({ presupuestoTotal: null }), call), null);
  assert.equal(parseBudget(response({ presupuestoTotal: 10.12 }), call), 1012);
  for (const fields of [{ id: 1 }, { codigoBDNS: "111111" }, { presupuestoTotal: undefined },
    { presupuestoTotal: "3000" }, { presupuestoTotal: -1 }, { presupuestoTotal: 1.235 }]) {
    assert.throws(() => parseBudget(response(fields), call));
  }
});

test("only verified data is stored and both identifiers must match on reuse", async t => {
  const db = openBudgets(":memory:");
  t.after(() => db.close());
  const fetch = t.mock.method(globalThis, "fetch", async url => {
    assert.equal(new URL(url).searchParams.get("numConv"), call.code);
    return new Response(response({}));
  });
  const budget = await verifyBudget(db, call);
  assert.equal(budget.cents, 10000000);
  assert.deepEqual(await verifyBudget(db, call).then(item => ({ ...item })), budget);
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal(cachedBudget(db, { ...call, id: 1 }), undefined);
  assert.equal(cachedBudget(db, { ...call, code: "123456" }), undefined);
  assert.equal(await verifyBudget(db, { ...call, code: "72&x=5" }), undefined);
});

test("an API failure or a mismatched record cannot become a zero budget", async t => {
  const db = openBudgets(":memory:");
  t.after(() => db.close());
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response(response({ id: 7 })));
  await assert.rejects(verifyBudget(db, call), /identidad/);
  assert.equal(cachedBudget(db, call), undefined);
  db.exec("UPDATE request_slot SET available=0");
  fetch.mock.mockImplementation(async () => new Response("", { status: 429 }));
  await assert.rejects(verifyBudget(db, call), /429/);
  assert.equal(cachedBudget(db, call), undefined);
  assert.ok(db.prepare("SELECT available FROM request_slot").get().available > Date.now() + 50000);
});
