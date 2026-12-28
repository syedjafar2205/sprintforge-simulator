import { NextResponse } from "next/server";
import { verifyPublicGithubPrUrl } from "../../../domain/github-verify";
import { MAX_PROJECTS } from "../../../domain/progression";
import { ROLE_CATALOG } from "../../../domain/roles";
import type {
  CiStatus,
  PaceMode,
  PreferredProjectLanguage,
  ProcessAuditEntry,
  ProcessStageState,
  ProjectRepoFile,
  QualityGateReport,
  RoleId,
} from "../../../domain/types";
import {
  isSafeHttpsUrl,
  parseBoundedJson,
  readVerifiedSessionFromRequest,
  sanitizeSubmissionPayload,
  sanitizeText,
} from "../../../domain/security";
import { runInWorkerBackground } from "../../../repositories/pg-adapter";
import { getCachedValue, invalidateCachePrefix, setCachedValue } from "../../../lib/response-cache";
import { checkDistributedRateLimit } from "../../../repositories/auth-state";
import { enforceStudentPlanAccess } from "../../../lib/plan-guard";
import { dispatchRoleLoopWorkflowEvent } from "../../../domain/workflows/engine";
import { resolveWorkflowTenantId } from "../../../domain/workflows/types";
import {
  ensurePostgresSeededOnce,
  fastTrackStudentPlacement,
  flushPendingPgWrites,
  getStudentDailyWorkspace,
  hydrateStudentWorkspaceFromPostgres,
  listUsers,
  saveStudentProjectRepoSnapshot,
  selectStudentProject,
  setStudentPaceModeInStore,
  setStudentPreferredLanguage,
  submitStudentDailyTask,
  switchSandboxRole,
  unlockBonusDayInStore,
} from "../../../repositories/store";

const ALLOWED_PROJECT_LANGUAGES = new Set<PreferredProjectLanguage>([
  "python",
  "java",
  "javascript",
  "sql",
  "cloud_devops",
]);

const ALLOWED_CI_STATUS = new Set<CiStatus>([
  "not_required",
  "pending",
  "passed",
  "failed",
]);

export async function GET(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json(
      { error: "Student authentication required" },
      { status: 401 }
    );
  }
  if (!(await checkDistributedRateLimit(`daily-get:${session.id}`, 180, 60_000))) {
    return NextResponse.json(
      { error: "Too many workspace requests. Please wait a moment." },
      { status: 429 }
    );
  }
  const cacheKey = `daily:${session.id}`;
  if (!process.env.VITEST) {
    const cached = getCachedValue<ReturnType<typeof getStudentDailyWorkspace>>(cacheKey);
    if (cached) {
      return NextResponse.json(cached);
    }
  }
  let scopedOk = false;
  try {
    scopedOk = await hydrateStudentWorkspaceFromPostgres(session.id, { throwOnDbError: true });
  } catch (err) {
    console.warn("GET /api/daily transient DB error:", err instanceof Error ? err.message : String(err));
    return NextResponse.json(
      { error: "Temporary database error. Please retry." },
      { status: 503 }
    );
  }
  if (!scopedOk) {
    await ensurePostgresSeededOnce();
  }
  const blockedGet = enforceStudentPlanAccess(session);
  if (blockedGet) return blockedGet;
  const userId = session.id;
  try {
    const payload = getStudentDailyWorkspace(userId);
    if (!process.env.VITEST) {
      setCachedValue(cacheKey, payload, 10_000);
    }
    return NextResponse.json(payload);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "User not found";
    const res = NextResponse.json(
      { error: "Session expired or database reset. Please sign in again." },
      { status: /not found/i.test(msg) ? 401 : 404 }
    );
    if (/not found/i.test(msg)) {
      res.cookies.delete("roleloop_session");
    }
    return res;
  }
}

