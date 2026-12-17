import { test, expect } from "@playwright/test";
import {
  accountWealthPaise,
  accountWealthToday,
  realWealthDate,
  createAccountWealth,
  updateAccountWealth,
  observeAccountWealth,
  closeAccountWealth,
  accountWealthQuery,
  accountWealthSnapshot,
  accountWealthHistory,
  accountWealthTotals,
  accountWealthTrend,
} from "../lib/account-wealth";
const id = () => crypto.randomUUID(),
  body = () => ({
    contractVersion: 1,
    id: id(),
    initialObservationId: id(),
    initialRevisionId: id(),
    kind: "asset",
    group: "cash_bank",
    name: "Savings",
    balance: "0.01",
    valuationDate: "2020-01-01",
    note: "",
  });
test("P7 wealth account-only exact decimal paise with zero and upper boundary; no exponent/commas/rounding", () => {
  expect(accountWealthPaise("0")).toBe(0);
  expect(accountWealthPaise("0.01")).toBe(1);
  expect(accountWealthPaise("99999999999.99")).toBe(9999999999999);
  for (const v of [
    "-1",
    "1e3",
    "1,000",
    "01",
    "1.001",
    "100000000000",
    "NaN",
    "Infinity",
    " 1",
  ])
    expect(() => accountWealthPaise(v)).toThrow();
});
test("P7 wealth real-date validation leap/year and Asia/Kolkata midnight rollover", () => {
  expect(realWealthDate("2020-02-29")).toBe(true);
  for (const v of [
    "2021-02-29",
    "2020-04-31",
    "1899-12-31",
    "2101-01-01",
    "2020-1-01",
  ])
    expect(realWealthDate(v)).toBe(false);
  expect(accountWealthToday(new Date("2026-12-31T18:30:00Z"))).toBe(
    "2027-01-01",
  );
  expect(accountWealthToday(new Date("2026-12-31T18:29:59Z"))).toBe(
    "2026-12-31",
  );
});
test("P7 wealth request schemas strict fields/group/name/date/balance and stable IDs", () => {
  expect(createAccountWealth.parse(body()).name).toBe("Savings");
  for (const patch of [
    { user_id: id() },
    { group: "credit_card" },
    { valuationDate: "2100-12-31" },
    { valuationDate: "2020-02-30" },
    { balance: "-1" },
    { initialRevisionId: "bad" },
    { name: "x".repeat(81) },
    { note: "x".repeat(241) },
    { contractVersion: 2 },
  ])
    expect(createAccountWealth.safeParse({ ...body(), ...patch }).success).toBe(
      false,
    );
  expect(
    updateAccountWealth.safeParse({
      contractVersion: 1,
      revision: 1,
      name: "New",
      archived: false,
      kind: "liability",
    }).success,
  ).toBe(false);
  expect(
    observeAccountWealth.safeParse({
      contractVersion: 1,
      id: id(),
      observationId: id(),
      itemRevision: 1,
      expectedObservationRevision: 0,
      valuationDate: "2020-01-01",
      balance: "0",
      note: "",
    }).success,
  ).toBe(true);
  expect(
    closeAccountWealth.safeParse({
      contractVersion: 1,
      id: id(),
      observationId: id(),
      observationRevisionId: id(),
      revision: 1,
      closedOn: "2020-01-01",
      expectedObservationRevision: 0,
    }).success,
  ).toBe(true);
});
test("P7 wealth bounded allowlisted snapshot/history/trend queries reject duplicate or unbounded input", () => {
  const q = (s: string, mode: "snapshot" | "history" | "trend" = "snapshot") =>
    accountWealthQuery(new URLSearchParams(s), mode);
  expect(q("asOf=2020-01-01")).toMatchObject({
    limit: 25,
    includeArchived: false,
  });
  expect(q("before=2020-01-01:123&limit=100", "history")).toMatchObject({
    beforeDate: "2020-01-01",
    beforeRevision: 123,
  });
  expect(q("endMonth=2020-02&count=24", "trend")).toEqual({
    endMonth: "2020-02",
    count: 24,
  });
  for (const s of [
    "asOf=2020-01-01&asOf=2020-01-02",
    "limit=101",
    "limit=1e2",
    "limit=01",
    "includeArchived=1",
    "after=bad",
    "owner=x",
    "asOf=2100-12-31",
  ])
    expect(() => q(s)).toThrow();
  for (const s of [
    "before=2020-02-30:1",
    "before=2020-01-01:0",
    "before=2020-01-01:2147483647",
    "limit=0",
  ])
    expect(() => q(s, "history")).toThrow();
  for (const s of [
    "endMonth=2100-01",
    "endMonth=2020-13",
    "count=25",
    "count=0",
  ])
    expect(() => q(s, "trend")).toThrow();
});
const totals = {
  assetsPaise: "100",
  liabilitiesPaise: "200",
  netWorthPaise: "-100",
  archivedAssetsPaise: "0",
  archivedLiabilitiesPaise: "200",
  itemCount: 2,
  knownCount: 1,
  staleCount: 0,
  incomplete: true,
};
test("P7 wealth aggregate output safe bigint conversion, debt subtracted exactly once and flags reconcile", () => {
  expect(accountWealthTotals.parse(totals).netWorthPaise).toBe(-100);
  for (const patch of [
    { assetsPaise: "9007199254740992" },
    { netWorthPaise: 300 },
    { knownCount: 3 },
    { staleCount: 2 },
    { archivedAssetsPaise: 101 },
    { incomplete: false },
  ])
    expect(accountWealthTotals.safeParse({ ...totals, ...patch }).success).toBe(
      false,
    );
});
test("P7 wealth output rejects inconsistent unknown/stale valuation and history item identities", () => {
  const row = {
    id: id(),
    kind: "asset",
    group: "cash_bank",
    name: "Savings",
    currency: "INR",
    archived: false,
    closedOn: null,
    closeOperationId: null,
    revision: 1,
    createdAt: "2020-01-01T00:00:00Z",
    updatedAt: "2020-01-01T00:00:00Z",
    valuePaise: null,
    valuationDate: null,
    observationId: null,
    observationRevisionId: null,
    observationRevision: null,
    ageDays: null,
    stale: false,
  };
  const s = {
    contractVersion: 1,
    asOf: "2020-02-06",
    totals,
    items: [row],
    nextCursor: null,
  };
  expect(accountWealthSnapshot.safeParse(s).success).toBe(true);
  for (const patch of [
    { stale: true },
    { valuePaise: 1 },
    { ageDays: 1 },
    { closedOn: "2020-02-01" },
  ])
    expect(
      accountWealthSnapshot.safeParse({ ...s, items: [{ ...row, ...patch }] })
        .success,
    ).toBe(false);
  expect(
    accountWealthHistory.safeParse({
      contractVersion: 1,
      itemId: id(),
      itemRevision: 1,
      closedOn: null,
      closeOperationId: null,
      totalRevisions: 1,
      totalDates: 2,
      rows: [],
      nextCursor: null,
    }).success,
  ).toBe(false);
});
test("P7 wealth trend payload dates ordered, bounded and totals checked", () => {
  expect(
    accountWealthTrend.safeParse({
      contractVersion: 1,
      points: [
        { asOf: "2020-01-31", totals },
        { asOf: "2020-02-29", totals },
      ],
    }).success,
  ).toBe(true);
  expect(
    accountWealthTrend.safeParse({
      contractVersion: 1,
      points: [
        { asOf: "2020-02-29", totals },
        { asOf: "2020-01-31", totals },
      ],
    }).success,
  ).toBe(false);
  expect(
    accountWealthTrend.safeParse({ contractVersion: 1, points: [] }).success,
  ).toBe(false);
});
