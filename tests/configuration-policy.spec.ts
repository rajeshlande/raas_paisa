import { test, expect } from "@playwright/test";
import {
  DEFAULT_CONFIGURATION,
  activeNames,
  changeConfiguration,
  configuredTransactionSchema,
  configurationSchema,
  editorOptions,
  usageCount,
} from "../lib/configuration";
import { SEED } from "../lib/data";
const fresh = () => structuredClone(DEFAULT_CONFIGURATION);
const change = (
  action: "add" | "rename" | "archive" | "restore" | "delete",
  id?: string,
  name?: string,
) => ({
  type: "expense" as const,
  kind: "categories" as const,
  action,
  id,
  name,
});
const input = {
  title: "Test entry",
  type: "expense" as const,
  amount: "12.50",
  date: "2026-12-07",
  category: "Shopping",
  method: "Card",
  note: "",
};
test("defaults are valid, scoped and immutable across changes", () => {
  const config = fresh();
  expect(configurationSchema.safeParse(config).success).toBe(true);
  const next = changeConfiguration(
    config,
    change("add", undefined, "Education"),
    SEED,
  );
  expect(activeNames(next, "expense", "categories")).toContain("Education");
  expect(activeNames(next, "income", "categories")).not.toContain("Education");
  expect(config).toEqual(DEFAULT_CONFIGURATION);
});
for (const name of ["", "   ", "A".repeat(51), "Hello\u0000world"])
  test(`reject invalid option name ${JSON.stringify(name)}`, () => {
    expect(() =>
      changeConfiguration(fresh(), change("add", undefined, name), SEED),
    ).toThrow();
  });
for (const name of ["Shopping", "shopping", "  SHOPPING  "])
  test(`reject duplicate case-insensitive name ${name}`, () => {
    expect(() =>
      changeConfiguration(fresh(), change("add", undefined, name), SEED),
    ).toThrow(/already used/);
  });
test("same label is allowed in separate income/expense lists and kinds", () => {
  let config = changeConfiguration(
    fresh(),
    { type: "income", kind: "categories", action: "add", name: "Shopping" },
    SEED,
  );
  config = changeConfiguration(
    config,
    { type: "expense", kind: "methods", action: "add", name: "Shopping" },
    SEED,
  );
  expect(configurationSchema.safeParse(config).success).toBe(true);
});
test("rename preserves recorded text, aliases and usage; historical names reserved", () => {
  const source = fresh();
  const id = source.expense.categories.find((e) => e.name === "Shopping")!.id;
  const before = structuredClone(SEED);
  const next = changeConfiguration(
    source,
    change("rename", id, "Home purchases"),
    SEED,
  );
  const entry = next.expense.categories.find((e) => e.id === id)!;
  expect(entry.previousNames).toContain("Shopping");
  expect(usageCount(entry, "expense", "categories", SEED)).toBe(2);
  expect(SEED).toEqual(before);
  expect(() =>
    changeConfiguration(next, change("add", undefined, "Shopping"), SEED),
  ).toThrow(/reserved/);
  expect(() => changeConfiguration(next, change("delete", id), SEED)).toThrow(
    /Archive it instead/,
  );
});
test("archive and restore are reversible; last active option protected", () => {
  let config = fresh();
  const id = config.expense.categories[0].id;
  config = changeConfiguration(config, change("archive", id), SEED);
  expect(activeNames(config, "expense", "categories")).not.toContain(
    "Food & drinks",
  );
  config = changeConfiguration(config, change("restore", id), SEED);
  expect(activeNames(config, "expense", "categories")).toContain(
    "Food & drinks",
  );
  config.expense.categories = config.expense.categories.slice(0, 1);
  expect(() =>
    changeConfiguration(config, change("archive", id), SEED),
  ).toThrow(/at least one/);
  expect(() => changeConfiguration(config, change("delete", id), [])).toThrow(
    /at least one/,
  );
});
test("unused options can be deleted but never used options", () => {
  let config = changeConfiguration(
    fresh(),
    change("add", undefined, "Unused"),
    SEED,
  );
  const id = config.expense.categories.find((e) => e.name === "Unused")!.id;
  config = changeConfiguration(config, change("delete", id), SEED);
  expect(config.expense.categories.some((e) => e.id === id)).toBe(false);
});
test("transaction validation uses active lists and keeps original archived labels only for the original type", () => {
  let config = fresh();
  const shopping = config.expense.categories.find(
    (e) => e.name === "Shopping",
  )!;
  config = changeConfiguration(
    config,
    change("rename", shopping.id, "New shopping"),
    SEED,
  );
  const original = SEED.find((t) => t.title === "Amazon")!;
  expect(configuredTransactionSchema(config).safeParse(input).success).toBe(
    false,
  );
  expect(
    configuredTransactionSchema(config, original).safeParse(input).success,
  ).toBe(true);
  expect(
    configuredTransactionSchema(config, original).safeParse({
      ...input,
      type: "income",
      category: "Salary",
    }).success,
  ).toBe(true);
  expect(
    configuredTransactionSchema(config, original).safeParse({
      ...input,
      type: "income",
      category: "Shopping",
    }).success,
  ).toBe(false);
  expect(editorOptions(config, "expense", "categories", original)[0]).toEqual({
    name: "Shopping",
    historical: true,
  });
});
test("custom payment method validates only in its configured type", () => {
  const config = changeConfiguration(
    fresh(),
    { type: "income", kind: "methods", action: "add", name: "Wire transfer" },
    SEED,
  );
  expect(
    configuredTransactionSchema(config).safeParse({
      ...input,
      type: "income",
      category: "Salary",
      method: "Wire transfer",
    }).success,
  ).toBe(true);
  expect(
    configuredTransactionSchema(config).safeParse({
      ...input,
      method: "Wire transfer",
    }).success,
  ).toBe(false);
});
for (const invalid of [null, {}, [], { ...fresh(), extra: true }])
  test(`malformed configuration is rejected ${JSON.stringify(invalid).slice(0, 25)}`, () => {
    expect(configurationSchema.safeParse(invalid).success).toBe(false);
  });
test("duplicate IDs and empty active lists are rejected", () => {
  const config = fresh();
  config.expense.methods[0].id = config.income.methods[0].id;
  expect(configurationSchema.safeParse(config).success).toBe(false);
  const none = fresh();
  none.income.categories.forEach((e) => (e.active = false));
  expect(configurationSchema.safeParse(none).success).toBe(false);
});
