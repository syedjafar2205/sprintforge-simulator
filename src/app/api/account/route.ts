import crypto from "crypto";
import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import {
  encryptAtRest,
  isHttpsRequest,
  parseBoundedJson,
  readVerifiedSessionFromRequest,
} from "../../../domain/security";
import { deleteR2Object } from "../../../lib/r2-storage";
import { appendAuditEvent } from "../../../lib/audit-log";
import { invalidateCachePrefix } from "../../../lib/response-cache";
import {
  deletePersonalAiKey,
  resolvePersonalAiTenantId,
} from "../../../lib/personal-ai-key";
import {
  checkDistributedRateLimit,
  clearPersistedFailedLogins,
} from "../../../repositories/auth-state";
import {
  deleteEncryptedAuthState,
  getWorkflowPgPool,
} from "../../../repositories/pg-adapter";
import {
  hydrateUserByIdFromPostgres,
  shouldWriteLocalDbFile,
} from "../../../repositories/store";

const NO_STORE = { "Cache-Control": "no-store" };

function authKeyHash(prefix: string, identifier: string): string {
  const hash = crypto
    .createHash("sha256")
    .update(identifier.trim().toLowerCase())
    .digest("hex");
  return `${prefix}:${hash}`;
}

interface LocalStoreShape {
  users?: Array<{ id: string; email?: string }>;
  memberships?: Array<{ id: string; userId: string }>;
  notifications?: Array<{ id: string; userId: string }>;
  standups?: Array<{ id: string; userId: string }>;
  interviewScores?: Array<{ id: string; userId: string }>;
  studentProgress?: Record<string, unknown>;
  toolWorkspaces?: Record<string, unknown>;
}

function purgeUserFromInMemoryAndLocalStore(userId: string): string | null {
  const globalForStore = globalThis as unknown as {
    __sprintSimStore?: LocalStoreShape;
  };
  const state = globalForStore.__sprintSimStore;
  let foundEmail: string | null = null;

  if (state) {
    const existing = state.users?.find((u) => u.id === userId);
    if (existing?.email) {
      foundEmail = existing.email;
    }

    if (Array.isArray(state.users)) {
      state.users = state.users.filter((u) => u.id !== userId);
    }
    if (Array.isArray(state.memberships)) {
      state.memberships = state.memberships.filter((m) => m.userId !== userId);
    }
    if (Array.isArray(state.notifications)) {
      state.notifications = state.notifications.filter((n) => n.userId !== userId);
    }
    if (Array.isArray(state.standups)) {
      state.standups = state.standups.filter((s) => s.userId !== userId);
    }
    if (Array.isArray(state.interviewScores)) {
      state.interviewScores = state.interviewScores.filter((s) => s.userId !== userId);
    }
    if (state.studentProgress && userId in state.studentProgress) {
      delete state.studentProgress[userId];
    }
    if (state.toolWorkspaces && userId in state.toolWorkspaces) {
      delete state.toolWorkspaces[userId];
    }

    if (!process.env.VITEST && shouldWriteLocalDbFile(process.env.DATABASE_URL)) {
      try {
        const dbFile =
          process.env.ROLELOOP_DB_FILE?.trim() ||
          path.join(process.cwd(), ".data", "roleloop-db.json");
        fs.mkdirSync(path.dirname(dbFile), { recursive: true });
        const tmpFile = `${dbFile}.${process.pid}.tmp`;
        fs.writeFileSync(tmpFile, JSON.stringify(encryptAtRest(state), null, 2), "utf8");
        fs.renameSync(tmpFile, dbFile);
      } catch {
        // Non-fatal in read-only environments
      }
    }
  }

  return foundEmail;
}

