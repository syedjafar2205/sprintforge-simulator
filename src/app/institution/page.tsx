"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Building2, Loader2 } from "lucide-react";
import { ResetPasswordCard } from "../../components/auth/ResetPasswordCard";
import { RoleLoopBrand } from "../../components/roleloop/RoleLoopLogo";
import { SESSION_AUTH_EVENT } from "../../components/roleloop/SessionGuard";
import { Button, Card, Input, Label, ThemeToggle } from "../../components/roleloop/ui";
import {
  COLLEGE_PROGRAM_CATALOG,
  INSTITUTE_DESIGNATIONS,
  type CollegeProgramType,
} from "../../domain/college-programs";
import type { Institution } from "../../domain/types";

function InstitutionPortalContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") === "apply" ? "apply" : "login";

  const [instTab, setInstTab] = useState<"login" | "apply">(initialTab);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [busy, setBusy] = useState<null | "login" | "apply">(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [applySuccess, setApplySuccess] = useState<string | null>(null);

  const [instCode, setInstCode] = useState("");
  const [instEmail, setInstEmail] = useState("");
  const [instPassword, setInstPassword] = useState("");
  const [saveInstLogin, setSaveInstLogin] = useState(false);
  const [savedInst, setSavedInst] = useState<{ instCode?: string; instEmail?: string }>({});

  const [applyCollegeName, setApplyCollegeName] = useState("");
  const [applyProgramType, setApplyProgramType] = useState<CollegeProgramType>("btech");
  const [applyCourses, setApplyCourses] = useState<string[]>([
    "CSE",
    "AI & ML (CSM)",
    "EEE",
    "ECE",
    "IT",
  ]);
  const [applyDesignation, setApplyDesignation] = useState<string>(INSTITUTE_DESIGNATIONS[0]!);
  const [applyAffiliation, setApplyAffiliation] = useState("");
  const [applyContactName, setApplyContactName] = useState("");
  const [applyPhone, setApplyPhone] = useState("");
  const [applyCity, setApplyCity] = useState("");
  const [applySeats, setApplySeats] = useState("100");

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
    setBusy("login");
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
        setBusy(null);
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
      setBusy(null);
    }
  }

  async function handleInstituteApply(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setAuthError(null);
    setApplySuccess(null);
    setBusy("apply");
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
        setAuthError(data.error ?? "Could not submit campus application.");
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
      setBusy(null);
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
              className="btn press min-h-[40px] sm:min-h-0 sm:!h-8 px-3 text-xs font-bold inline-flex items-center gap-1.5 no-underline whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Student Login</span>
              <span className="sm:hidden">Students</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-xl px-4 py-8 sm:py-12">
        <div className="mb-5 space-y-1.5 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#4F46E5]/25 bg-[#EEF2FF] dark:bg-[#4F46E5]/15 px-3 py-1 text-[11px] font-bold text-[#4F46E5] dark:text-[#A5B4FC]">
            <Building2 className="h-3.5 w-3.5 shrink-0" />
            Colleges, TPOs &amp; Placement Cells
          </span>
          <h1 className="headline text-2xl sm:text-3xl text-[var(--ink)]">
            Institution Portal
          </h1>
          <p className="text-xs sm:text-sm text-[var(--ink-2)]">
            Manage cohorts, track readiness, and request a Campus Pilot license.
          </p>
        </div>

        <Card className="p-4 sm:p-6 bg-[var(--surface)] shadow-[var(--sh-lg)] space-y-4">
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
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--line-soft)]">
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
                    className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 sm:py-1 text-xs font-extrabold rounded-[calc(var(--r-sm)-3px)] transition-colors cursor-pointer ${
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
                    className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 sm:py-1 text-xs font-extrabold rounded-[calc(var(--r-sm)-3px)] transition-colors cursor-pointer ${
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
                <form onSubmit={handleInstituteLogin} className="space-y-3">
                  {savedInst.instEmail && (
                    <div className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--paper-2)] px-3 py-1.5 flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold truncate">
                        Saved Login: {savedInst.instCode} · {savedInst.instEmail}
                      </span>
                      <div className="flex gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setInstCode(savedInst.instCode ?? "");
                            setInstEmail(savedInst.instEmail ?? "");
                          }}
                          className="font-extrabold text-[var(--accent)] underline cursor-pointer"
                        >
                          Use
                        </button>
                        <button
                          type="button"
                          onClick={clearInstituteHint}
                          className="font-bold text-[var(--ink-3)] underline cursor-pointer"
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
                          setForgotOpen(true);
                          setAuthError(null);
                        }}
                        className="text-[11px] font-bold text-[var(--accent)] underline cursor-pointer"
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
                    Remember campus code &amp; email
                  </label>
                  {authError && (
                    <p className="text-xs font-bold text-[var(--danger)]">{authError}</p>
                  )}
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={Boolean(busy)}
                    className="w-full min-h-[44px] justify-center"
                  >
                    {busy === "login" ? (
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
                            className={`min-h-[34px] rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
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
                    <p className="text-xs font-bold text-[var(--danger)]">{authError}</p>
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
                    disabled={Boolean(busy)}
                    className="w-full min-h-[44px] justify-center"
                  >
                    {busy === "apply" ? (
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
            </>
          )}

          <div className="pt-3 border-t border-[var(--line-soft)] flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[var(--ink-3)]">
            <Link href="/" className="font-bold text-[var(--accent)] hover:underline">
              Are you a student? Sign in here →
            </Link>
            <a href="mailto:support@roleloop.in" className="hover:underline">
              support@roleloop.in
            </a>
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
