import { NextResponse } from "next/server";
import { getUserPlanStatus } from "../../../../domain/plans";
import { readVerifiedSessionFromRequest } from "../../../../domain/security";
import type { DailyTask } from "../../../../domain/types";
import {
  getPersonalAiKeyMeta,
  resolvePersonalAiTenantId,
} from "../../../../lib/personal-ai-key";
import { checkDistributedRateLimit } from "../../../../repositories/auth-state";
import {
  getOrCreateStudentProgress,
  hydrateStoreFromPostgres,
  hydrateStudentWorkspaceFromPostgres,
  hydrateUserByIdFromPostgres,
  listUsers,
} from "../../../../repositories/store";

const NO_STORE_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Content-Disposition": 'attachment; filename="roleloop-my-data.json"',
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

function countCompletedDeliverables(
  tasks: DailyTask[],
  tasksByRole?: Partial<Record<string, DailyTask[]>>
): { completedTasks: number; completedSubItems: number } {
  const seen = new Map<string, DailyTask>();
  for (const task of tasks) {
    if (task?.id) seen.set(task.id, task);
  }
  if (tasksByRole) {
    for (const roleTasks of Object.values(tasksByRole)) {
      if (!Array.isArray(roleTasks)) continue;
      for (const task of roleTasks) {
        if (task?.id && !seen.has(task.id)) {
          seen.set(task.id, task);
        }
      }
    }
  }

  let completedTasks = 0;
  let completedSubItems = 0;
  for (const task of seen.values()) {
    if (task.status === "completed") {
      completedTasks += 1;
    }
    if (Array.isArray(task.subItems)) {
      for (const item of task.subItems) {
        if (item?.status === "completed") {
          completedSubItems += 1;
        }
      }
    }
  }
  return { completedTasks, completedSubItems };
}

/**
 * GET /api/account/export
 * Returns a downloadable JSON export of the authenticated student's own
 * profile, plan status, masked BYOK AI key metadata, and workspace progress summary.
 * NEVER includes passwordHash or plaintext API keys.
 */
export async function GET(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }
  if (session.type !== "student") {
    return NextResponse.json(
      { error: "Data export is available for student accounts only." },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  const allowed = await checkDistributedRateLimit(`account-export:${session.id}`, 10, 60_000);
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many export requests. Please wait a minute and try again." },
      { status: 429, headers: { "Cache-Control": "no-store" } }
    );
  }

  let user = await hydrateUserByIdFromPostgres(session.id);
  if (!user && !process.env.DATABASE_URL) {
    await hydrateStoreFromPostgres();
    user = listUsers().find((u) => u.id === session.id) ?? null;
  }
  if (!user) {
    return NextResponse.json(
      { error: "Account not found" },
      { status: 404, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (process.env.DATABASE_URL) {
    try {
      await hydrateStudentWorkspaceFromPostgres(session.id);
    } catch {
      // Non-fatal fallback
    }
  }

  const planStatus = getUserPlanStatus(user);
  const tenantId = resolvePersonalAiTenantId(session);
  const aiKeyMeta = await getPersonalAiKeyMeta(tenantId).catch(() => ({
    configured: false,
    provider: null,
    maskedHint: null,
    updatedAt: null,
  }));

  let workspaceSummary: {
    projectNumber: number;
    sprintNumber: number;
    roleId: string;
    completedDeliverablesCount: number;
    completedSubItemsCount: number;
    completedProjectsCount: number;
    completedSprintsCount: number;
    rolesExperienced: string[];
    paceMode: string | null;
    preferredLanguage: string | null;
    sprintStartDate: string | null;
  } | null = null;

  try {
    const progress = getOrCreateStudentProgress(session.id);
    const counts = countCompletedDeliverables(
      progress.tasks ?? [],
      progress.tasksByRole
    );
    workspaceSummary = {
      projectNumber: progress.projectNumber,
      sprintNumber: progress.sprintNumber,
      roleId: progress.roleId,
      completedDeliverablesCount: counts.completedTasks,
      completedSubItemsCount: counts.completedSubItems,
      completedProjectsCount: progress.completedProjectsCount ?? 0,
      completedSprintsCount: progress.completedSprintsCount ?? 0,
      rolesExperienced: progress.rolesExperienced ?? [],
      paceMode: progress.paceMode ?? null,
      preferredLanguage: progress.preferredLanguage ?? null,
      sprintStartDate: progress.sprintStartDate ?? null,
    };
  } catch {
    workspaceSummary = null;
  }

  const payload = {
    schemaVersion: "1.0",
    exportedAt: new Date().toISOString(),
    profile: {
      id: user.id,
      name: user.name,
      email: user.email,
      userType: user.userType,
      githubUsername: user.githubUsername,
      college: user.college,
      institutionId: user.institutionId ?? null,
      department: user.department ?? null,
      graduationYear: user.graduationYear,
      emailVerified: Boolean(user.emailVerified),
      emailVerifiedAt: user.emailVerifiedAt ?? null,
      profileCompleted: user.profileCompleted ?? null,
      academicStage: user.academicStage ?? null,
      skillLevel: user.skillLevel ?? null,
      placementTimeline: user.placementTimeline ?? null,
      preferredTechStack: user.preferredTechStack ?? null,
      preferredLanguage: user.preferredLanguage ?? null,
      careerTrack: user.careerTrack ?? null,
    },
    plan: {
      tier: planStatus.tier,
      badgeLabel: planStatus.badgeLabel,
      hasProAccess: planStatus.hasProAccess,
      planSelectionPending: planStatus.planSelectionPending,
      freeTrialUsed: planStatus.freeTrialUsed,
      trialStartedAt: user.trialStartedAt ?? null,
      trialEndsAt: planStatus.trialEndsAt ?? user.trialEndsAt ?? null,
      trialExpired: planStatus.trialExpired,
      proActivatedAt: user.proActivatedAt ?? null,
      proExpiresAt: planStatus.proExpiresAt ?? user.proExpiresAt ?? null,
      proExpired: Boolean(planStatus.proExpired),
    },
    personalAiKey: {
      configured: aiKeyMeta.configured,
      provider: aiKeyMeta.provider,
      maskedHint: aiKeyMeta.maskedHint,
      updatedAt: aiKeyMeta.updatedAt,
    },
    workspaceProgress: workspaceSummary,
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: NO_STORE_HEADERS,
  });
}
