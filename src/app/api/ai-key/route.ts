import { NextResponse } from "next/server";
import { parseBoundedJson, readVerifiedSessionFromRequest } from "../../../domain/security";
import {
  deletePersonalAiKey,
  detectPersonalAiProvider,
  getPersonalAiKeyMeta,
  isValidPersonalAiProvider,
  resolvePersonalAiKeyRing,
  resolvePersonalAiTenantId,
  savePersonalAiKey,
  setPreferredPersonalAiCredential,
  setPreferredPersonalAiProvider,
  testPersonalAiKey,
  type PersonalAiProvider,
} from "../../../lib/personal-ai-key";
import {
  recordAiKeyHeadersQuota,
  recordOpenRouterCreditsQuota,
} from "../../../lib/ai-key-quota";
import { checkDistributedRateLimit } from "../../../repositories/auth-state";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * GET /api/ai-key
 * Returns ONLY non-sensitive metadata for the logged-in user's personal AI key ring.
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
  if (!(await checkDistributedRateLimit(`ai-key-del:${session.id}`, 20, 60_000))) {
    return NextResponse.json(
      { error: "Too many delete requests. Please wait a minute." },
      { status: 429, headers: NO_STORE }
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
  if (!(await checkDistributedRateLimit(`ai-key-del:${session.id}`, 20, 60_000))) {
    return NextResponse.json(
      { error: "Too many delete requests. Please wait a minute." },
      { status: 429, headers: NO_STORE }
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
    label?: string;
    setAsPrimary?: boolean;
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
          "Please paste a valid API key (10–256 characters, no spaces). Supported: Gemini (AIza...), NVIDIA NIM (nvapi-...), Groq (gsk_...), OpenRouter (sk-or-...), OpenAI (sk-...).",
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
        { error: "Unsupported AI provider. Choose Gemini, NVIDIA NIM, Groq, OpenRouter, or OpenAI." },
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
            "Could not auto-detect provider from key prefix. Please select Gemini, NVIDIA NIM, Groq, OpenRouter, or OpenAI manually.",
        },
        { status: 400, headers: NO_STORE }
      );
    }
  }

  const shouldTest = parsed.data.testKey !== false;
  let testHeaders: Headers | undefined;
  let openRouterCredits: {
    limit?: number | null;
    usage?: number | null;
    limitRemaining?: number | null;
  } | null = null;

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
    testHeaders = check.headers;
    openRouterCredits = check.openRouterCredits ?? null;
  }

  const tenantId = resolvePersonalAiTenantId(session);
  let saved: { meta: Awaited<ReturnType<typeof getPersonalAiKeyMeta>>; savedCredentialId: string };
  try {
    saved = await savePersonalAiKey({
      tenantId,
      createdBy: session.id,
      provider,
      apiKey: rawKey,
      label: typeof parsed.data.label === "string" ? parsed.data.label : undefined,
      setAsPrimary: Boolean(parsed.data.setAsPrimary),
      testHeaders,
      openRouterCredits,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Could not save API key.",
      },
      { status: 400, headers: NO_STORE }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      ...saved.meta,
      savedCredentialId: saved.savedCredentialId,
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

export async function PATCH(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401, headers: NO_STORE }
    );
  }
  if (!(await checkDistributedRateLimit(`ai-key-del:${session.id}`, 20, 60_000))) {
    return NextResponse.json(
      { error: "Too many delete requests. Please wait a minute." },
      { status: 429, headers: NO_STORE }
    );
  }
  const parsed = await parseBoundedJson<{
    credentialId?: string;
    preferredProvider?: string;
    action?: "set_primary" | "test_key";
  }>(request, 4_096);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: parsed.error },
      { status: parsed.status, headers: NO_STORE }
    );
  }

  const tenantId = resolvePersonalAiTenantId(session);

  // Live re-test of a specific saved key by credentialId (refreshes headers/credits quota!)
  if (parsed.data.action === "test_key" && parsed.data.credentialId) {
    if (!(await checkDistributedRateLimit(`ai-key-test:${session.id}`, 12, 60_000))) {
      return NextResponse.json(
        { error: "Too many key tests. Please wait a minute and try again." },
        { status: 429, headers: NO_STORE }
      );
    }
    const ring = await resolvePersonalAiKeyRing(tenantId);
    const target = ring.find((k) => k.credentialId === parsed.data.credentialId);
    if (!target) {
      return NextResponse.json(
        { error: "Saved API key not found in your Key Ring." },
        { status: 404, headers: NO_STORE }
      );
    }
    const check = await testPersonalAiKey(target.provider, target.apiKey);
    if (!check.ok) {
      if (check.code === "quota_exceeded") {
        recordAiKeyHeadersQuota({
          tenantId,
          credentialId: target.credentialId,
          provider: target.provider,
          status: 429,
        });
      }
      const meta = await getPersonalAiKeyMeta(tenantId);
      return NextResponse.json(
        { ok: false, error: check.message, code: check.code, ...meta },
        { status: check.code === "quota_exceeded" ? 429 : 400, headers: NO_STORE }
      );
    }
    if (check.headers) {
      recordAiKeyHeadersQuota({
        tenantId,
        credentialId: target.credentialId,
        provider: target.provider,
        headers: check.headers,
      });
    }
    if (target.provider === "openrouter" && check.openRouterCredits) {
      recordOpenRouterCreditsQuota({
        tenantId,
        credentialId: target.credentialId,
        ...check.openRouterCredits,
      });
    }
    const meta = await getPersonalAiKeyMeta(tenantId);
    return NextResponse.json({ ok: true, tested: true, ...meta }, { headers: NO_STORE });
  }

  // Primary switch by exact credentialId (multi-key aware)
  if (parsed.data.credentialId?.trim()) {
    if (!(await checkDistributedRateLimit(`ai-key-patch:${session.id}`, 30, 60_000))) {
      return NextResponse.json(
        { error: "Too many key switches. Please wait a minute." },
        { status: 429, headers: NO_STORE }
      );
    }
    const credId = parsed.data.credentialId.trim();
    const current = await getPersonalAiKeyMeta(tenantId);
    const match = (current.keys ?? []).find((k) => k.id === credId);
    if (!match) {
      return NextResponse.json(
        { error: "Selected API key was not found in your Key Ring." },
        { status: 404, headers: NO_STORE }
      );
    }
    const meta = await setPreferredPersonalAiCredential(
      tenantId,
      session.id,
      match.id,
      match.provider
    );
    return NextResponse.json({ ok: true, ...meta }, { headers: NO_STORE });
  }

  // Backwards-compatible provider-level switch
  const pref = parsed.data.preferredProvider?.trim().toLowerCase() ?? "";
  if (!isValidPersonalAiProvider(pref)) {
    return NextResponse.json(
      { error: "Choose a valid key or provider (Gemini, NVIDIA NIM, Groq, OpenRouter, or OpenAI)." },
      { status: 400, headers: NO_STORE }
    );
  }
  const current = await getPersonalAiKeyMeta(tenantId);
  const hasProvider = (current.keys ?? []).some((k) => k.provider === pref);
  if (!hasProvider) {
    return NextResponse.json(
      { error: `Add a valid ${pref.toUpperCase()} key to your Key Ring before setting it as primary.` },
      { status: 400, headers: NO_STORE }
    );
  }
  const meta = await setPreferredPersonalAiProvider(tenantId, session.id, pref);
  return NextResponse.json({ ok: true, ...meta }, { headers: NO_STORE });
}

export async function DELETE(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401, headers: NO_STORE }
    );
  }
  if (!(await checkDistributedRateLimit(`ai-key-del:${session.id}`, 20, 60_000))) {
    return NextResponse.json(
      { error: "Too many delete requests. Please wait a minute." },
      { status: 429, headers: NO_STORE }
    );
  }
  const url = new URL(request.url);
  const idParam = url.searchParams.get("id")?.trim() ?? "";
  const providerParam = url.searchParams.get("provider")?.trim().toLowerCase() ?? "";
  let targetProvider: PersonalAiProvider | undefined;
  if (!idParam && providerParam) {
    if (!isValidPersonalAiProvider(providerParam)) {
      return NextResponse.json(
        { error: "Invalid provider specified." },
        { status: 400, headers: NO_STORE }
      );
    }
    targetProvider = providerParam;
  }
  const tenantId = resolvePersonalAiTenantId(session);
  await deletePersonalAiKey(
    tenantId,
    idParam ? { credentialId: idParam } : targetProvider ? { provider: targetProvider } : undefined
  );
  const remaining = await getPersonalAiKeyMeta(tenantId);
  return NextResponse.json(
    {
      ok: true,
      ...remaining,
    },
    { headers: NO_STORE }
  );
}
