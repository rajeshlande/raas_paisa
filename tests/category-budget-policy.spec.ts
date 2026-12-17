import { test, expect } from "@playwright/test";
import {
  previewMigration,
  migrateWorkspace,
  readWorkspace,
  mutateWorkspace,
  applyParentChange,
  recoveryBundle,
} from "../lib/demo-workspace";
import {
  previewBudgetUpgrade,
  upgradeCategoryBudgets,
  readCategoryBudgetSnapshot,
  applyCategoryBudgetCommand,
  writeCategoryBudgetCommand,
  categoryBudgetSummary,
  copyBudgetPreview,
  previousBudgetMonth,
  parseAllocation,
  type CategoryBudgetCommand,
} from "../lib/category-budgets";
import { readCategoryBudgetStore } from "../lib/category-budget-data";
import {
  BUDGET_V1,
  BUDGET_V2,
  BUDGET_INITIAL,
  MANIFEST,
  WORKSPACE,
  LEGACY_TRANSACTIONS,
  seal,
  digest,
} from "../lib/demo-manifest";
import { readBudgetStore, writeBudgetCommand } from "../lib/budgets";
import { readWealthStore } from "../lib/wealth";
import { SEED } from "../lib/data";
const now = new Date("2026-12-07T12:00:00Z");
class MemoryStorage {
  values = new Map<string, string>();
  fail: string | null = null;
  getItem(k: string) {
    return this.values.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    if (k === this.fail) throw new Error("Quota exceeded");
    this.values.set(k, v);
  }
  removeItem(k: string) {
    this.values.delete(k);
  }
}
let storage: MemoryStorage, chain: Promise<unknown>;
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
const setup = async () => {
  await migrateWorkspace(previewMigration().fingerprints);
  await upgradeCategoryBudgets(previewBudgetUpgrade());
  return readCategoryBudgetSnapshot();
};
const command = (
  changes: Partial<CategoryBudgetCommand> = {},
): CategoryBudgetCommand =>
  ({
    kind: "save",
    id: crypto.randomUUID(),
    month: "2026-12",
    expectedStoreRevision: 1,
    expectedWorkspaceRevision: 1,
    recordRevision: 0,
    confirmPastEdit: false,
    limit: "100",
    allocations: [],
    ...changes,
  }) as CategoryBudgetCommand;
const allocation = (categoryId = "expense-category-0", limit = "40") => ({
  categoryId,
  limit,
});
test("A01 exact category amounts include zero and reject signs, grouping, excess decimals and bounds", () => {
  for (const [v, n] of [
    ["0", 0],
    ["0.00", 0],
    ["0.01", 1],
    ["100.01", 10001],
    ["99999999.99", 9999999999],
  ] as const)
    expect(parseAllocation(v)).toBe(n);
  for (const v of [
    "",
    "-1",
    "+1",
    "1e2",
    "1,000",
    " 1",
    "01",
    ".5",
    "1.001",
    "100000000",
  ])
    expect(() => parseAllocation(v)).toThrow();
});
test("A01 upgrade retains every original cap, record revision, ID and timestamp with empty allocations", async () => {
  await migrateWorkspace(previewMigration().fingerprints);
  const budgets = [
    {
      id: crypto.randomUUID(),
      month: "2026-11",
      limitPaise: 123456,
      revision: 3,
      updatedAt: now.toISOString(),
    },
  ];
  storage.setItem(
    BUDGET_V1,
    JSON.stringify({
      schemaVersion: 1,
      revision: 7,
      updatedAt: now.toISOString(),
      budgets,
    }),
  );
  const original = storage.getItem(BUDGET_V1),
    workspace = storage.getItem(WORKSPACE);
  const preview = previewBudgetUpgrade();
  await upgradeCategoryBudgets(preview);
  expect(readCategoryBudgetStore().budgets).toEqual(
    budgets.map((b) => ({ ...b, allocations: [] })),
  );
  expect(storage.getItem(BUDGET_V1)).toBe(original);
  expect(storage.getItem(WORKSPACE)).toBe(workspace);
  expect(() => readBudgetStore()).toThrow("legacy");
  expect(readWealthStore().items).toEqual([]);
});
for (const fail of [BUDGET_INITIAL, BUDGET_V2, MANIFEST])
  test(`A05 interrupted migration at ${fail} retains active v1 and explicitly resumes exact candidate`, async () => {
    await migrateWorkspace(previewMigration().fingerprints);
    const expected = previewBudgetUpgrade();
    storage.fail = fail;
    await expect(upgradeCategoryBudgets(expected)).rejects.toThrow("Quota");
    expect(JSON.parse(storage.getItem(MANIFEST)!).activeBudgetFormat).toBe(1);
    expect(readBudgetStore().budgets).toEqual([]);
    storage.fail = null;
    if (fail !== BUDGET_INITIAL)
      await expect(upgradeCategoryBudgets(expected)).rejects.toThrow(
        "candidate",
      );
    await upgradeCategoryBudgets(expected, true);
    expect(readCategoryBudgetStore().revision).toBe(1);
  });
