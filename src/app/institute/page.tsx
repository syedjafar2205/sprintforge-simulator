"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Building2,
  Download,
  FileText,
  Filter,
  FolderKanban,
  KeyRound,
  LayoutDashboard,
  Link2,
  LogOut,
  MessageSquarePlus,
  Search,
  ShieldCheck,
  Trophy,
  Upload,
  Users,
} from "lucide-react";
import { BackButton } from "../../components/roleloop/BackButton";
import { RoleLoopBrand } from "../../components/roleloop/RoleLoopLogo";
import { clearAllClientSessionData } from "../../lib/client-logout-cleanup";
import { useScreenReady } from "../../components/roleloop/ScreenLoader";
import { Button, Card, Input, Label, Mark, ThemeToggle } from "../../components/roleloop/ui";
import {
  buildCohortSkillHeatmap,
  buildHeatmapCsv,
  type SkillHeatmapBand,
} from "../../domain/institute-heatmap";
import {
  buildCampusLeaderboard,
  buildDepartmentComparison,
  buildIntegritySummary,
} from "../../domain/institute-command-center";
import {
  AcademicIntegrityCenterPanel,
  CampusLeaderboardPanel,
  DepartmentComparisonPanel,
  PlacementShortlistPanel,
  WeeklyTargetAndNudgePanel,
} from "../../components/institute/InstituteCommandCenterPanels";
import { InstituteNaacReportModal } from "../../components/institute/InstituteNaacReportModal";
import { InstituteProfileCard } from "../../components/institute/InstituteProfileCard";
import { getProgramSpec, type CollegeProgramType } from "../../domain/college-programs";
import { ROLE_CATALOG } from "../../domain/roles";
import type { Group, Institution, InterviewRequest, RoleId, Sprint, User } from "../../domain/types";

interface InstituteProject {
  group: Group;
  activeSprint?: Sprint;
  totalStories: number;
  totalSubtasks: number;
  doneSubtasks: number;
  memberCount: number;
}

interface InstituteStudentRow {
  user: User;
  projectNumber: number;
  sprintNumber: number;
  roleId: RoleId;
  roleName: string;
  rolesCovered: number;
  completedTasksCount: number;
  missedCount: number;
  status: "active" | "at_risk" | "specialized";
  mentorNote?: string;
}

interface DuplicateAlert {
  id: string;
  studentAName: string;
  studentAGithub: string;
  studentBName: string;
  studentBGithub: string;
  taskTitle: string;
  similarityPct: number;
  excerpt: string;
}

interface PasteRiskAlert {
  id: string;
  studentName: string;
  githubUsername: string;
  taskTitle: string;
  pasteRatioPct: number;
  runCount: number;
}

interface InstitutePayload {
  institution: Institution;
  projects: InstituteProject[];
  students: User[];
  studentRows: InstituteStudentRow[];
  duplicateAlerts?: DuplicateAlert[];
  pasteRiskAlerts?: PasteRiskAlert[];
  pagination: {
    page: number;
    limit: number;
    totalPages: number;
    totalFiltered: number;
  };
  analytics: {
    totalStudents: number;
    activeCount: number;
    atRiskCount: number;
    interviewReadyCount: number;
    avgRolesCovered: number;
  };
}

