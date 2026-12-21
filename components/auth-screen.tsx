"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  Leaf,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ArrowDownLeft,
  Check,
  Eye,
  EyeOff,
  Mail,
  ShieldCheck,
  Sprout,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeMenu } from "@/components/appearance-settings";
import Brand from "@/components/brand";
import { PwaControl } from "@/components/pwa-provider";
import type { Viewer } from "@/lib/viewer";
export default function Auth({
  mode,
  login,
}: {
  mode: "login" | "signup" | "forgot";
  login: (v: Viewer) => void;
}) {
  const router = useRouter();
  const [visible, setVisible] = useState(false);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const schema = z
    .object({
      name: z.string(),
      email: z.email("Enter a valid email address."),
      password: z.string(),
    })
    .superRefine((v, c) => {
      if (mode !== "forgot" && v.password.length < 8)
        c.addIssue({
          code: "custom",
          path: ["password"],
          message: "Use at least 8 characters for this demo.",
        });
      if (mode === "signup" && v.name.trim().length < 2)
        c.addIssue({
          code: "custom",
          path: ["name"],
          message: "Please enter your name.",
        });
    });
  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<{ name: string; email: string; password: string }>({
    mode: "onTouched",
    resolver: zodResolver(schema),
    defaultValues: { name: "", email: "", password: "" },
  });
  useEffect(() => {
    setSent(false);
    setVisible(false);
    reset({ name: "", email: "", password: "" });
  }, [mode, reset]);
  async function submit(v: { name: string; email: string; password: string }) {
    setBusy(true);
    try {
      if (mode === "forgot") {
        setSent(true);
        return;
      }
      login({
        name:
          mode === "signup"
            ? v.name.trim()
            : v.email.split("@")[0].replace(/[._-]/g, " "),
        email: v.email,
      });
      toast.success(
        mode === "signup"
          ? "Your demo workspace is ready"
          : "Welcome to your demo workspace",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="auth-page">
      <section className="auth-story">
        <Brand />
        <span className="auth-eyebrow">
          <span /> Your everyday ledger
        </span>
        <div className="auth-story-heading">
          Know your money.
          <br />
          Grow your
          <br />
          <span>possibilities.</span>
        </div>
        <p>
          Less wondering where it went.
          <br />
          More confidence in what comes next.
        </p>
        <div className="auth-illustration" aria-hidden="true">
          <div className="illustration-orbit orbit-one" />
          <div className="illustration-orbit orbit-two" />
          <div className="illustration-card">
            <span className="mini-tag">
              <span /> Money, recorded
            </span>
            <div className="illustration-total">
              ₹1,24,500
              <span>
                <ArrowUpRight size={14} /> Looking good
              </span>
            </div>
            <div className="mini-bars">
              {[30, 50, 42, 68, 53, 75, 65, 88, 79, 100, 90, 118].map(
                (v, i) => (
                  <i
                    key={i}
                    style={{
                      height: v,
                      background: i > 8 ? "#176f57" : "#b9d0bd",
                    }}
                  />
                ),
              )}
            </div>
            <div className="mini-card-bottom">
              <span>Small steps. Real progress.</span>
              <Sprout size={19} />
            </div>
          </div>
          <div className="floating-receipt">
            <span className="mini-icon">
              <ArrowDownLeft size={18} />
            </span>
            <span>
              Salary received<strong>+ ₹85,000.00</strong>
            </span>
            <span className="receipt-check">
              <Check size={13} />
            </span>
          </div>
          <span className="illustration-spark">✳</span>
        </div>
        <div className="auth-trust">
          <ShieldCheck size={16} />
          <span>No bank connection. No complicated spreadsheets.</span>
        </div>
        <div className="auth-copyright">
          Thoughtfully made for your everyday money.
        </div>
      </section>
      <main className="auth-main">
        <div className="auth-top">
          <span>New beginnings, better habits.</span>
          <ThemeMenu />
          <PwaControl />
          <span className="demo-label">
            <span /> Interactive demo
          </span>
        </div>
        <div className="auth-form-wrap">
          <div className="auth-mobile-brand">
            <Brand />
          </div>
          {mode !== "login" && (
            <button className="back-link" onClick={() => router.push("/login")}>
              <ArrowLeft size={15} /> Back to login
            </button>
          )}
          {sent ? (
            <>
              <div className="auth-icon">
                <Mail size={26} />
              </div>
              <h1>A preview, not an inbox delivery.</h1>
              <p className="auth-subtitle">
                In the connected app, a secure reset link would be sent to your
                email.
              </p>
              <div className="notice">
                This is demo authentication. No email was sent and no account or
                password was changed.
              </div>
              <Button
                className="full-width"
                onClick={() => router.push("/login")}
              >
                Back to login <ArrowRight size={16} />
              </Button>
            </>
          ) : (
            <>
              <div className="auth-icon">
                {mode === "forgot" ? <Mail size={24} /> : <Wallet size={24} />}
              </div>
              <h1>
                {mode === "signup"
                  ? "Start your money story."
                  : mode === "forgot"
                    ? "Forgot your password?"
                    : "Welcome back."}
              </h1>
              <p className="auth-subtitle">
                {mode === "signup"
                  ? "A little clarity starts with one simple step."
                  : mode === "forgot"
                    ? "It happens. Let’s get you back on track."
                    : "Track your everyday money. Try it with demo data."}
              </p>
              <form onSubmit={handleSubmit(submit)} noValidate>
                {mode === "signup" && (
                  <label className="field-label">
                    <span id="auth-name-label">Full name</span>
                    <input
                      aria-labelledby="auth-name-label"
                      autoComplete="name"
                      placeholder="Your name"
                      required
                      aria-invalid={!!errors.name}
                      aria-describedby={
                        errors.name ? "auth-name-error" : undefined
                      }
                      {...register("name")}
                    />
                    {errors.name && (
                      <span id="auth-name-error" className="field-error">
                        {errors.name.message}
                      </span>
                    )}
                  </label>
                )}
                <label className="field-label">
                  <span id="auth-email-label">Email address</span>
                  <div className="input-with-icon">
                    <Mail size={17} />
                    <input
                      type="email"
                      aria-labelledby="auth-email-label"
                      autoComplete="email"
                      placeholder="you@example.com"
                      required
                      aria-invalid={!!errors.email}
                      aria-describedby={
                        errors.email ? "auth-email-error" : undefined
                      }
                      {...register("email")}
                    />
                  </div>
                  {errors.email && (
                    <span id="auth-email-error" className="field-error">
                      {errors.email.message}
                    </span>
                  )}
                </label>
                {mode !== "forgot" && (
                  <div className="field-label">
                    <span className="label-row">
                      <label htmlFor="auth-password">Password</label>
                      {mode === "login" && (
                        <button
                          type="button"
                          onClick={() => router.push("/forgot-password")}
                        >
                          Forgot password?
                        </button>
                      )}
                    </span>
                    <div className="input-with-icon password-input">
                      <ShieldCheck size={17} />
                      <input
                        id="auth-password"
                        required
                        type={visible ? "text" : "password"}
                        autoComplete={
                          mode === "signup"
                            ? "new-password"
                            : "current-password"
                        }
                        placeholder={
                          mode === "signup"
                            ? "Create a demo password"
                            : "Enter a demo password"
                        }
                        aria-invalid={!!errors.password}
                        aria-describedby={
                          errors.password ? "password-error" : undefined
                        }
                        {...register("password")}
                      />
                      <button
                        type="button"
                        aria-label={visible ? "Hide password" : "Show password"}
                        onClick={() => setVisible(!visible)}
                      >
                        {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                    {errors.password && (
                      <span id="password-error" className="field-error">
                        {errors.password.message}
                      </span>
                    )}
                  </div>
                )}

                <Button
                  type="submit"
                  className="full-width auth-submit"
                  disabled={busy}
                >
                  {mode === "signup"
                    ? "Create demo account"
                    : mode === "forgot"
                      ? "Preview password reset"
                      : "Log in to demo"}
                  <ArrowRight size={17} />
                </Button>
              </form>
              {mode !== "forgot" && (
                <>
                  <div className="auth-divider">
                    <span />
                    or take a look around
                    <span />
                  </div>
                  <Button
                    variant="outline"
                    className="full-width"
                    onClick={() =>
                      login({ name: "Aarav Shah", email: "aarav@example.com" })
                    }
                  >
                    <Wallet size={17} /> Explore the demo
                  </Button>
                  <p className="auth-switch">
                    {mode === "signup"
                      ? "Already have an account?"
                      : "New to raas paisa?"}{" "}
                    <button
                      onClick={() =>
                        router.push(mode === "signup" ? "/login" : "/signup")
                      }
                    >
                      {mode === "signup" ? "Log in" : "Create an account"}
                      <ArrowUpRight size={13} />
                    </button>
                  </p>
                </>
              )}
              <p className="cloud-entry-link">
                <a href="/account/login">
                  Cloud account setup and sign in{" "}
                  <ArrowUpRight size={14} aria-hidden="true" />
                </a>
              </p>
              <div className="demo-disclosure">
                <ShieldCheck size={16} />
                <p>
                  <strong>Just a demo, for now.</strong> No real accounts or
                  emails. Passwords aren’t saved or verified. Use made-up
                  credentials. Transactions stay in this browser and are shared
                  across demo sessions.
                </p>
              </div>
            </>
          )}
        </div>
        <footer className="auth-footer">
          <span>© 2026 raas paisa</span>
          <span>
            <Leaf size={13} /> A little lighter, every day.
          </span>
        </footer>
      </main>
    </div>
  );
}
