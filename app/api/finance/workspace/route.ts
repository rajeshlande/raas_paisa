import { parseConfigurationV2 } from "@/lib/taxonomy";
import type { Configuration } from "@/lib/configuration";
import { accountContext } from "@/lib/backend/context";
import { dbFailure, failure, json } from "@/lib/backend/http";
import {
  DEFAULT_CONFIGURATION,
  configurationSchema,
} from "@/lib/configuration";
import type { Json } from "@/lib/supabase/database.types";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  try {
    const { supabase, user } = await accountContext(request);
    const { error } = await supabase.from("finance_configuration").upsert(
      {
        user_id: user.id,
        configuration: DEFAULT_CONFIGURATION as unknown as NonNullable<Json>,
      },
      { onConflict: "user_id", ignoreDuplicates: true },
    );
    dbFailure(error);
    const { data, error: readError } = await supabase
      .from("finance_configuration")
      .select("configuration,revision,contract_version")
      .eq("user_id", user.id)
      .single();
    dbFailure(readError);
    return json({
      contractVersion: data!.contract_version ?? 1,
      configuration:
        data!.contract_version === 2
          ? parseConfigurationV2(
              data!.configuration as unknown as Configuration,
            )
          : configurationSchema.parse(data!.configuration),
      revision: data!.revision,
    });
  } catch (error) {
    return failure(error);
  }
}
