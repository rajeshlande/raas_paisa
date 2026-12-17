import { ApiError, dbFailure } from "./http";
import {
  accountBudgetMonth,
  accountBudgetSnapshot,
  accountBudgetPaise,
  accountBudgetCopyPreview,
  type AccountBudgetSnapshot,
} from "@/lib/account-budgets";
import type { Database, Json } from "@/lib/supabase/database-contract";
import type { SupabaseClient } from "@supabase/supabase-js";
export function budgetQuery(request: Request) {
  const p = new URL(request.url).searchParams;
  if (
    [...p.keys()].some((k) => k !== "month") ||
    p.getAll("month").length !== 1
  )
    throw new ApiError(400, "Choose exactly one budget month.");
  return accountBudgetMonth.parse(p.get("month"));
}
export function budgetContract(raw: unknown) {
  if (
    typeof raw !== "object" ||
    raw === null ||
    !("contractVersion" in raw) ||
    (raw as { contractVersion: unknown }).contractVersion !== 2
  )
    throw new ApiError(
      409,
      "Reload the current app for account budget format 2.",
      "UPGRADE_REQUIRED",
    );
}
export async function readAccountBudget(
  client: SupabaseClient<Database>,
  month: string,
): Promise<AccountBudgetSnapshot> {
  const { data, error } = await client.rpc("finance_budget_month", {
    p_month: `${month}-01`,
  });
  dbFailure(error);
  return accountBudgetSnapshot.parse(data);
}
type Write = {
  id: string;
  month?: string;
  revision?: number;
  configurationRevision: number;
  confirmPastEdit: boolean;
  limit?: string;
  allocations?: { categoryId: string; limit: string }[];
  sourceId?: string;
  sourceRevision?: number;
  confirmReplace?: boolean;
  acknowledgeExcluded?: boolean;
};
export async function writeAccountBudget(
  client: SupabaseClient<Database>,
  operation: "create" | "update" | "delete" | "copy",
  input: Write,
) {
  const { data, error } = await client.rpc("finance_write_budget", {
    p_operation: operation,
    p_id: input.id,
    p_month: input.month ? `${input.month}-01` : null,
    p_revision: input.revision ?? 0,
    p_limit: input.limit ? accountBudgetPaise(input.limit) : null,
    p_allocations:
      (input.allocations?.map((a) => ({
        categoryId: a.categoryId,
        limitPaise: accountBudgetPaise(a.limit, true),
      })) as Json) ?? null,
    p_configuration_revision: input.configurationRevision,
    p_confirm_past: input.confirmPastEdit,
    p_source_id: input.sourceId ?? null,
    p_source_revision: input.sourceRevision ?? null,
    p_replace: input.confirmReplace ?? false,
    p_ack_excluded: input.acknowledgeExcluded ?? false,
  });
  dbFailure(error);
  return data;
}
export async function previewAccountBudgetCopy(
  client: SupabaseClient<Database>,
  month: string,
) {
  if (month === "1900-01")
    throw new ApiError(
      404,
      "No preceding month exists in the supported date range.",
    );
  const { data, error } = await client.rpc("finance_budget_copy_preview", {
    p_month: `${month}-01`,
  });
  dbFailure(error);
  const raw = data as unknown as { source: unknown; target: unknown };
  const source = accountBudgetSnapshot.parse(raw?.source),
    target = accountBudgetSnapshot.parse(raw?.target);
  if (!source.budget)
    throw new ApiError(404, "No budget exists in the previous month.");
  return accountBudgetCopyPreview(source, target);
}
