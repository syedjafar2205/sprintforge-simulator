import { getUserPlanStatus } from "../domain/plans";
import { sanitizeText, type VerifiedSessionPayload } from "../domain/security";
import { resolveWorkflowTenantId } from "../domain/workflows/types";
import { hydrateUserByIdFromPostgres } from "../repositories/store";
import {
  deleteCredentialForTenant,
  listCredentialsForTenant,
  resolveDefaultSecretForTenantProvider,
  upsertCredentialForTenant,
} from "../repositories/workflow-store";

export type PersonalAiProvider = "groq" | "gemini" | "openrouter" | "openai";

export type AiResponseSource = "personal_key" | "cloud_pool" | "builtin";

export interface PersonalAiKeyError {
  code: "invalid_key" | "quota_exceeded" | "error";
  message: string;
}

export interface PersonalAiKeyMeta {
  configured: boolean;
  provider: PersonalAiProvider | null;
  maskedHint: string | null;
  updatedAt: string | null;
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
    fastModels: ["llama-3.1-8b-instant", "openai/gpt-oss-20b"],
    deepModels: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant"],
    architectModels: ["llama-3.3-70b-versatile", "openai/gpt-oss-120b", "openai/gpt-oss-20b"],
    docsUrl: "https://console.groq.com/keys",
  },
  gemini: {
    id: "gemini",
    label: "Google Gemini",
    keyPrefixHint: "AIza...",
    endpoint: "https://generativelanguage.googleapis.com/v1beta/models",
    fastModels: ["gemini-2.5-flash", "gemini-2.5-flash-lite"],
    deepModels: ["gemini-2.5-flash", "gemini-2.5-flash-lite"],
    architectModels: ["gemini-2.5-flash", "gemini-2.5-flash-lite"],
    isGemini: true,
    docsUrl: "https://aistudio.google.com/apikey",
  },
  openrouter: {
    id: "openrouter",
    label: "OpenRouter",
    keyPrefixHint: "sk-or-...",
    endpoint: "https://openrouter.ai/api/v1/chat/completions",
    fastModels: ["meta-llama/llama-3.3-70b-instruct:free", "google/gemma-3-27b-it:free"],
    deepModels: ["meta-llama/llama-3.3-70b-instruct:free", "google/gemma-3-27b-it:free"],
    architectModels: ["meta-llama/llama-3.3-70b-instruct:free", "google/gemma-3-27b-it:free"],
    docsUrl: "https://openrouter.ai/keys",
  },
  openai: {
    id: "openai",
    label: "OpenAI",
    keyPrefixHint: "sk-...",
    endpoint: "https://api.openai.com/v1/chat/completions",
    fastModels: ["gpt-4o-mini"],
    deepModels: ["gpt-4o-mini"],
    architectModels: ["gpt-4o-mini"],
    docsUrl: "https://platform.openai.com/api-keys",
  },
};

export const VALID_PERSONAL_AI_PROVIDERS = new Set<PersonalAiProvider>([
  "groq",
  "gemini",
  "openrouter",
  "openai",
]);

