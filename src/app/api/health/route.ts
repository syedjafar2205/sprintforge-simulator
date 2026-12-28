import { NextResponse } from "next/server";
import { getEmailDeliveryProviders } from "../../../domain/email";
import { getOrLoadCachedValue } from "../../../lib/response-cache";
import { readVerifiedSessionFromRequest } from "../../../domain/security";
import { checkPostgresHealth } from "../../../repositories/pg-adapter";

const HEALTH_CACHE_KEY = "api:health:pg";
const HEALTH_CACHE_TTL_MS = 15_000;

export async function GET(request: Request) {
  const mode = new URL(request.url).searchParams.get("mode");
  if (mode === "live") {
    return NextResponse.json(
      { ok: true, service: "roleloop", status: "live", timestamp: new Date().toISOString() },
      { status: 200 }
    );
  }

  const db = await getOrLoadCachedValue(HEALTH_CACHE_KEY, HEALTH_CACHE_TTL_MS, () =>
    checkPostgresHealth()
  );
  const healthy = !db.configured || db.reachable;
  const emailProviders = getEmailDeliveryProviders();
  const warnings: string[] = [];

  if (process.env.NODE_ENV === "production" && !db.configured) {
    warnings.push(
      "DATABASE_URL is not configured in production; running on local encrypted JSON fallback (not safe for multi-instance scaling)."
    );
  }
  if (db.configured && !db.reachable) {
    warnings.push("PostgreSQL is configured but currently unreachable.");
  }
  if (!emailProviders.resend && !emailProviders.brevo && !emailProviders.smtp) {
    warnings.push(
      "No email provider configured (RESEND_API_KEY, BREVO_API_KEY, or SMTP_*); OTP emails cannot be delivered."
    );
  }

  const session = readVerifiedSessionFromRequest(request);
  const isAdmin = session?.type === "superadmin";
  if (!isAdmin) {
    return NextResponse.json(
      {
        ok: healthy,
        service: "roleloop",
        status: healthy ? "ok" : "degraded",
        timestamp: new Date().toISOString(),
      },
      { status: healthy ? 200 : 503 }
    );
  }

  return NextResponse.json(
    {
      ok: healthy,
      service: "roleloop",
      storage: db.configured ? "postgres" : "local-encrypted-json",
      postgresReachable: db.reachable,
      emailProviders,
      warnings,
      timestamp: new Date().toISOString(),
    },
    { status: healthy ? 200 : 503 }
  );
}
