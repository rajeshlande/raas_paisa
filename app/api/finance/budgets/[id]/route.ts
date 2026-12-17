import { z } from "zod";
import { accountContext } from "@/lib/backend/context";
import { failure, json, readJson } from "@/lib/backend/http";
import {
  budgetContract,
  writeAccountBudget,
} from "@/lib/backend/account-budgets";
import {
  updateAccountBudget,
  deleteAccountBudget,
} from "@/lib/account-budgets";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };
export async function PATCH(request: Request, context: Context) {
  try {
    const { supabase } = await accountContext(request),
      id = z.uuid().parse((await context.params).id),
      raw = await readJson(request);
    budgetContract(raw);
    return json(
      await writeAccountBudget(supabase, "update", {
        ...updateAccountBudget.parse(raw),
        id,
      }),
    );
  } catch (e) {
    return failure(e);
  }
}
export async function DELETE(request: Request, context: Context) {
  try {
    const { supabase } = await accountContext(request),
      id = z.uuid().parse((await context.params).id),
      raw = await readJson(request, 1024);
    budgetContract(raw);
    return json(
      await writeAccountBudget(supabase, "delete", {
        ...deleteAccountBudget.parse(raw),
        id,
      }),
    );
  } catch (e) {
    return failure(e);
  }
}
