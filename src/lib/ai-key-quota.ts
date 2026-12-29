import type { PersonalAiProvider } from "./personal-ai-key";
import { loadEncryptedAuthState, saveEncryptedAuthState } from "../repositories/pg-adapter";

export type AiKeyQuotaTrackingMode = "live_headers" | "observed_daily";
export type AiKeyQuotaStatus = "healthy" | "low" | "cooldown";

export interface AiKeyQuotaSnapshot {
  remainingPct: number;
  trackingMode: AiKeyQuotaTrackingMode;
  status: AiKeyQuotaStatus;
  requestsUsedToday: number;
  tokensUsedToday: number;
  resetLabel?: string;
  detailLabel: string;
  cooldownUntil?: number;
}

interface StoredQuotaRecord {
  dayUtc: string;
  requestsUsedToday: number;
  tokensUsedToday: number;
  liveRemainingPct?: number;
  liveResetLabel?: string;
  liveDetailLabel?: string;
  liveUpdatedAt?: number;
  cooldownUntil?: number;
  cooldownResetLabel?: string;
}

const DEFAULT_COOLDOWN_MS = 60_000;
const LOW_QUOTA_THRESHOLD_PCT = 20;
const MAX_QUOTA_RECORDS = 25_000;

const quotaMemory = new Map<string, StoredQuotaRecord>();

function todayUtcKey(nowMs = Date.now()): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

function makeQuotaKey(tenantId: string, credentialId: string): string {
  return `${tenantId}:${credentialId}`;
}

function getReferenceBudget(provider: PersonalAiProvider, model?: string): {
  dailyRequests: number;
  dailyTokens?: number;
  budgetLabel: string;
} {
  if (provider === "gemini") {
    if (model && /lite/i.test(model)) {
      return { dailyRequests: 1000, budgetLabel: "1,000 req/day ref" };
    }
    return { dailyRequests: 250, budgetLabel: "250 req/day ref" };
  }
  if (provider === "groq") {
    return { dailyRequests: 1000, dailyTokens: 200_000, budgetLabel: "200K tok/day ref" };
  }
  if (provider === "deepseek") {
    return { dailyRequests: 500, budgetLabel: "500 req/day ref" };
  }
  if (provider === "nvidia") {
    return { dailyRequests: 500, budgetLabel: "500 req/day ref" };
  }
  if (provider === "openrouter") {
    return { dailyRequests: 200, budgetLabel: "200 req/day ref" };
  }
  return { dailyRequests: 500, budgetLabel: "500 req/day ref" };
}

function getOrCreateRecord(
  tenantId: string,
  credentialId: string,
  nowMs = Date.now()
): StoredQuotaRecord {
  const key = makeQuotaKey(tenantId, credentialId);
  const day = todayUtcKey(nowMs);
  const existing = quotaMemory.get(key);
  if (existing && existing.dayUtc === day) {
    return existing;
  }
  const fresh: StoredQuotaRecord = {
    dayUtc: day,
    requestsUsedToday: 0,
    tokensUsedToday: 0,
    // Keep active cooldown briefly across midnight boundary if still running
    cooldownUntil: existing?.cooldownUntil && existing.cooldownUntil > nowMs ? existing.cooldownUntil : undefined,
    cooldownResetLabel:
      existing?.cooldownUntil && existing.cooldownUntil > nowMs ? existing.cooldownResetLabel : undefined,
  };
  if (quotaMemory.size >= MAX_QUOTA_RECORDS) {
    const oldest = quotaMemory.keys().next().value;
    if (oldest !== undefined) quotaMemory.delete(oldest);
  }
  quotaMemory.set(key, fresh);
  return fresh;
}

function persistQuotaRecordAsync(tenantId: string, credentialId: string, rec: StoredQuotaRecord): void {
  if (!process.env.DATABASE_URL || process.env.VITEST) return;
  const authKey = `ai_quota:${tenantId}:${credentialId}`;
  void saveEncryptedAuthState(authKey, rec).catch(() => {
    // Non-blocking best-effort persistence
  });
}

