import { NextResponse } from "next/server";
import {
  buildArchitectGroundingContext,
  buildArchitectSystemPrompt,
  buildDeterministicProjectArchitectFallback,
  type ArchitectMode,
  type ArchitectTier,
} from "../../../domain/ai-architect";
import {
  parseBoundedJson,
  readVerifiedSessionFromRequest,
  sanitizeText,
} from "../../../domain/security";
import type { RoleId } from "../../../domain/types";
import { streamConfiguredLlmDetailed } from "../../../lib/llm-client";
import { resolveUserAiAccess } from "../../../lib/personal-ai-key";
import { checkDistributedRateLimit } from "../../../repositories/auth-state";
import { getStudentDailyWorkspace, hydrateStudentWorkspaceFromPostgres } from "../../../repositories/store";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
  Connection: "keep-alive",
};

const VALID_MODES = new Set<ArchitectMode>(["ideas", "architecture", "schema_api", "build_code"]);
const VALID_TIERS = new Set<ArchitectTier>(["architect", "fast"]);

interface ArchitectRequestBody {
  message?: string;
  mode?: ArchitectMode;
  tier?: ArchitectTier;
  attachActiveProject?: boolean;
  history?: Array<{ role?: string; content?: string }>;
}

function encodeSseEvent(event: Record<string, unknown>): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(event)}\n\n`);
}

export async function POST(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const allowed = await checkDistributedRateLimit(`ai-architect:${session.id}`, 15, 60_000);
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many AI Studio requests. Please wait a minute and try again." },
      { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": "60" } }
    );
  }

  const parsed = await parseBoundedJson<ArchitectRequestBody>(request, 48_000);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: parsed.error },
      { status: parsed.status, headers: { "Cache-Control": "no-store" } }
    );
  }

  const message = sanitizeText(parsed.data.message ?? "", 2400);
  if (!message) {
    return NextResponse.json(
      { error: "Please enter a project idea, architecture question, or debugging prompt." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const mode: ArchitectMode =
    parsed.data.mode && VALID_MODES.has(parsed.data.mode) ? parsed.data.mode : "architecture";
  const tier: ArchitectTier =
    parsed.data.tier && VALID_TIERS.has(parsed.data.tier) ? parsed.data.tier : "architect";

  // Strictly server-side entitlement + BYOK encrypted key resolution
  const aiAccess = await resolveUserAiAccess(session);

  let attachedProjectNumber: number | null = null;
  let attachedRoleId: RoleId | null = null;
  if (parsed.data.attachActiveProject && session.type === "student") {
    try {
      await hydrateStudentWorkspaceFromPostgres(session.id);
      const ws = getStudentDailyWorkspace(session.id);
      attachedProjectNumber = ws.progress.projectNumber;
      attachedRoleId = ws.progress.roleId;
    } catch {
      // Non-fatal: continue without active workspace context
    }
  }

  const grounding = buildArchitectGroundingContext({
    prompt: message,
    attachedProjectNumber,
    attachedRoleId,
  });
  const systemPrompt = buildArchitectSystemPrompt(mode, grounding);

  const historyLines = Array.isArray(parsed.data.history)
    ? parsed.data.history
        .slice(-6)
        .filter((h) => h && typeof h.content === "string" && h.content.trim())
        .map((h) => {
          const speaker = h.role === "assistant" ? "Assistant" : "Student";
          return `${speaker}: ${sanitizeText(String(h.content), 1600)}`;
        })
    : [];

  const userPrompt = [
    historyLines.length > 0 ? `Recent conversation:\n${historyLines.join("\n\n")}` : "",
    `Active Studio Mode: ${mode}`,
    `Student Request: ${message}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const metaBase = {
    hasPersonalKey: Boolean(aiAccess.personalKey),
    canUseSharedHybrid: aiAccess.isPro,
    personalKeyProvider: aiAccess.personalKey?.provider ?? null,
    matchedProjectNumber: grounding.matchedProject?.projectNumber ?? null,
    matchedProjectName: grounding.matchedProject?.name ?? null,
  };

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const send = (payload: Record<string, unknown>) => {
        if (closed || request.signal.aborted) return;
        try {
          controller.enqueue(encodeSseEvent(payload));
        } catch {
          closed = true;
        }
      };

      const onAbort = () => {
        if (!closed) {
          closed = true;
          try {
            controller.close();
          } catch {
            // ignore
          }
        }
      };
      request.signal.addEventListener("abort", onAbort, { once: true });

      try {
        // Inform client of resolved routing metadata immediately
        send({
          type: "meta",
          aiSource: aiAccess.personalKey
            ? "personal_key"
            : aiAccess.isPro
              ? "cloud_pool"
              : "builtin",
          provider: aiAccess.personalKey?.provider ?? null,
          ...metaBase,
        });

        // Priority 1 (BYOK) -> Priority 2 (Pro Cloud Pool) -> Priority 3 (Built-in deterministic)
        if (aiAccess.personalKey || aiAccess.isPro) {
          const result = await streamConfiguredLlmDetailed(
            {
              systemPrompt,
              userPrompt,
              tier,
              maxTokens: tier === "architect" ? 3600 : 1200,
              temperature: tier === "architect" ? 0.25 : 0.4,
              timeoutMs: tier === "architect" ? 35_000 : 14_000,
              jsonMode: false,
              userOverride: aiAccess.personalKey ?? undefined,
              allowSharedCloudPool: aiAccess.isPro,
              signal: request.signal,
            },
            {
              onDelta: (chunk) => {
                send({ type: "delta", text: chunk });
              },
            }
          );

          if (result.text) {
            send({
              type: "done",
              aiSource: result.aiSource,
              provider: result.provider ?? null,
              model: result.model ?? null,
              ...metaBase,
              ...(result.personalKeyError ? { personalKeyError: result.personalKeyError } : {}),
            });
            return;
          }

          // Graceful deterministic blueprint fallback if personal key failed or pool cooled down
          const fallbackMd = buildDeterministicProjectArchitectFallback({
            prompt: message,
            mode,
            grounding,
          });
          send({
            type: "meta",
            aiSource: "builtin",
            provider: result.provider ?? null,
            ...metaBase,
            ...(result.personalKeyError ? { personalKeyError: result.personalKeyError } : {}),
          });
          send({ type: "delta", text: fallbackMd });
          send({
            type: "done",
            aiSource: "builtin",
            provider: result.provider ?? null,
            ...metaBase,
            ...(result.personalKeyError ? { personalKeyError: result.personalKeyError } : {}),
          });
          return;
        }

        // Non-Pro without personal key: NEVER touch shared server pool; serve crisp deterministic blueprint
        const fallbackMd = buildDeterministicProjectArchitectFallback({
          prompt: message,
          mode,
          grounding,
        });
        send({ type: "delta", text: fallbackMd });
        send({
          type: "done",
          aiSource: "builtin",
          provider: null,
          ...metaBase,
        });
      } catch (err) {
        send({
          type: "error",
          message:
            err instanceof Error ? err.message.slice(0, 180) : "AI Studio encountered an error.",
        });
      } finally {
        request.signal.removeEventListener("abort", onAbort);
        if (!closed) {
          closed = true;
          try {
            controller.close();
          } catch {
            // ignore
          }
        }
      }
    },
  });

  return new NextResponse(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      ...NO_STORE_HEADERS,
    },
  });
}
