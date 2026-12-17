"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Building2, Loader2, LogOut, Sparkles, UserCheck } from "lucide-react";
import { RoleLoopBrand } from "../../components/roleloop/RoleLoopLogo";
import { RoleLoopSticker } from "../../components/roleloop/RoleLoopSticker";
import { useScreenReady } from "../../components/roleloop/ScreenLoader";
import { SESSION_AUTH_EVENT } from "../../components/roleloop/SessionGuard";
import { Button, Card, Input, Label, Mark, ThemeToggle } from "../../components/roleloop/ui";
import { getUserPlanStatus } from "../../domain/plans";
import { CAREER_TRACKS } from "../../domain/progression";
import { BTECH_COURSES, DEGREE_COURSES } from "../../domain/college-programs";
import type { CareerTrackId, User } from "../../domain/types";

const BTECH_DEPT_OPTIONS = [...BTECH_COURSES.slice(0, 6), "Other"] as const;
const DEGREE_DEPT_OPTIONS = [...DEGREE_COURSES, "Other"] as const;
const GRADUATION_YEARS = [2025, 2026, 2027, 2028, 2029] as const;

export default function OnboardingPage() {
  const router = useRouter();
  const [loaded, setLoaded] = useState(false);
  const [skillLevel, setSkillLevel] = useState<"zero" | "basics">("zero");
  const [joiningMode, setJoiningMode] = useState<"campus" | "solo">("campus");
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useScreenReady(loaded, "Loading your 10-second onboarding...");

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
              router.replace("/learn");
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
    if (busy) return;
    setError(null);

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

      let nextTarget = data.redirectTo ?? "/learn";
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
            nextTarget = skillLevel === "zero" ? "/learn" : trialJson.redirectTo ?? "/learn";
          }
        } catch {
          // Fall back to /pricing if network or IP trial limit applies
        }
      }
      router.push(nextTarget);
    } catch {
      setError("Network error while saving your profile. Please retry.");
      setBusy(false);
    }
  }

  async function handleSignOut() {
    try {
      localStorage.removeItem("roleloop_user");
      localStorage.removeItem("roleloop_last_active");
    } catch {
      // ignore storage errors
    }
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

  return (
    <div className="min-h-dvh bg-[var(--paper)] flex flex-col">
      <header className="w-full max-w-4xl mx-auto px-4 sm:px-6 pb-4 pt-[max(1rem,env(safe-area-inset-top,0px))] flex items-center justify-between gap-3">
        <Link href="/" className="inline-flex items-center">
          <RoleLoopBrand size={26} />
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button
            size="sm"
            variant="default"
            onClick={() => void handleSignOut()}
            className="min-h-[40px] sm:min-h-0"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </Button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 pb-[max(3rem,env(safe-area-inset-bottom,0px))] pt-2">
        <Card className="w-full max-w-xl p-4 sm:p-8 bg-[var(--surface)] space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1.5 min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Mark color={joiningMode === "campus" ? "mint" : "yellow"}>
                  {joiningMode === "campus"
                    ? "Quick Setup · 10 Seconds"
                    : "Step 1 of 2 · 10-Second Setup"}
                </Mark>
                {userEmail && (
                  <span className="text-[11px] font-bold text-[var(--ink-3)] truncate max-w-full">
                    {userEmail}
                  </span>
                )}
              </div>
              <h1 className="headline text-2xl sm:text-3xl tracking-tight text-[var(--ink)]">
                Finish your engineer profile
              </h1>
              <p className="text-xs sm:text-sm font-medium text-[var(--ink-2)]">
                Tell us your college track and year so RoleLoop can assign your squad and starter project.
              </p>
            </div>
            <RoleLoopSticker name="welcome-wave" size={60} framed className="hidden sm:inline-flex" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Current Coding Experience</Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setSkillLevel("zero")}
                  className={`p-3 rounded-[var(--r)] border-2 border-[var(--ink)] text-left transition-colors cursor-pointer ${
                    skillLevel === "zero"
                      ? "bg-[var(--acid)]/45 shadow-[var(--sh-sm)]"
                      : "bg-[var(--paper-2)] hover:bg-[var(--surface)]"
                  }`}
                >
                  <span className="block text-xs font-black text-[var(--ink)]">
                    Starting from Zero
                  </span>
                  <span className="block text-[11px] font-semibold text-[var(--ink-2)] mt-0.5">
                    Guided visual lessons + step-by-step Day 1 tour
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSkillLevel("basics")}
                  className={`p-3 rounded-[var(--r)] border-2 border-[var(--ink)] text-left transition-colors cursor-pointer ${
                    skillLevel === "basics"
                      ? "bg-[var(--blue)]/35 shadow-[var(--sh-sm)]"
                      : "bg-[var(--paper-2)] hover:bg-[var(--surface)]"
                  }`}
                >
                  <span className="block text-xs font-black text-[var(--ink)]">
                    Know Basics / Placement Prep
                  </span>
                  <span className="block text-[11px] font-semibold text-[var(--ink-2)] mt-0.5">
                    Full sprint workspace + faster coding tracks
                  </span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setJoiningMode("campus");
                  setError(null);
                }}
                className={`p-3 rounded-[var(--r)] border-2 border-[var(--ink)] text-left transition-colors cursor-pointer ${
                  joiningMode === "campus"
                    ? "bg-[var(--mint)]/40 shadow-[var(--sh-sm)]"
                    : "bg-[var(--paper-2)] hover:bg-[var(--surface)]"
                }`}
              >
                <span className="flex items-center gap-1.5 text-xs font-black text-[var(--ink)]">
                  <Building2 className="h-3.5 w-3.5" />
                  Campus Student (Code)
                </span>
                <span className="block text-[11px] font-semibold text-[var(--ink-2)] mt-0.5">
                  Instant squad + Campus License
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setJoiningMode("solo");
                  setError(null);
                }}
                className={`p-3 rounded-[var(--r)] border-2 border-[var(--ink)] text-left transition-colors cursor-pointer ${
                  joiningMode === "solo"
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] shadow-[var(--sh-sm)]"
                    : "bg-[var(--paper-2)] hover:bg-[var(--surface)]"
                }`}
              >
                <span className="flex items-center gap-1.5 text-xs font-black text-[var(--ink)]">
                  <UserCheck className="h-3.5 w-3.5" />
                  Individual / Solo
                </span>
                <span className="block text-[11px] font-semibold text-[var(--ink-2)] mt-0.5">
                  5-day Free Starter opens right away
                </span>
              </button>
            </div>

            <div className="space-y-1">
              <Label htmlFor="onb-name">Full Name</Label>
              <Input
                id="onb-name"
                placeholder="Priya Sharma"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            {joiningMode === "campus" ? (
              <div className="space-y-1">
                <Label htmlFor="onb-campus-code">Campus Code</Label>
                <Input
                  id="onb-campus-code"
                  placeholder="VIT-2026"
                  value={institutionCode}
                  onChange={(e) => setInstitutionCode(e.target.value.toUpperCase())}
                  required
                />
                <p className="text-[11px] font-semibold text-[var(--ink-2)]">
                  Covered by your institution license — skips pricing and sends you straight to Workspace.
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                <Label htmlFor="onb-college">College / University Name</Label>
                <Input
                  id="onb-college"
                  placeholder="e.g. BMSCE Bangalore or Self-Taught"
                  value={college}
                  onChange={(e) => setCollege(e.target.value)}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Program Type (B.Tech 4-Year vs Degree 3-Year)</Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setProgramTrack("btech");
                    setSelectedDeptPill("CSE");
                  }}
                  className={`min-h-[44px] rounded-[var(--r-sm)] border-2 border-[var(--ink)] px-3 py-2 text-left transition-colors cursor-pointer ${
                    programTrack === "btech"
                      ? "bg-[#4F46E5] text-white"
                      : "bg-[var(--paper-2)] text-[var(--ink)] hover:bg-[var(--surface)]"
                  }`}
                >
                  <span className="block text-xs font-black">B.Tech / B.E.</span>
                  <span className="block text-[10px] font-semibold opacity-85">
                    4 Years · CSE, AI, EEE, ECE
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProgramTrack("degree");
                    setSelectedDeptPill("BCA");
                  }}
                  className={`min-h-[44px] rounded-[var(--r-sm)] border-2 border-[var(--ink)] px-3 py-2 text-left transition-colors cursor-pointer ${
                    programTrack === "degree"
                      ? "bg-[#4F46E5] text-white"
                      : "bg-[var(--paper-2)] text-[var(--ink)] hover:bg-[var(--surface)]"
                  }`}
                >
                  <span className="block text-xs font-black">Degree (UG)</span>
                  <span className="block text-[10px] font-semibold opacity-85">
                    3 Years · BCA, B.Sc, B.Com Comp
                  </span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>
                {programTrack === "degree"
                  ? "3-Year Degree Course / Stream"
                  : "4-Year B.Tech Department / Branch"}
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {(programTrack === "degree" ? DEGREE_DEPT_OPTIONS : BTECH_DEPT_OPTIONS).map(
                  (dept) => (
                    <button
                      key={dept}
                      type="button"
                      onClick={() => setSelectedDeptPill(dept)}
                      className={`min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-[var(--r-sm)] border-2 border-[var(--ink)] text-xs font-extrabold transition-colors cursor-pointer ${
                        selectedDeptPill === dept
                          ? "bg-[var(--ink)] text-[var(--surface)]"
                          : "bg-[var(--paper-2)] text-[var(--ink)] hover:bg-[var(--surface)]"
                      }`}
                    >
                      {dept}
                    </button>
                  )
                )}
              </div>
              {selectedDeptPill === "Other" && (
                <div className="pt-1">
                  <Input
                    aria-label="Custom Department"
                    placeholder="Enter branch (e.g. Data Science)"
                    value={customDept}
                    onChange={(e) => setCustomDept(e.target.value)}
                  />
                </div>
              )}
            </div>

            {/* Adaptive Onboarding Q1 & Q2: Placement Timeline + Target Role */}
            <div className="space-y-1.5">
              <Label>Placement Timeline (Sets your 15-Min Daily Path)</Label>
              <div className="grid grid-cols-3 gap-1.5">
                {([
                  { id: "30d", label: "30 Days", hint: "Urgent Prep" },
                  { id: "90d", label: "90 Days", hint: "Balanced Plan" },
                  { id: "6m", label: "6 Months", hint: "Deep Mastery" },
                ] as const).map((tl) => (
                  <button
                    key={tl.id}
                    type="button"
                    onClick={() => setPlacementTimeline(tl.id)}
                    className={`p-2 rounded-[var(--r-sm)] border-2 border-[var(--ink)] text-left transition-colors cursor-pointer ${
                      placementTimeline === tl.id
                        ? "bg-[var(--ink)] text-[var(--surface)]"
                        : "bg-[var(--paper-2)] text-[var(--ink)] hover:bg-[var(--surface)]"
                    }`}
                  >
                    <span className="block text-xs font-black">{tl.label}</span>
                    <span className="block text-[10px] opacity-80">{tl.hint}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Target Role Focus</Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {(Object.values(CAREER_TRACKS)).map((trk) => {
                  const selected = careerTrack === trk.id;
                  return (
                    <button
                      key={trk.id}
                      type="button"
                      onClick={() => setCareerTrack(trk.id)}
                      className={`p-2.5 rounded-[var(--r-sm)] border-2 border-[var(--ink)] text-left transition-colors cursor-pointer ${
                        selected
                          ? "bg-[var(--accent)]/15 border-[var(--accent)] shadow-[var(--sh-sm)]"
                          : "bg-[var(--paper-2)] hover:bg-[var(--surface)]"
                      }`}
                    >
                      <span className="block text-xs font-black text-[var(--ink)]">
                        {trk.label}
                      </span>
                      <span className="block text-[10.5px] font-semibold text-[var(--ink-2)] leading-snug mt-0.5">
                        {trk.summary}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Graduation Year</Label>
              <div className="flex flex-wrap gap-1.5">
                {GRADUATION_YEARS.map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setGraduationYear(yr)}
                    className={`min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-[var(--r-sm)] border-2 border-[var(--ink)] text-xs font-extrabold transition-colors cursor-pointer ${
                      graduationYear === yr
                        ? "bg-[var(--ink)] text-[var(--surface)]"
                        : "bg-[var(--paper-2)] text-[var(--ink)] hover:bg-[var(--surface)]"
                    }`}
                  >
                    {yr}
                  </button>
                ))}
              </div>
              <p className="text-[11px] font-semibold text-[var(--ink-2)] rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-2.5 py-1.5 flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                {graduationYear <= 2027
                  ? "3rd/4th Year Placement Mode: Unlocks optional 5-Q Diagnostic Skip in Workspace."
                  : "1st/2nd Year Foundation Mode: Calm guided progression starting at Project 1."}
              </p>
            </div>

            <div className="space-y-1">
              <Label htmlFor="onb-gh">RoleLoop Username (GitHub optional)</Label>
              <Input
                id="onb-gh"
                placeholder="priya_dev (auto-created if empty)"
                value={githubUsername}
                onChange={(e) => setGithubUsername(e.target.value)}
              />
              <p className="text-[11px] text-[var(--ink-3)] font-medium">
                No GitHub account needed — used only for your RoleLoop portfolio link.
              </p>
            </div>

            {needsPassword && (
              <div className="space-y-1 rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3">
                <Label htmlFor="onb-password">
                  RoleLoop Login Password (Optional · Set to also log in with {userEmail || "email"} + password)
                </Label>
                <Input
                  id="onb-password"
                  type="password"
                  autoComplete="off"
                  data-lpignore="true"
                  data-form-type="other"
                  placeholder="Create password (optional)"
                  value={roleloopPassword}
                  onChange={(e) => setRoleloopPassword(e.target.value)}
                />
                <p className="text-[11px] font-semibold text-[var(--ink-2)]">
                  Never enter your personal Gmail password here — set a separate RoleLoop password if you want direct email login alongside Google Sign-In.
                </p>
              </div>
            )}

            {error && (
              <p className="text-xs font-bold text-[var(--danger)]">{error}</p>
            )}

            <Button
              type="submit"
              variant="accent"
              accentColor="blue"
              size="lg"
              disabled={busy}
              className="w-full justify-center whitespace-normal text-center"
            >
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Setting up your squad...
                </>
              ) : joiningMode === "campus" ? (
                <>
                  Join Campus Squad &amp; Enter Workspace
                  <ArrowRight className="h-4 w-4" />
                </>
              ) : (
                <>
                  Save Profile &amp; Choose Plan
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </form>
        </Card>
      </main>
    </div>
  );
}