export async function hydrateAiKeyQuotaIfMissing(tenantId: string, credentialId: string): Promise<void> {
  if (!process.env.DATABASE_URL || process.env.VITEST) return;
  const key = makeQuotaKey(tenantId, credentialId);
  if (quotaMemory.has(key)) return;
  const stored = await loadEncryptedAuthState<StoredQuotaRecord>(`ai_quota:${tenantId}:${credentialId}`).catch(
    () => null
  );
  if (stored && stored.dayUtc === todayUtcKey()) {
    quotaMemory.set(key, stored);
  }
}

function parseFiniteHeader(headers: Headers | null | undefined, name: string): number | null {
  if (!headers || typeof headers.get !== "function") return null;
  const raw = headers.get(name);
  if (!raw) return null;
  const n = Number(raw.trim());
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function parseResetDurationLabel(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined;
  const clean = raw.trim();
  if (!clean) return undefined;
  const secs = Number(clean);
  if (Number.isFinite(secs) && secs >= 0) {
    if (secs < 60) return `Resets in ${Math.max(1, Math.round(secs))}s`;
    const mins = Math.ceil(secs / 60);
    return `Resets in ${mins}m`;
  }
  if (/^\d+(?:\.\d+)?(?:ms|s|m|h|d)/i.test(clean)) {
    return `Resets in ${clean.slice(0, 16)}`;
  }
  return `Resets ${clean.slice(0, 20)}`;
}

function parseRetryAfterMs(headers: Headers | null | undefined): { ms: number; label: string } {
  if (!headers || typeof headers.get !== "function") {
    return { ms: DEFAULT_COOLDOWN_MS, label: "Resets in ~60s" };
  }
  const raw = headers.get("retry-after")?.trim();
  if (!raw) {
    return { ms: DEFAULT_COOLDOWN_MS, label: "Resets in ~60s" };
  }
  const secs = Number(raw);
  if (Number.isFinite(secs) && secs > 0) {
    const clamped = Math.min(Math.max(secs * 1000, 10_000), 15 * 60_000);
    const displaySecs = Math.round(clamped / 1000);
    return {
      ms: clamped,
      label: displaySecs >= 60 ? `Resets in ${Math.ceil(displaySecs / 60)}m` : `Resets in ${displaySecs}s`,
    };
  }
  const dateMs = Date.parse(raw);
  if (Number.isFinite(dateMs) && dateMs > Date.now()) {
    const clamped = Math.min(Math.max(dateMs - Date.now(), 10_000), 15 * 60_000);
    const displaySecs = Math.round(clamped / 1000);
    return {
      ms: clamped,
      label: displaySecs >= 60 ? `Resets in ${Math.ceil(displaySecs / 60)}m` : `Resets in ${displaySecs}s`,
    };
  }
  return { ms: DEFAULT_COOLDOWN_MS, label: "Resets in ~60s" };
}

function computeSnapshot(
  rec: StoredQuotaRecord,
  provider: PersonalAiProvider,
  model?: string,
  nowMs = Date.now()
): AiKeyQuotaSnapshot {
  if (rec.cooldownUntil && rec.cooldownUntil > nowMs) {
    const secsLeft = Math.max(1, Math.ceil((rec.cooldownUntil - nowMs) / 1000));
    return {
      remainingPct: 0,
      trackingMode: rec.liveRemainingPct !== undefined ? "live_headers" : "observed_daily",
      status: "cooldown",
      requestsUsedToday: rec.requestsUsedToday,
      tokensUsedToday: rec.tokensUsedToday,
      resetLabel: rec.cooldownResetLabel || `Resets in ${secsLeft >= 60 ? `${Math.ceil(secsLeft / 60)}m` : `${secsLeft}s`}`,
      detailLabel: "Cooling down (HTTP 429)",
      cooldownUntil: rec.cooldownUntil,
    };
  }

  // Clear expired cooldown automatically
  if (rec.cooldownUntil && rec.cooldownUntil <= nowMs) {
    rec.cooldownUntil = undefined;
    rec.cooldownResetLabel = undefined;
  }

  if (
    rec.liveRemainingPct !== undefined &&
    rec.liveUpdatedAt !== undefined &&
    nowMs - rec.liveUpdatedAt < 6 * 60 * 60 * 1000
  ) {
    const pct = Math.max(0, Math.min(100, Math.round(rec.liveRemainingPct)));
    return {
      remainingPct: pct,
      trackingMode: "live_headers",
      status: pct <= LOW_QUOTA_THRESHOLD_PCT ? "low" : "healthy",
      requestsUsedToday: rec.requestsUsedToday,
      tokensUsedToday: rec.tokensUsedToday,
      resetLabel: rec.liveResetLabel,
      detailLabel: rec.liveDetailLabel || `${pct}% live quota left`,
    };
  }

  const ref = getReferenceBudget(provider, model);
  const reqRatio = Math.max(0, 1 - rec.requestsUsedToday / ref.dailyRequests);
  const tokRatio =
    ref.dailyTokens && ref.dailyTokens > 0
      ? Math.max(0, 1 - rec.tokensUsedToday / ref.dailyTokens)
      : 1;
  const pct = Math.max(0, Math.min(100, Math.round(Math.min(reqRatio, tokRatio) * 100)));

  return {
    remainingPct: pct,
    trackingMode: "observed_daily",
    status: pct <= LOW_QUOTA_THRESHOLD_PCT ? "low" : "healthy",
    requestsUsedToday: rec.requestsUsedToday,
    tokensUsedToday: rec.tokensUsedToday,
    detailLabel: `~Est. ${pct}% left today (${ref.budgetLabel})`,
  };
}

export function getAiKeyQuotaSnapshot(params: {
  tenantId: string;
  credentialId: string;
  provider: PersonalAiProvider;
  model?: string;
  nowMs?: number;
}): AiKeyQuotaSnapshot {
  const nowMs = params.nowMs ?? Date.now();
  const rec = getOrCreateRecord(params.tenantId, params.credentialId, nowMs);
  return computeSnapshot(rec, params.provider, params.model, nowMs);
}

export function recordAiKeyHeadersQuota(params: {
  tenantId: string;
  credentialId: string;
  provider: PersonalAiProvider;
  headers?: Headers | null;
  status?: number;
  model?: string;
  nowMs?: number;
}): AiKeyQuotaSnapshot {
  const nowMs = params.nowMs ?? Date.now();
  const rec = getOrCreateRecord(params.tenantId, params.credentialId, nowMs);

  if (params.status === 429) {
    const retry = parseRetryAfterMs(params.headers);
    rec.cooldownUntil = nowMs + retry.ms;
    rec.cooldownResetLabel = retry.label;
    rec.liveRemainingPct = 0;
    rec.liveDetailLabel = "Rate limit reached (HTTP 429)";
    rec.liveResetLabel = retry.label;
    rec.liveUpdatedAt = nowMs;
    persistQuotaRecordAsync(params.tenantId, params.credentialId, rec);
    return computeSnapshot(rec, params.provider, params.model, nowMs);
  }

  const remReq = parseFiniteHeader(params.headers, "x-ratelimit-remaining-requests");
  const limReq = parseFiniteHeader(params.headers, "x-ratelimit-limit-requests");
  const remTok = parseFiniteHeader(params.headers, "x-ratelimit-remaining-tokens");
  const limTok = parseFiniteHeader(params.headers, "x-ratelimit-limit-tokens");

  const ratios: number[] = [];
  const detailParts: string[] = [];
  if (remReq !== null && limReq !== null && limReq > 0) {
    ratios.push(Math.min(1, remReq / limReq));
    detailParts.push(`${Math.round(remReq)}/${Math.round(limReq)} req`);
  }
  if (remTok !== null && limTok !== null && limTok > 0) {
    ratios.push(Math.min(1, remTok / limTok));
    detailParts.push(`${Math.round(remTok)}/${Math.round(limTok)} tok`);
  }

  if (ratios.length > 0) {
    const pct = Math.max(0, Math.min(100, Math.round(Math.min(...ratios) * 100)));
    rec.liveRemainingPct = pct;
    rec.liveUpdatedAt = nowMs;
    rec.liveDetailLabel = `Live: ${detailParts.join(" · ")} left`;
    rec.liveResetLabel =
      parseResetDurationLabel(params.headers?.get("x-ratelimit-reset-requests")) ??
      parseResetDurationLabel(params.headers?.get("x-ratelimit-reset-tokens"));
    persistQuotaRecordAsync(params.tenantId, params.credentialId, rec);
  }

  return computeSnapshot(rec, params.provider, params.model, nowMs);
}

export function recordAiKeyObservedUsage(params: {
  tenantId: string;
  credentialId: string;
  provider: PersonalAiProvider;
  model?: string;
  inputChars: number;
  outputChars: number;
  usageTokens?: number;
  headers?: Headers | null;
  nowMs?: number;
}): AiKeyQuotaSnapshot {
  const nowMs = params.nowMs ?? Date.now();
  const rec = getOrCreateRecord(params.tenantId, params.credentialId, nowMs);
  rec.requestsUsedToday += 1;
  const estimatedTokens =
    typeof params.usageTokens === "number" && Number.isFinite(params.usageTokens) && params.usageTokens > 0
      ? Math.round(params.usageTokens)
      : Math.max(1, Math.ceil((Math.max(0, params.inputChars) + Math.max(0, params.outputChars)) / 4));
  rec.tokensUsedToday += estimatedTokens;

  // Apply live headers if present on this response (Priority A overrides estimate)
  if (params.headers) {
    recordAiKeyHeadersQuota({
      tenantId: params.tenantId,
      credentialId: params.credentialId,
      provider: params.provider,
      headers: params.headers,
      model: params.model,
      nowMs,
    });
  } else {
    persistQuotaRecordAsync(params.tenantId, params.credentialId, rec);
  }

  return computeSnapshot(rec, params.provider, params.model, nowMs);
}

export function recordOpenRouterCreditsQuota(params: {
  tenantId: string;
  credentialId: string;
  limit?: number | null;
  usage?: number | null;
  limitRemaining?: number | null;
  nowMs?: number;
}): AiKeyQuotaSnapshot | null {
  const nowMs = params.nowMs ?? Date.now();
  const hasLimit = typeof params.limit === "number" && Number.isFinite(params.limit) && params.limit > 0;
  const hasRem =
    typeof params.limitRemaining === "number" && Number.isFinite(params.limitRemaining) && params.limitRemaining >= 0;
  const hasUsage = typeof params.usage === "number" && Number.isFinite(params.usage) && params.usage >= 0;

  if (!hasLimit && !hasRem) return null;
  const rec = getOrCreateRecord(params.tenantId, params.credentialId, nowMs);

  if (hasLimit && hasRem) {
    const pct = Math.max(0, Math.min(100, Math.round((params.limitRemaining! / params.limit!) * 100)));
    rec.liveRemainingPct = pct;
    rec.liveUpdatedAt = nowMs;
    rec.liveDetailLabel = `Live credit: $${params.limitRemaining!.toFixed(2)} / $${params.limit!.toFixed(2)} left`;
  } else if (hasLimit && hasUsage) {
    const left = Math.max(0, params.limit! - params.usage!);
    const pct = Math.max(0, Math.min(100, Math.round((left / params.limit!) * 100)));
    rec.liveRemainingPct = pct;
    rec.liveUpdatedAt = nowMs;
    rec.liveDetailLabel = `Live credit: $${left.toFixed(2)} / $${params.limit!.toFixed(2)} left`;
  } else {
    return null;
  }

  persistQuotaRecordAsync(params.tenantId, params.credentialId, rec);
  return computeSnapshot(rec, "openrouter", undefined, nowMs);
}

export function deleteAiKeyQuotaState(tenantId: string, credentialId: string): void {
  quotaMemory.delete(makeQuotaKey(tenantId, credentialId));
}

export function clearAiKeyQuotaStoreForTests(): void {
  quotaMemory.clear();
}
