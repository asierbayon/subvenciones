import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { setTimeout as wait } from "node:timers/promises";

export type Budget = { cents: number | null; checked: string };
type Call = { id: number; code: string };

export function parseBudget(raw: string, call: Call): number | null {
  const data = JSON.parse(raw);
  if (data?.id !== call.id || String(data.codigoBDNS) !== call.code) throw new Error("BDNS: identidad distinta");
  const amount = data.presupuestoTotal;
  if (amount === null) return null;
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount < 0) throw new Error("BDNS: presupuesto inválido");
  const cents = Math.round(amount * 100);
  if (!Number.isSafeInteger(cents) || cents / 100 !== amount) throw new Error("BDNS: precisión inválida");
  return cents;
}

// Separate from the immutable grant snapshot. Both the web server and the
// sequential importer share a single request slot and a backoff on throttling.
export function openBudgets(path: string) {
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA busy_timeout=2000;
    CREATE TABLE IF NOT EXISTS budget (
      id INTEGER, code TEXT, cents INTEGER, checked TEXT NOT NULL, sha256 TEXT NOT NULL,
      PRIMARY KEY (id, code)
    );
    CREATE TABLE IF NOT EXISTS request_slot (id INTEGER PRIMARY KEY, available INTEGER NOT NULL);
    INSERT OR IGNORE INTO request_slot VALUES(1,0);`);
  return db;
}

export function cachedBudget(db: DatabaseSync, { id, code }: Call): Budget | undefined {
  return db.prepare("SELECT cents,checked FROM budget WHERE id=? AND code=?").get(id, code) as Budget | undefined;
}

export async function verifyBudget(db: DatabaseSync, call: Call, background = false): Promise<Budget | undefined> {
  if (!/^[0-9]{1,20}$/.test(call.code) || !Number.isSafeInteger(call.id) || call.id < 1) return;
  const deadline = Date.now() + (background ? 300_000 : 22_000);
  const slot = db.prepare("UPDATE request_slot SET available=? WHERE id=1 AND available<=?");
  while (true) {
    const cached = cachedBudget(db, call);
    if (cached) return cached;
    const now = Date.now();
    if (now >= deadline) return;
    const next = Number(db.prepare("SELECT available FROM request_slot WHERE id=1").get()?.available);
    if (next <= now && slot.run(now + 15_000, now).changes) break;
    // A long upstream throttle must not leave a web request open.
    if (!background && next > now + 15_000) return;
    await wait(background ? 600 : 120 + Math.random() * 120);
  }
  let delay = 1000;
  try {
    const url = "https://www.subvenciones.gob.es/bdnstrans/api/convocatorias?vpd=GE&numConv=" + call.code;
    const response = await fetch(url, {
      headers: { "User-Agent": "PagasTu/1.0 (+https://pagastu.es)", Accept: "application/json" },
      signal: AbortSignal.timeout(10_000), cache: "no-store", redirect: "error",
    });
    if (!response.ok) {
      if (response.status === 429 || response.status === 403 || response.status >= 500) {
        delay = Math.max(60, Number(response.headers.get("retry-after")) || 0) * 1000;
      }
      throw new Error("BDNS HTTP " + response.status);
    }
    const raw = await response.text();
    const cents = parseBudget(raw, call);
    const checked = new Date().toISOString();
    db.prepare("INSERT OR REPLACE INTO budget VALUES(?,?,?,?,?)")
      .run(call.id, call.code, cents, checked, createHash("sha256").update(raw).digest("hex"));
    return { cents, checked };
  } finally {
    db.prepare("UPDATE request_slot SET available=? WHERE id=1").run(Date.now() + delay);
  }
}