test("A05 upgrade needs P4 and detects changed preview sources/configuration without overwriting candidates", async () => {
  expect(() => previewBudgetUpgrade()).toThrow("Configuration");
  await migrateWorkspace(previewMigration().fingerprints);
  const p = previewBudgetUpgrade();
  await mutateWorkspace(1, (w) => w);
  await expect(upgradeCategoryBudgets(p)).rejects.toThrow("changed");
  expect(storage.getItem(BUDGET_V2)).toBeNull();
  storage.setItem(BUDGET_V2, "bad");
  await expect(
    upgradeCategoryBudgets(previewBudgetUpgrade(), true),
  ).rejects.toThrow();
  expect(storage.getItem(BUDGET_V2)).toBe("bad");
});
test("A05 old budget writes are detected as forks across workspace, budgets and wealth; export retains branches", async () => {
  await setup();
  const before = storage.getItem(BUDGET_V2);
  storage.setItem(BUDGET_V1, "{}");
  for (const read of [readWorkspace, readCategoryBudgetStore, readWealthStore])
    expect(() => read()).toThrow("fork");
  await expect(writeCategoryBudgetCommand(command())).rejects.toThrow("fork");
  expect(storage.getItem(BUDGET_V2)).toBe(before);
  const bundle = JSON.parse(recoveryBundle());
  expect(bundle.copies[BUDGET_V1]).toBe("{}");
  expect(bundle.copies[BUDGET_V2]).toBe(before);
});
test("A05 new legacy writers cannot erase category allocations", async () => {
  await setup();
  await expect(
    writeBudgetCommand({
      id: crypto.randomUUID(),
      month: "2026-12",
      kind: "save",
      limit: "1",
      expectedStoreRevision: 0,
      recordRevision: 0,
      confirmPastEdit: false,
    }),
  ).rejects.toThrow("legacy");
  expect(readCategoryBudgetStore().revision).toBe(1);
});
test("A01 cap and category allocations are one atomic write; zero, partial and full allocation are distinct", async () => {
  let snapshot = await setup();
  for (const allocations of [
    [],
    [allocation(undefined, "0")],
    [allocation(undefined, "40")],
    [allocation(undefined, "100")],
  ]) {
    const c = command({
      expectedStoreRevision: snapshot.store.revision,
      allocations,
      recordRevision: snapshot.store.budgets[0]?.revision ?? 0,
      id: snapshot.store.budgets[0]?.id ?? crypto.randomUUID(),
    });
    const beforeWorkspace = storage.getItem(WORKSPACE);
    snapshot = await writeCategoryBudgetCommand(c);
    const b = snapshot.store.budgets[0];
    expect(
      categoryBudgetSummary(snapshot.workspace, "2026-12", b).unallocatedPaise,
    ).toBe(10000 - b.allocations.reduce((n, a) => n + a.limitPaise, 0));
    expect(storage.getItem(WORKSPACE)).toBe(beforeWorkspace);
  }
});
test("A01 allocation sum, duplicate/missing/wrong-kind parents, unknown fields and oversized commands fail closed", async () => {
  const snapshot = await setup();
  for (const allocations of [
    [allocation(undefined, "101")],
    [allocation(), allocation()],
    [allocation("income-category-0")],
    [allocation("expense-method-0")],
    [allocation("gone")],
  ])
    expect(() =>
      applyCategoryBudgetCommand(snapshot, command({ allocations }), now),
    ).toThrow();
  await expect(
    writeCategoryBudgetCommand({
      ...command(),
      future: "x",
    } as unknown as CategoryBudgetCommand),
  ).rejects.toThrow();
  await expect(
    writeCategoryBudgetCommand({
      ...command(),
      future: "x".repeat(65536),
    } as unknown as CategoryBudgetCommand),
  ).rejects.toThrow("64 KiB");
  expect(readCategoryBudgetStore().revision).toBe(1);
});
test("A02 children and No subcategory count once across all records; income and net worth never contribute", async () => {
  const snapshot = await setup();
  snapshot.workspace.transactions = Array.from({ length: 60 }, (_, i) => ({
    ...SEED[1],
    id: `e${i}`,
    type: "expense" as const,
    date: "2026-12-07",
    amount: 101,
    categoryId: "expense-category-0",
    subcategoryId: i % 2 ? null : crypto.randomUUID(),
    subcategoryLabel: i % 2 ? null : "Child",
  }));
  snapshot.workspace.transactions.push(
    { ...SEED[0], amount: 9999999 },
    {
      ...SEED[1],
      id: "u",
      type: "expense",
      date: "2026-12-07",
      amount: 777,
      categoryId: null,
    },
  );
  const budget = applyCategoryBudgetCommand(
    snapshot,
    command({ allocations: [allocation(undefined, "50")] }),
    now,
  ).budgets[0];
  const summary = categoryBudgetSummary(snapshot.workspace, "2026-12", budget);
  expect(summary.spentPaise).toBe(6837);
  expect(summary.rows[0].spentPaise).toBe(6060);
  expect(summary.unmappedPaise).toBe(777);
  expect(summary.rows[0].remainingPaise).toBe(-1060);
  expect(summary.rows[0].status).toBe("Over budget");
  expect(
    summary.rows.reduce((n, r) => n + r.spentPaise, summary.unmappedPaise),
  ).toBe(summary.spentPaise);
});
for (const [limit, spent, status] of [
  ["100", 7900, "Within budget"],
  ["100", 8000, "Nearing limit"],
  ["100", 10000, "Fully used"],
  ["100", 10001, "Over budget"],
  ["0", 0, "Zero allocated"],
  ["0", 1, "Over budget"],
] as const)
  test(`A01 category status ${limit}/${spent}: ${status}`, async () => {
    const snapshot = await setup();
    snapshot.workspace.transactions = spent
      ? [
          {
            ...SEED[1],
            type: "expense",
            date: "2026-12-07",
            amount: spent,
            categoryId: "expense-category-0",
          },
        ]
      : [];
    const b = applyCategoryBudgetCommand(
      snapshot,
      command({ allocations: [allocation(undefined, limit)] }),
      now,
    ).budgets[0];
    const summary = categoryBudgetSummary(snapshot.workspace, "2026-12", b);
    expect(summary.rows[0].status).toBe(status);
    expect(summary.rows[1].status).toBe("Not budgeted");
  });
