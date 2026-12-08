"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Award,
  Building2,
  GitBranch,
  GraduationCap,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  LogOut,
  Palette,
  Plus,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import {
  LaunchExperience,
  type OpenAuthModalOptions,
} from "../components/landing/LaunchExperience";
import { ResetPasswordCard } from "../components/auth/ResetPasswordCard";
import { StudentAuthCard } from "../components/auth/StudentAuthCard";
import { AppShell } from "../components/roleloop/AppShell";
import { MandatoryPlanOverlay } from "../components/roleloop/MandatoryPlanOverlay";
import { PlainEnglishHeaderButton } from "../components/roleloop/PlainEnglishDictionary";
import { PricingPlansSection } from "../components/roleloop/PricingPlansSection";
import { RoleLoopBrand } from "../components/roleloop/RoleLoopLogo";
import { useScreenReady, useScreenTransition } from "../components/roleloop/ScreenLoader";
import { SESSION_AUTH_EVENT, SESSION_INVALIDATED_EVENT } from "../components/roleloop/SessionGuard";
import {
  Button,
  Card,
  Input,
  Label,
  Mark,
  ThemeToggle,
} from "../components/roleloop/ui";
import { getUserPlanStatus, type UserPlanStatus } from "../domain/plans";
import { ROLE_CATALOG } from "../domain/roles";
import type { Group, Institution, QualityGateReport, RoleId, User } from "../domain/types";

function LobbyPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const loginParam = searchParams.get("login");
  const sessionParam = searchParams.get("session");
  const [groups, setGroups] = useState<Group[]>([]);
  const [demoUsers, setDemoUsers] = useState<User[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [githubOAuthEnabled, setGithubOAuthEnabled] = useState(false);
  const [googleOAuthEnabled, setGoogleOAuthEnabled] = useState(false);

  useScreenReady(authChecked, "Securing your RoleLoop session...");
  const { triggerScreenLoad } = useScreenTransition();
  const [authBusy, setAuthBusy] = useState<
    | null
    | "institute_login"
    | "institute_apply"
    | "demo"
    | "nav"
  >(null);

  // Login screen & modal state: Student vs Institute
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [portalMode, setPortalMode] = useState<"student" | "institute">("student");
  const [pricingModalOpen, setPricingModalOpen] = useState(false);
  const [studentAuthTab, setStudentAuthTab] = useState<"register" | "login">("login");
  const [saveInstLogin, setSaveInstLogin] = useState(false);
  const [lobbyTheme, setLobbyTheme] = useState<"blueprint" | "emerald" | "cobalt" | "sunset">("blueprint");
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [pendingPlanCtx, setPendingPlanCtx] = useState<{
    planStatus: UserPlanStatus;
    razorpayConfigured?: boolean;
  } | null>(null);
  const [savedLoginInfo, setSavedLoginInfo] = useState<{
    studentEmail?: string;
    instCode?: string;
    instEmail?: string;
  }>({});

  // Student email / Demo preview fields
  const [studentEmail, setStudentEmail] = useState("");
  const [showDemoOptions, setShowDemoOptions] = useState(false);
  const [demoPassword, setDemoPassword] = useState("");

  // Institute Login / Campus Pilot Application fields
  const [instTab, setInstTab] = useState<"login" | "apply">("login");
  const [instCode, setInstCode] = useState("");
  const [instEmail, setInstEmail] = useState("");
  const [instPassword, setInstPassword] = useState("");
  const [applyCollegeName, setApplyCollegeName] = useState("");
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

  // Lobby state
  const [assignedInfo, setAssignedInfo] = useState<{
    group: Group;
    roleId: RoleId;
  } | null>(null);
  const [activeDailyRole, setActiveDailyRole] = useState<{
    roleId: RoleId;
    roleName: string;
    roleColor: "yellow" | "lavender" | "orange" | "blue" | "mint" | "pink" | "coral" | "cyan" | "acid";
    projectDisplayName: string;
    canChooseRole: boolean;
  } | null>(null);
  const [lobbyStats, setLobbyStats] = useState<{
    projectNumber: number;
    sprintNumber: number;
    coreLearning?: string;
    rolesCoveredCount: number;
    currentCalendarDay: number;
    completedCount: number;
    totalWorkingDays: number;
    todayTitle: string;
    todayDone: boolean;
    missedCount: number;
    jiraCol: string;
    prStatus: string;
    sqlCount: number;
    sentryResolved: boolean;
    qualityReport: QualityGateReport | null;
  } | null>(null);
  const [startTab, setStartTab] = useState<"open" | "invite" | "create">("open");
  const [inviteCode, setInviteCode] = useState("VIT-SQ1");
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [groupName, setGroupName] = useState("");
  const [repoUrl, setRepoUrl] = useState(
    "https://github.com/roleloop-templates/shopfast-starter"
  );
  const [isOpenTeam, setIsOpenTeam] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadGroups = useCallback(async () => {
    try {
      let hasCachedStudent = false;
      try {
        const cachedRaw = localStorage.getItem("roleloop_user");
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw) as { userType?: string };
          hasCachedStudent = cached?.userType === "student";
        }
      } catch {
        hasCachedStudent = false;
      }

      const authPromise = fetch("/api/auth", { cache: "no-store" });
      const speculativeBundlePromise = hasCachedStudent
        ? Promise.all([
            fetch("/api/pricing", { cache: "no-store" }).catch(() => null),
            fetch("/api/groups", { cache: "no-store" }).catch(() => null),
            fetch("/api/daily", { cache: "no-store" }).catch(() => null),
            fetch("/api/tools/state", { cache: "no-store" }).catch(() => null),
          ])
        : null;

      const authRes = await authPromise;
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

      if (!authJson.authenticated) {
        localStorage.removeItem("roleloop_user");
        localStorage.removeItem("roleloop_institute");
        setCurrentUser(null);
        setAuthChecked(true);
        return;
      }

      if (authJson.type === "institute" && authJson.institution) {
        localStorage.setItem(
          "roleloop_institute",
          JSON.stringify(authJson.institution)
        );
        router.replace("/institute");
        return;
      }

      if (authJson.type === "student" && authJson.user) {
        localStorage.setItem("roleloop_user", JSON.stringify(authJson.user));
        if (authJson.user.profileCompleted === false) {
          router.replace("/onboarding");
          return;
        }
        const [pricingRes, grpRes, dailyRes, toolsRes] = await (speculativeBundlePromise ??
          Promise.all([
            fetch("/api/pricing", { cache: "no-store" }).catch(() => null),
            fetch("/api/groups", { cache: "no-store" }).catch(() => null),
            fetch("/api/daily", { cache: "no-store" }).catch(() => null),
            fetch("/api/tools/state", { cache: "no-store" }).catch(() => null),
          ]));
        const pricingJson =
          pricingRes && pricingRes.ok
            ? ((await pricingRes.json()) as {
                planStatus?: UserPlanStatus;
                razorpayConfigured?: boolean;
              })
            : null;
        const studentPlan = pricingJson?.planStatus ?? getUserPlanStatus(authJson.user);
        setPendingPlanCtx({
          planStatus: studentPlan,
          razorpayConfigured: pricingJson?.razorpayConfigured ?? true,
        });

        let toolSnap: {
          jiraCol?: string;
          prApproved?: boolean;
          prMerged?: boolean;
          sqlStatements?: string[];
          sentryResolved?: boolean;
        } = {};
        if (toolsRes && toolsRes.ok) {
          const tJson = (await toolsRes.json()) as { workspace?: typeof toolSnap };
          toolSnap = tJson.workspace ?? {};
        }

        if (grpRes && grpRes.ok) {
          const data = (await grpRes.json()) as { groups: Group[]; users: User[] };
          setGroups(data.groups ?? []);
          setDemoUsers(data.users ?? []);
        }

        if (dailyRes && dailyRes.ok) {
          const d = (await dailyRes.json()) as {
            progress?: {
              roleId: RoleId;
              projectNumber?: number;
              sprintNumber?: number;
            };
            roleDef?: {
              name: string;
              color:
                | "yellow"
                | "lavender"
                | "orange"
                | "blue"
                | "mint"
                | "pink"
                | "coral"
                | "cyan"
                | "acid";
            };
            projectTrack?: { displayName: string; coreLearning?: string };
            canChooseRole?: boolean;
            rolesCoveredCount?: number;
            latestQualityReport?: QualityGateReport | null;
            dailyState?: {
              currentCalendarDay: number;
              completedTasks?: Array<{ id: string }>;
              totalWorkingDays?: number;
              missedTasks?: Array<{ id: string }>;
              todayTask?: { title: string; status: string } | null;
              isTodayWeekend?: boolean;
            };
          };
          if (d.progress?.roleId && d.roleDef) {
            setActiveDailyRole({
              roleId: d.progress.roleId,
              roleName: d.roleDef.name,
              roleColor: d.roleDef.color,
              projectDisplayName:
                d.projectTrack?.displayName ?? "Squad Alpha · ShopFast",
              canChooseRole: Boolean(d.canChooseRole),
            });
            setLobbyStats({
              projectNumber: d.progress.projectNumber ?? 1,
              sprintNumber: d.progress.sprintNumber ?? 1,
              coreLearning: d.projectTrack?.coreLearning,
              rolesCoveredCount: d.rolesCoveredCount ?? 1,
              currentCalendarDay: d.dailyState?.currentCalendarDay ?? 1,
              completedCount: d.dailyState?.completedTasks?.length ?? 0,
              totalWorkingDays: d.dailyState?.totalWorkingDays ?? 10,
              todayTitle: d.dailyState?.isTodayWeekend
                ? "Weekend Off · Optional Past Catch-Up"
                : d.dailyState?.todayTask?.title ?? "Ready for Sprint Execution",
              todayDone: d.dailyState?.todayTask?.status === "completed",
              missedCount: d.dailyState?.missedTasks?.length ?? 0,
              jiraCol: (toolSnap.jiraCol ?? "in_progress").replace(/_/g, " ").toUpperCase(),
              prStatus: toolSnap.prMerged
                ? "Merged ✓"
                : toolSnap.prApproved
                  ? "Approved ✓"
                  : "In Review",
              sqlCount: toolSnap.sqlStatements?.length ?? 0,
              sentryResolved: Boolean(toolSnap.sentryResolved),
              qualityReport: d.latestQualityReport ?? null,
            });
          }
        }
        // Commit user + authChecked together AFTER parallel Lobby data lands (zero 3-5s empty-state flash)
        setCurrentUser(authJson.user);
      }
    } catch {
      setCurrentUser(null);
    }
    setAuthChecked(true);
  }, [router]);

  useEffect(() => {
    if (loginParam === "required" || sessionParam === "expired") {
      try {
        localStorage.removeItem("roleloop_user");
        localStorage.removeItem("roleloop_institute");
      } catch {
        // ignore storage errors
      }
      setCurrentUser(null);
      setAuthChecked(true);
      if (sessionParam === "expired") {
        setSessionExpiredNotice(true);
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
      setCurrentUser(null);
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
        const savedLobbyTheme = localStorage.getItem("roleloop_lobby_theme");
        if (
          savedLobbyTheme === "blueprint" ||
          savedLobbyTheme === "emerald" ||
          savedLobbyTheme === "cobalt" ||
          savedLobbyTheme === "sunset"
        ) {
          setLobbyTheme(savedLobbyTheme);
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
    void loadGroups();
  }, [loadGroups]);

  async function handleStudentAuthComplete(
    user: User,
    redirectTo?: string,
    rememberEmail?: string
  ) {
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
    router.refresh();
    if (redirectTo) {
      router.push(redirectTo);
      return;
    }
    await loadGroups();
    setAuthModalOpen(false);
    setShowDemoOptions(false);
    setCurrentUser(user);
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

  async function handleDemoStudent() {
    if (authBusy) return;
    setAuthError(null);
    if (!demoPassword.trim()) {
      setAuthError("Enter the Demo Password before starting Interactive Demo.");
      return;
    }
    const enteredPassword = demoPassword;
    setAuthBusy("demo");
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ action: "demo_login", password: enteredPassword }),
      });
      const data = (await res.json()) as { user?: User; error?: string };
      if (!res.ok || !data.user) {
        setAuthError(data.error ?? "Demo login failed");
        setDemoPassword("");
        setAuthBusy(null);
        return;
      }
      setDemoPassword("");
      localStorage.setItem("roleloop_user", JSON.stringify(data.user));
      localStorage.setItem("roleloop_last_active", String(Date.now()));
      window.dispatchEvent(new Event(SESSION_AUTH_EVENT));
      if (typeof window !== "undefined" && window.location.search.includes("login=")) {
        window.history.replaceState(null, "", "/");
      }
      const loginPlan = getUserPlanStatus(data.user);
      if (loginPlan.planSelectionPending || loginPlan.trialExpired) {
        router.push("/pricing?onboarding=1");
        setAuthBusy(null);
        return;
      }
      await loadGroups();
      router.refresh();
      setAuthModalOpen(false);
      setShowDemoOptions(false);
      setCurrentUser(data.user);
      setAuthBusy(null);
    } catch {
      setAuthError("Could not start demo session. Please retry.");
      setDemoPassword("");
      setAuthBusy(null);
    }
  }

  async function handleSignOut() {
    setDemoPassword("");
    localStorage.removeItem("roleloop_user");
    localStorage.removeItem("roleloop_last_active");
    window.dispatchEvent(new Event(SESSION_AUTH_EVENT));
    try {
      await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ action: "logout" }),
      });
    } catch {
      // ignore network error while logging out
    }
    setAuthModalOpen(false);
    setShowDemoOptions(false);
    setCurrentUser(null);
    router.refresh();
  }

  async function handleJoinByInvite(e: React.FormEvent) {
    e.preventDefault();
    setInviteError(null);
    const res = await fetch("/api/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "join_by_invite", inviteCode }),
    });
    const data = (await res.json()) as { group?: Group; error?: string };
    if (!res.ok || !data.group) {
      setInviteError(data.error ?? "Invalid invite code");
      return;
    }
    router.push(`/groups/${data.group.id}/roles`);
  }

  async function handleCreateGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!groupName.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          name: groupName.trim(),
          mentorId: currentUser?.id ?? "mentor-1",
          institutionId: currentUser?.institutionId ?? "inst-vit",
          githubRepoUrl: repoUrl.trim(),
          isOpenTeam,
        }),
      });
      if (!res.ok) {
        const body = (await res.json()) as { error?: string };
        throw new Error(body.error ?? "Failed to create group");
      }
      setGroupName("");
      await loadGroups();
      setStartTab("open");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create group");
    } finally {
      setCreating(false);
    }
  }

  function closeAuthModal() {
    setAuthModalOpen(false);
    setShowDemoOptions(false);
    setDemoPassword("");
    setAuthError(null);
  }

  function handleOpenAuthModal(opts?: OpenAuthModalOptions) {
    setAuthError(null);
    setForgotMode("none");
    setDemoPassword("");
    if (opts?.portal === "institute") {
      setPortalMode("institute");
      setInstTab(opts.instituteTab ?? "login");
      setShowDemoOptions(false);
    } else {
      setPortalMode("student");
      const nextStudentTab = opts?.studentTab ?? "login";
      setStudentAuthTab(nextStudentTab);
      setShowDemoOptions(Boolean(opts?.openDemo));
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
    name: "RoleLoop",
    alternateName: ["roleloop.in", "RoleLoop Visual Learning Hub"],
    url: "https://www.roleloop.in/",
  };

  if (!authChecked) {
    return (
      <>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
        />
        <main className="min-h-dvh bg-[var(--paper)] text-[var(--ink)]" aria-busy="true" />
      </>
    );
  }

  // First Screen: Full Launch Experience + Clean Auth & Pricing Dialogs
  if (!currentUser) {
    return (
      <>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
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
            role="dialog"
            aria-modal="true"
            aria-label="RoleLoop Account Access"
            className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--ink)]/45 backdrop-blur-md p-2.5 sm:p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) closeAuthModal();
            }}
          >
            <div className="w-full max-w-lg max-h-[calc(100dvh-1.25rem)] overflow-y-auto rounded-[var(--r-lg)]">
            {/* Auth Card: Aligned Student | Institute Portals */}
            <Card className="p-4 sm:p-5 space-y-3 shadow-[var(--sh-xl)]">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--line-soft)]">
                <RoleLoopBrand size={20} />
                <button
                  type="button"
                  onClick={closeAuthModal}
                  aria-label="Close sign in dialog"
                  className="btn press !h-7 !w-7 !p-0"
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

                      <div className="pt-2 border-t border-[var(--line-soft)] space-y-2">
                        <button
                          type="button"
                          onClick={() => {
                            setDemoPassword("");
                            setShowDemoOptions((v) => !v);
                          }}
                          className="text-xs font-bold text-[var(--ink-2)] underline"
                        >
                          {showDemoOptions
                            ? "Hide Evaluator Demo"
                            : "Evaluator / Admin Demo →"}
                        </button>
                        {showDemoOptions && (
                          <div className="space-y-1.5 pt-1">
                            <div className="space-y-1">
                              <Label htmlFor="demo-access-password">Demo Password</Label>
                              <Input
                                id="demo-access-password"
                                name="roleloop_demo_access_code"
                                autoComplete="new-password"
                                type="password"
                                placeholder="Enter demo password"
                                value={demoPassword}
                                onChange={(e) => setDemoPassword(e.target.value)}
                              />
                            </div>
                            <Button
                              size="sm"
                              variant="accent"
                              accentColor="acid"
                              disabled={Boolean(authBusy)}
                              onClick={() => void handleDemoStudent()}
                              className="w-full"
                            >
                              {authBusy === "demo" ? (
                                <>
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  Starting Interactive Demo...
                                </>
                              ) : (
                                "Launch Interactive Demo (All 14 Roles + Next Day)"
                              )}
                            </Button>
                          </div>
                        )}
                      </div>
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
                        className={`px-2.5 py-1 text-xs font-extrabold rounded-[calc(var(--r-sm)-3px)] transition-colors ${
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
                        className={`px-2.5 py-1 text-xs font-extrabold rounded-[calc(var(--r-sm)-3px)] transition-colors ${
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
                          placeholder="e.g., Anna University"
                          value={applyCollegeName}
                          onChange={(e) => setApplyCollegeName(e.target.value)}
                          required
                        />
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
                            placeholder="+91 98765 43210"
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
                            minLength={8}
                            placeholder="Min 8 chars (letter + digit)"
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
              role="dialog"
              aria-modal="true"
              aria-label="RoleLoop Pricing Plans"
              className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--ink)]/45 backdrop-blur-md p-2.5 sm:p-4"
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
                    type="button"
                    onClick={() => setPricingModalOpen(false)}
                    aria-label="Close pricing popup"
                    className="btn press !h-8 !w-8 !p-0"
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

  const openTeams = groups.filter((g) => g.isOpenTeam);
  const collegeTeams = groups.filter((g) => !g.isOpenTeam);
  const hasAssignedRole = Boolean(assignedInfo || activeDailyRole);
  const showSquadSwitcher =
    Boolean(currentUser.isSandboxTester) ||
    Boolean(activeDailyRole?.canChooseRole) ||
    !hasAssignedRole;
  const assignedRoleDef = assignedInfo
    ? ROLE_CATALOG[assignedInfo.roleId]
    : activeDailyRole
      ? ROLE_CATALOG[activeDailyRole.roleId]
      : null;

  const lobbyPlan = pendingPlanCtx?.planStatus ?? getUserPlanStatus(currentUser);
  const lobbyProLocked = !lobbyPlan.hasProAccess;
  const lobbyThemeOptions = [
    { id: "blueprint" as const, label: "Blueprint", swatch: "#3554f5" },
    { id: "emerald" as const, label: "Emerald", swatch: "#12804a" },
    { id: "cobalt" as const, label: "Cobalt", swatch: "#2645e8" },
    { id: "sunset" as const, label: "Sunset", swatch: "#d95d24" },
  ];

  function selectLobbyTheme(nextTheme: "blueprint" | "emerald" | "cobalt" | "sunset") {
    setLobbyTheme(nextTheme);
    try {
      localStorage.setItem("roleloop_lobby_theme", nextTheme);
    } catch {
      // ignore storage error
    }
  }

  const lobbyView = (
    <AppShell
      groupName={
        assignedInfo?.group.name ??
        activeDailyRole?.projectDisplayName ??
        "Squad Alpha · ShopFast"
      }
      activeRoleLabel={assignedRoleDef ? `${assignedRoleDef.name} (Assigned)` : undefined}
      activeRoleColor={assignedRoleDef?.color}
      portfolioUsername={currentUser.githubUsername}
      currentUser={currentUser}
      headerRight={
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <Mark color="mint" className="hidden sm:inline-flex !text-[11px] !py-1 !px-2.5">
            <UserCheck className="h-3 w-3 shrink-0" />@{currentUser.githubUsername}
          </Mark>
          <Button size="sm" onClick={handleSignOut} className="!h-8 sm:!h-9 !px-2 sm:!px-2.5">
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden md:inline">Sign Out</span>
          </Button>
        </div>
      }
    >
      <div
        data-lobby-theme={lobbyTheme}
        className="lobby-themed-stage w-full space-y-4"
      >
        {/* Tier 1: Page Heading, Lobby-Only Theme Switcher & Primary Workspace CTA */}
        <div className="lobby-hero-card rounded-[var(--r-lg)] border-2 border-[var(--ink)] border-l-[6px] bg-[var(--surface)] px-4 py-3.5 shadow-[var(--sh-sm)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono font-bold text-[var(--ink-2)]">
                {currentUser.name} · {currentUser.college}
              </span>
              {assignedRoleDef && (
                <Mark color={assignedRoleDef.color} className="!text-[10px]">
                  {assignedRoleDef.name}
                </Mark>
              )}
              <Mark color={lobbyProLocked ? "yellow" : "acid"} className="!text-[10px]">
                {lobbyPlan.badgeLabel}
              </Mark>
            </div>
            <h1 className="headline text-2xl sm:text-3xl">
              {showSquadSwitcher
                ? "Your Squad & Projects"
                : `Welcome back, ${currentUser.name.split(" ")[0]}`}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <PlainEnglishHeaderButton />

            <div className="relative">
              <button
                type="button"
                onClick={() => setThemeMenuOpen((v) => !v)}
                aria-expanded={themeMenuOpen}
                aria-label="Lobby visual themes"
                className="btn press !h-8 !px-2.5 text-xs whitespace-nowrap"
              >
                <Palette className="h-3.5 w-3.5 text-[var(--ink-3)]" />
                <span>Theme</span>
              </button>
              {themeMenuOpen && (
                <div className="absolute right-0 top-full mt-1.5 z-40 w-44 rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] p-1.5 shadow-[var(--sh-lg)] space-y-1">
                  {lobbyThemeOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        selectLobbyTheme(opt.id);
                        setThemeMenuOpen(false);
                      }}
                      aria-pressed={lobbyTheme === opt.id}
                      className={`w-full flex items-center gap-2 rounded-[var(--r-sm)] px-2.5 py-1.5 text-xs font-extrabold text-left transition-colors ${
                        lobbyTheme === opt.id
                          ? "bg-[var(--ink)] text-[var(--surface)]"
                          : "text-[var(--ink)] hover:bg-[var(--paper-2)]"
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-black/30 shrink-0"
                        style={{ backgroundColor: opt.swatch }}
                      />
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <Link href="/workspace" prefetch={false} className="btn btn-primary press text-xs">
              {lobbyProLocked ? "Open Project 1 (Days 1–5)" : "Open My Role Workspace"}
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </Link>
          </div>
        </div>

        {/* One Clear Beginner Day-1 Guide + Clean Single Upgrade Strip */}
        <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3.5 shadow-[var(--sh-sm)] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Mark color="yellow">Start Here (Day 1)</Mark>
              <span className="text-xs sm:text-sm font-extrabold text-[var(--ink)]">
                1. Visual Lesson &rarr; 2. Practice &rarr; 3. Solve Day 1
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={lobbyProLocked ? "/portfolio/priya_strict" : `/portfolio/${currentUser.githubUsername}`}
                prefetch={false}
                className="btn press !h-8 text-xs"
              >
                <Award className="h-3.5 w-3.5" />
                {lobbyProLocked ? "Preview Sample Portfolio" : "Verified Portfolio"}
              </Link>
              {lobbyProLocked && (
                <Link href="/pricing?upgrade=pro" className="btn btn-primary press !h-8 text-xs">
                  <Lock className="h-3.5 w-3.5" />
                  Unlock All 100 Projects (₹199/mo)
                </Link>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <Link
              href="/learn"
              prefetch={false}
              className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--paper-2)] px-3 py-2 font-extrabold text-[var(--ink)] hover:bg-[var(--yellow)]/40 no-underline flex items-center justify-between gap-2"
            >
              <span>1. Watch Visual Lesson 1 (Free)</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </Link>
            <Link
              href="/playground"
              prefetch={false}
              className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--paper-2)] px-3 py-2 font-extrabold text-[var(--ink)] hover:bg-[var(--yellow)]/40 no-underline flex items-center justify-between gap-2"
            >
              <span>2. Run 5-Line Practice Code</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </Link>
            <Link
              href="/workspace"
              prefetch={false}
              className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--paper-2)] px-3 py-2 font-extrabold text-[var(--ink)] hover:bg-[var(--yellow)]/40 no-underline flex items-center justify-between gap-2"
            >
              <span>3. Solve Day 1 Task</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </Link>
          </div>
        </div>

        {/* Tier 3: High-Contrast Crisp Content Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-4 shadow-[var(--sh-sm)] flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label>Today&apos;s Task</Label>
                <span className="font-mono text-[10px] font-bold text-[var(--ink-3)] whitespace-nowrap">
                  {lobbyProLocked ? "Days 1–5 Active" : `Day ${lobbyStats?.currentCalendarDay ?? 1}/14`}
                </span>
              </div>
              <p className="font-extrabold text-sm">
                Project {lobbyStats?.projectNumber ?? 1}/100 · Sprint {lobbyStats?.sprintNumber ?? 1}/5
              </p>
              <p className="text-xs text-[var(--ink-2)] line-clamp-2">
                {lobbyStats?.todayTitle ?? "Open your workspace to inspect today's ticket."}
              </p>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-[var(--line-soft)] text-xs">
              <span className="font-mono text-[11px] text-[var(--ink-3)]">
                {lobbyStats?.completedCount ?? 0}/{lobbyStats?.totalWorkingDays ?? 10} done
              </span>
              <Link href="/workspace" prefetch={false} className="font-extrabold underline text-[var(--ink)]">
                Open Task &rarr;
              </Link>
            </div>
          </div>

          <div className={`rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-4 shadow-[var(--sh-sm)] flex flex-col justify-between gap-3 ${lobbyProLocked ? "opacity-90" : ""}`}>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label>Code Audit &amp; CI Gate</Label>
                {lobbyProLocked ? (
                  <Mark color="yellow" className="!text-[10px] whitespace-nowrap">
                    <Lock className="h-3 w-3 mr-1 inline" />Pro Only
                  </Mark>
                ) : (
                  <Mark
                    color={
                      lobbyStats?.qualityReport?.status === "Failed"
                        ? "coral"
                        : lobbyStats?.qualityReport?.status === "Passed"
                          ? "acid"
                          : "surface"
                    }
                    className="!text-[10px] whitespace-nowrap"
                  >
                    {lobbyStats?.qualityReport ? lobbyStats.qualityReport.status : "Pending Review"}
                  </Mark>
                )}
              </div>
              <p className="font-extrabold text-sm">
                {lobbyProLocked
                  ? "Locked in 5-Day Starter Plan"
                  : lobbyStats?.qualityReport && lobbyStats.qualityReport.coveragePct > 0
                    ? `Security ${lobbyStats.qualityReport.securityGrade} · ${lobbyStats.qualityReport.coveragePct}% Tested`
                    : "Run code & tests to verify quality"}
              </p>
              <p className="text-xs text-[var(--ink-2)]">
                {lobbyProLocked
                  ? "Upgrade to Pro to unlock Sprint Board, PR Gate, SQL Studio & automated quality audits."
                  : lobbyStats?.qualityReport?.issues.length
                    ? `${lobbyStats.qualityReport.issues.length} item(s) to fix`
                    : "Sprint Board, PR Gate, SQL & CI checks."}
              </p>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-[var(--line-soft)] text-xs">
              {lobbyPlan.canUseCompanyTools ? (
                <>
                  <Link href="/tools" prefetch={false} className="font-bold underline text-[var(--ink-2)]">
                    Tools
                  </Link>
                  <Link href="/workspace?tab=quality" prefetch={false} className="font-extrabold underline text-[var(--ink)]">
                    Open Audit Gate &rarr;
                  </Link>
                </>
              ) : (
                <>
                  <span className="font-mono text-[10px] text-[var(--ink-3)] flex items-center gap-1">
                    <Lock className="h-3 w-3" /> Pro Feature
                  </span>
                  <Link href="/pricing?upgrade=pro" className="font-extrabold underline text-[var(--accent)]">
                    Unlock Pro &rarr;
                  </Link>
                </>
              )}
            </div>
          </div>

          <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-4 shadow-[var(--sh-sm)] flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label>Visual Learning &amp; Prep</Label>
                <span className="font-mono text-[10px] font-bold text-[var(--ink-3)] whitespace-nowrap">
                  {lobbyProLocked ? "Browser IDE Free" : "12 Tracks"}
                </span>
              </div>
              <p className="font-extrabold text-sm">
                {lobbyProLocked
                  ? "5 Free Browser Consoles Unlocked"
                  : "Zero-to-Advanced Guides & Exams"}
              </p>
              <p className="text-xs text-[var(--ink-2)]">
                {lobbyProLocked
                  ? "Practice Java, Python, JS/TS, SQL & HTML in Playground. Visual Hub & 40 Exams unlock in Pro."
                  : "414 interactive lessons, browser playground, 120 interview Qs & 40 timed exams."}
              </p>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-[var(--line-soft)] text-xs">
              <Link href="/playground" prefetch={false} className="font-extrabold underline text-[var(--ink)]">
                Open Browser IDE &rarr;
              </Link>
              {lobbyPlan.canUseVisualHub || lobbyPlan.canUseStarterVisualTrack ? (
                <Link href="/learn" prefetch={false} className="font-extrabold underline text-[var(--ink)]">
                  {lobbyPlan.canUseVisualHub ? "Visual Hub →" : "Track 1 Free →"}
                </Link>
              ) : (
                <Link href="/pricing?upgrade=pro" className="font-bold underline text-[var(--ink-3)] inline-flex items-center gap-1">
                  <Lock className="h-3 w-3" />
                  Visual Hub (Pro)
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Auto-Assigned Squad Banner (after Student Registration) */}
        {assignedInfo && (
          <Card variant="accent" accentColor="acid" className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <Label>Auto-Assigned Squad &amp; Unique Project (7–8 Members)</Label>
              <h2 className="headline text-xl">
                {assignedInfo.group.name} · Role:{" "}
                {ROLE_CATALOG[assignedInfo.roleId].name}
              </h2>
              <p className="text-xs text-[var(--ink-2)]">
                Repo: {assignedInfo.group.githubRepoUrl}
              </p>
            </div>
            <Link
              href={`/groups/${assignedInfo.group.id}/workspace?role=${assignedInfo.roleId}`}
              className="btn btn-primary press shrink-0"
            >
              Start My Sprint
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Card>
        )}

        {/* Only show Squad/Role Switcher for unassigned users or Sandbox Testers */}
        {showSquadSwitcher && (
          <Card className="p-5 lg:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--line-soft)]">
            <div>
              <Label>Get Started</Label>
              <h2 className="headline text-xl mt-0.5">
                Choose How to Join a Squad
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant={startTab === "open" ? "primary" : "default"}
                onClick={() => setStartTab("open")}
              >
                <Users className="h-3.5 w-3.5" />
                Open Teams ({openTeams.length})
              </Button>
              <Button
                size="sm"
                variant={startTab === "invite" ? "primary" : "default"}
                onClick={() => setStartTab("invite")}
              >
                <KeyRound className="h-3.5 w-3.5" />
                College Invite
              </Button>
              <Button
                size="sm"
                variant={startTab === "create" ? "primary" : "default"}
                onClick={() => setStartTab("create")}
              >
                <Plus className="h-3.5 w-3.5" />
                Create Squad
              </Button>
            </div>
          </div>

          {startTab === "open" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              <div className="lg:col-span-6 space-y-3">
                {openTeams.map((g) => (
                  <div
                    key={g.id}
                    className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <Mark color="acid">Open Seats</Mark>
                      <span className="label text-[10px]">
                        Phase {g.currentPhase} · Sprint {g.currentSprint}
                      </span>
                    </div>
                    <h3 className="text-base font-extrabold">{g.name}</h3>
                    <p className="text-xs text-[var(--ink-2)]">
                      Collaborate inside Sprint Board tickets, PR reviews, live SQL sandboxes &amp; automated Quality Gates.
                    </p>
                    <div className="flex gap-2">
                      <Link
                        href={`/groups/${g.id}/roles`}
                        className="btn btn-primary press flex-1 text-xs"
                      >
                        Pick Role &amp; Join
                      </Link>
                      <Link
                        href={`/groups/${g.id}/workspace`}
                        className="btn press flex-1 text-xs"
                      >
                        Preview Board
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
              <div className="lg:col-span-6 rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-4 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <Label>Real-Time Workplace Simulation</Label>
                  <h3 className="text-base font-extrabold">
                    Your 14-Role Delivery Environment
                  </h3>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--canvas)] p-2.5">
                      <p className="font-extrabold">1. Plan &amp; Design</p>
                      <p className="text-[11px] text-[var(--ink-2)]">BA specs, Sprint rules &amp; UI specs</p>
                    </div>
                    <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--canvas)] p-2.5">
                      <p className="font-extrabold">2. Build &amp; PRs</p>
                      <p className="text-[11px] text-[var(--ink-2)]">Code solution, PR diffs &amp; API tests</p>
                    </div>
                    <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--canvas)] p-2.5">
                      <p className="font-extrabold">3. Quality &amp; QA</p>
                      <p className="text-[11px] text-[var(--ink-2)]">Security scans, edge cases &amp; E2E</p>
                    </div>
                    <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--canvas)] p-2.5">
                      <p className="font-extrabold">4. Live Proof</p>
                      <p className="text-[11px] text-[var(--ink-2)]">Error checks &amp; recruiter-ready portfolio</p>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {lobbyProLocked ? (
                    <Link href="/pricing?upgrade=pro" className="btn press !h-8 text-xs">
                      <Lock className="h-3.5 w-3.5" />
                      Unlock Flow &amp; Tools (Pro)
                    </Link>
                  ) : (
                    <>
                      <Link href="/flow" className="btn press !h-8 text-xs">
                        Explore Delivery Flow &rarr;
                      </Link>
                      <Link href="/tools" className="btn press !h-8 text-xs">
                        Open Company Tools
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {startTab === "invite" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              <form onSubmit={handleJoinByInvite} className="space-y-3">
                <Label htmlFor="invite-input">Instructor Invite Code</Label>
                <div className="flex gap-2">
                  <Input
                    id="invite-input"
                    placeholder="e.g., ALPHA-2026"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value)}
                    required
                  />
                  <Button type="submit" variant="accent" accentColor="blue">
                    Join
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
                {inviteError && (
                  <p className="text-xs font-bold text-[var(--danger)]">
                    {inviteError}
                  </p>
                )}
              </form>

              <div className="space-y-2">
                <Label>Active College Squads</Label>
                {collegeTeams.map((g) => (
                  <Card
                    key={g.id}
                    variant="flat"
                    className="p-3 flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-sm font-extrabold">{g.name}</p>
                      <span className="label text-[10px]">
                        Code: {g.inviteCode}
                      </span>
                    </div>
                    <Link
                      href={`/groups/${g.id}/roles`}
                      className="btn press !h-8 text-xs"
                    >
                      Enter
                    </Link>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {startTab === "create" && (
            <form
              onSubmit={handleCreateGroup}
              className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end"
            >
              <div className="space-y-1">
                <Label htmlFor="squad-name">Squad Name</Label>
                <Input
                  id="squad-name"
                  placeholder="e.g., CSE 2027 · Squad Gamma"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="repo-url">Starter Repository URL</Label>
                <Input
                  id="repo-url"
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  required
                />
              </div>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isOpenTeam}
                    onChange={(e) => setIsOpenTeam(e.target.checked)}
                  />
                  Open Team
                </label>
                <Button
                  type="submit"
                  variant="accent"
                  accentColor="acid"
                  disabled={creating}
                  className="flex-1"
                >
                  <Plus className="h-4 w-4" />
                  {creating ? "Creating..." : "Create"}
                </Button>
              </div>
              {error && (
                <p className="text-xs font-bold text-[var(--danger)] md:col-span-3">
                  {error}
                </p>
              )}
            </form>
          )}
        </Card>
        )}

        {/* Active Sprint & Live Tool Board for Assigned Students (Zero Dead Whitespace) */}
        {!showSquadSwitcher && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <Card className="lg:col-span-7 p-4 sm:p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label>Active Project Scope &amp; Pipeline</Label>
                  <Mark color={lobbyProLocked ? "yellow" : "blue"} className="!text-[10px]">
                    {lobbyProLocked
                      ? "Free Starter · Project 1 (Days 1–5)"
                      : `${lobbyStats?.rolesCoveredCount ?? 1}/14 Roles Covered`}
                  </Mark>
                </div>
                <p className="text-xs sm:text-sm text-[var(--ink-2)] leading-relaxed">
                  {lobbyStats?.coreLearning ??
                    "Execute real engineering tickets step by step across Sprint Board, PR Gate, SQL Studio, and Code Audit & CI checks."}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
                  <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-2.5">
                    <p className="font-extrabold">1. Plan &amp; Spec</p>
                    <p className="text-[11px] text-[var(--ink-2)]">Sprint &amp; UI Specs</p>
                  </div>
                  <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-2.5">
                    <p className="font-extrabold">2. Build &amp; PRs</p>
                    <p className="text-[11px] text-[var(--ink-2)]">Code, SQL &amp; APIs</p>
                  </div>
                  <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-2.5">
                    <p className="font-extrabold">3. Code Audit</p>
                    <p className="text-[11px] text-[var(--ink-2)]">Security &amp; CI Gate</p>
                  </div>
                  <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-2.5">
                    <p className="font-extrabold">4. Ship Proof</p>
                    <p className="text-[11px] text-[var(--ink-2)]">Verified Portfolio</p>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[var(--line-soft)]">
                {lobbyProLocked ? (
                  <>
                    <Link href="/workspace" className="btn btn-primary press !h-8 text-xs">
                      Continue Project 1 &rarr;
                    </Link>
                    <Link href="/pricing?upgrade=pro" className="btn press !h-8 text-xs">
                      <Lock className="h-3.5 w-3.5" />
                      Unlock All 100 Projects (Pro)
                    </Link>
                  </>
                ) : (
                  <>
                    <Link href="/workspace?tab=roadmap" prefetch={false} className="btn press !h-8 text-xs">
                      100-Project Roadmap
                    </Link>
                    <Link href="/flow" prefetch={false} className="btn press !h-8 text-xs">
                      Inspect Delivery Flow &rarr;
                    </Link>
                  </>
                )}
              </div>
            </Card>

            <Card variant="flat" className="lg:col-span-5 p-4 sm:p-5 flex flex-col justify-between gap-4 bg-[var(--paper-2)]">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <Label>Workplace Live Sync</Label>
                  <span className="font-mono text-[10px] font-bold text-[var(--ink-3)]">
                    Sprint {lobbyStats?.sprintNumber ?? 1}/5
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <Link
                    href={lobbyProLocked ? "/pricing?upgrade=pro" : "/tools?tool=jira"}
                    className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--canvas)] p-2.5 hover:border-[var(--ink)] no-underline"
                  >
                    <span className="font-mono text-[10px] uppercase text-[var(--ink-3)] flex items-center justify-between">
                      Sprint Board
                      {lobbyProLocked && <Lock className="h-3 w-3" />}
                    </span>
                    <span className="font-extrabold text-[var(--ink)]">
                      {lobbyProLocked ? "Pro Only" : lobbyStats?.jiraCol ?? "IN PROGRESS"}
                    </span>
                  </Link>
                  <Link
                    href={lobbyProLocked ? "/pricing?upgrade=pro" : "/tools?tool=github"}
                    className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--canvas)] p-2.5 hover:border-[var(--ink)] no-underline"
                  >
                    <span className="font-mono text-[10px] uppercase text-[var(--ink-3)] flex items-center justify-between">
                      PR Gate
                      {lobbyProLocked && <Lock className="h-3 w-3" />}
                    </span>
                    <span className="font-extrabold text-[var(--ink)]">
                      {lobbyProLocked ? "Pro Only" : lobbyStats?.prStatus ?? "In Review"}
                    </span>
                  </Link>
                  <Link
                    href={lobbyProLocked ? "/pricing?upgrade=pro" : "/tools?tool=db"}
                    className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--canvas)] p-2.5 hover:border-[var(--ink)] no-underline"
                  >
                    <span className="font-mono text-[10px] uppercase text-[var(--ink-3)] flex items-center justify-between">
                      SQL Studio
                      {lobbyProLocked && <Lock className="h-3 w-3" />}
                    </span>
                    <span className="font-extrabold text-[var(--ink)]">
                      {lobbyProLocked ? "Pro Only" : `${lobbyStats?.sqlCount ?? 0} Queries`}
                    </span>
                  </Link>
                  <Link
                    href={lobbyProLocked ? "/pricing?upgrade=pro" : `/portfolio/${currentUser.githubUsername}`}
                    className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--canvas)] p-2.5 hover:border-[var(--ink)] no-underline"
                  >
                    <span className="font-mono text-[10px] uppercase text-[var(--ink-3)] flex items-center justify-between">
                      Verified Progress
                      {lobbyProLocked && <Lock className="h-3 w-3" />}
                    </span>
                    <span className="font-extrabold text-[var(--ink)]">
                      {lobbyProLocked
                        ? "Pro Only"
                        : `${lobbyStats?.completedCount ?? 0}/${lobbyStats?.totalWorkingDays ?? 10} Done`}
                    </span>
                  </Link>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-1 border-t border-[var(--line-soft)]">
                {lobbyProLocked ? (
                  <>
                    <Link href="/playground" className="btn press !h-8 text-xs flex-1 justify-center">
                      Free Browser IDE
                    </Link>
                    <Link href="/pricing?upgrade=pro" className="btn btn-primary press !h-8 text-xs flex-1 justify-center">
                      <Lock className="h-3.5 w-3.5" />
                      Unlock Pro Suite
                    </Link>
                  </>
                ) : (
                  <>
                    <Link href="/tools" prefetch={false} className="btn press !h-8 text-xs flex-1 justify-center">
                      Company Tools Lab
                    </Link>
                    <Link href="/learn" prefetch={false} className="btn press !h-8 text-xs flex-1 justify-center">
                      12 Visual Tracks
                    </Link>
                  </>
                )}
              </div>
            </Card>
          </div>
        )}

        {/* Balanced Team Overview Footer Card */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
          <div className="md:col-span-8 rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--canvas)] p-4 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <Label>How Your Simulated Company Works</Label>
              <h2 className="headline text-lg sm:text-xl">
                {lobbyProLocked
                  ? "Start with Project 1 · Upgrade anytime for all 14 IT roles"
                  : "Rotate across 14 real IT jobs — one project & sprint at a time"}
              </h2>
              <p className="text-xs text-[var(--ink-2)] leading-relaxed">
                Practice inside Sprint Board, PR Gate, SQL Studio, UI Specs &amp; Error Monitor, verify solutions with real tests, and build recruiter proof automatically.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {lobbyProLocked ? (
                <Link href="/pricing?upgrade=pro" className="btn press !h-8 text-xs">
                  <Lock className="h-3.5 w-3.5" />
                  Unlock All 14 Roles
                </Link>
              ) : (
                <Link href="/flow" prefetch={false} className="btn press !h-8 text-xs">
                  <GitBranch className="h-3.5 w-3.5" />
                  See All 14 Roles
                </Link>
              )}
              <Link href="/workspace" prefetch={false} className="btn btn-primary press !h-8 text-xs">
                Open My Role Workspace
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="md:col-span-4 rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-4 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <Label>Plan &amp; Billing</Label>
              <p className="font-extrabold text-sm">
                {lobbyPlan.badgeLabel}
              </p>
              <p className="text-xs text-[var(--ink-2)]">
                Manage your trial, upgrade to RoleLoop Pro, or check active limits.
              </p>
            </div>
            <Link href="/pricing" className="btn press !h-8 text-xs justify-center">
              Manage Plan &amp; Billing &rarr;
            </Link>
          </div>
        </div>
      </div>
    </AppShell>
  );

  if (lobbyPlan.planSelectionPending || lobbyPlan.trialExpired) {
    return (
      <MandatoryPlanOverlay
        user={currentUser}
        planStatus={lobbyPlan}
        razorpayConfigured={pendingPlanCtx?.razorpayConfigured ?? true}
        backgroundContent={lobbyView}
      />
    );
  }

  return lobbyView;
}

export default function LobbyPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[var(--paper)]" aria-hidden="true" />}>
      <LobbyPageContent />
    </Suspense>
  );
}
