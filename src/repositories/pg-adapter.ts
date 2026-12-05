import crypto from "crypto";
import { Pool } from "pg";
import { decryptAtRest, encryptAtRest } from "../domain/security";
import type {
  AppNotification,
  Group,
  GroupMembership,
  InstituteApplication,
  Institution,
  MentorFeedback,
  Sprint,
  Standup,
  Story,
  StudentProgress,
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
}

const globalForPg = globalThis as unknown as {
  __sprintforgePgPool?: Pool;
  __sprintforgePgInit?: Promise<void>;
};

function getPool(): Pool | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  if (!globalForPg.__sprintforgePgPool) {
    globalForPg.__sprintforgePgPool = new Pool({
      connectionString: url,
      ssl: url.includes("localhost") ? undefined : { rejectUnauthorized: false },
      max: 8,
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
        );`
      )
      .then(() => undefined);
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
  } catch {
    // Non-fatal
  }
}

export async function loadStateFromPostgres(): Promise<PersistedStoreShape | null> {
  const pool = getPool();
  if (!pool) return null;
  try {
    await ensureTables(pool);
    const [instRes, usersRes, groupsRes, progRes, colRes] = await Promise.all([
      pool.query<{ data: unknown }>(`SELECT data FROM sf_institutions`),
      pool.query<{ data: unknown }>(`SELECT data FROM sf_users`),
      pool.query<{ data: unknown }>(`SELECT data FROM sf_groups`),
      pool.query<{ user_id: string; data: unknown }>(
        `SELECT user_id, data FROM sf_student_progress`
      ),
      pool.query<{ key: string; data: unknown }>(`SELECT key, data FROM sf_collections`),
    ]);

    if (instRes.rows.length === 0 && usersRes.rows.length === 0) {
      return null;
    }

    const colMap = new Map<string, unknown>(
      colRes.rows.map((r) => [r.key, decryptAtRest<unknown>(r.data)])
    );
    const studentProgress: Record<string, StudentProgress> = {};
    for (const row of progRes.rows) {
      studentProgress[row.user_id] = decryptAtRest<StudentProgress>(row.data);
    }

    return {
      institutions: instRes.rows.map((r) => decryptAtRest<Institution>(r.data)),
      users: usersRes.rows.map((r) => decryptAtRest<User>(r.data)),
      groups: groupsRes.rows.map((r) => decryptAtRest<Group>(r.data)),
      memberships: (colMap.get("memberships") as GroupMembership[]) ?? [],
      sprints: (colMap.get("sprints") as Sprint[]) ?? [],
      stories: (colMap.get("stories") as Story[]) ?? [],
      subtasks: (colMap.get("subtasks") as Subtask[]) ?? [],
      artifacts: (colMap.get("artifacts") as SubtaskArtifact[]) ?? [],
      standups: (colMap.get("standups") as Standup[]) ?? [],
      feedbacks: (colMap.get("feedbacks") as MentorFeedback[]) ?? [],
      studentProgress,
      notifications: (colMap.get("notifications") as AppNotification[]) ?? [],
      instituteApplications:
        (colMap.get("instituteApplications") as InstituteApplication[]) ?? [],
    };
  } catch {
    return null;
  }
}

export async function saveStateToPostgres(state: PersistedStoreShape): Promise<void> {
  const pool = getPool();
  if (!pool) return;
  try {
    await ensureTables(pool);

    for (const inst of state.institutions) {
      await pool.query(
        `INSERT INTO sf_institutions (id, data, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
        [inst.id, JSON.stringify(encryptAtRest(inst))]
      );
    }

    for (const u of state.users) {
      await pool.query(
        `INSERT INTO sf_users (id, email, data, updated_at)
         VALUES ($1, $2, $3::jsonb, NOW())
         ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, data = EXCLUDED.data, updated_at = NOW()`,
        [u.id, hashEmailLookup(u.email), JSON.stringify(encryptAtRest(u))]
      );
    }

    for (const g of state.groups) {
      await pool.query(
        `INSERT INTO sf_groups (id, data, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
        [g.id, JSON.stringify(encryptAtRest(g))]
      );
    }

    for (const [userId, prog] of Object.entries(state.studentProgress)) {
      await pool.query(
        `INSERT INTO sf_student_progress (user_id, data, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (user_id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
        [userId, JSON.stringify(encryptAtRest(prog))]
      );
    }

    const collections: Array<[string, unknown]> = [
      ["memberships", state.memberships],
      ["sprints", state.sprints],
      ["stories", state.stories],
      ["subtasks", state.subtasks],
      ["artifacts", state.artifacts],
      ["standups", state.standups],
      ["feedbacks", state.feedbacks],
      ["notifications", state.notifications],
      ["instituteApplications", state.instituteApplications ?? []],
    ];
    for (const [key, data] of collections) {
      await pool.query(
        `INSERT INTO sf_collections (key, data, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
        [key, JSON.stringify(encryptAtRest(data))]
      );
    }
  } catch {
    // Non-fatal fallback
  }
}
