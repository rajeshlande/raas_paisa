import { accountContext } from "@/lib/backend/context";
import { failure, json, readJson } from "@/lib/backend/http";
import {
  loanContract,
  readLoans,
  writeLoan,
} from "@/lib/backend/personal-loans";
import { createLoan } from "@/lib/personal-loans";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const { supabase } = await accountContext(request);
    return json(await readLoans(supabase, request));
  } catch (e) {
    return failure(e);
  }
}
export async function POST(request: Request) {
  try {
    const { supabase } = await accountContext(request);
    const raw = await readJson(request, 8192);
    loanContract(raw);
    const input = createLoan.parse(raw);
    return json(await writeLoan(supabase, "create", input.id, input), 201);
  } catch (e) {
    return failure(e);
  }
}
