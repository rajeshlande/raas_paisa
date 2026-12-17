/** Storage-free account budget contract and presentation math. No demo repository. */
import { z } from "zod";
export const accountBudgetMonth = z
  .string()
  .regex(
    /^(?:19\d{2}|20\d{2}|2100)-(?:0[1-9]|1[0-2])$/,
    "Choose a month between 1900 and 2100.",
  );
export const budgetRevision = z.number().int().min(1).max(2147483646);
export function budgetMonthNow(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-IN", {
    year: "numeric",
    month: "2-digit",
    timeZone: "Asia/Kolkata",
  }).formatToParts(now);
  return `${parts.find((p) => p.type === "year")!.value}-${parts.find((p) => p.type === "month")!.value}`;
}
export function previousAccountBudgetMonth(month: string) {
  accountBudgetMonth.parse(month);
  const [y, m] = month.split("-").map(Number);
  return y === 1900 && m === 1
    ? null
    : `${m === 1 ? y - 1 : y}-${String(m === 1 ? 12 : m - 1).padStart(2, "0")}`;
}
export function accountBudgetPaise(value: string, zero = false) {
  if (!/^(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/.test(value))
    throw new Error(
      "Enter INR without commas, at most 8 whole digits and 2 decimals.",
    );
  const [whole, frac = ""] = value.split("."),
    paise = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  if (paise < (zero ? 0 : 1) || paise > 9999999999)
    throw new Error(
      zero
        ? "Allocation must be zero or positive, within the supported range."
        : "Overall limit must be at least ₹0.01 and at most ₹9,99,99,999.99.",
    );
  return paise;
}
export const accountBudgetInput = (paise: number) =>
  `${Math.trunc(paise / 100)}.${String(paise % 100).padStart(2, "0")}`;
const decimal = (zero = false) =>
  z.string().refine(
    (s) => {
      try {
        accountBudgetPaise(s, zero);
        return true;
      } catch {
        return false;
      }
    },
    zero
      ? "Enter a non-negative INR allocation, without commas."
      : "Enter a positive INR overall limit, without commas.",
  );
const fields = {
  contractVersion: z.literal(2),
  configurationRevision: budgetRevision,
  confirmPastEdit: z.boolean().default(false),
};
const editable = {
  limit: decimal(),
  allocations: z
    .array(
      z
        .object({
          categoryId: z.string().min(1).max(100),
          limit: decimal(true),
        })
        .strict(),
    )
    .max(100),
};
function allocationCheck(
  value: {
    limit: string;
    allocations: { categoryId: string; limit: string }[];
  },
  ctx: z.RefinementCtx,
) {
  try {
    if (
      new Set(value.allocations.map((a) => a.categoryId)).size !==
      value.allocations.length
    )
      ctx.addIssue({
        code: "custom",
        message: "Each category may be allocated once.",
      });
    if (
      value.allocations.reduce(
        (n, a) => n + accountBudgetPaise(a.limit, true),
        0,
      ) > accountBudgetPaise(value.limit)
    )
      ctx.addIssue({
        code: "custom",
        message: "Allocations cannot exceed the overall limit.",
      });
  } catch {
    /* Individual money schemas report the invalid input. */
  }
}
export const createAccountBudget = z
  .object({ ...fields, ...editable, id: z.uuid(), month: accountBudgetMonth })
  .strict()
  .superRefine(allocationCheck);
export const updateAccountBudget = z
  .object({ ...fields, ...editable, revision: budgetRevision })
  .strict()
  .superRefine(allocationCheck);
export const deleteAccountBudget = z
  .object({ ...fields, revision: budgetRevision })
  .strict();
export const copyAccountBudget = z
  .object({
    ...fields,
    id: z.uuid(),
    month: accountBudgetMonth,
    revision: z.number().int().min(0).max(2147483646),
    sourceId: z.uuid(),
    sourceRevision: budgetRevision,
    confirmReplace: z.boolean().default(false),
    acknowledgeExcluded: z.boolean().default(false),
  })
  .strict();
const minor = z
  .union([z.string().regex(/^\d+$/), z.number().int().nonnegative()])
  .transform(Number)
  .refine(Number.isSafeInteger, "Totals exceed the safe display range.");
const plan = z.object({
  id: z.uuid(),
  month: accountBudgetMonth,
  limitPaise: minor.refine((n) => n >= 1 && n <= 9999999999),
  revision: budgetRevision,
  updatedAt: z.string(),
  allocations: z
    .array(
      z.object({
        categoryId: z.string().min(1).max(100),
        categoryLabel: z.string().min(1).max(50),
        limitPaise: minor.refine((n) => n <= 9999999999),
      }),
    )
    .max(100),
});
export const accountBudgetSnapshot = z
  .object({
    contractVersion: z.literal(2),
    month: accountBudgetMonth,
    configurationRevision: budgetRevision,
    parents: z
      .array(
        z.object({
          id: z.string().min(1).max(100),
          name: z.string().min(1).max(50),
          active: z.boolean(),
        }),
      )
      .max(100),
    budget: plan.nullable(),
    spending: z.object({
      spentPaise: minor,
      categories: z
        .array(
          z.object({ categoryId: z.string().nullable(), spentPaise: minor }),
        )
        .max(101),
    }),
  })
  .superRefine((value, ctx) => {
    const total = value.spending.categories.reduce(
      (n, r) => n + r.spentPaise,
      0,
    );
    if (
      !Number.isSafeInteger(total) ||
      total !== value.spending.spentPaise ||
      new Set(value.spending.categories.map((r) => r.categoryId)).size !==
        value.spending.categories.length
    )
      ctx.addIssue({
        code: "custom",
        message: "Spending totals are inconsistent.",
      });
    if (
      value.budget &&
      (value.budget.month !== value.month ||
        new Set(value.budget.allocations.map((a) => a.categoryId)).size !==
          value.budget.allocations.length ||
        value.budget.allocations.reduce((n, a) => n + a.limitPaise, 0) >
          value.budget.limitPaise)
    )
      ctx.addIssue({
        code: "custom",
        message: "Budget totals are inconsistent.",
      });
  });
export type AccountBudgetSnapshot = z.infer<typeof accountBudgetSnapshot>;
export type AccountBudget = NonNullable<AccountBudgetSnapshot["budget"]>;
export function accountBudgetStatus(limit: number | null, spent: number) {
  return limit === null
    ? "Not budgeted"
    : limit === 0
      ? spent > 0
        ? "Over budget"
        : "Zero allocated"
      : spent > limit
        ? "Over budget"
        : spent === limit
          ? "Fully used"
          : spent * 100 >= limit * 80
            ? "Nearing limit"
            : "Within budget";
}
export function accountBudgetSummary(snapshot: AccountBudgetSnapshot) {
  const plan = snapshot.budget,
    spent = snapshot.spending.spentPaise;
  const ids = new Set([
    ...snapshot.parents.filter((p) => p.active).map((p) => p.id),
    ...(plan?.allocations ?? []).map((a) => a.categoryId),
    ...snapshot.spending.categories
      .map((r) => r.categoryId)
      .filter((id): id is string => id !== null),
  ]);
  const rows = [...ids].map((id) => {
    const parent = snapshot.parents.find((p) => p.id === id),
      allocation = plan?.allocations.find((a) => a.categoryId === id),
      spending =
        snapshot.spending.categories.find((r) => r.categoryId === id)
          ?.spentPaise ?? 0,
      limit = allocation?.limitPaise ?? null;
    return {
      id,
      name: parent?.name ?? allocation?.categoryLabel ?? "Retained category",
      archived: parent?.active === false,
      recordedLabel: allocation?.categoryLabel,
      limitPaise: limit,
      spentPaise: spending,
      remainingPaise: limit === null ? null : limit - spending,
      status: accountBudgetStatus(limit, spending),
    };
  });
  return {
    spentPaise: spent,
    remainingPaise: plan ? plan.limitPaise - spent : null,
    unallocatedPaise: plan
      ? plan.limitPaise - plan.allocations.reduce((n, a) => n + a.limitPaise, 0)
      : null,
    unmappedPaise:
      snapshot.spending.categories.find((r) => r.categoryId === null)
        ?.spentPaise ?? 0,
    status: accountBudgetStatus(plan?.limitPaise ?? null, spent),
    rows,
  };
}
export function accountBudgetCopyPreview(
  source: AccountBudgetSnapshot,
  target: AccountBudgetSnapshot,
) {
  if (source.month !== previousAccountBudgetMonth(target.month))
    throw new Error("Copy source must be the preceding calendar month.");
  if (!source.budget)
    throw new Error("No budget exists in the previous month.");
  if (source.configurationRevision !== target.configurationRevision)
    throw new Error(
      "Configuration changed during preview. Reload the preview.",
    );
  const included = source.budget.allocations.filter((a) =>
    target.parents.some((p) => p.id === a.categoryId && p.active),
  );
  const excluded = source.budget.allocations.filter(
    (a) => !included.includes(a),
  );
  return {
    source,
    target,
    included,
    excluded,
    unallocatedPaise:
      source.budget.limitPaise - included.reduce((n, a) => n + a.limitPaise, 0),
  };
}
export type AccountBudgetCopyPreview = ReturnType<
  typeof accountBudgetCopyPreview
>;
