"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Building2,
  GraduationCap,
  Loader2,
  X,
} from "lucide-react";
import { LaunchExperience, type OpenAuthModalOptions } from "../components/landing/LaunchExperience";
import { ResetPasswordCard } from "../components/auth/ResetPasswordCard";
import { StudentAuthCard } from "../components/auth/StudentAuthCard";
import { PricingPlansSection } from "../components/roleloop/PricingPlansSection";
import { RoleLoopBrand } from "../components/roleloop/RoleLoopLogo";
import { useDialogFocusTrap } from "../components/roleloop/useDialogFocusTrap";
import { useScreenReady, useScreenTransition } from "../components/roleloop/ScreenLoader";
import { SESSION_AUTH_EVENT, SESSION_INVALIDATED_EVENT } from "../components/roleloop/SessionGuard";
import {
  Button,
  Card,
  Input,
  Label,
} from "../components/roleloop/ui";
import { resolvePostOAuthRedirectPath } from "../domain/oauth";
import type { Institution, User } from "../domain/types";
import {
  COLLEGE_PROGRAM_CATALOG,
  INSTITUTE_DESIGNATIONS,
  type CollegeProgramType,
} from "../domain/college-programs";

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
  const [authBusy, setAuthBusy] = useState<
    | null
    | "institute_login"
    | "institute_apply"
    | "nav"
  >(null);

  // Login screen & modal state: Student vs Institute
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [portalMode, setPortalMode] = useState<"student" | "institute">("student");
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
  const [saveInstLogin, setSaveInstLogin] = useState(false);
  const [savedLoginInfo, setSavedLoginInfo] = useState<{
    studentEmail?: string;
    instCode?: string;
    instEmail?: string;
  }>({});

  const [studentEmail, setStudentEmail] = useState("");

  // Institute Login / Campus Pilot Application fields
  const [instTab, setInstTab] = useState<"login" | "apply">("login");
  const [instCode, setInstCode] = useState("");
  const [instEmail, setInstEmail] = useState("");
  const [instPassword, setInstPassword] = useState("");
  const [applyCollegeName, setApplyCollegeName] = useState("");
  const [applyProgramType, setApplyProgramType] = useState<CollegeProgramType>("btech");
  const [applyCourses, setApplyCourses] = useState<string[]>([
    "CSE",
    "AI & ML (CSM)",
    "EEE",
    "ECE",
    "IT",
  ]);
  const [applyDesignation, setApplyDesignation] = useState<string>(
    INSTITUTE_DESIGNATIONS[0]!
  );
  const [applyAffiliation, setApplyAffiliation] = useState("");
  const [applyContactName, setApplyContactName] = useState("");
  const [applyPhone, setApplyPhone] = useState("");
  const [applyCity, setApplyCity] = useState("");
  const [applySeats, setApplySeats] = useState("100");
  const [applySuccess, setApplySuccess] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [forgotMode, setForgotMode] = useState<"none" | "student" | "institute">("none");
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
        setPortalMode("student");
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
        setPortalMode("student");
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
        setPortalMode("student");
        setStudentAuthTab("register");
        setAuthModalOpen(true);
      }
      if (params.get("portal") === "institute") {
        setPortalMode("institute");
        setAuthModalOpen(true);
      }
      const googleErr = params.get("google_oauth");
      const githubErr = params.get("github_oauth");
      if (googleErr || githubErr) {
        const provider = googleErr ? "Google" : "GitHub";
        const code = googleErr ?? githubErr;
        setPortalMode("student");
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
          const parsed = JSON.parse(rawSaved) as {
            studentEmail?: string;
            instCode?: string;
            instEmail?: string;
          };
          setSavedLoginInfo(parsed);
          if (parsed.studentEmail) setStudentEmail(parsed.studentEmail);
          if (parsed.instCode) setInstCode(parsed.instCode);
          if (parsed.instEmail) setInstEmail(parsed.instEmail);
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
        : "Opening My Role Workspace...";
    setGateState("auth-handoff", false, loadLabel);
    triggerScreenLoad(loadLabel);
    if (rememberEmail) {
      updateSavedLogin({ studentEmail: rememberEmail });
    } else if (rememberEmail === "") {
      clearSavedLogin("student");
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

  function updateSavedLogin(patch: {
    studentEmail?: string;
    instCode?: string;
    instEmail?: string;
  }) {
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

  function clearSavedLogin(target: "student" | "institute") {
    try {
      const prev = JSON.parse(
        localStorage.getItem("roleloop_saved_login") ?? "{}"
      ) as Record<string, string>;
      if (target === "student") {
        delete prev.studentEmail;
        setStudentEmail("");
      } else {
        delete prev.instCode;
        delete prev.instEmail;
        setInstCode("");
        setInstEmail("");
      }
      localStorage.setItem("roleloop_saved_login", JSON.stringify(prev));
      setSavedLoginInfo(prev);
    } catch {
      // Non-fatal
    }
  }

  async function handleInstituteLogin(e: React.FormEvent) {
    e.preventDefault();
    if (authBusy) return;
    setAuthError(null);
    setAuthBusy("institute_login");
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
      const data = (await res.json()) as {
        institution?: Institution;
        error?: string;
      };
      if (!res.ok || !data.institution) {
        setAuthError(data.error ?? "Invalid institution credentials");
        setAuthBusy(null);
        return;
      }
      if (saveInstLogin) {
        updateSavedLogin({
          instCode: instCode.trim().toUpperCase(),
          instEmail: instEmail.trim(),
        });
      } else {
        clearSavedLogin("institute");
      }
      localStorage.setItem(
        "roleloop_institute",
        JSON.stringify(data.institution)
      );
      localStorage.setItem("roleloop_last_active", String(Date.now()));
      window.dispatchEvent(new Event(SESSION_AUTH_EVENT));
      triggerScreenLoad("Loading Institute Command Center...");
      router.push("/institute");
    } catch {
      setAuthError("Network error while signing into Institute Hub.");
      setAuthBusy(null);
    }
  }

  async function handleInstituteApply(e: React.FormEvent) {
    e.preventDefault();
    if (authBusy) return;
    setAuthError(null);
    setApplySuccess(null);
    setAuthBusy("institute_apply");
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "apply_institute",
          institutionName: applyCollegeName,
          adminEmail: instEmail,
          contactName: applyContactName,
          contactPhone: applyPhone,
          designation: applyDesignation,
          affiliation: applyAffiliation,
          programType: applyProgramType,
          offeredCourses: applyCourses,
          city: applyCity,
          requestedSeats: Number(applySeats) || 100,
          password: instPassword,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setAuthError(data.error ?? "Could not submit campus application");
        return;
      }
      setApplySuccess(
        "Campus Pilot application received! Our team will verify your institution and share your active Campus Code shortly."
      );
      setApplyCollegeName("");
      setApplyContactName("");
      setApplyPhone("");
      setApplyCity("");
      setInstPassword("");
    } catch {
      setAuthError("Network error while submitting application.");
    } finally {
      setAuthBusy(null);
    }
  }

  function closeAuthModal() {
    setAuthModalOpen(false);
    setAuthError(null);
  }

  function handleOpenAuthModal(opts?: OpenAuthModalOptions) {
    setAuthError(null);
    setForgotMode("none");
    if (opts?.portal === "institute") {
      setPortalMode("institute");
      setInstTab(opts.instituteTab ?? "login");
    } else {
      setPortalMode("student");
      const nextStudentTab = opts?.studentTab ?? "login";
      setStudentAuthTab(nextStudentTab);
    }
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
              {forgotMode !== "none" ? (
                <ResetPasswordCard
                  initialEmail={forgotEmail}
                  accountType={forgotMode}
                  showBrandHeader={false}
                  onReturnToLogin={() => {
                    setForgotMode("none");
                    setAuthError(null);
                  }}
                />
              ) : (
                <>
                  {/* 2-Option Portal Selector: Student vs Institute */}
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      size="sm"
                      variant={portalMode === "student" ? "primary" : "default"}
                      onClick={() => {
                        setPortalMode("student");
                        setAuthError(null);
                      }}
                      className="justify-center !h-9 text-xs"
                    >
                      <GraduationCap className="h-3.5 w-3.5" />
                      Student
                    </Button>
                    <Button
                      size="sm"
                      variant={portalMode === "institute" ? "primary" : "default"}
                      onClick={() => {
                        setPortalMode("institute");
                        setAuthError(null);
                      }}
                      className="justify-center !h-9 text-xs"
                    >
                      <Building2 className="h-3.5 w-3.5" />
                      Institute
                    </Button>
                  </div>

                  {portalMode === "student" ? (
                    <div className="space-y-2.5">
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
                        onForgetSavedEmail={() => clearSavedLogin("student")}
                        onBeforeOAuthRedirect={(label) => triggerScreenLoad(label)}
                        onForgotPassword={(em) => {
                          setForgotMode("student");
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
                    </div>
                  ) : (
                <Card className="p-4 sm:p-5 bg-[var(--surface)] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-[var(--line-soft)]">
                    <p className="headline text-base sm:text-lg text-[var(--ink)]">
                      {instTab === "login" ? "Institute Hub login" : "Apply for Campus Pilot"}
                    </p>
                    <div className="inline-flex rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-0.5 gap-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setInstTab("login");
                          setAuthError(null);
                          setApplySuccess(null);
                        }}
                        className={`px-2.5 py-2 sm:py-1 text-xs font-extrabold rounded-[calc(var(--r-sm)-3px)] transition-colors ${
                          instTab === "login"
                            ? "bg-[var(--ink)] text-[var(--surface)]"
                            : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                        }`}
                      >
                        Log in
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setInstTab("apply");
                          setAuthError(null);
                          setApplySuccess(null);
                        }}
                        className={`px-2.5 py-2 sm:py-1 text-xs font-extrabold rounded-[calc(var(--r-sm)-3px)] transition-colors ${
                          instTab === "apply"
                            ? "bg-[var(--ink)] text-[var(--surface)]"
                            : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                        }`}
                      >
                        Apply Pilot
                      </button>
                    </div>
                  </div>

                  {instTab === "login" ? (
                    <form onSubmit={handleInstituteLogin} className="space-y-2.5">
                      {savedLoginInfo.instEmail && (
                        <div className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--paper-2)] px-3 py-1.5 flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold truncate">
                            Saved Login: {savedLoginInfo.instCode} · {savedLoginInfo.instEmail}
                          </span>
                          <div className="flex gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setInstCode(savedLoginInfo.instCode ?? "");
                                setInstEmail(savedLoginInfo.instEmail ?? "");
                              }}
                              className="font-extrabold text-[var(--accent)] underline"
                            >
                              Use
                            </button>
                            <button
                              type="button"
                              onClick={() => clearSavedLogin("institute")}
                              className="font-bold text-[var(--ink-3)] underline"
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
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <Label htmlFor="inst-pass">Admin Password</Label>
                          <button
                            type="button"
                            onClick={() => {
                              setForgotMode("institute");
                              setForgotEmail(instEmail);
                              setAuthError(null);
                            }}
                            className="text-[11px] font-bold text-[var(--accent)] underline"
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
                          required
                        />
                      </div>
                      <label className="flex items-center gap-2 text-xs font-semibold text-[var(--ink-2)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={saveInstLogin}
                          onChange={(e) => setSaveInstLogin(e.target.checked)}
                        />
                        Saved Login (remember campus code &amp; email)
                      </label>
                      {authError && (
                        <p className="text-xs font-bold text-[var(--danger)]">
                          {authError}
                        </p>
                      )}
                      <Button
                        type="submit"
                        variant="accent"
                        accentColor="lavender"
                        disabled={Boolean(authBusy)}
                        className="w-full"
                      >
                        {authBusy === "institute_login" ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Signing In to Institute Hub...
                          </>
                        ) : (
                          <>
                            Sign In to Institute Hub
                            <ArrowRight className="h-4 w-4" />
                          </>
                        )}
                      </Button>
                    </form>
                  ) : (
                    <form onSubmit={handleInstituteApply} className="space-y-3">
                      <div className="space-y-1">
                        <Label htmlFor="app-college">College / Institute Name</Label>
                        <Input
                          id="app-college"
                          placeholder="e.g., Anna University / St. Joseph's Degree College"
                          value={applyCollegeName}
                          onChange={(e) => setApplyCollegeName(e.target.value)}
                          required
                        />
                      </div>

                      {/* College Program Type: B.Tech (4 Years) vs Degree (3 Years) vs Both */}
                      <div className="space-y-1.5">
                        <Label>Program Type &amp; Course Duration</Label>
                        <div className="grid grid-cols-3 gap-1.5">
                          {(["btech", "degree", "both"] as const).map((pType) => {
                            const spec = COLLEGE_PROGRAM_CATALOG[pType];
                            const active = applyProgramType === pType;
                            return (
                              <button
                                key={pType}
                                type="button"
                                onClick={() => {
                                  setApplyProgramType(pType);
                                  setApplyCourses(spec.courses.slice(0, 5));
                                }}
                                className={`min-h-[44px] rounded-[var(--r-sm)] border-2 px-2 py-1.5 text-left transition-colors cursor-pointer ${
                                  active
                                    ? "border-[var(--ink)] bg-[#4F46E5] text-white"
                                    : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink)] hover:border-[var(--ink)]"
                                }`}
                              >
                                <span className="block text-[11px] font-black leading-tight">
                                  {pType === "btech"
                                    ? "B.Tech / B.E."
                                    : pType === "degree"
                                      ? "Degree (UG)"
                                      : "Both (Univ)"}
                                </span>
                                <span className="block text-[9.5px] font-semibold opacity-85 mt-0.5">
                                  {pType === "btech"
                                    ? "4 Years"
                                    : pType === "degree"
                                      ? "3 Years"
                                      : "3 & 4 Years"}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Dynamic Courses / Branches Offered based on B.Tech vs Degree */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <Label>
                            {applyProgramType === "degree"
                              ? "3-Year Degree Courses Offered"
                              : applyProgramType === "btech"
                                ? "4-Year B.Tech Branches Offered"
                                : "B.Tech (4Y) & Degree (3Y) Courses"}
                          </Label>
                          <span className="font-mono text-[10px] font-bold text-[var(--ink-3)]">
                            {applyCourses.length} selected
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {COLLEGE_PROGRAM_CATALOG[applyProgramType].courses.map((course) => {
                            const selected = applyCourses.includes(course);
                            return (
                              <button
                                key={course}
                                type="button"
                                onClick={() =>
                                  setApplyCourses((prev) =>
                                    prev.includes(course)
                                      ? prev.length > 1
                                        ? prev.filter((c) => c !== course)
                                        : prev
                                      : [...prev, course]
                                  )
                                }
                                className={`min-h-[32px] rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                                  selected
                                    ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--surface)]"
                                    : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink-2)] hover:border-[var(--ink)]"
                                }`}
                              >
                                {selected ? "✓ " : "+ "}
                                {course}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <Label htmlFor="app-designation">Your Role / Designation</Label>
                          <select
                            id="app-designation"
                            value={applyDesignation}
                            onChange={(e) => setApplyDesignation(e.target.value)}
                            className="w-full min-h-[40px] rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--surface)] px-2.5 py-2 text-base sm:text-xs font-bold text-[var(--ink)]"
                          >
                            {INSTITUTE_DESIGNATIONS.map((d) => (
                              <option key={d} value={d}>
                                {d}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="app-affiliation">University / Accreditation</Label>
                          <Input
                            id="app-affiliation"
                            placeholder="e.g., JNTU / Autonomous / NAAC A+"
                            value={applyAffiliation}
                            onChange={(e) => setApplyAffiliation(e.target.value)}
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <Label htmlFor="app-email">Official Admin Email</Label>
                          <Input
                            id="app-email"
                            type="email"
                            placeholder="tpo@annauniv.ac.in"
                            value={instEmail}
                            onChange={(e) => setInstEmail(e.target.value)}
                            required
                          />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="app-city">City</Label>
                          <Input
                            id="app-city"
                            placeholder="Chennai"
                            value={applyCity}
                            onChange={(e) => setApplyCity(e.target.value)}
                            required
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <Label htmlFor="app-contact">TPO / HOD Name</Label>
                          <Input
                            id="app-contact"
                            placeholder="Dr. Ramesh"
                            value={applyContactName}
                            onChange={(e) => setApplyContactName(e.target.value)}
                            required
                          />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="app-phone">Phone Number</Label>
                          <Input
                            id="app-phone"
                            placeholder="+91 00000 00000"
                            value={applyPhone}
                            onChange={(e) => setApplyPhone(e.target.value)}
                            required
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <Label htmlFor="app-seats">Expected Students</Label>
                          <Input
                            id="app-seats"
                            type="number"
                            min={14}
                            value={applySeats}
                            onChange={(e) => setApplySeats(e.target.value)}
                            required
                          />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="app-pass">Create Admin Password</Label>
                          <Input
                            id="app-pass"
                            type="password"
                            autoComplete="off"
                            data-lpignore="true"
                            data-form-type="other"
                            minLength={8}
                            placeholder="Create password"
                            value={instPassword}
                            onChange={(e) => setInstPassword(e.target.value)}
                            required
                          />
                        </div>
                      </div>
                      {authError && (
                        <p className="text-xs font-bold text-[var(--danger)]">
                          {authError}
                        </p>
                      )}
                      {applySuccess && (
                        <Card variant="accent" accentColor="acid" className="p-3 text-xs font-extrabold">
                          {applySuccess}
                        </Card>
                      )}
                      <Button
                        type="submit"
                        variant="accent"
                        accentColor="acid"
                        disabled={Boolean(authBusy)}
                        className="w-full"
                      >
                        {authBusy === "institute_apply" ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Submitting Campus Pilot Request...
                          </>
                        ) : (
                          <>
                            Request Campus Pilot License
                            <ArrowRight className="h-4 w-4" />
                          </>
                        )}
                      </Button>
                    </form>
                  )}
                </Card>
              )}
                </>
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
                    setPortalMode("student");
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
