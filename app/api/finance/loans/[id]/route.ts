import { z } from "zod";
import { accountContext } from "@/lib/backend/context";
import { failure, json, readJson } from "@/lib/backend/http";
import {
  loanContract,
  readLoan,
  writeLoan,
} from "@/lib/backend/personal-loans";
import { updateLoan, deleteLoan } from "@/lib/personal-loans";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, context: Context) {
  try {
    const { supabase } = await accountContext(request);
    const id = z.uuid().parse((await context.params).id);
    return json(await readLoan(supabase, request, id));
  } catch (e) {
    return failure(e);
  }
}
export async function PATCH(request: Request, context: Context) {
  try {
    const { supabase } = await accountContext(request);
    const id = z.uuid().parse((await context.params).id);
    const raw = await readJson(request, 8192);
    loanContract(raw);
    return json(await writeLoan(supabase, "update", id, updateLoan.parse(raw)));
  } catch (e) {
    return failure(e);
  }
}
export async function DELETE(request: Request, context: Context) {
  try {
    const { supabase } = await accountContext(request);
    const id = z.uuid().parse((await context.params).id);
    const raw = await readJson(request, 8192);
    loanContract(raw);
    return json(await writeLoan(supabase, "delete", id, deleteLoan.parse(raw)));
  } catch (e) {
    return failure(e);
  }
}
