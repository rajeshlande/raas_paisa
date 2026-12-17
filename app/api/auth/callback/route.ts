import { NextResponse } from "next/server";
import { serverSupabase } from "@/lib/supabase/server";
import { configured } from "@/lib/backend/context";
import { failure, PRIVATE_HEADERS } from "@/lib/backend/http";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const config = configured();
    const url = new URL(request.url);
    const code = url.searchParams.get("code");
    let destination = "/account/login?error=callback";
    if (code && code.length <= 2048) {
      const client = await serverSupabase();
      const { error } = await client.auth.exchangeCodeForSession(code);
      if (!error)
        destination =
          url.searchParams.get("flow") === "recovery"
            ? "/account/reset-password"
            : "/account";
    }
    // No user-provided redirect target. PKCE binds the code to this browser's verifier.
    return NextResponse.redirect(new URL(destination, config.origin), {
      status: 303,
      headers: { ...PRIVATE_HEADERS, "Referrer-Policy": "no-referrer" },
    });
  } catch (error) {
    return failure(error);
  }
}
