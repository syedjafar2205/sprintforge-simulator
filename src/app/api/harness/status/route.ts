import { NextResponse } from "next/server";
import type { HarnessStatusResponse } from "../../../../domain/agent-harness";
import { HARNESS_PLUGINS } from "../../../../domain/agent-harness";
import { readVerifiedSessionFromRequest } from "../../../../domain/security";
import { resolveUserAiAccess } from "../../../../lib/personal-ai-key";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const aiAccess = await resolveUserAiAccess(session);
  const ring = aiAccess.personalKeyRing;
  const providers = Array.from(new Set(ring.map((k) => k.provider)));

  return NextResponse.json<HarnessStatusResponse>({
    configured: ring.length > 0,
    keyCount: ring.length,
    providers,
    primaryProvider: ring[0]?.provider ?? null,
    activePlugins: HARNESS_PLUGINS.filter((p) => p.defaultEnabled).map((p) => p.id),
  });
}
