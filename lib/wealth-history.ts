import { validDate } from "./data";
import { currentWealth, kolkataToday, type WealthStore } from "./wealth";
export function validateWealthAsOf(asOf: string, today = kolkataToday()) {
  if (!validDate(asOf) || !validDate(today))
    throw new Error("Choose a real as-of date between 1900 and 2100.");
  if (asOf > today)
    throw new Error("As-of dates cannot be in the future in Asia/Kolkata.");
  return asOf;
}
export function historicalWealth(
  store: WealthStore,
  asOf: string,
  today = kolkataToday(),
) {
  validateWealthAsOf(asOf, today);
  const summary = currentWealth(store, asOf),
    knownCount = summary.rows.filter((r) => r.value !== null).length;
  return {
    ...summary,
    asOf,
    knownCount,
    itemCount: summary.rows.length,
    empty: summary.rows.length === 0,
    complete: summary.rows.length > 0 && !summary.incomplete,
  };
}
export function lastCompletedWealthMonth(
  today = kolkataToday(),
): string | null {
  validateWealthAsOf(today, today);
  const [y, m] = today.split("-").map(Number);
  if (y === 1900 && m === 1) return null;
  return `${m === 1 ? y - 1 : y}-${String(m === 1 ? 12 : m - 1).padStart(2, "0")}`;
}
export function wealthMonthEnd(month: string) {
  if (!/^\d{4}-(?:0[1-9]|1[0-2])$/.test(month) || !validDate(`${month}-01`))
    throw new Error("Choose a valid month from 1900 through 2100.");
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}
export function wealthMonthEnds(
  endMonth: string,
  count = 12,
  today = kolkataToday(),
) {
  validateWealthAsOf(today, today);
  wealthMonthEnd(endMonth);
  if (!Number.isInteger(count) || count < 1 || count > 24)
    throw new Error("Choose a trend range of 1–24 months.");
  if (endMonth >= today.slice(0, 7))
    throw new Error(
      "Month-end trends use completed months only. The current month is not a completed month-end.",
    );
  const [year, month] = endMonth.split("-").map(Number),
    end = year * 12 + month - 1;
  return Array.from(
    { length: Math.min(count, end - 1900 * 12 + 1) },
    (_, i) => {
      const n = end - Math.min(count, end - 1900 * 12 + 1) + 1 + i;
      return wealthMonthEnd(
        `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, "0")}`,
      );
    },
  );
}
export function wealthMonthEndTrend(
  store: WealthStore,
  endMonth: string,
  count = 12,
  today = kolkataToday(),
) {
  // At most 24 projections over the bounded local envelope, never a second saved total dataset.
  return wealthMonthEnds(endMonth, count, today).map((asOf) =>
    historicalWealth(store, asOf, today),
  );
}
export function wealthObservationPage(
  store: WealthStore,
  itemId: string,
  page = 1,
  pageSize = 25,
  today = kolkataToday(),
) {
  validateWealthAsOf(today, today);
  if (!store.items.some((i) => i.id === itemId))
    throw new Error("This item is no longer available.");
  if (
    !Number.isInteger(page) ||
    page < 1 ||
    page > 50000 ||
    !Number.isInteger(pageSize) ||
    pageSize < 1 ||
    pageSize > 100
  )
    throw new Error(
      "History pages require a positive page and 1–100 revisions per page.",
    );
  const all = store.observations
    .filter((o) => o.itemId === itemId)
    .sort(
      (a, b) =>
        b.valuationDate.localeCompare(a.valuationDate) ||
        b.revision - a.revision ||
        b.id.localeCompare(a.id),
    );
  const pages = Math.max(1, Math.ceil(all.length / pageSize));
  if (page > pages)
    throw new Error(
      "This history page is out of range. Return to the first page.",
    );
  const latest = new Map<string, number>();
  for (const o of all)
    latest.set(
      o.observationId,
      Math.max(latest.get(o.observationId) ?? 0, o.revision),
    );
  return {
    page,
    pageSize,
    pages,
    totalRevisions: all.length,
    totalDates: latest.size,
    rows: all.slice((page - 1) * pageSize, page * pageSize).map((o) => ({
      observation: o,
      currentRevision: o.revision === latest.get(o.observationId),
      future: o.valuationDate > today,
    })),
  };
}
export type HistoricalWealth = ReturnType<typeof historicalWealth>;
