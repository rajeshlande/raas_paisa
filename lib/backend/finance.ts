import type { TransactionRow } from "@/lib/supabase/database.types";
import type { CloudTransaction } from "./schema";
export function toTransaction(row: TransactionRow): CloudTransaction {
  if (
    !Number.isSafeInteger(Number(row.amount)) ||
    !["income", "expense"].includes(row.type)
  )
    throw new Error("Invalid database transaction.");
  return {
    id: row.id,
    title: row.title,
    type: row.type as "income" | "expense",
    amount: Number(row.amount),
    category: row.category,
    date: row.date,
    method: row.method,
    note: row.note,
    revision: row.revision,
    categoryId: row.category_id ?? null,
    subcategoryId: row.subcategory_id ?? null,
    subcategoryLabel: row.subcategory_label ?? null,
  };
}