test("A01 missing budget is not zero and no division-by-zero percentage is fabricated", async () => {
  const snapshot = await setup();
  const summary = categoryBudgetSummary(snapshot.workspace, "2026-12", null);
  expect(summary.remainingPaise).toBeNull();
  expect(summary.unallocatedPaise).toBeNull();
  expect(summary.rows.every((r) => r.limitPaise === null)).toBe(true);
});
test("A03 renames preserve allocation snapshots and archive keeps amounts/history; used references cannot hard-delete", async () => {
  let snapshot = await setup();
  snapshot = await writeCategoryBudgetCommand(
    command({ allocations: [allocation("expense-category-6", "0")] }),
  );
  await mutateWorkspace(1, (w) =>
    applyParentChange(w, {
      type: "expense",
      kind: "categories",
      id: "expense-category-6",
      action: "rename",
      name: "Miscellaneous",
    }),
  );
  await mutateWorkspace(2, (w) =>
    applyParentChange(w, {
      type: "expense",
      kind: "categories",
      id: "expense-category-6",
      action: "archive",
    }),
  );
  snapshot = readCategoryBudgetSnapshot();
  const old = snapshot.store.budgets[0];
  const next = applyCategoryBudgetCommand(
    snapshot,
    command({
      id: old.id,
      recordRevision: old.revision,
      expectedStoreRevision: 2,
      expectedWorkspaceRevision: 3,
      allocations: [allocation("expense-category-6", "10")],
    }),
    now,
  );
  expect(next.budgets[0].allocations[0].categoryLabel).toBe("Other expense");
  const summary = categoryBudgetSummary(snapshot.workspace, "2026-12", old);
  expect(
    summary.rows.find((r) => r.categoryId === "expense-category-6")?.active,
  ).toBe(false);
  await expect(
    mutateWorkspace(3, (w) =>
      applyParentChange(w, {
        type: "expense",
        kind: "categories",
        id: "expense-category-6",
        action: "delete",
      }),
    ),
  ).rejects.toThrow("monthly budget");
  expect(() =>
    applyCategoryBudgetCommand(
      snapshot,
      command({
        month: "2027-01",
        expectedStoreRevision: 2,
        expectedWorkspaceRevision: 3,
        allocations: [allocation("expense-category-6")],
      }),
      now,
    ),
  ).toThrow("active");
});
const withSource = async () => {
  let s = await setup();
  s = await writeCategoryBudgetCommand(
    command({
      month: "2026-11",
      confirmPastEdit: true,
      limit: "200",
      allocations: [
        allocation(undefined, "100"),
        allocation("expense-category-6", "0"),
      ],
    }),
  );
  return s;
};
const copyCommand = (
  s: Awaited<ReturnType<typeof setup>>,
  changes: Partial<CategoryBudgetCommand> = {},
): CategoryBudgetCommand =>
  ({
    kind: "copy",
    id: crypto.randomUUID(),
    month: "2026-12",
    expectedStoreRevision: s.store.revision,
    expectedWorkspaceRevision: s.workspace.revision,
    recordRevision: 0,
    confirmPastEdit: false,
    sourceMonth: "2026-11",
    sourceRevision: 1,
    confirmOverwrite: false,
    acknowledgeSkipped: false,
    ...changes,
  }) as CategoryBudgetCommand;
