import { accountContext } from "@/lib/backend/context";
import { failure, json, readJson } from "@/lib/backend/http";
import { wealthContract, writeWealth } from "@/lib/backend/account-wealth";
import { updateAccountWealth } from "@/lib/account-wealth";
import { z } from "zod";
export const dynamic = "force-dynamic";
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { supabase } = await accountContext(request);
    const id = z.uuid().parse((await context.params).id);
    const raw = await readJson(request);
    wealthContract(raw);
    const input = updateAccountWealth.parse(raw);
    return json(await writeWealth(supabase, "metadata", id, input), 200);
  } catch (e) {
    return failure(e);
  }
}
