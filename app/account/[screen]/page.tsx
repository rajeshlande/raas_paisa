import { notFound, redirect } from "next/navigation";
import { supabaseConfig } from "@/lib/supabase/config";
import { serverSupabase } from "@/lib/supabase/server";
import { CloudSetup } from "@/components/cloud/setup";
import CloudAuth from "@/components/cloud/auth";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ screen: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { screen } = await params;
  if (
    !["login", "signup", "forgot-password", "reset-password"].includes(screen)
  )
    notFound();
  let enabled = false;
  try {
    enabled = !!supabaseConfig();
  } catch {}
  if (!enabled) return <CloudSetup />;
  if (screen === "reset-password") {
    const supabase = await serverSupabase("render");
    const { data, error } = await supabase.auth.getUser();
    if (
      error ||
      !data.user ||
      data.user.is_anonymous ||
      !data.user.email_confirmed_at
    )
      redirect("/account/forgot-password");
  }
  return (
    <CloudAuth
      mode={
        screen === "forgot-password"
          ? "forgot"
          : screen === "reset-password"
            ? "reset"
            : (screen as "login" | "signup")
      }
      callbackError={(await searchParams).error === "callback"}
    />
  );
}
