import { NextResponse } from "next/server";
import {
  parseBoundedJson,
  readVerifiedSessionFromRequest,
} from "../../../../domain/security";
import { checkDistributedRateLimit } from "../../../../repositories/auth-state";
import { executeSandboxSql } from "../../../../domain/sql-sandbox";
import { enforceStudentPlanAccess } from "../../../../lib/plan-guard";
import {
  appendStudentSqlStatements,
  ensurePostgresSeededOnce,
  flushPendingPgWrites,
  getStudentToolWorkspace,
  hydrateStoreFromPostgres,
  hydrateStudentWorkspaceFromPostgres,
  resetStudentSqlSandbox,
} from "../../../../repositories/store";

export async function POST(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || (session.type !== "student" && session.type !== "superadmin")) {
    return NextResponse.json(
      { ok: false, error: "Authentication required" },
      { status: 401 }
    );
  }
  if (!(await checkDistributedRateLimit(`sql:${session.id}`, 120, 60_000))) {
    return NextResponse.json(
      { ok: false, error: "Rate limit exceeded. Please wait a moment." },
      { status: 429 }
    );
  }
  if (session.type === "student") {
    const scopedOk = await hydrateStudentWorkspaceFromPostgres(session.id);
    if (!scopedOk) {
      await ensurePostgresSeededOnce();
    }
    const blockedSql = enforceStudentPlanAccess(session, "pro_tools");
    if (blockedSql) return blockedSql;
  } else if (!process.env.DATABASE_URL) {
    await hydrateStoreFromPostgres();
  }
  try {
    const parsedReq = await parseBoundedJson<{ sql?: string; action?: "reset" }>(
      request,
      32_768
    );
    if (!parsedReq.ok) {
      return NextResponse.json(
        { ok: false, error: parsedReq.error },
        { status: parsedReq.status }
      );
    }
    const body = parsedReq.data;

    if (body.action === "reset") {
      if (session.type === "student") {
        resetStudentSqlSandbox(session.id);
        await flushPendingPgWrites();
      }
      return NextResponse.json({
        ok: true,
        plan: "Sandbox tables reset to default seed",
        latency: "0.4 ms",
        columns: ["status"],
        rows: [{ status: "SANDBOX RESET" }],
      });
    }

    const sqlText = typeof body.sql === "string" ? body.sql : "";
    if (sqlText.length > 8000) {
      return NextResponse.json(
        { ok: false, error: "SQL query too long (max 8,000 characters)." },
        { status: 413 }
      );
    }

    const persisted =
      session.type === "student"
        ? (getStudentToolWorkspace(session.id).sqlStatements ?? [])
        : [];
    const result = executeSandboxSql(sqlText, persisted);

    if (result.ok && session.type === "student" && result.mutatedStatements?.length) {
      appendStudentSqlStatements(session.id, result.mutatedStatements);
      await flushPendingPgWrites();
    }

    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "SQL execution failed" },
      { status: 400 }
    );
  }
}
