export interface LlmCallOptions {
  systemPrompt: string;
  userPrompt: string;
  timeoutMs?: number;
  maxTokens?: number;
  temperature?: number;
  jsonMode?: boolean;
}

function readCleanEnvKey(name: string): string | undefined {
  const raw = process.env[name];
  if (!raw) return undefined;
  const cleaned = raw.trim().replace(/^["']+|["']+$/g, "").trim();
  return cleaned || undefined;
}

/**
 * Queries Gemini (2.5 Flash -> 2.5 Flash Lite), Groq (Llama 3.3 70B -> 3.1 8B),
 * or OpenAI when API keys are configured in server env.
 * Never throws; returns null when no key is set or all providers fail.
 */
export async function callConfiguredLlm({
  systemPrompt,
  userPrompt,
  timeoutMs = 4500,
  maxTokens = 750,
  temperature = 0.45,
  jsonMode = false,
}: LlmCallOptions): Promise<string | null> {
  const geminiKey = readCleanEnvKey("GEMINI_API_KEY");
  const groqKey = readCleanEnvKey("GROQ_API_KEY");
  const openaiKey = readCleanEnvKey("OPENAI_API_KEY");
  if (!geminiKey && !groqKey && !openaiKey) return null;

  if (geminiKey) {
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
  }

  const openAiCompatibleProviders: Array<{ endpoint: string; apiKey: string; model: string }> = [];
  if (groqKey) {
    openAiCompatibleProviders.push(
      {
        endpoint: "https://api.groq.com/openai/v1/chat/completions",
        apiKey: groqKey,
        model: "llama-3.3-70b-versatile",
      },
      {
        endpoint: "https://api.groq.com/openai/v1/chat/completions",
        apiKey: groqKey,
        model: "llama-3.1-8b-instant",
      }
    );
  }
  if (openaiKey) {
    openAiCompatibleProviders.push({
      endpoint: "https://api.openai.com/v1/chat/completions",
      apiKey: openaiKey,
      model: "gpt-4o-mini",
    });
  }

  for (const provider of openAiCompatibleProviders) {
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
      if (!res.ok) continue;
      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = json.choices?.[0]?.message?.content ?? "";
      if (text.trim()) return text.trim();
    } catch {
      // Try next provider or fall back cleanly
    }
  }

  return null;
}
