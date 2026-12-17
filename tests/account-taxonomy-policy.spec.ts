import { test, expect } from "@playwright/test";
import {
  createTaxonomyTransaction,
  updateTaxonomyTransaction,
  versionedConfigurationInput,
  requireVersion,
  parseTaxonomyQuery,
} from "../lib/backend/taxonomy";
import { DEFAULT_CONFIGURATION } from "../lib/configuration";
const child = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const fields = {
  id: crypto.randomUUID(),
  title: "Account entry",
  type: "expense",
  amount: "123.45",
  category: "Food & drinks",
  date: "2026-12-07",
  method: "UPI",
  note: "",
  contractVersion: 2,
  categoryId: "expense-category-0",
  subcategoryId: child,
  subcategoryLabel: "Groceries",
};
test("P7 account version negotiation supports legacy until explicit v2 upgrade, then fails closed", () => {
  expect(requireVersion({}, 1)).toBe(1);
  expect(requireVersion({ contractVersion: 2 }, 2)).toBe(2);
  expect(requireVersion({ contractVersion: 2 }, 1, true)).toBe(2);
  for (const [body, current] of [
    [{}, 2],
    [{ contractVersion: 2 }, 1],
    [{ contractVersion: 3 }, 2],
    [{ contractVersion: "2" }, 2],
  ] as const)
    expect(() => requireVersion(body, current)).toThrow(/Reload/);
});
test("P7 v2 transaction schemas retain bounded identities and reject owner/extra fields", () => {
  expect(createTaxonomyTransaction.parse(fields).subcategoryLabel).toBe(
    "Groceries",
  );
  const { id, ...editable } = fields;
  expect(
    updateTaxonomyTransaction.parse({ ...editable, revision: 1 }).revision,
  ).toBe(1);
  for (const patch of [
    { user_id: "forged" },
    { contractVersion: 3 },
    { subcategoryId: "bad" },
    { categoryId: "x".repeat(101) },
    { subcategoryLabel: "x".repeat(51) },
    { amount: "1.001" },
    { date: "2026-02-30" },
    { id: "bad" },
  ])
    expect(
      createTaxonomyTransaction.safeParse({ ...fields, ...patch }).success,
    ).toBe(false);
});
test("P7 configuration v2 requires arrays and rejects old-client child stripping", () => {
  const c = structuredClone(DEFAULT_CONFIGURATION);
  expect(
    versionedConfigurationInput.safeParse({
      configuration: c,
      revision: 1,
      contractVersion: 2,
    }).success,
  ).toBe(false);
  c.expense.categories.forEach((p) => (p.subcategories = []));
  expect(
    versionedConfigurationInput.parse({
      configuration: c,
      revision: 1,
      contractVersion: 2,
    }).configuration,
  ).toEqual(c);
  expect(
    versionedConfigurationInput.safeParse({
      configuration: c,
      revision: 0,
      contractVersion: 2,
    }).success,
  ).toBe(false);
});
for (const query of [
  "categoryId=one&categoryId=two",
  "subcategoryId=none",
  "categoryId=one&subcategoryId=bad",
  "categoryId=",
]) {
  test(`P7 taxonomy filter rejects ${query}`, () =>
    expect(() => parseTaxonomyQuery(new URLSearchParams(query))).toThrow());
}
test("P7 taxonomy filter supports paired UUID, No subcategory and unfiltered legacy lists", () => {
  expect(
    parseTaxonomyQuery(
      new URLSearchParams(
        `categoryId=expense-category-0&subcategoryId=${child}`,
      ),
    ).subcategoryId,
  ).toBe(child);
  expect(
    parseTaxonomyQuery(
      new URLSearchParams("categoryId=expense-category-0&subcategoryId=none"),
    ).subcategoryId,
  ).toBe("none");
  expect(parseTaxonomyQuery(new URLSearchParams("month=2026-12"))).toEqual({});
});
