import crypto from "crypto";
import { Pool } from "pg";
import { decryptAtRest, encryptAtRest } from "../domain/security";
import type {
  AppNotification,
  Group,
  GroupMembership,
  InstituteApplication,
  Institution,
  InterviewRequest,
  InterviewScoreRecord,
  MentorFeedback,
  Sprint,
  SquadMessage,
  Standup,
  Story,
  StudentProgress,
  StudentToolWorkspace,
  Subtask,
  SubtaskArtifact,
  User,
} from "../domain/types";

export const DB_EPOCH_VERSION = "v2_clean_2_demo";

export interface PersistedStoreShape {
  dbEpoch?: string;
  trialClaimedIps?: string[];
  institutions: Institution[];
  users: User[];
  groups: Group[];
  memberships: GroupMembership[];
  sprints: Sprint[];
  stories: Story[];
  subtasks: Subtask[];
  artifacts: SubtaskArtifact[];
  standups: Standup[];
  feedbacks: MentorFeedback[];
  studentProgress: Record<string, StudentProgress>;
  notifications: AppNotification[];
  instituteApplications?: InstituteApplication[];
  squadMessages?: SquadMessage[];
  toolWorkspaces?: Record<string, StudentToolWorkspace>;
  interviewScores?: InterviewScoreRecord[];
  interviewRequests?: InterviewRequest[];
}

const UNNEST_BATCH_SIZE = 500;

const globalForPg = globalThis as unknown as {
  __roleloopPgPool?: Pool;
  __roleloopPgInit?: Promise<void>;
  __roleloopPgSchemaReady?: boolean;
  __roleloopPgScope?: {
    getStore: () =>
      | {
          pool?: Pool;
          connectionString?: string;
          waitUntil?: (promise: Promise<unknown>) => void;
        }
      | undefined;
  };
  __roleloopPgHashes?: Map<string, string>;
  __roleloopPgWriteQueue?: Promise<void>;
};

const IS_CLOUDFLARE_WORKERS =
  typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

const MAX_PG_HASH_CACHE_ENTRIES = 50_000;

function getHashCache(): Map<string, string> {
  if (!globalForPg.__roleloopPgHashes) {
    globalForPg.__roleloopPgHashes = new Map<string, string>();
  }
  const cache = globalForPg.__roleloopPgHashes;
  if (cache.size > MAX_PG_HASH_CACHE_ENTRIES) {
    const evictCount = cache.size - MAX_PG_HASH_CACHE_ENTRIES + 5_000;
    let removed = 0;
    for (const key of cache.keys()) {
      cache.delete(key);
      removed += 1;
      if (removed >= evictCount) break;
    }
  }
  return cache;
}

export function hashPersistedPayload(value: unknown): string {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(value))
    .digest("hex");
}

export function chunkArray<T>(items: T[], size = UNNEST_BATCH_SIZE): T[][] {
  if (items.length === 0) return [];
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

/**
 * Computes only items whose SHA-256 content hash differs from `lastHashes`.
 * Does NOT mutate `lastHashes`; callers commit hashes only after DB write succeeds.
 */
export function selectDirtyEntries<T>(
  entries: Array<{ cacheKey: string; item: T }>,
  lastHashes: ReadonlyMap<string, string>
): Array<{ cacheKey: string; hash: string; item: T }> {
  const dirty: Array<{ cacheKey: string; hash: string; item: T }> = [];
  for (const { cacheKey, item } of entries) {
    const hash = hashPersistedPayload(item);
    if (lastHashes.get(cacheKey) !== hash) {
      dirty.push({ cacheKey, hash, item });
    }
  }
  return dirty;
}

const TRANSIENT_PG_CODES = new Set([
  "ECONNRESET",
  "ETIMEDOUT",
  "EPIPE",
  "ENOTFOUND",
  "08000",
  "08001",
  "08003",
  "08006",
  "53300",
  "57P01",
  "57P02",
  "57P03",
]);

export function isTransientPgError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = (err as { code?: unknown }).code;
  if (typeof code === "string" && TRANSIENT_PG_CODES.has(code)) {
    return true;
  }
  const msg =
    err instanceof Error
      ? err.message.toLowerCase()
      : String((err as { message?: unknown }).message ?? "").toLowerCase();
  return (
    msg.includes("connection terminated unexpectedly") ||
    msg.includes("timeout exceeded when trying to connect") ||
    msg.includes("connection reset") ||
    msg.includes("socket hang up") ||
    msg.includes("too many clients")
  );
}

export async function withPgRetry<T>(
  operation: () => Promise<T>,
  options?: { maxAttempts?: number; baseDelayMs?: number }
): Promise<T> {
  const maxAttempts = Math.max(1, Math.min(options?.maxAttempts ?? 2, 4));
  const baseDelayMs = Math.max(0, options?.baseDelayMs ?? 80);
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await operation();
    } catch (err) {
      lastError = err;
      if (attempt >= maxAttempts || !isTransientPgError(err)) {
        throw err;
      }
      const jitter = Math.floor(Math.random() * 40);
      await new Promise((resolve) =>
        setTimeout(resolve, baseDelayMs * attempt + jitter)
      );
    }
  }
  throw lastError;
}

export function clearPgHashCacheForTests(): void {
  globalForPg.__roleloopPgHashes?.clear();
}

export function getDefaultPgPoolMax(
  env: Record<string, string | undefined> = process.env
): number {
  const raw = env.PG_POOL_MAX;
  if (raw !== undefined && raw.trim() !== "") {
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 1) {
      return Math.floor(parsed);
    }
  }
  return env.NODE_ENV === "production" ? 3 : 5;
}

let lastRateLimitCleanupMs = 0;

function createPool(url: string, workersMode: boolean): Pool {
  const caCert = process.env.PGSSL_CA_CERT?.replace(/\\n/g, "\n");
  const allowInsecureSsl = process.env.PGSSL_REJECT_UNAUTHORIZED === "false";
  const isHyperdriveProxy =
    url.includes(".hyperdrive.local") || url.includes("hyperdrive.local");
  const ssl = isHyperdriveProxy
    ? undefined
    : caCert
      ? { ca: caCert, rejectUnauthorized: true }
      : url.includes("localhost") || url.includes("127.0.0.1")
        ? undefined
        : { rejectUnauthorized: !allowInsecureSsl };
  const pool = new Pool({
    connectionString: url,
    ssl,
    max: workersMode ? 3 : getDefaultPgPoolMax(),
    idleTimeoutMillis: 15_000,
    connectionTimeoutMillis: 8_000,
    statement_timeout: 8_000,
    idle_in_transaction_session_timeout: 10_000,
    keepAlive: !workersMode,
  });
  pool.on("error", (err) => {
    console.warn("PG pool idle error:", err instanceof Error ? err.message : String(err));
  });
  return pool;
}

/** Attaches background promises (emails, workflow triggers) to Workers ctx.waitUntil when available. */
export function runInWorkerBackground(promise: Promise<unknown>): void {
  const safe = promise.catch((err) => {
    console.warn("Background task error:", err instanceof Error ? err.message : String(err));
  });
  const reqStore = globalForPg.__roleloopPgScope?.getStore();
  if (reqStore?.waitUntil) {
    reqStore.waitUntil(safe);
  }
}

export function hasPgPoolAvailable(): boolean {
  return Boolean(getPool());
}

function getPool(): Pool | null {
  const reqStore = globalForPg.__roleloopPgScope?.getStore();
  const url = reqStore?.connectionString || process.env.DATABASE_URL;
  if (!url) return null;
  if (IS_CLOUDFLARE_WORKERS) {
    if (reqStore) {
      if (!reqStore.pool) {
        reqStore.pool = createPool(url, true);
      }
      return reqStore.pool;
    }
    return null;
  }
  if (!globalForPg.__roleloopPgPool) {
    globalForPg.__roleloopPgPool = createPool(url, false);
  }
  return globalForPg.__roleloopPgPool;
}

export async function closePostgresPool(): Promise<void> {
  const pool = globalForPg.__roleloopPgPool;
  globalForPg.__roleloopPgPool = undefined;
  globalForPg.__roleloopPgInit = undefined;
  if (pool) {
    await pool.end().catch(() => {});
  }
}

const SCHEMA_MIGRATION_VERSION = "v9_audit_log";

function isMissingRelationPgError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = (err as { code?: unknown }).code;
  return code === "42P01";
}

