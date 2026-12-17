import { accountContext } from "@/lib/backend/context";
import { failure, json, readJson } from "@/lib/backend/http";
import {
  wealthContract,
  writeWealth,
  readWealthHistory,
} from "@/lib/backend/account-wealth";
import { observeAccountWealth } from "@/lib/account-wealth";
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
    const input = observeAccountWealth.parse(raw);
    return json(await writeWealth(supabase, "observe", id, input), 201);
  } catch (e) {
    return failure(e);
  }
}
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { supabase } = await accountContext(request);
    const id = z.uuid().parse((await context.params).id);
    return json(await readWealthHistory(supabase, request, id));
  } catch (e) {
    return failure(e);
  }
}
