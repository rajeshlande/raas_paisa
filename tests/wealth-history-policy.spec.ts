import { test, expect } from "@playwright/test";
import { performance } from "node:perf_hooks";
import {
  historicalWealth,
  lastCompletedWealthMonth,
  validateWealthAsOf,
  wealthMonthEnd,
  wealthMonthEnds,
  wealthMonthEndTrend,
  wealthObservationPage,
} from "../lib/wealth-history";
import {
  applyWealthCommand,
  emptyWealth,
  MAX_BALANCE,
  observationOn,
  readWealthStore,
  WEALTH_KEY,
  type WealthStore,
} from "../lib/wealth";
import {
  addItem,
  valuation,
  historyFixture,
  TODAY,
  NOW,
} from "./wealth-history-fixture";
for (const date of [
  "2026-02-29",
  "1900-02-29",
  "1899-12-31",
  "2101-01-01",
  "2026-12-08",
  "2027-01-01",
  "2026-1-01",
  "",
]) {
  test(`P6 rejects invalid/future as-of ${date || "empty"}`, () => {
    expect(() => historicalWealth(emptyWealth(), date, TODAY)).toThrow();
  });
}
test("P6 real leap dates and earliest supported day remain valid", () => {
  expect(validateWealthAsOf("2000-02-29", TODAY)).toBe("2000-02-29");
  expect(historicalWealth(emptyWealth(), "1900-01-01", TODAY)).toMatchObject({
    empty: true,
    complete: false,
    knownCount: 0,
  });
});
test("P6 unknown pre-first values, first known day and latest corrections never sum revisions", () => {
  const { store, bank } = historyFixture();
  const before = historicalWealth(store, "2026-08-31", TODAY);
  expect(before).toMatchObject({
    knownCount: 0,
    incomplete: true,
    complete: false,
  });
  expect(before.rows.every((r) => r.value === null)).toBe(true);
  const first = historicalWealth(store, "2026-09-01", TODAY);
  expect(first).toMatchObject({
    assetsPaise: 120002,
    liabilitiesPaise: 50001,
    netWorthPaise: 70001,
    knownCount: 2,
    incomplete: true,
  });
  expect(first.rows.find((r) => r.item.id === bank)?.value?.revision).toBe(2);
});
test("P6 archive never removes historical or current totals", () => {
  const { store, bank } = historyFixture();
  const original = JSON.stringify(store);
  expect(historicalWealth(store, "2026-11-30", TODAY)).toMatchObject({
    assetsPaise: 200006,
    liabilitiesPaise: 0,
    netWorthPaise: 200006,
    complete: true,
  });
  expect(store.items.find((i) => i.id === bank)?.archived).toBe(true);
  expect(JSON.stringify(store)).toBe(original);
});
test("P6 stale threshold uses chosen historical day, not wall-clock today", () => {
  const store = addItem(emptyWealth(), "Bank", "2026-09-01");
  expect(historicalWealth(store, "2026-10-06", TODAY).staleCount).toBe(0);
  expect(historicalWealth(store, "2026-10-07", TODAY).staleCount).toBe(1);
  expect(historicalWealth(store, "2026-09-01", TODAY).staleCount).toBe(0);
});
test("P6 closure keeps earlier values; old correction restates history only", () => {
  let { store, card } = historyFixture();
  expect(historicalWealth(store, "2026-11-29", TODAY).liabilitiesPaise).toBe(
    50001,
  );
  expect(historicalWealth(store, "2026-11-30", TODAY).liabilitiesPaise).toBe(0);
  store = valuation(store, card, "2026-09-01", "700.02");
  expect(historicalWealth(store, "2026-11-29", TODAY).liabilitiesPaise).toBe(
    70002,
  );
  expect(historicalWealth(store, TODAY, TODAY).liabilitiesPaise).toBe(0);
  expect(() => valuation(store, card, "2026-11-30", "1")).toThrow();
  expect(() => valuation(store, card, "2026-12-01", "0")).toThrow();
});
test("P6 same-date closure appends zero correction, retains original revision", () => {
  let store = addItem(emptyWealth(), "Bank", "2026-11-30", "15.99");
  const id = store.items[0].id;
  store = valuation(store, id, "2026-11-30", "0", true);
  const page = wealthObservationPage(store, id, 1, 25, TODAY);
  expect(
    page.rows.map((r) => [r.observation.amountPaise, r.currentRevision]),
  ).toEqual([
    [0, true],
    [1599, false],
  ]);
  expect(page.totalDates).toBe(1);
  expect(historicalWealth(store, "2026-11-29", TODAY).knownCount).toBe(0);
});
test("P6 future persisted observations excluded from snapshots and completed trends", () => {
  const { store, bank } = historyFixture();
  const future = {
    ...store,
    observations: [
      ...store.observations,
      {
        ...store.observations[0],
        id: crypto.randomUUID(),
        observationId: crypto.randomUUID(),
        valuationDate: "2027-01-01",
        revision: 1,
        amountPaise: 999999,
      },
    ],
  };
  expect(historicalWealth(future, TODAY, TODAY).netWorthPaise).toBe(200006);
  expect(
    wealthMonthEndTrend(future, "2026-11", 3, TODAY).at(-1)?.netWorthPaise,
  ).toBe(200006);
  expect(wealthObservationPage(future, bank, 1, 25, TODAY).rows[0].future).toBe(
    true,
  );
});
test("P6 month ends handle leap/century/year boundaries and clip at 1900", () => {
  expect(wealthMonthEnd("2000-02")).toBe("2000-02-29");
  expect(wealthMonthEnd("1900-02")).toBe("1900-02-28");
  expect(wealthMonthEnds("2026-01", 3, TODAY)).toEqual([
    "2025-11-30",
    "2025-12-31",
    "2026-01-31",
  ]);
  expect(wealthMonthEnds("1900-02", 24, TODAY)).toEqual([
    "1900-01-31",
    "1900-02-28",
  ]);
  expect(lastCompletedWealthMonth("1900-01-01")).toBeNull();
  expect(lastCompletedWealthMonth("2026-01-01")).toBe("2025-12");
  expect(lastCompletedWealthMonth(TODAY)).toBe("2026-11");
});
for (const [end, count] of [
  ["2026-12", 12],
  ["2027-01", 12],
  ["2026-11", 0],
  ["2026-11", 25],
  ["2026-11", 1.5],
  ["2026-13", 3],
  ["1899-12", 3],
] as const) {
  test(`P6 bounded completed-month trend ${end}/${count}`, () => {
    expect(() => wealthMonthEnds(end, count, TODAY)).toThrow();
  });
}
test("P6 monthly values reconcile per-item snapshots, no mutation or parallel totals", () => {
  const { store } = historyFixture(),
    before = JSON.stringify(store);
  const trend = wealthMonthEndTrend(store, "2026-11", 3, TODAY);
  expect(trend.map((r) => [r.netWorthPaise, r.knownCount, r.complete])).toEqual(
    [
      [70001, 2, false],
      [100002, 2, false],
      [200006, 3, true],
    ],
  );
  for (const row of trend)
    expect(row).toEqual(historicalWealth(store, row.asOf, TODAY));
  expect(JSON.stringify(store)).toBe(before);
});
test("P6 revision history pagination is bounded and lossless, logical dates not duplicate counted", () => {
  let { store, bank } = historyFixture();
  for (let n = 0; n < 30; n++)
    store = valuation(store, bank, "2026-09-01", String(2000 + n));
  const a = wealthObservationPage(store, bank, 1, 25, TODAY),
    b = wealthObservationPage(store, bank, 2, 25, TODAY);
  expect(a).toMatchObject({ totalRevisions: 34, totalDates: 3, pages: 2 });
  expect(
    new Set([...a.rows, ...b.rows].map((r) => r.observation.id)).size,
  ).toBe(34);
  expect(
    a.rows
      .filter((r) => r.observation.valuationDate === "2026-09-01")
      .map((r) => r.observation.revision),
  ).toEqual(Array.from({ length: 23 }, (_, i) => 32 - i));
  expect([...a.rows, ...b.rows].filter((r) => r.currentRevision)).toHaveLength(
    3,
  );
  expect(observationOn(store, bank, "2026-09-01")?.amountPaise).toBe(202900);
  expect(() => wealthObservationPage(store, bank, 3, 25, TODAY)).toThrow(
    /out of range/,
  );
  expect(() => wealthObservationPage(store, bank, 1, 101, TODAY)).toThrow();
  expect(() => wealthObservationPage(store, "unknown", 1, 25, TODAY)).toThrow();
});
test("P6 large exact paise totals, liabilities subtracted once and negative history", () => {
  let store = emptyWealth();
  for (let i = 0; i < 100; i++)
    store = addItem(
      store,
      `Item ${i}`,
      "2026-09-01",
      "99999999999.99",
      i >= 49,
    );
  const s = historicalWealth(store, "2026-11-30", TODAY);
  expect(s.assetsPaise).toBe(49 * MAX_BALANCE);
  expect(s.liabilitiesPaise).toBe(51 * MAX_BALANCE);
  expect(s.netWorthPaise).toBe(-2 * MAX_BALANCE);
  expect(Number.isSafeInteger(s.netWorthPaise)).toBe(true);
});
test("P6 expected revision fences remain enforced for historical corrections", () => {
  const { store, bank } = historyFixture(),
    previous = observationOn(store, bank, "2026-09-01")!;
  const command = {
    kind: "balance" as const,
    expectedStoreRevision: store.revision,
    itemId: bank,
    itemRevision: store.items[0].revision,
    id: crypto.randomUUID(),
    observationId: previous.observationId,
    valuationDate: "2026-09-01",
    expectedObservationRevision: previous.revision,
    balance: "1.01",
    note: "Correction",
  };
  for (const key of [
    "expectedStoreRevision",
    "itemRevision",
    "expectedObservationRevision",
  ] as const)
    expect(() =>
      applyWealthCommand(store, { ...command, [key]: command[key] - 1 }, NOW),
    ).toThrow();
});
test("P6 maximum retained envelope history/trends remain bounded without deleting revisions", () => {
  const { store, bank } = historyFixture();
  const seed = store.observations.find((o) => o.itemId === bank)!;
  const observations = Array.from({ length: 50000 }, (_, i) => ({
    ...seed,
    id: crypto.randomUUID(),
    revision: i + 1,
    amountPaise: 100 + i,
  }));
  const candidate: WealthStore = {
    ...store,
    revision: 50000,
    items: [{ ...store.items[0], revision: 50000 }],
    observations,
  };
  const raw = JSON.stringify(candidate),
    start = performance.now();
  const large = readWealthStore({
    getItem: (key) => (key === WEALTH_KEY ? raw : null),
  });
  const before = large.observations.length;
  const page = wealthObservationPage(large, bank, 1, 25, TODAY);
  const trend = wealthMonthEndTrend(large, "2026-11", 24, TODAY);
  expect(page.rows).toHaveLength(25);
  expect(page.totalRevisions).toBe(50000);
  expect(trend).toHaveLength(24);
  expect(trend.at(-1)?.rows[0].value?.amountPaise).toBe(50099);
  expect(large.observations.length).toBe(before);
  expect(performance.now() - start).toBeLessThan(3000);
});