async function runSchemaInit(pool: Pool): Promise<void> {
  try {
    const fastCheck = await pool.query<{ data: unknown }>(
      `SELECT data FROM sf_collections WHERE key = 'schemaMigrationVersion' LIMIT 1`
    );
    if (
      fastCheck.rows.length > 0 &&
      decryptAtRest<string>(fastCheck.rows[0].data) === SCHEMA_MIGRATION_VERSION
    ) {
      globalForPg.__roleloopPgSchemaReady = true;
      return;
    }
  } catch (err) {
    // Only run full DDL when the table itself does not exist yet; re-throw transient socket/timeout errors.
    if (!isMissingRelationPgError(err)) {
      throw err;
    }
  }

  const lockClient = await pool.connect();
  let lockHeld = false;
  try {
    // Advisory lock avoids concurrent serverless cold starts racing on DDL
    const lockRes = await lockClient.query<{ locked: boolean }>(
      `SELECT pg_try_advisory_lock(842910374) AS locked`
    );
    lockHeld = Boolean(lockRes.rows[0]?.locked);
    if (!lockHeld) {
      for (let attempt = 0; attempt < 10; attempt += 1) {
        await new Promise((r) => setTimeout(r, 400));
        try {
          const check = await lockClient.query<{ data: unknown }>(
            `SELECT data FROM sf_collections WHERE key = 'schemaMigrationVersion' LIMIT 1`
          );
          if (
            check.rows.length > 0 &&
            decryptAtRest<string>(check.rows[0].data) === SCHEMA_MIGRATION_VERSION
          ) {
            globalForPg.__roleloopPgSchemaReady = true;
            return;
          }
        } catch {
          // Leader still creating tables
        }
      }
      throw new Error("Database initialization timed out waiting for migration lock.");
    }
    await lockClient.query(
      `CREATE TABLE IF NOT EXISTS sf_institutions (
          id TEXT PRIMARY KEY,
          data JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_users (
          id TEXT PRIMARY KEY,
          email TEXT,
          github_username TEXT,
          institution_id TEXT,
          college_name TEXT,
          data JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_groups (
          id TEXT PRIMARY KEY,
          data JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_student_progress (
          user_id TEXT PRIMARY KEY,
          data JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_collections (
          key TEXT PRIMARY KEY,
          data JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_auth_state (
          key TEXT PRIMARY KEY,
          data JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_squad_messages (
          id TEXT PRIMARY KEY,
          channel_key TEXT NOT NULL,
          data JSONB NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_interview_requests (
          id TEXT PRIMARY KEY,
          institution_code TEXT NOT NULL,
          data JSONB NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_interview_scores (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          data JSONB NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_tool_workspaces (
          user_id TEXT PRIMARY KEY,
          data JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_standups (
          id TEXT PRIMARY KEY,
          sprint_id TEXT NOT NULL,
          data JSONB NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_notifications (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          data JSONB NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_memberships (
          id TEXT PRIMARY KEY,
          group_id TEXT NOT NULL,
          user_id TEXT NOT NULL,
          data JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_sprints (
          id TEXT PRIMARY KEY,
          group_id TEXT NOT NULL,
          data JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_stories (
          id TEXT PRIMARY KEY,
          sprint_id TEXT NOT NULL,
          data JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_subtasks (
          id TEXT PRIMARY KEY,
          sprint_id TEXT NOT NULL,
          story_id TEXT NOT NULL,
          assignee_id TEXT,
          data JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_artifacts (
          id TEXT PRIMARY KEY,
          subtask_id TEXT NOT NULL,
          submitted_by TEXT,
          data JSONB NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_processed_payments (
          payment_id TEXT PRIMARY KEY,
          order_id TEXT NOT NULL,
          user_id TEXT NOT NULL,
          amount_paise INT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_rate_limits (
          bucket_key TEXT PRIMARY KEY,
          count INT NOT NULL,
          reset_at TIMESTAMPTZ NOT NULL
        );
        CREATE TABLE IF NOT EXISTS sf_wf_workflows (
          id TEXT PRIMARY KEY,
          tenant_id TEXT NOT NULL,
          created_by TEXT NOT NULL,
          name TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL DEFAULT 'draft',
          active_version_id TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_wf_versions (
          id TEXT PRIMARY KEY,
          workflow_id TEXT NOT NULL,
          tenant_id TEXT NOT NULL,
          version_num INT NOT NULL,
          data JSONB NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_wf_runs (
          id TEXT PRIMARY KEY,
          workflow_id TEXT NOT NULL,
          version_id TEXT NOT NULL,
          tenant_id TEXT NOT NULL,
          trigger_type TEXT NOT NULL,
          status TEXT NOT NULL,
          data JSONB NOT NULL,
          started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          finished_at TIMESTAMPTZ
        );
        CREATE TABLE IF NOT EXISTS sf_wf_step_logs (
          id TEXT PRIMARY KEY,
          run_id TEXT NOT NULL,
          tenant_id TEXT NOT NULL,
          node_id TEXT NOT NULL,
          status TEXT NOT NULL,
          data JSONB NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_wf_credentials (
          id TEXT PRIMARY KEY,
          tenant_id TEXT NOT NULL,
          name TEXT NOT NULL,
          provider TEXT NOT NULL,
          data JSONB NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_wf_webhooks (
          id TEXT PRIMARY KEY,
          workflow_id TEXT NOT NULL,
          tenant_id TEXT NOT NULL,
          path_token TEXT NOT NULL UNIQUE,
          is_active BOOLEAN NOT NULL DEFAULT TRUE,
          data JSONB NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_wf_agent_memory (
          mem_key TEXT PRIMARY KEY,
          tenant_id TEXT NOT NULL,
          data JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_wf_cron_state (
          workflow_id TEXT PRIMARY KEY,
          tenant_id TEXT NOT NULL,
          last_slot TEXT NOT NULL,
          next_run_at TIMESTAMPTZ NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_video_prompts (
          id TEXT PRIMARY KEY,
          mode TEXT NOT NULL,
          domain TEXT NOT NULL,
          data JSONB NOT NULL,
          is_active BOOLEAN NOT NULL DEFAULT TRUE,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_camera_nonces (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          prompt_id TEXT NOT NULL,
          mode TEXT NOT NULL,
          expires_at TIMESTAMPTZ NOT NULL,
          consumed_at TIMESTAMPTZ,
          data JSONB NOT NULL,
          issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_video_submissions (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          prompt_id TEXT NOT NULL,
          mode TEXT NOT NULL,
          domain TEXT NOT NULL,
          visibility TEXT NOT NULL DEFAULT 'private',
          is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
          status TEXT NOT NULL DEFAULT 'uploading',
          data JSONB NOT NULL,
          expires_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_interview_turns (
          id TEXT PRIMARY KEY,
          submission_id TEXT,
          nonce_id TEXT NOT NULL,
          turn_number INT NOT NULL,
          data JSONB NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_idea_cards (
          submission_id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          data JSONB NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_video_feedback (
          id TEXT PRIMARY KEY,
          submission_id TEXT NOT NULL,
          voter_id TEXT NOT NULL,
          chip_type TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          UNIQUE (submission_id, voter_id, chip_type)
        );
        CREATE TABLE IF NOT EXISTS sf_video_reports (
          id TEXT PRIMARY KEY,
          submission_id TEXT NOT NULL,
          reporter_id TEXT NOT NULL,
          reason TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'open',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_sf_video_feedback_sub ON sf_video_feedback(submission_id);
        CREATE INDEX IF NOT EXISTS idx_sf_video_reports_status ON sf_video_reports(status, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_sf_camera_nonces_user ON sf_camera_nonces(user_id, issued_at DESC);
        CREATE INDEX IF NOT EXISTS idx_sf_video_submissions_user_pinned ON sf_video_submissions(user_id, is_pinned) WHERE status <> 'deleted';
        CREATE INDEX IF NOT EXISTS idx_sf_video_submissions_domain_vis ON sf_video_submissions(domain, status, visibility);
        CREATE INDEX IF NOT EXISTS idx_sf_interview_turns_nonce ON sf_interview_turns(nonce_id, turn_number ASC);
        CREATE INDEX IF NOT EXISTS idx_sf_interview_turns_sub ON sf_interview_turns(submission_id, turn_number ASC);
        CREATE INDEX IF NOT EXISTS idx_sf_wf_agent_memory_tenant ON sf_wf_agent_memory(tenant_id, updated_at DESC);
        CREATE INDEX IF NOT EXISTS idx_sf_wf_cron_tenant ON sf_wf_cron_state(tenant_id, next_run_at ASC);
        CREATE INDEX IF NOT EXISTS idx_sf_wf_workflows_tenant ON sf_wf_workflows(tenant_id, updated_at DESC);
        CREATE INDEX IF NOT EXISTS idx_sf_wf_versions_wf ON sf_wf_versions(workflow_id, tenant_id, version_num DESC);
        CREATE INDEX IF NOT EXISTS idx_sf_wf_runs_wf ON sf_wf_runs(workflow_id, tenant_id, started_at DESC);
        CREATE INDEX IF NOT EXISTS idx_sf_wf_steps_run ON sf_wf_step_logs(run_id, tenant_id, created_at ASC);
        CREATE INDEX IF NOT EXISTS idx_sf_wf_creds_tenant ON sf_wf_credentials(tenant_id, updated_at DESC);
        CREATE INDEX IF NOT EXISTS idx_sf_wf_webhooks_token ON sf_wf_webhooks(path_token, tenant_id);
        CREATE INDEX IF NOT EXISTS idx_sf_wf_webhooks_wf ON sf_wf_webhooks(workflow_id, tenant_id);
        CREATE INDEX IF NOT EXISTS idx_sf_wf_runs_tenant_wf ON sf_wf_runs(tenant_id, workflow_id);
        CREATE INDEX IF NOT EXISTS idx_sf_squad_messages_channel_desc ON sf_squad_messages(channel_key, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_sf_notifications_user_desc ON sf_notifications(user_id, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_sf_standups_sprint_desc ON sf_standups(sprint_id, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_sf_interview_requests_inst_desc ON sf_interview_requests(institution_code, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_sf_interview_scores_user_desc ON sf_interview_scores(user_id, created_at DESC);
        ALTER TABLE sf_users ADD COLUMN IF NOT EXISTS github_username TEXT;
        ALTER TABLE sf_users ADD COLUMN IF NOT EXISTS institution_id TEXT;
        ALTER TABLE sf_users ADD COLUMN IF NOT EXISTS college_name TEXT;
        ALTER TABLE sf_subtasks ADD COLUMN IF NOT EXISTS assignee_id TEXT;
        ALTER TABLE sf_artifacts ADD COLUMN IF NOT EXISTS submitted_by TEXT;
        CREATE INDEX IF NOT EXISTS idx_sf_users_email ON sf_users(email);
        CREATE INDEX IF NOT EXISTS idx_sf_users_github ON sf_users(github_username);
        CREATE INDEX IF NOT EXISTS idx_sf_users_inst ON sf_users(institution_id);
        CREATE INDEX IF NOT EXISTS idx_sf_users_college ON sf_users(college_name);
        CREATE INDEX IF NOT EXISTS idx_sf_squad_messages_channel ON sf_squad_messages(channel_key, created_at);
        CREATE INDEX IF NOT EXISTS idx_sf_interview_requests_inst ON sf_interview_requests(institution_code, created_at);
        CREATE INDEX IF NOT EXISTS idx_sf_interview_scores_user ON sf_interview_scores(user_id, created_at);
        CREATE INDEX IF NOT EXISTS idx_sf_standups_sprint ON sf_standups(sprint_id, created_at);
        CREATE INDEX IF NOT EXISTS idx_sf_notifications_user ON sf_notifications(user_id, created_at);
        CREATE INDEX IF NOT EXISTS idx_sf_memberships_user ON sf_memberships(user_id);
        CREATE INDEX IF NOT EXISTS idx_sf_memberships_group ON sf_memberships(group_id);
        CREATE INDEX IF NOT EXISTS idx_sf_sprints_group ON sf_sprints(group_id);
        CREATE INDEX IF NOT EXISTS idx_sf_stories_sprint ON sf_stories(sprint_id);
        CREATE INDEX IF NOT EXISTS idx_sf_subtasks_sprint ON sf_subtasks(sprint_id);
        CREATE INDEX IF NOT EXISTS idx_sf_subtasks_story ON sf_subtasks(story_id);
        CREATE INDEX IF NOT EXISTS idx_sf_subtasks_assignee ON sf_subtasks(assignee_id);
        CREATE INDEX IF NOT EXISTS idx_sf_artifacts_subtask ON sf_artifacts(subtask_id);
        CREATE TABLE IF NOT EXISTS sf_schema_migrations (
          version TEXT PRIMARY KEY,
          description TEXT NOT NULL,
          applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_audit_logs (
          seq BIGSERIAL PRIMARY KEY,
          id TEXT UNIQUE NOT NULL,
          actor_id TEXT NOT NULL,
          actor_type TEXT NOT NULL,
          action TEXT NOT NULL,
          target TEXT NOT NULL,
          meta JSONB NOT NULL DEFAULT '{}'::jsonb,
          prev_hash TEXT NOT NULL,
          entry_hash TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_sf_audit_logs_actor ON sf_audit_logs(actor_id, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_sf_artifacts_submitted_by ON sf_artifacts(submitted_by);`
      );
      await runVersionedMigrations(pool, lockClient);
      await applyOneTimeDbEpochReset(pool);
      await backfillScopedLookupColumns(pool);
      // Non-destructive cleanup of retired demo accounts (keeps all real student rows)
      await lockClient.query(`DELETE FROM sf_users WHERE id IN ('u-real-demo', 'u-fe-1')`);
      await lockClient.query(`DELETE FROM sf_student_progress WHERE user_id IN ('u-real-demo', 'u-fe-1')`);
      await lockClient.query(`DELETE FROM sf_memberships WHERE user_id IN ('u-real-demo', 'u-fe-1')`);
      await lockClient.query(
        `INSERT INTO sf_collections (key, data, updated_at)
         VALUES ('schemaMigrationVersion', $1::jsonb, NOW())
         ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
        [JSON.stringify(encryptAtRest(SCHEMA_MIGRATION_VERSION))]
      );
      globalForPg.__roleloopPgSchemaReady = true;
    } finally {
      if (lockHeld) {
        await lockClient.query(`SELECT pg_advisory_unlock(842910374)`).catch(() => {});
      }
      lockClient.release();
    }
}

async function ensureTables(pool: Pool): Promise<void> {
  if (globalForPg.__roleloopPgSchemaReady) return;
  if (IS_CLOUDFLARE_WORKERS) {
    // Never share an init promise across per-request Worker pools.
    await runSchemaInit(pool);
    return;
  }
  if (!globalForPg.__roleloopPgInit) {
    globalForPg.__roleloopPgInit = runSchemaInit(pool).catch((err) => {
      globalForPg.__roleloopPgInit = undefined;
      throw err;
    });
  }
  await globalForPg.__roleloopPgInit;
}

function normalizeLookupText(val: string | undefined): string {
  return (val ?? "").trim().toLowerCase();
}

async function truncateAllStateTables(pool: Pool): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `TRUNCATE TABLE
         sf_institutions,
         sf_users,
         sf_groups,
         sf_student_progress,
         sf_collections,
         sf_auth_state,
         sf_squad_messages,
         sf_interview_requests,
         sf_interview_scores,
         sf_tool_workspaces,
         sf_standups,
         sf_notifications,
         sf_memberships,
         sf_sprints,
         sf_stories,
         sf_subtasks,
         sf_artifacts`
    );
    await client.query(
      `INSERT INTO sf_collections (key, data, updated_at)
       VALUES ('dbEpoch', $1::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
      [JSON.stringify(encryptAtRest(DB_EPOCH_VERSION))]
    );
    await client.query("COMMIT");
    getHashCache().clear();
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function truncateAllTablesForFreshReset(): Promise<void> {
  const pool = getPool();
  if (!pool) return;
  await ensureTables(pool);
  await truncateAllStateTables(pool);
}

async function applyOneTimeDbEpochReset(pool: Pool): Promise<void> {
  if (process.env.VITEST) return;
  const epochRes = await pool.query<{ data: unknown }>(
    `SELECT data FROM sf_collections WHERE key = 'dbEpoch' LIMIT 1`
  );
  const existingEpoch =
    epochRes.rows.length > 0 ? decryptAtRest<string>(epochRes.rows[0].data) : null;
  if (existingEpoch === DB_EPOCH_VERSION) {
    return;
  }
  await truncateAllStateTables(pool);
}

function resolveUserLookupCols(user: User, instByName?: ReadonlyMap<string, string>) {
  const githubUsername = normalizeLookupText(user.githubUsername);
  const collegeName = normalizeLookupText(user.college);
  const resolvedInstId =
    user.institutionId ??
    (user.userType === "mentor"
      ? "__mentor__"
      : instByName?.get(collegeName) ?? "");
  return {
    githubUsername,
    institutionId: resolvedInstId,
    collegeName,
  };
}

async function backfillScopedLookupColumns(pool: Pool): Promise<void> {
  const [usersRes, subtasksRes, artifactsRes] = await Promise.all([
    pool.query<{ id: string; data: unknown }>(
      `SELECT id, data FROM sf_users
       WHERE github_username IS NULL OR institution_id IS NULL OR college_name IS NULL
       LIMIT 5000`
    ),
    pool.query<{ id: string; data: unknown }>(
      `SELECT id, data FROM sf_subtasks WHERE assignee_id IS NULL LIMIT 5000`
    ),
    pool.query<{ id: string; data: unknown }>(
      `SELECT id, data FROM sf_artifacts WHERE submitted_by IS NULL LIMIT 5000`
    ),
  ]);

  if (usersRes.rows.length > 0) {
    const instRes = await pool.query<{ data: unknown }>(`SELECT data FROM sf_institutions`);
    const instByName = new Map<string, string>();
    for (const row of instRes.rows) {
      const inst = decryptAtRest<Institution>(row.data);
      instByName.set(normalizeLookupText(inst.name), inst.id);
    }
    const decodedUsers = usersRes.rows.map((r) => decryptAtRest<User>(r.data));
    for (const batch of chunkArray(decodedUsers)) {
      const cols = batch.map((u) => resolveUserLookupCols(u, instByName));
      await pool.query(
        `UPDATE sf_users AS u
         SET github_username = v.gh,
             institution_id = v.iid,
             college_name = v.col
         FROM UNNEST($1::text[], $2::text[], $3::text[], $4::text[]) AS v(id, gh, iid, col)
         WHERE u.id = v.id`,
        [
          batch.map((u) => u.id),
          cols.map((c) => c.githubUsername),
          cols.map((c) => c.institutionId),
          cols.map((c) => c.collegeName),
        ]
      );
    }
  }

  if (subtasksRes.rows.length > 0) {
    const decodedSubtasks = subtasksRes.rows.map((r) => decryptAtRest<Subtask>(r.data));
    for (const batch of chunkArray(decodedSubtasks)) {
      await pool.query(
        `UPDATE sf_subtasks AS s
         SET assignee_id = v.aid
         FROM UNNEST($1::text[], $2::text[]) AS v(id, aid)
         WHERE s.id = v.id`,
        [batch.map((s) => s.id), batch.map((s) => s.assigneeId ?? "")]
      );
    }
  }

  if (artifactsRes.rows.length > 0) {
    const decodedArtifacts = artifactsRes.rows.map((r) => decryptAtRest<SubtaskArtifact>(r.data));
    for (const batch of chunkArray(decodedArtifacts)) {
      await pool.query(
        `UPDATE sf_artifacts AS a
         SET submitted_by = v.uid
         FROM UNNEST($1::text[], $2::text[]) AS v(id, uid)
         WHERE a.id = v.id`,
        [batch.map((a) => a.id), batch.map((a) => a.submittedBy ?? "")]
      );
    }
  }
}

function hashEmailLookup(email: string): string {
  return crypto
    .createHash("sha256")
    .update(email.trim().toLowerCase())
    .digest("hex");
}

/**
 * Persists encrypted ephemeral auth state (OTPs, login lockouts) across serverless instances.
 */
export async function saveEncryptedAuthState(key: string, payload: unknown): Promise<void> {
  const pool = getPool();
  if (!pool) return;
  try {
    await ensureTables(pool);
    const encrypted = encryptAtRest(payload);
    await pool.query(
      `INSERT INTO sf_auth_state (key, data, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
      [key, JSON.stringify(encrypted)]
    );
  } catch {
    // Non-fatal
  }
}

/**
 * Serializes read-modify-write updates on one sf_auth_state key across serverless instances
 * using a transaction-scoped advisory lock + FOR UPDATE row lock (closes OTP/lockout races).
 */
export async function mutateEncryptedAuthStateAtomically<T, R>(
  key: string,
  fn: (current: T | null) => { save?: T; delete?: boolean; result: R }
): Promise<{ ok: true; result: R } | { ok: false }> {
  const pool = getPool();
  if (!pool) return { ok: false };
  await ensureTables(pool);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [key]);
    const rowRes = await client.query<{ data: unknown }>(
      `SELECT data FROM sf_auth_state WHERE key = $1 FOR UPDATE`,
      [key]
    );
    const current = rowRes.rows.length > 0 ? decryptAtRest<T>(rowRes.rows[0].data) : null;
    const outcome = fn(current);
    if (outcome.delete) {
      await client.query(`DELETE FROM sf_auth_state WHERE key = $1`, [key]);
    } else if (outcome.save !== undefined) {
      await client.query(
        `INSERT INTO sf_auth_state (key, data, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
        [key, JSON.stringify(encryptAtRest(outcome.save))]
      );
    }
    await client.query("COMMIT");
    return { ok: true, result: outcome.result };
  } catch {
    await client.query("ROLLBACK").catch(() => {});
    return { ok: false };
  } finally {
    client.release();
  }
}

export async function loadEncryptedAuthState<T>(key: string): Promise<T | null> {
  const pool = getPool();
  if (!pool) return null;
  try {
    await ensureTables(pool);
    const res = await pool.query<{ data: unknown }>(
      `SELECT data FROM sf_auth_state WHERE key = $1 LIMIT 1`,
      [key]
    );
    if (res.rows.length === 0) return null;
    return decryptAtRest<T>(res.rows[0].data);
  } catch {
    return null;
  }
}

export async function deleteEncryptedAuthState(key: string): Promise<void> {
  const pool = getPool();
  if (!pool) return;
  try {
    await ensureTables(pool);
    await pool.query(`DELETE FROM sf_auth_state WHERE key = $1`, [key]);
  } catch {
    // Non-fatal
  }
}

/**
 * Atomic per-student AES-256-GCM encrypted progress upsert.
 */
export async function saveStudentProgressRow(
  userId: string,
  progress: StudentProgress
): Promise<void> {
  const pool = getPool();
  if (!pool) return;
  try {
    await ensureTables(pool);
    const encrypted = encryptAtRest(progress);
    await withPgRetry(() =>
      pool.query(
        `INSERT INTO sf_student_progress (user_id, data, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (user_id)
         DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
        [userId, JSON.stringify(encrypted)]
      )
    );
    getHashCache().set(`prog:${userId}`, hashPersistedPayload(progress));
  } catch {
    // Non-fatal
  }
}

export async function upsertNormalizedSquadMessage(msg: SquadMessage): Promise<void> {
  const pool = getPool();
  if (!pool) return;
  try {
    await ensureTables(pool);
    await pool.query(
      `INSERT INTO sf_squad_messages (id, channel_key, data, created_at)
       VALUES ($1, $2, $3::jsonb, NOW())
       ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
      [msg.id, msg.channelKey, JSON.stringify(encryptAtRest(msg))]
    );
  } catch {
    // Non-fatal
  }
}

export async function upsertNormalizedInterviewRequest(req: InterviewRequest): Promise<void> {
  const pool = getPool();
  if (!pool) return;
  try {
    await ensureTables(pool);
    await pool.query(
      `INSERT INTO sf_interview_requests (id, institution_code, data, created_at)
       VALUES ($1, $2, $3::jsonb, NOW())
       ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
      [req.id, req.institutionCode, JSON.stringify(encryptAtRest(req))]
    );
  } catch {
    // Non-fatal
  }
}

export async function upsertNormalizedInterviewScore(rec: InterviewScoreRecord): Promise<void> {
  const pool = getPool();
  if (!pool) return;
  try {
    await ensureTables(pool);
    await pool.query(
      `INSERT INTO sf_interview_scores (id, user_id, data, created_at)
       VALUES ($1, $2, $3::jsonb, NOW())
       ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
      [rec.id, rec.userId, JSON.stringify(encryptAtRest(rec))]
    );
  } catch {
    // Non-fatal
  }
}

export async function upsertNormalizedToolWorkspace(ws: StudentToolWorkspace): Promise<void> {
  const pool = getPool();
  if (!pool) return;
  try {
    await ensureTables(pool);
    await withPgRetry(() =>
      pool.query(
        `INSERT INTO sf_tool_workspaces (user_id, data, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (user_id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
        [ws.userId, JSON.stringify(encryptAtRest(ws))]
      )
    );
  } catch {
    // Non-fatal
  }
}

export async function upsertNormalizedStandup(st: Standup): Promise<void> {
  const pool = getPool();
  if (!pool) return;
  try {
    await ensureTables(pool);
    await pool.query(
      `INSERT INTO sf_standups (id, sprint_id, data, created_at)
       VALUES ($1, $2, $3::jsonb, $4::timestamptz)
       ON CONFLICT (id) DO NOTHING`,
      [st.id, st.sprintId, JSON.stringify(encryptAtRest(st)), st.createdAt]
    );
  } catch {
    // Non-fatal
  }
}

export async function upsertNormalizedNotification(notif: AppNotification): Promise<void> {
  const pool = getPool();
  if (!pool) return;
  try {
    await ensureTables(pool);
    await pool.query(
      `INSERT INTO sf_notifications (id, user_id, data, created_at)
       VALUES ($1, $2, $3::jsonb, $4::timestamptz)
       ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
      [notif.id, notif.userId, JSON.stringify(encryptAtRest(notif)), notif.createdAt]
    );
  } catch {
    // Non-fatal
  }
}

export async function upsertNormalizedMembership(mem: GroupMembership): Promise<void> {
  const pool = getPool();
  if (!pool) return;
  try {
    await ensureTables(pool);
    await pool.query(
      `INSERT INTO sf_memberships (id, group_id, user_id, data, updated_at)
       VALUES ($1, $2, $3, $4::jsonb, NOW())
       ON CONFLICT (id) DO UPDATE SET group_id = EXCLUDED.group_id, user_id = EXCLUDED.user_id, data = EXCLUDED.data, updated_at = NOW()`,
      [mem.id, mem.groupId, mem.userId, JSON.stringify(encryptAtRest(mem))]
    );
  } catch {
    // Non-fatal
  }
}

export async function deleteNormalizedMembership(membershipId: string): Promise<void> {
  const pool = getPool();
  if (!pool) return;
  try {
    await ensureTables(pool);
    await pool.query(`DELETE FROM sf_memberships WHERE id = $1`, [membershipId]);
    getHashCache().delete(`mem:${membershipId}`);
  } catch {
    // Non-fatal
  }
}

export async function upsertNormalizedInstitution(inst: Institution): Promise<void> {
  const pool = getPool();
  if (!pool) return;
  try {
    await ensureTables(pool);
    await withPgRetry(() =>
      pool.query(
        `INSERT INTO sf_institutions (id, data, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
        [inst.id, JSON.stringify(encryptAtRest(inst))]
      )
    );
    getHashCache().set(`inst:${inst.id}`, hashPersistedPayload(inst));
  } catch {
    // Non-fatal
  }
}

export async function upsertNormalizedUser(user: User): Promise<void> {
  const pool = getPool();
  if (!pool) return;
  try {
    await ensureTables(pool);
    const cols = resolveUserLookupCols(user);
    await withPgRetry(() =>
      pool.query(
        `INSERT INTO sf_users (id, email, github_username, institution_id, college_name, data, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, NOW())
         ON CONFLICT (id) DO UPDATE SET
           email = EXCLUDED.email,
           github_username = EXCLUDED.github_username,
           institution_id = EXCLUDED.institution_id,
           college_name = EXCLUDED.college_name,
           data = EXCLUDED.data,
           updated_at = NOW()`,
        [
          user.id,
          hashEmailLookup(user.email),
          cols.githubUsername,
          cols.institutionId,
          cols.collegeName,
          JSON.stringify(encryptAtRest(user)),
        ]
      )
    );
    getHashCache().set(`user:${user.id}`, hashPersistedPayload(user));
  } catch {
    // Non-fatal
  }
}

export async function upsertNormalizedGroup(group: Group): Promise<void> {
  const pool = getPool();
  if (!pool) return;
  try {
    await ensureTables(pool);
    await pool.query(
      `INSERT INTO sf_groups (id, data, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
      [group.id, JSON.stringify(encryptAtRest(group))]
    );
    getHashCache().set(`group:${group.id}`, hashPersistedPayload(group));
  } catch {
    // Non-fatal
  }
}

export async function upsertNormalizedSprint(sp: Sprint): Promise<void> {
  const pool = getPool();
  if (!pool) return;
  try {
    await ensureTables(pool);
    await pool.query(
      `INSERT INTO sf_sprints (id, group_id, data, updated_at)
       VALUES ($1, $2, $3::jsonb, NOW())
       ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
      [sp.id, sp.groupId, JSON.stringify(encryptAtRest(sp))]
    );
    getHashCache().set(`sp:${sp.id}`, hashPersistedPayload(sp));
  } catch {
    // Non-fatal
  }
}

export async function upsertNormalizedStory(story: Story): Promise<void> {
  const pool = getPool();
  if (!pool) return;
  try {
    await ensureTables(pool);
    await pool.query(
      `INSERT INTO sf_stories (id, sprint_id, data, updated_at)
       VALUES ($1, $2, $3::jsonb, NOW())
       ON CONFLICT (id) DO UPDATE SET sprint_id = EXCLUDED.sprint_id, data = EXCLUDED.data, updated_at = NOW()`,
      [story.id, story.sprintId, JSON.stringify(encryptAtRest(story))]
    );
    getHashCache().set(`st:${story.id}`, hashPersistedPayload(story));
  } catch {
    // Non-fatal
  }
}

export async function upsertNormalizedSubtask(sub: Subtask, sprintId = ""): Promise<void> {
  const pool = getPool();
  if (!pool) return;
  try {
    await ensureTables(pool);
    await pool.query(
      `INSERT INTO sf_subtasks (id, sprint_id, story_id, assignee_id, data, updated_at)
       VALUES ($1, $2, $3, $4, $5::jsonb, NOW())
       ON CONFLICT (id) DO UPDATE SET
         sprint_id = CASE WHEN EXCLUDED.sprint_id <> '' THEN EXCLUDED.sprint_id ELSE sf_subtasks.sprint_id END,
         story_id = EXCLUDED.story_id,
         assignee_id = EXCLUDED.assignee_id,
         data = EXCLUDED.data,
         updated_at = NOW()`,
      [sub.id, sprintId, sub.storyId, sub.assigneeId ?? "", JSON.stringify(encryptAtRest(sub))]
    );
    getHashCache().set(`sub:${sub.id}`, hashPersistedPayload(sub));
  } catch {
    // Non-fatal
  }
}

export async function upsertNormalizedArtifact(art: SubtaskArtifact): Promise<void> {
  const pool = getPool();
  if (!pool) return;
  try {
    await ensureTables(pool);
    await pool.query(
      `INSERT INTO sf_artifacts (id, subtask_id, submitted_by, data, created_at)
       VALUES ($1, $2, $3, $4::jsonb, $5::timestamptz)
       ON CONFLICT (id) DO UPDATE SET submitted_by = EXCLUDED.submitted_by, data = EXCLUDED.data`,
      [art.id, art.subtaskId, art.submittedBy ?? "", JSON.stringify(encryptAtRest(art)), art.createdAt]
    );
    getHashCache().set(`art:${art.id}`, hashPersistedPayload(art));
  } catch {
    // Non-fatal
  }
}

export async function upsertNormalizedNotificationsBatch(notifs: AppNotification[]): Promise<void> {
  const pool = getPool();
  if (!pool || notifs.length === 0) return;
  try {
    await ensureTables(pool);
    const hashes = getHashCache();
    for (const batch of chunkArray(notifs)) {
      await pool.query(
        `INSERT INTO sf_notifications (id, user_id, data, created_at)
         SELECT id, uid, d::jsonb, ts::timestamptz
         FROM UNNEST($1::text[], $2::text[], $3::text[], $4::text[]) AS t(id, uid, d, ts)
         ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
        [
          batch.map((n) => n.id),
          batch.map((n) => n.userId),
          batch.map((n) => JSON.stringify(encryptAtRest(n))),
          batch.map((n) => n.createdAt),
        ]
      );
      for (const n of batch) {
        hashes.set(`notif:${n.id}`, hashPersistedPayload(n));
      }
    }
  } catch {
    // Non-fatal
  }
}

export type PostgresLoadResult =
  | { status: "ok"; state: PersistedStoreShape }
  | { status: "empty" }
  | { status: "error" };

export async function loadStateFromPostgresResult(): Promise<PostgresLoadResult> {
  const pool = getPool();
  if (!pool) return { status: "empty" };
  try {
    await ensureTables(pool);
    const [
      instRes,
      usersRes,
      groupsRes,
      progRes,
      colRes,
      msgRes,
      ireqRes,
      iscoreRes,
      toolRes,
      standupRes,
      notifRes,
      memRes,
      spRes,
      storyRes,
      subRes,
      artRes,
    ] = await Promise.all([
      pool.query<{ data: unknown }>(`SELECT data FROM sf_institutions`),
      pool.query<{ data: unknown }>(`SELECT data FROM sf_users`),
      pool.query<{ data: unknown }>(`SELECT data FROM sf_groups`),
      pool.query<{ user_id: string; data: unknown }>(
        `SELECT user_id, data FROM sf_student_progress`
      ),
      pool.query<{ key: string; data: unknown }>(`SELECT key, data FROM sf_collections`),
      pool.query<{ data: unknown }>(`SELECT data FROM sf_squad_messages ORDER BY created_at ASC`),
      pool.query<{ data: unknown }>(`SELECT data FROM sf_interview_requests ORDER BY created_at DESC`),
      pool.query<{ data: unknown }>(`SELECT data FROM sf_interview_scores ORDER BY created_at DESC`),
      pool.query<{ user_id: string; data: unknown }>(`SELECT user_id, data FROM sf_tool_workspaces`),
      pool.query<{ data: unknown }>(`SELECT data FROM sf_standups ORDER BY created_at ASC`),
      pool.query<{ data: unknown }>(`SELECT data FROM sf_notifications ORDER BY created_at ASC`),
      pool.query<{ data: unknown }>(`SELECT data FROM sf_memberships`),
      pool.query<{ data: unknown }>(`SELECT data FROM sf_sprints`),
      pool.query<{ data: unknown }>(`SELECT data FROM sf_stories`),
      pool.query<{ data: unknown }>(`SELECT data FROM sf_subtasks`),
      pool.query<{ data: unknown }>(`SELECT data FROM sf_artifacts ORDER BY created_at ASC`),
    ]);

    if (instRes.rows.length === 0 && usersRes.rows.length === 0) {
      return { status: "empty" };
    }

    const hashes = getHashCache();
    const institutions = instRes.rows.map((r) => decryptAtRest<Institution>(r.data));
    const users = usersRes.rows.map((r) => decryptAtRest<User>(r.data));
    const groups = groupsRes.rows.map((r) => decryptAtRest<Group>(r.data));

    for (const inst of institutions) {
      hashes.set(`inst:${inst.id}`, hashPersistedPayload(inst));
    }
    for (const u of users) {
      hashes.set(`user:${u.id}`, hashPersistedPayload(u));
    }
    for (const g of groups) {
      hashes.set(`group:${g.id}`, hashPersistedPayload(g));
    }

    const colMap = new Map<string, unknown>();
    for (const row of colRes.rows) {
      const val = decryptAtRest<unknown>(row.data);
      colMap.set(row.key, val);
      hashes.set(`col:${row.key}`, hashPersistedPayload(val));
    }

    const studentProgress: Record<string, StudentProgress> = {};
    for (const row of progRes.rows) {
      const prog = decryptAtRest<StudentProgress>(row.data);
      studentProgress[row.user_id] = prog;
      hashes.set(`prog:${row.user_id}`, hashPersistedPayload(prog));
    }

    const normalizedMessages = msgRes.rows.map((r) => decryptAtRest<SquadMessage>(r.data));
    const normalizedRequests = ireqRes.rows.map((r) => decryptAtRest<InterviewRequest>(r.data));
    const normalizedScores = iscoreRes.rows.map((r) => decryptAtRest<InterviewScoreRecord>(r.data));
    const normalizedStandups = standupRes.rows.map((r) => decryptAtRest<Standup>(r.data));
    const normalizedNotifs = notifRes.rows.map((r) => decryptAtRest<AppNotification>(r.data));
    const normalizedMems = memRes.rows.map((r) => decryptAtRest<GroupMembership>(r.data));
    const normalizedSprints = spRes.rows.map((r) => decryptAtRest<Sprint>(r.data));
    const normalizedStories = storyRes.rows.map((r) => decryptAtRest<Story>(r.data));
    const normalizedSubtasks = subRes.rows.map((r) => decryptAtRest<Subtask>(r.data));
    const normalizedArtifacts = artRes.rows.map((r) => decryptAtRest<SubtaskArtifact>(r.data));
    const normalizedTools: Record<string, StudentToolWorkspace> = {};
    for (const row of toolRes.rows) {
      normalizedTools[row.user_id] = decryptAtRest<StudentToolWorkspace>(row.data);
    }

    for (const m of normalizedMems) hashes.set(`mem:${m.id}`, hashPersistedPayload(m));
    for (const sp of normalizedSprints) hashes.set(`sp:${sp.id}`, hashPersistedPayload(sp));
    for (const st of normalizedStories) hashes.set(`st:${st.id}`, hashPersistedPayload(st));
    for (const sub of normalizedSubtasks) hashes.set(`sub:${sub.id}`, hashPersistedPayload(sub));
    for (const art of normalizedArtifacts) hashes.set(`art:${art.id}`, hashPersistedPayload(art));
    for (const st of normalizedStandups) hashes.set(`std:${st.id}`, hashPersistedPayload(st));
    for (const n of normalizedNotifs) hashes.set(`notif:${n.id}`, hashPersistedPayload(n));

    return {
      status: "ok",
      state: {
        dbEpoch: (colMap.get("dbEpoch") as string | undefined) ?? DB_EPOCH_VERSION,
        trialClaimedIps: (colMap.get("trialClaimedIps") as string[] | undefined) ?? [],
        institutions,
        users,
        groups,
        memberships:
          normalizedMems.length > 0
            ? normalizedMems
            : (colMap.get("memberships") as GroupMembership[]) ?? [],
        sprints:
          normalizedSprints.length > 0
            ? normalizedSprints
            : (colMap.get("sprints") as Sprint[]) ?? [],
        stories:
          normalizedStories.length > 0
            ? normalizedStories
            : (colMap.get("stories") as Story[]) ?? [],
        subtasks:
          normalizedSubtasks.length > 0
            ? normalizedSubtasks
            : (colMap.get("subtasks") as Subtask[]) ?? [],
        artifacts:
          normalizedArtifacts.length > 0
            ? normalizedArtifacts
            : (colMap.get("artifacts") as SubtaskArtifact[]) ?? [],
        standups:
          normalizedStandups.length > 0
            ? normalizedStandups
            : (colMap.get("standups") as Standup[]) ?? [],
        feedbacks: (colMap.get("feedbacks") as MentorFeedback[]) ?? [],
        studentProgress,
        notifications:
          normalizedNotifs.length > 0
            ? normalizedNotifs
            : (colMap.get("notifications") as AppNotification[]) ?? [],
        instituteApplications:
          (colMap.get("instituteApplications") as InstituteApplication[]) ?? [],
        squadMessages:
          normalizedMessages.length > 0
            ? normalizedMessages
            : (colMap.get("squadMessages") as SquadMessage[]) ?? [],
        toolWorkspaces:
          Object.keys(normalizedTools).length > 0
            ? normalizedTools
            : (colMap.get("toolWorkspaces") as Record<string, StudentToolWorkspace>) ?? {},
        interviewScores:
          normalizedScores.length > 0
            ? normalizedScores
            : (colMap.get("interviewScores") as InterviewScoreRecord[]) ?? [],
        interviewRequests:
          normalizedRequests.length > 0
            ? normalizedRequests
            : (colMap.get("interviewRequests") as InterviewRequest[]) ?? [],
      },
    };
  } catch {
    return { status: "error" };
  }
}

export async function loadStateFromPostgres(): Promise<PersistedStoreShape | null> {
  const res = await loadStateFromPostgresResult();
  return res.status === "ok" ? res.state : null;
}

async function runBatchKeyValueUpsert(
  pool: Pool,
  table: "sf_institutions" | "sf_groups" | "sf_student_progress" | "sf_collections",
  keyCol: "id" | "user_id" | "key",
  dirty: Array<{ cacheKey: string; hash: string; id: string; item: unknown }>,
  hashes: Map<string, string>
): Promise<void> {
  if (dirty.length === 0) return;
  for (const batch of chunkArray(dirty)) {
    const keys = batch.map((b) => b.id);
    const payloads = batch.map((b) => JSON.stringify(encryptAtRest(b.item)));
    await pool.query(
      `INSERT INTO ${table} (${keyCol}, data, updated_at)
       SELECT k, d::jsonb, NOW()
       FROM UNNEST($1::text[], $2::text[]) AS t(k, d)
       ON CONFLICT (${keyCol}) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
      [keys, payloads]
    );
    for (const row of batch) {
      hashes.set(row.cacheKey, row.hash);
    }
  }
}

async function runBatchUsersUpsert(
  pool: Pool,
  dirty: Array<{ cacheKey: string; hash: string; item: User }>,
  hashes: Map<string, string>,
  instByName?: ReadonlyMap<string, string>
): Promise<void> {
  if (dirty.length === 0) return;
  for (const batch of chunkArray(dirty)) {
    const ids = batch.map((b) => b.item.id);
    const emails = batch.map((b) => hashEmailLookup(b.item.email));
    const cols = batch.map((b) => resolveUserLookupCols(b.item, instByName));
    const payloads = batch.map((b) => JSON.stringify(encryptAtRest(b.item)));
    await pool.query(
      `INSERT INTO sf_users (id, email, github_username, institution_id, college_name, data, updated_at)
       SELECT i, e, gh, iid, col, d::jsonb, NOW()
       FROM UNNEST($1::text[], $2::text[], $3::text[], $4::text[], $5::text[], $6::text[])
         AS t(i, e, gh, iid, col, d)
       ON CONFLICT (id) DO UPDATE
         SET email = EXCLUDED.email,
             github_username = EXCLUDED.github_username,
             institution_id = EXCLUDED.institution_id,
             college_name = EXCLUDED.college_name,
             data = EXCLUDED.data,
             updated_at = NOW()`,
      [
        ids,
        emails,
        cols.map((c) => c.githubUsername),
        cols.map((c) => c.institutionId),
        cols.map((c) => c.collegeName),
        payloads,
      ]
    );
    for (const row of batch) {
      hashes.set(row.cacheKey, row.hash);
    }
  }
}

async function flushDiffedStateToPostgres(state: PersistedStoreShape): Promise<void> {
  const pool = getPool();
  if (!pool) return;
  try {
    await ensureTables(pool);
    const hashes = getHashCache();

    const dirtyInsts = selectDirtyEntries(
      state.institutions.map((inst) => ({ cacheKey: `inst:${inst.id}`, item: inst })),
      hashes
    ).map((d) => ({ ...d, id: d.item.id }));

    const dirtyUsers = selectDirtyEntries(
      state.users.map((u) => ({ cacheKey: `user:${u.id}`, item: u })),
      hashes
    );

    const dirtyGroups = selectDirtyEntries(
      state.groups.map((g) => ({ cacheKey: `group:${g.id}`, item: g })),
      hashes
    ).map((d) => ({ ...d, id: d.item.id }));

    const dirtyProgress = selectDirtyEntries(
      Object.entries(state.studentProgress).map(([userId, prog]) => ({
        cacheKey: `prog:${userId}`,
        item: prog,
      })),
      hashes
    ).map((d) => ({
      ...d,
      id: d.cacheKey.slice("prog:".length),
    }));

    // Persist ONLY small admin/feedback collections in sf_collections;
    // student & sprint entities use row-level normalized tables so 3,000+ concurrent writers never overwrite each other.
    const collectionPairs: Array<[string, unknown]> = [
      ["dbEpoch", state.dbEpoch ?? DB_EPOCH_VERSION],
      ["trialClaimedIps", state.trialClaimedIps ?? []],
      ["feedbacks", state.feedbacks],
      ["instituteApplications", state.instituteApplications ?? []],
    ];

    const storySprintMap = new Map(state.stories.map((st) => [st.id, st.sprintId]));

    const dirtyCollections = selectDirtyEntries(
      collectionPairs.map(([key, data]) => ({ cacheKey: `col:${key}`, item: data })),
      hashes
    ).map((d) => ({
      ...d,
      id: d.cacheKey.slice("col:".length),
    }));

    const dirtyMemberships = selectDirtyEntries(
      state.memberships.map((m) => ({ cacheKey: `mem:${m.id}`, item: m })),
      hashes
    );
    const dirtySprints = selectDirtyEntries(
      state.sprints.map((sp) => ({ cacheKey: `sp:${sp.id}`, item: sp })),
      hashes
    );
    const dirtyStories = selectDirtyEntries(
      state.stories.map((st) => ({ cacheKey: `st:${st.id}`, item: st })),
      hashes
    );
    const dirtySubtasks = selectDirtyEntries(
      state.subtasks.map((sub) => ({ cacheKey: `sub:${sub.id}`, item: sub })),
      hashes
    );
    const dirtyArtifacts = selectDirtyEntries(
      state.artifacts.map((art) => ({ cacheKey: `art:${art.id}`, item: art })),
      hashes
    );
    const dirtyStandups = selectDirtyEntries(
      state.standups.map((st) => ({ cacheKey: `std:${st.id}`, item: st })),
      hashes
    );
    const dirtyNotifs = selectDirtyEntries(
      state.notifications.map((n) => ({ cacheKey: `notif:${n.id}`, item: n })),
      hashes
    );

    const instByName = new Map(
      state.institutions.map((inst) => [normalizeLookupText(inst.name), inst.id])
    );

    await Promise.all([
      runBatchKeyValueUpsert(pool, "sf_institutions", "id", dirtyInsts, hashes),
      runBatchUsersUpsert(pool, dirtyUsers, hashes, instByName),
      runBatchKeyValueUpsert(pool, "sf_groups", "id", dirtyGroups, hashes),
      runBatchKeyValueUpsert(
        pool,
        "sf_student_progress",
        "user_id",
        dirtyProgress,
        hashes
      ),
      runBatchKeyValueUpsert(pool, "sf_collections", "key", dirtyCollections, hashes),
      (async () => {
        for (const batch of chunkArray(dirtyMemberships)) {
          await pool.query(
            `INSERT INTO sf_memberships (id, group_id, user_id, data, updated_at)
             SELECT i, gid, uid, d::jsonb, NOW()
             FROM UNNEST($1::text[], $2::text[], $3::text[], $4::text[]) AS t(i, gid, uid, d)
             ON CONFLICT (id) DO UPDATE SET group_id = EXCLUDED.group_id, user_id = EXCLUDED.user_id, data = EXCLUDED.data, updated_at = NOW()`,
            [
              batch.map((b) => b.item.id),
              batch.map((b) => b.item.groupId),
              batch.map((b) => b.item.userId),
              batch.map((b) => JSON.stringify(encryptAtRest(b.item))),
            ]
          );
          for (const row of batch) hashes.set(row.cacheKey, row.hash);
        }
      })(),
      (async () => {
        for (const batch of chunkArray(dirtySprints)) {
          await pool.query(
            `INSERT INTO sf_sprints (id, group_id, data, updated_at)
             SELECT i, gid, d::jsonb, NOW()
             FROM UNNEST($1::text[], $2::text[], $3::text[]) AS t(i, gid, d)
             ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
            [
              batch.map((b) => b.item.id),
              batch.map((b) => b.item.groupId),
              batch.map((b) => JSON.stringify(encryptAtRest(b.item))),
            ]
          );
          for (const row of batch) hashes.set(row.cacheKey, row.hash);
        }
      })(),
      (async () => {
        for (const batch of chunkArray(dirtyStories)) {
          await pool.query(
            `INSERT INTO sf_stories (id, sprint_id, data, updated_at)
             SELECT i, sid, d::jsonb, NOW()
             FROM UNNEST($1::text[], $2::text[], $3::text[]) AS t(i, sid, d)
             ON CONFLICT (id) DO UPDATE SET sprint_id = EXCLUDED.sprint_id, data = EXCLUDED.data, updated_at = NOW()`,
            [
              batch.map((b) => b.item.id),
              batch.map((b) => b.item.sprintId),
              batch.map((b) => JSON.stringify(encryptAtRest(b.item))),
            ]
          );
          for (const row of batch) hashes.set(row.cacheKey, row.hash);
        }
      })(),
      (async () => {
        for (const batch of chunkArray(dirtySubtasks)) {
          await pool.query(
            `INSERT INTO sf_subtasks (id, sprint_id, story_id, assignee_id, data, updated_at)
             SELECT i, spid, stid, aid, d::jsonb, NOW()
             FROM UNNEST($1::text[], $2::text[], $3::text[], $4::text[], $5::text[]) AS t(i, spid, stid, aid, d)
             ON CONFLICT (id) DO UPDATE SET
               sprint_id = CASE WHEN EXCLUDED.sprint_id <> '' THEN EXCLUDED.sprint_id ELSE sf_subtasks.sprint_id END,
               story_id = EXCLUDED.story_id,
               assignee_id = EXCLUDED.assignee_id,
               data = EXCLUDED.data,
               updated_at = NOW()`,
            [
              batch.map((b) => b.item.id),
              batch.map((b) => storySprintMap.get(b.item.storyId) ?? ""),
              batch.map((b) => b.item.storyId),
              batch.map((b) => b.item.assigneeId ?? ""),
              batch.map((b) => JSON.stringify(encryptAtRest(b.item))),
            ]
          );
          for (const row of batch) hashes.set(row.cacheKey, row.hash);
        }
      })(),
      (async () => {
        for (const batch of chunkArray(dirtyArtifacts)) {
          await pool.query(
            `INSERT INTO sf_artifacts (id, subtask_id, submitted_by, data, created_at)
             SELECT i, subid, uid, d::jsonb, ts::timestamptz
             FROM UNNEST($1::text[], $2::text[], $3::text[], $4::text[], $5::text[]) AS t(i, subid, uid, d, ts)
             ON CONFLICT (id) DO UPDATE SET submitted_by = EXCLUDED.submitted_by, data = EXCLUDED.data`,
            [
              batch.map((b) => b.item.id),
              batch.map((b) => b.item.subtaskId),
              batch.map((b) => b.item.submittedBy ?? ""),
              batch.map((b) => JSON.stringify(encryptAtRest(b.item))),
              batch.map((b) => b.item.createdAt),
            ]
          );
          for (const row of batch) hashes.set(row.cacheKey, row.hash);
        }
      })(),
      (async () => {
        for (const batch of chunkArray(dirtyStandups)) {
          await pool.query(
            `INSERT INTO sf_standups (id, sprint_id, data, created_at)
             SELECT i, spid, d::jsonb, ts::timestamptz
             FROM UNNEST($1::text[], $2::text[], $3::text[], $4::text[]) AS t(i, spid, d, ts)
             ON CONFLICT (id) DO NOTHING`,
            [
              batch.map((b) => b.item.id),
              batch.map((b) => b.item.sprintId),
              batch.map((b) => JSON.stringify(encryptAtRest(b.item))),
              batch.map((b) => b.item.createdAt),
            ]
          );
          for (const row of batch) hashes.set(row.cacheKey, row.hash);
        }
      })(),
      (async () => {
        for (const batch of chunkArray(dirtyNotifs)) {
          await pool.query(
            `INSERT INTO sf_notifications (id, user_id, data, created_at)
             SELECT i, uid, d::jsonb, ts::timestamptz
             FROM UNNEST($1::text[], $2::text[], $3::text[], $4::text[]) AS t(i, uid, d, ts)
             ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
            [
              batch.map((b) => b.item.id),
              batch.map((b) => b.item.userId),
              batch.map((b) => JSON.stringify(encryptAtRest(b.item))),
              batch.map((b) => b.item.createdAt),
            ]
          );
          for (const row of batch) hashes.set(row.cacheKey, row.hash);
        }
      })(),
    ]);
  } catch {
    // Non-fatal fallback
  }
}

export async function saveStateToPostgres(state: PersistedStoreShape): Promise<void> {
  const prev = globalForPg.__roleloopPgWriteQueue ?? Promise.resolve();
  const next = prev.then(() => flushDiffedStateToPostgres(state));
  globalForPg.__roleloopPgWriteQueue = next.catch(() => undefined);
  await next;
}

export async function flushPgWrites(): Promise<void> {
  await (globalForPg.__roleloopPgWriteQueue ?? Promise.resolve());
}

export interface ScopedStudentSnapshot {
  user: User;
  progress: StudentProgress | null;
  toolWorkspace: StudentToolWorkspace | null;
  interviewScores: InterviewScoreRecord[];
  notifications: AppNotification[];
  memberships: GroupMembership[];
  group: Group | null;
  sprints: Sprint[];
  stories: Story[];
  subtasks: Subtask[];
  standups: Standup[];
}

export async function loadScopedUserByIdFromPostgres(
  userId: string,
  options?: { throwOnDbError?: boolean }
): Promise<User | null> {
  const pool = getPool();
  if (!pool) return null;
  try {
    await ensureTables(pool);
    const res = await pool.query<{ data: unknown }>(
      `SELECT data FROM sf_users WHERE id = $1 LIMIT 1`,
      [userId]
    );
    if (res.rows.length === 0) return null;
    const user = decryptAtRest<User>(res.rows[0].data);
    getHashCache().set(`user:${user.id}`, hashPersistedPayload(user));
    return user;
  } catch (err) {
    if (options?.throwOnDbError) throw err;
    return null;
  }
}

export async function loadScopedUserByEmailFromPostgres(email: string): Promise<User | null> {
  const pool = getPool();
  if (!pool) return null;
  try {
    await ensureTables(pool);
    const lookup = hashEmailLookup(email);
    const res = await pool.query<{ data: unknown }>(
      `SELECT data FROM sf_users WHERE email = $1 LIMIT 1`,
      [lookup]
    );
    if (res.rows.length === 0) return null;
    const user = decryptAtRest<User>(res.rows[0].data);
    getHashCache().set(`user:${user.id}`, hashPersistedPayload(user));
    return user;
  } catch {
    return null;
  }
}

export async function loadScopedUserAndToolWorkspaceFromPostgres(
  userId: string
): Promise<{ user: User; toolWorkspace: StudentToolWorkspace | null } | null> {
  const pool = getPool();
  if (!pool) return null;
  try {
    await ensureTables(pool);
    const [userRes, toolRes] = await Promise.all([
      pool.query<{ data: unknown }>(`SELECT data FROM sf_users WHERE id = $1 LIMIT 1`, [userId]),
      pool.query<{ data: unknown }>(
        `SELECT data FROM sf_tool_workspaces WHERE user_id = $1 LIMIT 1`,
        [userId]
      ),
    ]);
    if (userRes.rows.length === 0) return null;
    const user = decryptAtRest<User>(userRes.rows[0].data);
    getHashCache().set(`user:${user.id}`, hashPersistedPayload(user));
    const toolWorkspace =
      toolRes.rows.length > 0
        ? decryptAtRest<StudentToolWorkspace>(toolRes.rows[0].data)
        : null;
    return { user, toolWorkspace };
  } catch {
    return null;
  }
}

export async function loadScopedStudentFromPostgres(
  userId: string,
  options?: { throwOnDbError?: boolean }
): Promise<ScopedStudentSnapshot | null> {
  const pool = getPool();
  if (!pool) return null;
  try {
    await ensureTables(pool);
    const [userRes, progRes, toolRes, scoresRes, notifRes, memRes] = await Promise.all([
      pool.query<{ data: unknown }>(`SELECT data FROM sf_users WHERE id = $1 LIMIT 1`, [userId]),
      pool.query<{ data: unknown }>(
        `SELECT data FROM sf_student_progress WHERE user_id = $1 LIMIT 1`,
        [userId]
      ),
      pool.query<{ data: unknown }>(
        `SELECT data FROM sf_tool_workspaces WHERE user_id = $1 LIMIT 1`,
        [userId]
      ),
      pool.query<{ data: unknown }>(
        `SELECT data FROM sf_interview_scores WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
        [userId]
      ),
      pool.query<{ data: unknown }>(
        `SELECT data FROM sf_notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20`,
        [userId]
      ),
      pool.query<{ data: unknown }>(
        `SELECT data FROM sf_memberships WHERE user_id = $1 LIMIT 20`,
        [userId]
      ),
    ]);
    if (userRes.rows.length === 0) return null;

    const hashes = getHashCache();
    const user = decryptAtRest<User>(userRes.rows[0].data);
    hashes.set(`user:${user.id}`, hashPersistedPayload(user));

    const progress =
      progRes.rows.length > 0 ? decryptAtRest<StudentProgress>(progRes.rows[0].data) : null;
    if (progress) {
      hashes.set(`prog:${userId}`, hashPersistedPayload(progress));
    }

    const toolWorkspace =
      toolRes.rows.length > 0
        ? decryptAtRest<StudentToolWorkspace>(toolRes.rows[0].data)
        : null;

    const interviewScores = scoresRes.rows.map((r) => decryptAtRest<InterviewScoreRecord>(r.data));
    const notifications = notifRes.rows.map((r) => decryptAtRest<AppNotification>(r.data));
    const memberships = memRes.rows.map((r) => decryptAtRest<GroupMembership>(r.data));

    let group: Group | null = null;
    let sprints: Sprint[] = [];
    let stories: Story[] = [];
    let subtasks: Subtask[] = [];
    let standups: Standup[] = [];
    const primaryGroupId = memberships[0]?.groupId;
    if (primaryGroupId) {
      const [gRes, spRes, teamMemRes] = await Promise.all([
        pool.query<{ data: unknown }>(`SELECT data FROM sf_groups WHERE id = $1 LIMIT 1`, [
          primaryGroupId,
        ]),
        pool.query<{ data: unknown }>(`SELECT data FROM sf_sprints WHERE group_id = $1`, [
          primaryGroupId,
        ]),
        pool.query<{ data: unknown }>(`SELECT data FROM sf_memberships WHERE group_id = $1`, [
          primaryGroupId,
        ]),
      ]);
      if (gRes.rows.length > 0) {
        group = decryptAtRest<Group>(gRes.rows[0].data);
        hashes.set(`group:${group.id}`, hashPersistedPayload(group));
      }
      sprints = spRes.rows.map((r) => decryptAtRest<Sprint>(r.data));
      for (const sp of sprints) hashes.set(`sp:${sp.id}`, hashPersistedPayload(sp));
      const allGroupMems = teamMemRes.rows.map((r) => decryptAtRest<GroupMembership>(r.data));
      for (const gm of allGroupMems) {
        hashes.set(`mem:${gm.id}`, hashPersistedPayload(gm));
        if (!memberships.some((m) => m.id === gm.id)) {
          memberships.push(gm);
        }
      }
      const activeSprint = sprints.find((s) => s.status === "active") ?? sprints[0];
      if (activeSprint) {
        const [stRes, storyRes, subRes] = await Promise.all([
          pool.query<{ data: unknown }>(
            `SELECT data FROM sf_standups WHERE sprint_id = $1 ORDER BY created_at DESC LIMIT 80`,
            [activeSprint.id]
          ),
          pool.query<{ data: unknown }>(
            `SELECT data FROM sf_stories WHERE sprint_id = $1`,
            [activeSprint.id]
          ),
          pool.query<{ data: unknown }>(
            `SELECT data FROM sf_subtasks WHERE sprint_id = $1`,
            [activeSprint.id]
          ),
        ]);
        standups = stRes.rows.map((r) => decryptAtRest<Standup>(r.data));
        stories = storyRes.rows.map((r) => decryptAtRest<Story>(r.data));
        subtasks = subRes.rows.map((r) => decryptAtRest<Subtask>(r.data));
        for (const s of stories) hashes.set(`st:${s.id}`, hashPersistedPayload(s));
        for (const sb of subtasks) hashes.set(`sub:${sb.id}`, hashPersistedPayload(sb));
      }
    }

    return {
      user,
      progress,
      toolWorkspace,
      interviewScores,
      notifications,
      memberships,
      group,
      sprints,
      stories,
      subtasks,
      standups,
    };
  } catch (err) {
    if (options?.throwOnDbError) throw err;
    return null;
  }
}

export async function loadScopedGroupMessagesFromPostgres(
  channelKey: string,
  limit = 100
): Promise<SquadMessage[]> {
  const pool = getPool();
  if (!pool) return [];
  try {
    await ensureTables(pool);
    const safeLimit = Math.min(Math.max(limit, 1), 250);
    const res = await pool.query<{ data: unknown }>(
      `SELECT data FROM sf_squad_messages WHERE channel_key = $1 ORDER BY created_at DESC LIMIT $2`,
      [channelKey, safeLimit]
    );
    return res.rows.map((r) => decryptAtRest<SquadMessage>(r.data)).reverse();
  } catch {
    return [];
  }
}

export async function loadScopedStandupsFromPostgres(
  sprintId: string,
  limit = 80
): Promise<Standup[]> {
  const pool = getPool();
  if (!pool) return [];
  try {
    await ensureTables(pool);
    const safeLimit = Math.min(Math.max(limit, 1), 200);
    const res = await pool.query<{ data: unknown }>(
      `SELECT data FROM sf_standups WHERE sprint_id = $1 ORDER BY created_at DESC LIMIT $2`,
      [sprintId, safeLimit]
    );
    return res.rows.map((r) => decryptAtRest<Standup>(r.data));
  } catch {
    return [];
  }
}

export async function checkPostgresHealth(): Promise<{
  configured: boolean;
  reachable: boolean;
}> {
  const pool = getPool();
  if (!pool) return { configured: false, reachable: false };
  try {
    await pool.query("SELECT 1");
    return { configured: true, reachable: true };
  } catch {
    return { configured: true, reachable: false };
  }
}

export interface ScopedInstitutionSnapshot {
  institution: Institution;
  groups: Group[];
  users: User[];
  memberships: GroupMembership[];
  sprints: Sprint[];
  stories: Story[];
  subtasks: Subtask[];
  studentProgress: Record<string, StudentProgress>;
  toolWorkspaces: Record<string, StudentToolWorkspace>;
  notifications: AppNotification[];
  interviewRequests: InterviewRequest[];
}

export interface ScopedPortfolioSnapshot {
  user: User;
  progress: StudentProgress | null;
  toolWorkspace: StudentToolWorkspace | null;
  interviewScores: InterviewScoreRecord[];
  memberships: GroupMembership[];
  groups: Group[];
  subtasks: Subtask[];
  artifacts: SubtaskArtifact[];
  feedbacks: MentorFeedback[];
}

export async function hasAnySeededPostgresState(): Promise<boolean> {
  const pool = getPool();
  if (!pool) return false;
  try {
    await ensureTables(pool);
    const res = await pool.query<{ exists: boolean }>(
      `SELECT EXISTS (SELECT 1 FROM sf_institutions LIMIT 1) AS exists`
    );
    return Boolean(res.rows[0]?.exists);
  } catch {
    return false;
  }
}

export async function loadScopedPortfolioByUsernameFromPostgres(
  githubUsername: string,
  options?: { throwOnDbError?: boolean }
): Promise<ScopedPortfolioSnapshot | null> {
  const pool = getPool();
  if (!pool) return null;
  const lookup = normalizeLookupText(githubUsername);
  if (!lookup) return null;

  const queryUserRow = async () => {
    const exact = await pool.query<{ data: unknown }>(
      `SELECT data FROM sf_users WHERE github_username = $1 LIMIT 1`,
      [lookup]
    );
    if (exact.rows.length > 0) return exact.rows[0];
    const ci = await pool.query<{ data: unknown }>(
      `SELECT data FROM sf_users WHERE LOWER(github_username) = $1 LIMIT 1`,
      [lookup]
    );
    return ci.rows[0] ?? null;
  };

  let userRow: { data: unknown } | null = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      userRow = await queryUserRow();
      break;
    } catch (err) {
      if (isMissingRelationPgError(err)) {
        try {
          await ensureTables(pool);
          userRow = await queryUserRow();
          break;
        } catch (retryErr) {
          console.warn(
            "Portfolio user lookup failed after schema init:",
            retryErr instanceof Error ? retryErr.message : String(retryErr)
          );
          if (options?.throwOnDbError) throw retryErr;
          return null;
        }
      }
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 150));
        continue;
      }
      console.warn(
        "Portfolio user lookup transient error:",
        err instanceof Error ? err.message : String(err)
      );
      if (options?.throwOnDbError) throw err;
      return null;
    }
  }
  if (!userRow) return null;

  try {
    const hashes = getHashCache();
    const user = decryptAtRest<User>(userRow.data);
    hashes.set(`user:${user.id}`, hashPersistedPayload(user));

    const settled = await Promise.allSettled([
      pool.query<{ data: unknown }>(
        `SELECT data FROM sf_student_progress WHERE user_id = $1 LIMIT 1`,
        [user.id]
      ),
      pool.query<{ data: unknown }>(
        `SELECT data FROM sf_tool_workspaces WHERE user_id = $1 LIMIT 1`,
        [user.id]
      ),
      pool.query<{ data: unknown }>(
        `SELECT data FROM sf_interview_scores WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100`,
        [user.id]
      ),
      pool.query<{ data: unknown }>(
        `SELECT data FROM sf_memberships WHERE user_id = $1 LIMIT 50`,
        [user.id]
      ),
      pool.query<{ data: unknown }>(
        `SELECT data FROM sf_subtasks WHERE assignee_id = $1`,
        [user.id]
      ),
      pool.query<{ data: unknown }>(
        `SELECT data FROM sf_artifacts WHERE submitted_by = $1 ORDER BY created_at ASC`,
        [user.id]
      ),
      pool.query<{ data: unknown }>(
        `SELECT data FROM sf_collections WHERE key = 'feedbacks' LIMIT 1`
      ),
    ]);

    const rowsOf = (idx: number): Array<{ data: unknown }> => {
      const r = settled[idx];
      if (r.status === "fulfilled") return r.value.rows;
      console.warn(
        `Portfolio enrichment query #${idx} failed:`,
        r.reason instanceof Error ? r.reason.message : String(r.reason)
      );
      return [];
    };

    const progRows = rowsOf(0);
    const toolRows = rowsOf(1);
    const scoreRows = rowsOf(2);
    const memRows = rowsOf(3);
    const subRows = rowsOf(4);
    const artRows = rowsOf(5);
    const fbRows = rowsOf(6);

    const progress =
      progRows.length > 0 ? decryptAtRest<StudentProgress>(progRows[0].data) : null;
    if (progress) hashes.set(`prog:${user.id}`, hashPersistedPayload(progress));

    const toolWorkspace =
      toolRows.length > 0
        ? decryptAtRest<StudentToolWorkspace>(toolRows[0].data)
        : null;
    const interviewScores = scoreRows.map((r) =>
      decryptAtRest<InterviewScoreRecord>(r.data)
    );
    const memberships = memRows.map((r) => decryptAtRest<GroupMembership>(r.data));
    const subtasks = subRows.map((r) => decryptAtRest<Subtask>(r.data));
    const artifacts = artRows.map((r) => decryptAtRest<SubtaskArtifact>(r.data));
    for (const m of memberships) hashes.set(`mem:${m.id}`, hashPersistedPayload(m));
    for (const s of subtasks) hashes.set(`sub:${s.id}`, hashPersistedPayload(s));
    for (const a of artifacts) hashes.set(`art:${a.id}`, hashPersistedPayload(a));

    const groupIds = Array.from(new Set(memberships.map((m) => m.groupId)));
    let groups: Group[] = [];
    if (groupIds.length > 0) {
      try {
        const groupsRes = await pool.query<{ data: unknown }>(
          `SELECT data FROM sf_groups WHERE id = ANY($1::text[])`,
          [groupIds]
        );
        groups = groupsRes.rows.map((r) => decryptAtRest<Group>(r.data));
        for (const g of groups) hashes.set(`group:${g.id}`, hashPersistedPayload(g));
      } catch (groupErr) {
        console.warn(
          "Portfolio groups enrichment failed:",
          groupErr instanceof Error ? groupErr.message : String(groupErr)
        );
      }
    }

    const allFeedbacks =
      fbRows.length > 0 ? decryptAtRest<MentorFeedback[]>(fbRows[0].data) : [];
    const subIdSet = new Set(subtasks.map((s) => s.id));
    const feedbacks = allFeedbacks.filter((f) => subIdSet.has(f.subtaskId));

    return {
      user,
      progress,
      toolWorkspace,
      interviewScores,
      memberships,
      groups,
      subtasks,
      artifacts,
      feedbacks,
    };
  } catch (err) {
    console.warn(
      "Portfolio snapshot decode failed:",
      err instanceof Error ? err.message : String(err)
    );
    if (options?.throwOnDbError) throw err;
    return null;
  }
}

