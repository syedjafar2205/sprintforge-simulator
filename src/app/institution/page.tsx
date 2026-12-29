"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Building2, Loader2 } from "lucide-react";
import { ResetPasswordCard } from "../../components/auth/ResetPasswordCard";
import { RoleLoopBrand } from "../../components/roleloop/RoleLoopLogo";
import { SESSION_AUTH_EVENT } from "../../components/roleloop/SessionGuard";
import { Button, Card, Input, Label, ThemeToggle } from "../../components/roleloop/ui";
import type { Institution } from "../../domain/types";

function InstitutionPortalContent() {
  const router = useRouter();

  const [forgotOpen, setForgotOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [instCode, setInstCode] = useState("");
  const [instEmail, setInstEmail] = useState("");
  const [instPassword, setInstPassword] = useState("");
  const [saveInstLogin, setSaveInstLogin] = useState(false);
  const [savedInst, setSavedInst] = useState<{ instCode?: string; instEmail?: string }>({});

  useEffect(() => {
    try {
      const rawSaved = localStorage.getItem("roleloop_saved_login");
      if (rawSaved) {
        const parsed = JSON.parse(rawSaved) as { instCode?: string; instEmail?: string };
        setSavedInst({ instCode: parsed.instCode, instEmail: parsed.instEmail });
        if (parsed.instCode) setInstCode(parsed.instCode);
        if (parsed.instEmail) setInstEmail(parsed.instEmail);
        if (parsed.instEmail) setSaveInstLogin(true);
      }
    } catch {
      // ignore malformed localStorage cache
    }

    let active = true;
    void fetch("/api/auth", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { authenticated?: boolean; type?: string } | null) => {
        if (active && json?.authenticated && json.type === "institute") {
          router.replace("/institute");
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [router]);

  function saveInstituteHint(code: string, email: string) {
    try {
      const prev = JSON.parse(localStorage.getItem("roleloop_saved_login") ?? "{}") as Record<
        string,
        string
      >;
      const next = { ...prev, instCode: code, instEmail: email };
      localStorage.setItem("roleloop_saved_login", JSON.stringify(next));
      setSavedInst({ instCode: code, instEmail: email });
    } catch {
      // non-fatal
    }
  }

  function clearInstituteHint() {
    try {
      const prev = JSON.parse(localStorage.getItem("roleloop_saved_login") ?? "{}") as Record<
        string,
        string
      >;
      delete prev.instCode;
      delete prev.instEmail;
      localStorage.setItem("roleloop_saved_login", JSON.stringify(prev));
      setSavedInst({});
      setInstCode("");
      setInstEmail("");
    } catch {
      // non-fatal
    }
  }

  async function handleInstituteLogin(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setAuthError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "login_institute",
          institutionCode: instCode,
          adminEmail: instEmail,
          password: instPassword,
        }),
      });
      const data = (await res.json()) as { institution?: Institution; error?: string };
      if (!res.ok || !data.institution) {
        setAuthError(data.error ?? "Invalid institution credentials.");
        setBusy(false);
        return;
      }
      if (saveInstLogin) {
        saveInstituteHint(instCode.trim().toUpperCase(), instEmail.trim());
      } else {
        clearInstituteHint();
      }
      localStorage.setItem("roleloop_institute", JSON.stringify(data.institution));
      localStorage.setItem("roleloop_last_active", String(Date.now()));
      window.dispatchEvent(new Event(SESSION_AUTH_EVENT));
      router.push("/institute");
    } catch {
      setAuthError("Network error while signing into Institute Hub.");
      setBusy(false);
    }
  }

  return (
    <div className="min-h-dvh bg-[var(--paper)] text-[var(--ink)] flex flex-col">
      <header className="sticky top-0 z-30 border-b border-[var(--line-soft)] bg-[var(--surface)]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="no-underline shrink-0" aria-label="RoleLoop Home">
            <RoleLoopBrand size={30} />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href="/"
              className="btn press min-h-[44px] sm:min-h-0 sm:!h-9 px-3 text-xs font-bold inline-flex items-center gap-1.5 no-underline whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Student Login</span>
              <span className="sm:hidden">Students</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-md px-4 py-10 sm:py-16">
        <div className="mb-6 space-y-2 text-center">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF2FF] dark:bg-[#4F46E5]/20 text-[#4F46E5] dark:text-[#A5B4FC]">
            <Building2 className="h-5 w-5" />
          </div>
          <h1 className="headline text-2xl sm:text-3xl tracking-[-0.02em] text-[var(--ink)]">
            Institution Portal
          </h1>
          <p className="text-sm text-[var(--ink-2)]">
            Sign in with the campus code and email issued by your RoleLoop admin.
          </p>
        </div>

        <Card className="p-5 sm:p-6 bg-[var(--surface)] shadow-[var(--sh-lg)] space-y-4">
          {forgotOpen ? (
            <ResetPasswordCard
              initialEmail={instEmail}
              accountType="institute"
              showBrandHeader={false}
              onReturnToLogin={() => {
                setForgotOpen(false);
                setAuthError(null);
              }}
            />
          ) : (
            <form onSubmit={handleInstituteLogin} className="space-y-3.5">
              <div className="pb-2 border-b border-[var(--line-soft)]">
                <p className="headline text-base text-[var(--ink)]">Institute Hub login</p>
              </div>

              {savedInst.instEmail && (
                <div className="rounded-lg bg-[var(--paper-2)] px-3 py-2 flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold truncate text-[var(--ink-2)]">
                    Saved: {savedInst.instCode}, {savedInst.instEmail}
                  </span>
                  <div className="flex gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setInstCode(savedInst.instCode ?? "");
                        setInstEmail(savedInst.instEmail ?? "");
                      }}
                      className="font-bold text-[var(--accent)] underline cursor-pointer"
                    >
                      Use
                    </button>
                    <button
                      type="button"
                      onClick={clearInstituteHint}
                      className="font-semibold text-[var(--ink-3)] underline cursor-pointer"
                    >
                      Forget
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <Label htmlFor="inst-code">Institution Code</Label>
                <Input
                  id="inst-code"
                  placeholder="e.g., ANNA-2026"
                  value={instCode}
                  onChange={(e) => setInstCode(e.target.value)}
                  className="text-base sm:text-sm min-h-[44px]"
                  required
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="inst-email">Placement / Admin Email</Label>
                <Input
                  id="inst-email"
                  type="email"
                  placeholder="tpo@college.ac.in"
                  value={instEmail}
                  onChange={(e) => setInstEmail(e.target.value)}
                  className="text-base sm:text-sm min-h-[44px]"
                  required
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <Label htmlFor="inst-pass">Admin Password</Label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotOpen(true);
                      setAuthError(null);
                    }}
                    className="text-xs font-semibold text-[var(--accent)] underline cursor-pointer min-h-[32px]"
                  >
                    Forgot password?
                  </button>
                </div>
                <Input
                  id="inst-pass"
                  type="password"
                  autoComplete="off"
                  data-lpignore="true"
                  placeholder="Enter institute admin password"
                  value={instPassword}
                  onChange={(e) => setInstPassword(e.target.value)}
                  className="text-base sm:text-sm min-h-[44px]"
                  required
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-[var(--ink-2)] cursor-pointer min-h-[36px]">
                <input
                  type="checkbox"
                  checked={saveInstLogin}
                  onChange={(e) => setSaveInstLogin(e.target.checked)}
                />
                Remember campus code and email
              </label>

              {authError && (
                <p className="text-xs font-bold text-[var(--danger)]">{authError}</p>
              )}

              <Button
                type="submit"
                variant="primary"
                disabled={busy}
                className="w-full min-h-[46px] justify-center"
              >
                {busy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  <>
                    <span>Sign In to Institute Hub</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </form>
          )}

          <div className="pt-3 border-t border-[var(--line-soft)] space-y-1.5 text-xs text-[var(--ink-3)]">
            <p>
              Institution access is provisioned exclusively by the RoleLoop admin team.
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <Link href="/" className="font-semibold text-[var(--accent)] hover:underline">
                Student sign in
              </Link>
              <a href="mailto:support@roleloop.in" className="hover:underline">
                support@roleloop.in
              </a>
            </div>
          </div>
        </Card>
      </main>
    </div>
  );
}

export default function InstitutionPortalPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[var(--paper)]" aria-hidden="true" />}>
      <InstitutionPortalContent />
    </Suspense>
  );
}
