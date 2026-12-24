"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Award,
  Bell,
  Building2,
  Check,
  Copy,
  Download,
  Filter,
  Megaphone,
  ShieldAlert,
  ShieldCheck,
  Target,
  Trash2,
  Trophy,
} from "lucide-react";
import { Button, Card, Input, Label, Mark } from "../roleloop/ui";
import { ROLE_CATALOG } from "../../domain/roles";
import type { InstitutionWeeklyTarget } from "../../domain/types";
import {
  buildAtRiskReminderCsv,
  buildAtRiskReminderText,
  buildCampusLeaderboard,
  buildDepartmentComparison,
  buildGraduationYearComparison,
  buildIntegritySummary,
  buildShortlistCsv,
  buildWeeklyTargetProgress,
  filterPlacementShortlist,
  normalizeDepartmentLabel,
  type InstituteCohortRowInput,
} from "../../domain/institute-command-center";

export function downloadCsvFile(filename: string, csvContent: string) {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function PlacementShortlistPanel({
  rows,
  institutionCode,
}: {
  rows: InstituteCohortRowInput[];
  institutionCode: string;
}) {
  const [driveName, setDriveName] = useState("TCS / Product Campus Drive 2026");
  const [minReadinessPct, setMinReadinessPct] = useState(50);
  const [minCompletedTasks, setMinCompletedTasks] = useState(1);
  const [roleId, setRoleId] = useState("all");
  const [department, setDepartment] = useState("all");
  const [graduationYear, setGraduationYear] = useState("all");
  const [status, setStatus] = useState<"all" | "active" | "at_risk" | "specialized">("all");
  const [copiedLink, setCopiedLink] = useState(false);

  const departments = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) set.add(normalizeDepartmentLabel(r.user.department));
    return Array.from(set).sort();
  }, [rows]);

  const years = useMemo(() => {
    const set = new Set<number>();
    for (const r of rows) set.add(Number(r.user.graduationYear) || 2026);
    return Array.from(set).sort();
  }, [rows]);

  const shortlisted = useMemo(
    () =>
      filterPlacementShortlist(rows, {
        minReadinessPct,
        minCompletedTasks,
        roleId,
        department,
        graduationYear,
        status,
      }),
    [rows, minReadinessPct, minCompletedTasks, roleId, department, graduationYear, status]
  );

  function handleExportCsv() {
    const csv = buildShortlistCsv(shortlisted, driveName || "Campus Drive");
    const slug = (driveName || "shortlist")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, 32);
    downloadCsvFile(`roleloop-${slug}-eligible-${shortlisted.length}.csv`, csv);
  }

  function handleCopyRecruiterLink() {
    const url = `${window.location.origin}/recruiter/${institutionCode}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2000);
  }

  return (
    <Card className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <Label className="inline-flex items-center gap-1.5 text-[#4F46E5]">
            <Filter className="h-3.5 w-3.5" />
            Placement Drive Shortlist Generator
          </Label>
          <h2 className="headline text-base sm:text-lg">
            Filter Eligible Students &amp; Export in 1 Click
          </h2>
          <p className="text-xs text-[var(--ink-2)]">
            Set visiting company criteria to generate an instant verified shortlist with live portfolio links.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={handleExportCsv}
            disabled={shortlisted.length === 0}
            className="flex-1 sm:flex-none min-h-[40px] sm:min-h-0"
          >
            <Download className="h-3.5 w-3.5" />
            Export {shortlisted.length} Eligible CSV
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleCopyRecruiterLink}
            className="flex-1 sm:flex-none min-h-[40px] sm:min-h-0"
          >
            {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedLink ? "Recruiter Link Copied" : "Share Recruiter Link"}
          </Button>
        </div>
      </div>

      {/* Criteria Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] p-3">
        <div className="space-y-1">
          <label className="text-[11px] font-extrabold text-[var(--ink-2)] uppercase">
            Visiting Company / Drive Name
          </label>
          <Input
            value={driveName}
            onChange={(e) => setDriveName(e.target.value)}
            placeholder="e.g. TCS Prime / Infosys SP"
            className="text-base sm:text-xs min-h-[40px] sm:min-h-0"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-extrabold text-[var(--ink-2)] uppercase flex justify-between">
            <span>Min Readiness Score</span>
            <span className="font-mono text-[#4F46E5]">{minReadinessPct}%+</span>
          </label>
          <input
            type="range"
            min={0}
            max={90}
            step={5}
            value={minReadinessPct}
            onChange={(e) => setMinReadinessPct(Number(e.target.value))}
            className="w-full accent-[#4F46E5] h-10 cursor-pointer"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-extrabold text-[var(--ink-2)] uppercase">
            Min Completed Tasks
          </label>
          <select
            value={minCompletedTasks}
            onChange={(e) => setMinCompletedTasks(Number(e.target.value))}
            className="w-full min-h-[40px] sm:min-h-0 rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--surface)] px-2.5 py-2 text-base sm:text-xs font-bold"
          >
            <option value={0}>Any (0+ tasks)</option>
            <option value={1}>1+ completed task</option>
            <option value={3}>3+ completed tasks</option>
            <option value={5}>5+ completed tasks</option>
            <option value={10}>10+ completed tasks</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-extrabold text-[var(--ink-2)] uppercase">
            Department / Branch
          </label>
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="w-full min-h-[40px] sm:min-h-0 rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--surface)] px-2.5 py-2 text-base sm:text-xs font-bold"
          >
            <option value="all">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-extrabold text-[var(--ink-2)] uppercase">
            Graduation Year
          </label>
          <select
            value={graduationYear}
            onChange={(e) => setGraduationYear(e.target.value)}
            className="w-full min-h-[40px] sm:min-h-0 rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--surface)] px-2.5 py-2 text-base sm:text-xs font-bold"
          >
            <option value="all">All Graduation Years</option>
            {years.map((yr) => (
              <option key={yr} value={String(yr)}>
                Batch {yr}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-extrabold text-[var(--ink-2)] uppercase">
            Role &amp; Status
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            <select
              value={roleId}
              onChange={(e) => setRoleId(e.target.value)}
              className="w-full min-h-[40px] sm:min-h-0 rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--surface)] px-2 py-2 text-base sm:text-xs font-bold"
            >
              <option value="all">All Roles</option>
              {Object.values(ROLE_CATALOG).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.shortLabel}
                </option>
              ))}
            </select>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as typeof status)}
              className="w-full min-h-[40px] sm:min-h-0 rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--surface)] px-2 py-2 text-base sm:text-xs font-bold"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="specialized">Specialized</option>
              <option value="at_risk">At-Risk</option>
            </select>
          </div>
        </div>
      </div>

      {/* Results List */}
      <div className="flex items-center justify-between gap-2 text-xs font-bold text-[var(--ink-2)]">
        <span>
          Showing <strong className="text-[var(--ink)]">{shortlisted.length}</strong> eligible student(s) out of {rows.length}
        </span>
      </div>

      {shortlisted.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--line-mid)] p-6 text-center text-xs font-semibold text-[var(--ink-3)]">
          No students match the current cutoffs. Lower the Min Readiness % or Min Tasks filter above.
        </div>
      ) : (
        <div className="space-y-2">
          {shortlisted.slice(0, 25).map((row) => (
            <div
              key={row.user.id}
              className="rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-extrabold text-sm text-[var(--ink)]">
                    {row.user.name}
                  </span>
                  <Mark color={row.readinessPct >= 75 ? "mint" : row.readinessPct >= 50 ? "yellow" : "coral"}>
                    {row.readinessPct}% Ready
                  </Mark>
                  <span className="text-[11px] font-bold text-[var(--ink-3)]">
                    {row.departmentLabel} · {row.user.graduationYear}
                  </span>
                </div>
                <p className="text-xs text-[var(--ink-2)] truncate">
                  {row.user.email} · {row.roleName} · {row.completedTasksCount} tasks · {row.rolesCovered}/14 roles
                </p>
              </div>
              <Link
                href={`/portfolio/${row.user.githubUsername}`}
                className="btn press min-h-[38px] sm:!h-8 text-xs shrink-0 no-underline"
              >
                View Proof Portfolio →
              </Link>
            </div>
          ))}
          {shortlisted.length > 25 && (
            <p className="text-xs font-semibold text-[var(--ink-3)] text-center pt-1">
              Showing top 25 preview — click <strong>Export Eligible CSV</strong> for all {shortlisted.length} students.
            </p>
          )}
        </div>
      )}
    </Card>
  );
}

export function DepartmentComparisonPanel({
  rows,
}: {
  rows: InstituteCohortRowInput[];
}) {
  const departments = useMemo(() => buildDepartmentComparison(rows), [rows]);
  const years = useMemo(() => buildGraduationYearComparison(rows), [rows]);

  return (
    <div className="space-y-4">
      <Card className="p-4 sm:p-5 space-y-4">
        <div className="space-y-1">
          <Label className="inline-flex items-center gap-1.5 text-[#4F46E5]">
            <Building2 className="h-3.5 w-3.5" />
            Department / Branch Comparison
          </Label>
          <h2 className="headline text-base sm:text-lg">
            CSE vs IT vs ECE vs Other Branches
          </h2>
          <p className="text-xs text-[var(--ink-2)]">
            Compare placement readiness, active participation, and at-risk students across every department.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {departments.map((d) => (
            <div
              key={d.department}
              className="rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-extrabold text-sm text-[var(--ink)] truncate">{d.department}</p>
                  <p className="text-[11px] font-semibold text-[var(--ink-3)]">
                    {d.studentCount} students · Top: {d.topStudentName}
                  </p>
                </div>
                <span className="rounded-lg bg-[#4F46E5]/10 text-[#4F46E5] dark:text-[#A5B4FC] px-2.5 py-1 font-mono text-sm font-black shrink-0">
                  {d.avgReadinessPct}%
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[var(--surface-2)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#4F46E5] transition-[width]"
                  style={{ width: `${d.avgReadinessPct}%` }}
                />
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-[var(--surface)] border border-[var(--line-soft)] p-1.5">
                  <p className="font-mono text-xs font-black text-emerald-600">{d.activePct}%</p>
                  <p className="text-[10px] font-bold text-[var(--ink-3)]">Active</p>
                </div>
                <div className="rounded-lg bg-[var(--surface)] border border-[var(--line-soft)] p-1.5">
                  <p className="font-mono text-xs font-black text-[#4F46E5]">{d.interviewReadyCount}</p>
                  <p className="text-[10px] font-bold text-[var(--ink-3)]">Ready ≥65%</p>
                </div>
                <div className="rounded-lg bg-[var(--surface)] border border-[var(--line-soft)] p-1.5">
                  <p className="font-mono text-xs font-black text-rose-600">{d.atRiskCount}</p>
                  <p className="text-[10px] font-bold text-[var(--ink-3)]">At-Risk</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-4 sm:p-5 space-y-3">
        <h3 className="headline text-sm sm:text-base">Graduation Year Breakdown</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {years.map((yr) => (
            <div
              key={yr.graduationYear}
              className="rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 flex items-center justify-between gap-2"
            >
              <div>
                <p className="font-mono text-xs font-black text-[var(--ink)]">
                  Batch {yr.graduationYear}
                </p>
                <p className="text-[11px] font-semibold text-[var(--ink-3)]">
                  {yr.studentCount} students · {yr.interviewReadyCount} ready · {yr.atRiskCount} at-risk
                </p>
              </div>
              <span className="font-mono text-sm font-black text-[#4F46E5]">{yr.avgReadinessPct}%</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export function CampusLeaderboardPanel({
  rows,
}: {
  rows: InstituteCohortRowInput[];
}) {
  const leaders = useMemo(() => buildCampusLeaderboard(rows, 20), [rows]);

  return (
    <Card className="p-4 sm:p-5 space-y-4">
      <div className="space-y-1">
        <Label className="inline-flex items-center gap-1.5 text-amber-600">
          <Trophy className="h-3.5 w-3.5" />
          Campus Leaderboard · Top 20 Placement Stars
        </Label>
        <h2 className="headline text-base sm:text-lg">
          Highest-Performing Builders on Campus
        </h2>
        <p className="text-xs text-[var(--ink-2)]">
          Ranked transparently by verified sprint tasks, role coverage, and placement readiness score.
        </p>
      </div>

      {leaders.length === 0 ? (
        <p className="text-xs text-[var(--ink-3)] font-semibold py-4 text-center">
          No student submissions yet.
        </p>
      ) : (
        <div className="space-y-2">
          {leaders.map((s) => (
            <div
              key={s.userId}
              className={`rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                s.rank <= 3
                  ? "border-amber-400/60 bg-amber-50/50 dark:bg-amber-950/20"
                  : "border-[var(--line-mid)] bg-[var(--surface)]"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-mono text-xs font-black ${
                    s.rank === 1
                      ? "bg-amber-400 text-slate-950"
                      : s.rank === 2
                        ? "bg-slate-300 text-slate-950"
                        : s.rank === 3
                          ? "bg-orange-300 text-slate-950"
                          : "bg-[var(--paper-2)] text-[var(--ink-2)]"
                  }`}
                >
                  #{s.rank}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-extrabold text-sm text-[var(--ink)] truncate">
                      {s.name}
                    </span>
                    <Mark color={s.badge === "Placement Star" ? "mint" : s.badge === "Sprint Leader" ? "blue" : "yellow"}>
                      <Award className="h-3 w-3 inline mr-0.5" />
                      {s.badge}
                    </Mark>
                  </div>
                  <p className="text-[11px] font-semibold text-[var(--ink-2)] truncate">
                    {s.department} ({s.graduationYear}) · {s.roleName} · Project #{s.projectNumber} · {s.completedTasksCount} tasks
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                <span className="font-mono text-sm font-black text-[#4F46E5] dark:text-[#A5B4FC]">
                  {s.readinessPct}% Ready
                </span>
                <Link
                  href={`/portfolio/${s.githubUsername}`}
                  className="btn press min-h-[36px] sm:!h-8 text-xs no-underline"
                >
                  Portfolio
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

export function WeeklyTargetAndNudgePanel({
  institutionName,
  rows,
  weeklyTarget,
  busy,
  onPublishTarget,
  onClearTarget,
  onNudgeAtRisk,
}: {
  institutionName: string;
  rows: InstituteCohortRowInput[];
  weeklyTarget?: InstitutionWeeklyTarget | null;
  busy: boolean;
  onPublishTarget: (payload: {
    title: string;
    description: string;
    dueDate: string;
    minTasksGoal: number;
  }) => Promise<void>;
  onClearTarget: () => Promise<void>;
  onNudgeAtRisk: (message: string) => Promise<number>;
}) {
  const [title, setTitle] = useState(
    weeklyTarget?.title || "Complete Qualifier Mock #1 + 3 Sprint Tasks"
  );
  const [description, setDescription] = useState(
    weeklyTarget?.description ||
      "Mandatory placement prep milestone before next week's company shortlisting."
  );
  const [dueDate, setDueDate] = useState(weeklyTarget?.dueDate || "Friday, 6:00 PM");
  const [minTasksGoal, setMinTasksGoal] = useState(weeklyTarget?.minTasksGoal || 3);
  const [nudgeMessage, setNudgeMessage] = useState(
    "Placement Cell Reminder: You have pending RoleLoop sprint tasks this week. Complete today's task & 1 Qualifier mock to stay eligible for upcoming drives."
  );
  const [nudgeResult, setNudgeResult] = useState<string | null>(null);
  const [copiedReminder, setCopiedReminder] = useState(false);

  const progress = useMemo(
    () => buildWeeklyTargetProgress(rows, weeklyTarget),
    [rows, weeklyTarget]
  );
  const atRiskCount = useMemo(
    () => rows.filter((r) => r.status === "at_risk").length,
    [rows]
  );

  async function handleSendNudge() {
    setNudgeResult(null);
    const count = await onNudgeAtRisk(nudgeMessage);
    setNudgeResult(
      count > 0
        ? `Sent instant in-app Placement Cell reminder to ${count} at-risk student(s).`
        : "0 at-risk students found right now — everyone is on track!"
    );
  }

  function handleCopyReminderText() {
    const text = buildAtRiskReminderText(rows, institutionName);
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedReminder(true);
    window.setTimeout(() => setCopiedReminder(false), 2000);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Feature #4: Weekly Campus Target Broadcaster */}
      <Card className="p-4 sm:p-5 space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5">
            <Label className="inline-flex items-center gap-1.5 text-[#4F46E5]">
              <Target className="h-3.5 w-3.5" />
              Weekly Campus Target Broadcaster
            </Label>
            <h3 className="headline text-base">Pin Official College Goal for Students</h3>
          </div>
          {weeklyTarget && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void onClearTarget()}
              className="btn press min-h-[36px] sm:!h-7 text-xs text-rose-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
        </div>

        {weeklyTarget && (
          <div className="rounded-xl border border-[#4F46E5]/30 bg-[#4F46E5]/8 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[var(--ink)]">{weeklyTarget.title}</span>
              <span className="font-mono text-[11px] font-black text-[#4F46E5]">
                {progress.completionPct}% met ({progress.completedCount}/{progress.totalCount})
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[var(--surface)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#4F46E5]"
                style={{ width: `${progress.completionPct}%` }}
              />
            </div>
            <p className="text-[11px] font-semibold text-[var(--ink-2)]">
              Due: {weeklyTarget.dueDate} · Goal: ≥{weeklyTarget.minTasksGoal} completed tasks
            </p>
          </div>
        )}

        <div className="space-y-2.5">
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Target title (e.g. Complete 3 SQL tasks + Qualifier Mock #2)"
            className="text-base sm:text-xs min-h-[40px] sm:min-h-0"
          />
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short instructions visible in every student's workspace..."
            className="w-full rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--surface)] p-2.5 text-base sm:text-xs"
          />
          <div className="grid grid-cols-2 gap-2">
            <Input
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              placeholder="Friday, 6:00 PM"
              className="text-base sm:text-xs min-h-[40px] sm:min-h-0"
            />
            <select
              value={minTasksGoal}
              onChange={(e) => setMinTasksGoal(Number(e.target.value))}
              className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--surface)] px-2.5 py-2 text-base sm:text-xs font-bold min-h-[40px] sm:min-h-0"
            >
              <option value={1}>Goal: 1+ task</option>
              <option value={3}>Goal: 3+ tasks</option>
              <option value={5}>Goal: 5+ tasks</option>
              <option value={10}>Goal: 10+ tasks</option>
            </select>
          </div>
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={busy || !title.trim()}
            onClick={() =>
              void onPublishTarget({ title, description, dueDate, minTasksGoal })
            }
            className="w-full justify-center min-h-[42px] sm:min-h-0"
          >
            <Megaphone className="h-3.5 w-3.5" />
            {weeklyTarget ? "Update Weekly Campus Target" : "Broadcast Weekly Target to Students"}
          </Button>
        </div>
      </Card>

      {/* Feature #5: At-Risk Bulk Nudge & WhatsApp/Email Reminder Generator */}
      <Card className="p-4 sm:p-5 space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5">
            <Label className="inline-flex items-center gap-1.5 text-rose-600">
              <Bell className="h-3.5 w-3.5" />
              At-Risk Student Bulk Nudge
            </Label>
            <h3 className="headline text-base">
              Follow Up with {atRiskCount} At-Risk Student(s)
            </h3>
          </div>
          <Mark color={atRiskCount > 0 ? "coral" : "mint"}>{atRiskCount} Flagged</Mark>
        </div>

        <textarea
          rows={3}
          value={nudgeMessage}
          onChange={(e) => setNudgeMessage(e.target.value)}
          className="w-full rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--surface)] p-2.5 text-base sm:text-xs"
        />

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={busy || atRiskCount === 0}
            onClick={() => void handleSendNudge()}
            className="flex-1 min-h-[42px] sm:min-h-0 justify-center"
          >
            <Bell className="h-3.5 w-3.5" />
            Nudge All At-Risk In-App
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleCopyReminderText}
            className="min-h-[42px] sm:min-h-0"
          >
            {copiedReminder ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedReminder ? "Copied List" : "Copy WhatsApp List"}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() =>
              downloadCsvFile(
                `roleloop-at-risk-students.csv`,
                buildAtRiskReminderCsv(rows)
              )
            }
            disabled={atRiskCount === 0}
            className="min-h-[42px] sm:min-h-0"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </Button>
        </div>

        {nudgeResult && (
          <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
            {nudgeResult}
          </p>
        )}
      </Card>
    </div>
  );
}

export function AcademicIntegrityCenterPanel({
  duplicateAlerts,
  pasteRiskAlerts,
  totalStudents,
}: {
  duplicateAlerts: Array<{
    id: string;
    studentAName: string;
    studentAGithub: string;
    studentBName: string;
    studentBGithub: string;
    taskTitle: string;
    similarityPct: number;
    excerpt: string;
  }>;
  pasteRiskAlerts: Array<{
    id: string;
    studentName: string;
    githubUsername: string;
    taskTitle: string;
    pasteRatioPct: number;
    runCount: number;
  }>;
  totalStudents: number;
}) {
  const summary = useMemo(
    () => buildIntegritySummary({ duplicateAlerts, pasteRiskAlerts, totalStudents }),
    [duplicateAlerts, pasteRiskAlerts, totalStudents]
  );

  return (
    <Card className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Label className="inline-flex items-center gap-1.5 text-emerald-600">
            <ShieldCheck className="h-3.5 w-3.5" />
            Academic Integrity &amp; Anti-Plagiarism Center
          </Label>
          <h2 className="headline text-base sm:text-lg">
            Verify Genuine Student Work Before Recruiter Drives
          </h2>
        </div>
        <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] px-4 py-2 text-center">
          <p className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)]">
            Campus Integrity Score
          </p>
          <p
            className={`text-2xl font-black font-mono ${
              summary.band === "excellent"
                ? "text-emerald-600"
                : summary.band === "watch"
                  ? "text-amber-600"
                  : "text-rose-600"
            }`}
          >
            {summary.integrityScorePct}%
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5 text-center">
        <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] p-3">
          <p className="font-mono text-lg font-black text-[var(--ink)]">{summary.duplicateCount}</p>
          <p className="text-[11px] font-bold text-[var(--ink-3)]">Duplicate Code</p>
        </div>
        <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] p-3">
          <p className="font-mono text-lg font-black text-[var(--ink)]">{summary.pasteRiskCount}</p>
          <p className="text-[11px] font-bold text-[var(--ink-3)]">High Paste Risk</p>
        </div>
        <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] p-3">
          <p className="font-mono text-lg font-black text-rose-600">{summary.highSeverityCount}</p>
          <p className="text-[11px] font-bold text-[var(--ink-3)]">High Severity</p>
        </div>
      </div>

      {duplicateAlerts.length === 0 && pasteRiskAlerts.length === 0 ? (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 flex items-center gap-3">
          <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0" />
          <p className="text-xs font-bold text-emerald-800 dark:text-emerald-200">
            100% clean cohort — zero duplicate code submissions or abnormal copy-paste alerts detected.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {duplicateAlerts.map((a) => (
            <div
              key={a.id}
              className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-3 space-y-1 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-extrabold text-rose-700 dark:text-rose-300">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  {a.studentAName} ↔ {a.studentBName}
                </span>
                <Mark color="coral">{a.similarityPct}% Match</Mark>
              </div>
              <p className="font-semibold text-[var(--ink-2)]">{a.taskTitle}</p>
            </div>
          ))}
          {pasteRiskAlerts.map((p) => (
            <div
              key={p.id}
              className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div>
                <span className="inline-flex items-center gap-1.5 font-extrabold text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {p.studentName} (@{p.githubUsername})
                </span>
                <p className="text-[var(--ink-2)]">{p.taskTitle}</p>
              </div>
              <Mark color="yellow">
                {p.pasteRatioPct}% pasted · {p.runCount} runs
              </Mark>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
