/** Account-only, storage-free wealth contracts. No demo persistence or transaction writes. */
import { z } from "zod";
export const ACCOUNT_WEALTH_MAX = 9999999999999;
export const ACCOUNT_WEALTH_GROUPS = {
  asset: ["cash_bank", "investment", "property", "other_asset"],
  liability: [
    "credit_card",
    "home_loan",
    "personal_loan",
    "vehicle_loan",
    "other_liability",
  ],
} as const;
export function accountWealthToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  return ["year", "month", "day"]
    .map((type) => parts.find((p) => p.type === type)!.value)
    .join("-");
}
export function realWealthDate(value: string) {
  if (
    !/^(?:19\d{2}|20\d{2}|2100)-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/.test(
      value,
    )
  )
    return false;
  const d = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
export const accountWealthDate = z
  .string()
  .refine(realWealthDate, "Choose a real date between 1900 and 2100.");
const valuationDate = accountWealthDate.refine(
  (v) => v <= accountWealthToday(),
  "Valuation/as-of dates cannot be in the future in Asia/Kolkata.",
);
export const wealthRevision = z.number().int().min(1).max(2147483646);
const expected = z.number().int().min(0).max(2147483646);
export function accountWealthPaise(value: string) {
  if (!/^(?:0|[1-9]\d{0,10})(?:\.\d{1,2})?$/.test(value))
    throw new Error(
      "Enter non-negative INR without commas, with at most 11 whole digits and 2 decimals.",
    );
  const [whole, frac = ""] = value.split(".");
  const n = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  if (n > ACCOUNT_WEALTH_MAX)
    throw new Error("The supported maximum balance is ₹99,99,99,99,999.99.");
  return n;
}
const balance = z.string().refine((v) => {
  try {
    accountWealthPaise(v);
    return true;
  } catch {
    return false;
  }
}, "Enter a non-negative INR balance within the supported range, without commas.");
const name = z
  .string()
  .trim()
  .min(1, "Enter an item name.")
  .max(80)
  .refine(
    (v) => !/[\u0000-\u001f\u007f-\u009f]/.test(v),
    "Control characters are not supported.",
  );
const kind = z.enum(["asset", "liability"]);
const group = z.enum([
  ...ACCOUNT_WEALTH_GROUPS.asset,
  ...ACCOUNT_WEALTH_GROUPS.liability,
]);
const contract = { contractVersion: z.literal(1) };
export const createAccountWealth = z
  .object({
    ...contract,
    id: z.uuid(),
    initialObservationId: z.uuid(),
    initialRevisionId: z.uuid(),
    kind,
    group,
    name,
    balance,
    valuationDate,
    note: z.string().max(240),
  })
  .strict()
  .refine(
    (v) =>
      (ACCOUNT_WEALTH_GROUPS[v.kind] as readonly string[]).includes(v.group),
    "Choose a group for this item type.",
  );
export const updateAccountWealth = z
  .object({
    ...contract,
    revision: wealthRevision,
    name,
    archived: z.boolean(),
  })
  .strict();
export const observeAccountWealth = z
  .object({
    ...contract,
    id: z.uuid(),
    observationId: z.uuid(),
    itemRevision: wealthRevision,
    expectedObservationRevision: expected,
    valuationDate,
    balance,
    note: z.string().max(240),
  })
  .strict();
export const closeAccountWealth = z
  .object({
    ...contract,
    id: z.uuid(),
    observationId: z.uuid(),
    observationRevisionId: z.uuid(),
    revision: wealthRevision,
    closedOn: valuationDate,
    expectedObservationRevision: expected,
  })
  .strict();
export const wealthHistoryCursor = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}:[1-9]\d{0,9}$/)
  .refine((v) => {
    const [date, rev] = v.split(":");
    return (
      realWealthDate(date) && wealthRevision.safeParse(Number(rev)).success
    );
  }, "Choose a valid history cursor.");
export function accountWealthQuery(
  params: URLSearchParams,
  mode: "snapshot" | "history" | "trend",
) {
  const allowed =
    mode === "snapshot"
      ? ["asOf", "limit", "after", "includeArchived"]
      : mode === "history"
        ? ["limit", "before"]
        : ["endMonth", "count"];
  for (const key of params.keys())
    if (!allowed.includes(key) || params.getAll(key).length !== 1)
      throw new Error("Unknown or duplicate wealth query parameter.");
  const integer = (key: string, fallback: number, max: number) => {
    const v = params.get(key);
    if (v !== null && !/^[1-9]\d*$/.test(v))
      throw new Error("Choose a bounded positive integer.");
    return z
      .number()
      .int()
      .min(1)
      .max(max)
      .parse(v === null ? fallback : Number(v));
  };
  if (mode === "snapshot") {
    const archived = params.get("includeArchived") ?? "false";
    if (!["true", "false"].includes(archived))
      throw new Error("includeArchived must be true or false.");
    return {
      asOf: valuationDate.parse(params.get("asOf") ?? accountWealthToday()),
      limit: integer("limit", 25, 100),
      after: params.has("after") ? z.uuid().parse(params.get("after")) : null,
      includeArchived: archived === "true",
    };
  }
  if (mode === "history") {
    const before = params.has("before")
      ? wealthHistoryCursor.parse(params.get("before"))
      : null;
    return {
      limit: integer("limit", 25, 100),
      beforeDate: before?.split(":")[0] ?? null,
      beforeRevision: before ? Number(before.split(":")[1]) : null,
    };
  }
  const today = accountWealthToday(),
    d = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - 1);
  const month = params.get("endMonth") ?? d.toISOString().slice(0, 7);
  if (!realWealthDate(`${month}-01`) || month >= today.slice(0, 7))
    throw new Error(
      "Trends require completed calendar months between 1900 and 2100.",
    );
  return { endMonth: month, count: integer("count", 12, 24) };
}
const safeInteger = z
  .union([z.string().regex(/^-?\d+$/), z.number().int()])
  .transform(Number)
  .refine(Number.isSafeInteger, "Unsafe aggregate amount.");
