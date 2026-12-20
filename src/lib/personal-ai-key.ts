import { getUserPlanStatus } from "../domain/plans";
import { sanitizeText, type VerifiedSessionPayload } from "../domain/security";
import { resolveWorkflowTenantId } from "../domain/workflows/types";
import { hydrateUserByIdFromPostgres } from "../repositories/store";
import {
  deleteCredentialForTenant,
  listCredentialsForTenant,
  resolveDecryptedSecretForTenant,
  upsertCredentialForTenant,
} from "../repositories/workflow-store";

export type PersonalAiProvider = "groq" | "gemini" | "openrouter" | "openai" | "nvidia";

export type AiResponseSource = "personal_key" | "cloud_pool" | "builtin";

export interface PersonalAiKeyError {
  code: "invalid_key" | "quota_exceeded" | "error";
  message: string;
}

export interface PersonalAiKeyRingEntry {
  provider: PersonalAiProvider;
  maskedHint: string;
  updatedAt: string;
  isPrimary: boolean;
}

export interface PersonalAiKeyMeta {
  configured: boolean;
  provider: PersonalAiProvider | null;
  maskedHint: string | null;
  updatedAt: string | null;
  keys?: PersonalAiKeyRingEntry[];
}

export interface PersonalAiProviderConfig {
  id: PersonalAiProvider;
  label: string;
  keyPrefixHint: string;
  endpoint: string;
  fastModels: string[];
  deepModels: string[];
  architectModels: string[];
  isGemini?: boolean;
  docsUrl: string;
}

export const PERSONAL_AI_CREDENTIAL_PREFIX = "rl:personal-ai-key:";
export const PERSONAL_AI_PREF_NAME = "rl:personal-ai-pref";
export const PERSONAL_AI_RING_ORDER: PersonalAiProvider[] = [
  "gemini",
  "nvidia",
  "groq",
  "openrouter",
  "openai",
];

/**
 * Hardcoded, allowlisted official provider endpoints ONLY.
 * Never accept arbitrary user-supplied URLs (prevents SSRF).
 */
export const PERSONAL_AI_PROVIDERS: Record<PersonalAiProvider, PersonalAiProviderConfig> = {
  groq: {
    id: "groq",
    label: "Groq",
    keyPrefixHint: "gsk_...",
    endpoint: "https://api.groq.com/openai/v1/chat/completions",
    fastModels: ["openai/gpt-oss-20b", "qwen/qwen3.8-27b"],
    deepModels: ["openai/gpt-oss-120b", "openai/gpt-oss-20b"],
    architectModels: ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b"],
    docsUrl: "https://console.groq.com/keys",
  },
  gemini: {
    id: "gemini",
    label: "Google Gemini",
    keyPrefixHint: "AIza...",
    endpoint: "https://generativelanguage.googleapis.com/v1beta/models",
    fastModels: ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-2.5-flash"],
    deepModels: ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-2.5-flash"],
    architectModels: ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-2.5-flash"],
    isGemini: true,
    docsUrl: "https://aistudio.google.com/apikey",
  },
  openrouter: {
    id: "openrouter",
    label: "OpenRouter",
    keyPrefixHint: "sk-or-...",
    endpoint: "https://openrouter.ai/api/v1/chat/completions",
    fastModels: ["openrouter/free", "google/gemma-3-27b-it:free"],
    deepModels: ["openrouter/free", "google/gemma-3-27b-it:free"],
    architectModels: [
      "openrouter/free",
      "google/gemma-3-27b-it:free",
      "meta-llama/llama-3.3-70b-instruct:free",
    ],
    docsUrl: "https://openrouter.ai/keys",
  },
  openai: {
    id: "openai",
    label: "OpenAI",
    keyPrefixHint: "sk-...",
    endpoint: "https://api.openai.com/v1/chat/completions",
    fastModels: ["gpt-4o-mini", "gpt-4.1-mini"],
    deepModels: ["gpt-4o-mini", "gpt-4.1-mini"],
    architectModels: ["gpt-4.1-mini", "gpt-4o-mini"],
    docsUrl: "https://platform.openai.com/api-keys",
  },
  nvidia: {
    id: "nvidia",
    label: "NVIDIA NIM",
    keyPrefixHint: "nvapi-...",
    endpoint: "https://integrate.api.nvidia.com/v1/chat/completions",
    fastModels: [
      "qwen/qwen2.5-coder-32b-instruct",
      "meta/llama-3.3-70b-instruct",
      "nvidia/llama-3.3-nemotron-super-49b-v1",
    ],
    deepModels: [
      "deepseek-ai/deepseek-v3.1",
      "meta/llama-3.3-70b-instruct",
      "nvidia/llama-3.3-nemotron-super-49b-v1",
    ],
    architectModels: [
      "deepseek-ai/deepseek-v3.1",
      "qwen/qwen2.5-coder-32b-instruct",
      "meta/llama-3.3-70b-instruct",
      "nvidia/llama-3.3-nemotron-super-49b-v1",
    ],
    docsUrl: "https://build.nvidia.com",
  },
};

