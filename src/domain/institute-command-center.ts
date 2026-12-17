import type { InstitutionWeeklyTarget, RoleId, User } from "./types";

export interface InstituteCohortRowInput {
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

export interface PlacementShortlistCriteria {
  minReadinessPct: number;
  minCompletedTasks: number;
  roleId: string; // "all" or RoleId
  department: string; // "all" or department string
  graduationYear: string; // "all" or year string
  status: "all" | "active" | "at_risk" | "specialized";
}

export interface ShortlistedStudentRow extends InstituteCohortRowInput {
  readinessPct: number;
  departmentLabel: string;
}

export interface DepartmentComparisonRow {
  department: string;
  studentCount: number;
  activeCount: number;
  activePct: number;
  interviewReadyCount: number;
  atRiskCount: number;
  avgReadinessPct: number;
  avgTasksCompleted: number;
  topStudentName: string;
}

export interface GraduationYearRow {
  graduationYear: number;
  studentCount: number;
  avgReadinessPct: number;
  interviewReadyCount: number;
  atRiskCount: number;
}

export interface CampusLeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  githubUsername: string;
  department: string;
  graduationYear: number;
  roleName: string;
  projectNumber: number;
  completedTasksCount: number;
  rolesCovered: number;
  readinessPct: number;
  badge: "Placement Star" | "Sprint Leader" | "Rising Builder";
}

export interface IntegritySummary {
  integrityScorePct: number;
  totalFlaggedStudents: number;
  duplicateCount: number;
  pasteRiskCount: number;
  highSeverityCount: number;
  band: "excellent" | "watch" | "action_needed";
}

