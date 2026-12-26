export interface LlmCallOptions {
  systemPrompt: string;
  userPrompt: string;
  timeoutMs?: number;
  maxTokens?: number;
  temperature?: number;
  jsonMode?: boolean;
  /** "fast" routes to high-RPM 8B on Groq first; "deep" uses 70B for code/interview review. */
  tier?: "fast" | "deep";
  /** Optional deterministic cache key for non-PII reusable explanations (saves free Groq quota). */
  cacheKey?: string;
  /** Prefer Groq first when configured (ideal for free Groq tier). */
  preferGroq?: boolean;
}

const MAX_CACHE_ENTRIES = 500;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const GROQ_COOLDOWN_MS = 60_000;
const MAX_CONCURRENT_LLM_CALLS = 20;

const explanationCache = new Map<string, { value: string; expiresAt: number }>();
let groqCooldownUntil = 0;
let inFlightLlmCalls = 0;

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

export function getLlmCacheStats(): {
  size: number;
  max: number;
  groqCoolingDown: boolean;
  inFlight: number;
} {
  return {
    size: explanationCache.size,
    max: MAX_CACHE_ENTRIES,
    groqCoolingDown: Date.now() < groqCooldownUntil,
    inFlight: inFlightLlmCalls,
  };
}

export function clearLlmCache(): void {
  explanationCache.clear();
  groqCooldownUntil = 0;
  inFlightLlmCalls = 0;
}

function readCleanEnvKey(name: string): string | undefined {
  const raw = process.env[name];
  if (!raw) return undefined;
  const cleaned = raw.trim().replace(/^["']+|["']+$/g, "").trim();
  return cleaned || undefined;
}

async function tryGemini(
  geminiKey: string,
  opts: LlmCallOptions
): Promise<string | null> {
  const { systemPrompt, userPrompt, timeoutMs = 4500, maxTokens = 750, temperature = 0.45, jsonMode = false } = opts;
  const geminiModels = ["gemini-2.5-flash", "gemini-2.5-flash-lite"];
  for (const model of geminiModels) {
    try {
      const generationConfig: Record<string, unknown> = {
        temperature,
        maxOutputTokens: maxTokens,
      };
      if (jsonMode) {
        generationConfig.responseMimeType = "application/json";
      }
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
          geminiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(timeoutMs),
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }],
              },
            ],
            generationConfig,
          }),
        }
      );
      if (res.ok) {
        const json = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
        if (text.trim()) return text.trim();
      }
    } catch {
      // Try next model / provider
    }
  }
  return null;
}

async function tryOpenAiCompatible(
  provider: { endpoint: string; apiKey: string; model: string; isGroq?: boolean },
  opts: LlmCallOptions
): Promise<{ text: string | null; rateLimited: boolean }> {
  const { systemPrompt, userPrompt, timeoutMs = 4500, maxTokens = 750, temperature = 0.45, jsonMode = false } = opts;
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
    const res = await fetch(provider.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${provider.apiKey}`,
      },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify(body),
    });
    if (res.status === 429) {
      if (provider.isGroq) {
        groqCooldownUntil = Date.now() + GROQ_COOLDOWN_MS;
      }
      return { text: null, rateLimited: true };
    }
    if (!res.ok) return { text: null, rateLimited: false };
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = json.choices?.[0]?.message?.content ?? "";
    return { text: text.trim() || null, rateLimited: false };
  } catch {
    return { text: null, rateLimited: false };
  }
}

/**
 * Queries Groq (Llama 3.1 8B Instant / Llama 3.3 70B Versatile), Gemini,
 * or OpenAI when API keys are configured in server env.
 * Includes in-memory caching, 60s HTTP-429 circuit breaker, and concurrency bounds
 * so 3,000+ concurrent students degrade gracefully with zero stalls.
 */
export async function callConfiguredLlm(options: LlmCallOptions): Promise<string | null> {
  const cached = readCache(options.cacheKey);
  if (cached) return cached;

  const geminiKey = readCleanEnvKey("GEMINI_API_KEY");
  const groqKey = readCleanEnvKey("GROQ_API_KEY");
  const openaiKey = readCleanEnvKey("OPENAI_API_KEY");
  if (!geminiKey && !groqKey && !openaiKey) return null;

  if (inFlightLlmCalls >= MAX_CONCURRENT_LLM_CALLS) {
    return null;
  }

  inFlightLlmCalls += 1;
  try {
    const groqModels =
      options.tier === "fast"
        ? ["llama-3.1-8b-instant", "llama-3.3-70b-versatile"]
        : ["llama-3.3-70b-versatile", "llama-3.1-8b-instant"];

    const runGroq = async (): Promise<string | null> => {
      if (!groqKey || Date.now() < groqCooldownUntil) return null;
      for (const model of groqModels) {
        const res = await tryOpenAiCompatible(
          {
            endpoint: "https://api.groq.com/openai/v1/chat/completions",
            apiKey: groqKey,
            model,
            isGroq: true,
          },
          options
        );
        if (res.text) return res.text;
        if (res.rateLimited) break;
      }
      return null;
    };

    let answer: string | null = null;
    if (options.preferGroq && groqKey) {
      answer = await runGroq();
      if (!answer && geminiKey) answer = await tryGemini(geminiKey, options);
    } else {
      if (geminiKey) answer = await tryGemini(geminiKey, options);
      if (!answer) answer = await runGroq();
    }

    if (!answer && openaiKey) {
      const oai = await tryOpenAiCompatible(
        {
          endpoint: "https://api.openai.com/v1/chat/completions",
          apiKey: openaiKey,
          model: "gpt-4o-mini",
        },
        options
      );
      answer = oai.text;
    }

    if (answer) {
      writeCache(options.cacheKey, answer);
    }
    return answer;
  } finally {
    inFlightLlmCalls = Math.max(0, inFlightLlmCalls - 1);
  }
}
