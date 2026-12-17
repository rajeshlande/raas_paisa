import { categoryHasBudgetReference } from "./category-budget-data";
import { z } from "zod";
import {
  storedSchema,
  readTransactions as legacyTransactions,
  toMinor,
  type Transaction,
  type TransactionInput,
} from "./data";
import {
  configurationSchema,
  readConfiguration as legacyConfiguration,
  changeConfiguration,
  configuredTransactionSchema,
  type Configuration,
  type ConfigChange,
} from "./configuration";
import {
  MANIFEST,
  WORKSPACE,
  STAGED,
  LEGACY_CONFIGURATION,
  LEGACY_TRANSACTIONS,
  assertDemoCompatibility,
  fingerprints,
  digest,
  seal,
  verifiedEnvelope,
  type DemoManifest,
} from "./demo-manifest";
const LOCK = "raas_paisa_demo_finance_write";
import { childSchema, parseConfigurationV2, matchParent } from "./taxonomy";
export { parseConfigurationV2, matchParent } from "./taxonomy";
const norm = (s: string) => s.trim().toLocaleLowerCase("en-IN");
export function migrateTransactions(
  items: Transaction[],
  config: Configuration,
): Transaction[] {
  return items.map((t) => ({
    ...t,
    categoryId:
      t.type === "expense"
        ? (matchParent(config, t.category)?.id ?? null)
        : null,
    subcategoryId: null,
    subcategoryLabel: null,
  }));
}
const txSchema = storedSchema.element
  .extend({
    categoryId: z.string().min(1).max(100).nullable(),
    subcategoryId: z.string().min(1).max(100).nullable(),
    subcategoryLabel: z.string().min(1).max(50).nullable(),
  })
  .strict();
const shape = z
  .object({
    schemaVersion: z.literal(2),
    revision: z.number().int().min(1).max(2147483646),
    migrationId: z.uuid(),
    updatedAt: z.string().datetime(),
    configuration: z
      .object({ contractVersion: z.literal(2), data: z.unknown() })
      .strict(),
    transactions: z.array(txSchema).max(10000),
    checksum: z.string().length(64),
  })
  .strict();
export type Workspace = {
  schemaVersion: 2;
  revision: number;
  migrationId: string;
  updatedAt: string;
  configuration: { contractVersion: 2; data: Configuration };
  transactions: Transaction[];
  checksum: string;
};
export function parseWorkspace(raw: string | null): Workspace {
  const parsed = shape.parse(verifiedEnvelope(raw));
  const config = parseConfigurationV2(
    parsed.configuration.data as Configuration,
  );
  const ids = new Set<string>();
  for (const t of parsed.transactions) {
    if (ids.has(t.id)) throw new Error("Transaction IDs are duplicated.");
    ids.add(t.id);
    if (t.type === "income") {
      if (
        t.categoryId !== null ||
        t.subcategoryId !== null ||
        t.subcategoryLabel !== null
      )
        throw new Error("Income cannot retain expense taxonomy.");
      continue;
    }
    const parent = config.expense.categories.find((p) => p.id === t.categoryId);
    if (
      (t.categoryId &&
        (!parent ||
          ![parent.name, ...parent.previousNames].some(
            (n) => norm(n) === norm(t.category),
          ))) ||
      (!t.categoryId && t.subcategoryId)
    )
      throw new Error("Expense parent identity is inconsistent.");
    if (t.subcategoryId) {
      const child = parent?.subcategories?.find(
        (c) => c.id === t.subcategoryId,
      );
      if (
        !child ||
        ![child.name, ...child.previousNames].includes(t.subcategoryLabel ?? "")
      )
        throw new Error(
          "Expense child identity or recorded label is inconsistent.",
        );
    } else if (t.subcategoryLabel !== null)
      throw new Error("A child label needs a child identity.");
  }
  return { ...parsed, configuration: { contractVersion: 2, data: config } };
}
export function readWorkspace(): Workspace {
  if (!assertDemoCompatibility())
    throw new Error("Enable subcategories explicitly before writing v2 data.");
  return parseWorkspace(localStorage.getItem(WORKSPACE));
}
export const readTransactions = () =>
  localStorage.getItem(MANIFEST) === null
    ? legacyTransactions()
    : readWorkspace().transactions;
