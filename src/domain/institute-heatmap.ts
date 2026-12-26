import type { CareerTrackId, RoleId } from "./types";

export type SkillTrackId =
  | "backend_apis"
  | "frontend_ui"
  | "sql_databases"
  | "automation_qa"
  | "cloud_devops_sec"
  | "ai_agentic";

export type SkillHeatmapBand = "strong" | "developing" | "gap";

export interface SkillTrackDefinition {
  id: SkillTrackId;
  label: string;
}

export const PLACEMENT_SKILL_TRACKS: SkillTrackDefinition[] = [
  { id: "backend_apis", label: "Backend APIs" },
  { id: "frontend_ui", label: "Frontend & UI" },
  { id: "sql_databases", label: "SQL & Databases" },
  { id: "automation_qa", label: "Automation & QA" },
  { id: "cloud_devops_sec", label: "Cloud, DevOps & Sec" },
  { id: "ai_agentic", label: "AI & Agentic AI" },
];

export interface HeatmapStudentInput {
  roleId?: RoleId | string;
  roleName?: string;
  projectNumber?: number;
  projectsCompleted?: number;
  rolesCovered?: number;
  completedTasksCount?: number;
  missedCount?: number;
  status?: "active" | "at_risk" | "specialized";
  readinessScorePct?: number;
  atsScorePct?: number;
  interviewScorePct?: number;
  qualifierPassed?: boolean;
  preferredTechStack?: string;
  careerTrack?: CareerTrackId | string;
  user?: {
    preferredTechStack?: string;
    preferredLanguage?: string;
    careerTrack?: string;
    placementDiagnosticScore?: number;
  };
}

export interface SkillTrackHeatmapRow {
  trackId: SkillTrackId;
  trackLabel: string;
  studentCount: number;
  avgScorePct: number;
  readyCount: number;
  needsFocusCount: number;
  band: SkillHeatmapBand;
}

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function classifyHeatmapBand(avgScorePct: number): SkillHeatmapBand {
  if (avgScorePct >= 75) return "strong";
  if (avgScorePct >= 50) return "developing";
  return "gap";
}

function computeStudentReadinessPct(row: HeatmapStudentInput): number {
  if (typeof row.readinessScorePct === "number" && Number.isFinite(row.readinessScorePct)) {
    return clampPct(row.readinessScorePct);
  }

  const explicitSignals: number[] = [];
  if (typeof row.atsScorePct === "number" && Number.isFinite(row.atsScorePct)) {
    explicitSignals.push(clampPct(row.atsScorePct));
  }
  if (typeof row.interviewScorePct === "number" && Number.isFinite(row.interviewScorePct)) {
    explicitSignals.push(clampPct(row.interviewScorePct));
  }
  const diag = row.user?.placementDiagnosticScore;
  if (typeof diag === "number" && Number.isFinite(diag)) {
    explicitSignals.push(clampPct(diag));
  }

  const hasSprintFields =
    typeof row.projectNumber === "number" ||
    typeof row.projectsCompleted === "number" ||
    typeof row.rolesCovered === "number" ||
    typeof row.completedTasksCount === "number" ||
    typeof row.status === "string";

  const projectsDone =
    typeof row.projectsCompleted === "number" && Number.isFinite(row.projectsCompleted)
      ? Math.max(0, row.projectsCompleted)
      : Math.max(0, (row.projectNumber ?? 1) - 1);
  const projectPts = Math.min(35, projectsDone * 7);
  const rolesPts = Math.min(25, Math.round((Math.max(0, row.rolesCovered ?? 1) / 14) * 25));
  const taskPts = Math.min(20, Math.max(0, row.completedTasksCount ?? 0) * 4);
  const statusPts = row.status === "specialized" ? 15 : row.status === "active" ? 15 : 0;
  const qualifierPts = row.qualifierPassed ? 15 : 0;
  const missedPenalty = Math.min(30, Math.max(0, row.missedCount ?? 0) * 10);

  const sprintScore = clampPct(
    projectPts + rolesPts + taskPts + statusPts + qualifierPts - missedPenalty
  );

  if (explicitSignals.length > 0) {
    const signalAvg =
      explicitSignals.reduce((sum, val) => sum + val, 0) / explicitSignals.length;
    if (!hasSprintFields) {
      return clampPct(signalAvg);
    }
    return clampPct(signalAvg * 0.6 + sprintScore * 0.4);
  }

  return sprintScore;
}

