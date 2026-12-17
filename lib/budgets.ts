import { assertDemoCompatibility } from "./demo-manifest";
import { z } from "zod";
import type { Transaction } from "./data";

export const BUDGET_KEY = "raas_paisa_demo_budgets_v1";
export const MANIFEST_KEY = "raas_paisa_demo_data_manifest_v1";
export const FINANCE_LOCK = "raas_paisa_demo_finance_write";
const MAX_REVISION = 2147483646;
const monthSchema = z
  .string()
  .regex(/^(?:19\d{2}|20\d{2}|2100)-(?:0[1-9]|1[0-2])$/);
const timestamp = z.string().refine((v) => {
  const date = new Date(v);
  return Number.isFinite(date.getTime()) && date.toISOString() === v;
});
const revision = z.number().int().min(1).max(MAX_REVISION);
const recordSchema = z
  .object({
    id: z.uuid(),
    month: monthSchema,
    limitPaise: z.number().int().min(1).max(9999999999),
    revision,
    updatedAt: timestamp,
  })
  .strict();
const envelopeSchema = z
  .object({
    schemaVersion: z.literal(1),
    revision,
    updatedAt: timestamp,
    budgets: z.array(recordSchema).max(2412),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (
      new Set(value.budgets.map((b) => b.month)).size !==
        value.budgets.length ||
      new Set(value.budgets.map((b) => b.id)).size !== value.budgets.length
    )
      ctx.addIssue({
        code: "custom",
        message: "Budget months and IDs must be unique.",
      });
  });
