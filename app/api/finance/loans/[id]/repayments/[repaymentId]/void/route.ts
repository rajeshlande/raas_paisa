import { z } from "zod";
import { accountContext } from "@/lib/backend/context";
import { failure, json, readJson } from "@/lib/backend/http";
import { loanContract, writeLoan } from "@/lib/backend/personal-loans";
import { voidLoanRepayment } from "@/lib/personal-loans";
export const dynamic = "force-dynamic";
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; repaymentId: string }> },
) {
  try {
    const { supabase } = await accountContext(request);
    const params = await context.params;
    const id = z.uuid().parse(params.id);
    const repaymentId = z.uuid().parse(params.repaymentId);
    const raw = await readJson(request, 8192);
    loanContract(raw);
    return json(
      await writeLoan(supabase, "void", id, {
        ...voidLoanRepayment.parse(raw),
        repaymentId,
      }),
    );
  } catch (e) {
    return failure(e);
  }
}