test("A04 copy previews limits only, retains source, and does not carry prior spending or IDs", async () => {
  const s = await withSource(),
    p = copyBudgetPreview(s, "2026-12"),
    before = storage.getItem(WORKSPACE);
  expect(p.source.limitPaise).toBe(20000);
  const next = await writeCategoryBudgetCommand(copyCommand(s));
  expect(next.store.budgets.find((b) => b.month === "2026-11")).toEqual(
    s.store.budgets[0],
  );
  const dest = next.store.budgets.find((b) => b.month === "2026-12")!;
  expect(dest.id).not.toBe(p.source.id);
  expect(dest.allocations).toEqual(p.allocations);
  expect(storage.getItem(WORKSPACE)).toBe(before);
});
test("A04 archived source rows require explicit skipped-row review and become Unallocated", async () => {
  await withSource();
  await mutateWorkspace(1, (w) =>
    applyParentChange(w, {
      type: "expense",
      kind: "categories",
      id: "expense-category-0",
      action: "archive",
    }),
  );
  const s = readCategoryBudgetSnapshot(),
    p = copyBudgetPreview(s, "2026-12");
  expect(p.skipped[0].limitPaise).toBe(10000);
  expect(() => applyCategoryBudgetCommand(s, copyCommand(s), now)).toThrow(
    "excluded",
  );
  const next = applyCategoryBudgetCommand(
    s,
    copyCommand(s, { acknowledgeSkipped: true }),
    now,
  );
  expect(
    next.budgets
      .find((b) => b.month === "2026-12")!
      .allocations.map((a) => a.categoryId),
  ).toEqual(["expense-category-6"]);
});
test("A04 overwriting a target requires acknowledgement and exact source/target/store/workspace revisions", async () => {
  let s = await withSource();
  s = await writeCategoryBudgetCommand(
    command({ expectedStoreRevision: 2, limit: "50" }),
  );
  const target = s.store.budgets.find((b) => b.month === "2026-12")!;
  const c = copyCommand(s, { id: target.id, recordRevision: target.revision });
  expect(() => applyCategoryBudgetCommand(s, c, now)).toThrow("replacing");
  const next = applyCategoryBudgetCommand(
    s,
    { ...c, confirmOverwrite: true } as CategoryBudgetCommand,
    now,
  );
  expect(next.budgets.find((b) => b.month === "2026-12")!.revision).toBe(2);
  expect(() =>
    applyCategoryBudgetCommand(
      s,
      {
        ...c,
        sourceRevision: 2,
        confirmOverwrite: true,
      } as CategoryBudgetCommand,
      now,
    ),
  ).toThrow("source changed");
  expect(() =>
    applyCategoryBudgetCommand(
      s,
      { ...c, expectedStoreRevision: 1 } as CategoryBudgetCommand,
      now,
    ),
  ).toThrow("changed");
});
test("A04 previous-month boundaries and missing source never invent a zero plan", async () => {
  expect(previousBudgetMonth("2027-01")).toBe("2026-12");
  expect(previousBudgetMonth("1900-01")).toBeNull();
  expect(previousBudgetMonth("2100-12")).toBe("2100-11");
  const s = await setup();
  expect(() => copyBudgetPreview(s, "2026-12")).toThrow("No budget");
});
test("A05 deleting a budget removes allocations only and releases parent reference", async () => {
  await setup();
  const s = await writeCategoryBudgetCommand(
    command({ allocations: [allocation("expense-category-6", "0")] }),
  );
  const b = s.store.budgets[0],
    before = storage.getItem(WORKSPACE);
  const next = await writeCategoryBudgetCommand({
    kind: "delete",
    id: b.id,
    month: b.month,
    expectedStoreRevision: 2,
    expectedWorkspaceRevision: 1,
    recordRevision: 1,
    confirmPastEdit: false,
  });
  expect(next.store.budgets).toEqual([]);
  expect(storage.getItem(WORKSPACE)).toBe(before);
  await mutateWorkspace(1, (w) =>
    applyParentChange(w, {
      type: "expense",
      kind: "categories",
      id: "expense-category-6",
      action: "delete",
    }),
  );
});
test("A05 past-month acknowledgement is checked at mutation time, including copy/delete and Kolkata rollover", async () => {
  const s = await setup();
  expect(() =>
    applyCategoryBudgetCommand(s, command({ month: "2026-11" }), now),
  ).toThrow("past-month");
  expect(() =>
    applyCategoryBudgetCommand(s, command(), new Date("2026-12-31T18:30:00Z")),
  ).toThrow("past-month");
  expect(() =>
    applyCategoryBudgetCommand(
      s,
      command({ confirmPastEdit: true }),
      new Date("2026-12-31T18:30:00Z"),
    ),
  ).not.toThrow();
});
test("A05 quota, stale/missed notifications, shared-lock races and unsupported browsers preserve saved bytes", async () => {
  await setup();
  const before = storage.getItem(BUDGET_V2);
  storage.fail = BUDGET_V2;
  await expect(writeCategoryBudgetCommand(command())).rejects.toThrow("Quota");
  expect(storage.getItem(BUDGET_V2)).toBe(before);
  storage.fail = null;
  const results = await Promise.allSettled([
    writeCategoryBudgetCommand(command()),
    writeCategoryBudgetCommand(command()),
  ]);
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  await expect(writeCategoryBudgetCommand(command())).rejects.toThrow(
    "changed",
  );
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: {},
  });
  await expect(writeCategoryBudgetCommand(command())).rejects.toThrow(
    "Web Locks",
  );
});
test("A05 invalid active envelope/checksum/allocations fail closed, never falling back to v1", async () => {
  await setup();
  const original = storage.getItem(BUDGET_V2)!;
  for (const raw of [
    "broken",
    JSON.stringify({ ...JSON.parse(original), schemaVersion: 99 }),
    JSON.stringify(
      seal({
        schemaVersion: 2,
        revision: 1,
        migrationId: JSON.parse(original).migrationId,
        updatedAt: now.toISOString(),
        budgets: [
          {
            id: crypto.randomUUID(),
            month: "2026-12",
            limitPaise: 1,
            revision: 1,
            updatedAt: now.toISOString(),
            allocations: [
              { categoryId: "gone", categoryLabel: "Missing", limitPaise: 0 },
            ],
          },
        ],
      }),
    ),
  ]) {
    storage.setItem(BUDGET_V2, raw);
    expect(() => readCategoryBudgetSnapshot()).toThrow();
    expect(storage.getItem(BUDGET_V2)).toBe(raw);
  }
  storage.removeItem(BUDGET_V2);
  expect(() => readCategoryBudgetSnapshot()).toThrow("missing");
});

