"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import { LaunchExperience, type OpenAuthModalOptions } from "../components/landing/LaunchExperience";
import { ResetPasswordCard } from "../components/auth/ResetPasswordCard";
import { StudentAuthCard } from "../components/auth/StudentAuthCard";
import { PricingPlansSection } from "../components/roleloop/PricingPlansSection";
import { RoleLoopBrand } from "../components/roleloop/RoleLoopLogo";
import { useDialogFocusTrap } from "../components/roleloop/useDialogFocusTrap";
import { useScreenReady, useScreenTransition } from "../components/roleloop/ScreenLoader";
import { SESSION_AUTH_EVENT, SESSION_INVALIDATED_EVENT } from "../components/roleloop/SessionGuard";
import { Card } from "../components/roleloop/ui";
import { resolvePostOAuthRedirectPath } from "../domain/oauth";
import type { Institution, User } from "../domain/types";

function HomePageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const loginParam = searchParams.get("login");
  const sessionParam = searchParams.get("session");
  const [authChecked, setAuthChecked] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [githubOAuthEnabled, setGithubOAuthEnabled] = useState(false);
  const [googleOAuthEnabled, setGoogleOAuthEnabled] = useState(false);

  const hasCachedSessionHint =
    typeof window !== "undefined" &&
    Boolean(
      localStorage.getItem("roleloop_user") ||
        localStorage.getItem("roleloop_institute")
    );
  useScreenReady(!hasCachedSessionHint || authChecked, "Securing your RoleLoop session...");
  const { triggerScreenLoad, setGateState } = useScreenTransition();

  // Student-only auth modal state (institutions live at /institution)
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [pricingModalOpen, setPricingModalOpen] = useState(false);
  const authDialogRef = useRef<HTMLDivElement>(null);
  const authCloseBtnRef = useRef<HTMLButtonElement>(null);
  const pricingDialogRef = useRef<HTMLDivElement>(null);
  const pricingCloseBtnRef = useRef<HTMLButtonElement>(null);
  useDialogFocusTrap(authModalOpen, authDialogRef, authCloseBtnRef, () =>
    setAuthModalOpen(false)
  );
  useDialogFocusTrap(pricingModalOpen, pricingDialogRef, pricingCloseBtnRef, () =>
    setPricingModalOpen(false)
  );
  const [studentAuthTab, setStudentAuthTab] = useState<"register" | "login">("login");
  const [savedLoginInfo, setSavedLoginInfo] = useState<{
    studentEmail?: string;
  }>({});
  const [studentEmail, setStudentEmail] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [loginRequiredNotice, setLoginRequiredNotice] = useState(false);
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState(false);

  const checkSessionAndRedirect = useCallback(async () => {
    try {
      const authRes = await fetch("/api/auth", { cache: "no-store" });
      const authJson = (await authRes.json()) as {
        authenticated: boolean;
        type?: "student" | "institute" | "superadmin";
        githubOAuthEnabled?: boolean;
        googleOAuthEnabled?: boolean;
        user?: User;
        institution?: Institution;
      };
      setGithubOAuthEnabled(Boolean(authJson.githubOAuthEnabled));
      setGoogleOAuthEnabled(Boolean(authJson.googleOAuthEnabled));

      if (!authJson.authenticated || loginParam === "required" || sessionParam === "expired") {
        try {
          localStorage.removeItem("roleloop_user");
          localStorage.removeItem("roleloop_institute");
        } catch {
          // ignore storage errors
        }
        setAuthChecked(true);
        return;
      }

      if (authJson.type === "institute" && authJson.institution) {
        localStorage.setItem("roleloop_institute", JSON.stringify(authJson.institution));
        setRedirecting(true);
        setAuthChecked(true);
        router.replace("/institute");
        return;
      }

      if (authJson.type === "superadmin") {
        setRedirecting(true);
        setAuthChecked(true);
        router.replace("/admin");
        return;
      }

      if (authJson.type === "student" && authJson.user) {
        localStorage.setItem("roleloop_user", JSON.stringify(authJson.user));
        const nextRoute = resolvePostOAuthRedirectPath(authJson.user);
        setRedirecting(true);
        setAuthChecked(true);
        router.replace(nextRoute);
        return;
      }
    } catch {
      // Fall back to public landing page on network error
    }
    setAuthChecked(true);
  }, [router, loginParam, sessionParam]);

  useEffect(() => {
    if (loginParam === "required" || sessionParam === "expired") {
      try {
        localStorage.removeItem("roleloop_user");
        localStorage.removeItem("roleloop_institute");
      } catch {
        // ignore storage errors
      }
      setAuthChecked(true);
      if (sessionParam === "expired") {
        setSessionExpiredNotice(true);
        if (typeof window !== "undefined") {
          const cleanUrl = new URL(window.location.href);
          if (cleanUrl.searchParams.has("session")) {
            cleanUrl.searchParams.delete("session");
            const nextPath = `${cleanUrl.pathname}${cleanUrl.searchParams.toString() ? `?${cleanUrl.searchParams.toString()}` : ""}${cleanUrl.hash}`;
            window.history.replaceState(window.history.state, "", nextPath || "/");
          }
        }
      }
      if (loginParam === "required") {
        setLoginRequiredNotice(true);
        setStudentAuthTab("register");
      }
      setAuthModalOpen(true);
    }
  }, [loginParam, sessionParam]);

  useEffect(() => {
    const onInvalidated = () => {
      setSessionExpiredNotice(true);
      setAuthModalOpen(true);
      router.refresh();
    };
    window.addEventListener(SESSION_INVALIDATED_EVENT, onInvalidated);
    return () => window.removeEventListener(SESSION_INVALIDATED_EVENT, onInvalidated);
  }, [router]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("login") === "required") {
        setLoginRequiredNotice(true);
        setStudentAuthTab("register");
        setAuthModalOpen(true);
      }
      if (params.get("session") === "expired") {
        setSessionExpiredNotice(true);
        setAuthModalOpen(true);
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete("session");
        const nextPath = `${cleanUrl.pathname}${cleanUrl.searchParams.toString() ? `?${cleanUrl.searchParams.toString()}` : ""}${cleanUrl.hash}`;
        window.history.replaceState(window.history.state, "", nextPath || "/");
      }
      if (params.get("mode") === "register") {
        setStudentAuthTab("register");
        setAuthModalOpen(true);
      }
      if (params.get("portal") === "institute") {
        router.replace("/institution");
        return;
      }
      const googleErr = params.get("google_oauth");
      const githubErr = params.get("github_oauth");
      if (googleErr || githubErr) {
        const provider = googleErr ? "Google" : "GitHub";
        const code = googleErr ?? githubErr;
        setStudentAuthTab(code === "signup_required" ? "register" : "login");
        setAuthModalOpen(true);
        setAuthError(
          code === "signup_required"
            ? `No RoleLoop account is signed up yet for that ${provider} email. Please sign up first.`
            : code === "unconfigured"
              ? `${provider} OAuth is not configured on this server yet. You can continue with Email below.`
              : code === "unverified_email"
                ? `${provider} returned an unverified email address. Please verify it with ${provider} or sign up with email below.`
                : code === "invalid_state"
                  ? `${provider} sign-in session expired. Please try again.`
                  : `${provider} sign-in could not be completed (${code}). Please try again.`
        );
      }
      try {
        const CLIENT_DB_EPOCH = "v2_clean_2_demo";
        if (localStorage.getItem("roleloop_db_epoch") !== CLIENT_DB_EPOCH) {
          localStorage.removeItem("roleloop_saved_login");
          localStorage.removeItem("roleloop_user");
          localStorage.removeItem("roleloop_institute");
          localStorage.removeItem("roleloop_last_active");
          localStorage.setItem("roleloop_db_epoch", CLIENT_DB_EPOCH);
        }
        const rawSaved = localStorage.getItem("roleloop_saved_login");
        if (rawSaved) {
          const parsed = JSON.parse(rawSaved) as { studentEmail?: string };
          setSavedLoginInfo(parsed);
          if (parsed.studentEmail) setStudentEmail(parsed.studentEmail);
        }
      } catch {
        // Ignore malformed saved login cache
      }
    }
    void checkSessionAndRedirect();
  }, [checkSessionAndRedirect]);

  async function handleStudentAuthComplete(
    user: User,
    redirectTo?: string,
    rememberEmail?: string
  ) {
    const targetRoute = redirectTo || resolvePostOAuthRedirectPath(user);
    const loadLabel =
      targetRoute === "/onboarding"
        ? "Preparing your RoleLoop setup..."
        : "Opening Home...";
    setGateState("auth-handoff", false, loadLabel);
    triggerScreenLoad(loadLabel);
    if (rememberEmail) {
      updateSavedLogin({ studentEmail: rememberEmail });
    } else if (rememberEmail === "") {
      clearSavedStudentEmail();
    }
    localStorage.setItem("roleloop_user", JSON.stringify(user));
    localStorage.setItem("roleloop_last_active", String(Date.now()));
    window.dispatchEvent(new Event(SESSION_AUTH_EVENT));
    if (typeof window !== "undefined" && window.location.search.includes("login=")) {
      window.history.replaceState(null, "", "/");
    }
    setAuthModalOpen(false);
    setRedirecting(true);
    router.push(targetRoute);
  }

  function updateSavedLogin(patch: { studentEmail?: string }) {
    try {
      const prev = JSON.parse(
        localStorage.getItem("roleloop_saved_login") ?? "{}"
      ) as Record<string, string>;
      const next = { ...prev, ...patch };
      localStorage.setItem("roleloop_saved_login", JSON.stringify(next));
      setSavedLoginInfo(next);
    } catch {
      // Non-fatal
    }
  }

  function clearSavedStudentEmail() {
    try {
      const prev = JSON.parse(
        localStorage.getItem("roleloop_saved_login") ?? "{}"
      ) as Record<string, string>;
      delete prev.studentEmail;
      setStudentEmail("");
      localStorage.setItem("roleloop_saved_login", JSON.stringify(prev));
      setSavedLoginInfo(prev);
    } catch {
      // Non-fatal
    }
  }

  function closeAuthModal() {
    setAuthModalOpen(false);
    setAuthError(null);
  }

  function handleOpenAuthModal(opts?: OpenAuthModalOptions) {
    if (opts?.portal === "institute") {
      router.push(opts.instituteTab === "apply" ? "/institution?tab=apply" : "/institution");
      return;
    }
    setAuthError(null);
    setForgotOpen(false);
    setStudentAuthTab(opts?.studentTab ?? "login");
    setAuthModalOpen(true);
  }

  useEffect(() => {
    if (!authModalOpen && !pricingModalOpen) return;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        closeAuthModal();
        setPricingModalOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [authModalOpen, pricingModalOpen]);

  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": "https://www.roleloop.in/#website",
    name: "RoleLoop",
    alternateName: ["roleloop.in", "RoleLoop Visual Learning Hub"],
    url: "https://www.roleloop.in/",
    publisher: {
      "@id": "https://www.roleloop.in/#organization",
    },
  };

  if (redirecting) {
    return (
      <>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(websiteJsonLd).replace(/</g, "\\u003c"),
          }}
        />
        <main className="min-h-dvh bg-[var(--paper)] text-[var(--ink)]" aria-busy="true" />
      </>
    );
  }

  // First Screen: Full Launch Experience + Clean Auth & Pricing Dialogs
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(websiteJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <LaunchExperience
        onOpenAuth={handleOpenAuthModal}
        onOpenPricing={() => setPricingModalOpen(true)}
        sessionNotice={
          sessionExpiredNotice
            ? "session_expired"
            : loginRequiredNotice
              ? "login_required"
              : null
        }
      />

        {authModalOpen && (
          <div
            ref={authDialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="RoleLoop Account Access"
            className="fixed inset-0 z-[90] flex items-center justify-center bg-[var(--ink)]/45 backdrop-blur-md p-2.5 sm:p-4 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))]"
            onClick={(e) => {
              if (e.target === e.currentTarget) closeAuthModal();
            }}
          >
            <div className="w-full max-w-lg max-h-[calc(100dvh-1.25rem)] overflow-y-auto rounded-[var(--r-lg)]">
            {/* Auth Card: Aligned Student | Institute Portals */}
            <Card className="p-4 sm:p-5 space-y-3 shadow-[var(--sh-xl)]">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--line-soft)]">
                <RoleLoopBrand size={32} />
                <button
                  ref={authCloseBtnRef}
                  type="button"
                  onClick={closeAuthModal}
                  aria-label="Close sign in dialog"
                  className="btn press !h-10 !w-10 sm:!h-8 sm:!w-8 !p-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {sessionExpiredNotice && (
                <Card
                  variant="accent"
                  accentColor="yellow"
                  className="p-2.5 text-[11px] font-extrabold leading-snug"
                >
                  Session Expired — Logged off after 5 minutes of inactivity. Please sign in again.
                </Card>
              )}
              {loginRequiredNotice && (
                <Card
                  variant="accent"
                  accentColor="yellow"
                  className="p-2.5 text-[11px] font-extrabold leading-snug"
                >
                  Create your free student account (10 sec) to start Track 1 — or switch to Log in if you already have one.
                </Card>
              )}
              {forgotOpen ? (
                <ResetPasswordCard
                  initialEmail={forgotEmail}
                  accountType="student"
                  showBrandHeader={false}
                  onReturnToLogin={() => {
                    setForgotOpen(false);
                    setAuthError(null);
                  }}
                />
              ) : (
                <StudentAuthCard
                  mode={studentAuthTab}
                  onModeChange={(m) => {
                    setStudentAuthTab(m);
                    setAuthError(null);
                  }}
                  googleOAuthEnabled={googleOAuthEnabled}
                  githubOAuthEnabled={githubOAuthEnabled}
                  initialEmail={studentEmail}
                  savedStudentEmail={savedLoginInfo.studentEmail}
                  externalError={authError}
                  onUseSavedEmail={(em) => setStudentEmail(em)}
                  onForgetSavedEmail={clearSavedStudentEmail}
                  onBeforeOAuthRedirect={(label) => triggerScreenLoad(label)}
                  onForgotPassword={(em) => {
                    setForgotOpen(true);
                    setForgotEmail(em);
                    setAuthError(null);
                  }}
                  onAuthComplete={(user, redirectTo, rememberEmail) =>
                    void handleStudentAuthComplete(
                      user,
                      redirectTo,
                      rememberEmail
                    )
                  }
                />
              )}

              <div className="pt-2.5 border-t border-[var(--line-soft)] flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[var(--ink-3)]">
                <div className="flex flex-wrap gap-3">
                  <Link href="/terms" className="hover:underline">
                    Terms of Service
                  </Link>
                  <Link href="/privacy" className="hover:underline">
                    Privacy Policy
                  </Link>
                  <a
                    href="mailto:support@roleloop.in"
                    className="font-extrabold text-[var(--ink)] hover:underline"
                  >
                    Help: support@roleloop.in
                  </a>
                </div>
                <span>Encrypted Session Auth</span>
              </div>
            </Card>
            </div>
          </div>
        )}

          {pricingModalOpen && (
            <div
              ref={pricingDialogRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-label="RoleLoop Pricing Plans"
              className="fixed inset-0 z-[90] flex items-center justify-center bg-[var(--ink)]/45 backdrop-blur-md p-2.5 sm:p-4 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))]"
              onClick={(e) => {
                if (e.target === e.currentTarget) setPricingModalOpen(false);
              }}
            >
              <div className="w-full max-w-5xl max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--paper)] p-4 sm:p-6 shadow-[var(--sh-xl)] space-y-4">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--line-soft)]">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-2)]">
                    Choose Your RoleLoop Plan
                  </span>
                  <button
                    ref={pricingCloseBtnRef}
                    type="button"
                    onClick={() => setPricingModalOpen(false)}
                    aria-label="Close pricing popup"
                    className="btn press !h-10 !w-10 sm:!h-8 sm:!w-8 !p-0"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <PricingPlansSection
                  compactHeader
                  onStartFreeTrial={() => {
                    setPricingModalOpen(false);
                    setStudentAuthTab("register");
                    setAuthModalOpen(true);
                  }}
                />
              </div>
            </div>
          )}
      </>
    );
  }

export default function HomePage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[var(--paper)]" aria-hidden="true" />}>
      <HomePageContent />
    </Suspense>
  );
}
