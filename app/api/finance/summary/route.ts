import { z } from "zod";
import { accountContext } from "@/lib/backend/context";
import { dbFailure, failure, json } from "@/lib/backend/http";
import { listInput } from "@/lib/backend/schema";
export const dynamic = "force-dynamic";
const safeMinor = z
  .string()
  .regex(/^-?\d+$/)
  .transform(Number)
  .refine(Number.isSafeInteger, "Total exceeds the supported precision.");
const summarySchema = z
  .object({ income: safeMinor, expense: safeMinor, balance: safeMinor })
  .strict();
export async function GET(request: Request) {
  try {
    const { supabase } = await accountContext(request);
    const month = listInput.shape.month.parse(
      new URL(request.url).searchParams.get("month"),
    );
    const { data, error } = await supabase.rpc("finance_summary", {
      p_month: `${month}-01`,
    });
    dbFailure(error);
    return json(summarySchema.parse(data));
  } catch (error) {
    return failure(error);
  }
}