/**
 * Loads one college's institution metadata, squads, matching students,
 * strictly their sf_student_progress, tool workspaces, and notifications (via ANY($1)),
 * plus active sprint rows without loading other colleges' students or chat logs.
 */
export async function loadScopedInstitutionFromPostgres(
  institutionIdOrCode: string
): Promise<ScopedInstitutionSnapshot | null> {
  const pool = getPool();
  if (!pool) return null;
  try {
    await ensureTables(pool);
    const [instRes, groupsRes] = await Promise.all([
      pool.query<{ data: unknown }>(`SELECT data FROM sf_institutions`),
      pool.query<{ data: unknown }>(`SELECT data FROM sf_groups`),
    ]);

    const institutions = instRes.rows.map((r) => decryptAtRest<Institution>(r.data));
    const normalizedNeedle = institutionIdOrCode.trim().toUpperCase();
    const institution = institutions.find(
      (i) =>
        i.id === institutionIdOrCode || i.code.toUpperCase() === normalizedNeedle
    );
    if (!institution) return null;

    const hashes = getHashCache();
    hashes.set(`inst:${institution.id}`, hashPersistedPayload(institution));

    const groups = groupsRes.rows
      .map((r) => decryptAtRest<Group>(r.data))
      .filter((g) => g.institutionId === institution.id);
    for (const g of groups) {
      hashes.set(`group:${g.id}`, hashPersistedPayload(g));
    }

    const groupIds = groups.map((g) => g.id);
    const collegeKey = normalizeLookupText(institution.name);
    const [usersRes, memRes, spRes, reqRes] = await Promise.all([
      pool.query<{ data: unknown }>(
        `SELECT data FROM sf_users
         WHERE institution_id = $1 OR college_name = $2 OR institution_id = '__mentor__'`,
        [institution.id, collegeKey]
      ),
      groupIds.length > 0
        ? pool.query<{ data: unknown }>(
            `SELECT data FROM sf_memberships WHERE group_id = ANY($1::text[])`,
            [groupIds]
          )
        : Promise.resolve({ rows: [] as Array<{ data: unknown }> }),
      groupIds.length > 0
        ? pool.query<{ data: unknown }>(
            `SELECT data FROM sf_sprints WHERE group_id = ANY($1::text[])`,
            [groupIds]
          )
        : Promise.resolve({ rows: [] as Array<{ data: unknown }> }),
      pool.query<{ data: unknown }>(
        `SELECT data FROM sf_interview_requests WHERE institution_code = $1 ORDER BY created_at DESC LIMIT 100`,
        [institution.code]
      ),
    ]);

    const users = usersRes.rows
      .map((r) => decryptAtRest<User>(r.data))
      .filter(
        (u) =>
          u.institutionId === institution.id ||
          u.college === institution.name ||
          u.userType === "mentor"
      );
    for (const u of users) {
      hashes.set(`user:${u.id}`, hashPersistedPayload(u));
    }

    const memberships = memRes.rows.map((r) => decryptAtRest<GroupMembership>(r.data));
    const sprints = spRes.rows.map((r) => decryptAtRest<Sprint>(r.data));
    for (const m of memberships) hashes.set(`mem:${m.id}`, hashPersistedPayload(m));
    for (const sp of sprints) hashes.set(`sp:${sp.id}`, hashPersistedPayload(sp));

    const activeSprintIds = sprints
      .filter((sp) => sp.status === "active")
      .map((sp) => sp.id);
    const studentIds = users.filter((u) => u.userType === "student").map((u) => u.id);

    const [progRes, toolRes, notifRes, storyRes, subRes] = await Promise.all([
      studentIds.length > 0
        ? pool.query<{ user_id: string; data: unknown }>(
            `SELECT user_id, data FROM sf_student_progress WHERE user_id = ANY($1::text[])`,
            [studentIds]
          )
        : Promise.resolve({ rows: [] as Array<{ user_id: string; data: unknown }> }),
      studentIds.length > 0
        ? pool.query<{ user_id: string; data: unknown }>(
            `SELECT user_id, data FROM sf_tool_workspaces WHERE user_id = ANY($1::text[])`,
            [studentIds]
          )
        : Promise.resolve({ rows: [] as Array<{ user_id: string; data: unknown }> }),
      studentIds.length > 0
        ? pool.query<{ data: unknown }>(
            `SELECT data FROM sf_notifications WHERE user_id = ANY($1::text[]) ORDER BY created_at DESC LIMIT 3000`,
            [studentIds]
          )
        : Promise.resolve({ rows: [] as Array<{ data: unknown }> }),
      activeSprintIds.length > 0
        ? pool.query<{ data: unknown }>(
            `SELECT data FROM sf_stories WHERE sprint_id = ANY($1::text[])`,
            [activeSprintIds]
          )
        : Promise.resolve({ rows: [] as Array<{ data: unknown }> }),
      activeSprintIds.length > 0
        ? pool.query<{ data: unknown }>(
            `SELECT data FROM sf_subtasks WHERE sprint_id = ANY($1::text[])`,
            [activeSprintIds]
          )
        : Promise.resolve({ rows: [] as Array<{ data: unknown }> }),
    ]);

    const studentProgress: Record<string, StudentProgress> = {};
    for (const row of progRes.rows) {
      const prog = decryptAtRest<StudentProgress>(row.data);
      studentProgress[row.user_id] = prog;
      hashes.set(`prog:${row.user_id}`, hashPersistedPayload(prog));
    }

    const toolWorkspaces: Record<string, StudentToolWorkspace> = {};
    for (const row of toolRes.rows) {
      toolWorkspaces[row.user_id] = decryptAtRest<StudentToolWorkspace>(row.data);
    }

    const notifications = notifRes.rows.map((r) => decryptAtRest<AppNotification>(r.data));
    const stories = storyRes.rows.map((r) => decryptAtRest<Story>(r.data));
    const subtasks = subRes.rows.map((r) => decryptAtRest<Subtask>(r.data));
    for (const n of notifications) hashes.set(`notif:${n.id}`, hashPersistedPayload(n));
    for (const st of stories) hashes.set(`st:${st.id}`, hashPersistedPayload(st));
    for (const sb of subtasks) hashes.set(`sub:${sb.id}`, hashPersistedPayload(sb));

    const interviewRequests = reqRes.rows.map((r) =>
      decryptAtRest<InterviewRequest>(r.data)
    );

    return {
      institution,
      groups,
      users,
      memberships,
      sprints,
      stories,
      subtasks,
      studentProgress,
      toolWorkspaces,
      notifications,
      interviewRequests,
    };
  } catch {
    return null;
  }
}

