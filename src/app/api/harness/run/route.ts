import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  buildDshWorkerHeaders,
  getDshWorkerConfig,
  requireHarnessSession,
} from "../../../../lib/dsh-worker-proxy";

export const dynamic = "force-dynamic";

const ALLOWED_DIRECT_MODELS = new Set(["deepseek-flash", "deepseek-v4-pro"]);
const DEEPSEEK_API_ENDPOINT = "https://api.deepseek.com/chat/completions";

function encodeSse(event: string, data: Record<string, unknown>): Uint8Array {
  return new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function buildSystemPrompt(context: "studio" | "interview", planMode: boolean): string {
  const base = [
    "You are RoleLoop's Glass Box AI Coach for students.",
    "Always structure your response clearly with these sections:",
    "1. Overview — plain-English explanation of the plan and why each choice matters.",
    "2. Clean Code / Solution — minimal, production-ready, well-named code with brief comments only where logic is non-obvious.",
    "3. How to Verify & Key Takeaways — concrete test cases / edge cases plus 2–3 concepts the student should remember.",
  ];
  if (context === "interview") {
    base.push(
      "Focus on technical interview coaching: score the student's answer out of 10 (Clarity, Depth, Edge Cases), point out missing concepts, and write a crisp stronger model answer."
    );
  } else {
    base.push(
      "Focus on clean agent/system design, safe error handling, validation, and easy-to-follow architecture."
    );
  }
  if (planMode) {
    base.push("Start with a concise numbered Step-by-Step Plan before the Overview.");
  }
  return base.join(" ");
}

function friendlyDeepSeekError(status: number, bodyText: string): string {
  if (status === 401) {
    return "Invalid DeepSeek API key. Double-check your key from platform.deepseek.com/api_keys.";
  }
  if (status === 402) {
    return "Your DeepSeek API account has insufficient balance. Top up credits on platform.deepseek.com.";
  }
  if (status === 429) {
    return "DeepSeek API rate limit reached. Wait a moment and try again.";
  }
  try {
    const parsed = JSON.parse(bodyText) as { error?: { message?: string } };
    if (parsed.error?.message) return parsed.error.message;
  } catch {
    // ignore non-JSON body
  }
  return `DeepSeek API returned HTTP ${status}`;
}

async function runDirectByokStream(params: {
  prompt: string;
  context: "studio" | "interview";
  model: string;
  planMode: boolean;
  apiKey: string;
  maxTokens: number;
  signal: AbortSignal;
}): Promise<Response> {
  const safeModel = ALLOWED_DIRECT_MODELS.has(params.model) ? params.model : "deepseek-flash";
  const runId = crypto.randomUUID();
  const sessionId = `rl-direct-${runId.slice(0, 8)}`;

  const requestBody: Record<string, unknown> = {
    model: safeModel,
    stream: true,
    max_tokens: Math.min(8192, Math.max(256, Math.floor(params.maxTokens))),
    messages: [
      { role: "system", content: buildSystemPrompt(params.context, params.planMode) },
      { role: "user", content: params.prompt },
    ],
  };

  if (params.planMode) {
    requestBody.thinking = { type: "enabled" };
  }

  let upstream: Response;
  try {
    upstream = await fetch(DEEPSEEK_API_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${params.apiKey}`,
      },
      body: JSON.stringify(requestBody),
      signal: params.signal,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: `Could not connect to DeepSeek API: ${
          err instanceof Error ? err.message : "network error"
        }`,
      },
      { status: 502 }
    );
  }

  if (!upstream.ok || !upstream.body) {
    const errText = await upstream.text().catch(() => "");
    return NextResponse.json(
      { error: friendlyDeepSeekError(upstream.status, errText) },
      { status: upstream.status >= 400 && upstream.status < 600 ? upstream.status : 502 }
    );
  }

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      controller.enqueue(
        encodeSse("run_started", {
          runId,
          sessionId,
          context: params.context,
          provider: "deepseek-direct",
          model: safeModel,
          planMode: params.planMode,
        })
      );
      controller.enqueue(
        encodeSse("status", { runId, sessionId, status: "running" })
      );

      const reader = upstream.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let emittedThinkingNotice = false;
      let emittedDraftNotice = false;
      let finishReason = "stop";

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith("data:")) continue;
            const raw = trimmed.slice(5).trim();
            if (!raw || raw === "[DONE]") continue;

            let parsed: {
              choices?: Array<{
                delta?: { content?: string; reasoning_content?: string };
                finish_reason?: string | null;
              }>;
            };
            try {
              parsed = JSON.parse(raw);
            } catch {
              continue;
            }

            const choice = parsed.choices?.[0];
            if (!choice) continue;
            if (choice.finish_reason) finishReason = choice.finish_reason;

            const reasoning = choice.delta?.reasoning_content;
            if (typeof reasoning === "string" && reasoning.length > 0) {
              if (!emittedThinkingNotice) {
                emittedThinkingNotice = true;
                controller.enqueue(
                  encodeSse("status", {
                    runId,
                    sessionId,
                    status: "running",
                    label: "Reasoning step started",
                  })
                );
              }
              controller.enqueue(encodeSse("reasoning_delta", { runId, text: reasoning }));
            }

            const content = choice.delta?.content;
            if (typeof content === "string" && content.length > 0) {
              if (!emittedDraftNotice) {
                emittedDraftNotice = true;
                controller.enqueue(
                  encodeSse("status", {
                    runId,
                    sessionId,
                    status: "running",
                    label: "Streaming overview & code",
                  })
                );
              }
              controller.enqueue(encodeSse("delta", { runId, text: content }));
            }
          }
        }

        controller.enqueue(encodeSse("status", { runId, sessionId, status: "idle" }));
        controller.enqueue(encodeSse("done", { runId, sessionId, finishReason }));
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          controller.enqueue(
            encodeSse("error", {
              runId,
              sessionId,
              message: err instanceof Error ? err.message : "Stream interrupted",
            })
          );
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

export async function POST(request: Request) {
  const auth = requireHarnessSession(request);
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) {
    return NextResponse.json({ error: "prompt is required" }, { status: 400 });
  }

  const context = body.context === "interview" ? "interview" : "studio";
  const model =
    typeof body.model === "string" && body.model.trim()
      ? body.model.trim()
      : process.env.DSH_DEFAULT_MODEL || "deepseek-flash";
  const planMode = Boolean(body.planMode);
  const maxTokens =
    typeof body.maxTokens === "number" && Number.isFinite(body.maxTokens)
      ? body.maxTokens
      : 4096;
  const apiKey =
    typeof body.apiKey === "string" ? body.apiKey.trim().slice(0, 256) : undefined;

  const cfg = getDshWorkerConfig();
  if (cfg) {
    try {
      const upstream = await fetch(`${cfg.baseUrl}/v1/runs`, {
        method: "POST",
        headers: buildDshWorkerHeaders(cfg.token, "text/event-stream"),
        body: JSON.stringify({
          prompt: prompt.slice(0, 20_000),
          context,
          provider:
            typeof body.provider === "string" && body.provider.trim()
              ? body.provider.trim()
              : process.env.DSH_DEFAULT_PROVIDER || "deepseek-official",
          model,
          planMode,
          maxTokens,
          timeZone: typeof body.timeZone === "string" ? body.timeZone : undefined,
          files: Array.isArray(body.files) ? body.files.slice(0, 20) : undefined,
          ...(apiKey ? { apiKey } : {}),
        }),
        signal: request.signal,
      });

      if (upstream.ok && upstream.body) {
        return new Response(upstream.body, {
          status: 200,
          headers: {
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-cache, no-transform",
            Connection: "keep-alive",
            "X-Accel-Buffering": "no",
          },
        });
      }
      if (upstream.status === 400) {
        const errText = await upstream.text().catch(() => "");
        return NextResponse.json(
          { error: errText || "Invalid harness run request" },
          { status: 400 }
        );
      }
    } catch {
      // Fall through cleanly to Direct Vercel BYOK mode if worker is unavailable
    }
  }

  if (!apiKey) {
    return NextResponse.json(
      { error: "Please paste your own DeepSeek API key (sk-...) above to run this session." },
      { status: 400 }
    );
  }

  return runDirectByokStream({
    prompt: prompt.slice(0, 20_000),
    context,
    model,
    planMode,
    apiKey,
    maxTokens,
    signal: request.signal,
  });
}
