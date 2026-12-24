"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  Check,
  ChevronDown,
  Loader2,
  LogOut,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { RoleLoopBrand } from "../../components/roleloop/RoleLoopLogo";
import { RoleLoopSticker } from "../../components/roleloop/RoleLoopSticker";
import { useScreenReady } from "../../components/roleloop/ScreenLoader";
import { SESSION_AUTH_EVENT } from "../../components/roleloop/SessionGuard";
import { Button, Card, Input, Label, Mark, ThemeToggle } from "../../components/roleloop/ui";
import { getUserPlanStatus } from "../../domain/plans";
import { CAREER_TRACKS } from "../../domain/progression";
import { BTECH_COURSES, DEGREE_COURSES } from "../../domain/college-programs";
import { clearAllClientSessionData } from "../../lib/client-logout-cleanup";
import type { CareerTrackId, User } from "../../domain/types";

const BTECH_DEPT_OPTIONS = [...BTECH_COURSES.slice(0, 6), "Other"] as const;
const DEGREE_DEPT_OPTIONS = [...DEGREE_COURSES, "Other"] as const;
const GRADUATION_YEARS = [2025, 2026, 2027, 2028, 2029] as const;

export default function OnboardingPage() {
  const router = useRouter();
  const [loaded, setLoaded] = useState(false);
  const [skillLevel, setSkillLevel] = useState<"zero" | "basics">("zero");
  const [joiningMode, setJoiningMode] = useState<"campus" | "solo">("solo");
  const [programTrack, setProgramTrack] = useState<"btech" | "degree">("btech");
  const [name, setName] = useState("");
  const [institutionCode, setInstitutionCode] = useState("");
  const [college, setCollege] = useState("");
  const [selectedDeptPill, setSelectedDeptPill] = useState<string>("CSE");
  const [customDept, setCustomDept] = useState("");
  const [graduationYear, setGraduationYear] = useState<number>(2027);
  const [careerTrack, setCareerTrack] = useState<CareerTrackId>("fullstack_backend");
  const [placementTimeline, setPlacementTimeline] = useState<"30d" | "90d" | "6m">("90d");
  const [githubUsername, setGithubUsername] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [needsPassword, setNeedsPassword] = useState(false);
  const [roleloopPassword, setRoleloopPassword] = useState("");
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useScreenReady(loaded, "Loading your 10-second setup...");

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/auth")
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          authData: {
            authenticated?: boolean;
            type?: "student" | "institute" | "superadmin";
            hasPassword?: boolean;
            user?: User;
          } | null
        ) => {
          if (cancelled) return;
          if (!authData?.authenticated) {
            router.replace("/?login=required");
            return;
          }
          if (authData.type === "institute") {
            router.replace("/institute");
            return;
          }
          if (authData.type === "superadmin") {
            router.replace("/admin");
            return;
          }
          const user = authData.user;
          if (!user) {
            router.replace("/?login=required");
            return;
          }
          try {
            localStorage.setItem("roleloop_user", JSON.stringify(user));
          } catch {
            // ignore storage errors
          }

          if (user.profileCompleted === true) {
            const plan = getUserPlanStatus(user);
            if (plan.planSelectionPending || plan.trialExpired) {
              router.replace("/pricing?onboarding=1");
            } else {
              router.replace("/home");
            }
            return;
          }

          setUserEmail(user.email);
          setNeedsPassword(authData.hasPassword === false);
          const emailLocal = user.email.split("@")[0] ?? "";
          setName(user.name && user.name !== emailLocal ? user.name : "");
          setGithubUsername(user.githubUsername ?? emailLocal);
          if (user.department) {
            if ((DEGREE_DEPT_OPTIONS as readonly string[]).includes(user.department)) {
              setProgramTrack("degree");
              setSelectedDeptPill(user.department);
            } else if ((BTECH_DEPT_OPTIONS as readonly string[]).includes(user.department)) {
              setProgramTrack("btech");
              setSelectedDeptPill(user.department);
            } else {
              setSelectedDeptPill("Other");
              setCustomDept(user.department);
            }
          }
          if (
            user.graduationYear &&
            (GRADUATION_YEARS as readonly number[]).includes(user.graduationYear)
          ) {
            setGraduationYear(user.graduationYear);
          }
          setLoaded(true);
        }
      )
      .catch(() => {
        if (!cancelled) router.replace("/?login=required");
      });

    return () => {
      cancelled = true;
    };
  }, [router]);

  const effectiveDepartment =
    selectedDeptPill === "Other"
      ? customDept.trim() || "CSE"
      : selectedDeptPill;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || successMessage) return;
    setError(null);
    setSuccessMessage(null);

    if (!name.trim()) {
      setError("Please enter your full name.");
      return;
    }
    if (joiningMode === "campus" && !institutionCode.trim()) {
      setError("Enter your Campus Code, or switch to Individual / Solo.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "complete_onboarding",
          name: name.trim(),
          skillLevel,
          joiningMode,
          institutionCode: joiningMode === "campus" ? institutionCode.trim() : undefined,
          college: joiningMode === "solo" ? college.trim() : undefined,
          department: effectiveDepartment,
          graduationYear,
          careerTrack,
          placementTimeline,
          githubUsername: githubUsername.trim(),
          password:
            needsPassword && roleloopPassword.trim()
              ? roleloopPassword
              : undefined,
        }),
      });
      const data = (await res.json()) as {
        user?: User;
        redirectTo?: string;
        error?: string;
      };
      if (!res.ok || !data.user) {
        setError(data.error ?? "Could not save your onboarding profile.");
        setBusy(false);
        return;
      }
      try {
        localStorage.setItem("roleloop_user", JSON.stringify(data.user));
        localStorage.setItem("roleloop_last_active", String(Date.now()));
      } catch {
        // ignore storage errors
      }
      window.dispatchEvent(new Event(SESSION_AUTH_EVENT));

      let nextTarget = data.redirectTo ?? "/home";
      if (joiningMode === "solo" && nextTarget.startsWith("/pricing")) {
        try {
          const trialRes = await fetch("/api/pricing", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "activate_free_trial" }),
          });
          if (trialRes.ok) {
            const trialJson = (await trialRes.json()) as {
              user?: User;
              redirectTo?: string;
            };
            if (trialJson.user) {
              try {
                localStorage.setItem("roleloop_user", JSON.stringify(trialJson.user));
              } catch {
                // ignore storage errors
              }
              window.dispatchEvent(new Event(SESSION_AUTH_EVENT));
            }
            nextTarget = skillLevel === "zero" ? "/home" : trialJson.redirectTo ?? "/home";
          }
        } catch {
          // Fall back to /pricing if network or IP trial limit applies
        }
      }
      setSuccessMessage("Profile saved! Opening Home...");
      await new Promise((resolve) => window.setTimeout(resolve, 450));
      router.push(nextTarget);
    } catch {
      setError("Network error while saving your profile. Please retry.");
      setBusy(false);
    }
  }

  async function handleSignOut() {
    clearAllClientSessionData();
    window.dispatchEvent(new Event(SESSION_AUTH_EVENT));
    await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    }).catch(() => null);
    router.replace("/");
  }

  if (!loaded) {
    return <div className="min-h-dvh bg-[var(--paper)]" aria-hidden="true" />;
  }

  const activeTrackLabel = CAREER_TRACKS[careerTrack]?.label ?? "Fullstack / Backend";
  const paceLabel =
    placementTimeline === "30d" ? "30d" : placementTimeline === "6m" ? "6m" : "90d";

  return (
    <div className="min-h-dvh bg-[var(--paper)] flex flex-col">
      <header className="w-full max-w-3xl mx-auto px-4 sm:px-6 pb-2.5 pt-[max(0.75rem,env(safe-area-inset-top,0px))] flex items-center justify-between gap-3">
        <Link href="/" className="inline-flex items-center shrink-0">
          <RoleLoopBrand size={34} />
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button
            size="sm"
            variant="default"
            onClick={() => void handleSignOut()}
            className="min-h-[38px] sm:min-h-0"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </Button>
        </div>
      </header>

      <main className="flex-1 flex items-start sm:items-center justify-center px-3 sm:px-6 pt-1 sm:pt-2 pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] sm:pb-10">
        <Card className="w-full max-w-[540px] p-4 sm:p-6 bg-[var(--surface)] space-y-4">
          {/* Compact Greeting */}
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Mark color={joiningMode === "campus" ? "mint" : "yellow"} className="!text-[10.5px]">
                  <Sparkles className="h-3 w-3 mr-1 inline" />
                  10-Second Setup
                </Mark>
                {userEmail && (
                  <span className="text-[11px] font-bold text-[var(--ink-3)] truncate max-w-[220px] sm:max-w-[280px]">
                    {userEmail}
                  </span>
                )}
              </div>
              <h1 className="headline text-xl sm:text-2xl tracking-tight text-[var(--ink)]">
                Almost ready to start
              </h1>
              <p className="text-xs font-medium text-[var(--ink-2)]">
                Just 3 quick taps — you can change everything anytime.
              </p>
            </div>
            <RoleLoopSticker
              name="welcome-wave"
              size={48}
              framed
              className="hidden sm:inline-flex shrink-0"
            />
          </div>

          <form id="onboarding-form" onSubmit={handleSubmit} className="space-y-3.5">
            {/* 1. Joining Mode (defaults to Solo so students without a code aren't confused) */}
            <div className="space-y-1.5">
              <Label>How are you joining?</Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={joiningMode === "solo"}
                  onClick={() => {
                    setJoiningMode("solo");
                    setError(null);
                  }}
                  className={`relative p-2.5 sm:p-3 rounded-[var(--r)] border-2 text-left transition-[background-color,border-color,color,box-shadow] cursor-pointer min-h-[56px] ${
                    joiningMode === "solo"
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] shadow-[var(--sh-sm)]"
                      : "border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[var(--ink)]"
                  }`}
                >
                  <span className="flex items-center justify-between gap-1">
                    <span className="inline-flex items-center gap-1.5 text-xs font-black text-[var(--ink)]">
                      <UserCheck className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                      <span className="truncate">Individual / Solo</span>
                    </span>
                    {joiningMode === "solo" && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                    )}
                  </span>
                  <span className="block text-[10.5px] font-semibold text-[var(--ink-2)] mt-0.5 leading-tight">
                    5-day Free Starter
                  </span>
                </button>

                <button
                  type="button"
                  aria-pressed={joiningMode === "campus"}
                  onClick={() => {
                    setJoiningMode("campus");
                    setError(null);
                  }}
                  className={`relative p-2.5 sm:p-3 rounded-[var(--r)] border-2 text-left transition-[background-color,border-color,color,box-shadow] cursor-pointer min-h-[56px] ${
                    joiningMode === "campus"
                      ? "border-[var(--ink)] bg-[var(--mint)]/45 shadow-[var(--sh-sm)]"
                      : "border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[var(--ink)]"
                  }`}
                >
                  <span className="flex items-center justify-between gap-1">
                    <span className="inline-flex items-center gap-1.5 text-xs font-black text-[var(--ink)]">
                      <Building2 className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">Campus Student (Code)</span>
                    </span>
                    {joiningMode === "campus" && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-[var(--ink)]" aria-hidden="true" />
                    )}
                  </span>
                  <span className="block text-[10.5px] font-semibold text-[var(--ink-2)] mt-0.5 leading-tight">
                    College license
                  </span>
                </button>
              </div>
            </div>

            {/* Side-by-side compact Name + College/Code */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label htmlFor="onb-name">Full Name</Label>
                <Input
                  id="onb-name"
                  placeholder="Priya Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="!h-10 !text-sm"
                  required
                />
              </div>

              {joiningMode === "campus" ? (
                <div className="space-y-1">
                  <Label htmlFor="onb-campus-code">Campus Code</Label>
                  <Input
                    id="onb-campus-code"
                    placeholder="e.g. VIT-2026"
                    value={institutionCode}
                    onChange={(e) => setInstitutionCode(e.target.value.toUpperCase())}
                    className="!h-10 !text-sm font-mono tracking-wide"
                    required
                  />
                </div>
              ) : (
                <div className="space-y-1">
                  <Label htmlFor="onb-college">College / University Name</Label>
                  <Input
                    id="onb-college"
                    placeholder="Optional (e.g. BMSCE)"
                    value={college}
                    onChange={(e) => setCollege(e.target.value)}
                    className="!h-10 !text-sm"
                  />
                </div>
              )}
            </div>

            {joiningMode === "campus" && (
              <p className="-mt-1.5 text-[11px] font-semibold text-[var(--ink-2)]">
                Covered by your college license — skips pricing and opens Workspace directly.
              </p>
            )}

            {/* 2. Graduation Year — single crisp 5-pill row on both 360px mobile & desktop */}
            <div className="space-y-1.5">
              <Label>Graduation Year</Label>
              <div className="grid grid-cols-5 gap-1.5">
                {GRADUATION_YEARS.map((yr) => {
                  const active = graduationYear === yr;
                  return (
                    <button
                      key={yr}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setGraduationYear(yr)}
                      className={`h-10 rounded-[var(--r-sm)] border-2 text-xs font-extrabold transition-colors cursor-pointer ${
                        active
                          ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--surface)] shadow-[var(--sh-sm)]"
                          : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink)] hover:border-[var(--ink)]"
                      }`}
                    >
                      {yr}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Experience Level — 2 crisp compact cards */}
            <div className="space-y-1.5">
              <Label>Where are you starting?</Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={skillLevel === "zero"}
                  onClick={() => setSkillLevel("zero")}
                  className={`p-2.5 sm:p-3 rounded-[var(--r)] border-2 text-left transition-[background-color,border-color,color,box-shadow] cursor-pointer min-h-[58px] ${
                    skillLevel === "zero"
                      ? "border-[var(--ink)] bg-[var(--acid)]/50 shadow-[var(--sh-sm)]"
                      : "border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[var(--ink)]"
                  }`}
                >
                  <span className="flex items-center justify-between gap-1">
                    <span className="text-xs font-black text-[var(--ink)] leading-tight">
                      Starting from Zero
                    </span>
                    {skillLevel === "zero" && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-[var(--ink)]" aria-hidden="true" />
                    )}
                  </span>
                  <span className="block text-[10.5px] font-semibold text-[var(--ink-2)] mt-0.5 leading-tight">
                    Visual lessons from scratch
                  </span>
                </button>

                <button
                  type="button"
                  aria-pressed={skillLevel === "basics"}
                  onClick={() => setSkillLevel("basics")}
                  className={`p-2.5 sm:p-3 rounded-[var(--r)] border-2 text-left transition-[background-color,border-color,color,box-shadow] cursor-pointer min-h-[58px] ${
                    skillLevel === "basics"
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] shadow-[var(--sh-sm)]"
                      : "border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[var(--ink)]"
                  }`}
                >
                  <span className="flex items-center justify-between gap-1">
                    <span className="text-xs font-black text-[var(--ink)] leading-tight">
                      Know Basics
                    </span>
                    {skillLevel === "basics" && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                    )}
                  </span>
                  <span className="block text-[10.5px] font-semibold text-[var(--ink-2)] mt-0.5 leading-tight">
                    Projects &amp; placement prep
                  </span>
                </button>
              </div>
            </div>

            {/* Optional separate RoleLoop password for OAuth users (shown directly outside customizer) */}
            {needsPassword && (
              <div className="space-y-1">
                <Label htmlFor="onb-password">
                  Set RoleLoop Password (optional)
                </Label>
                <Input
                  id="onb-password"
                  type="password"
                  autoComplete="new-password"
                  data-lpignore="true"
                  placeholder="Only if you want email + password login too"
                  value={roleloopPassword}
                  onChange={(e) => setRoleloopPassword(e.target.value)}
                  className="!h-10 !text-sm"
                />
                <p className="text-[10.5px] text-[var(--ink-3)] font-medium">
                  Separate from your Gmail password. You can always keep using Google Sign-In.
                </p>
              </div>
            )}

            {/* Optional Advanced Preferences — collapsed by default so 90% finish in < 8 seconds */}
            <div className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--paper-2)]/70">
              <button
                type="button"
                aria-expanded={showMoreOptions}
                onClick={() => setShowMoreOptions((v) => !v)}
                className="w-full min-h-[42px] px-3 py-2 flex items-center justify-between gap-2 text-left text-xs font-extrabold text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer transition-colors"
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                  <span className="truncate">
                    Customize branch &amp; role
                  </span>
                  <span className="hidden sm:inline text-[10.5px] font-semibold text-[var(--ink-3)] truncate">
                    ({effectiveDepartment} · {paceLabel})
                  </span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
                    showMoreOptions ? "rotate-180" : ""
                  }`}
                />
              </button>

              {showMoreOptions && (
                <div className="px-3 pb-3 pt-2 border-t border-[var(--line-mid)] space-y-3">
                  {/* Program & Branch */}
                  <div className="space-y-1.5">
                    <Label>Program &amp; Branch</Label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        aria-pressed={programTrack === "btech"}
                        onClick={() => {
                          setProgramTrack("btech");
                          setSelectedDeptPill("CSE");
                        }}
                        className={`min-h-[38px] rounded-[var(--r-sm)] border-2 px-2.5 py-1.5 text-left text-[11px] font-black cursor-pointer transition-colors ${
                          programTrack === "btech"
                            ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                            : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink)]"
                        }`}
                      >
                        B.Tech / B.E. · 4 Yr
                      </button>
                      <button
                        type="button"
                        aria-pressed={programTrack === "degree"}
                        onClick={() => {
                          setProgramTrack("degree");
                          setSelectedDeptPill("BCA");
                        }}
                        className={`min-h-[38px] rounded-[var(--r-sm)] border-2 px-2.5 py-1.5 text-left text-[11px] font-black cursor-pointer transition-colors ${
                          programTrack === "degree"
                            ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                            : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink)]"
                        }`}
                      >
                        Degree (UG) · 3 Yr
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {(programTrack === "degree" ? DEGREE_DEPT_OPTIONS : BTECH_DEPT_OPTIONS).map(
                        (dept) => (
                          <button
                            key={dept}
                            type="button"
                            aria-pressed={selectedDeptPill === dept}
                            onClick={() => setSelectedDeptPill(dept)}
                            className={`min-h-[34px] px-2.5 py-1 rounded-[var(--r-sm)] border text-[11px] font-extrabold cursor-pointer transition-colors ${
                              selectedDeptPill === dept
                                ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--surface)]"
                                : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--ink)]"
                            }`}
                          >
                            {dept}
                          </button>
                        )
                      )}
                    </div>
                    {selectedDeptPill === "Other" && (
                      <Input
                        aria-label="Custom Department"
                        placeholder="Enter branch (e.g. Data Science)"
                        value={customDept}
                        onChange={(e) => setCustomDept(e.target.value)}
                        className="!h-9 !text-xs"
                      />
                    )}
                  </div>

                  {/* Daily Pace */}
                  <div className="space-y-1.5">
                    <Label>Placement Timeline</Label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {([
                        { id: "30d", label: "30 Days" },
                        { id: "90d", label: "90 Days" },
                        { id: "6m", label: "6 Months" },
                      ] as const).map((tl) => {
                        const active = placementTimeline === tl.id;
                        return (
                          <button
                            key={tl.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setPlacementTimeline(tl.id)}
                            className={`min-h-[36px] rounded-[var(--r-sm)] border text-[11px] font-extrabold cursor-pointer transition-colors ${
                              active
                                ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--surface)]"
                                : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--ink)]"
                            }`}
                          >
                            {tl.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Target Role Focus — compact pill grid with clear Check indicator */}
                  <div className="space-y-1.5">
                    <Label>Target Role Focus</Label>
                    <div className="flex flex-wrap gap-1.5">
                      {Object.values(CAREER_TRACKS).map((trk) => {
                        const selected = careerTrack === trk.id;
                        return (
                          <button
                            key={trk.id}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => setCareerTrack(trk.id)}
                            className={`inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-[var(--r-sm)] border text-[11px] font-extrabold cursor-pointer transition-colors ${
                              selected
                                ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                                : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--ink)]"
                            }`}
                          >
                            {selected && <Check className="h-3 w-3 shrink-0" aria-hidden="true" />}
                            {trk.label}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[10.5px] font-medium text-[var(--ink-3)]">
                      Selected: {activeTrackLabel} — changeable anytime in Workspace.
                    </p>
                  </div>

                  {/* Auto-generated username */}
                  <div className="space-y-1">
                    <Label htmlFor="onb-gh">Portfolio Username (optional)</Label>
                    <Input
                      id="onb-gh"
                      placeholder="Auto-created from your email"
                      value={githubUsername}
                      onChange={(e) => setGithubUsername(e.target.value)}
                      className="!h-9 !text-xs"
                    />
                  </div>
                </div>
              )}
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-[var(--r-sm)] border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-xs font-bold text-[var(--danger)]"
              >
                {error}
              </p>
            )}

            {successMessage && (
              <p
                role="status"
                className="rounded-[var(--r-sm)] border border-emerald-600/40 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-2"
              >
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                {successMessage}
              </p>
            )}

            {/* Desktop / Tablet inline CTA */}
            <div className="hidden sm:block pt-0.5">
              <Button
                type="submit"
                variant="accent"
                accentColor="blue"
                size="lg"
                disabled={busy || Boolean(successMessage)}
                className="w-full justify-center"
              >
                {busy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Setting up your workspace...
                  </>
                ) : joiningMode === "campus" ? (
                  <>
                    Join Campus &amp; Start
                    <ArrowRight className="h-4 w-4" />
                  </>
                ) : (
                  <>
                    Start Learning
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </div>
          </form>
        </Card>
      </main>

      {/* Mobile sticky thumb-friendly CTA bar */}
      <div className="sm:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--line-mid)] bg-[var(--surface)]/95 backdrop-blur-md px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] shadow-[0_-6px_20px_rgba(22,24,46,0.08)]">
        <Button
          type="submit"
          form="onboarding-form"
          variant="accent"
          accentColor="blue"
          size="lg"
          disabled={busy || Boolean(successMessage)}
          className="w-full justify-center !min-h-[46px]"
        >
          {busy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Setting up...
            </>
          ) : joiningMode === "campus" ? (
            <>
              Join Campus &amp; Start
              <ArrowRight className="h-4 w-4" />
            </>
          ) : (
            <>
              Start Learning
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
