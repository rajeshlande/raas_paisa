/** Account-only manual personal loans. No transaction, net-worth or browser storage writes. */
import { z } from "zod";
export const LOAN_MAX_PAISE = 9999999999;
export function loanToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  return ["year", "month", "day"]
    .map((k) => parts.find((p) => p.type === k)!.value)
    .join("-");
}
const date = z.string().refine((v) => {
  if (!/^(?:19\d{2}|20\d{2}|2100)-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(v + "T00:00:00Z");
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === v;
}, "Choose a real date between 1900 and 2100.");
const pastDate = date.refine(
  (v) => v <= loanToday(),
  "The date cannot be in the future (Asia/Kolkata).",
);
export function loanPaise(value: string) {
  if (!/^(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/.test(value))
    throw new Error(
      "Enter positive INR without commas, up to 8 whole digits and 2 decimals.",
    );
  const [whole, fraction = ""] = value.split(".");
  const n = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (n < 1 || n > LOAN_MAX_PAISE)
    throw new Error("Amount must be ₹0.01–₹9,99,99,999.99.");
  return n;
}
export const loanAmountInput = (value: number) =>
  `${Math.trunc(value / 100)}.${String(value % 100).padStart(2, "0")}`;
const amount = z.string().refine((v) => {
  try {
    loanPaise(v);
    return true;
  } catch {
    return false;
  }
}, "Enter positive INR up to ₹9,99,99,999.99, without commas and with at most 2 decimals.");
const person = z
  .string()
  .trim()
  .min(1, "Enter the person’s name.")
  .max(80)
  .refine(
    (v) => !/[\u0000-\u001f\u007f-\u009f]/.test(v),
    "Names cannot contain control characters.",
  );
const note = z
  .string()
  .max(240)
  .refine(
    (v) => !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/.test(v),
    "Notes contain unsupported control characters.",
  );
const revision = z.number().int().min(1).max(2147483646);
const contract = { contractVersion: z.literal(1) };
const fields = {
  person,
  relationship: z.enum(["friend", "family", "other"]),
  amount,
  loanDate: pastDate,
  dueDate: date.nullable(),
  note,
};
const dateOrder = (v: { loanDate: string; dueDate: string | null }) =>
  !v.dueDate || v.dueDate >= v.loanDate;
export const createLoan = z
  .object({
    ...contract,
    ...fields,
    id: z.uuid(),
    direction: z.enum(["lent", "borrowed"]),
  })
  .strict()
  .refine(dateOrder, "Due date must be on or after the loan date.");
export const updateLoan = z
  .object({ ...contract, ...fields, revision })
  .strict()
  .refine(dateOrder, "Due date must be on or after the loan date.");
export const repayLoan = z
  .object({ ...contract, revision, id: z.uuid(), amount, date: pastDate, note })
  .strict();
export const voidLoanRepayment = z
  .object({
    ...contract,
    revision,
    reason: note.refine(
      (v) => v.trim().length >= 2,
      "Enter a reason for voiding this repayment.",
    ),
  })
  .strict();
export const deleteLoan = z.object({ ...contract, revision }).strict();
export function loanQuery(params: URLSearchParams) {
  const values: Record<string, string> = {};
  for (const [k, v] of params) {
    if (k in values) throw new Error("Duplicate loan query parameter.");
    values[k] = v;
  }
  return z
    .object({
      direction: z.enum(["all", "lent", "borrowed"]).default("all"),
      status: z.enum(["all", "open", "settled", "overdue"]).default("all"),
      search: z.string().trim().max(80).default(""),
      limit: z.coerce.number().int().min(1).max(100).default(25),
      after: z.uuid().optional(),
    })
    .strict()
    .parse(values);
}
export function loanHistoryPage(params: URLSearchParams) {
  if (
    [...params.keys()].some((k) => k !== "page") ||
    params.getAll("page").length > 1
  )
    throw new Error("Invalid loan history query.");
  return z.coerce
    .number()
    .int()
    .min(1)
    .max(40)
    .parse(params.get("page") ?? 1);
}
// SQL emits decimal strings; the validated API emits safe integer numbers.
// Accept both for the server/client validation boundary, never fractional/unsafe values.
const outputPaise = z
  .union([
    z
      .string()
      .regex(/^(0|[1-9]\d*)$/)
      .transform(Number),
    z.number(),
  ])
  .pipe(z.number().int().min(0).max(Number.MAX_SAFE_INTEGER));
export const loanRecord = z
  .object({
    id: z.uuid(),
    direction: z.enum(["lent", "borrowed"]),
    person,
    relationship: z.enum(["friend", "family", "other"]),
    amountPaise: outputPaise,
    repaidPaise: outputPaise,
    outstandingPaise: outputPaise,
    loanDate: date,
    dueDate: date.nullable(),
    note,
    revision,
    status: z.enum(["open", "settled", "overdue"]),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .strict()
  .refine(
    (v) =>
      v.amountPaise > 0 &&
      v.amountPaise <= LOAN_MAX_PAISE &&
      v.repaidPaise <= v.amountPaise &&
      v.outstandingPaise === v.amountPaise - v.repaidPaise &&
      (v.status === "settled") === (v.outstandingPaise === 0) &&
      dateOrder(v),
    "Loan balances are inconsistent.",
  );
export const loanSnapshot = z
  .object({
    contractVersion: z.literal(1),
    asOf: date,
    items: z.array(loanRecord).max(100),
    count: z.number().int().min(0).max(500),
    nextCursor: z.uuid().nullable(),
    totals: z
      .object({
        lentOutstanding: outputPaise,
        borrowedOutstanding: outputPaise,
        lentOverdue: outputPaise,
        borrowedOverdue: outputPaise,
      })
      .strict(),
  })
  .strict();
export const loanRepayment = z
  .object({
    id: z.uuid(),
    amountPaise: outputPaise,
    date: date,
    note,
    createdAt: z.string(),
    voidedAt: z.string().nullable(),
    voidReason: note.nullable(),
  })
  .strict()
  .refine(
    (v) =>
      v.amountPaise > 0 &&
      v.amountPaise <= LOAN_MAX_PAISE &&
      (v.voidedAt === null) === (v.voidReason === null),
    "Repayment history is inconsistent.",
  );
export const loanDetail = z
  .object({
    contractVersion: z.literal(1),
    loan: loanRecord,
    repayments: z.array(loanRepayment).max(25),
    repaymentCount: z.number().int().min(0).max(1000),
    page: z.number().int().min(1).max(40),
  })
  .strict();
export type PersonalLoan = z.infer<typeof loanRecord>;
export type LoanSnapshot = z.infer<typeof loanSnapshot>;
export type LoanDetail = z.infer<typeof loanDetail>;