export default function InstituteDashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<InstitutePayload | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [institutionId, setInstitutionId] = useState("inst-vit");

  useScreenReady(Boolean(data || loadError), "Loading Institute Placement Hub...");

  // Search, Filters & Pagination (handles 1,000+ students cleanly)
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "at_risk" | "specialized">("all");
  const [page, setPage] = useState(1);

  // Bulk CSV Import
  const [showImport, setShowImport] = useState(false);
  const [csvText, setCsvText] = useState(
    "name,email\nAsha Nair,asha.nair@vit.ac.in\nKarthik Rao,karthik.rao@vit.ac.in"
  );
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Faculty Note & Student Password Reset state
  const [noteTargetId, setNoteTargetId] = useState<string | null>(null);
  const [noteText, setNoteText] = useState("");
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [resetPasswordText, setResetPasswordText] = useState("");
  const [resetFeedback, setResetFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [copiedRecruiterLink, setCopiedRecruiterLink] = useState(false);
  const [interviewRequests, setInterviewRequests] = useState<InterviewRequest[]>([]);
  const [examReason, setExamReason] = useState("University Semester Exams");
  const [cohortStudentRows, setCohortStudentRows] = useState<InstituteStudentRow[]>([]);
  const [activeTab, setActiveTab] = useState<
    "overview" | "shortlist" | "departments" | "leaderboard" | "integrity"
  >("overview");
  const [naacReportOpen, setNaacReportOpen] = useState(false);

  async function handleSaveInstitutionProfile(patch: {
    programType: CollegeProgramType;
    offeredCourses: string[];
    contactName: string;
    contactPhone: string;
    designation: string;
    affiliation: string;
    city: string;
  }) {
    setBusy(true);
    try {
      const res = await fetch("/api/institute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_profile",
          institutionId,
          ...patch,
        }),
      });
      if (res.ok) {
        setCsvText(getProgramSpec(patch.programType).sampleCsvRows);
        await loadDashboard(institutionId);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handlePublishWeeklyTarget(payload: {
    title: string;
    description: string;
    dueDate: string;
    minTasksGoal: number;
  }) {
    setBusy(true);
    try {
      const res = await fetch("/api/institute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "set_weekly_target",
          institutionId,
          ...payload,
        }),
      });
      if (res.ok) {
        await loadDashboard(institutionId);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleClearWeeklyTarget() {
    setBusy(true);
    try {
      const res = await fetch("/api/institute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "set_weekly_target",
          institutionId,
          clearTarget: true,
        }),
      });
      if (res.ok) {
        await loadDashboard(institutionId);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleNudgeAtRisk(message: string): Promise<number> {
    setBusy(true);
    try {
      const res = await fetch("/api/institute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "nudge_at_risk",
          institutionId,
          message,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as { nudgedCount?: number };
        return json.nudgedCount ?? 0;
      }
      return 0;
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleExamPause(nextPaused: boolean) {
    setBusy(true);
    try {
      const res = await fetch("/api/institute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_exam_holiday",
          institutionId,
          paused: nextPaused,
          reason: examReason,
        }),
      });
      if (res.ok) {
        await loadDashboard(institutionId);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleResetStudentPassword(studentId: string) {
    if (!resetPasswordText.trim()) return;
    setBusy(true);
    setResetFeedback(null);
    try {
      const res = await fetch("/api/institute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reset_student_password",
          institutionId,
          studentId,
          newPassword: resetPasswordText.trim(),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setResetFeedback({ ok: false, msg: json.error ?? "Password reset failed" });
      } else {
        setResetFeedback({ ok: true, msg: "Student password updated cleanly." });
        setResetTargetId(null);
        setResetPasswordText("");
      }
    } catch {
      setResetFeedback({ ok: false, msg: "Network error while resetting password." });
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateInterviewStatus(
    requestId: string,
    status: InterviewRequest["status"]
  ) {
    const res = await fetch("/api/recruiter", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestId, status }),
    });
    if (res.ok) {
      setInterviewRequests((prev) =>
        prev.map((r) => (r.id === requestId ? { ...r, status } : r))
      );
    }
  }

  function handleCopyRecruiterLink() {
    if (!data?.institution.code) return;
    const url = `${window.location.origin}/recruiter/${data.institution.code}`;
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(url);
    }
    setCopiedRecruiterLink(true);
    setTimeout(() => setCopiedRecruiterLink(false), 2500);
  }

  const loadDashboard = useCallback(
    async (
      instId: string,
      opts?: { q?: string; role?: string; status?: string; p?: number; signal?: AbortSignal }
    ) => {
      try {
        const params = new URLSearchParams({
          institutionId: instId,
          search: opts?.q ?? search,
          roleFilter: opts?.role ?? roleFilter,
          statusFilter: opts?.status ?? statusFilter,
          page: String(opts?.p ?? page),
          limit: "12",
        });
        const res = await fetch(`/api/institute?${params.toString()}`, {
          signal: opts?.signal,
        });
        if (res.status === 401 || res.status === 403) {
          clearAllClientSessionData();
          router.replace("/institution");
          return;
        }
        if (!res.ok) {
          setLoadError(`Failed to load dashboard (HTTP ${res.status}).`);
          return;
        }
        const json = (await res.json()) as InstitutePayload;
        setData(json);
        setLoadError(null);

        const reqRes = await fetch("/api/recruiter", { signal: opts?.signal });
        if (reqRes.ok) {
          const reqJson = (await reqRes.json()) as { requests?: InterviewRequest[] };
          if (reqJson.requests) setInterviewRequests(reqJson.requests);
        }
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setLoadError("Network error while loading Institute Hub.");
      }
    },
    [search, roleFilter, statusFilter, page, router]
  );

  useEffect(() => {
    let inst: Institution | null = null;
    try {
      const raw = localStorage.getItem("roleloop_institute");
      inst = raw ? (JSON.parse(raw) as Institution) : null;
    } catch {
      localStorage.removeItem("roleloop_institute");
    }
    const instId = inst?.id ?? "inst-vit";
    setInstitutionId(instId);

    const controller = new AbortController();
    const timer = setTimeout(
      () => {
        void loadDashboard(instId, { signal: controller.signal });
      },
      search ? 220 : 0
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [loadDashboard, search]);

  const loadCohortHeatmapRows = useCallback(async (instId: string, signal?: AbortSignal) => {
    try {
      const res = await fetch(
        `/api/institute?institutionId=${encodeURIComponent(instId)}&limit=2000`,
        { signal }
      );
      if (!res.ok) return;
      const json = (await res.json()) as InstitutePayload;
      if (Array.isArray(json.studentRows)) {
        setCohortStudentRows(json.studentRows);
      }
    } catch {
      // ignore abort or transient fetch errors; falls back to paginated rows
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadCohortHeatmapRows(institutionId, controller.signal);
    return () => controller.abort();
  }, [institutionId, loadCohortHeatmapRows]);

  function handleSignOut() {
    clearAllClientSessionData();
    void fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
    router.push("/institution");
  }

  async function handleBulkImport(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setImportNotice(null);
    try {
      const res = await fetch("/api/institute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "bulk_import",
          institutionId,
          csvText,
        }),
      });
      const json = (await res.json()) as {
        createdCount?: number;
        skippedCount?: number;
        totalSquads?: number;
        errors?: string[];
        error?: string;
      };
      if (!res.ok) {
        setImportNotice(json.error ?? "Import failed");
      } else {
        const errPreview =
          json.errors && json.errors.length > 0
            ? ` Warnings: ${json.errors.slice(0, 3).join("; ")}${json.errors.length > 3 ? ` (+${json.errors.length - 3} more)` : ""}`
            : "";
        setImportNotice(
          `Pre-verified & imported ${json.createdCount ?? 0} students with Zero OTP (skipped ${json.skippedCount ?? 0}). Active teams: ${json.totalSquads ?? 0}.${errPreview}`
        );
        await loadDashboard(institutionId, { p: 1 });
        void loadCohortHeatmapRows(institutionId);
        setPage(1);
      }
    } finally {
      setBusy(false);
    }
  }

  function handleCsvFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCsvText(reader.result);
      }
    };
    reader.readAsText(file);
  }

  function formatCsvCell(val: string | number): string {
    const str = String(val ?? "");
    const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    return `"${safe.replace(/"/g, '""')}"`;
  }

  async function handleExportPlacementCsv(onlyAtRisk = false) {
    const res = await fetch(
      `/api/institute?institutionId=${encodeURIComponent(institutionId)}&limit=2000${onlyAtRisk ? "&statusFilter=at_risk" : ""}`
    );
    if (!res.ok) return;
    const json = (await res.json()) as InstitutePayload;
    const header = "Name,Email,RoleLoop Username (GitHub optional),Assigned Role,Project,Roles Covered,Completed Tasks,Missed Days,Status,Portfolio URL";
    const rows = json.studentRows.map((r) =>
      [
        formatCsvCell(r.user.name),
        formatCsvCell(r.user.email),
        formatCsvCell(r.user.githubUsername),
        formatCsvCell(r.roleName),
        formatCsvCell(r.projectNumber),
        formatCsvCell(`${r.rolesCovered}/14`),
        formatCsvCell(r.completedTasksCount),
        formatCsvCell(r.missedCount),
        formatCsvCell(r.status),
        formatCsvCell(`${window.location.origin}/portfolio/${r.user.githubUsername}`),
      ].join(",")
    );
    const blob = new Blob([[header, ...rows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${data?.institution.code ?? "institute"}-${onlyAtRisk ? "at-risk-followup" : "placement-report"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const allCohortRows = useMemo(
    () => (cohortStudentRows.length > 0 ? cohortStudentRows : (data?.studentRows ?? [])),
    [cohortStudentRows, data?.studentRows]
  );

  const skillHeatmap = useMemo(() => {
    return buildCohortSkillHeatmap(allCohortRows);
  }, [allCohortRows]);

  const departmentComparison = useMemo(
    () => buildDepartmentComparison(allCohortRows),
    [allCohortRows]
  );

  const topCampusStars = useMemo(
    () => buildCampusLeaderboard(allCohortRows, 20),
    [allCohortRows]
  );

  const integritySummary = useMemo(
    () =>
      buildIntegritySummary({
        duplicateAlerts: data?.duplicateAlerts ?? [],
        pasteRiskAlerts: data?.pasteRiskAlerts ?? [],
        totalStudents: data?.analytics.totalStudents ?? allCohortRows.length,
      }),
    [data?.duplicateAlerts, data?.pasteRiskAlerts, data?.analytics.totalStudents, allCohortRows.length]
  );

  function handleExportHeatmapCsv() {
    const csv = buildHeatmapCsv(skillHeatmap, data?.institution.name ?? "Cohort");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${data?.institution.code ?? "institute"}-skill-heatmap.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleSendMentorNote(studentId: string) {
    if (!noteText.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/institute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "mentor_note",
          institutionId,
          studentId,
          note: noteText.trim(),
        }),
      });
      if (res.ok) {
        setNoteTargetId(null);
        setNoteText("");
        await loadDashboard(institutionId);
      }
    } finally {
      setBusy(false);
    }
  }

  if (loadError && !data) {
    return (
      <div className="min-h-dvh bg-[var(--paper)] text-[var(--ink)] flex items-center justify-center p-6">
        <Card variant="accent" accentColor="coral" className="max-w-md p-6 space-y-3">
          <p className="text-sm font-extrabold">{loadError}</p>
          <Button size="sm" variant="primary" onClick={() => void loadDashboard(institutionId)}>
            Retry Institute Hub
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[var(--paper)] text-[var(--ink)] flex flex-col overflow-x-clip">
      <header
        className="sticky top-0 z-40 flex flex-nowrap items-center justify-between gap-1.5 sm:gap-2 border-b-2 border-[var(--ink)] bg-[var(--surface)] px-3 sm:px-4 lg:px-8 min-h-[calc(56px+env(safe-area-inset-top,0px))] pt-[env(safe-area-inset-top,0px)]"
      >
        <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
          <BackButton fallbackHref="/" label="Home" hideLabelOnMobile />
          <Link href="/institute" aria-label="Institute Portal Home" className="inline-flex items-center shrink-0 no-underline">
            <RoleLoopBrand size={32} />
          </Link>
          <Mark color="lavender" className="!block max-w-full min-w-0 truncate max-w-[84px] sm:max-w-[200px] lg:max-w-none">
            <Building2 className="h-3.5 w-3.5 shrink-0 inline-block mr-1 align-[-2px]" />
            {data?.institution.name ?? "Institute Portal"}
          </Mark>
          {data?.institution.code && (
            <Mark color="surface" className="hidden lg:inline-flex shrink-0 whitespace-nowrap">Code: {data.institution.code}</Mark>
          )}
        </div>
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <Link
            href={`/recruiter/${encodeURIComponent(data?.institution.code ?? "VIT-2026")}?stage=1`}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex btn press !h-9 !px-2 sm:!px-2.5 text-xs bg-[var(--surface)] text-[var(--ink)] shrink-0"
          >
            <span className="hidden md:inline">Live Stage Screen</span>
            <span className="md:hidden">Stage</span>
          </Link>
          <Button
            size="sm"
            variant="accent"
            accentColor="acid"
            onClick={handleCopyRecruiterLink}
            aria-label="Copy Recruiter Link"
            title="Copy Recruiter Link"
            className="!h-9 !px-2 sm:!px-2.5"
          >
            <Link2 className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden md:inline">{copiedRecruiterLink ? "Recruiter Link Copied!" : "Copy Recruiter Link"}</span>
            <span className="hidden sm:inline md:hidden">{copiedRecruiterLink ? "Copied" : "Recruiter"}</span>
          </Button>
          <Button
            size="sm"
            variant="primary"
            onClick={() => setNaacReportOpen(true)}
            aria-label="NAAC / Executive PDF"
            title="NAAC / Executive PDF"
            className="!h-9 !px-2 sm:!px-2.5 shrink-0"
          >
            <FileText className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden lg:inline">NAAC / Executive PDF</span>
            <span className="hidden sm:inline lg:hidden">PDF</span>
          </Button>
          <Button size="sm" onClick={() => void handleExportPlacementCsv()} className="hidden sm:inline-flex !h-9 !px-2 sm:!px-2.5">
            <Download className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden xl:inline">Export Placement CSV</span>
            <span className="hidden sm:inline xl:hidden">CSV</span>
          </Button>
          <Button size="sm" onClick={handleSignOut} className="!h-9 !px-2 sm:!px-2.5" aria-label="Sign Out">
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden md:inline">Sign Out</span>
          </Button>
          <div className="hidden sm:inline-flex">
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="flex-1 p-3 sm:p-4 lg:p-6 pb-[calc(5.75rem+env(safe-area-inset-bottom,0px))] lg:pb-10 max-w-[1440px] w-full mx-auto min-w-0 space-y-6 sm:space-y-8 overflow-x-clip">
        {/* Summary Banner + Placement KPIs */}
        <Card variant="accent" accentColor="lavender" className="p-6 lg:p-8 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <Label>Placement &amp; Cohort Command Center · {data?.institution.city}</Label>
              <h1 className="display text-3xl sm:text-4xl">
                {data?.institution.name ?? "Loading..."} Placement &amp; Sprint Hub
              </h1>
              <p className="text-sm font-medium text-[var(--ink-2)]">
                Share code <strong>{data?.institution.code ?? "..."}</strong> or bulk-import
                1,000+ students via CSV—RoleLoop auto-assigns 14-member squads and unique projects.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <Button
                variant={data?.institution.examHoliday?.paused ? "accent" : "default"}
                accentColor="yellow"
                disabled={busy}
                onClick={() =>
                  void handleToggleExamPause(!data?.institution.examHoliday?.paused)
                }
              >
                {data?.institution.examHoliday?.paused
                  ? "Resume Sprint Timers (Exam Pause Active)"
                  : "Pause Sprints for Exams"}
              </Button>
              <Button
                variant="primary"
                onClick={() => setShowImport((v) => !v)}
              >
                <Upload className="h-4 w-4" />
                {showImport ? "Hide CSV Import" : "Bulk Import CSV"}
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Label htmlFor="exam-reason">Exam Pause Reason:</Label>
            <input
              id="exam-reason"
              value={examReason}
              onChange={(e) => setExamReason(e.target.value)}
              className="rl-input w-full sm:!w-auto sm:min-w-[220px] !py-1.5 text-base sm:text-xs"
              placeholder="e.g., End-Semester Exams Dec 10-20"
            />
            {data?.institution.examHoliday?.paused && (
              <Mark color="yellow">
                Paused: {data.institution.examHoliday.reason} (0 Missed Penalties)
              </Mark>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <Card className="p-3.5 text-center">
              <Label>Total Students</Label>
              <p className="display text-2xl mt-1">
                {data?.analytics.totalStudents ?? 0}
              </p>
            </Card>
            <Card className="p-3.5 text-center">
              <Label>Active Student Teams</Label>
              <p className="display text-2xl mt-1">
                {data?.projects.length ?? 0}
              </p>
            </Card>
            <Card className="p-3.5 text-center">
              <Label>On Track</Label>
              <p className="display text-2xl mt-1 text-[var(--success)]">
                {data?.analytics.activeCount ?? 0}
              </p>
            </Card>
            <Card className="p-3.5 text-center">
              <Label>At-Risk (Missed 2+)</Label>
              <p className="display text-2xl mt-1 text-[var(--danger)]">
                {data?.analytics.atRiskCount ?? 0}
              </p>
            </Card>
            <Card className="p-3.5 text-center">
              <Label>Avg Roles Covered</Label>
              <p className="display text-2xl mt-1">
                {data?.analytics.avgRolesCovered ?? 0} / 14
              </p>
            </Card>
          </div>
        </Card>

        {/* Command Center Mode Switcher (Desktop & Tablet Pill Strip) */}
        <div
          role="tablist"
          aria-label="Institute Command Center sections"
          className="flex flex-nowrap overflow-x-auto no-scrollbar items-center gap-1.5 rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] p-1.5 shadow-[var(--sh-sm)]"
        >
          {(
            [
              { id: "overview", label: "Overview & Roster", icon: LayoutDashboard },
              { id: "shortlist", label: "Placement Shortlist", icon: Filter },
              { id: "departments", label: "Departments & Years", icon: Building2 },
              { id: "leaderboard", label: "Top 20 Stars", icon: Trophy },
              {
                id: "integrity",
                label: `Integrity (${integritySummary.integrityScorePct}%)`,
                icon: ShieldCheck,
              },
            ] as const
          ).map((tab) => {
            const TabIcon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-[34px] px-3 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#4F46E5] text-white shadow-sm"
                    : "text-[var(--ink-2)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)]"
                }`}
              >
                <TabIcon className="h-3.5 w-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Dedicated Feature Tabs */}
        {activeTab === "shortlist" && data && (
          <PlacementShortlistPanel
            rows={allCohortRows}
            institutionCode={data.institution.code}
          />
        )}

        {activeTab === "departments" && (
          <DepartmentComparisonPanel rows={allCohortRows} />
        )}

        {activeTab === "leaderboard" && (
          <CampusLeaderboardPanel rows={allCohortRows} />
        )}

        {activeTab === "integrity" && data && (
          <AcademicIntegrityCenterPanel
            duplicateAlerts={data.duplicateAlerts ?? []}
            pasteRiskAlerts={data.pasteRiskAlerts ?? []}
            totalStudents={data.analytics.totalStudents}
          />
        )}

        {activeTab === "overview" && data && (
          <>
            <InstituteProfileCard
              institution={data.institution}
              enrolledStudents={data.analytics.totalStudents}
              busy={busy}
              onSaveProfile={handleSaveInstitutionProfile}
            />
            <WeeklyTargetAndNudgePanel
              institutionName={data.institution.name}
              rows={allCohortRows}
              weeklyTarget={data.institution.weeklyTarget}
              busy={busy}
              onPublishTarget={handlePublishWeeklyTarget}
              onClearTarget={handleClearWeeklyTarget}
              onNudgeAtRisk={handleNudgeAtRisk}
            />
          </>
        )}

        {/* Bulk CSV Import Panel (Scale to 1,000+ students) */}
        {showImport && (
          <Card className="p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <Label>Bulk Cohort Onboarding (Auto-Shards into 14-Member Squads)</Label>
                <h2 className="headline text-xl mt-0.5">
                  Import Students via CSV
                </h2>
              </div>
              <label className="btn press !h-9 text-xs cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                Upload .CSV File
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvFileUpload}
                  className="hidden"
                />
              </label>
            </div>
            <form onSubmit={handleBulkImport} className="space-y-3">
              <textarea
                rows={4}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                className="w-full rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--field)] p-3 text-xs font-mono"
                placeholder="name,email (RoleLoop username optional)"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-[var(--ink-2)]">
                  Format: <code>name,email</code> (Pre-verified Zero OTP — students sign in with Google or password reset)
                </span>
                <Button type="submit" variant="primary" disabled={busy}>
                  {busy ? "Importing..." : "Import & Auto-Assign Squads"}
                </Button>
              </div>
            </form>
            {importNotice && (
              <Card variant="accent" accentColor="acid" className="p-3 text-xs font-extrabold">
                {importNotice}
              </Card>
            )}
          </Card>
        )}

        {/* Cohort Skill-Gap Heatmap across 6 Core Placement Tracks */}
        <Card className="p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <Label className="flex items-center gap-1.5">
                <BarChart3 className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                Placement Skill Readiness · 6 Core Tracks
              </Label>
              <h2 className="headline text-xl sm:text-2xl">
                Cohort Skill-Gap Heatmap
              </h2>
              <p className="text-xs text-[var(--ink-2)]">
                Tracks readiness across roles, project depth, and sprint consistency to spotlight pre-placement coaching gaps.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                type="button"
                size="sm"
                variant="primary"
                onClick={handleExportHeatmapCsv}
                className="!h-9 text-xs"
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                Export Skill Heatmap CSV
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-emerald-700 dark:text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Strong (&ge;75%)
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-amber-800 dark:text-amber-300">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              Developing (50–74%)
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-0.5 text-rose-700 dark:text-rose-300">
              <span className="h-2 w-2 rounded-full bg-rose-500" />
              Focus Needed (&lt;50%)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {skillHeatmap.map((track) => {
              const bandMeta: Record<
                SkillHeatmapBand,
                { label: string; bar: string; badge: string }
              > = {
                strong: {
                  label: "Strong",
                  bar: "bg-emerald-500",
                  badge:
                    "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
                },
                developing: {
                  label: "Developing",
                  bar: "bg-amber-500",
                  badge:
                    "border-amber-500/35 bg-amber-500/12 text-amber-800 dark:text-amber-300",
                },
                gap: {
                  label: "Focus Needed",
                  bar: "bg-rose-500",
                  badge:
                    "border-rose-500/35 bg-rose-500/12 text-rose-700 dark:text-rose-300",
                },
              };
              const style = bandMeta[track.band];

              return (
                <div
                  key={track.trackId}
                  className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3.5 space-y-2.5 min-w-0"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-extrabold text-[var(--ink)] truncate">
                        {track.trackLabel}
                      </h3>
                      <p className="text-[11px] font-mono text-[var(--ink-2)]">
                        {track.studentCount} {track.studentCount === 1 ? "student" : "students"}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${style.badge}`}
                    >
                      {style.label}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-baseline justify-between text-xs font-mono">
                      <span className="text-[var(--ink-2)]">Avg Readiness</span>
                      <span className="text-sm font-black text-[var(--ink)] tabular-nums">
                        {track.avgScorePct}%
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full border border-[var(--ink)]/20 bg-[var(--surface)] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-[width] ${style.bar}`}
                        style={{ width: `${Math.max(track.studentCount > 0 ? 4 : 0, track.avgScorePct)}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px] font-mono text-[var(--ink-2)]">
                    <span>Ready: <strong className="text-[var(--ink)]">{track.readyCount}</strong></span>
                    <span>Focus: <strong className="text-[var(--ink)]">{track.needsFocusCount}</strong></span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        {/* All Projects & Sprint Progress */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <FolderKanban className="h-5 w-5" />
            <h2 className="headline text-2xl">Active Student Teams &amp; Sprint Progress</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {data?.projects.map((p) => {
              const sprintPct = Math.round((p.group.currentPhase / 125) * 100);
              const taskPct =
                p.totalSubtasks === 0
                  ? 0
                  : Math.round((p.doneSubtasks / p.totalSubtasks) * 100);

              return (
                <Card key={p.group.id} className="p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <Mark color="yellow">
                      Project {p.group.currentPhase}/125 · Sprint{" "}
                      {p.group.currentSprint}/5
                    </Mark>
                    <Mark color="mint">Invite: {p.group.inviteCode}</Mark>
                  </div>

                  <div>
                    <h3 className="text-lg font-extrabold">{p.group.name}</h3>
                    <p className="text-xs text-[var(--ink-2)] mt-1">
                      {p.activeSprint?.goal}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-bold">
                      <span>125 Real Projects Progress</span>
                      <span>{sprintPct}%</span>
                    </div>
                    <div className="h-3 w-full rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--acid)]"
                        style={{ width: `${Math.max(4, sprintPct)}%` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                    <div className="card-flat p-2">
                      <Label className="text-[10px]">Squad Size</Label>
                      <p className="text-sm font-extrabold mt-0.5">
                        {p.memberCount}/{p.group.maxSeats}
                      </p>
                    </div>
                    <div className="card-flat p-2">
                      <Label className="text-[10px]">Stories</Label>
                      <p className="text-sm font-extrabold mt-0.5">
                        {p.totalStories}
                      </p>
                    </div>
                    <div className="card-flat p-2">
                      <Label className="text-[10px]">Tasks Done</Label>
                      <p className="text-sm font-extrabold mt-0.5">
                        {p.doneSubtasks}/{p.totalSubtasks} ({taskPct}%)
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-2 pt-1">
                    <Link
                      href={`/groups/${p.group.id}/workspace`}
                      className="btn btn-primary press flex-1 text-xs"
                    >
                      Inspect Sprint Board
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <Link
                      href={`/groups/${p.group.id}/roles`}
                      className="btn press flex-1 text-xs"
                    >
                      View Role Rotation
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Recruiter Interview Requests Pipeline */}
        {interviewRequests.length > 0 && (
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <Label>Incoming Hiring Funnel ({interviewRequests.length})</Label>
                <h2 className="headline text-lg mt-0.5">
                  Recruiter Interview Requests
                </h2>
              </div>
              <Mark color="acid">Active Drives</Mark>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {interviewRequests.slice(0, 6).map((req) => (
                <Card key={req.id} variant="flat" className="p-3.5 space-y-2 bg-[var(--paper-2)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold">
                      {req.companyName} → @{req.studentUsername}
                    </span>
                    <Mark
                      color={
                        req.status === "scheduled"
                          ? "acid"
                          : req.status === "accepted"
                            ? "mint"
                            : "yellow"
                      }
                      className="text-[10px]"
                    >
                      {req.status.toUpperCase()}
                    </Mark>
                  </div>
                  <p className="text-[11px] text-[var(--ink-2)]">
                    From {req.recruiterName} ({req.recruiterEmail}): &ldquo;{req.message}&rdquo;
                  </p>
                  <div className="flex gap-1.5 pt-1">
                    <Button
                      size="sm"
                      onClick={() => void handleUpdateInterviewStatus(req.id, "accepted")}
                    >
                      Accept
                    </Button>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => void handleUpdateInterviewStatus(req.id, "scheduled")}
                    >
                      Mark Scheduled
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          </Card>
        )}

        {/* Searchable, Filterable, Paginated Student Directory (sticky filter dock under navbar) */}
        <section className="space-y-4">
          <div className="sticky top-[calc(56px+env(safe-area-inset-top,0px))] z-30 -mx-3 sm:-mx-4 lg:-mx-6 px-3 sm:px-4 lg:px-6 py-2 bg-[var(--paper)] border-b border-[var(--line-soft)] flex flex-col md:flex-row md:items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
              <h2 className="headline text-base sm:text-xl">
                Student Directory ({data?.pagination.totalFiltered ?? 0})
              </h2>
            </div>

            <div className="grid grid-cols-2 md:flex md:flex-wrap gap-1.5 sm:gap-2 items-center w-full md:w-auto">
              <div className="relative col-span-2 md:col-span-1">
                <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-3)]" />
                <Input
                  placeholder="Search name, email, role..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  className="!pl-8 !h-8 sm:!h-9 text-xs w-full md:w-52"
                />
              </div>

              <select
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full min-w-0 h-9 rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] px-2.5 text-xs font-bold"
              >
                <option value="all">All 14 Roles</option>
                {(Object.keys(ROLE_CATALOG) as RoleId[]).map((rId) => (
                  <option key={rId} value={rId}>
                    {ROLE_CATALOG[rId].name}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(
                    e.target.value as "all" | "active" | "at_risk" | "specialized"
                  );
                  setPage(1);
                }}
                className="w-full min-w-0 h-9 rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] px-2.5 text-xs font-bold"
              >
                <option value="all">All Statuses</option>
                <option value="active">On Track</option>
                <option value="at_risk">At-Risk (Missed 2+)</option>
                <option value="specialized">Specialized (Project 15+)</option>
              </select>
              <Button
                type="button"
                size="sm"
                onClick={() => void handleExportPlacementCsv(true)}
                className="!h-9 text-xs"
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                At-Risk CSV
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(data?.studentRows ?? []).map((row) => (
              <Card
                key={row.user.id}
                variant="flat"
                className="p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold truncate">{row.user.name}</p>
                    <p className="text-xs text-[var(--ink-2)] truncate">
                      {row.user.email}
                    </p>
                  </div>
                  <Mark
                    color={
                      row.status === "at_risk"
                        ? "coral"
                        : row.status === "specialized"
                          ? "acid"
                          : "mint"
                    }
                    className="text-[10px] shrink-0"
                  >
                    {row.status === "at_risk" ? (
                      <span className="inline-flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" /> At-Risk
                      </span>
                    ) : row.status === "specialized" ? (
                      "Specialized"
                    ) : (
                      "On Track"
                    )}
                  </Mark>
                </div>

                <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                  {row.user.department && (
                    <span className="rounded bg-[var(--yellow)] text-[#111] px-1.5 py-0.5 font-bold">
                      {row.user.department}
                    </span>
                  )}
                  <span className="rounded bg-[var(--paper-2)] px-1.5 py-0.5 font-bold">
                    {row.roleName}
                  </span>
                  <span className="rounded bg-[var(--paper-2)] px-1.5 py-0.5">
                    Project {row.projectNumber}/125
                  </span>
                  <span className="rounded bg-[var(--paper-2)] px-1.5 py-0.5">
                    Roles {row.rolesCovered}/14
                  </span>
                </div>

                {row.mentorNote && (
                  <p className="text-[11px] text-[var(--ink-2)] bg-[var(--paper-2)] rounded p-1.5">
                    Faculty Note: {row.mentorNote}
                  </p>
                )}

                {noteTargetId === row.user.id ? (
                  <div className="flex gap-1.5 pt-1">
                    <Input
                      placeholder="Add faculty feedback..."
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      className="!h-8 text-xs"
                    />
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => void handleSendMentorNote(row.user.id)}
                      disabled={busy}
                    >
                      Send
                    </Button>
                  </div>
                ) : resetTargetId === row.user.id ? (
                  <div className="space-y-1 pt-1">
                    <div className="flex gap-1.5">
                      <Input
                        type="password"
                        autoComplete="off"
                        data-lpignore="true"
                        placeholder="Enter new password"
                        value={resetPasswordText}
                        onChange={(e) => setResetPasswordText(e.target.value)}
                        className="!h-8 text-xs"
                      />
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => void handleResetStudentPassword(row.user.id)}
                        disabled={busy}
                      >
                        Save
                      </Button>
                    </div>
                    {resetFeedback && !resetFeedback.ok && (
                      <p className="text-[11px] font-bold text-[var(--danger)]">
                        {resetFeedback.msg}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="flex gap-1.5 pt-1">
                    <Link
                      href={`/portfolio/${row.user.githubUsername}?view=institute`}
                      className="btn press !h-8 text-xs flex-1"
                    >
                      Portfolio
                    </Link>
                    <Button
                      size="sm"
                      onClick={() => {
                        setResetTargetId(null);
                        setNoteTargetId(row.user.id);
                        setNoteText("");
                      }}
                    >
                      <MessageSquarePlus className="h-3.5 w-3.5" />
                      Note
                    </Button>
                    <Button
                      size="sm"
                      title="Reset Student Password"
                      onClick={() => {
                        setNoteTargetId(null);
                        setResetFeedback(null);
                        setResetTargetId(row.user.id);
                        setResetPasswordText("");
                      }}
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </Card>
            ))}
          </div>

          {/* Academic Integrity · Batch Duplicate Submission Alerts */}
          {(data?.duplicateAlerts?.length ?? 0) > 0 && (
            <Card variant="accent" accentColor="coral" className="p-5 space-y-3 mt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Academic Integrity · Near-Duplicate Batch Submissions ({data!.duplicateAlerts!.length})
                </Label>
                <Mark color="surface">Automated 5-Shingle Similarity (&gt;= 85%)</Mark>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {data!.duplicateAlerts!.slice(0, 6).map((alert) => (
                  <Card key={alert.id} variant="flat" className="p-3 space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold">
                        {alert.studentAName} vs {alert.studentBName}
                      </span>
                      <Mark color="coral">{alert.similarityPct}% Match</Mark>
                    </div>
                    <p className="text-[11px] font-bold text-[var(--ink-2)]">
                      Task: {alert.taskTitle}
                    </p>
                    <p className="font-mono text-[10px] text-[var(--ink-3)] truncate">
                      {alert.excerpt}...
                    </p>
                  </Card>
                ))}
              </div>
            </Card>
          )}

          {/* Academic Integrity · Solo High-Paste Risk Alerts */}
          {(data?.pasteRiskAlerts?.length ?? 0) > 0 && (
            <Card variant="accent" accentColor="surface" className="p-5 space-y-3 mt-4 border-l-4 border-l-[#b45309]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Solo Paste / Zero-Run Cadence Alerts ({data!.pasteRiskAlerts!.length})
                </Label>
                <Mark color="surface">&gt;= 75% Pasted · 0 Sandbox Runs</Mark>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {data!.pasteRiskAlerts!.slice(0, 6).map((alert) => (
                  <Card key={alert.id} variant="flat" className="p-3 space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold">
                        {alert.studentName} (@{alert.githubUsername})
                      </span>
                      <Mark color="coral">{alert.pasteRatioPct}% Pasted</Mark>
                    </div>
                    <p className="text-[11px] font-bold text-[var(--ink-2)]">
                      Task: {alert.taskTitle} · Sandbox Runs: {alert.runCount}
                    </p>
                  </Card>
                ))}
              </div>
            </Card>
          )}

          {/* Pagination Controls */}
          {data && data.pagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs font-bold text-[var(--ink-2)]">
                Page {data.pagination.page} of {data.pagination.totalPages} (
                {data.pagination.totalFiltered} students)
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  disabled={data.pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  disabled={data.pagination.page >= data.pagination.totalPages}
                  onClick={() =>
                    setPage((p) => Math.min(data.pagination.totalPages, p + 1))
                  }
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </section>
      </main>

      {/* Native Android / iOS Mobile Bottom Tab Bar for Institute Command Center */}
      <nav
        aria-label="Institute mobile navigation"
        className="rl-mobile-tabbar fixed bottom-0 left-0 right-0 z-[50] lg:hidden print:hidden border-t border-[var(--line-mid)] shadow-[0_-4px_20px_rgba(22,24,46,0.08)]"
      >
        <div className="grid grid-cols-5 h-[62px] max-w-lg mx-auto px-1">
          {(
            [
              { id: "overview", label: "Overview", icon: LayoutDashboard },
              { id: "shortlist", label: "Shortlist", icon: Filter },
              { id: "departments", label: "Depts", icon: Building2 },
              { id: "leaderboard", label: "Stars", icon: Trophy },
              { id: "integrity", label: "Integrity", icon: ShieldCheck },
            ] as const
          ).map((tab) => {
            const TabIcon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                aria-current={active ? "page" : undefined}
                className={`rl-mobile-tab-item flex flex-col items-center justify-center gap-0.5 rounded-xl my-1 px-1 cursor-pointer ${
                  active
                    ? "text-[#4F46E5] dark:text-[#A5B4FC] font-extrabold"
                    : "text-[var(--ink-3)] font-semibold"
                }`}
              >
                <span
                  className={`flex items-center justify-center rounded-full px-3 py-0.5 transition-colors ${
                    active ? "bg-[#4F46E5]/12 dark:bg-[#6366F1]/22" : "bg-transparent"
                  }`}
                >
                  <TabIcon className="h-[19px] w-[19px]" />
                </span>
                <span className="text-[10.5px] leading-none tracking-tight">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Feature #3: 1-Click NAAC / NBA / Principal Executive PDF Report Modal */}
      {data && (
        <InstituteNaacReportModal
          open={naacReportOpen}
          onClose={() => setNaacReportOpen(false)}
          institution={data.institution}
          analytics={data.analytics}
          departments={departmentComparison}
          heatmapRows={skillHeatmap}
          topStars={topCampusStars}
          integrity={integritySummary}
        />
      )}
    </div>
  );
}
