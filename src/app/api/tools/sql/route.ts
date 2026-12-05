import { NextResponse } from "next/server";
import { readVerifiedSessionFromRequest } from "../../../../domain/security";
import { executeSandboxSql } from "../../../../domain/sql-sandbox";
import {
  appendStudentSqlStatements,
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
  if (session.type === "student") {
    const scopedOk = await hydrateStudentWorkspaceFromPostgres(session.id);
    if (!scopedOk) {
      await hydrateStoreFromPostgres();
    }
  } else {
    await hydrateStoreFromPostgres();
  }
  try {
    const body = (await request.json()) as { sql?: string; action?: "reset" };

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

    const persisted =
      session.type === "student"
        ? (getStudentToolWorkspace(session.id).sqlStatements ?? [])
        : [];
    const result = executeSandboxSql(body.sql ?? "", persisted);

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