export type Budget = z.infer<typeof recordSchema>;
export type BudgetStore = {
  schemaVersion: 1;
  revision: number;
  updatedAt: string | null;
  budgets: Budget[];
};
export function validBudgetMonth(value: string) {
  return monthSchema.safeParse(value).success;
}
export function kolkataMonth(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now);
  return `${parts.find((p) => p.type === "year")!.value}-${parts.find((p) => p.type === "month")!.value}`;
}
export function parseBudgetLimit(value: string): number {
  if (!/^(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/.test(value))
    throw new Error(
      "Enter an INR amount without commas, up to 8 whole digits and 2 decimals.",
    );
  const [whole, fraction = ""] = value.split(".");
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (result < 1 || result > 9999999999)
    throw new Error(
      "The monthly limit must be between ₹0.01 and ₹9,99,99,999.99.",
    );
  return result;
}
export class BudgetConflict extends Error {
  constructor() {
    super(
      "Budget data changed in another tab. Your input is kept. Reload the saved version and review before retrying.",
    );
  }
}
type StorageReader = Pick<Storage, "getItem">;
export function readBudgetStore(
  storage: StorageReader = localStorage,
): BudgetStore {
  // P4 workspace v2 is compatible with overall v1 caps. Unknown manifest/budget
  // formats and old-client data forks remain fail-closed.
  if (assertDemoCompatibility(storage)?.activeBudgetFormat === 2)
    throw new Error(
      "Category budgets are enabled. This legacy budget writer is read-only; reload the current app.",
    );
  const raw = storage.getItem(BUDGET_KEY);
  if (raw === null)
    return { schemaVersion: 1, revision: 0, updatedAt: null, budgets: [] };
  let decoded: unknown;
  try {
    decoded = JSON.parse(raw);
  } catch {
    throw new Error(
      "Saved budgets could not be read. They have not been overwritten. Preserve browser data for recovery.",
    );
  }
  const parsed = envelopeSchema.safeParse(decoded);
  if (!parsed.success)
    throw new Error(
      "Saved budgets are invalid or from another version. They have not been overwritten. Preserve browser data and use the matching app version for recovery.",
    );
  return parsed.data;
}
const common = {
  id: z.uuid(),
  month: monthSchema,
  expectedStoreRevision: z.number().int().min(0).max(MAX_REVISION),
  recordRevision: z.number().int().min(0).max(MAX_REVISION),
  confirmPastEdit: z.boolean(),
};
const commandSchema = z.discriminatedUnion("kind", [
  z.object({ ...common, kind: z.literal("save"), limit: z.string() }).strict(),
  z.object({ ...common, kind: z.literal("delete") }).strict(),
]);
export type BudgetCommand = z.infer<typeof commandSchema>;
export function applyBudgetCommand(
  store: BudgetStore,
  input: BudgetCommand,
  now = new Date(),
): BudgetStore {
  const command = commandSchema.parse(input);
  if (store.revision !== command.expectedStoreRevision)
    throw new BudgetConflict();
  const existing = store.budgets.find((b) => b.month === command.month);
  if (
    (existing &&
      (existing.id !== command.id ||
        existing.revision !== command.recordRevision)) ||
    (!existing && command.recordRevision !== 0) ||
    (command.kind === "delete" && !existing)
  )
    throw new BudgetConflict();
  if (
    store.budgets.some((b) => b.id === command.id && b.month !== command.month)
  )
    throw new Error("A saved budget cannot be moved to another month.");
  if (command.month < kolkataMonth(now) && !command.confirmPastEdit)
    throw new Error(
      "Confirm this past-month change before saving. The month may have rolled over while this form was open.",
    );
  if (
    store.revision >= MAX_REVISION ||
    (existing?.revision ?? 0) >= MAX_REVISION
  )
    throw new Error(
      "Budget revision capacity reached. Preserve your data for recovery; no change was saved.",
    );
  const updatedAt = now.toISOString();
  let budgets = store.budgets.filter((b) => b.month !== command.month);
  if (command.kind === "save")
    budgets = [
      ...budgets,
      {
        id: command.id,
        month: command.month,
        limitPaise: parseBudgetLimit(command.limit),
        revision: (existing?.revision ?? 0) + 1,
        updatedAt,
      },
    ];
  return envelopeSchema.parse({
    schemaVersion: 1,
    revision: store.revision + 1,
    updatedAt,
    budgets,
  });
}
export function budgetWritesAvailable() {
  return (
    typeof navigator !== "undefined" &&
    !!navigator.locks?.request &&
    !!globalThis.crypto?.randomUUID
  );
}
export async function writeBudgetCommand(
  input: BudgetCommand,
): Promise<BudgetStore> {
  if (!budgetWritesAvailable())
    throw new Error(
      "Budget editing needs a secure browser with Web Locks. You can view existing budgets; use a supported browser to make changes.",
    );
  return navigator.locks.request(FINANCE_LOCK, () => {
    const next = applyBudgetCommand(readBudgetStore(), input);
    // Exactly one key commits the envelope. No transaction/configuration writes.
    localStorage.setItem(BUDGET_KEY, JSON.stringify(next));
    return next;
  });
}
export function budgetSummary(
  items: Transaction[],
  month: string,
  budget: Budget | null,
) {
  monthSchema.parse(month);
  let spentPaise = 0;
  for (const item of items) {
    if (item.type !== "expense" || !item.date.startsWith(`${month}-`)) continue;
    if (
      !Number.isSafeInteger(item.amount) ||
      item.amount <= 0 ||
      !Number.isSafeInteger(spentPaise + item.amount)
    )
      throw new Error(
        "Spending exceeds the safe display range or contains an invalid amount. No zero estimate has been substituted.",
      );
    spentPaise += item.amount;
  }
  if (!budget)
    return { spentPaise, remainingPaise: null, status: "No budget set" };
  const limit = budget.limitPaise;
  return {
    spentPaise,
    remainingPaise: limit - spentPaise,
    status:
      spentPaise > limit
        ? "Over budget"
        : spentPaise === limit
          ? "Fully used"
          : spentPaise >= Math.ceil((limit * 4) / 5)
            ? "Nearing limit"
            : "Within budget",
  };
}
