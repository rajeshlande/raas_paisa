import { test, expect } from "@playwright/test";
import {
  applyBudgetCommand,
  BUDGET_KEY,
  MANIFEST_KEY,
  budgetSummary,
  kolkataMonth,
  parseBudgetLimit,
  readBudgetStore,
  validBudgetMonth,
  type BudgetCommand,
  type BudgetStore,
} from "../lib/budgets";
import type { Transaction } from "../lib/data";
const now = new Date("2026-12-07T12:00:00Z");
const id = "b3e524ba-d5ad-4c49-b97e-b503c535b2b8";
const empty = (): BudgetStore => ({
  schemaVersion: 1,
  revision: 0,
  updatedAt: null,
  budgets: [],
});
const create = (changes: Partial<BudgetCommand> = {}): BudgetCommand =>
  ({
    kind: "save",
    id,
    month: "2026-12",
    limit: "100.00",
    expectedStoreRevision: 0,
    recordRevision: 0,
    confirmPastEdit: false,
    ...changes,
  }) as BudgetCommand;
for (const [input, expected] of [
  ["0.01", 1],
  ["1", 100],
  ["12.34", 1234],
  ["99999999.99", 9999999999],
] as const)
  test(`B01 exact INR parser: ${input}`, () =>
    expect(parseBudgetLimit(input)).toBe(expected));
for (const input of [
  "0",
  "0.00",
  "-1",
  "+1",
  "1e2",
  "1,000",
  "01",
  ".5",
  " 1",
  "1 ",
  "1.234",
  "100000000",
  "NaN",
  "Infinity",
  "",
])
  test(`B01 rejects invalid cap ${JSON.stringify(input)}`, () =>
    expect(() => parseBudgetLimit(input)).toThrow());
for (const [month, valid] of [
  ["1900-01", true],
  ["2100-12", true],
  ["1899-12", false],
  ["2101-01", false],
  ["2026-00", false],
  ["2026-13", false],
  ["2026-1", false],
] as const)
  test(`B06 bounded month ${month}`, () =>
    expect(validBudgetMonth(month)).toBe(valid));
test("B06 past/current uses Kolkata month across UTC rollover", () => {
  expect(kolkataMonth(new Date("2026-11-30T18:29:59Z"))).toBe("2026-11");
  expect(kolkataMonth(new Date("2026-11-30T18:30:00Z"))).toBe("2026-12");
  expect(() =>
    applyBudgetCommand(empty(), create({ month: "2026-11" }), now),
  ).toThrow(/Confirm this past/);
  const past = applyBudgetCommand(
    empty(),
    create({ month: "2026-11", confirmPastEdit: true }),
    now,
  );
  expect(past.budgets[0].month).toBe("2026-11");
  expect(() =>
    applyBudgetCommand(
      past,
      {
        kind: "delete",
        id,
        month: "2026-11",
        recordRevision: 1,
        expectedStoreRevision: 1,
        confirmPastEdit: false,
      },
      now,
    ),
  ).toThrow(/Confirm this past/);
  expect(() =>
    applyBudgetCommand(empty(), create(), new Date("2026-12-31T18:30:00Z")),
  ).toThrow(/Confirm this past/);
});
const expense = (amount: number, date = "2026-12-31"): Transaction => ({
  id: `x-${amount}-${date}`,
  amount,
  date,
  type: "expense",
  title: "Expense",
  category: "Unmapped",
  method: "Cash",
  note: "",
});
test("B03 sums all expenses beyond one page, including month-end, not income or other months", () => {
  const items = [
    ...Array.from({ length: 61 }, () => expense(101)),
    expense(500, "2026-12-01"),
    expense(999, "2027-01-01"),
    expense(999, "2026-11-30"),
    { ...expense(100000), type: "income" as const },
  ];
  const result = budgetSummary(items, "2026-12", null);
  expect(result).toEqual({
    spentPaise: 6661,
    remainingPaise: null,
    status: "No budget set",
  });
});
for (const [spent, status, remaining] of [
  [7999, "Within budget", 2001],
  [8000, "Nearing limit", 2000],
  [9999, "Nearing limit", 1],
  [10000, "Fully used", 0],
  [10001, "Over budget", -1],
] as const)
  test(`B02 threshold ${spent}`, () => {
    const budget = applyBudgetCommand(empty(), create(), now).budgets[0];
    expect(budgetSummary([expense(spent)], "2026-12", budget)).toEqual({
      spentPaise: spent,
      status,
      remainingPaise: remaining,
    });
  });
