import { redirect } from "next/navigation";
import { supabaseConfig } from "@/lib/supabase/config";
import { serverSupabase } from "@/lib/supabase/server";
import { CloudSetup } from "@/components/cloud/setup";
import CloudWorkspace from "@/components/cloud/workspace";
export default async function AccountPage() {
  let enabled = false;
  try {
    enabled = !!supabaseConfig();
  } catch {}
  if (!enabled) return <CloudSetup />;
  const client = await serverSupabase("render");
  const { data, error } = await client.auth.getUser();
  if (
    error ||
    !data.user ||
    data.user.is_anonymous ||
    !data.user.email_confirmed_at
  )
    redirect("/account/login");
  const displayName = data.user.user_metadata?.display_name;
  return (
    <CloudWorkspace
      viewer={{
        name:
          typeof displayName === "string"
            ? displayName.slice(0, 80)
            : "Your account",
        email: data.user.email || "",
      }}
    />
  );
}
