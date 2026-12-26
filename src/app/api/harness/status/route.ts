import { NextResponse } from "next/server";
import type { DshWorkerStatus } from "../../../../domain/dsh-harness";
import {
  buildDshWorkerHeaders,
  getDshWorkerConfig,
  requireHarnessSession,
} from "../../../../lib/dsh-worker-proxy";

export const dynamic = "force-dynamic";

function directStatus(error?: string): DshWorkerStatus {
  return {
    mode: "direct",
    configured: true,
    reachable: true,
    dshConfigured: true,
    hasDeepSeekKey: false,
    byokSupported: true,
    profile: "direct-byok",
    defaultProvider: "deepseek-official",
    defaultModel: process.env.DSH_DEFAULT_MODEL || "deepseek-flash",
    activeRuns: 0,
    maxConcurrentRuns: 0,
    ...(error ? { error } : {}),
  };
}

export async function GET(request: Request) {
  const auth = requireHarnessSession(request);
  if (!auth.ok) return auth.response;

  const cfg = getDshWorkerConfig();
  if (!cfg) {
    return NextResponse.json<DshWorkerStatus>(directStatus());
  }

  try {
    const res = await fetch(`${cfg.baseUrl}/health`, {
      method: "GET",
      headers: buildDshWorkerHeaders(cfg.token),
      signal: AbortSignal.timeout(3500),
      cache: "no-store",
    });
    if (!res.ok) {
      return NextResponse.json<DshWorkerStatus>(
        directStatus(`Worker responded HTTP ${res.status} — using Direct BYOK`)
      );
    }
    const data = (await res.json()) as Partial<DshWorkerStatus>;
    if (!data.dshConfigured) {
      return NextResponse.json<DshWorkerStatus>(directStatus());
    }
    return NextResponse.json<DshWorkerStatus>({
      mode: "worker",
      configured: true,
      reachable: true,
      dshConfigured: true,
      hasDeepSeekKey: Boolean(data.hasDeepSeekKey),
      byokSupported: data.byokSupported !== false,
      profile: String(data.profile || "sdk"),
      defaultProvider: String(data.defaultProvider || "deepseek-official"),
      defaultModel: String(data.defaultModel || "deepseek-flash"),
      activeRuns: Number(data.activeRuns || 0),
      maxConcurrentRuns: Number(data.maxConcurrentRuns || 0),
    });
  } catch (err) {
    return NextResponse.json<DshWorkerStatus>(
      directStatus(
        `${err instanceof Error ? err.message : "Worker unreachable"} — using Direct BYOK`
      )
    );
  }
}