function resolveStudentSkillTracks(row: HeatmapStudentInput): SkillTrackId[] {
  const tracks = new Set<SkillTrackId>();
  const role = String(row.roleId ?? "").toLowerCase();
  const roleName = String(row.roleName ?? "").toLowerCase();
  const careerTrack = String(row.careerTrack ?? row.user?.careerTrack ?? "").toLowerCase();
  const lang = String(row.user?.preferredLanguage ?? "").toLowerCase();
  const tech = String(row.preferredTechStack ?? row.user?.preferredTechStack ?? "").toLowerCase();
  const combinedText = `${role} ${roleName} ${tech}`;

  // 1. Primary RoleId mapping across the 14 MNC squad roles
  if (role === "backend" || role === "designer" || role === "ba" || role === "po") {
    tracks.add("backend_apis");
  }
  if (role === "frontend" || role === "ui_ux") {
    tracks.add("frontend_ui");
  }
  if (role === "data_eng") {
    tracks.add("sql_databases");
  }
  if (role === "manual_qa" || role === "auto_qa" || role === "test_lead") {
    tracks.add("automation_qa");
  }
  if (role === "devops" || role === "prod_ops" || role === "security" || role === "scrum_master") {
    tracks.add("cloud_devops_sec");
  }

  // 2. Career track alignment
  if (careerTrack === "fullstack_backend") {
    tracks.add("backend_apis");
  } else if (careerTrack === "frontend_ui") {
    tracks.add("frontend_ui");
  } else if (careerTrack === "data_ai") {
    tracks.add("sql_databases");
    tracks.add("ai_agentic");
  } else if (careerTrack === "qa_devops_sec") {
    tracks.add("automation_qa");
    tracks.add("cloud_devops_sec");
  } else if (careerTrack === "full_14_rotation") {
    for (const def of PLACEMENT_SKILL_TRACKS) {
      tracks.add(def.id);
    }
  }

  // 3. Language & stack keyword matching
  if (lang === "java" || lang === "python" || /\b(backend|api|rest|spring|fastapi|node|express)\b/.test(combinedText)) {
    tracks.add("backend_apis");
  }
  if (lang === "javascript" || /\b(frontend|react|next\.?js|ui|ux|tailwind|css|typescript)\b/.test(combinedText)) {
    tracks.add("frontend_ui");
  }
  if (lang === "sql" || /\b(sql|postgres|mysql|database|mongo|redis|data)\b/.test(combinedText)) {
    tracks.add("sql_databases");
  }
  if (/\b(qa|playwright|selenium|cypress|vitest|junit|testing|automation)\b/.test(combinedText)) {
    tracks.add("automation_qa");
  }
  if (lang === "cloud_devops" || /\b(cloud|devops|docker|kubernetes|k8s|aws|gcp|azure|ci\/cd|appsec|security|sre)\b/.test(combinedText)) {
    tracks.add("cloud_devops_sec");
  }
  if (/\b(ai|agent|agentic|llm|rag|genai|ml|langchain|mcp|prompt)\b/.test(combinedText)) {
    tracks.add("ai_agentic");
  }

  if (tracks.size === 0) {
    tracks.add("backend_apis");
  }

  return Array.from(tracks);
}

/**
 * Aggregates student cohort roles, project/task progress, and readiness signals
 * across the 6 Placement Skill Tracks for the Institute Placement Hub.
 */
export function buildCohortSkillHeatmap(
  studentRows: HeatmapStudentInput[] | null | undefined
): SkillTrackHeatmapRow[] {
  const rows = Array.isArray(studentRows) ? studentRows : [];
  const buckets = new Map<
    SkillTrackId,
    { totalScore: number; studentCount: number; readyCount: number; needsFocusCount: number }
  >();

  for (const def of PLACEMENT_SKILL_TRACKS) {
    buckets.set(def.id, {
      totalScore: 0,
      studentCount: 0,
      readyCount: 0,
      needsFocusCount: 0,
    });
  }

  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    const score = computeStudentReadinessPct(row);
    const assignedTracks = resolveStudentSkillTracks(row);
    for (const trackId of assignedTracks) {
      const bucket = buckets.get(trackId);
      if (!bucket) continue;
      bucket.studentCount += 1;
      bucket.totalScore += score;
      if (score >= 75) {
        bucket.readyCount += 1;
      }
      if (score < 50 || row.status === "at_risk") {
        bucket.needsFocusCount += 1;
      }
    }
  }

  return PLACEMENT_SKILL_TRACKS.map((def) => {
    const bucket = buckets.get(def.id)!;
    const avgScorePct =
      bucket.studentCount === 0
        ? 0
        : clampPct(bucket.totalScore / bucket.studentCount);
    return {
      trackId: def.id,
      trackLabel: def.label,
      studentCount: bucket.studentCount,
      avgScorePct,
      readyCount: bucket.readyCount,
      needsFocusCount: bucket.needsFocusCount,
      band: classifyHeatmapBand(avgScorePct),
    };
  });
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

function formatBandLabel(band: SkillHeatmapBand): string {
  if (band === "strong") return "Strong";
  if (band === "developing") return "Developing";
  return "Focus Needed";
}

/**
 * Generates an RFC-4180 CSV export (with formula-injection protection)
 * of the 6-track Cohort Skill-Gap Heatmap.
 */
export function buildHeatmapCsv(
  heatmap: SkillTrackHeatmapRow[],
  cohortName = "Cohort"
): string {
  const header = [
    "Cohort",
    "Skill Track",
    "Students",
    "Avg Readiness %",
    "Ready (>=75%)",
    "Needs Focus (<50%)",
    "Band",
  ].join(",");

  const safeRows = Array.isArray(heatmap) ? heatmap : [];
  const lines = safeRows.map((row) =>
    [
      escapeCsvCell(cohortName),
      escapeCsvCell(row.trackLabel),
      escapeCsvCell(row.studentCount),
      escapeCsvCell(`${row.avgScorePct}%`),
      escapeCsvCell(row.readyCount),
      escapeCsvCell(row.needsFocusCount),
      escapeCsvCell(formatBandLabel(row.band)),
    ].join(",")
  );

  return [header, ...lines].join("\n");
}
