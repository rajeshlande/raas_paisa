import { test, expect } from "@playwright/test";
import {
  accountBudgetPaise,
  accountBudgetInput,
  accountBudgetStatus,
  budgetMonthNow,
  previousAccountBudgetMonth,
  createAccountBudget,
  accountBudgetSnapshot,
  accountBudgetSummary,
  accountBudgetCopyPreview,
} from "../lib/account-budgets";
const body = {
  contractVersion: 2,
  id: "11111111-1111-4111-8111-111111111111",
  month: "2026-12",
  configurationRevision: 1,
  limit: "1000.00",
  allocations: [{ categoryId: "p", limit: "0.00" }],
};
const raw = {
  contractVersion: 2,
  month: "2026-12",
  configurationRevision: 1,
  parents: [
    { id: "p", name: "Food", active: true },
    { id: "q", name: "Travel", active: true },
  ],
  budget: {
    id: body.id,
    month: "2026-12",
    limitPaise: "100000",
    revision: 1,
    updatedAt: "2026-12-07T00:00:00Z",
    allocations: [{ categoryId: "p", categoryLabel: "Food", limitPaise: "0" }],
  },
  spending: {
    spentPaise: "102",
    categories: [
      { categoryId: "p", spentPaise: "101" },
      { categoryId: null, spentPaise: "1" },
    ],
  },
};
test("P7 account budget exact paise, bounded decimal input, no floating-point round", () => {
  for (const n of [1, 101, 9999999999])
    expect(accountBudgetPaise(accountBudgetInput(n))).toBe(n);
  for (const n of [
    "1e3",
    "1,000",
    "01",
    "0",
    "-1",
    "1.001",
    "100000000",
    "Infinity",
  ])
    expect(() => accountBudgetPaise(n)).toThrow();
  expect(accountBudgetPaise("0", true)).toBe(0);
});
test("P7 account budget strict request bounds, zero distinct from missing, duplicate/sum rejection", () => {
  expect(createAccountBudget.parse(body).confirmPastEdit).toBe(false);
  for (const change of [
    { user_id: "forged" },
    { revision: 1 },
    { limit: "0" },
    { allocations: [{ categoryId: "p", limit: "1000.01" }] },
    {
      allocations: [
        { categoryId: "p", limit: "0" },
        { categoryId: "p", limit: "1" },
      ],
    },
  ])
    expect(createAccountBudget.safeParse({ ...body, ...change }).success).toBe(
      false,
    );
});
test("P7 account budget status uses >=80 and >100 boundaries, zero allocation explicit", () => {
  expect([0, 79, 80, 100, 101].map((n) => accountBudgetStatus(100, n))).toEqual(
    [
      "Within budget",
      "Within budget",
      "Nearing limit",
      "Fully used",
      "Over budget",
    ],
  );
  expect(accountBudgetStatus(0, 0)).toBe("Zero allocated");
  expect(accountBudgetStatus(0, 1)).toBe("Over budget");
  expect(accountBudgetStatus(null, 999)).toBe("Not budgeted");
});
test("P7 account budget missing/null vs zero; unallocated distinct remaining and unmapped included", () => {
  const s = accountBudgetSummary(accountBudgetSnapshot.parse(raw));
  expect(s.unallocatedPaise).toBe(100000);
  expect(s.remainingPaise).toBe(99898);
  expect(s.unmappedPaise).toBe(1);
  expect(s.rows[0].status).toBe("Over budget");
  expect(s.rows[1].status).toBe("Not budgeted");
  expect(
    accountBudgetSummary(accountBudgetSnapshot.parse({ ...raw, budget: null }))
      .remainingPaise,
  ).toBeNull();
});
test("P7 account budget rejects unsafe or inconsistent aggregate output", () => {
  for (const spending of [
    { spentPaise: "9007199254740992", categories: [] },
    { spentPaise: "1", categories: [] },
    {
      spentPaise: "2",
      categories: [
        { categoryId: "p", spentPaise: "1" },
        { categoryId: "p", spentPaise: "1" },
      ],
    },
  ])
    expect(accountBudgetSnapshot.safeParse({ ...raw, spending }).success).toBe(
      false,
    );
});
test("P7 account budget uses Kolkata month including year rollover and supported minimum", () => {
  expect(budgetMonthNow(new Date("2026-12-31T18:30:00Z"))).toBe("2027-01");
  expect(budgetMonthNow(new Date("2026-12-31T18:29:59Z"))).toBe("2026-12");
  expect(previousAccountBudgetMonth("2027-01")).toBe("2026-12");
  expect(previousAccountBudgetMonth("1900-01")).toBeNull();
});
test("P7 account budget copy keeps cap not spending and excludes archived allocations, rejects nonadjacent/config-drift", () => {
  const target = accountBudgetSnapshot.parse({
    ...raw,
    month: "2027-01",
    budget: null,
    parents: raw.parents.map((p) => ({ ...p, active: false })),
  });
  const source = accountBudgetSnapshot.parse(raw),
    p = accountBudgetCopyPreview(source, target);
  expect(p.included).toEqual([]);
  expect(p.excluded).toHaveLength(1);
  expect(p.unallocatedPaise).toBe(100000);
  expect(() =>
    accountBudgetCopyPreview(source, { ...target, configurationRevision: 2 }),
  ).toThrow(/Configuration/);
  expect(() =>
    accountBudgetCopyPreview(source, { ...target, month: "2027-02" }),
  ).toThrow(/preceding/);
});
