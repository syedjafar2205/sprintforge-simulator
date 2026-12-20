"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2, MailCheck } from "lucide-react";
import { Button, Card, Input, Label } from "../roleloop/ui";
import { getUserPlanStatus } from "../../domain/plans";
import type { User } from "../../domain/types";

function GoogleGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.8C6.2 7.2 8.9 5 12 5z"
      />
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.7-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"
      />
      <path
        fill="#FBBC05"
        d="M5.3 14.8c-.2-.8-.4-1.8-.4-2.8s.2-2 .4-2.8L1.6 6.4C.6 8.1 0 10 0 12s.6 3.9 1.6 5.6l3.7-2.8z"
      />
      <path
        fill="#34A853"
        d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.1-6.7-5l-3.7 2.8C3.5 19.9 7.4 23 12 23z"
      />
    </svg>
  );
}

function GitHubGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className="h-4 w-4 shrink-0"
      aria-hidden="true"
    >
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.57.11.78-.25.78-.55v-2.15c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.71.08-.71 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.23-1.28-5.23-5.68 0-1.25.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.04 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.16-1.18 3.16-1.18.63 1.58.24 2.75.12 3.04.74.8 1.18 1.83 1.18 3.08 0 4.41-2.69 5.39-5.25 5.67.41.36.78 1.07.78 2.16v3.2c0 .31.21.67.79.55C20.21 21.39 23.5 17.08 23.5 12 23.5 5.65 18.35.5 12 .5z" />
    </svg>
  );
}

export interface StudentAuthCardProps {
  mode: "register" | "login";
  onModeChange: (mode: "register" | "login") => void;
  googleOAuthEnabled: boolean;
  githubOAuthEnabled: boolean;
  initialEmail?: string;
  savedStudentEmail?: string;
  externalError?: string | null;
  onUseSavedEmail?: (email: string) => void;
  onForgetSavedEmail?: () => void;
  onBeforeOAuthRedirect?: (label: string) => void;
  onForgotPassword: (email: string) => void;
  onAuthComplete: (
    user: User,
    redirectTo?: string,
    rememberEmail?: string
  ) => void | Promise<void>;
}

