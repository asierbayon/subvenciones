import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
import { test } from "node:test";
import { archivedBudget, cachedBudget, openBudgets, parseBudget, verifyBudget } from "../src/lib/project-budget.ts";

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

for (const outcome of ["busy", "verified", "throttled"]) {
  test(`an expired request cannot overwrite its successor while ${outcome}`, async t => {
    const directory = mkdtempSync(join(tmpdir(), "budget-race-"));
    const path = join(directory, "budget.sqlite");
    const web = openBudgets(path);
    const importer = openBudgets(path);
    t.after(() => {
      web.close();
      importer.close();
      rmSync(directory, { recursive: true });
    });
    const first = Promise.withResolvers();
    const second = Promise.withResolvers();
    const responses = [first, second];
    t.mock.method(globalThis, "fetch", () => responses.shift().promise);
    let now = Date.now();
    t.mock.method(Date, "now", () => now);
    const old = verifyBudget(web, call);
    now += 16_000; // A paused process resumes after another connection takes over.
    const current = verifyBudget(importer, call, true);
    const success = () => second.resolve(new Response(response({ presupuestoTotal: 20 })));
    if (outcome === "verified") {
      success();
      await current;
    } else if (outcome === "throttled") {
      second.resolve(new Response("", { status: 429, headers: { "retry-after": "120" } }));
      await assert.rejects(current, /429/);
    }
    const slot = () => web.prepare("SELECT available FROM request_slot").get().available;
    const before = slot();
    first.resolve(new Response(response({ presupuestoTotal: 10 })));
    const late = await old;
    assert.equal(slot(), before);
    assert.equal(late?.cents, outcome === "verified" ? 2000 : undefined);
    assert.equal(cachedBudget(web, call)?.cents, late?.cents);
    if (outcome === "busy") {
      success();
      assert.equal((await current).cents, 2000);
    }
  });
}

test("an unchanged replay makes the original snapshot current again", t => {
  const db = openBudgets(":memory:");
  t.after(() => db.close());
  db.exec(`CREATE TABLE official_call(snapshot_id,call_id,call_number,raw_json);
    CREATE TABLE official_attempt(id,snapshot_id,status,attempted_at);
    INSERT INTO official_attempt VALUES (1,1,'ok','day1'),(2,2,'ok','day2'),(3,1,'ok','day3'),(4,NULL,'error','day4')`);
  for (const id of [1, 2]) db.prepare("INSERT INTO official_call VALUES(?,?,?,?)")
    .run(id, call.id, call.code, response({ presupuestoTotal: id }));
  assert.deepEqual(archivedBudget(db, call), { cents: 100, checked: "day3" });
});

test("an HTTP date is honored and an unrepresentable delay cannot poison the slot", async t => {
  const db = openBudgets(":memory:");
  t.after(() => db.close());
  const now = 1800000000000;
  t.mock.method(Date, "now", () => now);
  const headers = [new Date(now + 120000).toUTCString(), "9".repeat(400)];
  t.mock.method(globalThis, "fetch", async () => new Response("", {
    status: 429, headers: { "retry-after": headers.shift() },
  }));
  for (const delay of [120000, 60000]) {
    db.exec("UPDATE request_slot SET available=0");
    await assert.rejects(verifyBudget(db, call), /429/);
    assert.equal(db.prepare("SELECT available FROM request_slot").get().available, now + delay);
  }
});
