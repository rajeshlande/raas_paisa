import "server-only";
import { serverSupabase } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/supabase/config";
import { ApiError, requireSameOrigin } from "./http";
export function configured() {
  try {
    const config = supabaseConfig();
    if (config) return config;
  } catch {
    /* Fail closed; do not expose configuration details. */
  }
  throw new ApiError(
    503,
    "Cloud accounts are not configured. The separate demo is still available.",
  );
}
export async function accountContext(request: Request) {
  const config = configured();
  if (!["GET", "HEAD"].includes(request.method))
    requireSameOrigin(request, config.origin);
  const supabase = await serverSupabase();
  // getSession() is not a server authorization boundary. Validate with Auth.
  const { data, error } = await supabase.auth.getUser();
  if (
    error ||
    !data.user ||
    data.user.is_anonymous ||
    !data.user.email_confirmed_at
  )
    throw new ApiError(401, "Sign in to your confirmed account to continue.");
  return { supabase, user: data.user };
}
