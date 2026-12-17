import { test, expect } from "@playwright/test";
import {
  DEFAULT_CONFIGURATION,
  type Configuration,
  type ConfigEntry,
} from "../lib/configuration";
import { SEED, saveTransactions } from "../lib/data";
import {
  parseConfigurationV2,
  parseWorkspace,
  previewMigration,
  migrateWorkspace,
  readWorkspace,
  readTransactions,
  mutateWorkspace,
  applyChildChange,
  applyParentChange,
  prepareTransaction,
  migrateTransactions,
  matchParent,
  subcategoryReport,
  recoveryBundle,
} from "../lib/demo-workspace";
import {
  MANIFEST,
  WORKSPACE,
  STAGED,
  LEGACY_TRANSACTIONS,
  LEGACY_CONFIGURATION,
  seal,
  digest,
  assertDemoCompatibility,
} from "../lib/demo-manifest";
import { readBudgetStore } from "../lib/budgets";
import { readWealthStore } from "../lib/wealth";
class MemoryStorage {
  values = new Map<string, string>();
  fail: string | null = null;
  getItem(key: string) {
    return this.values.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    if (this.fail === key) throw new Error("Quota exceeded");
    this.values.set(key, value);
  }
  removeItem(key: string) {
    this.values.delete(key);
  }
}
let storage: MemoryStorage;
let chain: Promise<unknown>;
test.beforeEach(() => {
  storage = new MemoryStorage();
  chain = Promise.resolve();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: storage,
  });
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: {
      locks: {
        request: (_name: string, fn: () => unknown) => {
          const next = chain.then(fn);
          chain = next.catch(() => {});
          return next;
        },
      },
    },
  });
});
const v2 = () => ({
  ...structuredClone(DEFAULT_CONFIGURATION),
  expense: {
    ...structuredClone(DEFAULT_CONFIGURATION.expense),
    categories: structuredClone(DEFAULT_CONFIGURATION.expense.categories).map(
      (p) => ({ ...p, subcategories: [] as ConfigEntry[] }),
    ),
  },
});
const child = (name = "Groceries") => ({
  id: crypto.randomUUID(),
  name,
  active: true,
  previousNames: [] as string[],
});
const input = {
  title: "Food",
  type: "expense" as const,
  amount: "123.45",
  category: "Food & drinks",
  date: "2026-12-07",
  method: "UPI",
  note: "",
};
const upgrade = async () => migrateWorkspace(previewMigration().fingerprints);
const configWithChild = () => {
  const c = v2();
  c.expense.categories[0].subcategories!.push(child());
  return c;
};
test("SHA-256 fingerprints are deterministic and distinguish absent from literal null", () => {
  expect(digest("abc")).toBe(
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
  expect(digest(JSON.stringify(null))).not.toBe(digest(JSON.stringify("null")));
});
test("migration preserves every legacy field, totals, count and IDs with no child starters", async () => {
  const entries = [
    ...SEED,
    { ...SEED[1], id: "custom-legacy", category: "Unlisted historic" },
  ];
  storage.setItem(LEGACY_TRANSACTIONS, JSON.stringify(entries));
  storage.setItem(LEGACY_CONFIGURATION, JSON.stringify(DEFAULT_CONFIGURATION));
  const before = [
    storage.getItem(LEGACY_TRANSACTIONS),
    storage.getItem(LEGACY_CONFIGURATION),
  ];
  const preview = previewMigration();
  expect(preview.unmapped).toBe(1);
  const w = await migrateWorkspace(preview.fingerprints);
  expect(
    w.transactions.map(
      ({ categoryId, subcategoryId, subcategoryLabel, ...t }) => t,
    ),
  ).toEqual(entries);
  expect(w.transactions.reduce((n, t) => n + t.amount, 0)).toBe(
    entries.reduce((n, t) => n + t.amount, 0),
  );
  expect(
    w.configuration.data.expense.categories.every(
      (p) => p.subcategories?.length === 0,
    ),
  ).toBe(true);
  expect([
    storage.getItem(LEGACY_TRANSACTIONS),
    storage.getItem(LEGACY_CONFIGURATION),
  ]).toEqual(before);
  expect(
    w.transactions.find((t) => t.id === "custom-legacy")?.categoryId,
  ).toBeNull();
});
test("historical aliases map only one parent; ambiguous matches never guess", () => {
  const c = v2();
  c.expense.categories[0].previousNames = ["FOOD OLD"];
  expect(matchParent(c, " food old ")?.id).toBe(c.expense.categories[0].id);
  c.expense.categories[1].previousNames = ["food old"];
  expect(matchParent(c, "FOOD OLD")).toBeNull();
  expect(() => parseConfigurationV2(c)).toThrow();
});
for (const key of [STAGED, WORKSPACE, MANIFEST])
  test(`interrupted upgrade at ${key} leaves v1 active and verified candidate resumes`, async () => {
    const expected = previewMigration().fingerprints;
    storage.fail = key;
    await expect(migrateWorkspace(expected)).rejects.toThrow("Quota");
    expect(storage.getItem(MANIFEST)).toBeNull();
    expect(readTransactions()).toEqual(SEED);
    storage.fail = null;
    if (key !== STAGED)
      await expect(migrateWorkspace(expected)).rejects.toThrow("candidate");
    const w = await migrateWorkspace(expected, true);
    expect(w.revision).toBe(1);
    expect(readWorkspace()).toEqual(w);
  });
test("orphan and active corrupt candidates fail closed without fallback or overwrite", async () => {
  storage.setItem(WORKSPACE, "broken");
  const before = storage.getItem(WORKSPACE);
  await expect(
    migrateWorkspace(previewMigration().fingerprints, true),
  ).rejects.toThrow();
  expect(storage.getItem(WORKSPACE)).toBe(before);
  storage.removeItem(WORKSPACE);
  await upgrade();
  storage.setItem(WORKSPACE, "broken");
  expect(() => readWorkspace()).toThrow();
});
test("changing source after preview cannot commit the pointer", async () => {
  const p = previewMigration();
  storage.setItem(LEGACY_TRANSACTIONS, JSON.stringify([]));
  await expect(migrateWorkspace(p.fingerprints)).rejects.toThrow("changed");
  expect(storage.getItem(MANIFEST)).toBeNull();
});
test("different retained upgrade candidates cannot be silently selected", async () => {
  storage.fail = MANIFEST;
  await expect(upgrade()).rejects.toThrow();
  storage.fail = null;
  storage.setItem(STAGED, "{}");
  await expect(
    migrateWorkspace(previewMigration().fingerprints, true),
  ).rejects.toThrow("differ");
});
for (const source of [LEGACY_TRANSACTIONS, LEGACY_CONFIGURATION])
  test(`old-client writes to ${source} block all new modules and preserve both versions`, async () => {
    const w = await upgrade();
    storage.setItem(source, "{}");
    expect(() => readWorkspace()).toThrow("fork");
    expect(() => readBudgetStore()).toThrow("fork");
    expect(() => readWealthStore()).toThrow("fork");
    await expect(mutateWorkspace(w.revision, (x) => x)).rejects.toThrow("fork");
    const bundle = JSON.parse(recoveryBundle());
    expect(bundle.copies[source]).toBe("{}");
    expect(bundle.copies[WORKSPACE]).toBe(storage.getItem(WORKSPACE));
  });
test("supported manifest keeps budgets and wealth readable, unknown formats block them", async () => {
  await upgrade();
  expect(readBudgetStore().budgets).toEqual([]);
  expect(readWealthStore().items).toEqual([]);
  const m = JSON.parse(storage.getItem(MANIFEST)!);
  m.activeBudgetFormat = 2;
  storage.setItem(MANIFEST, JSON.stringify(m));
  expect(() => assertDemoCompatibility()).toThrow();
  expect(() => readBudgetStore()).toThrow();
  expect(() => readWealthStore()).toThrow();
});
test("new legacy writers are blocked after migration, including rollback attempts", async () => {
  await upgrade();
  const w = await mutateWorkspace(1, (x) =>
    applyChildChange(x, {
      action: "add",
      parentId: x.configuration.data.expense.categories[0].id,
      name: "Fresh",
    }),
  );
  expect(() => saveTransactions(SEED)).toThrow("blocked");
  expect(readWorkspace().revision).toBe(2);
  expect(
    readWorkspace().configuration.data.expense.categories[0].subcategories,
  ).toHaveLength(1);
  expect(w.transactions).toHaveLength(SEED.length);
});
test("revision conflicts and quota failures leave the active workspace unchanged", async () => {
  const w = await upgrade();
  await mutateWorkspace(w.revision, (x) => x);
  const before = storage.getItem(WORKSPACE);
  await expect(mutateWorkspace(w.revision, (x) => x)).rejects.toThrow(
    "changed",
  );
  storage.fail = WORKSPACE;
  await expect(mutateWorkspace(2, (x) => x)).rejects.toThrow("Quota");
  expect(storage.getItem(WORKSPACE)).toBe(before);
});
test("competing writers serialize under the shared lock and only one stale revision wins", async () => {
  await upgrade();
  const attempts = await Promise.allSettled([
    mutateWorkspace(1, (x) => x),
    mutateWorkspace(1, (x) => x),
  ]);
  expect(attempts.filter((a) => a.status === "fulfilled")).toHaveLength(1);
  expect(readWorkspace().revision).toBe(2);
});
test("missing browser locks keeps migration and v2 writes read-only", async () => {
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: {},
  });
  await expect(upgrade()).rejects.toThrow("Web Locks");
  expect(storage.getItem(MANIFEST)).toBeNull();
});
for (const malformed of [
  "",
  "{",
  "{}",
  JSON.stringify([{ ...SEED[0], future: "keep" }]),
  JSON.stringify([{ ...SEED[0], method: " UPI " }]),
])
  test(`invalid legacy data fails closed: ${malformed}`, () => {
    storage.setItem(LEGACY_TRANSACTIONS, malformed);
    expect(() => previewMigration()).toThrow();
    expect(storage.getItem(WORKSPACE)).toBeNull();
  });
