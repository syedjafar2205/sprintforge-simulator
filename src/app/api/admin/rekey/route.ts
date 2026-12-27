import { NextResponse } from "next/server";
import {
  decryptAtRestWithSecret,
  encryptAtRestWithSecret,
  isEncryptedEnvelope,
  readVerifiedSessionFromRequest,
} from "../../../../domain/security";
import { getWorkflowPgPool } from "../../../../repositories/pg-adapter";

// Temporary one-time migration endpoint: re-encrypts all sf_* AES-256-GCM `data`
// payloads from the current Vercel key (DATA_ENCRYPTION_KEY || SESSION_SECRET)
// to NEW_DATA_ENCRYPTION_KEY. Remove this file once migration to Cloudflare finishes.
const ENCRYPTED_TABLES: ReadonlyArray<{ table: string; pk: string }> = [
  { table: "sf_institutions", pk: "id" },
  { table: "sf_users", pk: "id" },
  { table: "sf_groups", pk: "id" },
  { table: "sf_student_progress", pk: "user_id" },
  { table: "sf_collections", pk: "key" },
  { table: "sf_auth_state", pk: "key" },
  { table: "sf_squad_messages", pk: "id" },
  { table: "sf_interview_requests", pk: "id" },
  { table: "sf_interview_scores", pk: "id" },
  { table: "sf_tool_workspaces", pk: "user_id" },
  { table: "sf_standups", pk: "id" },
  { table: "sf_notifications", pk: "id" },
  { table: "sf_memberships", pk: "id" },
  { table: "sf_sprints", pk: "id" },
  { table: "sf_stories", pk: "id" },
  { table: "sf_subtasks", pk: "id" },
  { table: "sf_artifacts", pk: "id" },
  { table: "sf_wf_credentials", pk: "id" },
  { table: "sf_wf_webhooks", pk: "id" },
];

function rekeyValueDeep(
  value: unknown,
  oldSecret: string,
  newSecret: string,
  stats: { rekeyed: number; alreadyNew: number; failed: number }
): { next: unknown; changed: boolean } {
  if (isEncryptedEnvelope(value)) {
    try {
      decryptAtRestWithSecret(value, newSecret);
      stats.alreadyNew += 1;
      return { next: value, changed: false };
    } catch {
      // Not encrypted with newSecret yet — decrypt with oldSecret and re-encrypt.
    }
    try {
      const plain = decryptAtRestWithSecret<unknown>(value, oldSecret);
      const inner = rekeyValueDeep(plain, oldSecret, newSecret, stats);
      stats.rekeyed += 1;
      return {
        next: encryptAtRestWithSecret(inner.next, newSecret),
        changed: true,
      };
    } catch {
      stats.failed += 1;
      return { next: value, changed: false };
    }
  }
  if (Array.isArray(value)) {
    let changed = false;
    const next = value.map((item) => {
      const res = rekeyValueDeep(item, oldSecret, newSecret, stats);
      if (res.changed) changed = true;
      return res.next;
    });
    return { next, changed };
  }
  if (value && typeof value === "object") {
    let changed = false;
    const next: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const res = rekeyValueDeep(v, oldSecret, newSecret, stats);
      if (res.changed) changed = true;
      next[k] = res.next;
    }
    return { next, changed };
  }
  return { next: value, changed: false };
}

export async function POST(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "superadmin") {
    return NextResponse.json({ error: "Super-Admin session required." }, { status: 403 });
  }

  const oldSecret =
    process.env.DATA_ENCRYPTION_KEY?.trim() || process.env.SESSION_SECRET?.trim() || "";
  const newSecret = process.env.NEW_DATA_ENCRYPTION_KEY?.trim() || "";
  if (!oldSecret) {
    return NextResponse.json(
      { error: "Current encryption secret is missing on this deployment." },
      { status: 500 }
    );
  }
  if (newSecret.length < 32) {
    return NextResponse.json(
      { error: "Set NEW_DATA_ENCRYPTION_KEY (at least 32 chars) on Vercel first." },
      { status: 400 }
    );
  }
  if (oldSecret === newSecret) {
    return NextResponse.json({
      ok: true,
      note: "NEW_DATA_ENCRYPTION_KEY matches the current key; nothing to re-encrypt.",
    });
  }

  const pool = await getWorkflowPgPool();
  if (!pool) {
    return NextResponse.json({ error: "PostgreSQL is not configured." }, { status: 500 });
  }

  const summary: Record<string, { rekeyed: number; alreadyNew: number; failed: number }> = {};
  let totalRekeyed = 0;
  let totalAlreadyNew = 0;
  let totalFailed = 0;

  for (const { table, pk } of ENCRYPTED_TABLES) {
    const existsRes = await pool.query<{ exists: boolean }>(
      `SELECT EXISTS (
         SELECT 1 FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = $1 AND column_name = 'data'
       ) AS exists`,
      [table]
    );
    if (!existsRes.rows[0]?.exists) continue;

    const rowsRes = await pool.query<{ pk: string; data: unknown }>(
      `SELECT "${pk}"::text AS pk, data FROM "${table}"`
    );
    const stats = { rekeyed: 0, alreadyNew: 0, failed: 0 };
    for (const row of rowsRes.rows) {
      const res = rekeyValueDeep(row.data, oldSecret, newSecret, stats);
      if (res.changed) {
        await pool.query(
          `UPDATE "${table}" SET data = $1::jsonb WHERE "${pk}"::text = $2`,
          [JSON.stringify(res.next), row.pk]
        );
      }
    }
    if (stats.rekeyed > 0 || stats.alreadyNew > 0 || stats.failed > 0) {
      summary[table] = stats;
    }
    totalRekeyed += stats.rekeyed;
    totalAlreadyNew += stats.alreadyNew;
    totalFailed += stats.failed;
  }

  return NextResponse.json({
    ok: totalFailed === 0,
    totalRekeyed,
    totalAlreadyNew,
    totalFailed,
    tables: summary,
  });
}