export async function loadScopedNotificationsFromPostgres(
  userId: string,
  limit = 40
): Promise<AppNotification[] | null> {
  const pool = getPool();
  if (!pool) return null;
  try {
    await ensureTables(pool);
    const safeLimit = Math.min(Math.max(limit, 1), 100);
    const res = await pool.query<{ data: unknown }>(
      `SELECT data FROM sf_notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2`,
      [userId, safeLimit]
    );
    const notifs = res.rows.map((r) => decryptAtRest<AppNotification>(r.data));
    const hashes = getHashCache();
    for (const n of notifs) hashes.set(`notif:${n.id}`, hashPersistedPayload(n));
    return notifs;
  } catch {
    return null;
  }
}

export async function loadScopedInterviewRequestsFromPostgres(
  institutionCode: string,
  limit = 200
): Promise<InterviewRequest[] | null> {
  const pool = getPool();
  if (!pool) return null;
  const code = institutionCode.trim().toUpperCase();
  if (!code) return [];
  try {
    await ensureTables(pool);
    const safeLimit = Math.min(Math.max(limit, 1), 500);
    const res = await pool.query<{ data: unknown }>(
      `SELECT data FROM sf_interview_requests
       WHERE UPPER(institution_code) = $1
       ORDER BY created_at DESC
       LIMIT $2`,
      [code, safeLimit]
    );
    return res.rows.map((r) => decryptAtRest<InterviewRequest>(r.data));
  } catch {
    return null;
  }
}

