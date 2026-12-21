import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseConfig } from "./config";
import type { Database } from "./database-contract";
export async function serverSupabase(context: "route" | "render" = "route") {
  const config = supabaseConfig();
  if (!config) throw new Error("Supabase is not configured.");
  const store = await cookies();
  return createServerClient<Database>(config.url, config.key, {
    cookieOptions: {
      httpOnly: true,
      sameSite: "lax",
      secure: config.origin.startsWith("https:"),
      path: "/",
    },
    global: {
      fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
    },
    cookies: {
      getAll: () => store.getAll(),
      setAll: (values) => {
        // Server Components cannot write; middleware.ts refreshes before rendering them.
        // Route Handlers can and do write all chunked/cleared cookies.
        try {
          values.forEach(({ name, value, options }) =>
            store.set(name, value, options),
          );
        } catch (error) {
          if (context === "route") throw error;
          // Read-only Server Component; refreshed by Edge middleware before rendering.
        }
      },
    },
  });
}
