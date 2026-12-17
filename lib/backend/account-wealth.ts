import { z } from "zod";
import { ApiError, dbFailure } from "./http";
import {
  accountWealthQuery,
  accountWealthSnapshot,
  accountWealthHistory,
  accountWealthTrend,
  accountWealthPaise,
} from "@/lib/account-wealth";
import type { Database, Json } from "@/lib/supabase/database-contract";
import type { SupabaseClient } from "@supabase/supabase-js";
type Client = SupabaseClient<Database>;
export function wealthContract(raw: unknown) {
  if (
    typeof raw !== "object" ||
    raw === null ||
    !("contractVersion" in raw) ||
    raw.contractVersion !== 1
  )
    throw new ApiError(
      409,
      "Reload the current app for account wealth format 1.",
      "UPGRADE_REQUIRED",
    );
}
function query(request: Request, mode: "snapshot" | "history" | "trend") {
  try {
    return accountWealthQuery(new URL(request.url).searchParams, mode);
  } catch (e) {
    throw new ApiError(
      400,
      e instanceof Error ? e.message : "Invalid wealth query.",
    );
  }
}
function output<T>(schema: z.ZodType<T>, data: unknown) {
  const result = schema.safeParse(data);
  if (!result.success)
    throw new ApiError(
      503,
      "Account wealth data is inconsistent or unavailable. No data was replaced.",
    );
  return result.data;
}
export async function readWealth(client: Client, request: Request) {
  const q = query(request, "snapshot");
  const { data, error } = await client.rpc("finance_wealth_snapshot", {
    p_as_of: q.asOf!,
    p_limit: q.limit!,
    p_after: q.after ?? undefined,
    p_include_archived: q.includeArchived!,
  });
  dbFailure(error);
  return output(accountWealthSnapshot, data);
}
export async function readWealthHistory(
  client: Client,
  request: Request,
  id: string,
) {
  const q = query(request, "history");
  const { data, error } = await client.rpc("finance_wealth_history", {
    p_item_id: id,
    p_limit: q.limit!,
    p_before_date: q.beforeDate ?? undefined,
    p_before_revision: q.beforeRevision ?? undefined,
  });
  dbFailure(error);
  return output(accountWealthHistory, data);
}
export async function readWealthTrend(client: Client, request: Request) {
  const q = query(request, "trend");
  const { data, error } = await client.rpc("finance_wealth_trend", {
    p_end_month: `${q.endMonth}-01`,
    p_count: q.count!,
  });
  dbFailure(error);
  return output(accountWealthTrend, data);
}
export async function writeWealth(
  client: Client,
  operation: "create" | "metadata" | "observe" | "close",
  id: string,
  input: Record<string, unknown>,
) {
  const payload = { ...input };
  if (typeof payload.balance === "string") {
    payload.balancePaise = accountWealthPaise(payload.balance);
    delete payload.balance;
  }
  const { data, error } = await client.rpc("finance_write_wealth", {
    p_operation: operation,
    p_item_id: id,
    p_payload: payload as Json,
  });
  dbFailure(error);
  return output(
    z.object({
      ok: z.literal(true),
      itemId: z.uuid(),
      observationId: z.uuid().optional(),
      observationRevisionId: z.uuid().optional(),
    }),
    data,
  );
}
