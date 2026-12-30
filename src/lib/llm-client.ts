import crypto from "crypto";
import {
  recordAiKeyHeadersQuota,
  recordAiKeyObservedUsage,
  type AiKeyQuotaSnapshot,
} from "./ai-key-quota";
import {
  discoverActiveProviderModel,
  PERSONAL_AI_PROVIDERS,
  sanitizePersonalAiKeyErrorMessage,
  type AiResponseSource,
  type PersonalAiKeyError,
  type PersonalAiProvider,
} from "./personal-ai-key";

export interface LlmCallOptions {
  systemPrompt: string;
  userPrompt: string;
  timeoutMs?: number;
  /** Hard wall-clock deadline across ALL models & keys (prevents 4s x N models x M keys stalls). */
  totalBudgetMs?: number;
  maxTokens?: number;
  temperature?: number;
  jsonMode?: boolean;
  /** Disable provider thinking/reasoning tokens on fast real-time turns (e.g. DeepSeek V4.1 Flash JSON). */
  disableThinking?: boolean;
  /**
   * "fast" routes to high-RPM small model first; "deep" uses 70B/120B;
   * "architect" / "oneshot" / "code_only" use top reasoning/coding models;
   * "eco" prioritizes high-throughput efficient models to stretch tight free limits.
   */
  tier?: "fast" | "deep" | "architect" | "eco" | "oneshot" | "code_only";
  /** Optional deterministic cache key for non-PII reusable explanations (saves free Groq quota). */
  cacheKey?: string;
  /** Prefer Groq first when configured (ideal for free Groq tier). */
  preferGroq?: boolean;
  /** Optional student personal API key override (always runs Priority 1, bypasses shared cache). */
  userOverride?: {
    credentialId?: string;
    label?: string;
    provider: PersonalAiProvider;
    apiKey: string;
  };
  /** Optional ordered personal Key Ring for automatic 429/404/timeout failover (student's OWN keys only). */
  userKeyRing?: Array<{
    credentialId?: string;
    label?: string;
    provider: PersonalAiProvider;
    apiKey: string;
  }>;
  /** Optional tenantId for per-credential quota tracking. */
  tenantId?: string;
  /**
   * Whether the caller is permitted to use RoleLoop's shared server env LLM pool.
   * API routes MUST pass server-verified `hasProAccess` (or `false` for BYOK-only routes).
   */
  allowSharedCloudPool?: boolean;
  /** Optional caller abort signal (e.g. request.signal for SSE disconnects). */
  signal?: AbortSignal;
}

export interface LlmCallResult {
  text: string | null;
  aiSource: AiResponseSource;
  provider?: PersonalAiProvider;
  credentialId?: string;
  label?: string;
  model?: string;
  failoverFrom?: PersonalAiProvider;
  failoverFromLabel?: string;
  quota?: AiKeyQuotaSnapshot;
  personalKeyError?: PersonalAiKeyError;
}

const MAX_CACHE_ENTRIES = 500;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const KEY_COOLDOWN_MS = 60_000;
const MAX_CONCURRENT_LLM_CALLS = 20;

const explanationCache = new Map<string, { value: string; expiresAt: number }>();
const keyCooldowns = new Map<string, number>();
const roundRobinCursor: Record<PersonalAiProvider, number> = {
  groq: 0,
  gemini: 0,
  openrouter: 0,
  openai: 0,
  nvidia: 0,
  deepseek: 0,
};
let inFlightLlmCalls = 0;

function keyFingerprint(provider: PersonalAiProvider, apiKey: string): string {
  const hash = crypto.createHash("sha256").update(apiKey).digest("hex").slice(0, 12);
  return `${provider}:${hash}`;
}

function isKeyCoolingDown(provider: PersonalAiProvider, apiKey: string): boolean {
  const until = keyCooldowns.get(keyFingerprint(provider, apiKey)) ?? 0;
  if (until <= Date.now()) {
    if (until > 0) keyCooldowns.delete(keyFingerprint(provider, apiKey));
    return false;
  }
  return true;
}

function markKeyCooldown(provider: PersonalAiProvider, apiKey: string): void {
  keyCooldowns.set(keyFingerprint(provider, apiKey), Date.now() + KEY_COOLDOWN_MS);
}

function readCache(key?: string): string | null {
  if (!key) return null;
  const hit = explanationCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    explanationCache.delete(key);
    return null;
  }
  explanationCache.delete(key);
  explanationCache.set(key, hit);
  return hit.value;
}

