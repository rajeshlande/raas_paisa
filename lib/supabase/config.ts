// Server-only configuration. Never fall back to a demo identity or an admin key.
export type SupabaseConfig = { url: string; key: string; origin: string };
export function supabaseConfig(): SupabaseConfig | null {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  const origin = process.env.APP_ORIGIN;
  if (!url && !key && !origin) return null;
  if (!url || !key || !origin)
    throw new Error("Supabase configuration is incomplete.");
  const project = new URL(url);
  const site = new URL(origin);
  const local = (u: URL) =>
    u.protocol === "http:" && ["localhost", "127.0.0.1"].includes(u.hostname);
  if (
    (project.protocol !== "https:" && !local(project)) ||
    (site.protocol !== "https:" && !local(site)) ||
    project.username ||
    project.password ||
    project.search ||
    project.hash ||
    project.pathname !== "/" ||
    site.username ||
    site.password ||
    site.search ||
    site.hash ||
    site.pathname !== "/" ||
    !key.startsWith("sb_publishable_")
  )
    throw new Error("Use trusted origins and a Supabase publishable key.");
  return { url: project.origin, key, origin: site.origin };
}
