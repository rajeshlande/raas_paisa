import { accountContext } from "@/lib/backend/context";
import { failure, json, readJson } from "@/lib/backend/http";
import {
  budgetQuery,
  budgetContract,
  previewAccountBudgetCopy,
  writeAccountBudget,
} from "@/lib/backend/account-budgets";
import { copyAccountBudget } from "@/lib/account-budgets";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const { supabase } = await accountContext(request);
    return json(await previewAccountBudgetCopy(supabase, budgetQuery(request)));
  } catch (e) {
    return failure(e);
  }
}
export async function POST(request: Request) {
  try {
    const { supabase } = await accountContext(request),
      raw = await readJson(request);
    budgetContract(raw);
    return json(
      await writeAccountBudget(supabase, "copy", copyAccountBudget.parse(raw)),
    );
  } catch (e) {
    return failure(e);
  }
}