export const readConfiguration = () =>
  localStorage.getItem(MANIFEST) === null
    ? legacyConfiguration()
    : readWorkspace().configuration.data;
export async function withFinanceLock<T>(fn: () => T | Promise<T>): Promise<T> {
  if (!navigator.locks?.request || !crypto.randomUUID)
    throw new Error(
      "Editing requires a secure browser with Web Locks; retained data is read-only.",
    );
  return navigator.locks.request(LOCK, fn);
}
export function previewMigration() {
  if (localStorage.getItem(MANIFEST) !== null)
    throw new Error("This workspace is already upgraded or needs recovery.");
  // Strict legacy reads: malformed or future fields must not be silently stripped.
  const raw = localStorage.getItem(LEGACY_TRANSACTIONS);
  if (raw !== null) {
    const value = JSON.parse(raw);
    if (
      !Array.isArray(value) ||
      value.some((t) =>
        Object.keys(t).some(
          (k) =>
            ![
              "id",
              "title",
              "type",
              "amount",
              "category",
              "date",
              "method",
              "note",
            ].includes(k),
        ),
      )
    )
      throw new Error(
        "Legacy transactions contain unknown fields. Preserve them for reviewed recovery.",
      );
    if (raw === "") throw new Error("Legacy transactions are empty/corrupt.");
  }
  if (localStorage.getItem(LEGACY_CONFIGURATION) === "")
    throw new Error("Legacy configuration is empty/corrupt.");
  const config = legacyConfiguration();
  const items = legacyTransactions();
  if (raw !== null) {
    const originals = JSON.parse(raw);
    if (
      items.some((t, i) =>
        Object.entries(t).some(([key, value]) => originals[i][key] !== value),
      )
    )
      throw new Error(
        "Legacy values need normalization. No automatic upgrade is safe; preserve recovery copies.",
      );
  }
  const v2 = parseConfigurationV2({
    ...config,
    expense: {
      ...config.expense,
      categories: config.expense.categories.map((p) => ({
        ...p,
        subcategories: [],
      })),
    },
  });
  const transactions = migrateTransactions(items, v2);
  return {
    fingerprints: fingerprints(),
    configuration: v2,
    transactions,
    unmapped: transactions.filter((t) => t.type === "expense" && !t.categoryId)
      .length,
  };
}
export async function migrateWorkspace(
  expected: ReturnType<typeof fingerprints>,
  recoverCandidate = false,
) {
  return withFinanceLock(() => {
    const preview = previewMigration();
    if (JSON.stringify(preview.fingerprints) !== JSON.stringify(expected))
      throw new Error(
        "Legacy data changed after preview. Preview again; no active data was changed.",
      );
    const old = localStorage.getItem(WORKSPACE);
    const staged = localStorage.getItem(STAGED);
    if (old !== null && staged !== null && old !== staged)
      throw new Error(
        "Retained upgrade candidates differ. Preserve both copies for reviewed recovery.",
      );
    let next: Workspace;
    if (old !== null || localStorage.getItem(STAGED) !== null) {
      if (!recoverCandidate)
        throw new Error(
          "An interrupted upgrade candidate exists. Export recovery copies, then explicitly resume the verified candidate.",
        );
      const candidate = parseWorkspace(old ?? localStorage.getItem(STAGED));
      if (
        candidate.revision !== 1 ||
        JSON.stringify(candidate.transactions) !==
          JSON.stringify(preview.transactions) ||
        JSON.stringify(candidate.configuration.data) !==
          JSON.stringify(preview.configuration)
      )
        throw new Error(
          "The retained candidate differs from this source. Preserve both versions; no automatic overwrite is safe.",
        );
      next = candidate;
    } else
      next = seal({
        schemaVersion: 2 as const,
        revision: 1,
        migrationId: crypto.randomUUID(),
        updatedAt: new Date().toISOString(),
        configuration: {
          contractVersion: 2 as const,
          data: preview.configuration,
        },
        transactions: preview.transactions,
      });
    const serialized = JSON.stringify(next);
    parseWorkspace(serialized);
    localStorage.setItem(STAGED, serialized);
    localStorage.setItem(WORKSPACE, serialized);
    parseWorkspace(localStorage.getItem(WORKSPACE));
    if (
      localStorage.getItem(WORKSPACE) !== serialized ||
      localStorage.getItem(STAGED) !== serialized ||
      JSON.stringify(fingerprints()) !== JSON.stringify(expected)
    )
      throw new Error(
        "Upgrade verification changed. Legacy data remains active; preserve recovery copies.",
      );
    const manifest: DemoManifest = {
      schemaVersion: 1,
      revision: 1,
      activeWorkspaceFormat: 2,
      activeBudgetFormat: 1,
      migrationId: next.migrationId,
      initialChecksum: digest(serialized),
      legacyFingerprints: expected,
      updatedAt: next.updatedAt,
    };
    localStorage.setItem(MANIFEST, JSON.stringify(manifest));
    return readWorkspace();
  });
}
function commitWorkspace(next: Workspace) {
  const { checksum: _, ...payload } = next;
  const sealed = seal(payload);
  parseWorkspace(JSON.stringify(sealed));
  localStorage.setItem(WORKSPACE, JSON.stringify(sealed));
  return sealed;
}
export async function mutateWorkspace(
  expectedRevision: number,
  transform: (workspace: Workspace) => Workspace,
) {
  return withFinanceLock(() => {
    const current = readWorkspace();
    if (current.revision !== expectedRevision)
      throw new Error(
        "Workspace changed in another tab. Inputs are kept; close this form, reload saved data and review before retrying.",
      );
    if (current.revision >= 2147483646)
      throw new Error(
        "Workspace revision capacity reached; preserve recovery copies.",
      );
    const candidate = transform(structuredClone(current));
    return commitWorkspace({
      ...candidate,
      revision: current.revision + 1,
      updatedAt: new Date().toISOString(),
    });
  });
}
export function prepareTransaction(
  config: Configuration,
  input: TransactionInput,
  original: Transaction | null,
  id: string,
): Transaction {
  const base = configuredTransactionSchema(config, original).parse(input);
  let categoryId: string | null = null,
    subcategoryId: string | null = null,
    subcategoryLabel: string | null = null;
  if (base.type === "expense") {
    const unchanged =
      original?.type === "expense" &&
      original.category === base.category &&
      (!input.categoryId || input.categoryId === original.categoryId);
    const parent = unchanged
      ? config.expense.categories.find((p) => p.id === original.categoryId)
      : config.expense.categories.find(
          (p) => p.active && p.name === base.category,
        );
    categoryId = unchanged
      ? (original.categoryId ?? null)
      : (parent?.id ?? null);
    if (!unchanged && !parent)
      throw new Error("Select an active expense parent.");
    if (input.subcategoryId) {
      const child = parent?.subcategories?.find(
        (c) => c.id === input.subcategoryId,
      );
      const retained =
        unchanged && original?.subcategoryId === input.subcategoryId;
      if (!child || (!retained && (!child.active || !parent?.active)))
        throw new Error(
          "Select an active child of this parent, or keep the recorded original selection.",
        );
      subcategoryId = child.id;
      subcategoryLabel = retained
        ? (original!.subcategoryLabel ?? child.name)
        : child.name;
    }
  }
  return {
    ...base,
    id,
    amount: toMinor(base.amount),
    categoryId,
    subcategoryId,
    subcategoryLabel,
  };
}
export function applyParentChange(workspace: Workspace, change: ConfigChange) {
  const config = workspace.configuration.data;
  if (
    change.type === "expense" &&
    change.kind === "categories" &&
    change.action === "delete"
  ) {
    if (change.id && categoryHasBudgetReference(change.id))
      throw new Error(
        "This parent is referenced by a monthly budget. Archive it instead; allocations and history are retained.",
      );
    const parent = config.expense.categories.find((p) => p.id === change.id);
    if (
      parent?.subcategories?.length ||
      workspace.transactions.some((t) => t.categoryId === change.id)
    )
      throw new Error(
        "This parent retains children or recorded uses. Archive it instead.",
      );
  }
  const children = new Map(
    config.expense.categories.map((p) => [p.id, p.subcategories ?? []]),
  );
  const legacy = structuredClone(config);
  legacy.expense.categories.forEach((p) => delete p.subcategories);
  const next = changeConfiguration(legacy, change, workspace.transactions);
  next.expense.categories.forEach(
    (p) => (p.subcategories = children.get(p.id) ?? []),
  );
  return {
    ...workspace,
    configuration: {
      contractVersion: 2 as const,
      data: parseConfigurationV2(next),
    },
  };
}
export type ChildChange = {
  parentId: string;
  action: "add" | "rename" | "archive" | "restore" | "delete";
  id?: string;
  name?: string;
};
export function applyChildChange(workspace: Workspace, change: ChildChange) {
  const parent = workspace.configuration.data.expense.categories.find(
    (p) => p.id === change.parentId,
  );
  if (!parent) throw new Error("This expense parent no longer exists.");
  const children = parent.subcategories!;
  const child = children.find((c) => c.id === change.id);
  if (change.action === "add") {
    if (!parent.active)
      throw new Error("Restore the parent before adding a new child.");
    children.push(
      childSchema.parse({
        id: change.id ?? crypto.randomUUID(),
        name: change.name,
        active: true,
        previousNames: [],
      }),
    );
  } else {
    if (!child) throw new Error("This subcategory no longer exists.");
    if (change.action === "rename") {
      const n = childSchema.shape.name.parse(change.name);
      if (child.name !== n) {
        child.previousNames = [
          ...new Set([...child.previousNames, child.name]),
        ];
        child.name = n;
      }
    } else if (change.action === "archive") child.active = false;
    else if (change.action === "restore") child.active = true;
    else {
      if (workspace.transactions.some((t) => t.subcategoryId === child.id))
        throw new Error("This subcategory is used; archive it instead.");
      parent.subcategories = children.filter((c) => c.id !== child.id);
    }
  }
  parseConfigurationV2(workspace.configuration.data);
  return workspace;
}
export function recoveryBundle() {
  return JSON.stringify(
    {
      warning:
        "Sensitive browser-local recovery copies. No automatic merge or rollback is safe after v2 writes.",
      capturedAt: new Date().toISOString(),
      copies: Object.fromEntries(
        [
          MANIFEST,
          WORKSPACE,
          STAGED,
          LEGACY_TRANSACTIONS,
          LEGACY_CONFIGURATION,
          "raas_paisa_demo_budgets_v1",
          "raas_paisa_demo_budgets_v2",
          "raas_paisa_demo_budgets_v2_initial",
          "raas_paisa_demo_wealth_v1",
        ].map((key) => [key, localStorage.getItem(key)]),
      ),
    },
    null,
    2,
  );
}
export function subcategoryReport(items: Transaction[], config: Configuration) {
  const groups = new Map<
    string,
    {
      name: string;
      total: number;
      children: Map<string, { name: string; total: number }>;
    }
  >();
  for (const t of items)
    if (t.type === "expense") {
      const key = t.categoryId ? `parent:${t.categoryId}` : "unmapped";
      let row = groups.get(key);
      if (!row) {
        row = {
          name:
            config.expense.categories.find((p) => p.id === t.categoryId)
              ?.name ?? "Unmapped",
          total: 0,
          children: new Map(),
        };
        groups.set(key, row);
      }
      row.total += t.amount;
      const id = t.subcategoryId ?? "none";
      const child = row.children.get(id) ?? {
        name:
          config.expense.categories
            .find((p) => p.id === t.categoryId)
            ?.subcategories?.find((c) => c.id === t.subcategoryId)?.name ??
          t.subcategoryLabel ??
          "No subcategory",
        total: 0,
      };
      child.total += t.amount;
      row.children.set(id, child);
      if (
        !Number.isSafeInteger(row.total) ||
        !Number.isSafeInteger(child.total)
      )
        throw new Error("Taxonomy totals exceed the safe display range.");
    }
  return groups;
}
