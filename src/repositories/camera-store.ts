import crypto from "crypto";
import fs from "fs";
import path from "path";
import {
  CAMERA_LIMITS,
  type CameraNonceRecord,
  type CameraQuotaInfo,
  type CameraVisibility,
  type FixItCard,
  type IdeaCardRecord,
  type InterviewTurnRecord,
  type ReviewFlags,
  type CameraRubric,
  type VideoFeedbackChipType,
  type VideoFeedbackCounts,
  type VideoReportRecord,
  type VideoSubmissionRecord,
} from "../domain/camera-types";
import { getWorkflowPgPool } from "./pg-adapter";

interface VideoFeedbackRow {
  id: string;
  submissionId: string;
  voterId: string;
  chipType: VideoFeedbackChipType;
  createdAt: string;
}

interface CameraFileState {
  nonces: CameraNonceRecord[];
  submissions: VideoSubmissionRecord[];
  turns: InterviewTurnRecord[];
  ideaCards: IdeaCardRecord[];
  feedback: VideoFeedbackRow[];
  reports: VideoReportRecord[];
}

const MAX_LOCAL_NONCES = 10_000;
const MAX_LOCAL_SUBMISSIONS = 10_000;
const MAX_LOCAL_TURNS = 30_000;

const globalForCamera = globalThis as unknown as {
  __roleloopCameraState?: CameraFileState;
  __roleloopCameraPath?: string;
};

function getCameraDbFilePath(): string {
  const override = process.env.ROLELOOP_DB_FILE?.trim();
  if (override) {
    const abs = path.isAbsolute(override) ? override : path.resolve(process.cwd(), override);
    return abs.replace(/\.json$/i, "") + ".camera.json";
  }
  return path.resolve(process.cwd(), ".data", "roleloop-camera.json");
}

function loadLocalState(): CameraFileState {
  const filePath = getCameraDbFilePath();
  if (
    globalForCamera.__roleloopCameraState &&
    globalForCamera.__roleloopCameraPath === filePath
  ) {
    return globalForCamera.__roleloopCameraState;
  }
  let state: CameraFileState = {
    nonces: [],
    submissions: [],
    turns: [],
    ideaCards: [],
    feedback: [],
    reports: [],
  };
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, "utf8");
      const parsed = JSON.parse(raw) as Partial<CameraFileState>;
      state = {
        nonces: Array.isArray(parsed.nonces) ? parsed.nonces : [],
        submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
        turns: Array.isArray(parsed.turns) ? parsed.turns : [],
        ideaCards: Array.isArray(parsed.ideaCards) ? parsed.ideaCards : [],
        feedback: Array.isArray(parsed.feedback) ? parsed.feedback : [],
        reports: Array.isArray(parsed.reports) ? parsed.reports : [],
      };
    }
  } catch {
    state = {
      nonces: [],
      submissions: [],
      turns: [],
      ideaCards: [],
      feedback: [],
      reports: [],
    };
  }
  globalForCamera.__roleloopCameraState = state;
  globalForCamera.__roleloopCameraPath = filePath;
  return state;
}

function persistLocalState(state: CameraFileState): void {
  if (process.env.NODE_ENV === "test" && !process.env.ROLELOOP_DB_FILE) {
    return;
  }
  try {
    const filePath = getCameraDbFilePath();
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    if (state.nonces.length > MAX_LOCAL_NONCES) {
      state.nonces = state.nonces.slice(-MAX_LOCAL_NONCES);
    }
    if (state.submissions.length > MAX_LOCAL_SUBMISSIONS) {
      state.submissions = state.submissions.slice(-MAX_LOCAL_SUBMISSIONS);
    }
    if (state.turns.length > MAX_LOCAL_TURNS) {
      state.turns = state.turns.slice(-MAX_LOCAL_TURNS);
    }
    fs.writeFileSync(filePath, JSON.stringify(state, null, 2), "utf8");
  } catch {
    // Non-fatal in read-only environments
  }
}

export function resetCameraStoreForTests(): void {
  globalForCamera.__roleloopCameraState = {
    nonces: [],
    submissions: [],
    turns: [],
    ideaCards: [],
    feedback: [],
    reports: [],
  };
  globalForCamera.__roleloopCameraPath = getCameraDbFilePath();
}

export function getCameraTierForUser(options: {
  hasProAccess: boolean;
  hasInstitutionLicense: boolean;
}): "free" | "pro" | "institute" {
  if (options.hasInstitutionLicense) return "institute";
  if (options.hasProAccess) return "pro";
  return "free";
}

function getMonthlyLimit(tier: "free" | "pro" | "institute"): number {
  if (tier === "institute") return CAMERA_LIMITS.INSTITUTE_MONTHLY_RANKED_LIMIT;
  if (tier === "pro") return CAMERA_LIMITS.PRO_MONTHLY_RANKED_LIMIT;
  return CAMERA_LIMITS.FREE_MONTHLY_RANKED_LIMIT;
}

function startOfMonthIso(now = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0)).toISOString();
}

