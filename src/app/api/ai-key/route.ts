import { NextResponse } from "next/server";
import { parseBoundedJson, readVerifiedSessionFromRequest } from "../../../domain/security";
import {
  deletePersonalAiKey,
  detectPersonalAiProvider,
  getPersonalAiKeyMeta,
  isValidPersonalAiProvider,
  resolvePersonalAiTenantId,
  savePersonalAiKey,
  testPersonalAiKey,
  type PersonalAiProvider,
} from "../../../lib/personal-ai-key";
import { checkDistributedRateLimit } from "../../../repositories/auth-state";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * GET /api/ai-key
 * Returns ONLY non-sensitive metadata for the logged-in user's personal AI key.
 * Never returns plaintext secrets.
 */
export async function GET(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401, headers: NO_STORE }
    );
  }
  const tenantId = resolvePersonalAiTenantId(session);
  const meta = await getPersonalAiKeyMeta(tenantId);
  return NextResponse.json(meta, { headers: NO_STORE });
}

async function handleUpsert(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401, headers: NO_STORE }
    );
  }

  // Accessible to every logged-in student (Free, Trial, Campus & Pro) — rate limited for safety.
  const allowed = await checkDistributedRateLimit(`ai-key-save:${session.id}`, 12, 60_000);
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many API key updates. Please wait a minute and try again." },
      { status: 429, headers: NO_STORE }
    );
  }

  const parsed = await parseBoundedJson<{
    provider?: string;
    apiKey?: string;
    testKey?: boolean;
  }>(request, 8_192);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: parsed.error },
      { status: parsed.status, headers: NO_STORE }
    );
  }

  const rawKey = typeof parsed.data.apiKey === "string" ? parsed.data.apiKey.trim() : "";
  if (!rawKey || rawKey.length < 10 || rawKey.length > 256 || /\s/.test(rawKey)) {
    return NextResponse.json(
      {
        error:
          "Please paste a valid API key (10–256 characters, no spaces). Supported: Groq (gsk_...), Gemini (AIza...), OpenRouter (sk-or-...), OpenAI (sk-...).",
      },
      { status: 400, headers: NO_STORE }
    );
  }

  const requestedProvider =
    parsed.data.provider && parsed.data.provider !== "auto"
      ? parsed.data.provider.trim().toLowerCase()
      : null;

  let provider: PersonalAiProvider | null = null;
  if (requestedProvider) {
    if (!isValidPersonalAiProvider(requestedProvider)) {
      return NextResponse.json(
        { error: "Unsupported AI provider. Choose Groq, Gemini, OpenRouter, or OpenAI." },
        { status: 400, headers: NO_STORE }
      );
    }
    provider = requestedProvider;
  } else {
    provider = detectPersonalAiProvider(rawKey);
    if (!provider) {
      return NextResponse.json(
        {
          error:
            "Could not auto-detect provider from key prefix. Please select Groq, Gemini, OpenRouter, or OpenAI manually.",
        },
        { status: 400, headers: NO_STORE }
      );
    }
  }

  const shouldTest = parsed.data.testKey !== false;
  if (shouldTest) {
    const check = await testPersonalAiKey(provider, rawKey);
    if (!check.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: check.message,
          code: check.code,
          provider,
        },
        { status: check.code === "quota_exceeded" ? 429 : 400, headers: NO_STORE }
      );
    }
  }

  const tenantId = resolvePersonalAiTenantId(session);
  const meta = await savePersonalAiKey({
    tenantId,
    createdBy: session.id,
    provider,
    apiKey: rawKey,
  });

  return NextResponse.json(
    {
      ok: true,
      ...meta,
      tested: shouldTest,
    },
    { headers: NO_STORE }
  );
}

export async function PUT(request: Request) {
  return handleUpsert(request);
}

export async function POST(request: Request) {
  return handleUpsert(request);
}

export async function DELETE(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401, headers: NO_STORE }
    );
  }
  const tenantId = resolvePersonalAiTenantId(session);
  await deletePersonalAiKey(tenantId);
  return NextResponse.json(
    {
      ok: true,
      configured: false,
      provider: null,
      maskedHint: null,
      updatedAt: null,
    },
    { headers: NO_STORE }
  );
}