export function detectPersonalAiProvider(rawKey: string): PersonalAiProvider | null {
  const key = rawKey.trim();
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

export async function getPersonalAiKeyMeta(tenantId: string): Promise<PersonalAiKeyMeta> {
  const all = await listCredentialsForTenant(tenantId);
  const mine = all
    .filter((c) => c.provider === "personal_ai" && c.name.startsWith(PERSONAL_AI_CREDENTIAL_PREFIX))
    .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
  const active = mine[0];
  if (!active) {
    return {
      configured: false,
      provider: null,
      maskedHint: null,
      updatedAt: null,
    };
  }
  return {
    configured: true,
    provider: parseProviderFromCredentialName(active.name) ?? "groq",
    maskedHint: active.maskedHint,
    updatedAt: active.updatedAt,
  };
}

export async function resolvePersonalAiKey(
  tenantId: string
): Promise<{
  provider: PersonalAiProvider;
  apiKey: string;
  maskedHint: string;
  credentialId: string;
} | null> {
  const metaList = (await listCredentialsForTenant(tenantId))
    .filter((c) => c.provider === "personal_ai" && c.name.startsWith(PERSONAL_AI_CREDENTIAL_PREFIX))
    .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
  const active = metaList[0];
  if (!active) return null;

  const decrypted = await resolveDefaultSecretForTenantProvider(tenantId, "personal_ai");
  if (!decrypted || !decrypted.secret || decrypted.id !== active.id) {
    return null;
  }
  const provider =
    parseProviderFromCredentialName(active.name) ??
    detectPersonalAiProvider(decrypted.secret) ??
    "groq";
  return {
    provider,
    apiKey: decrypted.secret.trim(),
    maskedHint: active.maskedHint,
    credentialId: active.id,
  };
}

export async function savePersonalAiKey(params: {
  tenantId: string;
  createdBy: string;
  provider: PersonalAiProvider;
  apiKey: string;
}): Promise<PersonalAiKeyMeta> {
  const cleanKey = sanitizeText(params.apiKey.trim(), 256);
  // Replace any prior personal chat key for this tenant cleanly
  const existing = (await listCredentialsForTenant(params.tenantId)).filter(
    (c) => c.provider === "personal_ai" && c.name.startsWith(PERSONAL_AI_CREDENTIAL_PREFIX)
  );
  const stored = await upsertCredentialForTenant({
    tenantId: params.tenantId,
    createdBy: params.createdBy,
    name: buildCredentialName(params.provider),
    provider: "personal_ai",
    secretValue: cleanKey,
  });
  for (const old of existing) {
    if (old.id !== stored.id) {
      await deleteCredentialForTenant(params.tenantId, old.id);
    }
  }
  return {
    configured: true,
    provider: params.provider,
    maskedHint: stored.maskedHint,
    updatedAt: stored.updatedAt,
  };
}

export async function deletePersonalAiKey(tenantId: string): Promise<boolean> {
  const existing = (await listCredentialsForTenant(tenantId)).filter(
    (c) => c.provider === "personal_ai" && c.name.startsWith(PERSONAL_AI_CREDENTIAL_PREFIX)
  );
  if (existing.length === 0) return false;
  let removed = false;
  for (const rec of existing) {
    const ok = await deleteCredentialForTenant(tenantId, rec.id);
    if (ok) removed = true;
  }
  return removed;
}

export function sanitizePersonalAiKeyErrorMessage(raw: string): string {
  return raw
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]")
    .replace(/\b(gsk_[A-Za-z0-9_-]{8,})\b/g, "[REDACTED]")
    .replace(/\b(AIza[A-Za-z0-9_-]{8,})\b/g, "[REDACTED]")
    .replace(/\b(sk-or-(?:v1-)?[A-Za-z0-9_-]{8,})\b/g, "[REDACTED]")
    .replace(/\b(sk-[A-Za-z0-9_-]{12,})\b/g, "[REDACTED]")
    .slice(0, 180);
}

/**
 * Tiny 1-token verification check against the allowlisted official endpoint ONLY.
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

  try {
    let res: Response;
    if (cfg.isGemini) {
      const model = cfg.fastModels[0] ?? "gemini-2.5-flash";
      res = await fetch(
        `${cfg.endpoint}/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(10_000),
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: "Reply OK" }] }],
            generationConfig: {
              maxOutputTokens: 16,
              temperature: 0,
              thinkingConfig: { thinkingBudget: 0 },
            },
          }),
        }
      );
    } else {
      const model = cfg.fastModels[0] ?? "llama-3.1-8b-instant";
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
          max_tokens: 8,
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
    if (res.status === 400 && cfg.isGemini) {
      return {
        ok: false,
        code: "invalid_key",
        message: "Google Gemini rejected this API key (HTTP 400). Confirm it starts with AIza and has the Gemini API enabled.",
      };
    }
    return {
      ok: false,
      code: "error",
      message: `${cfg.label} returned HTTP ${res.status} while verifying your key.`,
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
}> {
  const dbUser =
    session.type === "student" ? await hydrateUserByIdFromPostgres(session.id) : undefined;
  const isPro = Boolean(
    dbUser ? getUserPlanStatus(dbUser).hasProAccess : session.planState === "pro"
  );
  const tenantId = resolvePersonalAiTenantId(session);
  const personal = await resolvePersonalAiKey(tenantId).catch(() => null);
  return {
    isPro,
    tenantId,
    personalKey: personal
      ? {
          provider: personal.provider,
          apiKey: personal.apiKey,
          maskedHint: personal.maskedHint,
        }
      : null,
  };
}
