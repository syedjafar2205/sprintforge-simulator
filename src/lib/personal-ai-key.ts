import crypto from "crypto";
import { getUserPlanStatus } from "../domain/plans";
import { sanitizeText, type VerifiedSessionPayload } from "../domain/security";
import { resolveWorkflowTenantId } from "../domain/workflows/types";
import { hydrateUserByIdFromPostgres, listUsers } from "../repositories/store";
import {
  deleteCredentialForTenant,
  listCredentialsForTenant,
  resolveDecryptedSecretForTenant,
  upsertCredentialForTenant,
} from "../repositories/workflow-store";
import {
  deleteAiKeyQuotaState,
  getAiKeyQuotaSnapshot,
  hydrateAiKeyQuotaIfMissing,
  recordAiKeyHeadersQuota,
  recordOpenRouterCreditsQuota,
  type AiKeyQuotaSnapshot,
} from "./ai-key-quota";
import { getCachedValue, invalidateCachePrefix, setCachedValue } from "./response-cache";

const AI_KEY_CACHE_TTL_MS = 60_000;
const AI_KEY_CACHE_MAX_ENTRIES = 25_000;

function invalidateTenantAiKeyCache(tenantId: string): void {
  invalidateCachePrefix(`ai-ring:${tenantId}:`);
  invalidateCachePrefix(`ai-meta:${tenantId}:`);
}

export type PersonalAiProvider =
  | "groq"
  | "gemini"
  | "openrouter"
  | "openai"
  | "nvidia"
  | "deepseek";

export type AiResponseSource = "personal_key" | "cloud_pool" | "builtin";

export interface PersonalAiKeyError {
  code: "invalid_key" | "quota_exceeded" | "error";
  message: string;
}

