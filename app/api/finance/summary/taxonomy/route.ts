import { z } from "zod";
import { accountContext } from "@/lib/backend/context";
import { ApiError, dbFailure, failure, json } from "@/lib/backend/http";
import { monthBounds } from "@/lib/backend/schema";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const { supabase } = await accountContext(request),
      params = new URL(request.url).searchParams;
    if (
      [...params.keys()].some((k) => k !== "month") ||
      params.getAll("month").length !== 1
    )
      throw new ApiError(400, "Choose one reporting month.");
    const month = z
      .string()
      .regex(/^(?:19\d{2}|20\d{2}|2100)-(?:0[1-9]|1[0-2])$/)
      .parse(params.get("month"));
    const { data, error } = await supabase.rpc("finance_taxonomy_breakdown", {
      p_month: monthBounds(month).start,
    });
    dbFailure(error);
    const rows = z
      .array(
        z.object({
          categoryId: z.string().nullable(),
          subcategoryId: z.string().nullable(),
          amount: z.string().regex(/^\d+$/),
          count: z.number().int().nonnegative(),
        }),
      )
      .parse(data);
    let total = 0;
    const items = rows.map((r) => {
      const amount = Number(r.amount);
      total += amount;
      if (!Number.isSafeInteger(amount) || !Number.isSafeInteger(total))
        throw new ApiError(422, "Totals exceed the safe display range.");
      return { ...r, amount };
    });
    return json({ items, total });
  } catch (e) {
    return failure(e);
  }
}
