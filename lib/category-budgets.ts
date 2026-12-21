import { z } from "zod";
import {
  readWorkspace,
  withFinanceLock,
  type Workspace,
} from "./demo-workspace";
import {
  readBudgetStore,
  kolkataMonth,
  validBudgetMonth,
  parseBudgetLimit,
  budgetSummary,
} from "./budgets";
import {
  MANIFEST,
  BUDGET_V1,
  BUDGET_V2,
  BUDGET_INITIAL,
  digest,
  seal,
  assertDemoCompatibility,
  type DemoManifest,
} from "./demo-manifest";
import {
  parseCategoryBudgetStore,
  readCategoryBudgetStore,
  categoryBudgetSchema,
  type CategoryBudget,
  type CategoryBudgetStore,
} from "./category-budget-data";
export { readCategoryBudgetStore } from "./category-budget-data";
export type {
  CategoryBudget,
  CategoryBudgetStore,
} from "./category-budget-data";
export function previousBudgetMonth(month: string) {
  if (!validBudgetMonth(month)) throw new Error("Choose a valid month.");
  const [y, m] = month.split("-").map(Number);
  if (y === 1900 && m === 1) return null;
  return `${m === 1 ? y - 1 : y}-${String(m === 1 ? 12 : m - 1).padStart(2, "0")}`;
}
export function previewBudgetUpgrade() {
  const m = assertDemoCompatibility();
  if (!m)
    throw new Error(
      "Enable optional subcategories in Configuration → Categories first. Category identities cannot be invented.",
    );
  if (m.activeBudgetFormat !== 1)
    throw new Error("Category budgets are already enabled or need recovery.");
  const w = readWorkspace();
  const store = readBudgetStore();
  return {
    workspaceRevision: w.revision,
    manifestBytes: localStorage.getItem(MANIFEST),
    sourceFingerprint: digest(JSON.stringify(localStorage.getItem(BUDGET_V1))),
    store,
    budgets: store.budgets.map((b) => ({ ...b, allocations: [] })),
  };
}
export async function upgradeCategoryBudgets(
  expected: ReturnType<typeof previewBudgetUpgrade>,
  resume = false,
) {
  return withFinanceLock(() => {
    const p = previewBudgetUpgrade();
    if (
      p.workspaceRevision !== expected.workspaceRevision ||
      p.manifestBytes !== expected.manifestBytes ||
      p.sourceFingerprint !== expected.sourceFingerprint
    )
      throw new Error(
        "Data changed after the upgrade preview. Preview again; no pointer was changed.",
      );
    const old = localStorage.getItem(BUDGET_V2),
      initial = localStorage.getItem(BUDGET_INITIAL);
    let next: CategoryBudgetStore;
    if (old !== null || initial !== null) {
      if (!resume)
        throw new Error(
          "An interrupted budget upgrade candidate exists. Export recovery copies, then explicitly resume the exact matching candidate.",
        );
      if (old !== null && initial !== null && old !== initial)
        throw new Error(
          "Retained budget candidates differ. Preserve both for reviewed recovery.",
        );
      next = parseCategoryBudgetStore(old ?? initial);
      if (
        next.revision !== 1 ||
        JSON.stringify(next.budgets) !== JSON.stringify(p.budgets)
      )
        throw new Error(
          "Retained candidate differs from source budgets. Nothing was overwritten.",
        );
    } else
      next = seal({
        schemaVersion: 2 as const,
        revision: 1,
        migrationId: crypto.randomUUID(),
        updatedAt: new Date().toISOString(),
        budgets: p.budgets,
      });
    const raw = JSON.stringify(next);
    parseCategoryBudgetStore(raw);
    localStorage.setItem(BUDGET_INITIAL, raw);
    localStorage.setItem(BUDGET_V2, raw);
    if (
      localStorage.getItem(BUDGET_V2) !== raw ||
      localStorage.getItem(BUDGET_INITIAL) !== raw ||
      digest(JSON.stringify(localStorage.getItem(BUDGET_V1))) !==
        p.sourceFingerprint ||
      localStorage.getItem(MANIFEST) !== p.manifestBytes ||
      readWorkspace().revision !== p.workspaceRevision
    )
      throw new Error(
        "Budget upgrade verification changed. Legacy budgets remain retained; preserve recovery copies.",
      );
    const manifest: DemoManifest = {
      ...assertDemoCompatibility()!,
      revision: 2,
      activeBudgetFormat: 2,
      budgetMigration: {
        id: next.migrationId,
        sourceFingerprint: p.sourceFingerprint,
        initialChecksum: digest(raw),
      },
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(MANIFEST, JSON.stringify(manifest));
    return readCategoryBudgetStore();
  });
}
export function readCategoryBudgetSnapshot() {
  const workspace = readWorkspace(),
    store = readCategoryBudgetStore();
  for (const b of store.budgets)
    for (const a of b.allocations) {
      const p = workspace.configuration.data.expense.categories.find(
        (p) => p.id === a.categoryId,
      );
      if (!p || ![p.name, ...p.previousNames].includes(a.categoryLabel))
        throw new Error(
          "A saved allocation has an invalid parent or recorded label. Preserve recovery copies; no values were dropped.",
        );
    }
  return { workspace, store };
}
export type CategoryBudgetSnapshot = ReturnType<
  typeof readCategoryBudgetSnapshot
>;
const common = {
  id: z.uuid(),
  month: z.string().refine(validBudgetMonth),
  expectedStoreRevision: z.number().int().min(1).max(2147483646),
  expectedWorkspaceRevision: z.number().int().min(1).max(2147483646),
  recordRevision: z.number().int().min(0).max(2147483646),
  confirmPastEdit: z.boolean(),
};
const commandSchema = z.discriminatedUnion("kind", [
  z
    .object({
      ...common,
      kind: z.literal("save"),
      limit: z.string(),
      allocations: z
        .array(
          z
            .object({
              categoryId: z.string().min(1).max(100),
              limit: z.string(),
            })
            .strict(),
        )
        .max(100),
    })
    .strict(),
  z.object({ ...common, kind: z.literal("delete") }).strict(),
  z
    .object({
      ...common,
      kind: z.literal("copy"),
      sourceMonth: z.string().refine(validBudgetMonth),
      sourceRevision: z.number().int().min(1).max(2147483646),
      confirmOverwrite: z.boolean(),
      acknowledgeSkipped: z.boolean(),
    })
    .strict(),
]);
export type CategoryBudgetCommand = z.infer<typeof commandSchema>;
export function parseAllocation(value: string) {
  if (!/^(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/.test(value))
    throw new Error(
      "Enter a category amount without commas, up to 8 whole digits and 2 decimals; zero is allowed.",
    );
  return value === "0" || /^0\.0{1,2}$/.test(value)
    ? 0
    : parseBudgetLimit(value);
}
export function copyBudgetPreview(
  snapshot: CategoryBudgetSnapshot,
  targetMonth: string,
) {
  const sourceMonth = previousBudgetMonth(targetMonth),
    source = snapshot.store.budgets.find((b) => b.month === sourceMonth);
  if (!source)
    throw new Error(
      "No budget exists in the previous month. Create a plan manually; nothing has been copied.",
    );
  const parents = snapshot.workspace.configuration.data.expense.categories;
  const skipped = source.allocations.filter(
    (a) => !parents.find((p) => p.id === a.categoryId)?.active,
  );
  const allocations = source.allocations
    .filter((a) => parents.find((p) => p.id === a.categoryId)?.active)
    .map((a) => ({
      ...a,
      categoryLabel: parents.find((p) => p.id === a.categoryId)!.name,
    }));
  return {
    source,
    skipped,
    allocations,
    target: snapshot.store.budgets.find((b) => b.month === targetMonth) ?? null,
  };
}
export function applyCategoryBudgetCommand(
  snapshot: CategoryBudgetSnapshot,
  input: CategoryBudgetCommand,
  now = new Date(),
): CategoryBudgetStore {
  const c = commandSchema.parse(input),
    { store, workspace } = snapshot;
  if (
    store.revision !== c.expectedStoreRevision ||
    workspace.revision !== c.expectedWorkspaceRevision
  )
    throw new Error(
      "Budget or category data changed in another tab. Your input is kept; reload saved data and review before retrying.",
    );
  const existing = store.budgets.find((b) => b.month === c.month);
  if (
    (existing &&
      (existing.id !== c.id || existing.revision !== c.recordRevision)) ||
    (!existing && c.recordRevision !== 0) ||
    (c.kind === "delete" && !existing) ||
    store.budgets.some((b) => b.id === c.id && b.month !== c.month)
  )
    throw new Error(
      "The target budget changed or cannot be moved to another month. Reload saved data.",
    );
  if (c.month < kolkataMonth(now) && !c.confirmPastEdit)
    throw new Error(
      "Confirm this past-month change before saving. The calendar month may have rolled over.",
    );
  if (store.revision >= 2147483646 || (existing?.revision ?? 0) >= 2147483646)
    throw new Error(
      "Budget revision capacity reached. Preserve recovery copies.",
    );
  let budgets = store.budgets.filter((b) => b.month !== c.month);
  const updatedAt = now.toISOString();
  if (c.kind !== "delete") {
    let limitPaise: number, allocations: CategoryBudget["allocations"];
    if (c.kind === "copy") {
      const preview = copyBudgetPreview(snapshot, c.month);
      if (
        c.sourceMonth !== preview.source.month ||
        c.sourceRevision !== preview.source.revision
      )
        throw new Error("Copy source changed. Preview again.");
      if (existing && !c.confirmOverwrite)
        throw new Error(
          "Confirm replacing the existing target budget before copying.",
        );
      if (preview.skipped.length && !c.acknowledgeSkipped)
        throw new Error(
          "Review and acknowledge every archived allocation excluded from this copy.",
        );
      limitPaise = preview.source.limitPaise;
      allocations = preview.allocations;
    } else {
      limitPaise = parseBudgetLimit(c.limit);
      allocations = c.allocations.map((a) => {
        const p = workspace.configuration.data.expense.categories.find(
            (p) => p.id === a.categoryId,
          ),
          old = existing?.allocations.find(
            (old) => old.categoryId === a.categoryId,
          );
        if (!p || (!p.active && !old))
          throw new Error(
            "Choose active expense parents for new allocations. Saved archived allocations may be retained only in their original month.",
          );
        return {
          categoryId: p.id,
          categoryLabel: old?.categoryLabel ?? p.name,
          limitPaise: parseAllocation(a.limit),
        };
      });
    }
    const budget = categoryBudgetSchema.parse({
      id: c.id,
      month: c.month,
      limitPaise,
      allocations,
      revision: (existing?.revision ?? 0) + 1,
      updatedAt,
    });
    budgets = [...budgets, budget];
  }
  const { checksum: _, ...payload } = store;
  const next = seal({
    ...payload,
    revision: store.revision + 1,
    updatedAt,
    budgets,
  });
  return parseCategoryBudgetStore(JSON.stringify(next));
}
export async function writeCategoryBudgetCommand(
  command: CategoryBudgetCommand,
) {
  // Bound user commands before acquiring the shared lock; payloads are never silently trimmed.
  if (new TextEncoder().encode(JSON.stringify(command)).byteLength > 65536)
    throw new Error("Budget command exceeds the 64 KiB compatibility limit.");
  return withFinanceLock(() => {
    const snapshot = readCategoryBudgetSnapshot(),
      next = applyCategoryBudgetCommand(snapshot, command);
    localStorage.setItem(BUDGET_V2, JSON.stringify(next));
    return { ...snapshot, store: next };
  });
}
export function categoryBudgetSummary(
  workspace: Workspace,
  month: string,
  budget: CategoryBudget | null,
) {
  const overall = budgetSummary(workspace.transactions, month, budget);
  const parents = workspace.configuration.data.expense.categories;
  const spent = new Map<string, number>();
  let unmappedPaise = 0;
  for (const t of workspace.transactions)
    if (t.type === "expense" && t.date.startsWith(`${month}-`)) {
      if (t.categoryId && parents.some((p) => p.id === t.categoryId))
        spent.set(t.categoryId, (spent.get(t.categoryId) ?? 0) + t.amount);
      else unmappedPaise += t.amount;
    }
  const rows = parents
    .filter(
      (p) =>
        p.active ||
        spent.has(p.id) ||
        budget?.allocations.some((a) => a.categoryId === p.id),
    )
    .map((p) => {
      const allocation = budget?.allocations.find((a) => a.categoryId === p.id),
        spentPaise = spent.get(p.id) ?? 0,
        limitPaise = allocation?.limitPaise ?? null;
      return {
        categoryId: p.id,
        name: p.name,
        active: p.active,
        recordedLabel: allocation?.categoryLabel ?? null,
        spentPaise,
        limitPaise,
        remainingPaise: limitPaise === null ? null : limitPaise - spentPaise,
        status:
          limitPaise === null
            ? "Not budgeted"
            : limitPaise === 0
              ? spentPaise > 0
                ? "Over budget"
                : "Zero allocated"
              : budgetSummary(
                  workspace.transactions.filter((t) => t.categoryId === p.id),
                  month,
                  { ...budget!, limitPaise },
                ).status,
      };
    });
  const allocatedPaise =
    budget?.allocations.reduce((n, a) => n + a.limitPaise, 0) ?? 0;
  if (
    rows.reduce((n, r) => n + r.spentPaise, unmappedPaise) !==
    overall.spentPaise
  )
    throw new Error(
      "Category spending did not reconcile. No estimate is shown.",
    );
  return {
    ...overall,
    allocatedPaise,
    unallocatedPaise: budget ? budget.limitPaise - allocatedPaise : null,
    unmappedPaise,
    rows,
  };
}