export interface PersonalAiKeyRingEntry {
  id: string;
  label: string;
  provider: PersonalAiProvider;
  maskedHint: string;
  updatedAt: string;
  isPrimary: boolean;
  quota: AiKeyQuotaSnapshot;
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
export const PERSONAL_AI_PREF_CRED_NAME = "rl:personal-ai-pref-cred";
export const MAX_PERSONAL_AI_KEYS = 10;
export const PERSONAL_AI_RING_ORDER: PersonalAiProvider[] = [
  "deepseek",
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
  deepseek: {
    id: "deepseek",
    label: "DeepSeek",
    keyPrefixHint: "sk-...",
    endpoint: "https://api.deepseek.com/chat/completions",
    fastModels: ["deepseek-flash"],
    deepModels: ["deepseek-v4-pro", "deepseek-flash"],
    architectModels: ["deepseek-v4-pro", "deepseek-flash"],
    docsUrl: "https://platform.deepseek.com/api_keys",
  },
};

export const VALID_PERSONAL_AI_PROVIDERS = new Set<PersonalAiProvider>([
  "groq",
  "gemini",
  "openrouter",
  "openai",
  "nvidia",
  "deepseek",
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

function getShortProviderTitle(provider: PersonalAiProvider): string {
  if (provider === "deepseek") return "DeepSeek";
  if (provider === "gemini") return "Gemini";
  if (provider === "nvidia") return "NVIDIA";
  if (provider === "groq") return "Groq";
  if (provider === "openrouter") return "OpenRouter";
  return "OpenAI";
}

function hashKeyFingerprint8(cleanKey: string): string {
  return crypto.createHash("sha256").update(cleanKey).digest("hex").slice(0, 8);
}

function buildCredentialName(provider: PersonalAiProvider, cleanKey?: string): string {
  if (!cleanKey) return `${PERSONAL_AI_CREDENTIAL_PREFIX}${provider}`;
  return `${PERSONAL_AI_CREDENTIAL_PREFIX}${provider}:${hashKeyFingerprint8(cleanKey)}`;
}

function parseProviderFromCredentialName(name: string): PersonalAiProvider | null {
  if (!name.startsWith(PERSONAL_AI_CREDENTIAL_PREFIX)) return null;
  const suffix = name.slice(PERSONAL_AI_CREDENTIAL_PREFIX.length).trim().toLowerCase();
  const baseProvider = suffix.split(":")[0]?.trim() ?? "";
  return isValidPersonalAiProvider(baseProvider) ? baseProvider : null;
}

export function resolvePersonalAiTenantId(session: {
  id: string;
  type: "student" | "institute" | "superadmin";
}): string {
  return resolveWorkflowTenantId({ id: session.id, userType: session.type });
}

async function readPreferredSelection(
  tenantId: string,
  existingCredentials?: Awaited<ReturnType<typeof listCredentialsForTenant>>
): Promise<{
  credentialId: string | null;
  provider: PersonalAiProvider | null;
}> {
  const all = existingCredentials ?? (await listCredentialsForTenant(tenantId));
  const prefCred = all.find(
    (c) => c.provider === "personal_ai" && c.name === PERSONAL_AI_PREF_CRED_NAME
  );
  let credentialId: string | null = null;
  if (prefCred) {
    const decrypted = await resolveDecryptedSecretForTenant(tenantId, prefCred.id).catch(() => null);
    const val = decrypted?.secret?.trim() ?? "";
    if (val) credentialId = val;
  }
  const prefProv = all.find(
    (c) => c.provider === "personal_ai" && c.name === PERSONAL_AI_PREF_NAME
  );
  let provider: PersonalAiProvider | null = null;
  if (prefProv) {
    const decrypted = await resolveDecryptedSecretForTenant(tenantId, prefProv.id).catch(() => null);
    const candidate = decrypted?.secret?.trim().toLowerCase();
    provider = isValidPersonalAiProvider(candidate) ? candidate : null;
  }
  return { credentialId, provider };
}

function assignFallbackLabels<
  T extends { id: string; provider: PersonalAiProvider; label?: string; createdAt?: string; updatedAt: string },
>(records: T[]): Array<T & { resolvedLabel: string }> {
  const oldestFirst = [...records].sort((a, b) =>
    (a.createdAt || a.updatedAt || "").localeCompare(b.createdAt || b.updatedAt || "")
  );
  const counters: Record<PersonalAiProvider, number> = {
    deepseek: 0,
    gemini: 0,
    nvidia: 0,
    groq: 0,
    openrouter: 0,
    openai: 0,
  };
  const labelsById = new Map<string, string>();
  for (const rec of oldestFirst) {
    counters[rec.provider] += 1;
    const label = rec.label?.trim() || `${getShortProviderTitle(rec.provider)} #${counters[rec.provider]}`;
    labelsById.set(rec.id, label);
  }
  return records.map((rec) => ({
    ...rec,
    resolvedLabel: labelsById.get(rec.id) || `${getShortProviderTitle(rec.provider)} #1`,
  }));
}

function orderKeyRecordsForDisplay<
  T extends { id: string; provider: PersonalAiProvider; updatedAt: string },
>(
  records: T[],
  pref: { credentialId: string | null; provider: PersonalAiProvider | null }
): T[] {
  return [...records].sort((a, b) => {
    if (pref.credentialId) {
      if (a.id === pref.credentialId && b.id !== pref.credentialId) return -1;
      if (b.id === pref.credentialId && a.id !== pref.credentialId) return 1;
    } else if (pref.provider) {
      if (a.provider === pref.provider && b.provider !== pref.provider) return -1;
      if (b.provider === pref.provider && a.provider !== pref.provider) return 1;
    }
    const ia = PERSONAL_AI_RING_ORDER.indexOf(a.provider);
    const ib = PERSONAL_AI_RING_ORDER.indexOf(b.provider);
    if (ia !== ib) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    return (b.updatedAt || "").localeCompare(a.updatedAt || "");
  });
}

function orderKeyRecordsForFailover<
  T extends { id: string; provider: PersonalAiProvider; updatedAt: string; quota: AiKeyQuotaSnapshot },
>(
  records: T[],
  pref: { credentialId: string | null; provider: PersonalAiProvider | null }
): T[] {
  const displayOrdered = orderKeyRecordsForDisplay(records, pref);
  const chosenPrimaryId = displayOrdered[0]?.id;
  return [...displayOrdered].sort((a, b) => {
    const aCooldown = a.quota.status === "cooldown";
    const bCooldown = b.quota.status === "cooldown";
    if (aCooldown !== bCooldown) return aCooldown ? 1 : -1;

    // Chosen primary stays first as long as it isn't cooling down
    if (!aCooldown && !bCooldown) {
      if (a.id === chosenPrimaryId && b.id !== chosenPrimaryId) return -1;
      if (b.id === chosenPrimaryId && a.id !== chosenPrimaryId) return 1;
    }

    // Sort remaining backups by highest remainingPct first
    if (b.quota.remainingPct !== a.quota.remainingPct) {
      return b.quota.remainingPct - a.quota.remainingPct;
    }
    const ia = PERSONAL_AI_RING_ORDER.indexOf(a.provider);
    const ib = PERSONAL_AI_RING_ORDER.indexOf(b.provider);
    if (ia !== ib) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    return (b.updatedAt || "").localeCompare(a.updatedAt || "");
  });
}

function collectDedupedKeyRecords(
  all: Awaited<ReturnType<typeof listCredentialsForTenant>>
): Array<(typeof all)[number] & { parsedProvider: PersonalAiProvider }> {
  const keyRecords = all.filter(
    (c) => c.provider === "personal_ai" && c.name.startsWith(PERSONAL_AI_CREDENTIAL_PREFIX)
  );
  // Deduplicate by exact credential `name` (fingerprint-keyed records allow multiple distinct keys per provider!)
  const byName = new Map<string, (typeof keyRecords)[number] & { parsedProvider: PersonalAiProvider }>();
  for (const rec of keyRecords) {
    const prov = parseProviderFromCredentialName(rec.name);
    if (!prov) continue;
    const prev = byName.get(rec.name);
    if (!prev || (rec.updatedAt || "").localeCompare(prev.updatedAt || "") > 0) {
      byName.set(rec.name, { ...rec, parsedProvider: prov });
    }
  }
  return Array.from(byName.values());
}

export async function getPersonalAiKeyMeta(tenantId: string): Promise<PersonalAiKeyMeta> {
  const cacheKey = `ai-meta:${tenantId}:`;
  if (!process.env.VITEST) {
    const cached = getCachedValue<PersonalAiKeyMeta>(cacheKey);
    if (cached) return cached;
  }
  const all = await listCredentialsForTenant(tenantId);
  const deduped = collectDedupedKeyRecords(all);
  if (deduped.length === 0) {
    const empty: PersonalAiKeyMeta = {
      configured: false,
      provider: null,
      maskedHint: null,
      updatedAt: null,
      keys: [],
    };
    if (!process.env.VITEST) {
      setCachedValue(cacheKey, empty, AI_KEY_CACHE_TTL_MS, { maxEntries: AI_KEY_CACHE_MAX_ENTRIES });
    }
    return empty;
  }

  await Promise.all(deduped.map((rec) => hydrateAiKeyQuotaIfMissing(tenantId, rec.id)));
  const pref = await readPreferredSelection(tenantId, all);
  const labeled = assignFallbackLabels(
    deduped.map((rec) => ({
      id: rec.id,
      provider: rec.parsedProvider,
      label: rec.label,
      maskedHint: rec.maskedHint,
      createdAt: rec.createdAt,
      updatedAt: rec.updatedAt,
      quota: getAiKeyQuotaSnapshot({
        tenantId,
        credentialId: rec.id,
        provider: rec.parsedProvider,
      }),
    }))
  );
  const ordered = orderKeyRecordsForDisplay(labeled, pref);
  const primary = ordered[0];
  const meta: PersonalAiKeyMeta = {
    configured: true,
    provider: primary.provider,
    maskedHint: primary.maskedHint,
    updatedAt: primary.updatedAt,
    keys: ordered.map((item, idx) => ({
      id: item.id,
      label: item.resolvedLabel,
      provider: item.provider,
      maskedHint: item.maskedHint,
      updatedAt: item.updatedAt,
      isPrimary: idx === 0,
      quota: item.quota,
    })),
  };
  if (!process.env.VITEST) {
    setCachedValue(cacheKey, meta, AI_KEY_CACHE_TTL_MS, { maxEntries: AI_KEY_CACHE_MAX_ENTRIES });
  }
  return meta;
}

export async function resolvePersonalAiKeyRing(
  tenantId: string
): Promise<
  Array<{
    credentialId: string;
    label: string;
    provider: PersonalAiProvider;
    apiKey: string;
    maskedHint: string;
    quota: AiKeyQuotaSnapshot;
  }>
> {
  const cacheKey = `ai-ring:${tenantId}:`;
  if (!process.env.VITEST) {
    const cached = getCachedValue<
      Array<{
        credentialId: string;
        label: string;
        provider: PersonalAiProvider;
        apiKey: string;
        maskedHint: string;
        quota: AiKeyQuotaSnapshot;
      }>
    >(cacheKey);
    if (cached) return cached;
  }
  const all = await listCredentialsForTenant(tenantId);
  const deduped = collectDedupedKeyRecords(all);
  if (deduped.length === 0) {
    if (!process.env.VITEST) {
      setCachedValue(cacheKey, [], AI_KEY_CACHE_TTL_MS, { maxEntries: AI_KEY_CACHE_MAX_ENTRIES });
    }
    return [];
  }

  await Promise.all(deduped.map((rec) => hydrateAiKeyQuotaIfMissing(tenantId, rec.id)));
  const pref = await readPreferredSelection(tenantId, all);
  const labeled = assignFallbackLabels(
    deduped.map((rec) => ({
      id: rec.id,
      provider: rec.parsedProvider,
      label: rec.label,
      maskedHint: rec.maskedHint,
      createdAt: rec.createdAt,
      updatedAt: rec.updatedAt,
      quota: getAiKeyQuotaSnapshot({
        tenantId,
        credentialId: rec.id,
        provider: rec.parsedProvider,
      }),
    }))
  );
  const ordered = orderKeyRecordsForFailover(labeled, pref);

  const ring: Array<{
    credentialId: string;
    label: string;
    provider: PersonalAiProvider;
    apiKey: string;
    maskedHint: string;
    quota: AiKeyQuotaSnapshot;
  }> = [];
  for (const entry of ordered) {
    const decrypted = await resolveDecryptedSecretForTenant(tenantId, entry.id).catch(
      () => null
    );
    const apiKey = decrypted?.secret?.trim() ?? "";
    if (!apiKey) continue;
    ring.push({
      credentialId: entry.id,
      label: entry.resolvedLabel,
      provider: entry.provider,
      apiKey,
      maskedHint: entry.maskedHint,
      quota: entry.quota,
    });
  }
  if (!process.env.VITEST) {
    setCachedValue(cacheKey, ring, AI_KEY_CACHE_TTL_MS, { maxEntries: AI_KEY_CACHE_MAX_ENTRIES });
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
  label: string;
} | null> {
  const ring = await resolvePersonalAiKeyRing(tenantId);
  return ring[0] ?? null;
}

export async function savePersonalAiKey(params: {
  tenantId: string;
  createdBy: string;
  provider: PersonalAiProvider;
  apiKey: string;
  label?: string;
  setAsPrimary?: boolean;
  testHeaders?: Headers | null;
  openRouterCredits?: { limit?: number | null; usage?: number | null; limitRemaining?: number | null } | null;
}): Promise<{ meta: PersonalAiKeyMeta; savedCredentialId: string }> {
  const cleanKey = sanitizeText(params.apiKey.trim(), 256);
  const cleanLabel = params.label ? sanitizeText(params.label.trim(), 40) : undefined;
  const targetName = buildCredentialName(params.provider, cleanKey);
  const all = await listCredentialsForTenant(params.tenantId);
  const existingKeys = collectDedupedKeyRecords(all);

  // Deduplicate ONLY if the exact same key fingerprint already exists (or exact legacy secret match)
  const sameFingerprint = all.filter(
    (c) => c.provider === "personal_ai" && c.name === targetName
  );
  if (sameFingerprint.length === 0 && existingKeys.length >= MAX_PERSONAL_AI_KEYS) {
    throw new Error(
      `You can store up to ${MAX_PERSONAL_AI_KEYS} personal API keys. Remove an unused key before adding another.`
    );
  }

  // Compute sensible default label when adding a new distinct key
  let effectiveLabel = cleanLabel;
  if (!effectiveLabel && sameFingerprint.length > 0 && sameFingerprint[0].label) {
    effectiveLabel = sameFingerprint[0].label;
  } else if (!effectiveLabel) {
    const countForProvider = existingKeys.filter((k) => k.parsedProvider === params.provider).length;
    effectiveLabel = `${getShortProviderTitle(params.provider)} #${countForProvider + 1}`;
  }

  const stored = await upsertCredentialForTenant({
    tenantId: params.tenantId,
    createdBy: params.createdBy,
    name: targetName,
    label: effectiveLabel,
    provider: "personal_ai",
    secretValue: cleanKey,
  });

  // Remove old duplicate record with exact same fingerprint cleanly
  for (const old of sameFingerprint) {
    if (old.id !== stored.id) {
      deleteAiKeyQuotaState(params.tenantId, old.id);
      await deleteCredentialForTenant(params.tenantId, old.id);
    }
  }

  // Seed live quota headers / OpenRouter credits immediately if provided from test check
  if (params.testHeaders) {
    recordAiKeyHeadersQuota({
      tenantId: params.tenantId,
      credentialId: stored.id,
      provider: params.provider,
      headers: params.testHeaders,
    });
  }
  if (params.provider === "openrouter" && params.openRouterCredits) {
    recordOpenRouterCreditsQuota({
      tenantId: params.tenantId,
      credentialId: stored.id,
      ...params.openRouterCredits,
    });
  }

  if (params.setAsPrimary) {
    await setPreferredPersonalAiCredential(params.tenantId, params.createdBy, stored.id, params.provider);
  }

  invalidateTenantAiKeyCache(params.tenantId);
  const meta = await getPersonalAiKeyMeta(params.tenantId);
  return { meta, savedCredentialId: stored.id };
}

export async function setPreferredPersonalAiCredential(
  tenantId: string,
  createdBy: string,
  credentialId: string,
  provider?: PersonalAiProvider
): Promise<PersonalAiKeyMeta> {
  const existingPrefs = (await listCredentialsForTenant(tenantId)).filter(
    (c) =>
      c.provider === "personal_ai" &&
      (c.name === PERSONAL_AI_PREF_CRED_NAME || c.name === PERSONAL_AI_PREF_NAME)
  );
  const savedCredPref = await upsertCredentialForTenant({
    tenantId,
    createdBy,
    name: PERSONAL_AI_PREF_CRED_NAME,
    provider: "personal_ai",
    secretValue: credentialId,
  });
  let savedProvPrefId: string | null = null;
  if (provider) {
    const savedProvPref = await upsertCredentialForTenant({
      tenantId,
      createdBy,
      name: PERSONAL_AI_PREF_NAME,
      provider: "personal_ai",
      secretValue: provider,
    });
    savedProvPrefId = savedProvPref.id;
  }
  for (const old of existingPrefs) {
    if (old.id !== savedCredPref.id && old.id !== savedProvPrefId) {
      await deleteCredentialForTenant(tenantId, old.id);
    }
  }
  invalidateTenantAiKeyCache(tenantId);
  return getPersonalAiKeyMeta(tenantId);
}

export async function setPreferredPersonalAiProvider(
  tenantId: string,
  createdBy: string,
  provider: PersonalAiProvider
): Promise<PersonalAiKeyMeta> {
  const all = await listCredentialsForTenant(tenantId);
  const match = collectDedupedKeyRecords(all).find((k) => k.parsedProvider === provider);
  if (match) {
    return setPreferredPersonalAiCredential(tenantId, createdBy, match.id, provider);
  }
  const existingPrefs = all.filter(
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
  invalidateTenantAiKeyCache(tenantId);
  return getPersonalAiKeyMeta(tenantId);
}

export async function deletePersonalAiKey(
  tenantId: string,
  target?: { credentialId?: string; provider?: PersonalAiProvider } | PersonalAiProvider
): Promise<boolean> {
  const credentialId = typeof target === "object" ? target?.credentialId : undefined;
  const provider = typeof target === "string" ? target : target?.provider;
  const all = await listCredentialsForTenant(tenantId);
  const existing = all.filter((c) => {
    if (c.provider !== "personal_ai") return false;
    if (credentialId) {
      return c.id === credentialId && c.name.startsWith(PERSONAL_AI_CREDENTIAL_PREFIX);
    }
    if (provider) {
      return parseProviderFromCredentialName(c.name) === provider;
    }
    return (
      c.name.startsWith(PERSONAL_AI_CREDENTIAL_PREFIX) ||
      c.name === PERSONAL_AI_PREF_NAME ||
      c.name === PERSONAL_AI_PREF_CRED_NAME
    );
  });
  if (existing.length === 0) return false;

  let removed = false;
  const removedIds = new Set<string>();
  for (const rec of existing) {
    deleteAiKeyQuotaState(tenantId, rec.id);
    const ok = await deleteCredentialForTenant(tenantId, rec.id);
    if (ok) {
      removed = true;
      removedIds.add(rec.id);
    }
  }

  // Clear preference pointers if the removed key(s) matched the active preference
  if (credentialId || provider) {
    const pref = await readPreferredSelection(tenantId);
    const shouldClearCred = Boolean(pref.credentialId && removedIds.has(pref.credentialId));
    const shouldClearProv = Boolean(provider && pref.provider === provider);
    if (shouldClearCred || shouldClearProv) {
      for (const rec of all) {
        if (rec.provider !== "personal_ai") continue;
        if (shouldClearCred && rec.name === PERSONAL_AI_PREF_CRED_NAME) {
          await deleteCredentialForTenant(tenantId, rec.id);
        }
        if (shouldClearProv && rec.name === PERSONAL_AI_PREF_NAME) {
          await deleteCredentialForTenant(tenantId, rec.id);
        }
      }
    }
  }
  if (removed) {
    invalidateTenantAiKeyCache(tenantId);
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
    .replace(/([?&]key=)[^&\s]+/gi, "$1[REDACTED]")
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
      ? await fetch(cfg.endpoint, {
          method: "GET",
          headers: { "x-goog-api-key": key },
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
        provider === "deepseek"
          ? ids.find((id) => /^deepseek-flash/i.test(id)) ??
            ids.find((id) => /^deepseek-v4-pro/i.test(id)) ??
            ids.find((id) => /^deepseek-/i.test(id)) ??
            ids[0] ??
            null
          : provider === "nvidia"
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
export async function fetchOpenRouterKeyCredits(apiKey: string): Promise<{
  limit?: number | null;
  usage?: number | null;
  limitRemaining?: number | null;
} | null> {
  try {
    const res = await fetch("https://openrouter.ai/api/v1/key", {
      method: "GET",
      headers: { Authorization: `Bearer ${apiKey.trim()}` },
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) return null;
    const json = (await res.json().catch(() => null)) as {
      data?: { limit?: number | null; usage?: number | null; limit_remaining?: number | null };
    } | null;
    if (!json?.data) return null;
    return {
      limit: json.data.limit ?? null,
      usage: json.data.usage ?? null,
      limitRemaining: json.data.limit_remaining ?? null,
    };
  } catch {
    return null;
  }
}

export async function testPersonalAiKey(
  provider: PersonalAiProvider,
  rawKey: string
): Promise<
  | {
      ok: true;
      headers?: Headers;
      openRouterCredits?: {
        limit?: number | null;
        usage?: number | null;
        limitRemaining?: number | null;
      } | null;
    }
  | { ok: false; code: "invalid_key" | "quota_exceeded" | "error"; message: string }
> {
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
          `${cfg.endpoint}/${model}:generateContent`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey,
            },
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
        const openRouterCredits =
          provider === "openrouter" ? await fetchOpenRouterKeyCredits(apiKey) : null;
        return { ok: true, headers: res.headers, openRouterCredits };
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
  personalKey: {
    credentialId: string;
    label: string;
    provider: PersonalAiProvider;
    apiKey: string;
    maskedHint: string;
    quota: AiKeyQuotaSnapshot;
  } | null;
  personalKeyRing: Array<{
    credentialId: string;
    label: string;
    provider: PersonalAiProvider;
    apiKey: string;
    maskedHint: string;
    quota: AiKeyQuotaSnapshot;
  }>;
}> {
  const tenantId = resolvePersonalAiTenantId(session);
  // Run user plan hydration & encrypted key-ring fetch in parallel (halves DB wait on every AI call!)
  const [pgUser, ringFull] = await Promise.all([
    session.type === "student" ? hydrateUserByIdFromPostgres(session.id) : Promise.resolve(undefined),
    resolvePersonalAiKeyRing(tenantId).catch(() => []),
  ]);
  const dbUser =
    pgUser ??
    (session.type === "student" && (process.env.VITEST || !process.env.DATABASE_URL)
      ? listUsers().find((u) => u.id === session.id) ?? null
      : null);
  const isPro = Boolean(
    session.type === "student"
      ? dbUser && getUserPlanStatus(dbUser).hasProAccess
      : session.planState === "pro"
  );
  const personalKeyRing = ringFull.map((entry) => ({
    credentialId: entry.credentialId,
    label: entry.label,
    provider: entry.provider,
    apiKey: entry.apiKey,
    maskedHint: entry.maskedHint,
    quota: entry.quota,
  }));
  return {
    isPro,
    tenantId,
    personalKey: personalKeyRing[0] ?? null,
    personalKeyRing,
  };
}