export const VALID_PERSONAL_AI_PROVIDERS = new Set<PersonalAiProvider>([
  "groq",
  "gemini",
  "openrouter",
  "openai",
  "nvidia",
]);

export function detectPersonalAiProvider(rawKey: string): PersonalAiProvider | null {
  const key = rawKey.trim();
  if (key.startsWith("nvapi-")) return "nvidia";
  if (key.startsWith("gsk_")) return "groq";
  if (key.startsWith("AIza")) return "gemini";
  if (key.startsWith("sk-or-")) return "openrouter";
  if (key.startsWith("sk-")) return "openai";
  return null;
}

export function isValidPersonalAiProvider(value: unknown): value is PersonalAiProvider {
  return typeof value === "string" && VALID_PERSONAL_AI_PROVIDERS.has(value as PersonalAiProvider);
}

function buildCredentialName(provider: PersonalAiProvider): string {
  return `${PERSONAL_AI_CREDENTIAL_PREFIX}${provider}`;
}

function parseProviderFromCredentialName(name: string): PersonalAiProvider | null {
  if (!name.startsWith(PERSONAL_AI_CREDENTIAL_PREFIX)) return null;
  const suffix = name.slice(PERSONAL_AI_CREDENTIAL_PREFIX.length).trim().toLowerCase();
  return isValidPersonalAiProvider(suffix) ? suffix : null;
}

export function resolvePersonalAiTenantId(session: {
  id: string;
  type: "student" | "institute" | "superadmin";
}): string {
  return resolveWorkflowTenantId({ id: session.id, userType: session.type });
}

async function readPreferredProvider(tenantId: string): Promise<PersonalAiProvider | null> {
  const all = await listCredentialsForTenant(tenantId);
  const pref = all.find(
    (c) => c.provider === "personal_ai" && c.name === PERSONAL_AI_PREF_NAME
  );
  if (!pref) return null;
  const decrypted = await resolveDecryptedSecretForTenant(tenantId, pref.id).catch(() => null);
  const candidate = decrypted?.secret?.trim().toLowerCase();
  return isValidPersonalAiProvider(candidate) ? candidate : null;
}

function orderKeyRecordsByPreference<T extends { provider: PersonalAiProvider; updatedAt: string }>(
  records: T[],
  preferred: PersonalAiProvider | null
): T[] {
  return [...records].sort((a, b) => {
    if (preferred) {
      if (a.provider === preferred && b.provider !== preferred) return -1;
      if (b.provider === preferred && a.provider !== preferred) return 1;
    }
    const ia = PERSONAL_AI_RING_ORDER.indexOf(a.provider);
    const ib = PERSONAL_AI_RING_ORDER.indexOf(b.provider);
    if (ia !== ib) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    return (b.updatedAt || "").localeCompare(a.updatedAt || "");
  });
}

