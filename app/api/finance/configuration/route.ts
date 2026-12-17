import { parseConfigurationV2 } from "@/lib/taxonomy";
import {
  requireVersion,
  accountVersion,
  versionedConfigurationInput,
} from "@/lib/backend/taxonomy";
import type { Configuration } from "@/lib/configuration";
import { z } from "zod";
import { accountContext } from "@/lib/backend/context";
import {
  ApiError,
  dbFailure,
  failure,
  json,
  readJson,
} from "@/lib/backend/http";
import { configurationInput } from "@/lib/backend/schema";
import { configurationSchema } from "@/lib/configuration";
import type { Json } from "@/lib/supabase/database.types";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const { supabase, user } = await accountContext(request);
    const { data, error } = await supabase
      .from("finance_configuration")
      .select("configuration,revision,contract_version")
      .eq("user_id", user.id)
      .maybeSingle();
    dbFailure(error);
    if (!data) throw new ApiError(404, "Initialize your workspace first.");
    const { data: usage, error: usageError } =
      await supabase.rpc("finance_usage");
    dbFailure(usageError);
    return json({
      contractVersion: data.contract_version ?? 1,
      configuration:
        data.contract_version === 2
          ? parseConfigurationV2(data.configuration as unknown as Configuration)
          : configurationSchema.parse(data.configuration),
      revision: data.revision,
      usage: z.record(z.string(), z.number().int().nonnegative()).parse(usage),
    });
  } catch (error) {
    return failure(error);
  }
}
export async function PATCH(request: Request) {
  try {
    const { supabase, user } = await accountContext(request);
    const raw = await readJson(request);
    const version = requireVersion(
      raw,
      await accountVersion(supabase, user.id),
      true,
    );
    const input =
      version === 2
        ? versionedConfigurationInput.parse(raw)
        : configurationInput.parse(raw);
    const { data, error } = await supabase
      .from("finance_configuration")
      .update({
        configuration: input.configuration as unknown as NonNullable<Json>,
        contract_version: version,
      })
      .eq("user_id", user.id)
      .eq("revision", input.revision)
      .select("configuration,revision,contract_version")
      .maybeSingle();
    dbFailure(error);
    if (!data)
      throw new ApiError(
        409,
        "Configuration changed in another session. Reload and review your change.",
      );
    return json({
      contractVersion: data.contract_version ?? 1,
      configuration:
        data.contract_version === 2
          ? parseConfigurationV2(data.configuration as unknown as Configuration)
          : configurationSchema.parse(data.configuration),
      revision: data.revision,
    });
  } catch (error) {
    return failure(error);
  }
}
