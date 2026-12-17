import {
  accountVersion,
  requireVersion,
  createTaxonomyTransaction,
  parseTaxonomyQuery,
  validateTaxonomyFilter,
} from "@/lib/backend/taxonomy";
import { accountContext } from "@/lib/backend/context";
import { dbFailure, failure, json, readJson } from "@/lib/backend/http";
import {
  createTransactionInput,
  listInput,
  monthBounds,
} from "@/lib/backend/schema";
import { toTransaction } from "@/lib/backend/finance";
import { toMinor } from "@/lib/data";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const { supabase, user } = await accountContext(request);
    const params = new URL(request.url).searchParams;
    const taxonomy = parseTaxonomyQuery(params);
    await validateTaxonomyFilter(supabase, user.id, taxonomy);
    const input = listInput.parse(
      Object.fromEntries(
        [...params].filter(
          ([k]) => !["categoryId", "subcategoryId"].includes(k),
        ),
      ),
    );
    const bounds = monthBounds(input.month);
    let query = supabase
      .from("finance_transactions")
      .select("*", { count: "exact" })
      .eq("user_id", user.id)
      .gte("date", bounds.start)
      .lt("date", bounds.end);
    if (taxonomy.categoryId)
      query = query.eq("category_id", taxonomy.categoryId);
    if (taxonomy.subcategoryId === "none")
      query = query.is("subcategory_id", null);
    else if (taxonomy.subcategoryId)
      query = query.eq("subcategory_id", taxonomy.subcategoryId);
    if (input.type !== "all") query = query.eq("type", input.type);
    if (input.category) query = query.eq("category", input.category);
    if (input.search)
      query = query.ilike(
        "title",
        `%${input.search.replace(/[\\%_]/g, "\\$&")}%`,
      );
    const start = (input.page - 1) * input.limit;
    const { data, error, count } = await query
      .order(input.sort, { ascending: input.direction === "asc" })
      .order("id", { ascending: input.direction === "asc" })
      .range(start, start + input.limit - 1);
    dbFailure(error);
    return json({ items: data!.map(toTransaction), count: count || 0 });
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  try {
    const { supabase, user } = await accountContext(request);
    const raw = await readJson(request, 4096);
    const version = requireVersion(
      raw,
      await accountVersion(supabase, user.id),
    );
    const input =
      version === 2
        ? createTaxonomyTransaction.parse(raw)
        : createTransactionInput.parse(raw);
    const {
      contractVersion: _,
      categoryId,
      subcategoryId,
      subcategoryLabel,
      ...fields
    } = input as typeof input & {
      contractVersion?: 2;
      categoryId?: string | null;
      subcategoryId?: string | null;
      subcategoryLabel?: string | null;
    };
    const { data, error } = await supabase
      .from("finance_transactions")
      .insert({
        ...fields,
        amount: toMinor(input.amount),
        user_id: user.id,
        contract_version: version,
        category_id: categoryId ?? null,
        subcategory_id: subcategoryId ?? null,
        subcategory_label: subcategoryLabel ?? null,
      })
      .select("*")
      .single();
    dbFailure(error);
    return json(toTransaction(data!), 201);
  } catch (error) {
    return failure(error);
  }
}
