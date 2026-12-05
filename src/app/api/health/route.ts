import { NextResponse } from "next/server";
import { checkPostgresHealth } from "../../../repositories/pg-adapter";

export async function GET() {
  const db = await checkPostgresHealth();
  const healthy = !db.configured || db.reachable;
  return NextResponse.json(
    {
      ok: healthy,
      service: "roleloop",
      storage: db.configured ? "postgres" : "local-encrypted-json",
      postgresReachable: db.reachable,
      timestamp: new Date().toISOString(),
    },
    { status: healthy ? 200 : 503 }
  );
}