test("canonical v2 requires children only on expense parents, globally unique IDs and reserved aliases", () => {
  expect(() => parseConfigurationV2(DEFAULT_CONFIGURATION)).toThrow();
  const c = configWithChild();
  expect(parseConfigurationV2(c)).toEqual(c);
  const first = c.expense.categories[0].subcategories![0];
  c.expense.categories[1].subcategories!.push({
    ...first,
    id: crypto.randomUUID(),
  });
  expect(() => parseConfigurationV2(c)).not.toThrow();
  c.expense.categories[1].subcategories![0].id = first.id;
  expect(() => parseConfigurationV2(c)).toThrow("unique");
  c.expense.categories[1].subcategories = [];
  first.previousNames = ["Old"];
  c.expense.categories[0].subcategories!.push(child("old"));
  expect(() => parseConfigurationV2(c)).toThrow("unique");
  c.expense.categories[0].subcategories = [first];
  c.income.categories[0].subcategories = [];
  expect(() => parseConfigurationV2(c)).toThrow();
});
test("child/alias/count/serialized size limits are enforced without truncating", () => {
  const c = v2();
  c.expense.categories[0].subcategories = Array.from({ length: 51 }, (_, i) =>
    child(`Child ${i}`),
  );
  expect(() => parseConfigurationV2(c)).toThrow();
  c.expense.categories[0].subcategories = [child()];
  c.expense.categories[0].subcategories![0].previousNames = Array.from(
    { length: 101 },
    (_, i) => `Alias ${i}`,
  );
  expect(() => parseConfigurationV2(c)).toThrow();
  const many = v2();
  many.expense.categories = Array.from({ length: 21 }, (_, i) => ({
    id: `parent-${i}`,
    name: `Parent ${i}`,
    active: true,
    previousNames: [],
    subcategories: Array.from({ length: 50 }, (_, j) => child(`Child ${j}`)),
  }));
  expect(() => parseConfigurationV2(many)).toThrow("1,000");
  many.expense.categories = many.expense.categories.slice(0, 20);
  expect(() => parseConfigurationV2(many)).toThrow("64 KiB");
});
test("rename/archive/restore keep stable identities and recorded parent/child snapshots", async () => {
  let w = await upgrade();
  const p = w.configuration.data.expense.categories[0];
  const id = crypto.randomUUID();
  w = await mutateWorkspace(1, (x) =>
    applyChildChange(x, {
      action: "add",
      parentId: p.id,
      id,
      name: "Groceries",
    }),
  );
  w = await mutateWorkspace(2, (x) => ({
    ...x,
    transactions: [
      prepareTransaction(
        x.configuration.data,
        { ...input, subcategoryId: id },
        null,
        "new",
      ),
      ...x.transactions,
    ],
  }));
  w = await mutateWorkspace(3, (x) =>
    applyChildChange(x, {
      action: "rename",
      parentId: p.id,
      id,
      name: "Market",
    }),
  );
  w = await mutateWorkspace(4, (x) =>
    applyChildChange(x, { action: "archive", parentId: p.id, id }),
  );
  w = await mutateWorkspace(5, (x) =>
    applyParentChange(x, {
      type: "expense",
      kind: "categories",
      action: "rename",
      id: p.id,
      name: "Meals",
    }),
  );
  const original = w.transactions.find((t) => t.id === "new")!;
  const edited = prepareTransaction(
    w.configuration.data,
    { ...input, subcategoryId: id, note: "changed" },
    original,
    original.id,
  );
  expect(edited.category).toBe("Food & drinks");
  expect(edited.subcategoryLabel).toBe("Groceries");
  expect(edited.categoryId).toBe(p.id);
  expect(() =>
    prepareTransaction(
      w.configuration.data,
      { ...input, category: "Meals", subcategoryId: id },
      null,
      "newer",
    ),
  ).toThrow("active");
  expect(() =>
    applyChildChange(structuredClone(w), {
      action: "delete",
      parentId: p.id,
      id,
    }),
  ).toThrow("used");
  expect(() =>
    applyParentChange(structuredClone(w), {
      type: "expense",
      kind: "categories",
      action: "delete",
      id: p.id,
    }),
  ).toThrow();
  w = await mutateWorkspace(6, (x) =>
    applyChildChange(x, { action: "restore", parentId: p.id, id }),
  );
  expect(
    w.configuration.data.expense.categories[0].subcategories?.[0].active,
  ).toBe(true);
});
test("parent archive keeps child state but forbids new selection; parent/type switching clears identity", () => {
  const c = configWithChild();
  const p = c.expense.categories[0],
    id = p.subcategories![0].id;
  const t = prepareTransaction(c, { ...input, subcategoryId: id }, null, "one");
  p.active = false;
  expect(() =>
    prepareTransaction(c, { ...input, subcategoryId: id }, null, "two"),
  ).toThrow();
  expect(
    prepareTransaction(c, { ...input, subcategoryId: id }, t, "one")
      .subcategoryId,
  ).toBe(id);
  expect(() =>
    prepareTransaction(
      c,
      { ...input, category: "Transport", subcategoryId: id },
      t,
      "one",
    ),
  ).toThrow();
  const income = prepareTransaction(
    c,
    { ...input, type: "income", category: "Salary", subcategoryId: id },
    t,
    "one",
  );
  expect([
    income.categoryId,
    income.subcategoryId,
    income.subcategoryLabel,
  ]).toEqual([null, null, null]);
});
test("unmapped legacy amount/note edit retains null identity until explicit parent reclassification", () => {
  const c = configWithChild();
  const original = {
    ...SEED.find((t) => t.type === "expense")!,
    category: "Food & drinks",
    categoryId: null,
    subcategoryId: null,
    subcategoryLabel: null,
  };
  expect(
    prepareTransaction(c, { ...input, note: "keep" }, original, original.id)
      .categoryId,
  ).toBeNull();
  expect(() =>
    prepareTransaction(
      c,
      { ...input, subcategoryId: c.expense.categories[0].subcategories![0].id },
      original,
      original.id,
    ),
  ).toThrow();
  expect(
    prepareTransaction(
      c,
      {
        ...input,
        categoryId: c.expense.categories[0].id,
        subcategoryId: c.expense.categories[0].subcategories![0].id,
      },
      original,
      original.id,
    ).categoryId,
  ).toBe(c.expense.categories[0].id);
});
test("report reconciles parents with children/none, renamed labels, and unmapped expenses", () => {
  const c = configWithChild(),
    id = c.expense.categories[0].subcategories![0].id;
  const a = prepareTransaction(c, { ...input, subcategoryId: id }, null, "a"),
    b = prepareTransaction(c, input, null, "b");
  const legacy = migrateTransactions(
    [
      {
        ...SEED[1],
        id: "u",
        type: "expense",
        category: "Unlisted",
        amount: 321,
      },
    ],
    c,
  );
  c.expense.categories[0].subcategories![0].name = "Market";
  c.expense.categories[0].subcategories![0].previousNames = ["Groceries"];
  const groups = subcategoryReport([a, b, ...legacy], c);
  for (const row of groups.values())
    expect(row.total).toBe(
      [...row.children.values()].reduce((n, r) => n + r.total, 0),
    );
  expect([...groups.values()].reduce((n, r) => n + r.total, 0)).toBe(25011);
  expect(
    groups.get(`parent:${c.expense.categories[0].id}`)?.children.get(id)?.name,
  ).toBe("Market");
  expect(groups.get("unmapped")?.total).toBe(321);
});
test("checksum, unknown envelope fields, income taxonomy and invalid parent-child pairs reject", async () => {
  const w = await upgrade();
  const altered = JSON.parse(storage.getItem(WORKSPACE)!);
  altered.transactions[0].amount++;
  expect(() => parseWorkspace(JSON.stringify(altered))).toThrow("checksum");
  for (const change of [
    (v: typeof w) => Object.assign(v, { future: true }),
    (v: typeof w) => {
      v.transactions[0].categoryId = "expense-category-0";
    },
    (v: typeof w) => {
      const t = v.transactions.find((t) => t.type === "expense")!;
      t.subcategoryId = crypto.randomUUID();
      t.subcategoryLabel = "Invalid";
    },
  ]) {
    const v = structuredClone(w);
    change(v);
    const { checksum, ...payload } = v;
    expect(() => parseWorkspace(JSON.stringify(seal(payload)))).toThrow();
  }
});