const nonnegative = safeInteger.refine((n) => n >= 0);
const minor = nonnegative.refine((n) => n <= ACCOUNT_WEALTH_MAX);
const timestamp = z
  .string()
  .refine((v) => Number.isFinite(Date.parse(v)), "Invalid timestamp.");
export const accountWealthTotals = z
  .object({
    assetsPaise: nonnegative,
    liabilitiesPaise: nonnegative,
    netWorthPaise: safeInteger,
    archivedAssetsPaise: nonnegative,
    archivedLiabilitiesPaise: nonnegative,
    itemCount: z.number().int().min(0).max(100),
    knownCount: z.number().int().min(0).max(100),
    staleCount: z.number().int().min(0).max(100),
    incomplete: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (
      v.netWorthPaise !== v.assetsPaise - v.liabilitiesPaise ||
      v.archivedAssetsPaise > v.assetsPaise ||
      v.archivedLiabilitiesPaise > v.liabilitiesPaise ||
      v.knownCount > v.itemCount ||
      v.staleCount > v.knownCount ||
      v.incomplete !== v.knownCount < v.itemCount
    )
      ctx.addIssue({
        code: "custom",
        message: "Wealth totals are inconsistent.",
      });
  });
const row = z.object({
  id: z.uuid(),
  kind,
  group,
  name,
  currency: z.literal("INR"),
  archived: z.boolean(),
  closedOn: accountWealthDate.nullable(),
  closeOperationId: z.uuid().nullable(),
  revision: wealthRevision,
  createdAt: timestamp,
  updatedAt: timestamp,
  valuePaise: minor.nullable(),
  valuationDate: accountWealthDate.nullable(),
  observationId: z.uuid().nullable(),
  observationRevisionId: z.uuid().nullable(),
  observationRevision: wealthRevision.nullable(),
  ageDays: z.number().int().min(0).nullable(),
  stale: z.boolean(),
});
export const accountWealthSnapshot = z
  .object({
    contractVersion: z.literal(1),
    asOf: accountWealthDate,
    totals: accountWealthTotals,
    items: z.array(row).max(100),
    nextCursor: z.uuid().nullable(),
  })
  .superRefine((v, ctx) => {
    if (
      new Set(v.items.map((r) => r.id)).size !== v.items.length ||
      v.items.length > v.totals.itemCount
    )
      ctx.addIssue({ code: "custom", message: "Wealth page is inconsistent." });
    for (const r of v.items) {
      const missing = r.valuePaise === null,
        age = r.valuationDate
          ? Math.round(
              (Date.parse(v.asOf) - Date.parse(r.valuationDate)) / 86400000,
            )
          : null;
      if (
        !(ACCOUNT_WEALTH_GROUPS[r.kind] as readonly string[]).includes(
          r.group,
        ) ||
        [
          r.valuationDate,
          r.observationId,
          r.observationRevisionId,
          r.observationRevision,
          r.ageDays,
        ].some((x) => (x === null) !== missing) ||
        r.stale !== (r.ageDays !== null && r.ageDays > 35) ||
        r.ageDays !== age ||
        (r.closedOn === null) !== (r.closeOperationId === null)
      )
        ctx.addIssue({
          code: "custom",
          message: "Wealth valuation is inconsistent.",
        });
    }
  });
export const accountWealthHistory = z
  .object({
    contractVersion: z.literal(1),
    itemId: z.uuid(),
    itemRevision: wealthRevision,
    closedOn: accountWealthDate.nullable(),
    closeOperationId: z.uuid().nullable(),
    totalRevisions: z.number().int().min(1).max(50000),
    totalDates: z.number().int().min(1).max(50000),
    rows: z
      .array(
        z.object({
          id: z.uuid(),
          observationId: z.uuid(),
          itemId: z.uuid(),
          valuationDate: accountWealthDate,
          amountPaise: minor,
          revision: wealthRevision,
          note: z.string().max(240),
          createdAt: timestamp,
          currentRevision: z.boolean(),
        }),
      )
      .max(100),
    nextCursor: wealthHistoryCursor.nullable(),
  })
  .superRefine((v, ctx) => {
    if (
      v.totalDates > v.totalRevisions ||
      v.rows.length > v.totalRevisions ||
      new Set(v.rows.map((r) => r.id)).size !== v.rows.length ||
      v.rows.some((r) => r.itemId !== v.itemId) ||
      (v.closedOn === null) !== (v.closeOperationId === null)
    )
      ctx.addIssue({
        code: "custom",
        message: "Wealth history is inconsistent.",
      });
  });
export const accountWealthTrend = z
  .object({
    contractVersion: z.literal(1),
    points: z
      .array(z.object({ asOf: accountWealthDate, totals: accountWealthTotals }))
      .min(1)
      .max(24),
  })
  .superRefine((v, ctx) => {
    if (v.points.some((r, i) => i > 0 && r.asOf <= v.points[i - 1].asOf))
      ctx.addIssue({
        code: "custom",
        message: "Trend dates are inconsistent.",
      });
  });
export type AccountWealthSnapshot = z.infer<typeof accountWealthSnapshot>;
export type AccountWealthHistory = z.infer<typeof accountWealthHistory>;
