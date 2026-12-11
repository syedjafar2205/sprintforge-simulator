export interface LlmCallOptions {
  systemPrompt: string;
  userPrompt: string;
  timeoutMs?: number;
  maxTokens?: number;
  temperature?: number;
  jsonMode?: boolean;
}

/**
 * Queries Gemini, Groq, or OpenAI if an API key is configured in server env.
 * Returns null cleanly when no key is set or the upstream request times out.
 */
export async function callConfiguredLlm({
  systemPrompt,
  userPrompt,
  timeoutMs = 8000,
  maxTokens = 750,
  temperature = 0.45,
  jsonMode = false,
}: LlmCallOptions): Promise<string | null> {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const groqKey = process.env.GROQ_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (!geminiKey && !groqKey && !openaiKey) return null;

  if (geminiKey) {
    try {
      const generationConfig: Record<string, unknown> = {
        temperature,
        maxOutputTokens: maxTokens,
      };
      if (jsonMode) {
        generationConfig.responseMimeType = "application/json";
      }
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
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
      // Fall through cleanly to next configured provider (Groq / OpenAI)
    }
  }

  const openAiCompatibleProviders: Array<{ endpoint: string; apiKey: string; model: string }> = [];
  if (groqKey) {
    openAiCompatibleProviders.push({
      endpoint: "https://api.groq.com/openai/v1/chat/completions",
      apiKey: groqKey,
      model: "llama-3.3-70b-versatile",
    });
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
      // Try next provider or let caller use built-in fallback
    }
  }

  return null;
}