export async function getCameraQuotaInfo(
  userId: string,
  tier: "free" | "pro" | "institute"
): Promise<CameraQuotaInfo> {
  const monthStart = startOfMonthIso();
  const monthlyLimit = getMonthlyLimit(tier);
  let usedThisMonth = 0;
  let pinnedCount = 0;

  const pool = await getWorkflowPgPool();
  if (pool) {
    const res = await pool.query<{ used_count: string; pinned_count: string }>(
      `SELECT
         COUNT(*) FILTER (
           WHERE status <> 'deleted'
             AND created_at >= $2::timestamptz
             AND (data->>'confidenceLevel') = 'camera_verified'
         )::text AS used_count,
         COUNT(*) FILTER (
           WHERE status <> 'deleted' AND is_pinned = TRUE
         )::text AS pinned_count
       FROM sf_video_submissions
       WHERE user_id = $1`,
      [userId, monthStart]
    );
    usedThisMonth = Number(res.rows[0]?.used_count ?? 0);
    pinnedCount = Number(res.rows[0]?.pinned_count ?? 0);
  } else {
    const state = loadLocalState();
    for (const s of state.submissions) {
      if (s.userId !== userId || s.status === "deleted") continue;
      if (s.isPinned) pinnedCount += 1;
      if (s.confidenceLevel === "camera_verified" && s.createdAt >= monthStart) {
        usedThisMonth += 1;
      }
    }
  }

  return {
    tier,
    usedThisMonth,
    monthlyLimit,
    remaining: Math.max(0, monthlyLimit - usedThisMonth),
    pinnedCount,
    maxPinned: CAMERA_LIMITS.MAX_PINNED_VIDEOS,
  };
}

export async function createCameraNonce(
  input: Omit<CameraNonceRecord, "id" | "issuedAt" | "expiresAt" | "consumedAt">
): Promise<CameraNonceRecord> {
  const now = new Date();
  const record: CameraNonceRecord = {
    ...input,
    id: `cn-${crypto.randomUUID()}`,
    issuedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + CAMERA_LIMITS.NONCE_EXPIRY_MS).toISOString(),
    consumedAt: null,
  };

  const pool = await getWorkflowPgPool();
  if (pool) {
    await pool.query(
      `INSERT INTO sf_camera_nonces (id, user_id, prompt_id, mode, expires_at, consumed_at, data, issued_at)
       VALUES ($1, $2, $3, $4, $5::timestamptz, NULL, $6::jsonb, $7::timestamptz)`,
      [
        record.id,
        record.userId,
        record.promptId,
        record.mode,
        record.expiresAt,
        JSON.stringify(record),
        record.issuedAt,
      ]
    );
  } else {
    const state = loadLocalState();
    state.nonces.push(record);
    persistLocalState(state);
  }
  return record;
}

export async function getCameraNonceById(nonceId: string): Promise<CameraNonceRecord | null> {
  const pool = await getWorkflowPgPool();
  if (pool) {
    const res = await pool.query<{ data: CameraNonceRecord }>(
      `SELECT data FROM sf_camera_nonces WHERE id = $1 LIMIT 1`,
      [nonceId]
    );
    return res.rows[0]?.data ?? null;
  }
  const state = loadLocalState();
  return state.nonces.find((n) => n.id === nonceId) ?? null;
}

/** Updates mutable harness state (e.g. Claim Ledger) on an active unconsumed nonce. */
export async function updateCameraNonceState(
  nonceId: string,
  userId: string,
  patch: Partial<Pick<CameraNonceRecord, "claims">>
): Promise<void> {
  const existing = await getCameraNonceById(nonceId);
  if (!existing || existing.userId !== userId || existing.consumedAt) return;
  const updated: CameraNonceRecord = {
    ...existing,
    ...(patch.claims !== undefined ? { claims: patch.claims.slice(0, 10) } : {}),
  };
  const pool = await getWorkflowPgPool();
  if (pool) {
    await pool.query(
      `UPDATE sf_camera_nonces SET data = $3::jsonb WHERE id = $1 AND user_id = $2`,
      [nonceId, userId, JSON.stringify(updated)]
    );
  } else {
    const state = loadLocalState();
    const idx = state.nonces.findIndex((n) => n.id === nonceId);
    if (idx >= 0) {
      state.nonces[idx] = updated;
      persistLocalState(state);
    }
  }
}

/**
 * Atomically marks a nonce consumed (single-use enforcement).
 * Returns false if already consumed, expired, or wrong owner.
 */
export async function consumeCameraNonceAtomically(
  nonceId: string,
  userId: string
): Promise<CameraNonceRecord | null> {
  const nowIso = new Date().toISOString();
  const pool = await getWorkflowPgPool();
  if (pool) {
    const res = await pool.query<{ data: CameraNonceRecord }>(
      `UPDATE sf_camera_nonces
       SET consumed_at = $3::timestamptz,
           data = jsonb_set(data, '{consumedAt}', to_jsonb($3::text))
       WHERE id = $1
         AND user_id = $2
         AND consumed_at IS NULL
         AND expires_at > NOW()
       RETURNING data`,
      [nonceId, userId, nowIso]
    );
    return res.rows[0]?.data ?? null;
  }
  const state = loadLocalState();
  const nonce = state.nonces.find((n) => n.id === nonceId);
  if (!nonce || nonce.userId !== userId) return null;
  if (nonce.consumedAt) return null;
  if (Date.parse(nonce.expiresAt) <= Date.now()) return null;
  nonce.consumedAt = nowIso;
  persistLocalState(state);
  return { ...nonce };
}