async function purgeUserFromPostgres(userId: string, tenantId: string): Promise<void> {
  if (!process.env.DATABASE_URL || process.env.VITEST) return;
  const pool = await getWorkflowPgPool();
  if (!pool) return;

  // Fetch R2 object keys before deleting submission rows so media never leaks
  let r2Keys: string[] = [];
  try {
    const mediaRes = await pool.query<{ r2_key: string | null }>(
      `SELECT data->>'r2Key' AS r2_key FROM sf_video_submissions WHERE user_id = $1`,
      [userId]
    );
    r2Keys = mediaRes.rows
      .map((r) => r.r2_key?.trim() ?? "")
      .filter((k) => Boolean(k) && !k.startsWith("local://"));
  } catch (err) {
    console.warn("Account delete: failed to list R2 keys:", err);
  }

  const optionalQueries: Array<[string, unknown[]]> = [
    ["DELETE FROM sf_student_progress WHERE user_id = $1", [userId]],
    ["DELETE FROM sf_tool_workspaces WHERE user_id = $1", [userId]],
    ["DELETE FROM sf_notifications WHERE user_id = $1", [userId]],
    ["DELETE FROM sf_standups WHERE user_id = $1", [userId]],
    ["DELETE FROM sf_squad_messages WHERE user_id = $1", [userId]],
    ["DELETE FROM sf_artifacts WHERE submitted_by = $1", [userId]],
    ["DELETE FROM sf_interview_scores WHERE user_id = $1", [userId]],
    ["DELETE FROM sf_memberships WHERE user_id = $1", [userId]],
    ["DELETE FROM sf_idea_cards WHERE user_id = $1", [userId]],
    ["DELETE FROM sf_video_feedback WHERE voter_id = $1 OR submission_id IN (SELECT id FROM sf_video_submissions WHERE user_id = $1)", [userId]],
    ["DELETE FROM sf_video_reports WHERE reporter_id = $1 OR submission_id IN (SELECT id FROM sf_video_submissions WHERE user_id = $1)", [userId]],
    ["DELETE FROM sf_interview_turns WHERE submission_id IN (SELECT id FROM sf_video_submissions WHERE user_id = $1) OR nonce_id IN (SELECT id FROM sf_camera_nonces WHERE user_id = $1)", [userId]],
    ["DELETE FROM sf_video_submissions WHERE user_id = $1", [userId]],
    ["DELETE FROM sf_camera_nonces WHERE user_id = $1", [userId]],
    ["DELETE FROM sf_auth_state WHERE key LIKE $1", [`ai_quota:${tenantId}:%`]],
    ["DELETE FROM sf_wf_step_logs WHERE run_id IN (SELECT id FROM sf_wf_runs WHERE tenant_id = $1)", [tenantId]],
    ["DELETE FROM sf_wf_runs WHERE tenant_id = $1", [tenantId]],
    ["DELETE FROM sf_wf_cron_state WHERE workflow_id IN (SELECT id FROM sf_wf_workflows WHERE tenant_id = $1)", [tenantId]],
    ["DELETE FROM sf_wf_webhooks WHERE workflow_id IN (SELECT id FROM sf_wf_workflows WHERE tenant_id = $1)", [tenantId]],
    ["DELETE FROM sf_wf_versions WHERE workflow_id IN (SELECT id FROM sf_wf_workflows WHERE tenant_id = $1)", [tenantId]],
    ["DELETE FROM sf_wf_workflows WHERE tenant_id = $1", [tenantId]],
    ["DELETE FROM sf_wf_agent_memory WHERE tenant_id = $1", [tenantId]],
    ["DELETE FROM sf_wf_credentials WHERE tenant_id = $1", [tenantId]],
  ];

  for (const [sql, params] of optionalQueries) {
    try {
      await pool.query(sql, params);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      // Ignore missing-table (42P01) or missing-column (42703) across older schemas; rethrow unexpected DB errors
      if (code === "42P01" || code === "42703") {
        console.warn("Account delete cleanup table/col skipped:", code);
      } else {
        throw err;
      }
    }
  }

  // Core user deletion must succeed (do not silently return 200 if it fails)
  await pool.query("DELETE FROM sf_users WHERE id = $1", [userId]);

  await Promise.allSettled(r2Keys.map((k) => deleteR2Object(k)));
  await appendAuditEvent({
    actorId: userId,
    actorType: "student",
    action: "account_deleted",
    target: userId,
  }).catch(() => {});
}

/**
 * DELETE /api/account
 * Deletes the authenticated student's account, personal BYOK AI keys,
 * workspace progress, and clears the session cookie.
 */
export async function DELETE(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401, headers: NO_STORE }
    );
  }
  if (session.type !== "student") {
    return NextResponse.json(
      { error: "Only student accounts can be self-deleted here. Contact support@roleloop.in for institute accounts." },
      { status: 403, headers: NO_STORE }
    );
  }

  const allowed = await checkDistributedRateLimit(`account-delete:${session.id}`, 5, 60_000);
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many account deletion attempts. Please wait a minute and try again." },
      { status: 429, headers: NO_STORE }
    );
  }

  const parsed = await parseBoundedJson<{ confirm?: string }>(request, 4_096);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: parsed.error },
      { status: parsed.status, headers: NO_STORE }
    );
  }

  const confirmValue =
    typeof parsed.data?.confirm === "string"
      ? parsed.data.confirm.trim().toUpperCase()
      : "";
  if (confirmValue !== "DELETE") {
    return NextResponse.json(
      { error: 'Please type "DELETE" to permanently delete your account.' },
      { status: 400, headers: NO_STORE }
    );
  }

  const tenantId = resolvePersonalAiTenantId(session);
  let userEmail: string | null = null;
  try {
    const existingUser = await hydrateUserByIdFromPostgres(session.id);
    if (existingUser?.email) {
      userEmail = existingUser.email;
    }
  } catch {
    // Continue even if remote user hydration fails
  }

  try {
    await deletePersonalAiKey(tenantId);
  } catch {
    // Continue even if no BYOK key store exists
  }

  const localEmail = purgeUserFromInMemoryAndLocalStore(session.id);
  if (!userEmail && localEmail) {
    userEmail = localEmail;
  }

  await purgeUserFromPostgres(session.id, tenantId);

  invalidateCachePrefix(`auth-me:${session.id}`);
  invalidateCachePrefix(`auth-refresh:${session.id}`);
  invalidateCachePrefix(`daily:${session.id}`);
  invalidateCachePrefix(`notifs:${session.id}`);
  invalidateCachePrefix(`tools-ws:${session.id}`);
  invalidateCachePrefix(`leaderboard:${session.id}`);
  invalidateCachePrefix(`ai-ring:${tenantId}:`);
  invalidateCachePrefix(`ai-meta:${tenantId}:`);

  if (userEmail) {
    try {
      await clearPersistedFailedLogins(userEmail);
      if (process.env.DATABASE_URL && !process.env.VITEST) {
        const purposes = [
          "register_verify",
          "password_reset",
          "password_reset_student",
          "password_reset_institute",
        ];
        for (const purpose of purposes) {
          await deleteEncryptedAuthState(authKeyHash(`otp:${purpose}`, userEmail));
        }
      }
    } catch {
      // Non-fatal cleanup
    }
  }

  const response = NextResponse.json(
    {
      ok: true,
      deleted: true,
      message: "Your account and personal data have been deleted.",
    },
    { status: 200, headers: NO_STORE }
  );

  response.cookies.set("roleloop_session", "", {
    httpOnly: true,
    secure: isHttpsRequest(request),
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });

  return response;
}
