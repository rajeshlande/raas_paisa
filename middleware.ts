import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseConfig } from "@/lib/supabase/config";
import { PRIVATE_HEADERS } from "@/lib/backend/http";
import type { Database } from "@/lib/supabase/database-contract";
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  try {
    const config = supabaseConfig();
    if (config) {
      const supabase = createServerClient<Database>(config.url, config.key, {
        cookieOptions: {
          httpOnly: true,
          sameSite: "lax",
          secure: config.origin.startsWith("https:"),
          path: "/",
        },
        cookies: {
          getAll: () => request.cookies.getAll(),
          setAll: (values, headers) => {
            values.forEach(({ name, value }) =>
              request.cookies.set(name, value),
            );
            const previousCookies = response.cookies.getAll();
            response = NextResponse.next({ request });
            previousCookies.forEach((cookie) => response.cookies.set(cookie));
            values.forEach(({ name, value, options }) =>
              response.cookies.set(name, value, options),
            );
            Object.entries(headers).forEach(([key, value]) =>
              response.headers.set(key, value),
            );
          },
        },
      });
      await supabase.auth.getUser();
    }
  } catch {
    /* Page/API authorization still fails closed. Never trust an unverified cookie. */
  }
  Object.entries(PRIVATE_HEADERS).forEach(([key, value]) =>
    response.headers.set(key, value),
  );
  return response;
}
// Compatibility bridge: middleware.ts defaults to Edge; Proxy is Node-only.
// Do not set a page runtime here: Next 16.5 treats it as a page rendering option.
// Keep the supported (but Next-deprecated) middleware convention until Node Proxy
// support is stable on the adapter. Do not silence the adapter warning instead.
// Refresh only the server-rendered cloud area; route handlers own their cookie writes.
export const config = { matcher: ["/account/:path*"] };
