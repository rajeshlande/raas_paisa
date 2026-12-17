import { accountContext } from "@/lib/backend/context";
import { failure, json, readJson } from "@/lib/backend/http";
import { wealthContract, writeWealth } from "@/lib/backend/account-wealth";
import { createAccountWealth } from "@/lib/account-wealth";

export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  try {
    const { supabase } = await accountContext(request);
    const raw = await readJson(request);
    wealthContract(raw);
    const input = createAccountWealth.parse(raw);
    return json(await writeWealth(supabase, "create", input.id, input), 201);
  } catch (e) {
    return failure(e);
  }
}
