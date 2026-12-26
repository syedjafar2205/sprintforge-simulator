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
  const plugins = selectActivePlugins(context, parsed.data.plugins);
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

  // Prefer the requested provider if the student has it in their Key Ring
  const preferred = parsed.data.preferredProvider as PersonalAiProvider | undefined;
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
      let fullText = "";
      controller.enqueue(
        encodeSse("run_started", {
          runId,
          context,
          plugins: plugins.map((p) => ({ id: p.id, label: p.label })),
          keyRingCount: orderedRing.length,
        })
      );
      controller.enqueue(
        encodeSse("trace", {
          kind: "plugin",
          label: `Activated ${plugins.length} plugin(s): ${plugins.map((p) => p.label).join(", ")}`,
        })
      );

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
              controller.enqueue(encodeSse("delta", { text: chunk }));
            },
            onFailover: (info) => {
              controller.enqueue(
                encodeSse("trace", {
                  kind: "failover",
                  label: `Failover: ${PERSONAL_AI_PROVIDERS[info.from]?.label ?? info.from} → ${
                    PERSONAL_AI_PROVIDERS[info.to]?.label ?? info.to
                  }`,
                  detail: info.reason,
                })
              );
            },
          }
        );

        if (!result.text) {
          controller.enqueue(
            encodeSse("error", {
              message:
                result.personalKeyError?.message ||
                "No connected API key returned a response. Check your Key Ring quota or key validity.",
            })
          );
        } else {
          const providerLabel = result.provider
            ? PERSONAL_AI_PROVIDERS[result.provider]?.label ?? result.provider
            : "BYOK";
          controller.enqueue(
            encodeSse("trace", {
              kind: "model",
              label: `Completed via ${providerLabel}`,
              detail: result.model || undefined,
            })
          );
          const checks = verifyHarnessOutput(fullText || result.text, plugins);
          controller.enqueue(encodeSse("verify", { checks }));
          controller.enqueue(
            encodeSse("done", {
              runId,
              provider: result.provider ?? null,
              providerLabel,
              model: result.model ?? null,
              passedChecks: checks.filter((c) => c.passed).length,
              totalChecks: checks.length,
            })
          );
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          controller.enqueue(
            encodeSse("error", {
              message: err instanceof Error ? err.message : "Harness run failed",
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
