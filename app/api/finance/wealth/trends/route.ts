import { accountContext } from "@/lib/backend/context";
import { failure, json } from "@/lib/backend/http";
import { readWealthTrend } from "@/lib/backend/account-wealth";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const { supabase } = await accountContext(request);
    return json(await readWealthTrend(supabase, request));
  } catch (e) {
    return failure(e);
  }
}
