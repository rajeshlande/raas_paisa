import { accountContext } from "@/lib/backend/context";
import { failure, json, readJson } from "@/lib/backend/http";
import {
  budgetQuery,
  budgetContract,
  readAccountBudget,
  writeAccountBudget,
} from "@/lib/backend/account-budgets";
import { createAccountBudget } from "@/lib/account-budgets";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const { supabase } = await accountContext(request);
    return json(await readAccountBudget(supabase, budgetQuery(request)));
  } catch (e) {
    return failure(e);
  }
}
export async function POST(request: Request) {
  try {
    const { supabase } = await accountContext(request),
      raw = await readJson(request);
    budgetContract(raw);
    const input = createAccountBudget.parse(raw);
    return json(await writeAccountBudget(supabase, "create", input), 201);
  } catch (e) {
    return failure(e);
  }
}