export async function POST(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json(
      { error: "Student authentication required" },
      { status: 401 }
    );
  }
  if (!(await checkDistributedRateLimit(`daily-get:${session.id}`, 180, 60_000))) {
    return NextResponse.json(
      { error: "Too many workspace requests. Please wait a moment." },
      { status: 429 }
    );
  }
  const effectiveUserId = session.id;
  if (!(await checkDistributedRateLimit(`daily:${effectiveUserId}`, 120, 60_000))) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a moment." },
      { status: 429 }
    );
  }
  const scopedOk = await hydrateStudentWorkspaceFromPostgres(effectiveUserId);
  if (!scopedOk) {
    await ensurePostgresSeededOnce();
  }
  const blockedPost = enforceStudentPlanAccess(session);
  if (blockedPost) return blockedPost;
  invalidateCachePrefix(`daily:${effectiveUserId}`);
  try {
    const parsedReq = await parseBoundedJson<{
      action:
        | "submit"
        | "unlock_bonus_day"
        | "set_pace_mode"
        | "switch_sandbox_role"
        | "select_role"
        | "select_project"
        | "set_language"
        | "placement_fast_track"
        | "save_repo_snapshot";
      paceMode?: PaceMode;
      preferredLanguage?: PreferredProjectLanguage;
      userId?: string;
      taskId?: string;
      subItemId?: string;
      roleId?: RoleId;
      targetProjectNumber?: 11 | 41;
      diagnosticScore?: number;
      preferredTechStack?: string;
      payload?: Record<string, unknown>;
      ciStatus?: CiStatus;
      projectNumber?: number;
      sprintNumber?: number;
      files?: ProjectRepoFile[];
      qualityReport?: QualityGateReport;
      processStages?: ProcessStageState[];
      auditLog?: ProcessAuditEntry[];
    }>(request, 131_072);
    if (!parsedReq.ok) {
      return NextResponse.json({ error: parsedReq.error }, { status: parsedReq.status });
    }
    const body = parsedReq.data;

    if (body.action === "set_language") {
      if (!body.preferredLanguage || !ALLOWED_PROJECT_LANGUAGES.has(body.preferredLanguage)) {
        return NextResponse.json(
          { error: "Valid preferredLanguage is required" },
          { status: 400 }
        );
      }
      const workspace = setStudentPreferredLanguage(effectiveUserId, body.preferredLanguage);
      await flushPendingPgWrites();
      return NextResponse.json({ workspace });
    }

    if (body.action === "switch_sandbox_role" || body.action === "select_role") {
      if (!body.roleId || !(body.roleId in ROLE_CATALOG)) {
        return NextResponse.json({ error: "Valid roleId is required" }, { status: 400 });
      }
      const validLang =
        body.preferredLanguage && ALLOWED_PROJECT_LANGUAGES.has(body.preferredLanguage)
          ? body.preferredLanguage
          : undefined;
      const workspace = switchSandboxRole(effectiveUserId, body.roleId, validLang);
      await flushPendingPgWrites();
      return NextResponse.json({ workspace });
    }

    if (body.action === "select_project") {
      const targetProj = Math.max(1, Math.min(MAX_PROJECTS, Number(body.projectNumber ?? 1) || 1));
      if (targetProj > 1) {
        const proErr = enforceStudentPlanAccess(session, "pro_projects");
        if (proErr) return proErr;
      }
      const validLang =
        body.preferredLanguage && ALLOWED_PROJECT_LANGUAGES.has(body.preferredLanguage)
          ? body.preferredLanguage
          : undefined;
      const workspace = selectStudentProject(effectiveUserId, targetProj, validLang);
      await flushPendingPgWrites();
      return NextResponse.json({ workspace });
    }

    if (body.action === "unlock_bonus_day") {
      const workspace = unlockBonusDayInStore(effectiveUserId);
      await flushPendingPgWrites();
      return NextResponse.json({ workspace });
    }

    if (body.action === "set_pace_mode") {
      if (body.paceMode !== "express_5d" && body.paceMode !== "full_sprint") {
        return NextResponse.json(
          { error: "paceMode must be express_5d or full_sprint" },
          { status: 400 }
        );
      }
      const wsBefore = getStudentDailyWorkspace(effectiveUserId);
      if (wsBefore.progress.projectNumber > 4) {
        const proErr = enforceStudentPlanAccess(session, "pro_projects");
        if (proErr) return proErr;
      }
      const workspace = setStudentPaceModeInStore(effectiveUserId, body.paceMode);
      await flushPendingPgWrites();
      return NextResponse.json({ workspace });
    }

    if (body.action === "save_repo_snapshot") {
      const rawFiles = Array.isArray(body.files) ? body.files.slice(0, 16) : [];
      const cleanFiles: ProjectRepoFile[] = rawFiles
        .filter((f) => f && typeof f.path === "string" && typeof f.content === "string")
        .map((f) => ({
          path: sanitizeText(f.path, 160),
          language: f.language ?? "ts",
          content: f.content.slice(0, 20_000),
          folder: f.folder ? sanitizeText(f.folder, 60) : undefined,
        }));
      const projectNum = Math.max(1, Math.min(MAX_PROJECTS, Number(body.projectNumber ?? 1) || 1));
      if (projectNum > 1) {
        const proErr = enforceStudentPlanAccess(session, "pro_projects");
        if (proErr) return proErr;
      }
      const sprintNum = Math.max(1, Math.min(5, Number(body.sprintNumber ?? 1) || 1));
      const roleId: RoleId =
        body.roleId && body.roleId in ROLE_CATALOG ? body.roleId : "frontend";
      const snapshot = saveStudentProjectRepoSnapshot(effectiveUserId, {
        projectNumber: projectNum,
        sprintNumber: sprintNum,
        roleId,
        files: cleanFiles,
        qualityReport: body.qualityReport,
        processStages: Array.isArray(body.processStages)
          ? body.processStages.slice(0, 6)
          : undefined,
        auditLog: Array.isArray(body.auditLog)
          ? body.auditLog.slice(0, 40)
          : undefined,
      });
      await flushPendingPgWrites();
      return NextResponse.json({ snapshot });
    }

    if (body.action === "placement_fast_track") {
      const proErr = enforceStudentPlanAccess(session, "pro_projects");
      if (proErr) return proErr;
      if (body.targetProjectNumber !== 11 && body.targetProjectNumber !== 41) {
        return NextResponse.json(
          { error: "Pass 2+ diagnostic questions to fast-track to Project 11 or 41." },
          { status: 400 }
        );
      }
      const workspace = fastTrackStudentPlacement(
        effectiveUserId,
        body.targetProjectNumber,
        Math.max(0, Math.min(100, Number(body.diagnosticScore ?? 0) || 0)),
        typeof body.preferredTechStack === "string"
          ? sanitizeText(body.preferredTechStack, 120)
          : undefined
      );
      await flushPendingPgWrites();
      return NextResponse.json({ workspace });
    }

    if (body.action === "submit") {
      if (!body.taskId || typeof body.taskId !== "string") {
        return NextResponse.json({ error: "taskId is required" }, { status: 400 });
      }
      const rawPayload =
        body.payload && typeof body.payload === "object" ? body.payload : {};
      const cleanPayload = sanitizeSubmissionPayload(rawPayload, 8000);
      cleanPayload.notes =
        typeof cleanPayload.notes === "string" ? cleanPayload.notes : "";
      if (typeof rawPayload.prUrl === "string" && rawPayload.prUrl.trim()) {
        if (!isSafeHttpsUrl(rawPayload.prUrl)) {
          return NextResponse.json(
            { error: "Invalid PR URL scheme; must be http(s)://" },
            { status: 400 }
          );
        }
        cleanPayload.prUrl = rawPayload.prUrl.trim();
      }
      let prVerification = undefined;
      if (typeof cleanPayload.prUrl === "string") {
        prVerification = await verifyPublicGithubPrUrl(cleanPayload.prUrl);
        if (prVerification.status === "verified") {
          cleanPayload.prVerification = prVerification;
        }
      }
      const res = submitStudentDailyTask(
        effectiveUserId,
        sanitizeText(body.taskId, 120),
        cleanPayload,
        "not_required",
        typeof body.subItemId === "string" ? sanitizeText(body.subItemId, 80) : undefined
      );
      await flushPendingPgWrites();
      if (res.evaluation.passed) {
        const actor = listUsers().find((u) => u.id === effectiveUserId);
        const tenantId = resolveWorkflowTenantId({
          id: effectiveUserId,
          institutionId: actor?.institutionId,
          userType: actor?.userType ?? "student",
        });
        runInWorkerBackground(dispatchRoleLoopWorkflowEvent(tenantId, "task_submitted", {
          taskId: sanitizeText(body.taskId, 120),
          userId: effectiveUserId,
          passed: true,
        }));
      }
      return NextResponse.json(
        { ...res, prVerification },
        {
          status: res.evaluation.passed ? 200 : 422,
        }
      );
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Action failed" },
      { status: 400 }
    );
  }
}