test("A05 source mutation during target staging prevents the manifest commit", async () => {
  await migrateWorkspace(previewMigration().fingerprints);
  const p = previewBudgetUpgrade(),
    write = storage.setItem.bind(storage);
  storage.setItem = (key, value) => {
    write(key, value);
    if (key === BUDGET_V2) write(BUDGET_V1, "{}");
  };
  await expect(upgradeCategoryBudgets(p)).rejects.toThrow(
    "verification changed",
  );
  expect(JSON.parse(storage.getItem(MANIFEST)!).activeBudgetFormat).toBe(1);
  expect(storage.getItem(BUDGET_V1)).toBe("{}");
});
test("A05 revision capacity and duplicate/corrupt budget envelopes never trim retained plans", async () => {
  const s = await setup();
  s.store.revision = 2147483646;
  expect(() =>
    applyCategoryBudgetCommand(
      s,
      command({ expectedStoreRevision: 2147483646 }),
      now,
    ),
  ).toThrow("capacity");
  const active = JSON.parse(storage.getItem(BUDGET_V2)!);
  active.budgets = [
    {
      id: crypto.randomUUID(),
      month: "2026-12",
      limitPaise: 1,
      revision: 1,
      updatedAt: now.toISOString(),
      allocations: [],
    },
  ];
  active.budgets.push(active.budgets[0]);
  const { checksum, ...payload } = active;
  storage.setItem(BUDGET_V2, JSON.stringify(seal(payload)));
  expect(() => readCategoryBudgetSnapshot()).toThrow();
});
