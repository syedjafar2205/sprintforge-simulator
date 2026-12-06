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

export interface PersistedStoreShape {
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
  __sprintforgePgPool?: Pool;
  __sprintforgePgInit?: Promise<void>;
  __sprintforgePgHashes?: Map<string, string>;
  __sprintforgePgWriteQueue?: Promise<void>;
};

function getHashCache(): Map<string, string> {
  if (!globalForPg.__sprintforgePgHashes) {
    globalForPg.__sprintforgePgHashes = new Map<string, string>();
  }
  return globalForPg.__sprintforgePgHashes;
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

export function clearPgHashCacheForTests(): void {
  globalForPg.__sprintforgePgHashes?.clear();
}

function getPool(): Pool | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  if (!globalForPg.__sprintforgePgPool) {
    const caCert = process.env.PGSSL_CA_CERT?.replace(/\\n/g, "\n");
    const ssl = caCert
      ? { ca: caCert, rejectUnauthorized: true }
      : url.includes("localhost")
        ? undefined
        : { rejectUnauthorized: false };
    globalForPg.__sprintforgePgPool = new Pool({
      connectionString: url,
      ssl,
      max: Number(process.env.PG_POOL_MAX ?? 15),
      idleTimeoutMillis: 15_000,
      connectionTimeoutMillis: 5_000,
    });
  }
  return globalForPg.__sprintforgePgPool;
}

