import { getDb } from "@/lib/db";
import { archivedBudget, cachedBudget, openBudgets, verifyBudget } from "@/lib/project-budget";

let store: ReturnType<typeof openBudgets> | undefined;

// The immutable snapshot can contain an earlier official response. Keep its
// actual date if the newer verification is unavailable.
export async function callBudget(id: number, code: string, lookup: boolean) {
  const call = { id, code };
  const archived = archivedBudget(await getDb(), call);
  try {
    store ??= openBudgets(process.env.BDNS_BUDGETS_DB || ":memory:");
    const cached = cachedBudget(store, call);
    if (cached) return archived && Date.parse(archived.checked) > Date.parse(cached.checked) ? archived : cached;
    if (!lookup || archived?.cents != null) return archived;
    return await verifyBudget(store, call) ?? archived;
  } catch {
    return archived;
  }
}