export function StudentAuthCard({
  mode,
  onModeChange,
  googleOAuthEnabled,
  githubOAuthEnabled,
  initialEmail = "",
  savedStudentEmail,
  externalError,
  onUseSavedEmail,
  onForgetSavedEmail,
  onBeforeOAuthRedirect,
  onForgotPassword,
  onAuthComplete,
}: StudentAuthCardProps) {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [saveLogin, setSaveLogin] = useState(false);
  const [acceptedPolicy, setAcceptedPolicy] = useState(false);
  const [signupStep, setSignupStep] = useState<"credentials" | "otp">("credentials");
  const [otp, setOtp] = useState("");
  const [otpMessage, setOtpMessage] = useState<string | null>(null);
  const [devPreviewCode, setDevPreviewCode] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState<
    null | "send_otp" | "verify_signup" | "login"
  >(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialEmail && !email) {
      setEmail(initialEmail);
    }
  }, [initialEmail, email]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const activeError = error ?? externalError ?? null;

  async function requestSignupOtp(cleanEmail: string): Promise<boolean> {
    setBusy("send_otp");
    setError(null);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_register_otp",
          email: cleanEmail,
        }),
      });
      const data = (await res.json()) as {
        message?: string;
        devPreviewCode?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Could not send verification code.");
        setBusy(null);
        return false;
      }
      setOtpMessage(
        data.message ?? `Verification code sent to ${cleanEmail}.`
      );
      setDevPreviewCode(data.devPreviewCode ?? null);
      setCooldown(30);
      setBusy(null);
      return true;
    } catch {
      setError("Network error while sending verification code.");
      setBusy(null);
      return false;
    }
  }

  async function handleSignupStep1(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (
      !password ||
      password.length < 8 ||
      !/[a-zA-Z]/.test(password) ||
      !/[A-Z]/.test(password) ||
      !/[^a-zA-Z0-9\s]/.test(password)
    ) {
      setError(
        "Password must be 8+ characters with at least 1 letter, 1 uppercase letter, and 1 special character."
      );
      return;
    }
    if (!acceptedPolicy) {
      setError(
        "Please confirm you are 18+ (or 16–17 with parent/college consent) and agree to the Terms, Privacy & Cookie Policy."
      );
      return;
    }
    const ok = await requestSignupOtp(cleanEmail);
    if (ok) {
      setSignupStep("otp");
    }
  }

  async function handleVerifySignup(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!acceptedPolicy) {
      setError(
        "Please confirm you are 18+ (or 16–17 with parent/college consent) and agree to the Terms, Privacy & Cookie Policy."
      );
      return;
    }
    if (!/^\d{6}$/.test(otp.trim())) {
      setError("Enter the 6-digit verification code sent to your email.");
      return;
    }
    setBusy("verify_signup");
    setError(null);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "register_student",
          email: email.trim().toLowerCase(),
          password,
          otp: otp.trim(),
          requireOnboarding: true,
          isIndividualLearner: true,
        }),
      });
      const data = (await res.json()) as {
        user?: User;
        redirectTo?: string;
        error?: string;
      };
      if (!res.ok || !data.user) {
        setError(data.error ?? "Verification failed. Check your code and try again.");
        setBusy(null);
        return;
      }
      setPassword("");
      setOtp("");
      const targetRedirect = data.redirectTo ?? "/onboarding";
      await onAuthComplete(data.user, targetRedirect, email.trim());
      if (!targetRedirect) {
        setBusy(null);
      }
    } catch {
      setError("Network error while verifying your email.");
      setBusy(null);
    }
  }

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy("login");
    setError(null);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "login_student",
          email: email.trim(),
          password,
        }),
      });
      const data = (await res.json()) as { user?: User; error?: string };
      if (!res.ok || !data.user) {
        if (/no registered student found/i.test(data.error ?? "")) {
          onForgetSavedEmail?.();
        }
        setError(data.error ?? "Invalid email or password.");
        setBusy(null);
        return;
      }
      const plan = getUserPlanStatus(data.user);
      const nextRoute =
        data.user.profileCompleted === false
          ? "/onboarding"
          : plan.planSelectionPending || plan.trialExpired
            ? "/pricing?onboarding=1"
            : undefined;
      setPassword("");
      await onAuthComplete(
        data.user,
        nextRoute,
        saveLogin ? email.trim() : ""
      );
      if (!nextRoute) {
        setBusy(null);
      }
    } catch {
      setError("Network error while signing in. Please try again.");
      setBusy(null);
    }
  }

  const handleOAuthClick = (provider: "google" | "github") => {
    const enabled =
      provider === "google" ? googleOAuthEnabled : githubOAuthEnabled;
    if (!enabled) {
      setError(
        provider === "google"
          ? "Google sign-in needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET configured on this server. You can sign up with email below right now."
          : "GitHub sign-in needs GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET configured on this server. You can sign up with email below right now."
      );
      return;
    }
    onBeforeOAuthRedirect?.(
      provider === "google"
        ? "Connecting to Google OAuth..."
        : "Connecting to GitHub OAuth..."
    );
    window.location.href = `/api/auth/${provider}?intent=${mode}`;
  };

  return (
    <div className="space-y-3">
      <Card className="p-4 sm:p-5 bg-[var(--surface)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-[var(--line-soft)]">
          <p className="headline text-base sm:text-lg text-[var(--ink)]">
            {mode === "register"
              ? signupStep === "otp"
                ? "Verify your email"
                : "Create student account"
              : "Student sign in"}
          </p>
          <div className="inline-flex rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-0.5 gap-0.5">
            <button
              type="button"
              onClick={() => {
                onModeChange("register");
                setPassword("");
                setOtp("");
                setError(null);
              }}
              className={`px-2.5 py-2 sm:py-1 text-xs font-extrabold rounded-[calc(var(--r-sm)-3px)] transition-colors ${
                mode === "register"
                  ? "bg-[var(--ink)] text-[var(--surface)]"
                  : "text-[var(--ink-2)] hover:text-[var(--ink)]"
              }`}
            >
              Sign up
            </button>
            <button
              type="button"
              onClick={() => {
                onModeChange("login");
                setSignupStep("credentials");
                setPassword("");
                setOtp("");
                setError(null);
              }}
              className={`px-2.5 py-2 sm:py-1 text-xs font-extrabold rounded-[calc(var(--r-sm)-3px)] transition-colors ${
                mode === "login"
                  ? "bg-[var(--ink)] text-[var(--surface)]"
                  : "text-[var(--ink-2)] hover:text-[var(--ink)]"
              }`}
            >
              Log in
            </button>
          </div>
        </div>

        {signupStep === "credentials" && (googleOAuthEnabled || githubOAuthEnabled) && (
          <>
            <div
              className={
                googleOAuthEnabled && githubOAuthEnabled
                  ? "grid grid-cols-1 sm:grid-cols-2 gap-2"
                  : "grid grid-cols-1 gap-2"
              }
            >
              {googleOAuthEnabled && (
                <button
                  type="button"
                  onClick={() => handleOAuthClick("google")}
                  className="btn press w-full justify-center bg-[var(--ink)] text-[var(--surface)] hover:opacity-95 text-xs py-2"
                >
                  <GoogleGlyph />
                  Continue with Google
                </button>
              )}
              {githubOAuthEnabled && (
                <button
                  type="button"
                  onClick={() => handleOAuthClick("github")}
                  className="btn press w-full justify-center bg-[var(--surface)] text-[var(--ink-2)] border border-[var(--line-mid)] text-xs py-2"
                >
                  <GitHubGlyph />
                  Continue with GitHub (Optional)
                </button>
              )}
            </div>

            {googleOAuthEnabled && (
              <p className="text-[11px] font-semibold text-center text-[var(--ink-3)] -mt-1">
                Fastest: Continue with Google signs you in instantly (no OTP wait).
              </p>
            )}

            <div className="flex items-center gap-3">
              <div className="h-[1.5px] flex-1 bg-[var(--line-soft)]" />
              <span className="text-[11px] font-extrabold text-[var(--ink-3)]">
                Or with email
              </span>
              <div className="h-[1.5px] flex-1 bg-[var(--line-soft)]" />
            </div>
          </>
        )}

        {mode === "register" ? (
          signupStep === "credentials" ? (
            <form onSubmit={handleSignupStep1} className="space-y-2.5">
              <div className="space-y-1">
                <Label htmlFor="signup-email">Email</Label>
                <Input
                  id="signup-email"
                  name="rl_signup_email"
                  type="email"
                  autoComplete="email"
                  placeholder="aarav@college.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="signup-password">Password</Label>
                <Input
                  id="signup-password"
                  name="rl_create_secret_key"
                  type="password"
                  autoComplete="off"
                  data-lpignore="true"
                  data-1p-ignore="true"
                  data-bwignore="true"
                  data-form-type="other"
                  minLength={8}
                  placeholder="Create password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              <label className="flex items-start gap-2 text-[11.5px] font-semibold text-[var(--ink-2)] leading-snug cursor-pointer pt-0.5">
                <input
                  id="signup-policy-consent"
                  type="checkbox"
                  checked={acceptedPolicy}
                  onChange={(e) => {
                    setAcceptedPolicy(e.target.checked);
                    if (error) setError(null);
                  }}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent)]"
                  required
                />
                <span>
                  I confirm I am 18+ (or 16–17 with parent/college consent) and agree to the{" "}
                  <Link href="/terms" className="underline font-bold text-[var(--ink)]">
                    Terms
                  </Link>
                  ,{" "}
                  <Link href="/privacy" className="underline font-bold text-[var(--ink)]">
                    Privacy
                  </Link>{" "}
                  &amp;{" "}
                  <Link href="/cookies" className="underline font-bold text-[var(--ink)]">
                    Cookie Policy
                  </Link>
                  .
                </span>
              </label>

              {activeError && (
                <p className="text-xs font-bold text-[var(--danger)]">
                  {activeError}
                </p>
              )}

              <Button
                type="submit"
                variant="accent"
                accentColor="blue"
                disabled={Boolean(busy)}
                className="w-full justify-center"
              >
                {busy === "send_otp" ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Sending verification code...
                  </>
                ) : (
                  <>
                    Continue
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleVerifySignup} className="space-y-3">
              <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--mint)]/35 p-3 space-y-1">
                <p className="text-xs font-black flex items-center gap-1.5 text-[var(--ink)]">
                  <MailCheck className="h-4 w-4" />
                  Check your inbox ({email.trim().toLowerCase()})
                </p>
                <p className="text-[11px] font-semibold text-[var(--ink-2)]">
                  {otpMessage ??
                    "Enter the 6-digit code we sent to finish creating your account."}
                </p>
                {devPreviewCode && (
                  <p className="text-[11px] font-black text-[var(--ink)] pt-0.5">
                    Local preview code:{" "}
                    <span className="font-mono bg-[var(--surface)] px-1.5 py-0.5 rounded border border-[var(--ink)]">
                      {devPreviewCode}
                    </span>
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <Label htmlFor="signup-otp">6-digit verification code</Label>
                  <button
                    type="button"
                    disabled={cooldown > 0 || Boolean(busy)}
                    onClick={() => void requestSignupOtp(email.trim().toLowerCase())}
                    className="text-[11px] font-bold text-[var(--accent)] underline disabled:opacity-50"
                  >
                    {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
                  </button>
                </div>
                <Input
                  id="signup-otp"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="Enter 6-digit code"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  required
                />
              </div>

              {activeError && (
                <p className="text-xs font-bold text-[var(--danger)]">
                  {activeError}
                </p>
              )}

              <Button
                type="submit"
                variant="accent"
                accentColor="blue"
                disabled={Boolean(busy)}
                className="w-full justify-center"
              >
                {busy === "verify_signup" ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Verifying code...
                  </>
                ) : (
                  <>
                    Verify &amp; Continue
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>

              <button
                type="button"
                onClick={() => {
                  setSignupStep("credentials");
                  setOtp("");
                  setError(null);
                }}
                className="w-full text-center text-xs font-bold text-[var(--ink-3)] underline"
              >
                Use a different email
              </button>
            </form>
          )
        ) : (
          <form onSubmit={handleLoginSubmit} className="space-y-2.5">
            {savedStudentEmail && (
              <div className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--paper-2)] px-3 py-1.5 flex items-center justify-between gap-2 text-xs">
                <span className="font-bold truncate">
                  Saved Login: {savedStudentEmail}
                </span>
                <div className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEmail(savedStudentEmail);
                      onUseSavedEmail?.(savedStudentEmail);
                    }}
                    className="font-extrabold text-[var(--accent)] underline"
                  >
                    Use
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEmail("");
                      setPassword("");
                      onForgetSavedEmail?.();
                    }}
                    className="font-bold text-[var(--ink-3)] underline"
                  >
                    Forget
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-1">
              <Label htmlFor="login-email">Email</Label>
              <Input
                id="login-email"
                type="email"
                placeholder="aarav@college.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <Label htmlFor="login-pass">Password</Label>
                <button
                  type="button"
                  onClick={() => onForgotPassword(email.trim())}
                  className="text-[11px] font-bold text-[var(--accent)] underline"
                >
                  Forgot password?
                </button>
              </div>
              <Input
                id="login-pass"
                name="rl_login_secret_key"
                type="password"
                autoComplete="current-password"
                data-lpignore="true"
                data-1p-ignore="true"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-[var(--ink-2)] cursor-pointer">
              <input
                type="checkbox"
                checked={saveLogin}
                onChange={(e) => setSaveLogin(e.target.checked)}
              />
              Saved Login (remember email only)
            </label>

            {activeError && (
              <p className="text-xs font-bold text-[var(--danger)]">
                {activeError}
              </p>
            )}

            <Button
              type="submit"
              variant="accent"
              accentColor="blue"
              disabled={Boolean(busy)}
              className="w-full justify-center"
            >
              {busy === "login" ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  Sign in to RoleLoop
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
