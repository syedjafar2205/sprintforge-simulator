import { NextResponse } from "next/server";
import { executeSandboxSql } from "../../../../domain/sql-sandbox";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { sql?: string };
    const result = executeSandboxSql(body.sql ?? "");
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "SQL execution failed" },
      { status: 400 }
    );
  }
}
