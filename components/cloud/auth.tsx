"use client";
import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CircleAlert,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  Mail,
  MailCheck,
  ShieldCheck,
  User,
  UserPlus,
} from "lucide-react";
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
    [visible, setVisible] = useState(false),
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
  const subtitles = {
    login:
      "Sign in securely to your online account. Existing browser-local entries are not imported automatically.",
    signup:
      "Create your secure online account. Existing browser-local entries are not imported automatically.",
    forgot:
      "Enter your account email and we will send you a secure reset link.",
    reset:
      "Choose a new password for your account. Existing browser-local entries are not imported automatically.",
  };
  const ModeIcon = { login: LogIn, signup: UserPlus, forgot: KeyRound, reset: Lock }[mode];
  const currentPath =
    mode === "forgot"
      ? "/account/forgot-password"
      : mode === "reset"
        ? undefined
        : `/account/${mode}`;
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
        <span className="cloud-gate-actions">
          <ThemeMenu />
          <PwaControl />
        </span>
      </div>
      <section className="card cloud-auth-card">
        <span className="cloud-auth-eyebrow">
          <span className="cloud-auth-eyebrow-dot" aria-hidden="true" />
          SUPABASE ACCOUNT · ONLINE ONLY
        </span>
        <span className="cloud-auth-icon" aria-hidden="true">
          <ModeIcon size={24} />
        </span>
        <h1>{headings[mode]}</h1>
        <p className="cloud-auth-subtitle">{subtitles[mode]}</p>
        {error && (
          <div className="error-banner cloud-auth-alert" role="alert">
            <CircleAlert size={16} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
        {message ? (
          <>
            <p className="notice" role="status">
              <MailCheck size={16} aria-hidden="true" />
              <span>{message}</span>
            </p>
            <Link className="btn btn-outline" href="/account/login">
              Back to sign in
            </Link>
          </>
        ) : (
          <form onSubmit={submit}>
            {mode === "signup" && (
              <label className="field-label">
                <span id="cloud-name-label">Name</span>
                <span className="input-with-icon cloud-field">
                  <User size={17} aria-hidden="true" />
                  <input
                    name="name"
                    required
                    autoComplete="name"
                    maxLength={80}
                    placeholder="Your name"
                    aria-labelledby="cloud-name-label"
                  />
                </span>
              </label>
            )}
            {mode !== "reset" && (
              <label className="field-label">
                <span id="cloud-email-label">Email address</span>
                <span className="input-with-icon cloud-field">
                  <Mail size={17} aria-hidden="true" />
                  <input
                    type="email"
                    name="email"
                    required
                    autoComplete="email"
                    maxLength={254}
                    placeholder="you@example.com"
                    aria-labelledby="cloud-email-label"
                  />
                </span>
              </label>
            )}
            {mode !== "forgot" && (
              <div className="field-label">
                <span id="cloud-password-label">
                  {mode === "reset" ? "New password" : "Password"}
                </span>
                <span className="input-with-icon password-input cloud-field">
                  <Lock size={17} aria-hidden="true" />
                  <input
                    aria-labelledby="cloud-password-label"
                    name="password"
                    type={visible ? "text" : "password"}
                    required
                    minLength={mode === "login" ? 1 : 12}
                    maxLength={128}
                    autoComplete={
                      mode === "login" ? "current-password" : "new-password"
                    }
                    placeholder={
                      mode === "login"
                        ? "Enter your password"
                        : "Create a password"
                    }
                    aria-describedby="cloud-password-hint"
                  />
                  <button
                    type="button"
                    aria-label={visible ? "Hide password" : "Show password"}
                    aria-pressed={visible}
                    onClick={() => setVisible((value) => !value)}
                  >
                    {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </span>
                <small id="cloud-password-hint">
                  {mode === "login"
                    ? "Enter your existing account password."
                    : "Use 12–128 characters and a unique password for this account."}
                </small>
              </div>
            )}
            <Button
              type="submit"
              className="full-width cloud-auth-submit"
              disabled={busy}
            >
              {busy ? (
                <>
                  <Loader2
                    size={17}
                    className="cloud-auth-spinner"
                    aria-hidden="true"
                  />
                  Working…
                </>
              ) : (
                <>
                  {mode === "login"
                    ? "Sign in"
                    : mode === "signup"
                      ? "Create account"
                      : mode === "forgot"
                        ? "Request reset link"
                        : "Update password"}
                  <ArrowRight size={17} aria-hidden="true" />
                </>
              )}
            </Button>
          </form>
        )}
        <nav className="cloud-auth-links" aria-label="Account access">
          <Link
            href="/account/login"
            aria-current={currentPath === "/account/login" ? "page" : undefined}
          >
            Sign in
          </Link>
          <Link
            href="/account/signup"
            aria-current={currentPath === "/account/signup" ? "page" : undefined}
          >
            Create account
          </Link>
          <Link
            href="/account/forgot-password"
            aria-current={
              currentPath === "/account/forgot-password" ? "page" : undefined
            }
          >
            Forgot password?
          </Link>
        </nav>
        <p className="cloud-caption">
          <ShieldCheck size={14} aria-hidden="true" />
          <span>
            Email links must be opened in the same browser that requested them.
            No bank connection is provided.
          </span>
        </p>
      </section>
    </main>
  );
}
