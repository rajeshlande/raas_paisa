import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/supabase/database-contract";
import {
  loanQuery,
  loanHistoryPage,
  loanSnapshot,
  loanDetail,
  loanPaise,
} from "@/lib/personal-loans";
import { ApiError, dbFailure } from "./http";
type Client = SupabaseClient<Database>;
export function loanContract(raw: unknown) {
  if (
    typeof raw !== "object" ||
    raw === null ||
    !("contractVersion" in raw) ||
    raw.contractVersion !== 1
  )
    throw new ApiError(
      409,
      "Reload the current app for personal loan format1.",
      "UPGRADE_REQUIRED",
    );
}
function output<T>(schema: z.ZodType<T>, data: unknown) {
  const result = schema.safeParse(data);
  if (!result.success)
    throw new ApiError(
      503,
      "Lending data is inconsistent or unavailable. No saved records were replaced.",
    );
  return result.data;
}
export async function readLoans(client: Client, request: Request) {
  let q;
  try {
    q = loanQuery(new URL(request.url).searchParams);
  } catch {
    throw new ApiError(400, "Invalid loan filters or pagination.");
  }
  const { data, error } = await client.rpc("finance_loans_list", {
    p_direction: q.direction,
    p_status: q.status,
    p_search: q.search,
    p_limit: q.limit,
    p_after: q.after,
  });
  dbFailure(error);
  return output(loanSnapshot, data);
}
export async function readLoan(client: Client, request: Request, id: string) {
  let page;
  try {
    page = loanHistoryPage(new URL(request.url).searchParams);
  } catch {
    throw new ApiError(400, "Invalid repayment history page.");
  }
  const { data, error } = await client.rpc("finance_loan_detail", {
    p_loan_id: id,
    p_page: page,
  });
  dbFailure(error);
  return output(loanDetail, data);
}
export async function writeLoan(
  client: Client,
  operation: "create" | "update" | "repay" | "void" | "delete",
  id: string,
  input: Record<string, unknown>,
) {
  const payload = { ...input };
  if (typeof payload.amount === "string") {
    payload.amountPaise = loanPaise(payload.amount);
    delete payload.amount;
  }
  const { data, error } = await client.rpc("finance_write_loan", {
    p_operation: operation,
    p_loan_id: id,
    p_payload: payload as Json,
  });
  dbFailure(error);
  return output(z.object({ ok: z.literal(true), id: z.uuid() }).strict(), data);
}
