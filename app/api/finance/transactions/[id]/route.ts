import {
  accountVersion,
  requireVersion,
  updateTaxonomyTransaction,
} from "@/lib/backend/taxonomy";
import { z } from "zod";
import { accountContext } from "@/lib/backend/context";
import {
  ApiError,
  dbFailure,
  failure,
  json,
  readJson,
} from "@/lib/backend/http";
import { updateTransactionInput, revisionInput } from "@/lib/backend/schema";
import { toTransaction } from "@/lib/backend/finance";
import { toMinor } from "@/lib/data";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };
export async function PATCH(request: Request, context: Context) {
  try {
    const { supabase, user } = await accountContext(request);
    const id = z.uuid().parse((await context.params).id);
    const raw = await readJson(request, 4096);
    const version = requireVersion(
      raw,
      await accountVersion(supabase, user.id),
    );
    const parsed =
      version === 2
        ? updateTaxonomyTransaction.parse(raw)
        : updateTransactionInput.parse(raw);
    const {
      revision,
      contractVersion: _,
      categoryId,
      subcategoryId,
      subcategoryLabel,
      ...input
    } = parsed as typeof parsed & {
      contractVersion?: 2;
      categoryId?: string | null;
      subcategoryId?: string | null;
      subcategoryLabel?: string | null;
    };
    const { data, error } = await supabase
      .from("finance_transactions")
      .update({
        ...input,
        amount: toMinor(input.amount),
        contract_version: version,
        category_id: categoryId ?? null,
        subcategory_id: subcategoryId ?? null,
        subcategory_label: subcategoryLabel ?? null,
      })
      .eq("user_id", user.id)
      .eq("id", id)
      .eq("revision", revision)
      .select("*")
      .maybeSingle();
    dbFailure(error);
    if (!data)
      throw new ApiError(
        409,
        "This entry changed or is no longer available. Reload before editing.",
      );
    return json(toTransaction(data));
  } catch (error) {
    return failure(error);
  }
}
export async function DELETE(request: Request, context: Context) {
  try {
    const { supabase, user } = await accountContext(request);
    const id = z.uuid().parse((await context.params).id);
    const { revision } = revisionInput.parse(await readJson(request, 1024));
    const { data, error } = await supabase
      .from("finance_transactions")
      .delete()
      .eq("user_id", user.id)
      .eq("id", id)
      .eq("revision", revision)
      .select("id")
      .maybeSingle();
    dbFailure(error);
    if (!data)
      throw new ApiError(
        409,
        "This entry changed or is no longer available. Reload before deleting.",
      );
    return json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
