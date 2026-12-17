import { accountContext } from "@/lib/backend/context";
import { failure, json, readJson } from "@/lib/backend/http";
import { wealthContract, writeWealth } from "@/lib/backend/account-wealth";
import { closeAccountWealth } from "@/lib/account-wealth";
import { z } from "zod";
export const dynamic = "force-dynamic";
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { supabase } = await accountContext(request);
    const id = z.uuid().parse((await context.params).id);
    const raw = await readJson(request);
    wealthContract(raw);
    const input = closeAccountWealth.parse(raw);
    return json(await writeWealth(supabase, "close", id, input), 200);
  } catch (e) {
    return failure(e);
  }
}