export interface WeeklyTargetProgress {
  completedCount: number;
  totalCount: number;
  completionPct: number;
  remainingCount: number;
}

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function csvEscape(value: string | number | null | undefined): string {
  const raw = String(value ?? "");
  const s = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function normalizeDepartmentLabel(raw?: string): string {
  const cleaned = (raw ?? "").trim();
  if (!cleaned) return "General / CSE";
  return cleaned;
}

export function computeStudentPlacementScore(row: InstituteCohortRowInput): number {
  const projectsDone = Math.max(0, (row.projectNumber ?? 1) - 1);
  const projectPts = Math.min(30, projectsDone * 8);
  const taskPts = Math.min(35, Math.max(0, row.completedTasksCount ?? 0) * 5);
  const rolePts = Math.min(20, Math.round((Math.max(1, row.rolesCovered ?? 1) / 14) * 20));
  const statusPts = row.status === "specialized" ? 15 : row.status === "active" ? 12 : 0;
  const rawDiag = (row.user as User & { placementDiagnosticScore?: number })
    .placementDiagnosticScore;
  const diagPts =
    typeof rawDiag === "number" && Number.isFinite(rawDiag)
      ? Math.round(clampPct(rawDiag) * 0.15)
      : 0;
  const missedPenalty = Math.min(30, Math.max(0, row.missedCount ?? 0) * 10);

  return clampPct(projectPts + taskPts + rolePts + statusPts + diagPts - missedPenalty);
}

export function filterPlacementShortlist(
  rows: InstituteCohortRowInput[],
  criteria: PlacementShortlistCriteria
): ShortlistedStudentRow[] {
  const minReadiness = Math.max(0, Math.min(100, Number(criteria.minReadinessPct) || 0));
  const minTasks = Math.max(0, Number(criteria.minCompletedTasks) || 0);

  return rows
    .map((row) => ({
      ...row,
      readinessPct: computeStudentPlacementScore(row),
      departmentLabel: normalizeDepartmentLabel(row.user.department),
    }))
    .filter((row) => {
      if (row.readinessPct < minReadiness) return false;
      if (row.completedTasksCount < minTasks) return false;
      if (criteria.roleId !== "all" && row.roleId !== criteria.roleId) return false;
      if (criteria.department !== "all" && row.departmentLabel !== criteria.department) return false;
      if (
        criteria.graduationYear !== "all" &&
        String(row.user.graduationYear) !== String(criteria.graduationYear)
      ) {
        return false;
      }
      if (criteria.status !== "all" && row.status !== criteria.status) return false;
      return true;
    })
    .sort((a, b) => {
      if (b.readinessPct !== a.readinessPct) return b.readinessPct - a.readinessPct;
      if (b.completedTasksCount !== a.completedTasksCount) {
        return b.completedTasksCount - a.completedTasksCount;
      }
      return a.user.name.localeCompare(b.user.name);
    });
}

export function buildShortlistCsv(
  rows: ShortlistedStudentRow[],
  driveName = "Campus Placement Drive"
): string {
  const header = [
    "Drive Name",
    "Student Name",
    "Email",
    "Department",
    "Graduation Year",
    "Role",
    "Readiness %",
    "Completed Tasks",
    "Project #",
    "Roles Covered",
    "Status",
    "Portfolio URL",
  ].join(",");

  const lines = rows.map((row) =>
    [
      csvEscape(driveName),
      csvEscape(row.user.name),
      csvEscape(row.user.email),
      csvEscape(row.departmentLabel),
      csvEscape(row.user.graduationYear),
      csvEscape(row.roleName),
      csvEscape(`${row.readinessPct}%`),
      csvEscape(row.completedTasksCount),
      csvEscape(`Project ${row.projectNumber}`),
      csvEscape(`${row.rolesCovered}/14`),
      csvEscape(row.status),
      csvEscape(`https://www.roleloop.in/portfolio/${row.user.githubUsername}`),
    ].join(",")
  );

  return [header, ...lines].join("\n");
}

export function buildDepartmentComparison(
  rows: InstituteCohortRowInput[]
): DepartmentComparisonRow[] {
  const map = new Map<string, ShortlistedStudentRow[]>();
  for (const row of rows) {
    const dept = normalizeDepartmentLabel(row.user.department);
    const enriched: ShortlistedStudentRow = {
      ...row,
      readinessPct: computeStudentPlacementScore(row),
      departmentLabel: dept,
    };
    const list = map.get(dept) ?? [];
    list.push(enriched);
    map.set(dept, list);
  }

  return Array.from(map.entries())
    .map(([department, list]) => {
      const studentCount = list.length;
      const activeCount = list.filter((r) => r.status !== "at_risk").length;
      const interviewReadyCount = list.filter((r) => r.readinessPct >= 65).length;
      const atRiskCount = list.filter((r) => r.status === "at_risk").length;
      const avgReadinessPct =
        studentCount > 0
          ? Math.round(list.reduce((s, r) => s + r.readinessPct, 0) / studentCount)
          : 0;
      const avgTasksCompleted =
        studentCount > 0
          ? Number(
              (list.reduce((s, r) => s + r.completedTasksCount, 0) / studentCount).toFixed(1)
            )
          : 0;
      const top = [...list].sort((a, b) => b.readinessPct - a.readinessPct)[0];
      return {
        department,
        studentCount,
        activeCount,
        activePct: studentCount > 0 ? Math.round((activeCount / studentCount) * 100) : 0,
        interviewReadyCount,
        atRiskCount,
        avgReadinessPct,
        avgTasksCompleted,
        topStudentName: top?.user.name ?? "—",
      };
    })
    .sort((a, b) => b.avgReadinessPct - a.avgReadinessPct || b.studentCount - a.studentCount);
}

export function buildGraduationYearComparison(
  rows: InstituteCohortRowInput[]
): GraduationYearRow[] {
  const map = new Map<number, ShortlistedStudentRow[]>();
  for (const row of rows) {
    const yr = Number(row.user.graduationYear) || 2026;
    const enriched: ShortlistedStudentRow = {
      ...row,
      readinessPct: computeStudentPlacementScore(row),
      departmentLabel: normalizeDepartmentLabel(row.user.department),
    };
    const list = map.get(yr) ?? [];
    list.push(enriched);
    map.set(yr, list);
  }

  return Array.from(map.entries())
    .map(([graduationYear, list]) => ({
      graduationYear,
      studentCount: list.length,
      avgReadinessPct:
        list.length > 0
          ? Math.round(list.reduce((s, r) => s + r.readinessPct, 0) / list.length)
          : 0,
      interviewReadyCount: list.filter((r) => r.readinessPct >= 65).length,
      atRiskCount: list.filter((r) => r.status === "at_risk").length,
    }))
    .sort((a, b) => a.graduationYear - b.graduationYear);
}

export function buildCampusLeaderboard(
  rows: InstituteCohortRowInput[],
  limit = 20
): CampusLeaderboardEntry[] {
  const sorted = rows
    .map((row) => ({
      row,
      readinessPct: computeStudentPlacementScore(row),
    }))
    .sort((a, b) => {
      if (b.readinessPct !== a.readinessPct) return b.readinessPct - a.readinessPct;
      if (b.row.completedTasksCount !== a.row.completedTasksCount) {
        return b.row.completedTasksCount - a.row.completedTasksCount;
      }
      return b.row.rolesCovered - a.row.rolesCovered;
    })
    .slice(0, Math.max(1, limit));

  return sorted.map((item, idx) => {
    const badge: CampusLeaderboardEntry["badge"] =
      item.readinessPct >= 75
        ? "Placement Star"
        : item.row.completedTasksCount >= 3
          ? "Sprint Leader"
          : "Rising Builder";
    return {
      rank: idx + 1,
      userId: item.row.user.id,
      name: item.row.user.name,
      githubUsername: item.row.user.githubUsername,
      department: normalizeDepartmentLabel(item.row.user.department),
      graduationYear: item.row.user.graduationYear,
      roleName: item.row.roleName,
      projectNumber: item.row.projectNumber,
      completedTasksCount: item.row.completedTasksCount,
      rolesCovered: item.row.rolesCovered,
      readinessPct: item.readinessPct,
      badge,
    };
  });
}

export function buildAtRiskReminderText(
  rows: InstituteCohortRowInput[],
  institutionName: string
): string {
  const atRisk = rows.filter((r) => r.status === "at_risk");
  if (atRisk.length === 0) {
    return `${institutionName}: Great news — 0 students are currently flagged At-Risk on RoleLoop.`;
  }
  const lines = atRisk.slice(0, 50).map(
    (r, idx) =>
      `${idx + 1}. ${r.user.name} (${normalizeDepartmentLabel(r.user.department)}, ${r.user.graduationYear}) — ${r.user.email} | Missed: ${r.missedCount} | Role: ${r.roleName}`
  );
  return [
    `[${institutionName} · Placement Cell Reminder]`,
    `${atRisk.length} student(s) need sprint follow-up on RoleLoop:`,
    ...lines,
    `Action: Please complete today's sprint task & Qualifier mock on https://www.roleloop.in/workspace`,
  ].join("\n");
}

export function buildAtRiskReminderCsv(rows: InstituteCohortRowInput[]): string {
  const atRisk = rows.filter((r) => r.status === "at_risk");
  const header = [
    "Student Name",
    "Email",
    "Department",
    "Graduation Year",
    "Role",
    "Missed Tasks",
    "Completed Tasks",
    "Readiness %",
  ].join(",");
  const lines = atRisk.map((r) =>
    [
      csvEscape(r.user.name),
      csvEscape(r.user.email),
      csvEscape(normalizeDepartmentLabel(r.user.department)),
      csvEscape(r.user.graduationYear),
      csvEscape(r.roleName),
      csvEscape(r.missedCount),
      csvEscape(r.completedTasksCount),
      csvEscape(`${computeStudentPlacementScore(r)}%`),
    ].join(",")
  );
  return [header, ...lines].join("\n");
}

export function buildIntegritySummary(params: {
  duplicateAlerts: Array<{
    studentAGithub: string;
    studentBGithub: string;
    similarityPct: number;
  }>;
  pasteRiskAlerts: Array<{
    githubUsername: string;
    pasteRatioPct: number;
  }>;
  totalStudents: number;
}): IntegritySummary {
  const flagged = new Set<string>();
  let highSeverityCount = 0;

  for (const d of params.duplicateAlerts) {
    flagged.add(d.studentAGithub);
    flagged.add(d.studentBGithub);
    if (d.similarityPct >= 90) highSeverityCount += 1;
  }
  for (const p of params.pasteRiskAlerts) {
    flagged.add(p.githubUsername);
    if (p.pasteRatioPct >= 85) highSeverityCount += 1;
  }

  const totalStudents = Math.max(1, params.totalStudents);
  const flaggedRatio = flagged.size / totalStudents;
  const integrityScorePct = clampPct(100 - Math.round(flaggedRatio * 100));
  const band: IntegritySummary["band"] =
    integrityScorePct >= 90
      ? "excellent"
      : integrityScorePct >= 75
        ? "watch"
        : "action_needed";

  return {
    integrityScorePct,
    totalFlaggedStudents: flagged.size,
    duplicateCount: params.duplicateAlerts.length,
    pasteRiskCount: params.pasteRiskAlerts.length,
    highSeverityCount,
    band,
  };
}

export function buildWeeklyTargetProgress(
  rows: InstituteCohortRowInput[],
  target: InstitutionWeeklyTarget | null | undefined
): WeeklyTargetProgress {
  const totalCount = rows.length;
  if (!target || totalCount === 0) {
    return {
      completedCount: 0,
      totalCount,
      completionPct: 0,
      remainingCount: totalCount,
    };
  }
  const goal = Math.max(1, Number(target.minTasksGoal) || 1);
  const completedCount = rows.filter((r) => r.completedTasksCount >= goal).length;
  const completionPct = clampPct((completedCount / totalCount) * 100);
  return {
    completedCount,
    totalCount,
    completionPct,
    remainingCount: Math.max(0, totalCount - completedCount),
  };
}