export async function getPersonalAiKeyMeta(tenantId: string): Promise<PersonalAiKeyMeta> {
  const all = await listCredentialsForTenant(tenantId);
  const keyRecords = all.filter(
    (c) => c.provider === "personal_ai" && c.name.startsWith(PERSONAL_AI_CREDENTIAL_PREFIX)
  );
  // Deduplicate to latest 1 record per provider
  const byProvider = new Map<PersonalAiProvider, (typeof keyRecords)[number]>();
  for (const rec of keyRecords) {
    const prov = parseProviderFromCredentialName(rec.name);
    if (!prov) continue;
    const prev = byProvider.get(prov);
    if (!prev || (rec.updatedAt || "").localeCompare(prev.updatedAt || "") > 0) {
      byProvider.set(prov, rec);
    }
  }
  const preferred = await readPreferredProvider(tenantId);
  const mapped = Array.from(byProvider.entries()).map(([provider, rec]) => ({
    provider,
    maskedHint: rec.maskedHint,
    updatedAt: rec.updatedAt,
  }));
  const ordered = orderKeyRecordsByPreference(mapped, preferred);
  const primary = ordered[0];
  if (!primary) {
    return {
      configured: false,
      provider: null,
      maskedHint: null,
      updatedAt: null,
      keys: [],
    };
  }
  return {
    configured: true,
    provider: primary.provider,
    maskedHint: primary.maskedHint,
    updatedAt: primary.updatedAt,
    keys: ordered.map((item, idx) => ({
      ...item,
      isPrimary: idx === 0,
    })),
  };
}

export async function resolvePersonalAiKeyRing(
  tenantId: string
): Promise<
  Array<{
    provider: PersonalAiProvider;
    apiKey: string;
    maskedHint: string;
    credentialId: string;
  }>
> {
  const all = await listCredentialsForTenant(tenantId);
  const keyRecords = all.filter(
    (c) => c.provider === "personal_ai" && c.name.startsWith(PERSONAL_AI_CREDENTIAL_PREFIX)
  );
  const byProvider = new Map<PersonalAiProvider, (typeof keyRecords)[number]>();
  for (const rec of keyRecords) {
    const prov = parseProviderFromCredentialName(rec.name);
    if (!prov) continue;
    const prev = byProvider.get(prov);
    if (!prev || (rec.updatedAt || "").localeCompare(prev.updatedAt || "") > 0) {
      byProvider.set(prov, rec);
    }
  }

  const preferred = await readPreferredProvider(tenantId);
  const orderedMeta = orderKeyRecordsByPreference(
    Array.from(byProvider.entries()).map(([provider, rec]) => ({
      provider,
      rec,
      updatedAt: rec.updatedAt,
    })),
    preferred
  );

  const ring: Array<{
    provider: PersonalAiProvider;
    apiKey: string;
    maskedHint: string;
    credentialId: string;
  }> = [];
  for (const entry of orderedMeta) {
    const decrypted = await resolveDecryptedSecretForTenant(tenantId, entry.rec.id).catch(
      () => null
    );
    const apiKey = decrypted?.secret?.trim() ?? "";
    if (!apiKey) continue;
    ring.push({
      provider: entry.provider,
      apiKey,
      maskedHint: entry.rec.maskedHint,
      credentialId: entry.rec.id,
    });
  }
  return ring;
}

export async function resolvePersonalAiKey(
  tenantId: string
): Promise<{
  provider: PersonalAiProvider;
  apiKey: string;
  maskedHint: string;
  credentialId: string;
} | null> {
  const ring = await resolvePersonalAiKeyRing(tenantId);
  return ring[0] ?? null;
}

export async function savePersonalAiKey(params: {
  tenantId: string;
  createdBy: string;
  provider: PersonalAiProvider;
  apiKey: string;
  setAsPrimary?: boolean;
}): Promise<PersonalAiKeyMeta> {
  const cleanKey = sanitizeText(params.apiKey.trim(), 256);
  const targetName = buildCredentialName(params.provider);
  // Multi-provider Key Ring: replace ONLY prior key for THIS provider, keeping all others intact!
  const sameProviderExisting = (await listCredentialsForTenant(params.tenantId)).filter(
    (c) => c.provider === "personal_ai" && c.name === targetName
  );
  const stored = await upsertCredentialForTenant({
    tenantId: params.tenantId,
    createdBy: params.createdBy,
    name: targetName,
    provider: "personal_ai",
    secretValue: cleanKey,
  });
  for (const old of sameProviderExisting) {
    if (old.id !== stored.id) {
      await deleteCredentialForTenant(params.tenantId, old.id);
    }
  }
  if (params.setAsPrimary) {
    await setPreferredPersonalAiProvider(params.tenantId, params.createdBy, params.provider);
  }
  return getPersonalAiKeyMeta(params.tenantId);
}