export async function upsertInterviewTurn(
  turn: Omit<InterviewTurnRecord, "id" | "createdAt"> & { id?: string }
): Promise<InterviewTurnRecord> {
  const nowIso = new Date().toISOString();
  const record: InterviewTurnRecord = {
    ...turn,
    id: turn.id ?? `it-${turn.nonceId}-${turn.turnNumber}`,
    createdAt: nowIso,
  };

  const pool = await getWorkflowPgPool();
  if (pool) {
    await pool.query(
      `INSERT INTO sf_interview_turns (id, submission_id, nonce_id, turn_number, data, created_at)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6::timestamptz)
       ON CONFLICT (id) DO UPDATE SET
         submission_id = EXCLUDED.submission_id,
         data = EXCLUDED.data`,
      [
        record.id,
        record.submissionId,
        record.nonceId,
        record.turnNumber,
        JSON.stringify(record),
        record.createdAt,
      ]
    );
  } else {
    const state = loadLocalState();
    const idx = state.turns.findIndex(
      (t) => t.id === record.id || (t.nonceId === record.nonceId && t.turnNumber === record.turnNumber)
    );
    if (idx >= 0) {
      state.turns[idx] = { ...record, id: state.turns[idx].id };
    } else {
      state.turns.push(record);
    }
    persistLocalState(state);
  }
  return record;
}

export async function listTurnsByNonce(nonceId: string): Promise<InterviewTurnRecord[]> {
  const pool = await getWorkflowPgPool();
  if (pool) {
    const res = await pool.query<{ data: InterviewTurnRecord }>(
      `SELECT data FROM sf_interview_turns WHERE nonce_id = $1 ORDER BY turn_number ASC`,
      [nonceId]
    );
    return res.rows.map((r) => r.data);
  }
  const state = loadLocalState();
  return state.turns
    .filter((t) => t.nonceId === nonceId)
    .sort((a, b) => a.turnNumber - b.turnNumber);
}

export async function listTurnsBySubmissionIds(
  submissionIds: string[]
): Promise<Map<string, InterviewTurnRecord[]>> {
  const out = new Map<string, InterviewTurnRecord[]>();
  const uniqueIds = Array.from(new Set(submissionIds.filter(Boolean)));
  if (uniqueIds.length === 0) return out;
  for (const id of uniqueIds) out.set(id, []);

  const pool = await getWorkflowPgPool();
  if (pool) {
    const res = await pool.query<{ submission_id: string; data: InterviewTurnRecord }>(
      `SELECT submission_id, data
       FROM sf_interview_turns
       WHERE submission_id = ANY($1::text[])
       ORDER BY turn_number ASC`,
      [uniqueIds]
    );
    for (const r of res.rows) {
      const bucket = out.get(r.submission_id);
      if (bucket) bucket.push(r.data);
    }
    return out;
  }
  const wanted = new Set(uniqueIds);
  const state = loadLocalState();
  for (const t of state.turns) {
    if (t.submissionId && wanted.has(t.submissionId)) {
      out.get(t.submissionId)?.push(t);
    }
  }
  for (const list of out.values()) {
    list.sort((a, b) => a.turnNumber - b.turnNumber);
  }
  return out;
}

export async function listTurnsBySubmission(submissionId: string): Promise<InterviewTurnRecord[]> {
  const pool = await getWorkflowPgPool();
  if (pool) {
    const res = await pool.query<{ data: InterviewTurnRecord }>(
      `SELECT data FROM sf_interview_turns WHERE submission_id = $1 ORDER BY turn_number ASC`,
      [submissionId]
    );
    return res.rows.map((r) => r.data);
  }
  const state = loadLocalState();
  return state.turns
    .filter((t) => t.submissionId === submissionId)
    .sort((a, b) => a.turnNumber - b.turnNumber);
}

export async function attachTurnsToSubmission(
  nonceId: string,
  submissionId: string
): Promise<void> {
  const pool = await getWorkflowPgPool();
  if (pool) {
    await pool.query(
      `UPDATE sf_interview_turns
       SET submission_id = $2,
           data = jsonb_set(data, '{submissionId}', to_jsonb($2::text))
       WHERE nonce_id = $1`,
      [nonceId, submissionId]
    );
  } else {
    const state = loadLocalState();
    for (const t of state.turns) {
      if (t.nonceId === nonceId) {
        t.submissionId = submissionId;
      }
    }
    persistLocalState(state);
  }
}