test("duplicate legacy transaction IDs reject before any candidate writes", async () => {
  storage.setItem(LEGACY_TRANSACTIONS, JSON.stringify([SEED[0], SEED[0]]));
  await expect(upgrade()).rejects.toThrow("duplicated");
  expect(storage.getItem(WORKSPACE)).toBeNull();
  expect(storage.getItem(STAGED)).toBeNull();
  expect(storage.getItem(MANIFEST)).toBeNull();
});
test("legacy mutation during candidate write cannot switch the active pointer", async () => {
  const write = storage.setItem.bind(storage);
  storage.setItem = (key, value) => {
    write(key, value);
    if (key === WORKSPACE) write(LEGACY_TRANSACTIONS, "[]");
  };
  await expect(upgrade()).rejects.toThrow("verification changed");
  expect(storage.getItem(MANIFEST)).toBeNull();
  expect(readTransactions()).toEqual([]);
  expect(storage.getItem(WORKSPACE)).not.toBeNull();
});
test("missing active workspace never falls back to retained v1", async () => {
  await upgrade();
  storage.removeItem(WORKSPACE);
  expect(() => readWorkspace()).toThrow("missing");
  expect(() => readTransactions()).toThrow("missing");
});

test("legacy parent IDs cannot collide with the Unmapped report bucket", () => {
  const config = v2();
  config.expense.categories[0].id = "unmapped";
  const mapped = prepareTransaction(config, input, null, "mapped");
  const unassigned = {
    ...mapped,
    id: "unassigned",
    category: "No match",
    categoryId: null,
  };
  const report = subcategoryReport([mapped, unassigned], config);
  expect(report.size).toBe(2);
  expect(report.get("parent:unmapped")?.total).toBe(12345);
  expect(report.get("unmapped")?.total).toBe(12345);
});
