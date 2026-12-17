import { z } from "zod";
import {
  assertDemoCompatibility,
  verifiedEnvelope,
  BUDGET_V2,
} from "./demo-manifest";
export const allocationSchema = z
  .object({
    categoryId: z.string().min(1).max(100),
    categoryLabel: z.string().min(1).max(50),
    limitPaise: z.number().int().min(0).max(9999999999),
  })
  .strict();
const revision = z.number().int().min(1).max(2147483646);
const timestamp = z.string().datetime();
export const categoryBudgetSchema = z
  .object({
    id: z.uuid(),
    month: z.string().regex(/^(?:19\d{2}|20\d{2}|2100)-(?:0[1-9]|1[0-2])$/),
    limitPaise: z.number().int().min(1).max(9999999999),
    revision,
    updatedAt: timestamp,
    allocations: z.array(allocationSchema).max(100),
  })
  .strict()
  .superRefine((b, ctx) => {
    if (
      new Set(b.allocations.map((a) => a.categoryId)).size !==
        b.allocations.length ||
      b.allocations.reduce((s, a) => s + a.limitPaise, 0) > b.limitPaise
    )
      ctx.addIssue({
        code: "custom",
        message:
          "Category allocations must be unique and their sum cannot exceed the overall cap.",
      });
  });
export const categoryBudgetEnvelope = z
  .object({
    schemaVersion: z.literal(2),
    revision,
    migrationId: z.uuid(),
    updatedAt: timestamp,
    budgets: z.array(categoryBudgetSchema).max(2412),
    checksum: z.string().length(64),
  })
  .strict()
  .superRefine((s, ctx) => {
    if (
      new Set(s.budgets.map((b) => b.id)).size !== s.budgets.length ||
      new Set(s.budgets.map((b) => b.month)).size !== s.budgets.length
    )
      ctx.addIssue({
        code: "custom",
        message: "Budget months and IDs must be unique.",
      });
  });
export type CategoryBudget = z.infer<typeof categoryBudgetSchema>;
export type CategoryBudgetStore = z.infer<typeof categoryBudgetEnvelope>;
export function parseCategoryBudgetStore(raw: string | null) {
  return categoryBudgetEnvelope.parse(verifiedEnvelope(raw));
}
export function readCategoryBudgetStore(
  storage: Pick<Storage, "getItem"> = localStorage,
): CategoryBudgetStore {
  const m = assertDemoCompatibility(storage);
  if (m?.activeBudgetFormat !== 2)
    throw new Error(
      "Enable category budgets explicitly before using this format.",
    );
  const store = parseCategoryBudgetStore(storage.getItem(BUDGET_V2));
  if (store.migrationId !== m.budgetMigration!.id)
    throw new Error(
      "Budget migration identity mismatch. Preserve recovery copies.",
    );
  return store;
}
export function categoryHasBudgetReference(categoryId: string) {
  const m = assertDemoCompatibility();
  return (
    m?.activeBudgetFormat === 2 &&
    readCategoryBudgetStore().budgets.some((b) =>
      b.allocations.some((a) => a.categoryId === categoryId),
    )
  );
}