/** Deletes unanswered placeholder turns after `turnNumber` when a student retries a turn. */
export async function deleteTurnsAfter(
  nonceId: string,
  turnNumber: number
): Promise<void> {
  const pool = await getWorkflowPgPool();
  if (pool) {
    await pool.query(
      `DELETE FROM sf_interview_turns WHERE nonce_id = $1 AND turn_number > $2`,
      [nonceId, turnNumber]
    );
  } else {
    const state = loadLocalState();
    state.turns = state.turns.filter(
      (t) => !(t.nonceId === nonceId && t.turnNumber > turnNumber)
    );
    persistLocalState(state);
  }
}

export async function createVideoSubmissionWithinQuota(
  input: Omit<VideoSubmissionRecord, "createdAt" | "updatedAt">,
  tier: "free" | "pro" | "institute"
): Promise<{ ok: true; submission: VideoSubmissionRecord } | { ok: false; quota: CameraQuotaInfo }> {
  if (input.confidenceLevel !== "camera_verified") {
    return { ok: true, submission: await createVideoSubmission(input) };
  }
  const pool = await getWorkflowPgPool();
  if (!pool) {
    const quota = await getCameraQuotaInfo(input.userId, tier);
    if (quota.remaining <= 0) return { ok: false, quota };
    return { ok: true, submission: await createVideoSubmission(input) };
  }
  const monthStart = startOfMonthIso();
  const monthlyLimit = getMonthlyLimit(tier);
  const nowIso = new Date().toISOString();
  const record: VideoSubmissionRecord = {
    ...input,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [`cam_quota:${input.userId}`]);
    const res = await client.query<{ used_count: string; pinned_count: string }>(
      `SELECT
         COUNT(*) FILTER (
           WHERE status <> 'deleted'
             AND created_at >= $2::timestamptz
             AND (data->>'confidenceLevel') = 'camera_verified'
         )::text AS used_count,
         COUNT(*) FILTER (
           WHERE status <> 'deleted' AND is_pinned = TRUE
         )::text AS pinned_count
       FROM sf_video_submissions
       WHERE user_id = $1`,
      [input.userId, monthStart]
    );
    const usedThisMonth = Number(res.rows[0]?.used_count ?? 0);
    const pinnedCount = Number(res.rows[0]?.pinned_count ?? 0);
    if (usedThisMonth >= monthlyLimit) {
      await client.query("ROLLBACK");
      return {
        ok: false,
        quota: {
          tier,
          monthlyLimit,
          usedThisMonth,
          remaining: 0,
          pinnedCount,
          maxPinned: CAMERA_LIMITS.MAX_PINNED_VIDEOS,
        },
      };
    }
    await client.query(
      `INSERT INTO sf_video_submissions (
         id, user_id, prompt_id, mode, visibility, is_pinned, status,
         data, expires_at, created_at, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::timestamptz,$10::timestamptz,$11::timestamptz)`,
      [
        record.id,
        record.userId,
        record.promptId,
        record.mode,
        record.visibility,
        record.isPinned,
        record.status,
        JSON.stringify(record),
        record.expiresAt,
        record.createdAt,
        record.updatedAt,
      ]
    );
    await client.query("COMMIT");
    return { ok: true, submission: record };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function createVideoSubmission(
  input: Omit<VideoSubmissionRecord, "createdAt" | "updatedAt">
): Promise<VideoSubmissionRecord> {
  const nowIso = new Date().toISOString();
  const record: VideoSubmissionRecord = {
    ...input,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  const pool = await getWorkflowPgPool();
  if (pool) {
    await pool.query(
      `INSERT INTO sf_video_submissions
         (id, user_id, prompt_id, mode, domain, visibility, is_pinned, status, data, expires_at, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::timestamptz, $11::timestamptz, $12::timestamptz)`,
      [
        record.id,
        record.userId,
        record.promptId,
        record.mode,
        record.domain,
        record.visibility,
        record.isPinned,
        record.status,
        JSON.stringify(record),
        record.expiresAt,
        record.createdAt,
        record.updatedAt,
      ]
    );
  } else {
    const state = loadLocalState();
    state.submissions.push(record);
    persistLocalState(state);
  }
  return record;
}

export async function getVideoSubmissionById(
  id: string
): Promise<VideoSubmissionRecord | null> {
  const pool = await getWorkflowPgPool();
  if (pool) {
    const res = await pool.query<{ data: VideoSubmissionRecord }>(
      `SELECT data FROM sf_video_submissions WHERE id = $1 LIMIT 1`,
      [id]
    );
    return res.rows[0]?.data ?? null;
  }
  const state = loadLocalState();
  return state.submissions.find((s) => s.id === id) ?? null;
}

export async function finalizeVideoSubmission(
  id: string,
  userId: string,
  patch: {
    durationSeconds: number;
    transcript: string;
    rubricJson: CameraRubric;
    fixItCards: FixItCard[];
    reviewFlags: ReviewFlags;
    sizeBytes?: number;
  }
): Promise<VideoSubmissionRecord | null> {
  const existing = await getVideoSubmissionById(id);
  if (!existing || existing.userId !== userId || existing.status === "deleted") {
    return null;
  }
  const updated: VideoSubmissionRecord = {
    ...existing,
    status: "ready",
    durationSeconds: patch.durationSeconds,
    sizeBytes: patch.sizeBytes ?? existing.sizeBytes,
    transcript: patch.transcript,
    rubricJson: patch.rubricJson,
    fixItCards: patch.fixItCards,
    reviewFlags: patch.reviewFlags,
    updatedAt: new Date().toISOString(),
  };

  const pool = await getWorkflowPgPool();
  if (pool) {
    await pool.query(
      `UPDATE sf_video_submissions
       SET status = 'ready', data = $3::jsonb, updated_at = $4::timestamptz
       WHERE id = $1 AND user_id = $2`,
      [id, userId, JSON.stringify(updated), updated.updatedAt]
    );
  } else {
    const state = loadLocalState();
    const idx = state.submissions.findIndex((s) => s.id === id);
    if (idx >= 0) {
      state.submissions[idx] = updated;
      persistLocalState(state);
    }
  }
  return updated;
}

export async function patchVideoSubmission(
  id: string,
  userId: string,
  patch: { visibility?: CameraVisibility; isPinned?: boolean }
): Promise<{ ok: true; submission: VideoSubmissionRecord } | { ok: false; code: string; error: string; status: number }> {
  const existing = await getVideoSubmissionById(id);
  if (!existing || existing.status === "deleted") {
    return { ok: false, code: "NOT_FOUND", error: "Recording not found.", status: 404 };
  }
  if (existing.userId !== userId) {
    return { ok: false, code: "FORBIDDEN", error: "You do not own this recording.", status: 403 };
  }

  // Enforce hard max-5 pinned video cap
  if (patch.isPinned === true && !existing.isPinned) {
    const quota = await getCameraQuotaInfo(userId, "free");
    if (quota.pinnedCount >= CAMERA_LIMITS.MAX_PINNED_VIDEOS) {
      return {
        ok: false,
        code: "PIN_CAP_REACHED",
        error: `You can pin at most ${CAMERA_LIMITS.MAX_PINNED_VIDEOS} videos. Unpin one first to pin this interview.`,
        status: 409,
      };
    }
  }

  const nextVisibility = patch.visibility ?? existing.visibility;
  const nextPinned = patch.isPinned ?? existing.isPinned;
  const updated: VideoSubmissionRecord = {
    ...existing,
    visibility: nextVisibility,
    isPinned: nextPinned,
    // Keep pinned videos permanently; unpinned practice keeps 7-day expiry
    expiresAt: nextPinned ? null : existing.expiresAt,
    updatedAt: new Date().toISOString(),
  };

  const pool = await getWorkflowPgPool();
  if (pool) {
    await pool.query(
      `UPDATE sf_video_submissions
       SET visibility = $3, is_pinned = $4, expires_at = $5::timestamptz, data = $6::jsonb, updated_at = $7::timestamptz
       WHERE id = $1 AND user_id = $2`,
      [
        id,
        userId,
        updated.visibility,
        updated.isPinned,
        updated.expiresAt,
        JSON.stringify(updated),
        updated.updatedAt,
      ]
    );
  } else {
    const state = loadLocalState();
    const idx = state.submissions.findIndex((s) => s.id === id);
    if (idx >= 0) {
      state.submissions[idx] = updated;
      persistLocalState(state);
    }
  }
  return { ok: true, submission: updated };
}

export async function deleteVideoSubmissionRecord(
  id: string,
  userId: string,
  isAdmin = false
): Promise<VideoSubmissionRecord | null> {
  const existing = await getVideoSubmissionById(id);
  if (!existing || existing.status === "deleted") return null;
  if (!isAdmin && existing.userId !== userId) return null;

  const pool = await getWorkflowPgPool();
  if (pool) {
    await pool.query(`DELETE FROM sf_interview_turns WHERE submission_id = $1`, [id]);
    await pool.query(`DELETE FROM sf_video_submissions WHERE id = $1`, [id]);
  } else {
    const state = loadLocalState();
    state.turns = state.turns.filter((t) => t.submissionId !== id);
    state.submissions = state.submissions.filter((s) => s.id !== id);
    persistLocalState(state);
  }
  return existing;
}

export async function listUserVideoSubmissions(
  userId: string,
  options?: { includeUnready?: boolean }
): Promise<VideoSubmissionRecord[]> {
  let rows: VideoSubmissionRecord[] = [];
  const pool = await getWorkflowPgPool();
  if (pool) {
    const res = await pool.query<{ data: VideoSubmissionRecord }>(
      `SELECT data FROM sf_video_submissions
       WHERE user_id = $1 AND status <> 'deleted'
       ORDER BY created_at DESC LIMIT 50`,
      [userId]
    );
    rows = res.rows.map((r) => r.data);
  } else {
    const state = loadLocalState();
    rows = state.submissions
      .filter((s) => s.userId === userId && s.status !== "deleted")
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 50);
  }
  return options?.includeUnready ? rows : rows.filter((r) => r.status === "ready");
}

export async function listPortfolioVideosForViewer(
  ownerUserId: string,
  viewerRole: "owner" | "recruiter_or_admin" | "public"
): Promise<VideoSubmissionRecord[]> {
  const all = await listUserVideoSubmissions(ownerUserId, { includeUnready: false });
  return all.filter((s) => {
    if (viewerRole === "owner") return true;
    if (!s.isPinned) return false;
    if (viewerRole === "recruiter_or_admin") {
      return s.visibility === "recruiter" || s.visibility === "public";
    }
    return s.visibility === "public";
  });
}

// ---- Phase 2: Idea Cards ----
export async function upsertIdeaCard(
  input: Omit<IdeaCardRecord, "createdAt" | "updatedAt">
): Promise<IdeaCardRecord> {
  const nowIso = new Date().toISOString();
  const existing = await getIdeaCardBySubmissionId(input.submissionId);
  const record: IdeaCardRecord = {
    ...input,
    createdAt: existing?.createdAt ?? nowIso,
    updatedAt: nowIso,
  };
  const pool = await getWorkflowPgPool();
  if (pool) {
    await pool.query(
      `INSERT INTO sf_idea_cards (submission_id, user_id, data, created_at, updated_at)
       VALUES ($1, $2, $3::jsonb, $4::timestamptz, $5::timestamptz)
       ON CONFLICT (submission_id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at`,
      [record.submissionId, record.userId, JSON.stringify(record), record.createdAt, record.updatedAt]
    );
  } else {
    const state = loadLocalState();
    const idx = state.ideaCards.findIndex((c) => c.submissionId === record.submissionId);
    if (idx >= 0) state.ideaCards[idx] = record;
    else state.ideaCards.push(record);
    persistLocalState(state);
  }
  return record;
}

export async function getIdeaCardBySubmissionId(
  submissionId: string
): Promise<IdeaCardRecord | null> {
  const pool = await getWorkflowPgPool();
  if (pool) {
    const res = await pool.query<{ data: IdeaCardRecord }>(
      `SELECT data FROM sf_idea_cards WHERE submission_id = $1 LIMIT 1`,
      [submissionId]
    );
    return res.rows[0]?.data ?? null;
  }
  const state = loadLocalState();
  return state.ideaCards.find((c) => c.submissionId === submissionId) ?? null;
}

// ---- Phase 4: Structured Feedback Chips ----
function emptyFeedbackCounts(): VideoFeedbackCounts {
  return {
    clear_explanation: 0,
    strong_hook: 0,
    learned_something: 0,
    build_with_me: 0,
  };
}

export async function getVideoFeedbackSummary(
  submissionId: string,
  viewerUserId?: string | null
): Promise<{ counts: VideoFeedbackCounts; myChips: VideoFeedbackChipType[] }> {
  const counts = emptyFeedbackCounts();
  const myChips: VideoFeedbackChipType[] = [];
  const pool = await getWorkflowPgPool();
  if (pool) {
    const res = await pool.query<{ voter_id: string; chip_type: VideoFeedbackChipType }>(
      `SELECT voter_id, chip_type FROM sf_video_feedback WHERE submission_id = $1`,
      [submissionId]
    );
    for (const row of res.rows) {
      if (row.chip_type in counts) counts[row.chip_type] += 1;
      if (viewerUserId && row.voter_id === viewerUserId) myChips.push(row.chip_type);
    }
  } else {
    const state = loadLocalState();
    for (const row of state.feedback) {
      if (row.submissionId !== submissionId) continue;
      if (row.chipType in counts) counts[row.chipType] += 1;
      if (viewerUserId && row.voterId === viewerUserId) myChips.push(row.chipType);
    }
  }
  return { counts, myChips };
}

export async function listIdeaCardsBySubmissionIds(
  submissionIds: string[]
): Promise<Map<string, IdeaCardRecord>> {
  const out = new Map<string, IdeaCardRecord>();
  const unique = Array.from(new Set(submissionIds.filter(Boolean)));
  if (unique.length === 0) return out;
  const pool = await getWorkflowPgPool();
  if (pool) {
    const res = await pool.query<{ submission_id: string; data: IdeaCardRecord }>(
      `SELECT submission_id, data FROM sf_idea_cards WHERE submission_id = ANY($1::text[])`,
      [unique]
    );
    for (const row of res.rows) {
      out.set(row.submission_id, row.data);
    }
  } else {
    const idSet = new Set(unique);
    for (const c of loadLocalState().ideaCards) {
      if (idSet.has(c.submissionId)) out.set(c.submissionId, c);
    }
  }
  return out;
}

export async function listVideoFeedbackSummariesBySubmissionIds(
  submissionIds: string[],
  viewerUserId?: string | null
): Promise<Map<string, { counts: VideoFeedbackCounts; myChips: VideoFeedbackChipType[] }>> {
  const out = new Map<string, { counts: VideoFeedbackCounts; myChips: VideoFeedbackChipType[] }>();
  const unique = Array.from(new Set(submissionIds.filter(Boolean)));
  for (const id of unique) {
    out.set(id, {
      counts: emptyFeedbackCounts(),
      myChips: [],
    });
  }
  if (unique.length === 0) return out;
  const pool = await getWorkflowPgPool();
  if (pool) {
    const res = await pool.query<{
      submission_id: string;
      voter_id: string;
      chip_type: VideoFeedbackChipType;
    }>(
      `SELECT submission_id, voter_id, chip_type FROM sf_video_feedback WHERE submission_id = ANY($1::text[])`,
      [unique]
    );
    for (const row of res.rows) {
      const entry = out.get(row.submission_id);
      if (!entry) continue;
      if (row.chip_type in entry.counts) entry.counts[row.chip_type] += 1;
      if (viewerUserId && row.voter_id === viewerUserId) entry.myChips.push(row.chip_type);
    }
  } else {
    const idSet = new Set(unique);
    for (const row of loadLocalState().feedback) {
      if (!idSet.has(row.submissionId)) continue;
      const entry = out.get(row.submissionId);
      if (!entry) continue;
      if (row.chipType in entry.counts) entry.counts[row.chipType] += 1;
      if (viewerUserId && row.voterId === viewerUserId) entry.myChips.push(row.chipType);
    }
  }
  return out;
}

export async function toggleVideoFeedbackChip(
  submissionId: string,
  voterId: string,
  chipType: VideoFeedbackChipType
): Promise<{ active: boolean; counts: VideoFeedbackCounts; myChips: VideoFeedbackChipType[] }> {
  let active = true;
  const pool = await getWorkflowPgPool();
  if (pool) {
    const del = await pool.query(
      `DELETE FROM sf_video_feedback WHERE submission_id = $1 AND voter_id = $2 AND chip_type = $3`,
      [submissionId, voterId, chipType]
    );
    if ((del.rowCount ?? 0) > 0) {
      active = false;
    } else {
      await pool.query(
        `INSERT INTO sf_video_feedback (id, submission_id, voter_id, chip_type, created_at)
         VALUES ($1, $2, $3, $4, NOW())
         ON CONFLICT (submission_id, voter_id, chip_type) DO NOTHING`,
        [`vf-${crypto.randomUUID()}`, submissionId, voterId, chipType]
      );
    }
  } else {
    const state = loadLocalState();
    const idx = state.feedback.findIndex(
      (f) => f.submissionId === submissionId && f.voterId === voterId && f.chipType === chipType
    );
    if (idx >= 0) {
      state.feedback.splice(idx, 1);
      active = false;
    } else {
      state.feedback.push({
        id: `vf-${crypto.randomUUID()}`,
        submissionId,
        voterId,
        chipType,
        createdAt: new Date().toISOString(),
      });
    }
    persistLocalState(state);
  }
  const summary = await getVideoFeedbackSummary(submissionId, voterId);
  return { active, ...summary };
}

// ---- Phase 4: Moderation Report Queue ----
export async function createVideoReport(
  submissionId: string,
  reporterId: string,
  reason: string
): Promise<VideoReportRecord> {
  const record: VideoReportRecord = {
    id: `vr-${crypto.randomUUID()}`,
    submissionId,
    reporterId,
    reason,
    status: "open",
    createdAt: new Date().toISOString(),
  };
  const pool = await getWorkflowPgPool();
  if (pool) {
    await pool.query(
      `INSERT INTO sf_video_reports (id, submission_id, reporter_id, reason, status, created_at)
       VALUES ($1, $2, $3, $4, $5, $6::timestamptz)`,
      [record.id, record.submissionId, record.reporterId, record.reason, record.status, record.createdAt]
    );
  } else {
    const state = loadLocalState();
    state.reports.unshift(record);
    persistLocalState(state);
  }
  return record;
}

export async function listVideoReports(limit = 50): Promise<VideoReportRecord[]> {
  const safeLimit = Math.max(1, Math.min(100, limit));
  const pool = await getWorkflowPgPool();
  if (pool) {
    const res = await pool.query<{
      id: string;
      submission_id: string;
      reporter_id: string;
      reason: string;
      status: "open" | "reviewed" | "dismissed";
      created_at: Date;
    }>(
      `SELECT id, submission_id, reporter_id, reason, status, created_at
       FROM sf_video_reports ORDER BY created_at DESC LIMIT $1`,
      [safeLimit]
    );
    return res.rows.map((r) => ({
      id: r.id,
      submissionId: r.submission_id,
      reporterId: r.reporter_id,
      reason: r.reason,
      status: r.status,
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
    }));
  }
  const state = loadLocalState();
  return state.reports.slice(0, safeLimit);
}

export async function updateVideoReportStatus(
  reportId: string,
  status: "reviewed" | "dismissed"
): Promise<boolean> {
  const pool = await getWorkflowPgPool();
  if (pool) {
    const res = await pool.query(
      `UPDATE sf_video_reports SET status = $2 WHERE id = $1`,
      [reportId, status]
    );
    return (res.rowCount ?? 0) > 0;
  }
  const state = loadLocalState();
  const item = state.reports.find((r) => r.id === reportId);
  if (!item) return false;
  item.status = status;
  persistLocalState(state);
  return true;
}

// ---- Phase 3 & 4 Queries: Spotlight, Recruiter Reels & Merit Aggregation ----
export async function listPublicSpotlightVideos(
  limit = 12,
  offset = 0
): Promise<{ items: VideoSubmissionRecord[]; total: number }> {
  const safeLimit = Math.max(1, Math.min(30, limit));
  const safeOffset = Math.max(0, offset);
  const pool = await getWorkflowPgPool();
  if (pool) {
    const [countRes, rowsRes] = await Promise.all([
      pool.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM sf_video_submissions
         WHERE status = 'ready' AND is_pinned = TRUE AND visibility = 'public'`
      ),
      pool.query<{ data: VideoSubmissionRecord }>(
        `SELECT data FROM sf_video_submissions
         WHERE status = 'ready' AND is_pinned = TRUE AND visibility = 'public'
         ORDER BY updated_at DESC LIMIT $1 OFFSET $2`,
        [safeLimit, safeOffset]
      ),
    ]);
    return {
      items: rowsRes.rows.map((r) => r.data),
      total: Number(countRes.rows[0]?.count ?? 0),
    };
  }
  const state = loadLocalState();
  const all = state.submissions
    .filter((s) => s.status === "ready" && s.isPinned && s.visibility === "public")
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return { items: all.slice(safeOffset, safeOffset + safeLimit), total: all.length };
}

export async function listRecruiterReelVideosForUsers(
  userIds: string[]
): Promise<VideoSubmissionRecord[]> {
  if (userIds.length === 0) return [];
  const pool = await getWorkflowPgPool();
  if (pool) {
    const res = await pool.query<{ data: VideoSubmissionRecord }>(
      `SELECT data FROM sf_video_submissions
       WHERE user_id = ANY($1::text[])
         AND status = 'ready'
         AND is_pinned = TRUE
         AND visibility IN ('recruiter', 'public')
       ORDER BY updated_at DESC LIMIT 60`,
      [userIds]
    );
    return res.rows.map((r) => r.data);
  }
  const set = new Set(userIds);
  const state = loadLocalState();
  return state.submissions
    .filter(
      (s) =>
        set.has(s.userId) &&
        s.status === "ready" &&
        s.isPinned &&
        (s.visibility === "recruiter" || s.visibility === "public")
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 60);
}

export async function listAllReadySubmissionsForMerit(): Promise<{
  submissions: VideoSubmissionRecord[];
  ideaCardSubmissionIds: Set<string>;
  peerChipsByUser: Map<string, number>;
}> {
  const pool = await getWorkflowPgPool();
  if (pool) {
    const [subsRes, ideaRes, fbRes] = await Promise.all([
      pool.query<{ data: VideoSubmissionRecord }>(
        `SELECT data FROM sf_video_submissions
         WHERE status = 'ready'
           AND is_pinned = TRUE
           AND (data->>'confidenceLevel') = 'camera_verified'
         ORDER BY updated_at DESC LIMIT 500`
      ),
      pool.query<{ submission_id: string }>(`SELECT submission_id FROM sf_idea_cards LIMIT 500`),
      pool.query<{ owner_id: string; voter_id: string; chip_type: string }>(
        `SELECT s.user_id AS owner_id, f.voter_id, f.chip_type
         FROM sf_video_feedback f
         JOIN sf_video_submissions s ON s.id = f.submission_id
         WHERE s.status = 'ready'
           AND s.is_pinned = TRUE
           AND (s.data->>'confidenceLevel') = 'camera_verified'
           AND f.chip_type IN ('clear_explanation', 'learned_something')`
      ),
    ]);
    const peerByUser = new Map<string, Set<string>>();
    for (const r of fbRes.rows) {
      if (r.voter_id === r.owner_id) continue;
      if (!peerByUser.has(r.owner_id)) peerByUser.set(r.owner_id, new Set());
      peerByUser.get(r.owner_id)!.add(`${r.voter_id}:${r.chip_type}`);
    }
    const peerChipsByUser = new Map<string, number>();
    for (const [uid, set] of peerByUser) peerChipsByUser.set(uid, set.size);
    return {
      submissions: subsRes.rows.map((r) => r.data),
      ideaCardSubmissionIds: new Set(ideaRes.rows.map((r) => r.submission_id)),
      peerChipsByUser,
    };
  }
  const state = loadLocalState();
  const submissions = state.submissions.filter(
    (s) =>
      s.status === "ready" &&
      s.isPinned &&
      s.confidenceLevel === "camera_verified"
  );
  const subOwner = new Map(submissions.map((s) => [s.id, s.userId]));
  const peerByUser = new Map<string, Set<string>>();
  for (const f of state.feedback) {
    const owner = subOwner.get(f.submissionId);
    if (!owner || owner === f.voterId) continue;
    if (f.chipType !== "clear_explanation" && f.chipType !== "learned_something") continue;
    if (!peerByUser.has(owner)) peerByUser.set(owner, new Set());
    peerByUser.get(owner)!.add(`${f.voterId}:${f.chipType}`);
  }
  const peerChipsByUser = new Map<string, number>();
  for (const [uid, set] of peerByUser) peerChipsByUser.set(uid, set.size);
  return {
    submissions,
    ideaCardSubmissionIds: new Set(state.ideaCards.map((c) => c.submissionId)),
    peerChipsByUser,
  };
}