export async function setPreferredPersonalAiProvider(
  tenantId: string,
  createdBy: string,
  provider: PersonalAiProvider
): Promise<PersonalAiKeyMeta> {
  const existingPrefs = (await listCredentialsForTenant(tenantId)).filter(
    (c) => c.provider === "personal_ai" && c.name === PERSONAL_AI_PREF_NAME
  );
  const saved = await upsertCredentialForTenant({
    tenantId,
    createdBy,
    name: PERSONAL_AI_PREF_NAME,
    provider: "personal_ai",
    secretValue: provider,
  });
  for (const old of existingPrefs) {
    if (old.id !== saved.id) {
      await deleteCredentialForTenant(tenantId, old.id);
    }
  }
  return getPersonalAiKeyMeta(tenantId);
}

export async function deletePersonalAiKey(
  tenantId: string,
  provider?: PersonalAiProvider
): Promise<boolean> {
  const all = await listCredentialsForTenant(tenantId);
  const existing = all.filter((c) => {
    if (c.provider !== "personal_ai") return false;
    if (provider) {
      return c.name === buildCredentialName(provider);
    }
    return c.name.startsWith(PERSONAL_AI_CREDENTIAL_PREFIX) || c.name === PERSONAL_AI_PREF_NAME;
  });
  if (existing.length === 0) return false;
  let removed = false;
  for (const rec of existing) {
    const ok = await deleteCredentialForTenant(tenantId, rec.id);
    if (ok) removed = true;
  }
  // If user removed their preferred provider specifically, clear preference cleanly
  if (provider) {
    const pref = await readPreferredProvider(tenantId);
    if (pref === provider) {
      const prefRecs = all.filter(
        (c) => c.provider === "personal_ai" && c.name === PERSONAL_AI_PREF_NAME
      );
      for (const rec of prefRecs) {
        await deleteCredentialForTenant(tenantId, rec.id);
      }
    }
  }
  return removed;
}

export function sanitizePersonalAiKeyErrorMessage(raw: string): string {
  return raw
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]")
    .replace(/\b(gsk_[A-Za-z0-9_-]{8,})\b/g, "[REDACTED]")
    .replace(/\b(nvapi-[A-Za-z0-9_-]{8,})\b/g, "[REDACTED]")
    .replace(/\b(AIza[A-Za-z0-9_-]{8,})\b/g, "[REDACTED]")
    .replace(/\b(sk-or-(?:v1-)?[A-Za-z0-9_-]{8,})\b/g, "[REDACTED]")
    .replace(/\b(sk-[A-Za-z0-9_-]{12,})\b/g, "[REDACTED]")
    .slice(0, 180);
}

/**
 * Discovers an active chat-capable model ID via the provider's official /models endpoint.
 * Used automatically when hardcoded model IDs return HTTP 404 after provider deprecations.
 */