function writeCache(key: string | undefined, value: string): void {
  if (!key || !value.trim()) return;
  if (explanationCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = explanationCache.keys().next().value;
    if (oldestKey !== undefined) explanationCache.delete(oldestKey);
  }
  explanationCache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

function readCleanEnvKey(name: string): string | undefined {
  const raw = process.env[name];
  if (!raw) return undefined;
  const cleaned = raw.trim().replace(/^["']+|["']+$/g, "").trim();
  return cleaned || undefined;
}

function readEnvKeyPool(pluralEnv: string, singularEnv: string): string[] {
  const collected: string[] = [];
  const seen = new Set<string>();
  const add = (val: string) => {
    const cleaned = val.trim().replace(/^["']+|["']+$/g, "").trim();
    if (cleaned && !seen.has(cleaned)) {
      seen.add(cleaned);
      collected.push(cleaned);
    }
  };
  const plural = process.env[pluralEnv];
  if (plural) {
    for (const part of plural.split(/[\s,;]+/)) {
      if (part) add(part);
    }
  }
  const single = readCleanEnvKey(singularEnv);
  if (single) add(single);
  return collected;
}

function rotatePoolKeys(provider: PersonalAiProvider, pool: string[]): string[] {
  if (pool.length <= 1) return pool;
  const start = roundRobinCursor[provider] % pool.length;
  roundRobinCursor[provider] = (start + 1) % pool.length;
  return [...pool.slice(start), ...pool.slice(0, start)];
}

export function getLlmCacheStats(): {
  size: number;
  max: number;
  groqCoolingDown: boolean;
  inFlight: number;
} {
  const groqPool = readEnvKeyPool("GROQ_API_KEYS", "GROQ_API_KEY");
  const groqCoolingDown =
    groqPool.length > 0 && groqPool.every((k) => isKeyCoolingDown("groq", k));
  return {
    size: explanationCache.size,
    max: MAX_CACHE_ENTRIES,
    groqCoolingDown,
    inFlight: inFlightLlmCalls,
  };
}

export function clearLlmCache(): void {
  explanationCache.clear();
  keyCooldowns.clear();
  roundRobinCursor.groq = 0;
  roundRobinCursor.gemini = 0;
  roundRobinCursor.openrouter = 0;
  roundRobinCursor.openai = 0;
  roundRobinCursor.nvidia = 0;
  roundRobinCursor.deepseek = 0;
  inFlightLlmCalls = 0;
}

interface ProviderAttemptResult {
  text: string | null;
  model?: string;
  status?: number;
  rateLimited: boolean;
  authError: boolean;
  errorMessage?: string;
  headers?: Headers;
  usageTokens?: number;
}

function getModelsForTier(
  providerId: PersonalAiProvider,
  tier?: "fast" | "deep" | "architect" | "eco" | "oneshot" | "code_only"
): string[] {
  const cfg = PERSONAL_AI_PROVIDERS[providerId];
  if (tier === "architect" || tier === "oneshot" || tier === "code_only") {
    return cfg.architectModels;
  }
  if (tier === "fast" || tier === "eco") return cfg.fastModels;
  return cfg.deepModels;
}

function buildAbortSignal(timeoutMs: number, external?: AbortSignal): AbortSignal {
  const timeoutSig = AbortSignal.timeout(timeoutMs);
  if (!external) return timeoutSig;
  if (typeof AbortSignal.any === "function") {
    return AbortSignal.any([timeoutSig, external]);
  }
  return external.aborted ? external : timeoutSig;
}

async function tryGemini(
  geminiKey: string,
  opts: LlmCallOptions,
  recordCooldown: boolean
): Promise<ProviderAttemptResult> {
  const {
    systemPrompt,
    userPrompt,
    timeoutMs = 4500,
    maxTokens = 750,
    temperature = 0.45,
    jsonMode = false,
  } = opts;
  const geminiModels = getModelsForTier("gemini", opts.tier);
  let lastStatus: number | undefined;
  let lastAuthError = false;
  let lastRateLimited = false;
  let lastMsg: string | undefined;

  const geminiDeadlineMs =
    typeof opts.totalBudgetMs === "number" && opts.totalBudgetMs > 0
      ? Date.now() + opts.totalBudgetMs
      : null;

  for (const model of geminiModels) {
    const remainingMs =
      geminiDeadlineMs !== null
        ? Math.min(timeoutMs, geminiDeadlineMs - Date.now())
        : timeoutMs;
    if (geminiDeadlineMs !== null && remainingMs < 350) break;
    try {
      const generationConfig: Record<string, unknown> = {
        temperature,
        maxOutputTokens: maxTokens,
      };
      if (jsonMode) {
        generationConfig.responseMimeType = "application/json";
      }
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": geminiKey,
          },
          signal: buildAbortSignal(remainingMs, opts.signal),
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: systemPrompt }],
            },
            contents: [
              {
                role: "user",
                parts: [{ text: userPrompt }],
              },
            ],
            generationConfig,
          }),
        }
      );
      lastStatus = res.status;
      if (res.status === 429) {
        lastRateLimited = true;
        if (recordCooldown) markKeyCooldown("gemini", geminiKey);
        return {
          text: null,
          model,
          status: 429,
          rateLimited: true,
          authError: false,
          headers: res.headers,
          errorMessage: "Google Gemini quota or rate limit exceeded (HTTP 429).",
        };
      }
      if (res.status === 400 || res.status === 401 || res.status === 403) {
        if (res.status === 400) {
          const errText = await res.text().catch(() => "");
          const isBadKey = /api[_ -]?key|API_KEY_INVALID|invalid.*key/i.test(errText);
          if (!isBadKey) {
            lastMsg = `Google Gemini rejected the request (HTTP 400).`;
            continue;
          }
        }
        lastAuthError = true;
        lastMsg = `Google Gemini rejected the API key (HTTP ${res.status}).`;
        break;
      }
      if (res.ok) {
        const json = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          usageMetadata?: { totalTokenCount?: number };
        };
        const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
        if (text.trim()) {
          return {
            text: text.trim(),
            model,
            status: res.status,
            rateLimited: false,
            authError: false,
            headers: res.headers,
            usageTokens: json.usageMetadata?.totalTokenCount,
          };
        }
      }
    } catch (err) {
      lastMsg = err instanceof Error ? sanitizePersonalAiKeyErrorMessage(err.message) : "Network error";
    }
  }
  return {
    text: null,
    status: lastStatus,
    rateLimited: lastRateLimited,
    authError: lastAuthError,
    errorMessage: lastMsg,
  };
}