export async function loadScopedInstitutionOnlyFromPostgres(
  institutionIdOrCode: string,
  options?: { throwOnDbError?: boolean }
): Promise<Institution | null> {
  const pool = getPool();
  if (!pool) return null;
  try {
    await ensureTables(pool);
    const instRes = await pool.query<{ data: unknown }>(`SELECT data FROM sf_institutions`);
    const institutions = instRes.rows.map((r) => decryptAtRest<Institution>(r.data));
    const target = institutions.find(
      (i) =>
        i.id === institutionIdOrCode ||
        i.code.toUpperCase() === institutionIdOrCode.trim().toUpperCase()
    );
    if (!target) return null;
    getHashCache().set(`inst:${target.id}`, hashPersistedPayload(target));
    return target;
  } catch (err) {
    if (options?.throwOnDbError) throw err;
    return null;
  }
}

export interface ScopedGroupBundle {
  group: Group;
  memberships: GroupMembership[];
  users: User[];
  sprints: Sprint[];
  stories: Story[];
  subtasks: Subtask[];
  artifacts: SubtaskArtifact[];
  standups: Standup[];
}

export async function loadScopedGroupBundleFromPostgres(
  groupId: string
): Promise<ScopedGroupBundle | null> {
  const pool = getPool();
  if (!pool) return null;
  try {
    await ensureTables(pool);
    const [gRes, memRes, spRes] = await Promise.all([
      pool.query<{ data: unknown }>(`SELECT data FROM sf_groups WHERE id = $1 LIMIT 1`, [groupId]),
      pool.query<{ data: unknown }>(`SELECT data FROM sf_memberships WHERE group_id = $1`, [groupId]),
      pool.query<{ data: unknown }>(`SELECT data FROM sf_sprints WHERE group_id = $1`, [groupId]),
    ]);
    if (gRes.rows.length === 0) return null;
    const hashes = getHashCache();
    const group = decryptAtRest<Group>(gRes.rows[0].data);
    hashes.set(`group:${group.id}`, hashPersistedPayload(group));
    const memberships = memRes.rows.map((r) => decryptAtRest<GroupMembership>(r.data));
    const sprints = spRes.rows.map((r) => decryptAtRest<Sprint>(r.data));
    for (const m of memberships) hashes.set(`mem:${m.id}`, hashPersistedPayload(m));
    for (const sp of sprints) hashes.set(`sp:${sp.id}`, hashPersistedPayload(sp));

    const memberIds = Array.from(new Set(memberships.map((m) => m.userId)));
    const activeSprint = sprints.find((s) => s.status === "active") ?? sprints[0];

    const [usersRes, storyRes, subRes, standupRes] = await Promise.all([
      memberIds.length > 0
        ? pool.query<{ data: unknown }>(
            `SELECT data FROM sf_users WHERE id = ANY($1::text[])`,
            [memberIds]
          )
        : Promise.resolve({ rows: [] as Array<{ data: unknown }> }),
      activeSprint
        ? pool.query<{ data: unknown }>(`SELECT data FROM sf_stories WHERE sprint_id = $1`, [
            activeSprint.id,
          ])
        : Promise.resolve({ rows: [] as Array<{ data: unknown }> }),
      activeSprint
        ? pool.query<{ data: unknown }>(`SELECT data FROM sf_subtasks WHERE sprint_id = $1`, [
            activeSprint.id,
          ])
        : Promise.resolve({ rows: [] as Array<{ data: unknown }> }),
      activeSprint
        ? pool.query<{ data: unknown }>(
            `SELECT data FROM sf_standups WHERE sprint_id = $1 ORDER BY created_at DESC LIMIT 80`,
            [activeSprint.id]
          )
        : Promise.resolve({ rows: [] as Array<{ data: unknown }> }),
    ]);

    const users = usersRes.rows.map((r) => decryptAtRest<User>(r.data));
    const stories = storyRes.rows.map((r) => decryptAtRest<Story>(r.data));
    const subtasks = subRes.rows.map((r) => decryptAtRest<Subtask>(r.data));
    const standups = standupRes.rows.map((r) => decryptAtRest<Standup>(r.data));
    for (const u of users) hashes.set(`user:${u.id}`, hashPersistedPayload(u));
    for (const st of stories) hashes.set(`st:${st.id}`, hashPersistedPayload(st));
    for (const sb of subtasks) hashes.set(`sub:${sb.id}`, hashPersistedPayload(sb));

    const subtaskIds = subtasks.map((s) => s.id);
    const artRes =
      subtaskIds.length > 0
        ? await pool.query<{ data: unknown }>(
            `SELECT data FROM sf_artifacts WHERE subtask_id = ANY($1::text[]) ORDER BY created_at DESC LIMIT 100`,
            [subtaskIds]
          )
        : { rows: [] as Array<{ data: unknown }> };
    const artifacts = artRes.rows.map((r) => decryptAtRest<SubtaskArtifact>(r.data));
    for (const a of artifacts) hashes.set(`art:${a.id}`, hashPersistedPayload(a));

    return { group, memberships, users, sprints, stories, subtasks, artifacts, standups };
  } catch {
    return null;
  }
}

