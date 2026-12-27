import { test, expect } from "@playwright/test";
import {
  loanPaise,
  createLoan,
  repayLoan,
  loanQuery,
  loanSnapshot,
  loanToday,
} from "../lib/personal-loans";
const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const base = {
  contractVersion: 1,
  id,
  direction: "lent",
  person: "Asha",
  relationship: "family",
  amount: "1000.01",
  loanDate: "2026-01-01",
  dueDate: null,
  note: "",
};
test("loan money uses exact positive paise and rejects coercion, overflow and fractional paise", () => {
  expect(loanPaise("1000.01")).toBe(100001);
  expect(loanPaise("99999999.99")).toBe(9999999999);
  for (const value of [
    "0",
    "-1",
    "1.001",
    "1e3",
    "01",
    "1,000",
    " 10",
    "100000000",
  ])
    expect(() => loanPaise(value)).toThrow();
});
test("loans require real dates, bounded identity and strict fields", () => {
  expect(createLoan.safeParse(base).success).toBe(true);
  for (const change of [
    { user_id: id },
    { person: "\u0000" },
    { amount: "0" },
    { loanDate: "2026-02-30" },
    { loanDate: "2100-01-01" },
    { dueDate: "2025-12-31" },
    { relationship: "bank" },
    { direction: "income" },
    { contractVersion: 2 },
  ])
    expect(createLoan.safeParse({ ...base, ...change }).success).toBe(false);
});
test("repayments reject unexpected ownership, floats, invalid dates and stale revisions", () => {
  const p = {
    contractVersion: 1,
    revision: 1,
    id,
    amount: "0.01",
    date: "2026-01-01",
    note: "",
  };
  expect(repayLoan.safeParse(p).success).toBe(true);
  for (const change of [
    { revision: 0 },
    { revision: "1" },
    { amount: "0" },
    { amount: "1.001" },
    { user_id: id },
    { date: "2100-01-01" },
  ])
    expect(repayLoan.safeParse({ ...p, ...change }).success).toBe(false);
});
test("loan query bounds reads and rejects duplicate/unknown selectors", () => {
  expect(loanQuery(new URLSearchParams())).toEqual({
    direction: "all",
    status: "all",
    search: "",
    limit: 25,
  });
  for (const q of [
    "limit=101",
    "limit=0",
    "limit=2&limit=3",
    "user_id=x",
    "status=paid",
    "after=invalid",
    "search=" + "x".repeat(81),
  ])
    expect(() => loanQuery(new URLSearchParams(q))).toThrow();
  expect(loanToday(new Date("2026-01-01T20:00:00Z"))).toBe("2026-01-02");
});
test("loan reads fail closed instead of presenting malformed balances as empty or paid", () => {
  expect(loanSnapshot.safeParse({ items: [], totals: {} }).success).toBe(false);
});

test("validated SQL money safely round-trips through API JSON and client validation", () => {
  const raw = {
    contractVersion: 1,
    asOf: "2026-01-02",
    items: [],
    count: 0,
    nextCursor: null,
    totals: {
      lentOutstanding: "0",
      borrowedOutstanding: "10",
      lentOverdue: "0",
      borrowedOverdue: "0",
    },
  };
  const parsed = loanSnapshot.parse(raw);
  expect(loanSnapshot.parse(JSON.parse(JSON.stringify(parsed)))).toEqual(
    parsed,
  );
  for (const value of [0.1, -1, Number.MAX_SAFE_INTEGER + 1, "1.01", "-1"])
    expect(
      loanSnapshot.safeParse({
        ...raw,
        totals: { ...raw.totals, lentOutstanding: value },
      }).success,
    ).toBe(false);
});
