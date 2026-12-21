import { test, expect } from "@playwright/test";
import {
  INDIAN_PAYMENT_METHODS,
  paymentSetupPreview,
  paymentMethodsFingerprint,
} from "../lib/payment-methods";
import {
  DEFAULT_CONFIGURATION,
  changeConfiguration,
} from "../lib/configuration";
import { changeAccountParent, parseConfigurationV2 } from "../lib/taxonomy";
const initial = () => structuredClone(DEFAULT_CONFIGURATION);
test("payment preset matches all21 exact user-supplied names in order", () => {
  expect(INDIAN_PAYMENT_METHODS).toEqual([
    "UPI",
    "UPI Credit Card (RuPay)",
    "Credit Card",
    "Debit Card",
    "Prepaid Card",
    "Net Banking",
    "NEFT",
    "RTGS",
    "IMPS",
    "NACH / e-NACH",
    "Digital Wallet",
    "Cash",
    "Cheque",
    "Demand Draft (DD)",
    "EMI",
    "BNPL (Buy Now Pay Later)",
    "Pay Later",
    "Gift Voucher",
    "e-RUPI",
    "AePS (Aadhaar Enabled Payment System)",
    "Digital Rupee (e₹) – CBDC",
  ]);
  expect(
    new Set(INDIAN_PAYMENT_METHODS.map((name) => name.toLowerCase())).size,
  ).toBe(21);
  for (const name of INDIAN_PAYMENT_METHODS)
    expect(name.length).toBeLessThanOrEqual(50);
});
for (const type of ["income", "expense"] as const)
  test(`single merge preserves existing data, IDs and other lists for ${type}`, () => {
    const config = initial();
    config[type].methods.push({
      id: "custom-stable",
      name: "My custom method",
      active: true,
      previousNames: ["Old custom"],
    });
    const raw = JSON.stringify(config),
      missing = paymentSetupPreview(config[type].methods).filter(
        (item) => item.add,
      ).length;
    const next = changeConfiguration(
      config,
      { type, kind: "methods", action: "merge_payment_defaults" },
      [],
    );
    expect(JSON.stringify(config)).toBe(raw);
    expect(next[type].methods).toHaveLength(
      config[type].methods.length + missing,
    );
    for (const entry of config[type].methods)
      expect(next[type].methods.find((value) => value.id === entry.id)).toEqual(
        entry,
      );
    expect(next[type].categories).toEqual(config[type].categories);
    expect(next[type === "income" ? "expense" : "income"]).toEqual(
      config[type === "income" ? "expense" : "income"],
    );
    expect(
      changeConfiguration(
        next,
        { type, kind: "methods", action: "merge_payment_defaults" },
        [],
      ),
    ).toEqual(next);
  });
test("setup preserves case-insensitive names, archived state and historical aliases", () => {
  const config = initial();
  config.expense.methods = [
    { id: "a", name: "upi", active: false, previousNames: [] },
    {
      id: "b",
      name: "Personal card",
      active: true,
      previousNames: ["Credit Card"],
    },
  ];
  const preview = paymentSetupPreview(config.expense.methods);
  expect(preview.find((item) => item.name === "UPI")!.status).toBe(
    "Kept archived",
  );
  expect(preview.find((item) => item.name === "Credit Card")!.status).toContain(
    "Historical name",
  );
  const next = changeConfiguration(
    config,
    { type: "expense", kind: "methods", action: "merge_payment_defaults" },
    [],
  );
  expect(next.expense.methods[0]).toEqual(config.expense.methods[0]);
  expect(
    next.expense.methods.some((entry) => entry.name === "Credit Card"),
  ).toBe(false);
  expect(
    next.expense.methods.filter((entry) => entry.name.toLowerCase() === "upi"),
  ).toHaveLength(1);
});
test("setup is all-or-nothing at retained capacity and cannot target categories", () => {
  const config = initial();
  config.expense.methods = Array.from({ length: 90 }, (_, i) => ({
    id: `c${i}`,
    name: `Custom ${i}`,
    active: i === 0,
    previousNames: [],
  }));
  const before = JSON.stringify(config);
  expect(() =>
    changeConfiguration(
      config,
      { type: "expense", kind: "methods", action: "merge_payment_defaults" },
      [],
    ),
  ).toThrow("100 retained");
  expect(JSON.stringify(config)).toBe(before);
  expect(() =>
    changeConfiguration(
      initial(),
      { type: "expense", kind: "categories", action: "merge_payment_defaults" },
      [],
    ),
  ).toThrow("payment methods only");
});
test("v2 payment merge preserves all category and subcategory data", () => {
  const config = initial();
  config.expense.categories.forEach((entry) => (entry.subcategories = []));
  config.expense.categories[0].subcategories!.push({
    id: crypto.randomUUID(),
    name: "Groceries",
    active: false,
    previousNames: ["Food"],
  });
  const current = parseConfigurationV2(config);
  const next = changeAccountParent(current, {
    type: "expense",
    kind: "methods",
    action: "merge_payment_defaults",
  });
  expect(next.expense.categories).toEqual(current.expense.categories);
  expect(next.income).toEqual(current.income);
  expect(next.expense.methods.length).toBeGreaterThan(
    current.expense.methods.length,
  );
});

test("reviewed setup rejects a changed legacy method list without partial mutation", () => {
  const config = initial(),
    expectedMethods = paymentMethodsFingerprint(config.expense.methods);
  const changed = changeConfiguration(
      config,
      {
        type: "expense",
        kind: "methods",
        action: "add",
        name: "Other tab wallet",
      },
      [],
    ),
    before = JSON.stringify(changed);
  expect(() =>
    changeConfiguration(
      changed,
      {
        type: "expense",
        kind: "methods",
        action: "merge_payment_defaults",
        expectedMethods,
      },
      [],
    ),
  ).toThrow("changed after review");
  expect(JSON.stringify(changed)).toBe(before);
});
