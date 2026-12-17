import { z } from "zod";
export const CATEGORIES = {
  income: ["Salary", "Freelance", "Investments", "Other income"],
  expense: [
    "Food & drinks",
    "Shopping",
    "Transport",
    "Subscriptions",
    "Bills & utilities",
    "Health",
    "Other expense",
  ],
};
export type Transaction = {
  id: string;
  title: string;
  type: "income" | "expense";
  amount: number;
  category: string;
  date: string;
  method: string;
  note: string;
  categoryId?: string | null;
  subcategoryId?: string | null;
  subcategoryLabel?: string | null;
};
export const SEED: Transaction[] = [
  {
    id: "s1",
    title: "Monthly salary",
    type: "income",
    amount: 8500000,
    category: "Salary",
    date: "2026-12-01",
    method: "Bank transfer",
    note: "December salary",
  },
  {
    id: "s2",
    title: "Swiggy",
    type: "expense",
    amount: 48500,
    category: "Food & drinks",
    date: "2026-12-07",
    method: "UPI",
    note: "Lunch with the team",
  },
  {
    id: "s3",
    title: "Amazon",
    type: "expense",
    amount: 249900,
    category: "Shopping",
    date: "2026-12-07",
    method: "Card",
    note: "A few things for home",
  },
  {
    id: "s4",
    title: "Freelance project",
    type: "income",
    amount: 1500000,
    category: "Freelance",
    date: "2026-12-06",
    method: "Bank transfer",
    note: "Website design",
  },
  {
    id: "s5",
    title: "Spotify Premium",
    type: "expense",
    amount: 11900,
    category: "Subscriptions",
    date: "2026-12-06",
    method: "Card",
    note: "Monthly subscription",
  },
  {
    id: "s6",
    title: "Uber",
    type: "expense",
    amount: 32000,
    category: "Transport",
    date: "2026-12-05",
    method: "UPI",
    note: "Ride home",
  },
  {
    id: "s7",
    title: "Blue Tokai Coffee",
    type: "expense",
    amount: 65000,
    category: "Food & drinks",
    date: "2026-12-04",
    method: "UPI",
    note: "Weekend catch-up",
  },
  {
    id: "s8",
    title: "Rent",
    type: "expense",
    amount: 1800000,
    category: "Bills & utilities",
    date: "2026-12-03",
    method: "Bank transfer",
    note: "December rent",
  },
  {
    id: "s9",
    title: "Electricity",
    type: "expense",
    amount: 165000,
    category: "Bills & utilities",
    date: "2026-12-02",
    method: "UPI",
    note: "Monthly bill",
  },
  {
    id: "s10",
    title: "Groceries",
    type: "expense",
    amount: 287000,
    category: "Food & drinks",
    date: "2026-12-02",
    method: "UPI",
    note: "Weekly groceries",
  },
  {
    id: "s11",
    title: "Monthly salary",
    type: "income",
    amount: 8500000,
    category: "Salary",
    date: "2026-11-01",
    method: "Bank transfer",
    note: "November salary",
  },
  {
    id: "s12",
    title: "Home & utilities",
    type: "expense",
    amount: 2400000,
    category: "Bills & utilities",
    date: "2026-11-03",
    method: "Bank transfer",
    note: "November household expenses",
  },
  {
    id: "s13",
    title: "Everyday essentials",
    type: "expense",
    amount: 820000,
    category: "Shopping",
    date: "2026-11-15",
    method: "Card",
    note: "November shopping",
  },
];
export const money = (minor: number, decimals = false) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
    minimumFractionDigits: decimals ? 2 : 0,
  }).format(minor / 100);
export const dateLabel = (date: string) =>
  new Date(date + "T12:00:00+05:30").toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
export const monthLabel = (month: string) =>
  new Date(month + "-01T12:00:00+05:30").toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
export const validDate = (v: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(v + "T12:00:00Z");
  return (
    !Number.isNaN(d.getTime()) &&
    d.toISOString().slice(0, 10) === v &&
    Number(v.slice(0, 4)) >= 1900 &&
    Number(v.slice(0, 4)) <= 2100
  );
};
export const transactionSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Add a description (at least 2 characters).")
    .max(80),
  type: z.enum(["income", "expense"]),
  amount: z
    .string()
    .regex(
      /^(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/,
      "Enter a positive amount with up to 2 decimal places.",
    )
    .refine((v) => Number(v) > 0, "Amount must be greater than zero."),
  category: z.string().min(1, "Choose a category."),
  date: z
    .string()
    .refine(validDate, "Choose a valid date between 1900 and 2100."),
  method: z.string().trim().min(1, "Choose a payment method.").max(50),
  note: z.string().max(240),
});
export type TransactionInput = z.infer<typeof transactionSchema> & {
  categoryId?: string | null;
  subcategoryId?: string | null;
  subcategoryLabel?: string | null;
};
export const toMinor = (value: string) => {
  const [whole, decimal = ""] = value.split(".");
  return Number(whole) * 100 + Number(decimal.padEnd(2, "0"));
};
const KEY = "raas_paisa_demo_transactions_v1";
export const storedSchema = z
  .array(
    z.object({
      id: z.string().min(1),
      title: z.string().min(1).max(80),
      type: z.enum(["income", "expense"]),
      amount: z.number().int().positive().max(9999999999),
      category: z.string(),
      date: z.string().refine(validDate),
      method: z.string().trim().min(1, "Choose a payment method.").max(50),
      note: z.string().max(240),
    }),
  )
  .max(10000);
export function readTransactions(): Transaction[] {
  const saved = localStorage.getItem(KEY);
  if (!saved) return structuredClone(SEED);
  const parsed = storedSchema.safeParse(JSON.parse(saved));
  if (!parsed.success)
    throw new Error(
      "Saved demo data could not be read. Use Settings to reset sample data.",
    );
  return parsed.data;
}
export function saveTransactions(items: Transaction[]) {
  if (localStorage.getItem("raas_paisa_demo_data_manifest_v1") !== null)
    throw new Error(
      "Legacy writes are blocked after a workspace upgrade. Reload the current app.",
    );
  localStorage.setItem(KEY, JSON.stringify(items));
}
