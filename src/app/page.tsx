"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Award,
  Building2,
  GitBranch,
  GraduationCap,
  KeyRound,
  Layers,
  Loader2,
  LogOut,
  Plus,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import {
  LaunchExperience,
  type OpenAuthModalOptions,
} from "../components/landing/LaunchExperience";
import { AppShell } from "../components/roleloop/AppShell";
import { PricingPlansSection } from "../components/roleloop/PricingPlansSection";
import { RoleLoopBrand } from "../components/roleloop/RoleLoopLogo";
import { useScreenReady, useScreenTransition } from "../components/roleloop/ScreenLoader";
import { SESSION_AUTH_EVENT } from "../components/roleloop/SessionGuard";
import {
  Button,
  Card,
  Input,
  Label,
  Mark,
  ThemeToggle,
} from "../components/roleloop/ui";
import { getUserPlanStatus } from "../domain/plans";
import { ROLE_CATALOG } from "../domain/roles";
import type { Group, Institution, QualityGateReport, RoleId, User } from "../domain/types";

export default function LobbyPage() {
  const router = useRouter();
  const [groups, setGroups] = useState<Group[]>([]);
  const [demoUsers, setDemoUsers] = useState<User[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [githubOAuthEnabled, setGithubOAuthEnabled] = useState(false);

  useScreenReady(authChecked, "Securing your RoleLoop session...");
  const { triggerScreenLoad } = useScreenTransition();
  const [authBusy, setAuthBusy] = useState<
    | null
    | "send_register_otp"
    | "student_register"
    | "student_login"
    | "institute_login"
    | "institute_apply"
    | "demo_real"
    | "demo_sandbox"
    | "forgot"
    | "nav"
  >(null);

  // Login screen & modal state: Student vs Institute
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [portalMode, setPortalMode] = useState<"student" | "institute">("student");
  const [pricingModalOpen, setPricingModalOpen] = useState(false);
  const [studentAuthTab, setStudentAuthTab] = useState<"register" | "login">("login");
  const [saveStudentLogin, setSaveStudentLogin] = useState(true);
  const [saveInstLogin, setSaveInstLogin] = useState(true);
  const [savedLoginInfo, setSavedLoginInfo] = useState<{
    studentEmail?: string;
    instCode?: string;
    instEmail?: string;
  }>({});

  // Student Register / Login fields
  const [studentName, setStudentName] = useState("");
  const [studentEmail, setStudentEmail] = useState("");
  const [studentOtp, setStudentOtp] = useState("");
  const [studentPassword, setStudentPassword] = useState("");
  const [registerOtpEmail, setRegisterOtpEmail] = useState<string | null>(null);
  const [registerOtpMessage, setRegisterOtpMessage] = useState<string | null>(null);
  const [registerDevPreviewOtp, setRegisterDevPreviewOtp] = useState<string | null>(null);
  const [registerOtpCooldown, setRegisterOtpCooldown] = useState(0);
  const [registerSuccessNotice, setRegisterSuccessNotice] = useState<string | null>(null);
  const [studentGithub, setStudentGithub] = useState("");
  const [studentInstCode, setStudentInstCode] = useState("");
  const [isIndividualLearner, setIsIndividualLearner] = useState(false);
  const [studentDept, setStudentDept] = useState("CSE");
  const [studentGradYear, setStudentGradYear] = useState("2027");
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
  const [forgotOtp, setForgotOtp] = useState("");
  const [forgotNewPass, setForgotNewPass] = useState("");
  const [forgotStage, setForgotStage] = useState<"request" | "otp">("request");
  const [forgotMsg, setForgotMsg] = useState<string | null>(null);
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

  async function loadGroups() {
    try {
      const authRes = await fetch("/api/auth");
      const authJson = (await authRes.json()) as {
        authenticated: boolean;
        type?: "student" | "institute" | "superadmin";
        githubOAuthEnabled?: boolean;
        user?: User;
        institution?: Institution;
      };
      setGithubOAuthEnabled(Boolean(authJson.githubOAuthEnabled));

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
        setCurrentUser(authJson.user);
        localStorage.setItem("roleloop_user", JSON.stringify(authJson.user));

        const [grpRes, dailyRes, toolsRes] = await Promise.all([
          fetch("/api/groups"),
          fetch("/api/daily"),
          fetch("/api/tools/state").catch(() => null),
        ]);
        if (grpRes.ok) {
          const data = (await grpRes.json()) as { groups: Group[]; users: User[] };
          setGroups(data.groups ?? []);
          setDemoUsers(data.users ?? []);
        }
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
        if (dailyRes.ok) {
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
      }
    } catch {
      setCurrentUser(null);
    }
    setAuthChecked(true);
  }

  useEffect(() => {
    if (typeof window !== "undefined") {
      if (window.location.search.includes("login=required")) {
        setLoginRequiredNotice(true);
        setAuthModalOpen(true);
      }
      if (window.location.search.includes("session=expired")) {
        setSessionExpiredNotice(true);
        setAuthModalOpen(true);
      }
      if (window.location.search.includes("mode=register")) {
        setPortalMode("student");
        setStudentAuthTab("register");
        setIsIndividualLearner(true);
        setAuthModalOpen(true);
      }
      if (window.location.search.includes("portal=institute")) {
        setPortalMode("institute");
        setAuthModalOpen(true);
      }
      try {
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
  }, []);

  useEffect(() => {
    if (registerOtpCooldown <= 0) return;
    const t = setTimeout(() => setRegisterOtpCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [registerOtpCooldown]);

  async function handleSendRegisterOtp() {
    if (authBusy) return;
    const cleanEmail = studentEmail.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setAuthError("Please enter a valid email address before clicking Verify.");
      return;
    }
    setAuthError(null);
    setRegisterOtpMessage(null);
    setRegisterDevPreviewOtp(null);
    setAuthBusy("send_register_otp");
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
        ok?: boolean;
        message?: string;
        devPreviewCode?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setAuthError(data.error ?? "Could not send verification code.");
        return;
      }
      setRegisterOtpEmail(cleanEmail.toLowerCase());
      setRegisterOtpMessage(
        data.message ??
          "Verification code sent! Enter the 6-digit code and your password below."
      );
      setRegisterDevPreviewOtp(data.devPreviewCode ?? null);
      setRegisterOtpCooldown(30);
    } catch {
      setAuthError("Network error while sending verification code. Please try again.");
    } finally {
      setAuthBusy(null);
    }
  }

  async function handleStudentRegister(e: React.FormEvent) {
    e.preventDefault();
    if (authBusy) return;
    setAuthError(null);
    const cleanEmail = studentEmail.trim();
    const cleanOtp = studentOtp.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setAuthError(
        "Click Verify next to your email and enter the 6-digit verification code first."
      );
      return;
    }
    setAuthBusy("student_register");
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "register_student",
          name: studentName,
          email: cleanEmail,
          otp: cleanOtp,
          password: studentPassword,
          githubUsername: studentGithub,
          institutionCode: isIndividualLearner ? "OPEN-COHORT" : studentInstCode,
          isIndividualLearner,
          department: studentDept,
          graduationYear: Number(studentGradYear) || 2027,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        registered?: boolean;
        user?: User;
        assignedGroup?: Group;
        assignedRole?: RoleId;
        error?: string;
      };
      if (!res.ok || !data.registered) {
        setAuthError(data.error ?? "Registration failed");
        setAuthBusy(null);
        return;
      }
      if (saveStudentLogin) {
        updateSavedLogin({ studentEmail: cleanEmail });
      }
      setStudentOtp("");
      setStudentPassword("");
      setRegisterOtpEmail(null);
      setRegisterOtpMessage(null);
      setRegisterDevPreviewOtp(null);
      setRegisterOtpCooldown(0);
      if (data.user) {
        localStorage.setItem("roleloop_user", JSON.stringify(data.user));
        localStorage.setItem("roleloop_last_active", String(Date.now()));
        window.dispatchEvent(new Event(SESSION_AUTH_EVENT));
        setCurrentUser(data.user);
        setAuthModalOpen(false);
        setShowDemoOptions(false);
        const st = getUserPlanStatus(data.user);
        if (st.planSelectionPending || st.trialExpired) {
          router.push("/pricing?onboarding=1");
          setAuthBusy(null);
          return;
        }
      }
      setRegisterSuccessNotice(
        `Email verified & account registered for ${cleanEmail}! Log in below with your email and password.`
      );
      setStudentAuthTab("login");
      setAuthBusy(null);
    } catch {
      setAuthError("Network error while creating account. Please try again.");
      setAuthBusy(null);
    }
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

  async function handleStudentLogin(e: React.FormEvent) {
    e.preventDefault();
    if (authBusy) return;
    setAuthError(null);
    setAuthBusy("student_login");
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "login_student",
          email: studentEmail,
          password: studentPassword,
        }),
      });
      const data = (await res.json()) as { user?: User; error?: string };
      if (!res.ok || !data.user) {
        setAuthError(data.error ?? "Login failed");
        setAuthBusy(null);
        return;
      }
      if (saveStudentLogin) {
        updateSavedLogin({ studentEmail: studentEmail.trim() });
      } else {
        clearSavedLogin("student");
      }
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
      setAuthModalOpen(false);
      setShowDemoOptions(false);
      setCurrentUser(data.user);
      setAuthBusy(null);
    } catch {
      setAuthError("Network error while signing in. Please try again.");
      setAuthBusy(null);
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

  async function handleForgotRequest(e: React.FormEvent) {
    e.preventDefault();
    if (authBusy) return;
    setAuthError(null);
    setForgotMsg(null);
    setAuthBusy("forgot");
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "forgot_password_request",
          email: forgotEmail,
          accountType: forgotMode === "institute" ? "institute" : "student",
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        mode?: "email_otp" | "admin_queue";
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setAuthError(data.error ?? "Could not process reset request");
        return;
      }
      setForgotMsg(data.message ?? "Reset request submitted.");
      if (data.mode === "email_otp") {
        setForgotStage("otp");
      }
    } finally {
      setAuthBusy(null);
    }
  }

  async function handleForgotConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (authBusy) return;
    setAuthError(null);
    setForgotMsg(null);
    setAuthBusy("forgot");
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "forgot_password_confirm",
          email: forgotEmail,
          otp: forgotOtp,
          newPassword: forgotNewPass,
          accountType: forgotMode === "institute" ? "institute" : "student",
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setAuthError(data.error ?? "Invalid code or password");
        return;
      }
      setForgotMsg(data.message ?? "Password updated!");
      setForgotMode("none");
      setForgotStage("request");
      setForgotOtp("");
      setForgotNewPass("");
    } finally {
      setAuthBusy(null);
    }
  }

  async function handleDemoStudent(userId: "u-real-demo" | "u-fe-1") {
    if (authBusy) return;
    setAuthError(null);
    if (!demoPassword.trim()) {
      setAuthError("Enter the Demo Password before starting Interactive Demo.");
      return;
    }
    setAuthBusy(userId === "u-real-demo" ? "demo_real" : "demo_sandbox");
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "demo_login", userId, password: demoPassword }),
      });
      const data = (await res.json()) as { user?: User; error?: string };
      if (!res.ok || !data.user) {
        setAuthError(data.error ?? "Demo login failed");
        setAuthBusy(null);
        return;
      }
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
      setAuthModalOpen(false);
      setShowDemoOptions(false);
      setCurrentUser(data.user);
      setAuthBusy(null);
    } catch {
      setAuthError("Could not start demo session. Please retry.");
      setAuthBusy(null);
    }
  }

  function handleSignOut() {
    localStorage.removeItem("roleloop_user");
    localStorage.removeItem("roleloop_last_active");
    window.dispatchEvent(new Event(SESSION_AUTH_EVENT));
    setAuthModalOpen(false);
    setShowDemoOptions(false);
    setCurrentUser(null);
    void fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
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

  function handleOpenAuthModal(opts?: OpenAuthModalOptions) {
    setAuthError(null);
    setRegisterSuccessNotice(null);
    setForgotMode("none");
    if (opts?.portal === "institute") {
      setPortalMode("institute");
      setInstTab(opts.instituteTab ?? "login");
      setShowDemoOptions(false);
    } else {
      setPortalMode("student");
      const nextStudentTab = opts?.studentTab ?? "login";
      setStudentAuthTab(nextStudentTab);
      if (nextStudentTab === "register") {
        setIsIndividualLearner(true);
      }
      setShowDemoOptions(Boolean(opts?.openDemo));
    }
    setAuthModalOpen(true);
  }

  useEffect(() => {
    if (!authModalOpen && !pricingModalOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setAuthModalOpen(false);
        setPricingModalOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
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
      <div className="min-h-dvh bg-[var(--paper)] text-[var(--ink)] flex flex-col">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
        />
        <header className="sticky top-0 z-40 w-full border-b-2 border-[var(--ink)] bg-[var(--surface)] pt-[env(safe-area-inset-top)]">
          <div className="max-w-7xl mx-auto w-full h-[56px] px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2">
            <RoleLoopBrand size={25} />
            <ThemeToggle />
          </div>
        </header>
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-3xl w-full rounded-[var(--r-lg)] border border-[var(--line-mid)] bg-[var(--surface)] p-8 text-center space-y-3">
            <h1 className="display text-3xl sm:text-5xl">
              Real Company Workflow.
              <span className="block text-[var(--ink-3)] mt-1">Zero Toy Clones.</span>
            </h1>
            <p className="text-sm font-medium text-[var(--ink-2)] max-w-xl mx-auto">
              Start from zero and master real software delivery through interactive visual lessons, pull requests, SQL sandboxes, and automated code audits.
            </p>
          </div>
        </main>
      </div>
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
            className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/70 p-3 sm:p-6 overflow-y-auto"
            onClick={(e) => {
              if (e.target === e.currentTarget) setAuthModalOpen(false);
            }}
          >
            <div className="w-full max-w-lg my-auto">
            {/* Auth Card: 2 Options (Student | Institute) */}
            <Card className="p-5 sm:p-7 space-y-5 shadow-[var(--sh-xl)]">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--line-soft)]">
                <RoleLoopBrand size={22} />
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(false)}
                  aria-label="Close sign in dialog"
                  className="btn press !h-8 !w-8 !p-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {sessionExpiredNotice && (
                <Card
                  variant="accent"
                  accentColor="yellow"
                  className="p-3 text-xs font-extrabold"
                >
                  Session Expired — You were automatically logged off after 5 minutes of inactivity. Please sign in again.
                </Card>
              )}
              {loginRequiredNotice && (
                <Card
                  variant="accent"
                  accentColor="coral"
                  className="p-3 text-xs font-extrabold"
                >
                  Authentication Required — Please sign in to access RoleLoop.
                </Card>
              )}
              {/* 2-Option Selector: Student vs Institute */}
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant={portalMode === "student" ? "primary" : "default"}
                  onClick={() => {
                    setPortalMode("student");
                    setAuthError(null);
                  }}
                >
                  <GraduationCap className="h-4 w-4" />
                  Student
                </Button>
                <Button
                  variant={portalMode === "institute" ? "primary" : "default"}
                  onClick={() => {
                    setPortalMode("institute");
                    setAuthError(null);
                  }}
                >
                  <Building2 className="h-4 w-4" />
                  Institute
                </Button>
              </div>

              {portalMode === "student" ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-[var(--line-soft)] pb-3">
                    <h2 className="headline text-xl">
                      {studentAuthTab === "register"
                        ? "Student Registration"
                        : "Student Login"}
                    </h2>
                    <div className="flex gap-1.5">
                      <Button
                        size="sm"
                        variant={
                          studentAuthTab === "register" ? "primary" : "default"
                        }
                        onClick={() => {
                          setStudentAuthTab("register");
                          setAuthError(null);
                          setRegisterSuccessNotice(null);
                        }}
                      >
                        Register
                      </Button>
                      <Button
                        size="sm"
                        variant={
                          studentAuthTab === "login" ? "primary" : "default"
                        }
                        onClick={() => {
                          setStudentAuthTab("login");
                          setAuthError(null);
                        }}
                      >
                        Login
                      </Button>
                    </div>
                  </div>

                  {studentAuthTab === "register" ? (
                    <form onSubmit={handleStudentRegister} className="space-y-3">
                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant={!isIndividualLearner ? "accent" : "default"}
                          accentColor="yellow"
                          onClick={() => setIsIndividualLearner(false)}
                        >
                          College Student (Code)
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant={isIndividualLearner ? "accent" : "default"}
                          accentColor="mint"
                          onClick={() => setIsIndividualLearner(true)}
                        >
                          Individual / Self-Taught
                        </Button>
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="st-name">Student Name</Label>
                        <Input
                          id="st-name"
                          placeholder="e.g., Priya Sharma"
                          value={studentName}
                          onChange={(e) => setStudentName(e.target.value)}
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="st-email">Email</Label>
                        <div className="flex gap-2">
                          <Input
                            id="st-email"
                            type="email"
                            placeholder="priya@vit.ac.in"
                            value={studentEmail}
                            onChange={(e) => {
                              const nextVal = e.target.value;
                              setStudentEmail(nextVal);
                              if (
                                registerOtpEmail &&
                                nextVal.trim().toLowerCase() !== registerOtpEmail
                              ) {
                                setRegisterOtpEmail(null);
                                setRegisterOtpMessage(null);
                                setRegisterDevPreviewOtp(null);
                                setStudentOtp("");
                              }
                            }}
                            className="flex-1"
                            required
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant={
                              registerOtpEmail ===
                              studentEmail.trim().toLowerCase()
                                ? "accent"
                                : "primary"
                            }
                            accentColor="mint"
                            disabled={
                              Boolean(authBusy) || registerOtpCooldown > 0
                            }
                            onClick={() => void handleSendRegisterOtp()}
                            className="shrink-0"
                          >
                            {authBusy === "send_register_otp"
                              ? "Sending..."
                              : registerOtpCooldown > 0
                                ? `Resend (${registerOtpCooldown}s)`
                                : registerOtpEmail ===
                                    studentEmail.trim().toLowerCase()
                                  ? "Resend Code"
                                  : "Verify"}
                          </Button>
                        </div>
                        {registerOtpMessage && (
                          <div className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--mint)] text-[#111] px-2.5 py-2 text-[11px] font-bold space-y-1">
                            <p>{registerOtpMessage}</p>
                            {registerDevPreviewOtp && (
                              <p className="font-mono text-xs">
                                Verification Code:{" "}
                                <span className="underline select-all">
                                  {registerDevPreviewOtp}
                                </span>
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <Label htmlFor="st-otp">Verification Code</Label>
                          <Input
                            id="st-otp"
                            inputMode="numeric"
                            pattern="\d{6}"
                            maxLength={6}
                            placeholder="6-digit email code"
                            value={studentOtp}
                            onChange={(e) =>
                              setStudentOtp(
                                e.target.value.replace(/\D/g, "").slice(0, 6)
                              )
                            }
                            required
                          />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="st-pass">Password</Label>
                          <Input
                            id="st-pass"
                            type="password"
                            minLength={8}
                            placeholder="Min 8 chars (letter + digit)"
                            value={studentPassword}
                            onChange={(e) => setStudentPassword(e.target.value)}
                            required
                          />
                        </div>
                      </div>
                      {!isIndividualLearner && (
                        <div className="space-y-1">
                          <Label htmlFor="st-code">Institution Code</Label>
                          <Input
                            id="st-code"
                            placeholder="Code given by your college (e.g. VIT-2026)"
                            value={studentInstCode}
                            onChange={(e) => setStudentInstCode(e.target.value)}
                            required={!isIndividualLearner}
                          />
                        </div>
                      )}
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <Label htmlFor="st-dept">Department / Track</Label>
                          <select
                            id="st-dept"
                            value={studentDept}
                            onChange={(e) => setStudentDept(e.target.value)}
                            className="w-full h-10 rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--field)] px-3 text-xs font-bold"
                          >
                            {["CSE", "IT", "AIML", "ECE", "BCA / MCA", "Self-Taught"].map(
                              (d) => (
                                <option key={d} value={d}>
                                  {d}
                                </option>
                              )
                            )}
                          </select>
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="st-year">Graduation Year</Label>
                          <select
                            id="st-year"
                            value={studentGradYear}
                            onChange={(e) => setStudentGradYear(e.target.value)}
                            className="w-full h-10 rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--field)] px-3 text-xs font-bold"
                          >
                            {["2025", "2026", "2027", "2028", "2029"].map((y) => (
                              <option key={y} value={y}>
                                {y}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <p className="text-[11px] font-semibold text-[var(--ink-2)] rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-2.5 py-1.5">
                        {Number(studentGradYear) <= 2027
                          ? "3rd/4th Year Placement Mode: Unlocks optional 5-Q Diagnostic Skip to Intermediate (Project 11) or Advanced (Project 41) inside Workspace."
                          : "1st/2nd Year Foundation Mode: Calm, clutter-free guided progression starting at Project 1 (Easy)."}
                      </p>
                      <div className="space-y-1">
                        <Label htmlFor="st-gh">GitHub Username (Optional)</Label>
                        <Input
                          id="st-gh"
                          placeholder="priya_dev"
                          value={studentGithub}
                          onChange={(e) => setStudentGithub(e.target.value)}
                        />
                      </div>
                      {authError && (
                        <p className="text-xs font-bold text-[var(--danger)]">
                          {authError}
                        </p>
                      )}
                      <Button
                        type="submit"
                        variant="accent"
                        accentColor="blue"
                        size="lg"
                        disabled={Boolean(authBusy)}
                        className="w-full"
                      >
                        {authBusy === "student_register" ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Verifying &amp; Creating Account...
                          </>
                        ) : (
                          <>
                            Verify &amp; Register Account
                            <ArrowRight className="h-4 w-4" />
                          </>
                        )}
                      </Button>
                      <p className="text-[11px] font-bold text-[var(--ink-3)] text-center pt-1">
                        Don&apos;t use AI to copy answers—if you cheat here,
                        you&apos;re cheating yourself in real interviews.
                      </p>
                    </form>
                  ) : (
                    <form onSubmit={handleStudentLogin} className="space-y-3">
                      {registerSuccessNotice && (
                        <Card
                          variant="accent"
                          accentColor="mint"
                          className="p-2.5 text-xs font-extrabold text-[#111]"
                        >
                          {registerSuccessNotice}
                        </Card>
                      )}
                      {savedLoginInfo.studentEmail && (
                        <div className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--paper-2)] px-3 py-2 flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold truncate">
                            Saved Login: {savedLoginInfo.studentEmail}
                          </span>
                          <div className="flex gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => setStudentEmail(savedLoginInfo.studentEmail ?? "")}
                              className="font-extrabold text-[var(--accent)] underline"
                            >
                              Use
                            </button>
                            <button
                              type="button"
                              onClick={() => clearSavedLogin("student")}
                              className="font-bold text-[var(--ink-3)] underline"
                            >
                              Forget
                            </button>
                          </div>
                        </div>
                      )}
                      <div className="space-y-1">
                        <Label htmlFor="login-email">Registered Student Email</Label>
                        <Input
                          id="login-email"
                          type="email"
                          placeholder="aarav@student.edu"
                          value={studentEmail}
                          onChange={(e) => setStudentEmail(e.target.value)}
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <Label htmlFor="login-pass">Password</Label>
                          <button
                            type="button"
                            onClick={() => {
                              setForgotMode(forgotMode === "student" ? "none" : "student");
                              setForgotEmail(studentEmail);
                              setForgotStage("request");
                              setForgotMsg(null);
                              setAuthError(null);
                            }}
                            className="text-[11px] font-bold text-[var(--accent)] underline"
                          >
                            Forgot password?
                          </button>
                        </div>
                        <Input
                          id="login-pass"
                          type="password"
                          placeholder="Enter password"
                          value={studentPassword}
                          onChange={(e) => setStudentPassword(e.target.value)}
                          required
                        />
                      </div>
                      <label className="flex items-center gap-2 text-xs font-semibold text-[var(--ink-2)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={saveStudentLogin}
                          onChange={(e) => setSaveStudentLogin(e.target.checked)}
                        />
                        Saved Login (remember email/username only)
                      </label>
                      {authError && (
                        <p className="text-xs font-bold text-[var(--danger)]">
                          {authError}
                        </p>
                      )}
                      <Button
                        type="submit"
                        variant="accent"
                        accentColor="blue"
                        size="lg"
                        disabled={Boolean(authBusy)}
                        className="w-full"
                      >
                        {authBusy === "student_login" ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Signing In Securely...
                          </>
                        ) : (
                          <>
                            Login as Student
                            <ArrowRight className="h-4 w-4" />
                          </>
                        )}
                      </Button>
                    </form>
                  )}

                  {githubOAuthEnabled && (
                    <div className="pt-2">
                      <a
                        href="/api/auth/github"
                        onClick={() => triggerScreenLoad("Connecting to GitHub OAuth...")}
                        className="btn press w-full justify-center text-xs bg-[var(--surface)]"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        Continue with GitHub (OAuth)
                      </a>
                    </div>
                  )}

                  <div className="pt-3 border-t border-[var(--line-soft)] space-y-2">
                    <button
                      type="button"
                      onClick={() => setShowDemoOptions((v) => !v)}
                      className="text-xs font-bold text-[var(--ink-2)] underline"
                    >
                      {showDemoOptions
                        ? "Hide Product Demo Preview"
                        : "Evaluator / College Preview? Try Interactive Demo →"}
                    </button>
                    {showDemoOptions && (
                      <div className="space-y-2 pt-1">
                        <div className="space-y-1">
                          <Label htmlFor="demo-access-password">Demo Password</Label>
                          <Input
                            id="demo-access-password"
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
                          onClick={() => void handleDemoStudent("u-real-demo")}
                          className="w-full"
                        >
                          {authBusy === "demo_real" ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              Starting Demo 1...
                            </>
                          ) : (
                            "Demo 1: Real Student (Strict 14-Role Rotation)"
                          )}
                        </Button>
                        <Button
                          size="sm"
                          disabled={Boolean(authBusy)}
                          onClick={() => void handleDemoStudent("u-fe-1")}
                          className="w-full"
                        >
                          {authBusy === "demo_sandbox" ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              Starting Demo 2...
                            </>
                          ) : (
                            "Demo 2: Full Sandbox Tester (All Roles + Next Day)"
                          )}
                        </Button>
                        <p className="text-[10px] font-medium text-[var(--ink-3)]">
                          Demo Student previews only—all registered Students &amp; Institutions require verified password + encrypted session auth.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex gap-2 border-b border-[var(--line-soft)] pb-3">
                    <Button
                      size="sm"
                      variant={instTab === "login" ? "primary" : "default"}
                      onClick={() => {
                        setInstTab("login");
                        setAuthError(null);
                        setApplySuccess(null);
                      }}
                      className="flex-1"
                    >
                      Sign In
                    </Button>
                    <Button
                      size="sm"
                      variant={instTab === "apply" ? "primary" : "default"}
                      onClick={() => {
                        setInstTab("apply");
                        setAuthError(null);
                        setApplySuccess(null);
                      }}
                      className="flex-1"
                    >
                      Apply for Campus Pilot
                    </Button>
                  </div>

                  {instTab === "login" ? (
                    <form onSubmit={handleInstituteLogin} className="space-y-3">
                      {savedLoginInfo.instEmail && (
                        <div className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--paper-2)] px-3 py-2 flex items-center justify-between gap-2 text-xs">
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
                              setForgotMode(forgotMode === "institute" ? "none" : "institute");
                              setForgotEmail(instEmail);
                              setForgotStage("request");
                              setForgotMsg(null);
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
                        size="lg"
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
                        size="lg"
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
                </div>
              )}
              {forgotMode !== "none" && (
                <Card variant="flat" className="p-4 bg-[var(--paper-2)] space-y-3">
                  <div className="flex items-center justify-between">
                    <Label>
                      Reset {forgotMode === "institute" ? "Institute" : "Student"} Password
                    </Label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotMode("none");
                        setForgotMsg(null);
                      }}
                      className="text-[11px] font-bold underline"
                    >
                      Close
                    </button>
                  </div>
                  {forgotStage === "request" ? (
                    <form onSubmit={handleForgotRequest} className="space-y-2.5">
                      <Input
                        type="email"
                        placeholder="Enter your registered email"
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        required
                      />
                      <Button type="submit" size="sm" variant="primary" disabled={Boolean(authBusy)} className="w-full">
                        {authBusy === "forgot" ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Sending Password Reset...
                          </>
                        ) : (
                          "Send Password Reset"
                        )}
                      </Button>
                    </form>
                  ) : (
                    <form onSubmit={handleForgotConfirm} className="space-y-2.5">
                      <Input
                        placeholder="6-digit reset code from email"
                        value={forgotOtp}
                        onChange={(e) => setForgotOtp(e.target.value)}
                        required
                      />
                      <Input
                        type="password"
                        minLength={8}
                        placeholder="New password (8+ chars, letter + number)"
                        value={forgotNewPass}
                        onChange={(e) => setForgotNewPass(e.target.value)}
                        required
                      />
                      <Button type="submit" size="sm" variant="primary" disabled={Boolean(authBusy)} className="w-full">
                        {authBusy === "forgot" ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Updating Password...
                          </>
                        ) : (
                          "Verify Code & Update Password"
                        )}
                      </Button>
                    </form>
                  )}
                  {forgotMsg && (
                    <p className="text-xs font-bold text-[var(--ink)]">{forgotMsg}</p>
                  )}
                </Card>
              )}

              <div className="pt-3 border-t border-[var(--line-soft)] flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[var(--ink-3)]">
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
              className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/70 p-3 sm:p-6 overflow-y-auto"
              onClick={(e) => {
                if (e.target === e.currentTarget) setPricingModalOpen(false);
              }}
            >
              <div className="w-full max-w-5xl rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--paper)] p-4 sm:p-6 shadow-[var(--sh-xl)] space-y-4 my-auto">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--line-soft)]">
                  <div className="flex items-center gap-2">
                    <Mark color="yellow">Plans &amp; Billing</Mark>
                    <span className="text-xs font-bold text-[var(--ink-2)]">
                      RoleLoop Plans
                    </span>
                  </div>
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
                    setIsIndividualLearner(true);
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

  return (
    <AppShell
      groupName={
        assignedInfo?.group.name ??
        activeDailyRole?.projectDisplayName ??
        "Squad Alpha · ShopFast"
      }
      activeRoleLabel={assignedRoleDef ? `${assignedRoleDef.name} (Assigned)` : undefined}
      activeRoleColor={assignedRoleDef?.color}
      portfolioUsername={currentUser.githubUsername}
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
      <div className="w-full space-y-4">
        {/* Tier 1: Page Heading & Primary Workspace CTA */}
        <div className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] border-l-[6px] bg-[var(--surface)] px-4 py-3.5 shadow-[var(--sh-sm)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
            </div>
            <h1 className="headline text-2xl sm:text-3xl">
              {showSquadSwitcher
                ? "Your Squad & Projects"
                : `Welcome back, ${currentUser.name.split(" ")[0]}`}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link href="/workspace" className="btn btn-primary press text-xs">
              Open My Role Workspace
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </Link>
          </div>
        </div>

        {/* Tier 2: Muted Sub-Navigation & Real-Time Tool Strip */}
        <div className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-3.5 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/workspace?tab=roadmap" className="btn press !h-8 text-xs">
              <Layers className="h-3.5 w-3.5" />
              100 Real-World Projects
            </Link>
            <Link href={`/portfolio/${currentUser.githubUsername}`} className="btn press !h-8 text-xs">
              <Award className="h-3.5 w-3.5" />
              Verified Portfolio
            </Link>
            <Link href="/flow" className="btn press !h-8 text-xs">
              <GitBranch className="h-3.5 w-3.5" />
              14-Role Pipeline
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-bold text-[var(--ink-2)]">
            <Link href="/tools?tool=jira" className="hover:text-[var(--ink)] underline">Jira</Link>
            <Link href="/tools?tool=github" className="hover:text-[var(--ink)] underline">GitHub PRs</Link>
            <Link href="/tools?tool=db" className="hover:text-[var(--ink)] underline">SQL Studio</Link>
            <Link href="/tools?tool=postman" className="hover:text-[var(--ink)] underline">API Tester</Link>
          </div>
        </div>

        {/* Tier 3: High-Contrast Crisp Content Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-4 shadow-[var(--sh-sm)] flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label>Today&apos;s Task</Label>
                <span className="font-mono text-[10px] font-bold text-[var(--ink-3)] whitespace-nowrap">
                  Day {lobbyStats?.currentCalendarDay ?? 1}/14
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
              <Link href="/workspace" className="font-extrabold underline text-[var(--ink)]">
                Open Task &rarr;
              </Link>
            </div>
          </div>

          <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-4 shadow-[var(--sh-sm)] flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label>Code Audit &amp; CI Gate</Label>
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
              </div>
              <p className="font-extrabold text-sm">
                {lobbyStats?.qualityReport && lobbyStats.qualityReport.coveragePct > 0
                  ? `Security ${lobbyStats.qualityReport.securityGrade} · ${lobbyStats.qualityReport.coveragePct}% Tested`
                  : "Run code & tests to verify quality"}
              </p>
              <p className="text-xs text-[var(--ink-2)]">
                {lobbyStats?.qualityReport?.issues.length
                  ? `${lobbyStats.qualityReport.issues.length} item(s) to fix`
                  : "Jira (Demo), GitHub PRs, SQL & CI checks."}
              </p>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-[var(--line-soft)] text-xs">
              <Link href="/tools" className="font-bold underline text-[var(--ink-2)]">
                Tools
              </Link>
              <Link href="/workspace?tab=quality" className="font-extrabold underline text-[var(--ink)]">
                Open Audit Gate &rarr;
              </Link>
            </div>
          </div>

          <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-4 shadow-[var(--sh-sm)] flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label>Visual Learning &amp; Prep</Label>
                <span className="font-mono text-[10px] font-bold text-[var(--ink-3)] whitespace-nowrap">
                  12 Tracks
                </span>
              </div>
              <p className="font-extrabold text-sm">
                Zero-to-Advanced Guides &amp; Exams
              </p>
              <p className="text-xs text-[var(--ink-2)]">
                414 interactive lessons, browser playground, 120 interview Qs &amp; 40 timed exams.
              </p>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-[var(--line-soft)] text-xs">
              <Link href="/playground" className="font-bold underline text-[var(--ink-2)]">
                Playground
              </Link>
              <Link href="/learn" className="font-extrabold underline text-[var(--ink)]">
                Visual Hub &rarr;
              </Link>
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
                      Collaborate inside real Jira tickets, GitHub PR reviews, live SQL sandboxes &amp; automated Quality Gates.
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
                      <p className="text-[11px] text-[var(--ink-2)]">BA specs, Jira rules &amp; Figma layouts</p>
                    </div>
                    <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--canvas)] p-2.5">
                      <p className="font-extrabold">2. Build &amp; PRs</p>
                      <p className="text-[11px] text-[var(--ink-2)]">Code solution, GitHub diffs &amp; API tests</p>
                    </div>
                    <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--canvas)] p-2.5">
                      <p className="font-extrabold">3. Quality &amp; QA</p>
                      <p className="text-[11px] text-[var(--ink-2)]">Security scans, edge cases &amp; Playwright</p>
                    </div>
                    <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--canvas)] p-2.5">
                      <p className="font-extrabold">4. Live Proof</p>
                      <p className="text-[11px] text-[var(--ink-2)]">Sentry checks &amp; recruiter-ready portfolio</p>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Link href="/flow" className="btn press !h-8 text-xs">
                    Explore Delivery Flow &rarr;
                  </Link>
                  <Link href="/tools" className="btn press !h-8 text-xs">
                    Open Company Tools
                  </Link>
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
                <Label htmlFor="repo-url">Starter GitHub Repo</Label>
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
                  <Mark color="blue" className="!text-[10px]">
                    {lobbyStats?.rolesCoveredCount ?? 1}/14 Roles Covered
                  </Mark>
                </div>
                <p className="text-xs sm:text-sm text-[var(--ink-2)] leading-relaxed">
                  {lobbyStats?.coreLearning ??
                    "Execute real engineering tickets step by step across Jira, GitHub PRs, SQL Studio, and Code Audit & CI checks."}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
                  <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-2.5">
                    <p className="font-extrabold">1. Plan &amp; Spec</p>
                    <p className="text-[11px] text-[var(--ink-2)]">Jira &amp; Figma Demo</p>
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
                <Link href="/workspace?tab=roadmap" className="btn press !h-8 text-xs">
                  100-Project Roadmap
                </Link>
                <Link href="/flow" className="btn press !h-8 text-xs">
                  Inspect Delivery Flow &rarr;
                </Link>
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
                  <Link href="/tools?tool=jira" className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--canvas)] p-2.5 hover:border-[var(--ink)] no-underline">
                    <span className="font-mono text-[10px] uppercase text-[var(--ink-3)] block">Jira (Demo)</span>
                    <span className="font-extrabold text-[var(--ink)]">{lobbyStats?.jiraCol ?? "IN PROGRESS"}</span>
                  </Link>
                  <Link href="/tools?tool=github" className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--canvas)] p-2.5 hover:border-[var(--ink)] no-underline">
                    <span className="font-mono text-[10px] uppercase text-[var(--ink-3)] block">GitHub PRs</span>
                    <span className="font-extrabold text-[var(--ink)]">{lobbyStats?.prStatus ?? "In Review"}</span>
                  </Link>
                  <Link href="/tools?tool=db" className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--canvas)] p-2.5 hover:border-[var(--ink)] no-underline">
                    <span className="font-mono text-[10px] uppercase text-[var(--ink-3)] block">SQL Studio</span>
                    <span className="font-extrabold text-[var(--ink)]">{lobbyStats?.sqlCount ?? 0} Queries</span>
                  </Link>
                  <Link href={`/portfolio/${currentUser.githubUsername}`} className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--canvas)] p-2.5 hover:border-[var(--ink)] no-underline">
                    <span className="font-mono text-[10px] uppercase text-[var(--ink-3)] block">Verified Progress</span>
                    <span className="font-extrabold text-[var(--ink)]">
                      {lobbyStats?.completedCount ?? 0}/{lobbyStats?.totalWorkingDays ?? 10} Done
                    </span>
                  </Link>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-1 border-t border-[var(--line-soft)]">
                <Link href="/tools" className="btn press !h-8 text-xs flex-1 justify-center">
                  Company Tools Lab
                </Link>
                <Link href="/learn" className="btn press !h-8 text-xs flex-1 justify-center">
                  12 Visual Tracks
                </Link>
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
                Rotate across 14 real IT jobs — one project &amp; sprint at a time
              </h2>
              <p className="text-xs text-[var(--ink-2)] leading-relaxed">
                Practice inside Jira, GitHub PRs, SQL Studio, Figma &amp; Sentry, verify solutions with real tests, and build recruiter proof automatically.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/flow" className="btn press !h-8 text-xs">
                <GitBranch className="h-3.5 w-3.5" />
                See All 14 Roles
              </Link>
              <Link href="/workspace" className="btn btn-primary press !h-8 text-xs">
                Open My Role Workspace
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="md:col-span-4 rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-4 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <Label>Plan &amp; Billing</Label>
              <p className="font-extrabold text-sm">
                {getUserPlanStatus(currentUser).badgeLabel}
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
}