async function tryOpenAiCompatible(
  provider: {
    providerId: PersonalAiProvider;
    endpoint: string;
    apiKey: string;
    model: string;
    extraHeaders?: Record<string, string>;
  },
  opts: LlmCallOptions,
  recordCooldown: boolean
): Promise<ProviderAttemptResult> {
  const {
    systemPrompt,
    userPrompt,
    timeoutMs = 4500,
    maxTokens = 750,
    temperature = 0.45,
    jsonMode = false,
  } = opts;
  try {
    const body: Record<string, unknown> = {
      model: provider.model,
      temperature,
      max_tokens: maxTokens,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    };
    if (jsonMode) {
      body.response_format = { type: "json_object" };
    }
    if (opts.disableThinking && provider.providerId === "deepseek") {
      body.thinking = { type: "disabled" };
    }
    const res = await fetch(provider.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${provider.apiKey}`,
        ...(provider.extraHeaders ?? {}),
      },
      signal: buildAbortSignal(timeoutMs, opts.signal),
      body: JSON.stringify(body),
    });
    if (res.status === 429) {
      if (recordCooldown) markKeyCooldown(provider.providerId, provider.apiKey);
      return {
        text: null,
        model: provider.model,
        status: 429,
        rateLimited: true,
        authError: false,
        headers: res.headers,
        errorMessage: `${PERSONAL_AI_PROVIDERS[provider.providerId].label} quota or rate limit exceeded (HTTP 429).`,
      };
    }
    if (res.status === 401 || res.status === 403) {
      return {
        text: null,
        status: res.status,
        rateLimited: false,
        authError: true,
        errorMessage: `${PERSONAL_AI_PROVIDERS[provider.providerId].label} rejected your API key (HTTP ${res.status}).`,
      };
    }
    if (!res.ok) {
      return {
        text: null,
        status: res.status,
        rateLimited: false,
        authError: false,
        errorMessage: `${PERSONAL_AI_PROVIDERS[provider.providerId].label} returned HTTP ${res.status}.`,
      };
    }
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { total_tokens?: number };
    };
    const text = json.choices?.[0]?.message?.content ?? "";
    return {
      text: text.trim() || null,
      model: provider.model,
      status: res.status,
      rateLimited: false,
      authError: false,
      headers: res.headers,
      usageTokens: json.usage?.total_tokens,
    };
  } catch (err) {
    return {
      text: null,
      rateLimited: false,
      authError: false,
      errorMessage: err instanceof Error ? sanitizePersonalAiKeyErrorMessage(err.message) : "Network error",
    };
  }
}

async function runSingleProviderWithKey(
  providerId: PersonalAiProvider,
  apiKey: string,
  opts: LlmCallOptions,
  recordCooldown: boolean
): Promise<ProviderAttemptResult> {
  const cfg = PERSONAL_AI_PROVIDERS[providerId];
  if (cfg.isGemini) {
    const res = await tryGemini(apiKey, opts, recordCooldown);
    return { ...res, model: res.model ?? cfg.architectModels[0] };
  }
  const candidateModels = [...getModelsForTier(providerId, opts.tier)];
  let discoveredOnce = false;
  let lastRes: ProviderAttemptResult = { text: null, rateLimited: false, authError: false };
  const extraHeaders =
    providerId === "openrouter"
      ? { "HTTP-Referer": "https://www.roleloop.in", "X-Title": "RoleLoop" }
      : undefined;

  const deadlineMs =
    typeof opts.totalBudgetMs === "number" && opts.totalBudgetMs > 0
      ? Date.now() + opts.totalBudgetMs
      : null;

  for (let i = 0; i < candidateModels.length; i += 1) {
    const remainingMs = deadlineMs !== null ? deadlineMs - Date.now() : opts.timeoutMs ?? 4500;
    if (deadlineMs !== null && remainingMs < 350) break;
    const perCallTimeout =
      deadlineMs !== null ? Math.min(opts.timeoutMs ?? remainingMs, remainingMs) : opts.timeoutMs;
    const model = candidateModels[i]!;
    const res = await tryOpenAiCompatible(
      {
        providerId,
        endpoint: cfg.endpoint,
        apiKey,
        model,
        extraHeaders,
      },
      perCallTimeout !== undefined ? { ...opts, timeoutMs: perCallTimeout } : opts,
      recordCooldown
    );
    if (res.text) return { ...res, model };
    lastRes = res;
    if (res.rateLimited || res.authError) break;
    if (
      res.status === 404 &&
      i === candidateModels.length - 1 &&
      !discoveredOnce &&
      providerId !== "openrouter"
    ) {
      discoveredOnce = true;
      const found = await discoverActiveProviderModel(providerId, apiKey);
      if (found.modelId && !candidateModels.includes(found.modelId)) {
        candidateModels.push(found.modelId);
      }
    }
  }
  return lastRes;
}

async function runSharedPoolProvider(
  providerId: PersonalAiProvider,
  keys: string[],
  opts: LlmCallOptions
): Promise<{ text: string; model?: string } | null> {
  const rotated = rotatePoolKeys(providerId, keys);
  for (const key of rotated) {
    if (isKeyCoolingDown(providerId, key)) continue;
    const res = await runSingleProviderWithKey(providerId, key, opts, true);
    if (res.text) return { text: res.text, model: res.model };
  }
  return null;
}

/**
 * Full routing-aware LLM caller:
 *  1) Priority 1 — Student's own encrypted personal API key (Free & Pro; bypasses shared cache).
 *  2) Priority 2 — RoleLoop shared multi-key cloud pool (PRO ONLY when `allowSharedCloudPool !== false`).
 *  3) Priority 3 — Graceful built-in fallback (`text: null, aiSource: "builtin"`).
 */
export async function callConfiguredLlmDetailed(
  options: LlmCallOptions
): Promise<LlmCallResult> {
  const allowPool = options.allowSharedCloudPool === true;
  let personalKeyError: PersonalAiKeyError | undefined;

  // Priority 1: Student's own saved personal API key(s) (never reads/writes shared cache).
  const singleOrRing: Array<{
    credentialId?: string;
    label?: string;
    provider: PersonalAiProvider;
    apiKey: string;
  }> = [];
  if (options.userKeyRing && options.userKeyRing.length > 0) {
    for (const entry of options.userKeyRing) {
      if (entry.apiKey?.trim()) {
        singleOrRing.push({ ...entry, apiKey: entry.apiKey.trim() });
      }
    }
  } else if (options.userOverride?.apiKey?.trim()) {
    singleOrRing.push({
      ...options.userOverride,
      apiKey: options.userOverride.apiKey.trim(),
    });
  }

  const overallDeadlineMs =
    typeof options.totalBudgetMs === "number" && options.totalBudgetMs > 0
      ? Date.now() + options.totalBudgetMs
      : null;

  if (singleOrRing.length > 0) {
    let firstFailedProvider: PersonalAiProvider | undefined;
    let firstFailedLabel: string | undefined;
    let lastFailed = singleOrRing[0];
    let lastQuota: AiKeyQuotaSnapshot | undefined;

    for (const entry of singleOrRing) {
      const remainingBudget =
        overallDeadlineMs !== null ? overallDeadlineMs - Date.now() : null;
      if (remainingBudget !== null && remainingBudget < 350) break;
      const { provider, apiKey, credentialId, label } = entry;
      if (singleOrRing.length > 1 && isKeyCoolingDown(provider, apiKey)) {
        continue;
      }
      const attemptOpts =
        remainingBudget !== null
          ? {
              ...options,
              totalBudgetMs: remainingBudget,
              timeoutMs: Math.min(options.timeoutMs ?? remainingBudget, remainingBudget),
            }
          : options;
      const res = await runSingleProviderWithKey(provider, apiKey, attemptOpts, true);
      if (res.text) {
        const quota =
          options.tenantId && credentialId
            ? recordAiKeyObservedUsage({
                tenantId: options.tenantId,
                credentialId,
                provider,
                model: res.model,
                inputChars: options.systemPrompt.length + options.userPrompt.length,
                outputChars: res.text.length,
                usageTokens: res.usageTokens,
                headers: res.headers,
              })
            : undefined;
        return {
          text: res.text,
          aiSource: "personal_key",
          provider,
          credentialId,
          label,
          model: res.model,
          ...(firstFailedProvider && firstFailedLabel !== label
            ? { failoverFrom: firstFailedProvider, failoverFromLabel: firstFailedLabel }
            : {}),
          quota,
        };
      }
      if (options.tenantId && credentialId && res.rateLimited) {
        lastQuota = recordAiKeyHeadersQuota({
          tenantId: options.tenantId,
          credentialId,
          provider,
          headers: res.headers,
          status: 429,
          model: res.model,
        });
      }
      lastFailed = entry;
      if (!firstFailedProvider) {
        firstFailedProvider = provider;
        firstFailedLabel = label || PERSONAL_AI_PROVIDERS[provider].label;
      }
      personalKeyError = res.authError
        ? {
            code: "invalid_key",
            message:
              res.errorMessage ||
              `${PERSONAL_AI_PROVIDERS[provider].label} rejected your personal API key.`,
          }
        : res.rateLimited
          ? {
              code: "quota_exceeded",
              message:
                res.errorMessage ||
                `${PERSONAL_AI_PROVIDERS[provider].label} rate limit reached on your personal API key.`,
            }
          : {
              code: "error",
              message:
                res.errorMessage ||
                `Could not reach ${PERSONAL_AI_PROVIDERS[provider].label} with your personal API key.`,
            };
    }

    // Free students must NEVER fall through to RoleLoop's shared cloud pool.
    if (!allowPool) {
      return {
        text: null,
        aiSource: "builtin",
        provider: lastFailed.provider,
        credentialId: lastFailed.credentialId,
        label: lastFailed.label,
        quota: lastQuota,
        personalKeyError,
      };
    }
  }

  // Strict server-side plan gate: do not touch shared server env keys when disallowed.
  if (!allowPool) {
    return {
      text: null,
      aiSource: "builtin",
      personalKeyError,
    };
  }

  // Priority 2: Shared LRU cache + rotated multi-key cloud pool (Pro only).
  const cached = readCache(options.cacheKey);
  if (cached) {
    return {
      text: cached,
      aiSource: "cloud_pool",
      personalKeyError,
    };
  }

  const groqPool = readEnvKeyPool("GROQ_API_KEYS", "GROQ_API_KEY");
  const geminiPool = readEnvKeyPool("GEMINI_API_KEYS", "GEMINI_API_KEY");
  const openrouterPool = readEnvKeyPool("OPENROUTER_API_KEYS", "OPENROUTER_API_KEY");
  const openaiPool = readEnvKeyPool("OPENAI_API_KEYS", "OPENAI_API_KEY");

  if (
    groqPool.length === 0 &&
    geminiPool.length === 0 &&
    openrouterPool.length === 0 &&
    openaiPool.length === 0
  ) {
    return {
      text: null,
      aiSource: "builtin",
      personalKeyError,
    };
  }

  if (inFlightLlmCalls >= MAX_CONCURRENT_LLM_CALLS) {
    return {
      text: null,
      aiSource: "builtin",
      personalKeyError,
    };
  }

  inFlightLlmCalls += 1;
  try {
    const order: Array<[PersonalAiProvider, string[]]> =
      options.preferGroq && options.tier !== "architect"
        ? [
            ["groq", groqPool],
            ["gemini", geminiPool],
            ["openrouter", openrouterPool],
            ["openai", openaiPool],
          ]
        : [
            ["gemini", geminiPool],
            ["groq", groqPool],
            ["openrouter", openrouterPool],
            ["openai", openaiPool],
          ];

    for (const [providerId, pool] of order) {
      if (pool.length === 0) continue;
      const answer = await runSharedPoolProvider(providerId, pool, options);
      if (answer) {
        writeCache(options.cacheKey, answer.text);
        return {
          text: answer.text,
          aiSource: "cloud_pool",
          provider: providerId,
          model: answer.model,
          personalKeyError,
        };
      }
    }

    return {
      text: null,
      aiSource: "builtin",
      personalKeyError,
    };
  } finally {
    inFlightLlmCalls = Math.max(0, inFlightLlmCalls - 1);
  }
}

/**
 * Backwards-compatible wrapper returning only the response text or `null`.
 */
export async function callConfiguredLlm(options: LlmCallOptions): Promise<string | null> {
  const result = await callConfiguredLlmDetailed(options);
  return result.text;
}

const MAX_SSE_RESPONSE_CHARS = 200_000;
const MAX_KEY_RING_WALL_CLOCK_MS = 60_000;

async function consumeSseStream(
  res: Response,
  extractDelta: (json: unknown) => { text: string; usageTokens?: number },
  onDelta: (chunk: string) => void
): Promise<{ text: string; usageTokens?: number }> {
  const body = res.body;
  if (!body) return { text: "" };
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let fullText = "";
  let usageTokens: number | undefined;

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const payload = trimmed.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        try {
          const parsed = JSON.parse(payload) as unknown;
          const extracted = extractDelta(parsed);
          if (typeof extracted.usageTokens === "number" && extracted.usageTokens > 0) {
            usageTokens = extracted.usageTokens;
          }
          if (extracted.text) {
            const remaining = MAX_SSE_RESPONSE_CHARS - fullText.length;
            if (remaining <= 0) {
              void reader.cancel().catch(() => {});
              return { text: fullText, usageTokens };
            }
            const safeChunk =
              extracted.text.length > remaining
                ? extracted.text.slice(0, remaining)
                : extracted.text;
            fullText += safeChunk;
            onDelta(safeChunk);
            if (fullText.length >= MAX_SSE_RESPONSE_CHARS) {
              void reader.cancel().catch(() => {});
              return { text: fullText, usageTokens };
            }
          }
        } catch {
          // Skip partial/keepalive frames
        }
      }
    }
    if (buffer.trim().startsWith("data:")) {
      const payload = buffer.trim().slice(5).trim();
      if (payload && payload !== "[DONE]") {
        try {
          const parsed = JSON.parse(payload) as unknown;
          const extracted = extractDelta(parsed);
          if (typeof extracted.usageTokens === "number" && extracted.usageTokens > 0) {
            usageTokens = extracted.usageTokens;
          }
          if (extracted.text) {
            fullText += extracted.text;
            onDelta(extracted.text);
          }
        } catch {
          // Ignore trailing partial frame
        }
      }
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // ignore
    }
  }
  return { text: fullText, usageTokens };
}

async function tryStreamSingleProviderWithKey(
  providerId: PersonalAiProvider,
  apiKey: string,
  opts: LlmCallOptions,
  recordCooldown: boolean,
  onDelta: (chunk: string) => void
): Promise<ProviderAttemptResult> {
  const cfg = PERSONAL_AI_PROVIDERS[providerId];
  const timeoutMs = opts.timeoutMs ?? (opts.tier === "architect" ? 55_000 : 12_000);
  const maxTokens = opts.maxTokens ?? (opts.tier === "architect" ? 6000 : 750);
  const temperature = opts.temperature ?? (opts.tier === "architect" ? 0.15 : 0.45);
  const candidateModels = [...getModelsForTier(providerId, opts.tier)];
  let discoveredOnce = false;
  let lastRes: ProviderAttemptResult = { text: null, rateLimited: false, authError: false };

  for (let i = 0; i < candidateModels.length; i++) {
    const model = candidateModels[i];
    if (opts.signal?.aborted) break;
    try {
      let res: Response;
      if (cfg.isGemini) {
        const generationConfig: Record<string, unknown> = {
          temperature,
          maxOutputTokens: maxTokens,
        };
        if (opts.jsonMode) {
          generationConfig.responseMimeType = "application/json";
        }
        res = await fetch(
          `${cfg.endpoint}/${model}:streamGenerateContent?alt=sse`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey,
            },
            signal: buildAbortSignal(timeoutMs, opts.signal),
            body: JSON.stringify({
              systemInstruction: {
                parts: [{ text: opts.systemPrompt }],
              },
              contents: [
                {
                  role: "user",
                  parts: [{ text: opts.userPrompt }],
                },
              ],
              generationConfig,
            }),
          }
        );
      } else {
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        };
        if (providerId === "openrouter") {
          headers["HTTP-Referer"] = "https://www.roleloop.in";
          headers["X-Title"] = "RoleLoop";
        }
        const buildPayload = (tokens: number) => {
          const payload: Record<string, unknown> = {
            model,
            temperature,
            max_tokens: tokens,
            stream: true,
            messages: [
              { role: "system", content: opts.systemPrompt },
              { role: "user", content: opts.userPrompt },
            ],
          };
          // Never force response_format JSON for Markdown architect mode (prevents OpenRouter :free 400s)
          if (opts.jsonMode && opts.tier !== "architect") {
            payload.response_format = { type: "json_object" };
          }
          return payload;
        };
        res = await fetch(cfg.endpoint, {
          method: "POST",
          headers,
          signal: buildAbortSignal(timeoutMs, opts.signal),
          body: JSON.stringify(buildPayload(maxTokens)),
        });
        // Retry cleanly at 3600 tokens if a provider caps max_tokens lower than 6000
        if (res.status === 400 && maxTokens > 3600) {
          res = await fetch(cfg.endpoint, {
            method: "POST",
            headers,
            signal: buildAbortSignal(timeoutMs, opts.signal),
            body: JSON.stringify(buildPayload(3600)),
          });
        }
      }

      if (res.status === 429) {
        if (recordCooldown) markKeyCooldown(providerId, apiKey);
        return {
          text: null,
          model,
          status: 429,
          rateLimited: true,
          authError: false,
          headers: res.headers,
          errorMessage: `${cfg.label} quota or rate limit exceeded (HTTP 429).`,
        };
      }
      if (res.status === 401 || res.status === 403 || (cfg.isGemini && res.status === 400)) {
        return {
          text: null,
          model,
          status: res.status,
          rateLimited: false,
          authError: true,
          headers: res.headers,
          errorMessage: `${cfg.label} rejected your API key (HTTP ${res.status}).`,
        };
      }
      if (res.ok) {
        const contentType = res.headers?.get?.("content-type") ?? "";
        if (res.body && !contentType.includes("application/json")) {
          const streamed = await consumeSseStream(
            res,
            cfg.isGemini
              ? (json) => {
                  const g = json as {
                    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
                    usageMetadata?: { totalTokenCount?: number };
                  };
                  return {
                    text: g.candidates?.[0]?.content?.parts?.[0]?.text ?? "",
                    usageTokens: g.usageMetadata?.totalTokenCount,
                  };
                }
              : (json) => {
                  const o = json as {
                    choices?: Array<{ delta?: { content?: string }; message?: { content?: string } }>;
                    usage?: { total_tokens?: number };
                  };
                  return {
                    text: o.choices?.[0]?.delta?.content ?? o.choices?.[0]?.message?.content ?? "",
                    usageTokens: o.usage?.total_tokens,
                  };
                },
            onDelta
          );
          if (streamed.text.trim()) {
            return {
              text: streamed.text.trim(),
              model,
              status: res.status,
              rateLimited: false,
              authError: false,
              headers: res.headers,
              usageTokens: streamed.usageTokens,
            };
          }
        } else if (typeof res.json === "function") {
          // Graceful non-streaming JSON response (or mocked test Response)
          const json = (await res.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
            usage?: { total_tokens?: number };
            usageMetadata?: { totalTokenCount?: number };
          };
          const text = cfg.isGemini
            ? json.candidates?.[0]?.content?.parts?.[0]?.text ?? ""
            : json.choices?.[0]?.message?.content ?? "";
          if (text.trim()) {
            onDelta(text);
            return {
              text: text.trim(),
              model,
              status: res.status,
              rateLimited: false,
              authError: false,
              headers: res.headers,
              usageTokens: cfg.isGemini
                ? json.usageMetadata?.totalTokenCount
                : json.usage?.total_tokens,
            };
          }
        }
      }
      lastRes = {
        text: null,
        model,
        status: res.status,
        rateLimited: false,
        authError: false,
        errorMessage: `${cfg.label} returned HTTP ${res.status}.`,
      };
      // If all static models hit HTTP 404 (provider deprecated IDs), auto-discover an active model once.
      if (
        res.status === 404 &&
        i === candidateModels.length - 1 &&
        !discoveredOnce &&
        providerId !== "openrouter"
      ) {
        discoveredOnce = true;
        const found = await discoverActiveProviderModel(providerId, apiKey);
        if (found.modelId && !candidateModels.includes(found.modelId)) {
          candidateModels.push(found.modelId);
        }
      }
    } catch (err) {
      if (opts.signal?.aborted) break;
      lastRes = {
        text: null,
        model,
        rateLimited: false,
        authError: false,
        errorMessage: err instanceof Error ? sanitizePersonalAiKeyErrorMessage(err.message) : "Network error",
      };
    }
  }

  return lastRes;
}

/**
 * Native SSE token-streaming LLM caller with automatic non-streaming fallback.
 * Priority 1: Student's own BYOK personal key (Free & Pro; bypasses shared cache).
 * Priority 2: Pro-only shared multi-key cloud pool (prioritizes Gemini 2.5 Flash -> Groq 70B in architect mode).
 * Priority 3: Built-in deterministic fallback (`text: null, aiSource: "builtin"`).
 */
export async function streamConfiguredLlmDetailed(
  options: LlmCallOptions,
  callbacks: {
    onDelta: (chunk: string) => void;
    onFailover?: (info: {
      from: PersonalAiProvider;
      to: PersonalAiProvider;
      fromLabel?: string;
      toLabel?: string;
      fromCredentialId?: string;
      toCredentialId?: string;
      reason: string;
    }) => void;
  }
): Promise<LlmCallResult> {
  const allowPool = options.allowSharedCloudPool === true;
  const isArchitectStyle =
    options.tier === "architect" ||
    options.tier === "oneshot" ||
    options.tier === "code_only" ||
    options.tier === "eco";
  const effectiveOpts: LlmCallOptions = {
    ...options,
    jsonMode: isArchitectStyle ? false : options.jsonMode,
    timeoutMs:
      options.timeoutMs ??
      (options.tier === "architect"
        ? 55_000
        : options.tier === "oneshot"
          ? 50_000
          : options.tier === "code_only"
            ? 35_000
            : options.tier === "eco"
              ? 25_000
              : 10_000),
    maxTokens:
      options.maxTokens ??
      (options.tier === "architect"
        ? 6000
        : options.tier === "oneshot"
          ? 4200
          : options.tier === "code_only"
            ? 2200
            : options.tier === "eco"
              ? 1400
              : 750),
    temperature:
      options.temperature ??
      (options.tier === "code_only"
        ? 0.1
        : isArchitectStyle
          ? 0.15
          : 0.45),
  };

  let personalKeyError: PersonalAiKeyError | undefined;
  let emittedAny = false;
  const safeOnDelta = (chunk: string) => {
    if (chunk) {
      emittedAny = true;
      callbacks.onDelta(chunk);
    }
  };

  // Priority 1: Student's own Key Ring (with automatic 429/404/timeout failover across ALL THEIR keys — same or different provider!)
  const personalRing: Array<{
    credentialId?: string;
    label?: string;
    provider: PersonalAiProvider;
    apiKey: string;
  }> = [];
  if (effectiveOpts.userKeyRing && effectiveOpts.userKeyRing.length > 0) {
    for (const entry of effectiveOpts.userKeyRing) {
      if (entry.apiKey?.trim()) {
        personalRing.push({
          credentialId: entry.credentialId,
          label: entry.label,
          provider: entry.provider,
          apiKey: entry.apiKey.trim(),
        });
      }
    }
  } else if (effectiveOpts.userOverride?.apiKey?.trim()) {
    personalRing.push({
      credentialId: effectiveOpts.userOverride.credentialId,
      label: effectiveOpts.userOverride.label,
      provider: effectiveOpts.userOverride.provider,
      apiKey: effectiveOpts.userOverride.apiKey.trim(),
    });
  }

  if (personalRing.length > 0) {
    let firstFailedProvider: PersonalAiProvider | undefined;
    let firstFailedLabel: string | undefined;
    let firstFailedCredId: string | undefined;
    let lastFailedEntry = personalRing[0];
    let lastQuota: AiKeyQuotaSnapshot | undefined;

    const ringDeadlineMs = Date.now() + MAX_KEY_RING_WALL_CLOCK_MS;
    for (let idx = 0; idx < personalRing.length; idx++) {
      const entry = personalRing[idx];
      const { provider, apiKey, credentialId, label } = entry;
      if (effectiveOpts.signal?.aborted) break;
      if (idx > 0 && Date.now() >= ringDeadlineMs) break;

      if (idx > 0 && firstFailedProvider) {
        callbacks.onFailover?.({
          from: firstFailedProvider,
          to: provider,
          fromLabel: firstFailedLabel,
          toLabel: label || PERSONAL_AI_PROVIDERS[provider].label,
          fromCredentialId: firstFailedCredId,
          toCredentialId: credentialId,
          reason: personalKeyError?.message || "Primary key unavailable",
        });
      }

      const streamed = await tryStreamSingleProviderWithKey(
        provider,
        apiKey,
        effectiveOpts,
        false,
        safeOnDelta
      );
      if (streamed.text) {
        const quota =
          effectiveOpts.tenantId && credentialId
            ? recordAiKeyObservedUsage({
                tenantId: effectiveOpts.tenantId,
                credentialId,
                provider,
                model: streamed.model,
                inputChars: effectiveOpts.systemPrompt.length + effectiveOpts.userPrompt.length,
                outputChars: streamed.text.length,
                usageTokens: streamed.usageTokens,
                headers: streamed.headers,
              })
            : undefined;
        const failedOver =
          Boolean(firstFailedProvider) &&
          (firstFailedCredId ? firstFailedCredId !== credentialId : firstFailedProvider !== provider);
        return {
          text: streamed.text,
          aiSource: "personal_key",
          provider,
          credentialId,
          label,
          model: streamed.model,
          ...(failedOver
            ? { failoverFrom: firstFailedProvider, failoverFromLabel: firstFailedLabel }
            : {}),
          quota,
        };
      }

      // Automatic non-streaming fallback only if nothing was streamed yet & key wasn't rejected/rate-limited
      if (
        !emittedAny &&
        !streamed.authError &&
        !streamed.rateLimited &&
        !effectiveOpts.signal?.aborted
      ) {
        const nonStream = await runSingleProviderWithKey(provider, apiKey, effectiveOpts, false);
        if (nonStream.text) {
          safeOnDelta(nonStream.text);
          const quota =
            effectiveOpts.tenantId && credentialId
              ? recordAiKeyObservedUsage({
                  tenantId: effectiveOpts.tenantId,
                  credentialId,
                  provider,
                  model: nonStream.model,
                  inputChars: effectiveOpts.systemPrompt.length + effectiveOpts.userPrompt.length,
                  outputChars: nonStream.text.length,
                  usageTokens: nonStream.usageTokens,
                  headers: nonStream.headers,
                })
              : undefined;
          const failedOver =
            Boolean(firstFailedProvider) &&
            (firstFailedCredId ? firstFailedCredId !== credentialId : firstFailedProvider !== provider);
          return {
            text: nonStream.text,
            aiSource: "personal_key",
            provider,
            credentialId,
            label,
            model: nonStream.model,
            ...(failedOver
              ? { failoverFrom: firstFailedProvider, failoverFromLabel: firstFailedLabel }
              : {}),
            quota,
          };
        }
      }

      // Record instant 429 cooldown for exact credentialId
      if (effectiveOpts.tenantId && credentialId && streamed.rateLimited) {
        lastQuota = recordAiKeyHeadersQuota({
          tenantId: effectiveOpts.tenantId,
          credentialId,
          provider,
          headers: streamed.headers,
          status: 429,
          model: streamed.model,
        });
      }

      lastFailedEntry = entry;
      if (!firstFailedProvider) {
        firstFailedProvider = provider;
        firstFailedLabel = label || PERSONAL_AI_PROVIDERS[provider].label;
        firstFailedCredId = credentialId;
      }
      personalKeyError = streamed.authError
        ? {
            code: "invalid_key",
            message:
              streamed.errorMessage ||
              `${PERSONAL_AI_PROVIDERS[provider].label} rejected your personal API key.`,
          }
        : streamed.rateLimited
          ? {
              code: "quota_exceeded",
              message:
                streamed.errorMessage ||
                `${PERSONAL_AI_PROVIDERS[provider].label} rate limit reached on your personal API key.`,
            }
          : {
              code: "error",
              message:
                streamed.errorMessage ||
                `Could not reach ${PERSONAL_AI_PROVIDERS[provider].label} with your personal API key.`,
            };

      // Only fail over before any tokens have been emitted to the user.
      if (emittedAny) break;
    }

    if (!allowPool) {
      return {
        text: null,
        aiSource: "builtin",
        provider: lastFailedEntry.provider,
        credentialId: lastFailedEntry.credentialId,
        label: lastFailedEntry.label,
        quota: lastQuota,
        personalKeyError,
      };
    }
  }

  if (!allowPool) {
    return {
      text: null,
      aiSource: "builtin",
      personalKeyError,
    };
  }

  // Priority 2: Shared cloud pool (Pro only)
  const groqPool = readEnvKeyPool("GROQ_API_KEYS", "GROQ_API_KEY");
  const geminiPool = readEnvKeyPool("GEMINI_API_KEYS", "GEMINI_API_KEY");
  const openrouterPool = readEnvKeyPool("OPENROUTER_API_KEYS", "OPENROUTER_API_KEY");
  const openaiPool = readEnvKeyPool("OPENAI_API_KEYS", "OPENAI_API_KEY");

  if (
    groqPool.length === 0 &&
    geminiPool.length === 0 &&
    openrouterPool.length === 0 &&
    openaiPool.length === 0
  ) {
    return { text: null, aiSource: "builtin", personalKeyError };
  }

  if (inFlightLlmCalls >= MAX_CONCURRENT_LLM_CALLS) {
    return { text: null, aiSource: "builtin", personalKeyError };
  }

  inFlightLlmCalls += 1;
  try {
    const order: Array<[PersonalAiProvider, string[]]> =
      effectiveOpts.tier === "architect" || !effectiveOpts.preferGroq
        ? [
            ["gemini", geminiPool],
            ["groq", groqPool],
            ["openrouter", openrouterPool],
            ["openai", openaiPool],
          ]
        : [
            ["groq", groqPool],
            ["gemini", geminiPool],
            ["openrouter", openrouterPool],
            ["openai", openaiPool],
          ];

    for (const [providerId, pool] of order) {
      if (pool.length === 0 || effectiveOpts.signal?.aborted) continue;
      const rotated = rotatePoolKeys(providerId, pool);
      for (const key of rotated) {
        if (isKeyCoolingDown(providerId, key) || effectiveOpts.signal?.aborted) continue;
        const streamed = await tryStreamSingleProviderWithKey(
          providerId,
          key,
          effectiveOpts,
          true,
          safeOnDelta
        );
        if (streamed.text) {
          return {
            text: streamed.text,
            aiSource: "cloud_pool",
            provider: providerId,
            model: streamed.model,
            personalKeyError,
          };
        }
        if (emittedAny) break;
      }
      if (emittedAny) break;
    }

    // Final non-streaming fallback if no stream chunks emitted
    if (!emittedAny && !effectiveOpts.signal?.aborted) {
      const nonStream = await callConfiguredLlmDetailed({
        ...effectiveOpts,
        userOverride: undefined,
      userKeyRing: undefined,
      });
      if (nonStream.text) {
        safeOnDelta(nonStream.text);
        return { ...nonStream, personalKeyError };
      }
    }

    return { text: null, aiSource: "builtin", personalKeyError };
  } finally {
    inFlightLlmCalls = Math.max(0, inFlightLlmCalls - 1);
  }
}
