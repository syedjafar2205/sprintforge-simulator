import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  buildHarnessSystemPrompt,
  selectActivePlugins,
  verifyHarnessOutput,
  type HarnessContextMode,
} from "../../../../domain/agent-harness";
import {
  parseBoundedJson,
  readVerifiedSessionFromRequest,
  sanitizeText,
} from "../../../../domain/security";
import { streamConfiguredLlmDetailed } from "../../../../lib/llm-client";
import {
  isValidPersonalAiProvider,
  PERSONAL_AI_PROVIDERS,
  resolveUserAiAccess,
  type PersonalAiProvider,
} from "../../../../lib/personal-ai-key";
import { checkDistributedRateLimit } from "../../../../repositories/auth-state";

export const dynamic = "force-dynamic";

interface HarnessRunBody {
  prompt?: string;
  context?: HarnessContextMode;
  plugins?: string[];
  preferredProvider?: string;
  tier?: "eco" | "architect" | "fast";
}

function encodeSse(event: string, data: Record<string, unknown>): Uint8Array {
  return new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export async function POST(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const allowed = await checkDistributedRateLimit(`agent-harness:${session.id}`, 15, 60_000);
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many Harness Lab requests. Please wait a minute and try again." },
      { status: 429, headers: { "Retry-After": "60" } }
    );
  }

  const parsed = await parseBoundedJson<HarnessRunBody>(request, 32_000);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  const prompt = sanitizeText(parsed.data.prompt ?? "", 6000);
  if (!prompt) {
    return NextResponse.json(
      { error: "Please enter a prompt or pick a mission preset." },
      { status: 400 }
    );
  }

  const context: HarnessContextMode =
    parsed.data.context === "interview" ? "interview" : "ai_studio";
  if (parsed.data.plugins !== undefined && !Array.isArray(parsed.data.plugins)) {
    return NextResponse.json(
      { error: "Invalid plugins list. Expected an array of plugin IDs." },
      { status: 400 }
    );
  }
  const safePluginIds = Array.isArray(parsed.data.plugins)
    ? parsed.data.plugins.filter((p): p is string => typeof p === "string").slice(0, 10)
    : undefined;
  const plugins = selectActivePlugins(context, safePluginIds);
  const systemPrompt = buildHarnessSystemPrompt(context, plugins);

  const aiAccess = await resolveUserAiAccess(session);
  const rawRing = aiAccess.personalKeyRing;
  if (rawRing.length === 0) {
    return NextResponse.json(
      {
        error:
          "Connect a personal API key (DeepSeek, Gemini, Groq, NVIDIA, OpenRouter, or OpenAI) to run Harness Lab.",
        code: "api_key_required",
      },
      { status: 403 }
    );
  }

  // Prefer the requested provider only when it is a valid allowlisted provider
  const rawPreferred =
    typeof parsed.data.preferredProvider === "string"
      ? parsed.data.preferredProvider.trim().toLowerCase()
      : "";
  const preferred: PersonalAiProvider | undefined = isValidPersonalAiProvider(rawPreferred)
    ? rawPreferred
    : undefined;
  const orderedRing = preferred
    ? [
        ...rawRing.filter((k) => k.provider === preferred),
        ...rawRing.filter((k) => k.provider !== preferred),
      ]
    : rawRing;

  const tier =
    parsed.data.tier === "architect" || parsed.data.tier === "fast"
      ? parsed.data.tier
      : "eco";
  const runId = crypto.randomUUID();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const send = (event: string, data: Record<string, unknown>) => {
        if (closed || request.signal.aborted) return;
        try {
          controller.enqueue(encodeSse(event, data));
        } catch {
          closed = true;
        }
      };
      const closeStream = () => {
        if (closed) return;
        closed = true;
        try {
          controller.close();
        } catch {
          // already closed by client disconnect
        }
      };
      const onAbort = () => closeStream();
      request.signal.addEventListener("abort", onAbort, { once: true });

      let fullText = "";
      send("run_started", {
        runId,
        context,
        plugins: plugins.map((p) => ({ id: p.id, label: p.label })),
        keyRingCount: orderedRing.length,
      });
      send("trace", {
        kind: "plugin",
        label: `Activated ${plugins.length} plugin(s): ${plugins.map((p) => p.label).join(", ")}`,
      });

      try {
        const result = await streamConfiguredLlmDetailed(
          {
            systemPrompt,
            userPrompt: prompt,
            tier,
            maxTokens: tier === "architect" ? 4096 : 2400,
            userKeyRing: orderedRing,
            tenantId: aiAccess.tenantId,
            allowSharedCloudPool: false,
            signal: request.signal,
          },
          {
            onDelta: (chunk) => {
              fullText += chunk;
              send("delta", { text: chunk });
            },
            onFailover: (info) => {
              send("trace", {
                kind: "failover",
                label: `Failover: ${PERSONAL_AI_PROVIDERS[info.from]?.label ?? info.from} → ${
                  PERSONAL_AI_PROVIDERS[info.to]?.label ?? info.to
                }`,
                detail: info.reason,
              });
            },
          }
        );

        if (!result.text) {
          send("error", {
            message:
              result.personalKeyError?.message ||
              "No connected API key returned a response. Check your Key Ring quota or key validity.",
          });
        } else {
          const providerLabel = result.provider
            ? PERSONAL_AI_PROVIDERS[result.provider]?.label ?? result.provider
            : "BYOK";
          send("trace", {
            kind: "model",
            label: `Completed via ${providerLabel}`,
            detail: result.model || undefined,
          });
          const checks = verifyHarnessOutput(fullText || result.text, plugins);
          send("verify", { checks });
          send("done", {
            runId,
            provider: result.provider ?? null,
            providerLabel,
            model: result.model ?? null,
            passedChecks: checks.filter((c) => c.passed).length,
            totalChecks: checks.length,
          });
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          send("error", {
            message: err instanceof Error ? err.message : "Harness run failed",
          });
        }
      } finally {
        request.signal.removeEventListener("abort", onAbort);
        closeStream();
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
