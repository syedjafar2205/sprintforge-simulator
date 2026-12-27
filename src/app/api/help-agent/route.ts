import { NextResponse } from "next/server";
import { checkDistributedRateLimit } from "../../../repositories/auth-state";
import {
  answerHelpQuestion,
  applyProFilterToReply,
  type HelpActionLink,
  type HelpReply,
  type HelpUserContext,
} from "../../../domain/help-agent";
import { parseBoundedJson, readVerifiedSessionFromRequest } from "../../../domain/security";
import { callConfiguredLlmDetailed, type LlmCallResult } from "../../../lib/llm-client";
import {
  resolveUserAiAccess,
  type PersonalAiProvider,
} from "../../../lib/personal-ai-key";
import { hydrateUserByIdFromPostgres } from "../../../repositories/store";

const NO_STORE = { "Cache-Control": "no-store" };

const SYSTEM_PROMPT = `You are RoleLoop AI Copilot — a sharp, encouraging full-stack engineering mentor and RoleLoop guide helping students learn clearly, debug SQL/Java/Python/React bugs, and ship real company sprint tasks.
Respond ONLY in valid JSON with these keys:
{
  "title": "clear concise heading (4-10 words)",
  "answer": "clear, natural engineering explanation (2-5 plain sentences directly answering the exact question with zero fluff)",
  "steps": ["concrete numbered or bulleted actionable steps (2-5 items, each specific and practical)"],
  "codeExample": { "language": "python|java|sql|tsx|js", "code": "optional short runnable code snippet when relevant" },
  "followUps": ["2 smart follow-up questions the student can ask next"],
  "suggestedRoute": "optional route path from [/learn, /ai-academy, /challenges, /playground, /workspace, /interviews, /workflows, /agent-guide, /, /flow, /tools, /qualifier, /portfolio/priya_strict]"
}
Real RoleLoop facts (NEVER invent fake features):
- Sidebar groups: Learn (Visual Learning Hub /learn with 582 animated lessons across 18 tracks, AI & Agentic AI /ai-academy with 176 lessons + 25 live labs, Coding Playground /playground with 5 browser IDEs + 40 exams), Practice (Coding Arena /challenges with 360 Python/Java/SQL problems + Top 75 Placement Ladder, My Projects /workspace?tab=roadmap with 125 real projects, My Team /flow, My Work /workspace across 14 roles + AI teammates, Work Tools /tools), AI Suite (AI Workflows /workflows, Agent Guide /agent-guide), Get Hired (Qualifier Test /qualifier with 10 MNC mocks, Live Interview /interviews, My Portfolio /portfolio/... with 1-page A4 ATS Resume PDF builder + Digital Certificate).
- Rules for Plan Awareness:
  * If Plan is "Pro (ACTIVE)": The user ALREADY owns full Pro access. NEVER suggest upgrading, NEVER mention ₹199/mo pricing, NEVER tell them features are locked, and NEVER suggest /pricing!
  * Only if Plan is "Free Starter": Mention briefly that Free includes Track 1 SQL (57 lessons), Project #1 Days 1-5, 15 Easy Coding Arena Qs, and Playground consoles, while Pro unlocks everything.`;

function buildActionsForRoute(route?: string): HelpActionLink[] | undefined {
  if (!route) return undefined;
  const rawClean = route.trim();
  const clean = rawClean.startsWith("/workspace?tab=quality") ? "/workspace" : rawClean;
  const labelMap: Array<[string, string]> = [
    ["/learn", "Open Visual Learning Hub"],
    ["/ai-academy", "Open AI & Agentic AI"],
    ["/challenges", "Open Coding Arena"],
    ["/playground", "Open Coding Playground"],
    ["/workspace?tab=roadmap", "Open 125 Real Projects"],
    ["/workspace", "Open My Work"],
    ["/flow", "See Team Workflow"],
    ["/tools", "Open Company Tools"],
    ["/pricing", "View Plans & Pro (₹199/mo)"],
    ["/portfolio", "Open Verified Portfolio"],
  ];
  for (const [prefix, label] of labelMap) {
    if (clean.startsWith(prefix)) {
      return [{ label, href: clean }];
    }
  }
  return undefined;
}