test("B02 rejects unsafe aggregates, never substitutes zero", () => {
  expect(() =>
    budgetSummary(
      [expense(Number.MAX_SAFE_INTEGER), expense(1)],
      "2026-12",
      null,
    ),
  ).toThrow(/safe display range/);
  expect(() => budgetSummary([expense(-1)], "2026-12", null)).toThrow();
});
test("B05 revisions, duplicate months, ABA identities and immutable month are enforced", () => {
  const initial = empty();
  const saved = applyBudgetCommand(initial, create(), now);
  expect(initial.budgets).toHaveLength(0);
  expect(saved.revision).toBe(1);
  expect(saved.budgets[0].revision).toBe(1);
  expect(() => applyBudgetCommand(saved, create(), now)).toThrow(
    /changed in another tab/,
  );
  expect(() =>
    applyBudgetCommand(saved, create({ expectedStoreRevision: 1 }), now),
  ).toThrow(/changed in another tab/);
  expect(() =>
    applyBudgetCommand(
      saved,
      create({ month: "2027-01", expectedStoreRevision: 1 }),
      now,
    ),
  ).toThrow(/cannot be moved/);
  const edited = applyBudgetCommand(
    saved,
    create({ expectedStoreRevision: 1, recordRevision: 1, limit: "200" }),
    now,
  );
  expect(edited.budgets[0]).toMatchObject({
    limitPaise: 20000,
    revision: 2,
    id,
  });
  expect(() =>
    applyBudgetCommand(
      edited,
      create({
        expectedStoreRevision: 2,
        recordRevision: 2,
        id: "fd9d5102-28fe-49ba-8200-b7c8152e8c98",
      }),
      now,
    ),
  ).toThrow(/changed in another tab/);
  const deleted = applyBudgetCommand(
    edited,
    {
      kind: "delete",
      id,
      month: "2026-12",
      expectedStoreRevision: 2,
      recordRevision: 2,
      confirmPastEdit: false,
    },
    now,
  );
  expect(deleted).toMatchObject({ revision: 3, budgets: [] });
});
test("B05 envelope/record revision exhaustion fails without wrapping", () => {
  const saved = applyBudgetCommand(empty(), create(), now);
  saved.revision = 2147483646;
  expect(() =>
    applyBudgetCommand(
      saved,
      create({ expectedStoreRevision: 2147483646, recordRevision: 1 }),
      now,
    ),
  ).toThrow(/capacity/);
  saved.revision = 1;
  saved.budgets[0].revision = 2147483646;
  expect(() =>
    applyBudgetCommand(
      saved,
      create({ expectedStoreRevision: 1, recordRevision: 2147483646 }),
      now,
    ),
  ).toThrow(/capacity/);
});
test("B01 missing is not zero, corrupt/future shapes are not reset, migration metadata fails closed", () => {
  const values = new Map<string, string>();
  const storage = { getItem: (key: string) => values.get(key) ?? null };
  expect(readBudgetStore(storage)).toEqual(empty());
  for (const raw of [
    "broken",
    "null",
    JSON.stringify({ schemaVersion: 2 }),
    JSON.stringify({
      ...applyBudgetCommand(empty(), create(), now),
      allocations: [],
    }),
  ]) {
    values.set(BUDGET_KEY, raw);
    expect(() => readBudgetStore(storage)).toThrow();
    expect(values.get(BUDGET_KEY)).toBe(raw);
  }
  const valid = applyBudgetCommand(empty(), create(), now);
  values.set(BUDGET_KEY, JSON.stringify(valid));
  expect(readBudgetStore(storage)).toEqual(valid);
  values.set(
    BUDGET_KEY,
    JSON.stringify({ ...valid, budgets: [...valid.budgets, ...valid.budgets] }),
  );
  expect(() => readBudgetStore(storage)).toThrow();
  values.set(BUDGET_KEY, JSON.stringify(valid));
  values.set(MANIFEST_KEY, "{}");
  expect(() => readBudgetStore(storage)).toThrow(/another version/);
});
