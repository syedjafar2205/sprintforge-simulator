import { NextResponse } from "next/server";
import { readVerifiedSessionFromRequest } from "../domain/security";

export function getDshWorkerConfig(): { baseUrl: string; token: string } | null {
  const rawUrl = (process.env.DSH_WORKER_URL || "").trim().replace(/\/+$/, "");
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  } catch {
    return null;
  }
  return {
    baseUrl: rawUrl,
    token: (process.env.DSH_WORKER_TOKEN || "").trim(),
  };
}

export function buildDshWorkerHeaders(token: string, accept = "application/json"): HeadersInit {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: accept,
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export function requireHarnessSession(request: Request):
  | { ok: true; actorId: string }
  | { ok: false; response: NextResponse } {
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    };
  }
  return { ok: true, actorId: session.id };
}
