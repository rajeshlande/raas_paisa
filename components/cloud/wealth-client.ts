import {
  accountWealthSnapshot,
  accountWealthHistory,
  accountWealthTrend,
  accountWealthToday,
  realWealthDate,
} from "@/lib/account-wealth";
import {
  wealthDateContext,
  type AccountWealthItem,
} from "@/lib/account-wealth-ui";
import { request, AccountRequestError } from "./request";
export async function wealthSnapshot(
  asOf = accountWealthToday(),
  limit = 25,
  after: string | null = null,
  includeArchived = false,
  signal?: AbortSignal,
) {
  const p = new URLSearchParams({
    asOf,
    limit: String(limit),
    includeArchived: String(includeArchived),
  });
  if (after) p.set("after", after);
  return accountWealthSnapshot.parse(
    await request("/api/finance/wealth?" + p, "GET", undefined, signal),
  );
}
export async function wealthHistory(
  itemId: string,
  limit = 25,
  before: string | null = null,
  signal?: AbortSignal,
) {
  const p = new URLSearchParams({ limit: String(limit) });
  if (before) p.set("before", before);
  return accountWealthHistory.parse(
    await request(
      `/api/finance/wealth/items/${itemId}/observations?${p}`,
      "GET",
      undefined,
      signal,
    ),
  );
}
export async function wealthTrend(
  endMonth: string,
  count: number,
  signal?: AbortSignal,
) {
  return accountWealthTrend.parse(
    await request(
      `/api/finance/wealth/trends?${new URLSearchParams({ endMonth, count: String(count) })}`,
      "GET",
      undefined,
      signal,
    ),
  );
}
export async function findWealthItem(id: string) {
  const s = await wealthSnapshot(accountWealthToday(), 100, null, true);
  const item = s.items.find((i) => i.id === id);
  if (!item)
    throw new Error("This account item is unavailable. Your input is kept.");
  return item;
}
export async function loadWealthDate(
  base: AccountWealthItem,
  date: string,
  signal?: AbortSignal,
) {
  if (!realWealthDate(date)) throw new Error("Choose a real valuation date.");
  const latest = await wealthHistory(base.id, 1, null, signal);
  /* Revisions are at most 50,000 under the retained owner capacity, below this upper cursor. */ const selected =
    await wealthHistory(base.id, 1, `${date}:2147483646`, signal);
  return wealthDateContext(base, latest, selected, date);
}
export type WealthAttempt = {
  mode: "create" | "metadata" | "observe" | "close";
  itemId: string;
  revisionId?: string;
  operationId?: string;
  date?: string;
  name?: string;
  archived?: boolean;
  openingRevision?: number;
  amountPaise?: number;
  note?: string;
  kind?: string;
  group?: string;
};
export async function checkWealthAttempt(attempt: WealthAttempt) {
  if (attempt.mode === "metadata") {
    const i = await findWealthItem(attempt.itemId);
    return (
      i.revision > (attempt.openingRevision ?? 0) &&
      i.name === attempt.name &&
      i.archived === attempt.archived
    );
  }
  let h;
  try {
    h = await wealthHistory(
      attempt.itemId,
      100,
      attempt.date ? `${attempt.date}:2147483646` : null,
    );
  } catch (e) {
    if (e instanceof AccountRequestError && e.status === 404) return false;
    throw e;
  }
  if (attempt.mode === "close")
    return (
      h.closeOperationId === attempt.operationId && h.closedOn === attempt.date
    );
  for (let n = 0; n <= 500; n++) {
    const found = h.rows.find((o) => o.id === attempt.revisionId);
    if (found) {
      if (
        found.valuationDate !== attempt.date ||
        found.amountPaise !== attempt.amountPaise ||
        found.note !== attempt.note
      )
        throw new Error(
          "These stable IDs already exist with different values. Review saved history before starting a new operation; no retry was sent.",
        );
      if (attempt.mode === "create") {
        const item = await findWealthItem(attempt.itemId);
        if (
          item.name !== attempt.name ||
          item.kind !== attempt.kind ||
          item.group !== attempt.group
        )
          throw new Error(
            "The initial revision is saved, but item details differ. Review the current account item; no duplicate was created.",
          );
      }
      return true;
    }

    if (
      !h.nextCursor ||
      (attempt.date && h.rows.at(-1)!.valuationDate < attempt.date)
    )
      return false;
    h = await wealthHistory(attempt.itemId, 100, h.nextCursor);
  }
  throw new Error(
    "History changed during the check. Keep your stable IDs and check again; no retry was sent.",
  );
}
