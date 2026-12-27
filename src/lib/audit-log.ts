import crypto from "crypto";
import { redactLogValue } from "./logger";
import { getWorkflowPgPool } from "../repositories/pg-adapter";

export interface AuditLogEntry {
  id: string;
  ts: string;
  actorId: string;
  actorType: "student" | "institute" | "superadmin" | "system";
  action: string;
  target: string;
  meta: Record<string, unknown>;
  prevHash: string;
  entryHash: string;
}

const MAX_MEM_AUDIT_ENTRIES = 500;
const GENESIS_HASH = "0".repeat(64);

const globalForAudit = globalThis as unknown as {
  __roleloopAuditMem?: AuditLogEntry[];
};

function getMemLog(): AuditLogEntry[] {
  if (!globalForAudit.__roleloopAuditMem) {
    globalForAudit.__roleloopAuditMem = [];
  }
  return globalForAudit.__roleloopAuditMem;
}

export function resetAuditLogForTests(): void {
  globalForAudit.__roleloopAuditMem = [];
}

export function computeAuditHash(
  entry: Omit<AuditLogEntry, "entryHash">
): string {
  const canonical = JSON.stringify({
    id: entry.id,
    ts: entry.ts,
    actorId: entry.actorId,
    actorType: entry.actorType,
    action: entry.action,
    target: entry.target,
    meta: entry.meta,
    prevHash: entry.prevHash,
  });
  return crypto.createHash("sha256").update(canonical).digest("hex");
}

/**
 * Appends a tamper-evident SHA-256 hash-chained audit record.
 * Never throws into caller flows; secrets inside `meta` are automatically redacted.
 */
export async function appendAuditEvent(input: {
  actorId: string;
  actorType: AuditLogEntry["actorType"];
  action: string;
  target: string;
  meta?: Record<string, unknown>;
}): Promise<AuditLogEntry> {
  const safeMeta = (redactLogValue(input.meta ?? {}) ?? {}) as Record<string, unknown>;
  const id = `aud-${crypto.randomUUID()}`;
  const ts = new Date().toISOString();

  let prevHash = GENESIS_HASH;
  const pool = await getWorkflowPgPool().catch(() => null);
  if (pool) {
    const last = await pool
      .query<{ entry_hash: string }>(
        `SELECT entry_hash FROM sf_audit_logs ORDER BY seq DESC LIMIT 1`
      )
      .catch(() => null);
    prevHash = last?.rows[0]?.entry_hash ?? GENESIS_HASH;
  } else {
    const mem = getMemLog();
    if (mem.length > 0) prevHash = mem[mem.length - 1]!.entryHash;
  }

  const partial = {
    id,
    ts,
    actorId: input.actorId,
    actorType: input.actorType,
    action: input.action,
    target: input.target,
    meta: safeMeta,
    prevHash,
  };
  const entry: AuditLogEntry = {
    ...partial,
    entryHash: computeAuditHash(partial),
  };

  if (pool) {
    await pool
      .query(
        `INSERT INTO sf_audit_logs (id, actor_id, actor_type, action, target, meta, prev_hash, entry_hash, created_at)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9::timestamptz)`,
        [
          entry.id,
          entry.actorId,
          entry.actorType,
          entry.action,
          entry.target,
          JSON.stringify(entry.meta),
          entry.prevHash,
          entry.entryHash,
          entry.ts,
        ]
      )
      .catch(() => {});
  } else {
    const mem = getMemLog();
    mem.push(entry);
    if (mem.length > MAX_MEM_AUDIT_ENTRIES) {
      mem.splice(0, mem.length - MAX_MEM_AUDIT_ENTRIES);
    }
  }
  return entry;
}

/** Verifies every link and SHA-256 digest in an ordered sequence of audit entries. */
export function verifyAuditChain(entries: AuditLogEntry[]): {
  ok: boolean;
  brokenAtIndex: number | null;
} {
  let expectedPrev = GENESIS_HASH;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i]!;
    if (e.prevHash !== expectedPrev) {
      return { ok: false, brokenAtIndex: i };
    }
    const { entryHash, ...rest } = e;
    if (computeAuditHash(rest) !== entryHash) {
      return { ok: false, brokenAtIndex: i };
    }
    expectedPrev = entryHash;
  }
  return { ok: true, brokenAtIndex: null };
}

export async function listRecentAuditEvents(limit = 50): Promise<AuditLogEntry[]> {
  const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
  const pool = await getWorkflowPgPool().catch(() => null);
  if (pool) {
    const res = await pool
      .query<{
        id: string;
        actor_id: string;
        actor_type: AuditLogEntry["actorType"];
        action: string;
        target: string;
        meta: Record<string, unknown>;
        prev_hash: string;
        entry_hash: string;
        created_at: Date;
      }>(
        `SELECT id, actor_id, actor_type, action, target, meta, prev_hash, entry_hash, created_at
         FROM sf_audit_logs ORDER BY seq DESC LIMIT $1`,
        [safeLimit]
      )
      .catch(() => null);
    if (res) {
      return res.rows.map((r) => ({
        id: r.id,
        ts: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
        actorId: r.actor_id,
        actorType: r.actor_type,
        action: r.action,
        target: r.target,
        meta: r.meta ?? {},
        prevHash: r.prev_hash,
        entryHash: r.entry_hash,
      }));
    }
  }
  return [...getMemLog()].reverse().slice(0, safeLimit);
}
