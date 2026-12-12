import { getDb } from "@/lib/db";
import { cachedBudget, openBudgets, parseBudget, verifyBudget, type Budget } from "@/lib/project-budget";

let store: ReturnType<typeof openBudgets> | undefined;

async function archivedBudget(id: number, code: string): Promise<Budget | undefined> {
  const db = await getDb();
  if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='official_call'").get()) return;
  const row = db.prepare(`SELECT c.raw_json, s.retrieved_at FROM official_call c
    JOIN official_snapshot s ON s.id=c.snapshot_id
    WHERE c.call_id=? AND c.call_number=? ORDER BY s.retrieved_at DESC,s.id DESC LIMIT 1`).get(id, code);
  if (!row) return;
  try {
    return { cents: parseBudget(String(row.raw_json), { id, code }), checked: String(row.retrieved_at) };
  } catch {
    return;
  }
}

// The immutable snapshot can contain an earlier official response. Keep its
// actual date if the newer verification is unavailable.
export async function callBudget(id: number, code: string, lookup: boolean) {
  const call = { id, code };
  const archived = await archivedBudget(id, code);
  try {
    store ??= openBudgets(process.env.BDNS_BUDGETS_DB || ":memory:");
    const cached = cachedBudget(store, call);
    if (cached) return archived && archived.checked > cached.checked ? archived : cached;
    if (!lookup || archived?.cents != null) return archived;
    return await verifyBudget(store, call) ?? archived;
  } catch {
    return archived;
  }
}