async function ensureTables(pool: Pool): Promise<void> {
  if (!globalForPg.__sprintforgePgInit) {
    globalForPg.__sprintforgePgInit = pool
      .query(
        `CREATE TABLE IF NOT EXISTS sf_institutions (
          id TEXT PRIMARY KEY,
          data JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_users (
          id TEXT PRIMARY KEY,
          email TEXT,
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
          data JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sf_artifacts (
          id TEXT PRIMARY KEY,
          subtask_id TEXT NOT NULL,
          data JSONB NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_sf_users_email ON sf_users(email);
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
        CREATE INDEX IF NOT EXISTS idx_sf_artifacts_subtask ON sf_artifacts(subtask_id);`
      )
      .then(() => undefined)
      .catch((err) => {
        globalForPg.__sprintforgePgInit = undefined;
        throw err;
      });
  }
  await globalForPg.__sprintforgePgInit;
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
    await pool.query(
      `INSERT INTO sf_student_progress (user_id, data, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (user_id)
       DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
      [userId, JSON.stringify(encrypted)]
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
    await pool.query(
      `INSERT INTO sf_tool_workspaces (user_id, data, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (user_id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
      [ws.userId, JSON.stringify(encryptAtRest(ws))]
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

export async function upsertNormalizedUser(user: User): Promise<void> {
  const pool = getPool();
  if (!pool) return;
  try {
    await ensureTables(pool);
    await pool.query(
      `INSERT INTO sf_users (id, email, data, updated_at)
       VALUES ($1, $2, $3::jsonb, NOW())
       ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, data = EXCLUDED.data, updated_at = NOW()`,
      [user.id, hashEmailLookup(user.email), JSON.stringify(encryptAtRest(user))]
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
      `INSERT INTO sf_subtasks (id, sprint_id, story_id, data, updated_at)
       VALUES ($1, $2, $3, $4::jsonb, NOW())
       ON CONFLICT (id) DO UPDATE SET
         sprint_id = CASE WHEN EXCLUDED.sprint_id <> '' THEN EXCLUDED.sprint_id ELSE sf_subtasks.sprint_id END,
         story_id = EXCLUDED.story_id,
         data = EXCLUDED.data,
         updated_at = NOW()`,
      [sub.id, sprintId, sub.storyId, JSON.stringify(encryptAtRest(sub))]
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
      `INSERT INTO sf_artifacts (id, subtask_id, data, created_at)
       VALUES ($1, $2, $3::jsonb, $4::timestamptz)
       ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
      [art.id, art.subtaskId, JSON.stringify(encryptAtRest(art)), art.createdAt]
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
  hashes: Map<string, string>
): Promise<void> {
  if (dirty.length === 0) return;
  for (const batch of chunkArray(dirty)) {
    const ids = batch.map((b) => b.item.id);
    const emails = batch.map((b) => hashEmailLookup(b.item.email));
    const payloads = batch.map((b) => JSON.stringify(encryptAtRest(b.item)));
    await pool.query(
      `INSERT INTO sf_users (id, email, data, updated_at)
       SELECT i, e, d::jsonb, NOW()
       FROM UNNEST($1::text[], $2::text[], $3::text[]) AS t(i, e, d)
       ON CONFLICT (id) DO UPDATE
         SET email = EXCLUDED.email, data = EXCLUDED.data, updated_at = NOW()`,
      [ids, emails, payloads]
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

    await Promise.all([
      runBatchKeyValueUpsert(pool, "sf_institutions", "id", dirtyInsts, hashes),
      runBatchUsersUpsert(pool, dirtyUsers, hashes),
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
            `INSERT INTO sf_subtasks (id, sprint_id, story_id, data, updated_at)
             SELECT i, spid, stid, d::jsonb, NOW()
             FROM UNNEST($1::text[], $2::text[], $3::text[], $4::text[]) AS t(i, spid, stid, d)
             ON CONFLICT (id) DO UPDATE SET
               sprint_id = CASE WHEN EXCLUDED.sprint_id <> '' THEN EXCLUDED.sprint_id ELSE sf_subtasks.sprint_id END,
               story_id = EXCLUDED.story_id,
               data = EXCLUDED.data,
               updated_at = NOW()`,
            [
              batch.map((b) => b.item.id),
              batch.map((b) => storySprintMap.get(b.item.storyId) ?? ""),
              batch.map((b) => b.item.storyId),
              batch.map((b) => JSON.stringify(encryptAtRest(b.item))),
            ]
          );
          for (const row of batch) hashes.set(row.cacheKey, row.hash);
        }
      })(),
      (async () => {
        for (const batch of chunkArray(dirtyArtifacts)) {
          await pool.query(
            `INSERT INTO sf_artifacts (id, subtask_id, data, created_at)
             SELECT i, subid, d::jsonb, ts::timestamptz
             FROM UNNEST($1::text[], $2::text[], $3::text[], $4::text[]) AS t(i, subid, d, ts)
             ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
            [
              batch.map((b) => b.item.id),
              batch.map((b) => b.item.subtaskId),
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
  const prev = globalForPg.__sprintforgePgWriteQueue ?? Promise.resolve();
  const next = prev.then(() => flushDiffedStateToPostgres(state));
  globalForPg.__sprintforgePgWriteQueue = next.catch(() => undefined);
  await next;
}

export async function flushPgWrites(): Promise<void> {
  await (globalForPg.__sprintforgePgWriteQueue ?? Promise.resolve());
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

export async function loadScopedUserByIdFromPostgres(userId: string): Promise<User | null> {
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
  } catch {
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

export async function loadScopedStudentFromPostgres(
  userId: string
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
  } catch {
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
  studentProgress: Record<string, StudentProgress>;
  interviewRequests: InterviewRequest[];
}

/**
 * Loads one college's institution metadata, squads, matching students,
 * strictly their sf_student_progress rows (via ANY($1)), and indexed interview requests
 * without loading other colleges' progress, tool workspaces, or chat logs.
 */
export async function loadScopedInstitutionFromPostgres(
  institutionIdOrCode: string
): Promise<ScopedInstitutionSnapshot | null> {
  const pool = getPool();
  if (!pool) return null;
  try {
    await ensureTables(pool);
    const [instRes, groupsRes, usersRes] = await Promise.all([
      pool.query<{ data: unknown }>(`SELECT data FROM sf_institutions`),
      pool.query<{ data: unknown }>(`SELECT data FROM sf_groups`),
      pool.query<{ data: unknown }>(`SELECT data FROM sf_users`),
    ]);

    const institutions = instRes.rows.map((r) => decryptAtRest<Institution>(r.data));
    const institution = institutions.find(
      (i) => i.id === institutionIdOrCode || i.code === institutionIdOrCode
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

    const studentIds = users.filter((u) => u.userType === "student").map((u) => u.id);
    const [progRes, reqRes] = await Promise.all([
      studentIds.length > 0
        ? pool.query<{ user_id: string; data: unknown }>(
            `SELECT user_id, data FROM sf_student_progress WHERE user_id = ANY($1::text[])`,
            [studentIds]
          )
        : Promise.resolve({ rows: [] as Array<{ user_id: string; data: unknown }> }),
      pool.query<{ data: unknown }>(
        `SELECT data FROM sf_interview_requests WHERE institution_code = $1 ORDER BY created_at DESC LIMIT 100`,
        [institution.code]
      ),
    ]);

    const studentProgress: Record<string, StudentProgress> = {};
    for (const row of progRes.rows) {
      const prog = decryptAtRest<StudentProgress>(row.data);
      studentProgress[row.user_id] = prog;
      hashes.set(`prog:${row.user_id}`, hashPersistedPayload(prog));
    }

    const interviewRequests = reqRes.rows.map((r) =>
      decryptAtRest<InterviewRequest>(r.data)
    );

    return {
      institution,
      groups,
      users,
      studentProgress,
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

export async function loadScopedInstitutionOnlyFromPostgres(
  institutionIdOrCode: string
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
  } catch {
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
