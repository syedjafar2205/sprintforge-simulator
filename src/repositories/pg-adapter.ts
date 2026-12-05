import { Pool } from "pg";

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
      max: 5,
    });
  }
  return globalForPg.__sprintforgePgPool;
}

async function ensureTable(pool: Pool): Promise<void> {
  if (!globalForPg.__sprintforgePgInit) {
    globalForPg.__sprintforgePgInit = pool
      .query(
        `CREATE TABLE IF NOT EXISTS sprintforge_state (
          id TEXT PRIMARY KEY,
          data JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )`
      )
      .then(() => undefined);
  }
  await globalForPg.__sprintforgePgInit;
}

export async function loadStateFromPostgres<T>(): Promise<T | null> {
  const pool = getPool();
  if (!pool) return null;
  try {
    await ensureTable(pool);
    const res = await pool.query<{ data: T }>(
      `SELECT data FROM sprintforge_state WHERE id = 'main' LIMIT 1`
    );
    return res.rows[0]?.data ?? null;
  } catch {
    return null;
  }
}

export async function saveStateToPostgres(state: unknown): Promise<void> {
  const pool = getPool();
  if (!pool) return;
  try {
    await ensureTable(pool);
    await pool.query(
      `INSERT INTO sprintforge_state (id, data, updated_at)
       VALUES ('main', $1::jsonb, NOW())
       ON CONFLICT (id)
       DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
      [JSON.stringify(state)]
    );
  } catch {
    // Non-fatal fallback to in-memory/file
  }
}
