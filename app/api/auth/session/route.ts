import { serverSupabase } from "@/lib/supabase/server";
import { configured } from "@/lib/backend/context";
import {
  ApiError,
  failure,
  json,
  readJson,
  requireSameOrigin,
} from "@/lib/backend/http";
import { authInput } from "@/lib/backend/schema";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  try {
    const config = configured();
    requireSameOrigin(request, config.origin);
    const input = authInput.parse(await readJson(request, 4096));
    const client = await serverSupabase();
    if (input.action === "logout") {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error)
        throw new ApiError(503, "Sign-out could not be completed. Try again.");
      return json({ ok: true });
    }
    if (input.action === "login") {
      const { data, error } = await client.auth.signInWithPassword({
        email: input.email!,
        password: input.password!,
      });
      if (
        error ||
        !data.user ||
        data.user.is_anonymous ||
        !data.user.email_confirmed_at
      ) {
        if (data.session) await client.auth.signOut({ scope: "local" });
        throw new ApiError(
          401,
          "Sign-in failed. Check your details and confirm your email.",
        );
      }
      return json({ ok: true });
    }
    if (input.action === "signup") {
      const { error } = await client.auth.signUp({
        email: input.email!,
        password: input.password!,
        options: {
          data: { display_name: input.name },
          emailRedirectTo: `${config.origin}/api/auth/callback`,
        },
      });
      if (error)
        throw new ApiError(
          error.status === 429 ? 429 : 400,
          "Signup could not be completed. Check your details or try again later.",
        );
      return json({
        ok: true,
        message:
          "If signup is available for this address, check your email to confirm it. Then sign in.",
      });
    }
    if (input.action === "forgot") {
      const { error } = await client.auth.resetPasswordForEmail(input.email!, {
        redirectTo: `${config.origin}/api/auth/callback?flow=recovery`,
      });
      // Keep account existence private; still surface provider availability/rate failures generically.
      if (error)
        throw new ApiError(
          error.status === 429 ? 429 : 503,
          "A reset link could not be requested. Try again later.",
        );
      return json({
        ok: true,
        message:
          "If this address has an account, a reset link will arrive by email.",
      });
    }
    const { data, error } = await client.auth.getUser();
    if (
      error ||
      !data.user ||
      data.user.is_anonymous ||
      !data.user.email_confirmed_at
    )
      throw new ApiError(401, "Open a valid reset link or sign in again.");
    const { error: updateError } = await client.auth.updateUser({
      password: input.password!,
    });
    if (updateError)
      throw new ApiError(
        400,
        "The password could not be updated. Request a new reset link and try again.",
      );
    await client.auth.signOut({ scope: "local" });
    return json({
      ok: true,
      message: "Password updated. Sign in with your new password.",
    });
  } catch (error) {
    return failure(error);
  }
}