export async function loadScopedGroupsSummaryFromPostgres(): Promise<{
  groups: Group[];
  institutions: Institution[];
} | null> {
  const pool = getPool();
  if (!pool) return null;
  try {
    await ensureTables(pool);
    const [gRes, instRes] = await Promise.all([
      pool.query<{ data: unknown }>(`SELECT data FROM sf_groups`),
      pool.query<{ data: unknown }>(`SELECT data FROM sf_institutions`),
    ]);
    const groups = gRes.rows.map((r) => decryptAtRest<Group>(r.data));
    const institutions = instRes.rows.map((r) => decryptAtRest<Institution>(r.data));
    const hashes = getHashCache();
    for (const g of groups) hashes.set(`group:${g.id}`, hashPersistedPayload(g));
    for (const inst of institutions) hashes.set(`inst:${inst.id}`, hashPersistedPayload(inst));
    return { groups, institutions };
  } catch {
    return null;
  }
}

export async function loadScopedSubtaskContextFromPostgres(
  target: { subtaskId?: string; storyId?: string }
): Promise<ScopedGroupBundle | null> {
  const pool = getPool();
  if (!pool) return null;
  try {
    await ensureTables(pool);
    let sprintId: string | null = null;
    if (target.subtaskId) {
      const subRes = await pool.query<{ sprint_id: string; story_id: string }>(
        `SELECT sprint_id, story_id FROM sf_subtasks WHERE id = $1 LIMIT 1`,
        [target.subtaskId]
      );
      if (subRes.rows.length > 0) {
        sprintId = subRes.rows[0].sprint_id || null;
        if (!sprintId && subRes.rows[0].story_id) {
          const stRes = await pool.query<{ sprint_id: string }>(
            `SELECT sprint_id FROM sf_stories WHERE id = $1 LIMIT 1`,
            [subRes.rows[0].story_id]
          );
          sprintId = stRes.rows[0]?.sprint_id ?? null;
        }
      }
    } else if (target.storyId) {
      const stRes = await pool.query<{ sprint_id: string }>(
        `SELECT sprint_id FROM sf_stories WHERE id = $1 LIMIT 1`,
        [target.storyId]
      );
      sprintId = stRes.rows[0]?.sprint_id ?? null;
    }
    if (!sprintId) return null;
    const spRes = await pool.query<{ group_id: string }>(
      `SELECT group_id FROM sf_sprints WHERE id = $1 LIMIT 1`,
      [sprintId]
    );
    const groupId = spRes.rows[0]?.group_id;
    if (!groupId) return null;
    return await loadScopedGroupBundleFromPostgres(groupId);
  } catch {
    return null;
  }
}

