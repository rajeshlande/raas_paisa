"use client";
import { useState } from "react";
import Link from "next/link";
import { ThemeMenu } from "@/components/appearance-settings";
import Brand from "@/components/brand";
import { PwaControl } from "@/components/pwa-provider";
import { Button } from "@/components/ui/button";
import { authInput } from "@/lib/backend/schema";
export default function CloudAuth({
  mode,
  callbackError = false,
}: {
  mode: "login" | "signup" | "forgot" | "reset";
  callbackError?: boolean;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(
      callbackError
        ? "That sign-in link could not be verified. Request a new one in the same browser."
        : "",
    ),
    [message, setMessage] = useState("");
  const headings = {
    login: "Sign in to your account",
    signup: "Create your account",
    forgot: "Reset your password",
    reset: "Choose a new password",
  };
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    const form = event.currentTarget;
    const data = new FormData(form);
    const parsed = authInput.safeParse({
      action: mode,
      ...(mode !== "reset" ? { email: data.get("email") } : {}),
      ...(mode !== "forgot" ? { password: data.get("password") } : {}),
      ...(mode === "signup" ? { name: data.get("name") } : {}),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      const field = form.elements.namedItem(
        String(parsed.error.issues[0].path[0]),
      );
      if (field instanceof HTMLElement) field.focus();
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/auth/session", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "The request failed.");
      form.reset();
      if (mode === "login") window.location.assign("/account");
      else setMessage(result.message || "Request completed.");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "The request failed. Your inputs are kept.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="cloud-gate">
      <div className="cloud-gate-header">
        <Brand />
        <ThemeMenu />
        <PwaControl />
      </div>
      <section className="card cloud-auth-card">
        <span className="eyebrow">SUPABASE ACCOUNT · ONLINE ONLY</span>
        <h1>{headings[mode]}</h1>
        <p>
          Sign in securely to your online account. Existing browser-local
          entries are not imported automatically.
        </p>
        {error && (
          <div className="error-banner" role="alert">
            {error}
          </div>
        )}
        {message ? (
          <>
            <p className="notice" role="status">
              {message}
            </p>
            <Link className="btn btn-outline" href="/account/login">
              Back to sign in
            </Link>
          </>
        ) : (
          <form onSubmit={submit}>
            {mode === "signup" && (
              <label className="field-label">
                Name
                <input
                  name="name"
                  required
                  autoComplete="name"
                  maxLength={80}
                />
              </label>
            )}
            {mode !== "reset" && (
              <label className="field-label">
                Email address
                <input
                  type="email"
                  name="email"
                  required
                  autoComplete="email"
                  maxLength={254}
                />
              </label>
            )}
            {mode !== "forgot" && (
              <label className="field-label">
                <span id="cloud-password-label">
                  {mode === "reset" ? "New password" : "Password"}
                </span>
                <input
                  aria-labelledby="cloud-password-label"
                  name="password"
                  type="password"
                  required
                  minLength={mode === "login" ? 1 : 12}
                  maxLength={128}
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  aria-describedby="cloud-password-hint"
                />
                <small id="cloud-password-hint">
                  {mode === "login"
                    ? "Enter your existing account password."
                    : "Use 12–128 characters and a unique password for this account."}
                </small>
              </label>
            )}
            <Button type="submit" className="full-width" disabled={busy}>
              {busy
                ? "Working…"
                : mode === "login"
                  ? "Sign in"
                  : mode === "signup"
                    ? "Create account"
                    : mode === "forgot"
                      ? "Request reset link"
                      : "Update password"}
            </Button>
          </form>
        )}
        <nav className="cloud-auth-links" aria-label="Account access">
          <Link href="/account/login">Sign in</Link>
          <Link href="/account/signup">Create account</Link>
          <Link href="/account/forgot-password">Forgot password?</Link>
        </nav>
        <p className="cloud-caption">
          Email links must be opened in the same browser that requested them. No
          bank connection is provided.
        </p>
      </section>
    </main>
  );
}