export async function discoverActiveProviderModel(
  provider: PersonalAiProvider,
  apiKey: string
): Promise<{ status: number; modelId: string | null; count: number }> {
  const cfg = PERSONAL_AI_PROVIDERS[provider];
  const key = apiKey.trim();
  if (!key || provider === "openrouter") {
    return { status: 0, modelId: null, count: 0 };
  }

  try {
    const res = cfg.isGemini
      ? await fetch(`${cfg.endpoint}?key=${encodeURIComponent(key)}`, {
          method: "GET",
          signal: AbortSignal.timeout(8_000),
        })
      : await fetch(cfg.endpoint.replace(/\/chat\/completions$/, "/models"), {
          method: "GET",
          headers: { Authorization: `Bearer ${key}` },
          signal: AbortSignal.timeout(8_000),
        });

    if (!res.ok) {
      return { status: res.status, modelId: null, count: 0 };
    }

    const body = (await res.json().catch(() => null)) as {
      data?: Array<{ id?: string }>;
      models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
    } | null;

    if (cfg.isGemini && Array.isArray(body?.models)) {
      const usable = body.models
        .filter((m) => {
          const name = String(m.name || "").replace(/^models\//, "");
          const methods = m.supportedGenerationMethods ?? [];
          return (
            /^gemini-/i.test(name) &&
            !/embedding|tts|imagen|veo|live|audio/i.test(name) &&
            (methods.length === 0 || methods.includes("generateContent"))
          );
        })
        .map((m) => String(m.name || "").replace(/^models\//, ""));
      const preferred =
        usable.find((id) => /3\.8-flash$/i.test(id)) ??
        usable.find((id) => /flash/i.test(id)) ??
        usable[0] ??
        null;
      return { status: res.status, modelId: preferred, count: usable.length };
    }

    if (Array.isArray(body?.data)) {
      const ids = body.data
        .map((m) => String(m.id || "").trim())
        .filter(Boolean)
        .filter(
          (id) =>
            !/whisper|tts|audio|guard|embed|moderation|image|dall-e|sora|realtime|transcribe|rerank|vision|reward|nemoretriever|clip|ocr|parse|translate|safety/i.test(
              id
            )
        );
      const preferred =
        provider === "nvidia"
          ? ids.find((id) => /^deepseek-ai\/deepseek-/i.test(id)) ??
            ids.find((id) => /^qwen\/qwen.*coder/i.test(id)) ??
            ids.find((id) => /^meta\/llama-3\.3-70b-instruct$/i.test(id)) ??
            ids.find((id) => /^nvidia\/llama-3\.3-nemotron-super/i.test(id)) ??
            ids.find((id) => /^qwen\/qwen/i.test(id)) ??
            ids[0] ??
            null
          : ids.find((id) => /gpt-oss-120b/i.test(id)) ??
            ids.find((id) => /qwen.*27b|qwen.*32b|70b/i.test(id)) ??
            ids.find((id) => /gpt-oss-20b|gpt-4\.1-mini|gpt-4o-mini/i.test(id)) ??
            ids[0] ??
            null;
      return { status: res.status, modelId: preferred, count: ids.length };
    }

    return { status: res.status, modelId: null, count: 0 };
  } catch {
    return { status: 0, modelId: null, count: 0 };
  }
}

async function readUpstreamErrorDetail(res: Response): Promise<string> {
  if (typeof res.json !== "function") return "";
  try {
    const json = (await res.json()) as { error?: { message?: string } | string };
    const msg =
      typeof json?.error === "string"
        ? json.error
        : typeof json?.error?.message === "string"
          ? json.error.message
          : "";
    return msg ? sanitizePersonalAiKeyErrorMessage(msg) : "";
  } catch {
    return "";
  }
}

/**
 * Tiny verification check against the allowlisted official endpoint ONLY.
 * Tries fallback models automatically if a model returns HTTP 404 (deprecated/renamed),
 * and falls back to authenticated /models discovery if all hardcoded IDs return 404.
 * Never logs or returns the raw API key.
 */
export async function testPersonalAiKey(
  provider: PersonalAiProvider,
  rawKey: string
): Promise<{ ok: true } | { ok: false; code: "invalid_key" | "quota_exceeded" | "error"; message: string }> {
  const cfg = PERSONAL_AI_PROVIDERS[provider];
  const apiKey = rawKey.trim();
  if (!apiKey || apiKey.length < 10) {
    return {
      ok: false,
      code: "invalid_key",
      message: "API key looks too short. Paste the full key from your provider dashboard.",
    };
  }

  const candidateModels = Array.from(new Set([...cfg.fastModels, ...cfg.architectModels]));
  let lastStatus = 0;
  let lastDetail = "";
  let allNotFound = true;

  try {
    for (const model of candidateModels) {
      let res: Response;
      if (cfg.isGemini) {
        res = await fetch(
          `${cfg.endpoint}/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: AbortSignal.timeout(10_000),
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: "Reply OK" }] }],
              generationConfig: {
                maxOutputTokens: 32,
                temperature: 0,
              },
            }),
          }
        );
      } else {
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        };
        if (provider === "openrouter") {
          headers["HTTP-Referer"] = "https://www.roleloop.in";
          headers["X-Title"] = "RoleLoop";
        }
        res = await fetch(cfg.endpoint, {
          method: "POST",
          headers,
          signal: AbortSignal.timeout(10_000),
          body: JSON.stringify({
            model,
            max_tokens: 16,
            temperature: 0,
            messages: [{ role: "user", content: "Reply OK" }],
          }),
        });
      }

      if (res.ok) {
        // Confirm the upstream returned a real JSON model payload (not an HTML error/proxy page).
        if (typeof res.json === "function") {
          const body = (await res.json().catch(() => null)) as {
            choices?: Array<{ message?: { content?: string } }>;
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
            error?: unknown;
          } | null;
          if (!body || body.error) {
            return {
              ok: false,
              code: "invalid_key",
              message: `${cfg.label} returned an invalid response for this API key.`,
            };
          }
          const hasChoice = Array.isArray(body.choices) && body.choices.length > 0;
          const hasCandidate = Array.isArray(body.candidates) && body.candidates.length > 0;
          if (!hasChoice && !hasCandidate) {
            return {
              ok: false,
              code: "invalid_key",
              message: `${cfg.label} did not return a valid completion for this API key.`,
            };
          }
        }
        return { ok: true };
      }

      lastStatus = res.status;
      lastDetail = await readUpstreamErrorDetail(res);

      if (res.status === 401 || res.status === 403) {
        return {
          ok: false,
          code: "invalid_key",
          message: `${cfg.label} rejected this API key (HTTP ${res.status}). Check that you copied the full active key.`,
        };
      }
      if (res.status === 429) {
        return {
          ok: false,
          code: "quota_exceeded",
          message: `${cfg.label} rate limit or quota reached (HTTP 429). Try another key or wait a minute.`,
        };
      }
      if (res.status === 400 && cfg.isGemini && !/model/i.test(lastDetail)) {
        return {
          ok: false,
          code: "invalid_key",
          message:
            lastDetail ||
            "Google Gemini rejected this API key (HTTP 400). Confirm it starts with AIza and has the Gemini API enabled.",
        };
      }
      if (res.status !== 404 && !/model/i.test(lastDetail)) {
        allNotFound = false;
        break;
      }
    }

    // Future-proof fallback: if hardcoded model IDs were retired (404), validate via /models.
    if (allNotFound && provider !== "openrouter") {
      const discovered = await discoverActiveProviderModel(provider, apiKey);
      if (discovered.status === 401 || discovered.status === 403) {
        return {
          ok: false,
          code: "invalid_key",
          message: `${cfg.label} rejected this API key (HTTP ${discovered.status}). Check that you copied the full active key.`,
        };
      }
      if (discovered.status >= 200 && discovered.status < 300 && discovered.count > 0) {
        return { ok: true };
      }
    }

    const suffix = lastDetail ? ` (${lastDetail})` : "";
    return {
      ok: false,
      code: "error",
      message: `${cfg.label} returned HTTP ${lastStatus || 502} while verifying your key${suffix}.`,
    };
  } catch (err) {
    const raw = err instanceof Error ? err.message : "Network timeout";
    return {
      ok: false,
      code: "error",
      message: `Could not reach ${cfg.label} (${sanitizePersonalAiKeyErrorMessage(raw)}).`,
    };
  }
}

/**
 * Strictly server-side resolver for plan access + student's encrypted personal key.
 * NEVER trusts client-supplied `isPro` flags.
 */
export async function resolveUserAiAccess(session: VerifiedSessionPayload): Promise<{
  isPro: boolean;
  tenantId: string;
  personalKey: { provider: PersonalAiProvider; apiKey: string; maskedHint: string } | null;
  personalKeyRing: Array<{ provider: PersonalAiProvider; apiKey: string; maskedHint: string }>;
}> {
  const dbUser =
    session.type === "student" ? await hydrateUserByIdFromPostgres(session.id) : undefined;
  const isPro = Boolean(
    dbUser ? getUserPlanStatus(dbUser).hasProAccess : session.planState === "pro"
  );
  const tenantId = resolvePersonalAiTenantId(session);
  const ringFull = await resolvePersonalAiKeyRing(tenantId).catch(() => []);
  const personalKeyRing = ringFull.map((entry) => ({
    provider: entry.provider,
    apiKey: entry.apiKey,
    maskedHint: entry.maskedHint,
  }));
  return {
    isPro,
    tenantId,
    personalKey: personalKeyRing[0] ?? null,
    personalKeyRing,
  };
}