export async function loadTrialClaimedIpsFromPostgres(): Promise<string[] | null> {
  const pool = getPool();
  if (!pool) return null;
  try {
    await ensureTables(pool);
    const res = await pool.query<{ data: unknown }>(
      `SELECT data FROM sf_collections WHERE key = 'trialClaimedIps' LIMIT 1`
    );
    if (res.rows.length === 0) return [];
    const list = decryptAtRest<unknown>(res.rows[0].data);
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return null;
  }
}

export async function upsertTrialClaimedIpsToPostgres(ips: string[]): Promise<void> {
  const pool = getPool();
  if (!pool) return;
  try {
    await ensureTables(pool);
    await pool.query(
      `INSERT INTO sf_collections (key, data, updated_at)
       VALUES ('trialClaimedIps', $1::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
      [JSON.stringify(encryptAtRest(ips))]
    );
  } catch {
    // Non-fatal fallback; caller holds full state copy
  }
}

export async function loadScopedInstitutionsListFromPostgres(): Promise<Institution[] | null> {
  const pool = getPool();
  if (!pool) return null;
  try {
    await ensureTables(pool);
    const res = await pool.query<{ data: unknown }>(`SELECT data FROM sf_institutions`);
    const list = res.rows.map((r) => decryptAtRest<Institution>(r.data));
    const hashes = getHashCache();
    for (const inst of list) {
      hashes.set(`inst:${inst.id}`, hashPersistedPayload(inst));
    }
    return list;
  } catch {
    return null;
  }
}

export async function loadScopedInstituteApplicationsFromPostgres(): Promise<
  Array<Record<string, unknown>> | null
> {
  const pool = getPool();
  if (!pool) return null;
  try {
    await ensureTables(pool);
    const res = await pool.query<{ data: unknown }>(
      `SELECT data FROM sf_collections WHERE key = 'instituteApplications' LIMIT 1`
    );
    if (res.rows.length === 0) return [];
    const list = decryptAtRest<unknown>(res.rows[0].data);
    return Array.isArray(list) ? (list as Array<Record<string, unknown>>) : [];
  } catch {
    return null;
  }
}

export async function upsertInstituteApplicationsToPostgres(
  apps: Array<Record<string, unknown>>
): Promise<void> {
  const pool = getPool();
  if (!pool) return;
  try {
    await ensureTables(pool);
    await pool.query(
      `INSERT INTO sf_collections (key, data, updated_at)
       VALUES ('instituteApplications', $1::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
      [JSON.stringify(encryptAtRest(apps))]
    );
  } catch {
    // Non-fatal fallback; caller retains updated state
  }
}

export async function loadScopedUserByGithubFromPostgres(
  githubUsername: string
): Promise<User | null> {
  const pool = getPool();
  if (!pool) return null;
  try {
    await ensureTables(pool);
    const normalized = normalizeLookupText(githubUsername);
    if (!normalized) return null;
    const res = await pool.query<{ data: unknown }>(
      `SELECT data FROM sf_users WHERE github_username = $1 LIMIT 1`,
      [normalized]
    );
    if (res.rows.length === 0) return null;
    const user = decryptAtRest<User>(res.rows[0].data);
    getHashCache().set(`user:${user.id}`, hashPersistedPayload(user));
    return user;
  } catch {
    return null;
  }
}

export async function countStudentsByInstitutionFromPostgres(
  institutionId: string,
  collegeName?: string
): Promise<number | null> {
  const pool = getPool();
  if (!pool) return null;
  try {
    await ensureTables(pool);
    const normalizedCollege = normalizeLookupText(collegeName);
    const res = await pool.query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt
       FROM sf_users
       WHERE (institution_id = $1 OR ($2 <> '' AND college_name = $2))
         AND institution_id <> '__mentor__'`,
      [institutionId, normalizedCollege]
    );
    const parsed = Number(res.rows[0]?.cnt ?? "0");
    return Number.isFinite(parsed) ? parsed : 0;
  } catch {
    return null;
  }
}

export async function recordRazorpayOrderInPostgres(
  orderId: string,
  userId: string,
  amountPaise: number
): Promise<boolean> {
  const pool = getPool();
  if (!pool || !orderId || !userId) return false;
  try {
    await ensureTables(pool);
    const payload = {
      userId,
      amountPaise,
      createdAt: Date.now(),
    };
    await pool.query(
      `INSERT INTO sf_auth_state (key, data, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
      [`rzp_order:${orderId}`, JSON.stringify(encryptAtRest(payload))]
    );
    return true;
  } catch {
    return false;
  }
}

export async function getRazorpayOrderFromPostgres(
  orderId: string
): Promise<{ userId: string; amountPaise: number } | null> {
  const pool = getPool();
  if (!pool || !orderId) return null;
  try {
    await ensureTables(pool);
    const res = await pool.query<{ data: unknown }>(
      `SELECT data FROM sf_auth_state WHERE key = $1 LIMIT 1`,
      [`rzp_order:${orderId}`]
    );
    if (res.rows.length === 0) return null;
    const dec = decryptAtRest<{ userId?: string; amountPaise?: number }>(res.rows[0].data);
    if (!dec?.userId || typeof dec.amountPaise !== "number") return null;
    return { userId: dec.userId, amountPaise: dec.amountPaise };
  } catch {
    return null;
  }
}

export interface VersionedSchemaMigration {
  version: string;
  description: string;
  /** Strictly additive SQL statements (expand-only, safe for rolling deployments). */
  sql: string;
}

export const VERSIONED_SCHEMA_MIGRATIONS: readonly VersionedSchemaMigration[] = [
  {
    version: "2026_12_001_baseline_indexes",
    description: "Ensure processed payment & rate-limit lookup indexes exist",
    sql: `
      CREATE INDEX IF NOT EXISTS idx_sf_processed_payments_user ON sf_processed_payments(user_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_sf_rate_limits_reset ON sf_rate_limits(reset_at);
    `,
  },
];

async function runVersionedMigrations(
  pool: Pool,
  existingClient?: { query: Pool["query"] }
): Promise<void> {
  for (const mig of VERSIONED_SCHEMA_MIGRATIONS) {
    const queryRunner = existingClient ?? pool;
    const existing = await queryRunner.query<{ version: string }>(
      `SELECT version FROM sf_schema_migrations WHERE version = $1 LIMIT 1`,
      [mig.version]
    );
    if (existing.rows.length > 0) continue;
    const client = existingClient ?? (await pool.connect());
    const release = () => {
      if (!existingClient && "release" in client && typeof client.release === "function") {
        client.release();
      }
    };
    try {
      await client.query("BEGIN");
      await client.query(mig.sql);
      await client.query(
        `INSERT INTO sf_schema_migrations (version, description)
         VALUES ($1, $2)
         ON CONFLICT (version) DO NOTHING`,
        [mig.version, mig.description]
      );
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      throw err;
    } finally {
      release();
    }
  }
}

export async function claimPaymentAndActivateUserAtomically(input: {
  paymentId: string;
  orderId: string;
  userId: string;
  amountPaise: number;
  updatedUser: User;
}): Promise<
  | { status: "activated" }
  | { status: "already_processed"; existingUserId: string }
  | { status: "claimed_by_other"; existingUserId?: string }
  | null
> {
  const pool = getPool();
  if (!pool || !input.paymentId || !input.userId) return null;
  await ensureTables(pool);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const inserted = await client.query<{ payment_id: string }>(
      `INSERT INTO sf_processed_payments (payment_id, order_id, user_id, amount_paise)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (payment_id) DO NOTHING
       RETURNING payment_id`,
      [input.paymentId, input.orderId || "webhook-order", input.userId, input.amountPaise]
    );
    if (inserted.rows.length === 0) {
      const existing = await client.query<{ user_id: string }>(
        `SELECT user_id FROM sf_processed_payments WHERE payment_id = $1 LIMIT 1`,
        [input.paymentId]
      );
      const ownerId = existing.rows[0]?.user_id;
      await client.query("ROLLBACK").catch(() => {});
      if (ownerId === input.userId) {
        return { status: "already_processed", existingUserId: ownerId };
      }
      return { status: "claimed_by_other", existingUserId: ownerId };
    }

    const cols = resolveUserLookupCols(input.updatedUser);
    await client.query(
      `INSERT INTO sf_users (id, email, github_username, institution_id, college_name, data, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, NOW())
       ON CONFLICT (id) DO UPDATE SET
         email = EXCLUDED.email,
         github_username = EXCLUDED.github_username,
         institution_id = EXCLUDED.institution_id,
         college_name = EXCLUDED.college_name,
         data = EXCLUDED.data,
         updated_at = NOW()`,
      [
        input.updatedUser.id,
        hashEmailLookup(input.updatedUser.email),
        cols.githubUsername,
        cols.institutionId,
        cols.collegeName,
        JSON.stringify(encryptAtRest(input.updatedUser)),
      ]
    );
    await client.query("COMMIT");
    getHashCache().set(`user:${input.updatedUser.id}`, hashPersistedPayload(input.updatedUser));
    return { status: "activated" };
  } catch {
    await client.query("ROLLBACK").catch(() => {});
    return null;
  } finally {
    client.release();
  }
}