async function queryExternalLlm(
  message: string,
  pathname: string,
  ctx?: HelpUserContext,
  history?: Array<{ question?: string; title?: string }>,
  access?: {
    isPro: boolean;
    tenantId?: string;
    personalKey: { provider: PersonalAiProvider; apiKey: string } | null;
    personalKeyRing?: Array<{ id?: string; provider: PersonalAiProvider; apiKey: string; label?: string }>;
  },
  requestSignal?: AbortSignal
): Promise<{ reply: HelpReply | null; llmResult: LlmCallResult }> {

  const userPrompt = [
    `Current page: ${pathname}`,
    ctx?.studentName ? `Student name: ${ctx.studentName}` : "",
    ctx?.activeRoleName ? `Active role: ${ctx.activeRoleName}` : "",
    ctx?.projectNumber ? `Project #${ctx.projectNumber}` : "",
    `Plan: ${ctx?.isPro ? "Pro (ACTIVE — do NOT show upgrade or pricing)" : "Free Starter"}`,
    history && history.length > 0
      ? `Recent conversation:\n${history
          .slice(-4)
          .map((h) => `- User: ${h.question ?? ""} | Assistant: ${h.title ?? ""}`)
          .join("\n")}`
      : "",
    `Student question: ${message}`,
  ]
    .filter(Boolean)
    .join("\n");

  const llmResult = await callConfiguredLlmDetailed({
    systemPrompt: SYSTEM_PROMPT,
    userPrompt,
    timeoutMs: 6000,
    maxTokens: 900,
    temperature: 0.35,
    jsonMode: true,
    tier: "fast",
    preferGroq: true,
    userOverride: access?.personalKey ?? undefined,
    userKeyRing: access?.personalKeyRing,
    tenantId: access?.tenantId,
    signal: requestSignal,
    allowSharedCloudPool: Boolean(access?.isPro),
  });

  try {
    const rawJsonText = llmResult.text;
    if (!rawJsonText) return { reply: null, llmResult };
    const stripped = rawJsonText
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/```$/i, "")
      .trim();
    const jsonMatch = stripped.match(/\{[\s\S]*\}/);
    const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : stripped) as {
      title?: string;
      answer?: string;
      steps?: unknown;
      codeExample?: { language?: unknown; code?: unknown };
      followUps?: unknown;
      suggestedRoute?: string;
    };
    const steps = Array.isArray(parsed.steps)
      ? parsed.steps
          .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
          .slice(0, 6)
      : [];
    const answerText =
      typeof parsed.answer === "string" && parsed.answer.trim().length > 0
        ? parsed.answer.trim().slice(0, 1200)
        : undefined;
    if (!parsed.title?.trim() || (steps.length === 0 && !answerText)) {
      return { reply: null, llmResult };
    }

    const codeExample =
      parsed.codeExample &&
      typeof parsed.codeExample.code === "string" &&
      parsed.codeExample.code.trim().length > 0
        ? {
            language:
              typeof parsed.codeExample.language === "string"
                ? parsed.codeExample.language.trim().slice(0, 20)
                : "text",
            code: parsed.codeExample.code.trim().slice(0, 1800),
          }
        : undefined;

    const followUps = Array.isArray(parsed.followUps)
      ? parsed.followUps
          .filter((f): f is string => typeof f === "string" && f.trim().length > 0)
          .slice(0, 3)
      : undefined;

    return {
      reply: {
        title: parsed.title.trim().slice(0, 140),
        answer: answerText,
        steps,
        codeExample,
        followUps,
        actions: buildActionsForRoute(parsed.suggestedRoute),
        mode: "llm",
      },
      llmResult,
    };
  } catch {
    return { reply: null, llmResult };
  }
}

export async function POST(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401, headers: NO_STORE }
    );
  }
  const allowed = await checkDistributedRateLimit(`help-agent:${session.id}`, 30, 60_000);
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many help requests. Please wait a moment." },
      { status: 429, headers: NO_STORE }
    );
  }

  const parsed = await parseBoundedJson<{
    message?: string;
    pathname?: string;
    context?: HelpUserContext;
    history?: Array<{ question?: string; title?: string }>;
  }>(request, 16_384);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: parsed.error },
      { status: parsed.status, headers: NO_STORE }
    );
  }

  const message = (parsed.data.message ?? "").trim().slice(0, 500);
  const pathname = (parsed.data.pathname ?? "/").trim().slice(0, 120);
  const aiAccess = await resolveUserAiAccess(session);
  const effectiveIsPro = aiAccess.isPro;
  const sessionUser =
    !parsed.data.context?.username && session.type === "student"
      ? await hydrateUserByIdFromPostgres(session.id).catch(() => null)
      : null;
  const ctx: HelpUserContext = {
    ...(parsed.data.context ?? {}),
    ...(sessionUser?.githubUsername ? { username: sessionUser.githubUsername } : {}),
    isPro: effectiveIsPro,
  };

  // Priority 1: Personal API Key (Free & Pro) -> Priority 2: Shared Cloud Pool (Pro only) -> Priority 3: Built-in
  const localReply = applyProFilterToReply(
    answerHelpQuestion(message, pathname, ctx),
    effectiveIsPro
  );
  const isSimpleGreeting =
    /^(hi+|hello+|hey+|thanks|thank you|ok|bye)[!.]*$/i.test(message);

  const metaFlags = {
    hasPersonalKey: Boolean(aiAccess.personalKey),
    canUseSharedHybrid: effectiveIsPro,
    personalKeyProvider: aiAccess.personalKey?.provider ?? null,
  };

  if (!isSimpleGreeting && (aiAccess.personalKey || effectiveIsPro)) {
    const { reply: llmReply, llmResult } = await queryExternalLlm(
      message,
      pathname,
      ctx,
      parsed.data.history,
      aiAccess,
      request.signal
    );
    if (llmReply) {
      return NextResponse.json(
        {
          reply: applyProFilterToReply(llmReply, effectiveIsPro),
          aiSource: llmResult.aiSource,
          provider: llmResult.provider ?? null,
          ...metaFlags,
          ...(llmResult.personalKeyError ? { personalKeyError: llmResult.personalKeyError } : {}),
        },
        { headers: NO_STORE }
      );
    }
    return NextResponse.json(
      {
        reply: localReply,
        aiSource: "builtin",
        ...metaFlags,
        ...(llmResult.personalKeyError ? { personalKeyError: llmResult.personalKeyError } : {}),
      },
      { headers: NO_STORE }
    );
  }

  return NextResponse.json(
    {
      reply: localReply,
      aiSource: "builtin",
      ...metaFlags,
    },
    { headers: NO_STORE }
  );
}
