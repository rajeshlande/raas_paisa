import { test, expect } from "@playwright/test";
import {
  INDIAN_CATEGORY_MASTER as master,
  INDIAN_CATALOGUE_SOURCE_ROWS,
  catalogueAction,
} from "../lib/indian-category-master";
import {
  DEFAULT_CONFIGURATION,
  changeConfiguration,
} from "../lib/configuration";
const item = (name: string) => master.find((value) => value.name === name)!;
const config = () => structuredClone(DEFAULT_CONFIGURATION);
test("Indian master covers every supplied source row exactly once and only exact names are canonicalized", () => {
  expect(INDIAN_CATALOGUE_SOURCE_ROWS).toBe(288);
  expect(master).toHaveLength(285);
  expect(
    master.flatMap((value) => value.sourceNumbers).sort((a, b) => a - b),
  ).toEqual(Array.from({ length: 288 }, (_, i) => i + 1));
  expect(new Set(master.map((value) => value.id)).size).toBe(285);
  expect(new Set(master.map((value) => value.name.toLowerCase())).size).toBe(
    285,
  );
  expect(item("Travel Insurance").sourceNumbers).toEqual([104, 136]);
  expect(item("Property Tax").sourceNumbers).toEqual([111, 147]);
  expect(item("Loan Interest").sourceNumbers).toEqual([122, 250]);
  expect(item("Travel Insurance").sections).toEqual([
    "Travel and accommodation",
    "Insurance",
  ]);
  for (const name of [
    "Groceries",
    "Vegetables",
    "Fruits",
    "Motor Insurance",
    "Vehicle Insurance",
    "Commission",
    "Commission Income",
  ])
    expect(item(name)).toBeTruthy();
  expect(item("Equity Shares").examples).toBe("NSE, BSE, IPO");
});
test("all canonical entries have exclusive supported or pending semantics and valid names", () => {
  for (const value of master) {
    expect(value.name.length).toBeLessThanOrEqual(50);
    expect(value.sections.length).toBeGreaterThan(0);
    if (value.activationType) {
      expect(value.classification).toBe(
        value.activationType === "income" ? "Income" : "Expense",
      );
      expect(value.pendingReason).toBeUndefined();
    } else {
      expect(value.pendingReason!.length).toBeGreaterThan(10);
      expect(catalogueAction(value, config()).change).toBeUndefined();
    }
  }
});
for (const name of [
  "SIP Investments",
  "Mutual Funds",
  "Public Provident Fund",
  "Employees Provident Fund",
  "National Pension System",
  "Own Bank Transfer",
  "Credit Card Payment",
  "Family Transfer",
  "UPI Transfer",
  "Home Loan",
  "Loan Principal",
  "Loan Interest",
  "Loan Repayment",
  "General Savings",
  "Vehicle Purchase",
  "Property Purchase",
  "Office Equipment",
  "Inventory Purchases",
  "Mutual Fund Redemption",
  "Share Sale Proceeds",
  "Capital Gains",
  "Provident Fund Withdrawal",
  "Insurance Claim",
  "Cashback",
  "Refund Received",
  "Purchase Refund",
  "Expense Reimbursement",
  "Transaction Reversal",
  "Opening Balance",
  "GST",
  "TDS",
]) {
  test(`accounting-dependent ${name} is reference only with no activation`, () => {
    const action = catalogueAction(item(name), config());
    expect(action.label).toBe("Reference only");
    expect(action.change).toBeUndefined();
    expect(action.reason.length).toBeGreaterThan(10);
  });
}
test("activation is a normal guarded configuration add; no source ID, children or transaction is invented", () => {
  const current = config(),
    before = JSON.stringify(current);
  const action = catalogueAction(item("Vegetables"), current);
  expect(action.change).toEqual({
    type: "expense",
    kind: "categories",
    action: "add",
    name: "Vegetables",
  });
  const next = changeConfiguration(current, action.change!, []);
  expect(JSON.stringify(current)).toBe(before);
  expect(next.expense.categories.at(-1)!.id).not.toBe(item("Vegetables").id);
  expect(next.expense.categories.at(-1)!.subcategories).toBeUndefined();
  expect(next.income).toEqual(current.income);
  expect(next.expense.methods).toEqual(current.expense.methods);
  expect(catalogueAction(item("Vegetables"), next).label).toBe(
    "Already active",
  );
});
test("exact archived matches restore stable identity; historical names cannot be imported again", () => {
  const current = config();
  current.expense.categories.push({
    id: "retained",
    name: "Vegetables",
    active: false,
    previousNames: [],
  });
  expect(catalogueAction(item("Vegetables"), current).change).toEqual({
    type: "expense",
    kind: "categories",
    action: "restore",
    id: "retained",
  });
  current.expense.categories.at(-1)!.name = "Fresh produce";
  current.expense.categories.at(-1)!.previousNames = ["vegetables"];
  expect(catalogueAction(item("Vegetables"), current).label).toBe(
    "Historical name reserved",
  );
  expect(catalogueAction(item("Vegetables"), current).change).toBeUndefined();
});
test("retained quota includes archives, is type-scoped and still allows exact restore", () => {
  const current = config();
  current.expense.categories = Array.from({ length: 100 }, (_, i) => ({
    id: `c${i}`,
    name: `Custom ${i}`,
    active: i === 0,
    previousNames: [],
  }));
  expect(catalogueAction(item("Vegetables"), current).label).toBe(
    "Category limit reached",
  );
  expect(
    catalogueAction(item("Agricultural Income"), current).change?.type,
  ).toBe("income");
  current.expense.categories[99].name = "Vegetables";
  expect(catalogueAction(item("Vegetables"), current).change?.action).toBe(
    "restore",
  );
});
