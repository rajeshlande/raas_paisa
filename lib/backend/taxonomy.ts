import { z } from "zod";
import { parseConfigurationV2 } from "@/lib/taxonomy";
import type { Configuration } from "@/lib/configuration";
import type { Database } from "@/lib/supabase/database-contract";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ApiError, dbFailure } from "./http";
import { cloudTransactionInput } from "./schema";
export const versionedConfigurationInput = z
  .object({
    contractVersion: z.literal(2),
    configuration: z.unknown().transform((value, ctx) => {
      try {
        return parseConfigurationV2(value as Configuration);
      } catch (e) {
        ctx.addIssue({
          code: "custom",
          message: e instanceof Error ? e.message : "Invalid configuration.",
        });
        return z.NEVER;
      }
    }),
    revision: z.number().int().min(1).max(2147483646),
  })
  .strict();
const identities = {
  contractVersion: z.literal(2),
  categoryId: z.string().min(1).max(100).nullable(),
  subcategoryId: z.uuid().nullable(),
  subcategoryLabel: z.string().trim().min(1).max(50).nullable(),
};
export const createTaxonomyTransaction = cloudTransactionInput
  .extend({ ...identities, id: z.uuid() })
  .strict();
export const updateTaxonomyTransaction = cloudTransactionInput
  .extend({ ...identities, revision: z.number().int().min(1).max(2147483646) })
  .strict();
export function requireVersion(
  input: unknown,
  current: number,
  allowUpgrade = false,
) {
  const marker =
    typeof input === "object" && input !== null && "contractVersion" in input
      ? (input as { contractVersion: unknown }).contractVersion
      : 1;
  if (
    (marker !== 1 && marker !== 2) ||
    (marker !== current && !(allowUpgrade && current === 1 && marker === 2))
  )
    throw new ApiError(
      409,
      "Reload the current app and review this account’s format before saving.",
      "UPGRADE_REQUIRED",
    );
  return marker;
}
export async function accountVersion(
  supabase: SupabaseClient<Database>,
  owner: string,
) {
  const { data, error } = await supabase
    .from("finance_configuration")
    .select("contract_version")
    .eq("user_id", owner)
    .maybeSingle();
  dbFailure(error);
  if (!data) throw new ApiError(404, "Initialize your workspace first.");
  return data.contract_version ?? 1;
}
export const taxonomyListInput = z.object({
  categoryId: z.string().min(1).max(100).optional(),
  subcategoryId: z.union([z.uuid(), z.literal("none")]).optional(),
});
export function parseTaxonomyQuery(params: URLSearchParams) {
  for (const key of params.keys())
    if (params.getAll(key).length !== 1)
      throw new ApiError(400, "Duplicate query parameters are not supported.");
  const input = taxonomyListInput.parse(
    Object.fromEntries(
      [...params].filter(([k]) => ["categoryId", "subcategoryId"].includes(k)),
    ),
  );
  if (input.subcategoryId && !input.categoryId)
    throw new ApiError(400, "Choose a parent with the subcategory filter.");
  return input;
}
export async function validateTaxonomyFilter(
  supabase: SupabaseClient<Database>,
  owner: string,
  filter: { categoryId?: string; subcategoryId?: string },
) {
  if (!filter.categoryId) return;
  const { data, error } = await supabase
    .from("finance_configuration")
    .select("configuration,contract_version")
    .eq("user_id", owner)
    .maybeSingle();
  dbFailure(error);
  if (data?.contract_version !== 2)
    throw new ApiError(
      400,
      "Enable account subcategories before filtering by identity.",
    );
  const config = parseConfigurationV2(
      data.configuration as unknown as Configuration,
    ),
    parent = config.expense.categories.find((p) => p.id === filter.categoryId);
  if (
    !parent ||
    (filter.subcategoryId &&
      filter.subcategoryId !== "none" &&
      !parent.subcategories?.some((c) => c.id === filter.subcategoryId))
  )
    throw new ApiError(400, "Choose a subcategory belonging to this parent.");
}
