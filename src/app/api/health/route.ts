import { NextResponse } from "next/server";
import { getEmailDeliveryProviders } from "../../../domain/email";
import { checkPostgresHealth } from "../../../repositories/pg-adapter";

export async function GET() {
  const db = await checkPostgresHealth();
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
