import { NextResponse } from "next/server";
import {
  ARCHITECT_TIER_CONFIGS,
  buildArchitectGroundingContext,
  buildArchitectSystemPrompt,
  classifyStudioIntent,
  type ArchitectMode,
  type ArchitectTier,
} from "../../../domain/ai-architect";
import {
  parseBoundedJson,
  readVerifiedSessionFromRequest,
  sanitizeText,
} from "../../../domain/security";
import type { RoleId } from "../../../domain/types";
import {
  buildHarnessSystemPrompt,
  selectActivePlugins,
  verifyHarnessOutput,
} from "../../../domain/agent-harness";
import { streamConfiguredLlmDetailed } from "../../../lib/llm-client";
import { resolveUserAiAccess } from "../../../lib/personal-ai-key";
import { checkDistributedRateLimit } from "../../../repositories/auth-state";
import { getStudentDailyWorkspace, hydrateStudentWorkspaceFromPostgres } from "../../../repositories/store";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
  Connection: "keep-alive",
};

const VALID_MODES = new Set<ArchitectMode>(["ideas", "architecture", "schema_api", "build_code"]);
const VALID_TIERS = new Set<ArchitectTier>(["architect", "eco", "oneshot", "code_only", "fast"]);

interface ArchitectRequestBody {
  message?: string;
  mode?: ArchitectMode;
  tier?: ArchitectTier;
  preferredProvider?: string;
  attachActiveProject?: boolean;
  harnessMode?: boolean;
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
    parsed.data.tier && VALID_TIERS.has(parsed.data.tier) ? parsed.data.tier : "eco";

  // Strictly server-side BYOK personal API key gate:
  // NO free access, NO offline fallback, and NO RoleLoop shared cloud keys for AI Studio.
  const aiAccess = await resolveUserAiAccess(session);
  const rawRing = aiAccess.personalKeyRing;
  if (rawRing.length === 0) {
    return NextResponse.json(
      {
        error:
          "Connect a valid personal API key to unlock RoleLoop AI Studio. RoleLoop does not provide shared keys for AI Studio.",
        code: "api_key_required",
      },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  // Optional per-request provider preference (strictly validated against THIS student's own Key Ring)
  const reqPref = parsed.data.preferredProvider?.trim().toLowerCase() ?? "";
  const orderedKeyRing =
    reqPref && rawRing.some((k) => k.provider === reqPref)
      ? [
          ...rawRing.filter((k) => k.provider === reqPref),
          ...rawRing.filter((k) => k.provider !== reqPref),
        ]
      : rawRing;
  const personalKey = orderedKeyRing[0];
  const tierConfig = ARCHITECT_TIER_CONFIGS[tier];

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
  const historyLines = Array.isArray(parsed.data.history)
    ? parsed.data.history
        .slice(-tierConfig.historyTurns)
        .filter((h) => h && typeof h.content === "string" && h.content.trim())
        .map((h) => {
          const speaker = h.role === "assistant" ? "Assistant" : "Student";
          return `${speaker}: ${sanitizeText(String(h.content), tierConfig.historyChars)}`;
        })
    : [];

  const intent = classifyStudioIntent({
    message,
    history: parsed.data.history,
    mode,
    tier,
  });

  const harnessMode =
    Boolean(parsed.data.harnessMode) &&
    (intent === "blueprint" || intent === "coding_task" || intent === "lesson");
  const harnessPlugins = harnessMode
    ? selectActivePlugins("ai_studio", ["plan", "overview", "clean_code", "edge_cases"])
    : [];
  const baseSystemPrompt = buildArchitectSystemPrompt(mode, grounding, tier, intent);
  const systemPrompt = harnessMode
    ? `${baseSystemPrompt}\n\n${buildHarnessSystemPrompt("ai_studio", harnessPlugins)}`
    : baseSystemPrompt;

  // Scale maxTokens tightly to intent so greetings & quick questions never waste student quota
  const effectiveMaxTokens =
    intent === "greeting"
      ? 220
      : intent === "open_build"
        ? 450
        : intent === "concept"
          ? Math.min(tierConfig.maxTokens, 900)
          : intent === "lesson"
            ? Math.min(tierConfig.maxTokens, 2400)
            : intent === "coding_task"
              ? Math.min(tierConfig.maxTokens, 2000)
              : tierConfig.maxTokens;

  const userPrompt = [
    historyLines.length > 0 ? `Recent conversation:\n${historyLines.join("\n\n")}` : "",
    intent === "blueprint" ? `Active Studio Mode: ${mode}` : "",
    `Student Request: ${message}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const metaBase = {
    hasPersonalKey: true,
    canUseSharedHybrid: false,
    personalKeyProvider: personalKey.provider,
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
        // Inform client of resolved routing metadata immediately (strictly BYOK personal key only)
        send({
          type: "meta",
          aiSource: "personal_key",
          intent,
          provider: personalKey.provider,
          credentialId: personalKey.credentialId,
          keyLabel: personalKey.label,
          quota: personalKey.quota,
          ...metaBase,
        });

        // Strict BYOK Key-Ring execution: allowSharedCloudPool is ALWAYS false (no shared RoleLoop keys)
        const result = await streamConfiguredLlmDetailed(
          {
            systemPrompt,
            userPrompt,
            tier,
            tenantId: aiAccess.tenantId,
            maxTokens: effectiveMaxTokens,
            temperature: tierConfig.temperature,
            timeoutMs: tierConfig.timeoutMs,
            jsonMode: false,
            userKeyRing: orderedKeyRing,
            allowSharedCloudPool: false,
            signal: request.signal,
          },
          {
            onDelta: (chunk) => {
              send({ type: "delta", text: chunk });
            },
            onFailover: ({ from, to, fromLabel, toLabel, toCredentialId }) => {
              send({
                type: "meta",
                aiSource: "personal_key",
                provider: to,
                credentialId: toCredentialId ?? null,
                keyLabel: toLabel ?? null,
                failoverFrom: from,
                failoverFromLabel: fromLabel ?? null,
                ...metaBase,
              });
            },
          }
        );

        if (result.text) {
          const harnessChecks = harnessMode
            ? verifyHarnessOutput(result.text, harnessPlugins)
            : undefined;
          send({
            type: "done",
            aiSource: "personal_key",
            provider: result.provider ?? personalKey.provider,
            credentialId: result.credentialId ?? personalKey.credentialId,
            keyLabel: result.label ?? personalKey.label,
            model: result.model ?? null,
            ...(harnessChecks
              ? {
                  harnessPassed: harnessChecks.filter((c) => c.passed).length,
                  harnessTotal: harnessChecks.length,
                }
              : {}),
            ...(result.failoverFrom ? { failoverFrom: result.failoverFrom } : {}),
            ...(result.failoverFromLabel ? { failoverFromLabel: result.failoverFromLabel } : {}),
            ...(result.quota ? { quota: result.quota } : {}),
            ...metaBase,
          });
          return;
        }

        // Do NOT fall back to offline blueprints or RoleLoop shared keys.
        const errInfo = result.personalKeyError ?? {
          code: "error" as const,
          message:
            "Your personal API key did not return a response. Please verify or replace your key.",
        };
        send({
          type: "error",
          code: errInfo.code,
          message: errInfo.message,
          credentialId: result.credentialId ?? personalKey.credentialId,
          keyLabel: result.label ?? personalKey.label,
          ...(result.quota ? { quota: result.quota } : {}),
          personalKeyError: errInfo,
          ...metaBase,
        });
      } catch {
        send({
          type: "error",
          message: "AI Studio encountered an error. Please retry in a moment.",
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
