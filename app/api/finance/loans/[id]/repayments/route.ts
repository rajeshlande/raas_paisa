import { z } from "zod";
import { accountContext } from "@/lib/backend/context";
import { failure, json, readJson } from "@/lib/backend/http";
import { loanContract, writeLoan } from "@/lib/backend/personal-loans";
import { repayLoan } from "@/lib/personal-loans";
export const dynamic = "force-dynamic";
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { supabase } = await accountContext(request);
    const id = z.uuid().parse((await context.params).id);
    const raw = await readJson(request, 8192);
    loanContract(raw);
    return json(
      await writeLoan(supabase, "repay", id, repayLoan.parse(raw)),
      201,
    );
  } catch (e) {
    return failure(e);
  }
}