export async function claimProcessedPaymentInPostgres(input: {
  paymentId: string;
  orderId: string;
  userId: string;
  amountPaise: number;
}): Promise<{
  claimed: boolean;
  alreadyProcessed?: boolean;
  existingUserId?: string;
} | null> {
  const pool = getPool();
  if (!pool || !input.paymentId || !input.userId) return null;
  try {
    await ensureTables(pool);
    const inserted = await pool.query<{ payment_id: string }>(
      `INSERT INTO sf_processed_payments (payment_id, order_id, user_id, amount_paise)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (payment_id) DO NOTHING
       RETURNING payment_id`,
      [input.paymentId, input.orderId || "webhook-order", input.userId, input.amountPaise]
    );
    if (inserted.rows.length > 0) {
      return { claimed: true };
    }
    const existing = await pool.query<{ user_id: string }>(
      `SELECT user_id FROM sf_processed_payments WHERE payment_id = $1 LIMIT 1`,
      [input.paymentId]
    );
    const ownerId = existing.rows[0]?.user_id;
    if (ownerId === input.userId) {
      return { claimed: false, alreadyProcessed: true, existingUserId: ownerId };
    }
    return { claimed: false, existingUserId: ownerId };
  } catch {
    return null;
  }
}

export async function checkAndIncrementPgRateLimit(
  bucketKey: string,
  maxRequests: number,
  windowMs: number
): Promise<boolean | null> {
  const pool = getPool();
  if (!pool || !bucketKey) return null;
  try {
    await ensureTables(pool);
    const windowSecs = Math.max(1, Math.ceil(windowMs / 1000));
    const res = await pool.query<{ count: number }>(
      `INSERT INTO sf_rate_limits (bucket_key, count, reset_at)
       VALUES ($1, 1, NOW() + make_interval(secs => $2))
       ON CONFLICT (bucket_key) DO UPDATE SET
         count = CASE
           WHEN sf_rate_limits.reset_at <= NOW() THEN 1
           ELSE sf_rate_limits.count + 1
         END,
         reset_at = CASE
           WHEN sf_rate_limits.reset_at <= NOW() THEN NOW() + make_interval(secs => $2)
           ELSE sf_rate_limits.reset_at
         END
       RETURNING count`,
      [bucketKey, windowSecs]
    );
    const count = Number(res.rows[0]?.count ?? 1);
    if (!IS_CLOUDFLARE_WORKERS) {
      const now = Date.now();
      if (now - lastRateLimitCleanupMs > 60 * 60 * 1000) {
        lastRateLimitCleanupMs = now;
        void pool.query(`DELETE FROM sf_rate_limits WHERE reset_at < NOW()`).catch(() => {});
      }
    }
    return count <= maxRequests;
  } catch {
    return null;
  }
}

export async function deleteInstitutionFromPostgres(
  institutionId: string
): Promise<void> {
  const pool = getPool();
  if (!pool || !institutionId) return;
  try {
    await ensureTables(pool);
    await pool.query(`DELETE FROM sf_institutions WHERE id = $1`, [institutionId]);
  } catch (err) {
    console.warn("deleteInstitutionFromPostgres skipped:", err);
  }
}

export async function pruneExpiredRateLimits(): Promise<void> {
  const pool = getPool();
  if (!pool) return;
  try {
    await ensureTables(pool);
    await pool.query(`DELETE FROM sf_rate_limits WHERE reset_at < NOW()`);
  } catch (err) {
    console.warn("pruneExpiredRateLimits skipped:", err);
  }
}

export async function getWorkflowPgPool(): Promise<Pool | null> {
  const pool = getPool();
  if (!pool) return null;
  await ensureTables(pool);
  return pool;
}
