import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  parseBoundedJson,
  readVerifiedSessionFromRequest,
  sanitizeText,
} from "../../../domain/security";
import { callConfiguredLlmDetailed } from "../../../lib/llm-client";
import { resolveUserAiAccess } from "../../../lib/personal-ai-key";
import { checkDistributedRateLimit } from "../../../repositories/auth-state";

const NO_STORE = { "Cache-Control": "no-store" };

export type AiTutorMode =
  | "explain_simple"
  | "debug_code"
  | "review_code"
  | "explain_mcq"
  | "improve_resume_bullet"
  | "explain_work_task";

export interface AiTutorPayload {
  mode: AiTutorMode;
  topicId: string;
  title: string;
  lang?: string;
  prompt?: string;
  userCode?: string;
  errorOutput?: string;
  chosenOption?: string;
  correctOption?: string;
  fallbackAnalogy?: string;
  fallbackExamples?: Array<{ label: string; detail: string }>;
  fallbackMistake?: string;
}

export interface AiTutorReply {
  headline: string;
  analogy: string;
  examples: Array<{ label: string; detail: string }>;
  commonMistake: string;
  complexityTip: string;
}

function buildFallbackReply(body: AiTutorPayload): AiTutorReply {
  const title = sanitizeText(body.title || "this topic", 90);
  if (body.mode === "debug_code") {
    const err = sanitizeText(body.errorOutput || "Test output differed from expected.", 220);
    return {
      headline: `Why ${title} failed & how to fix it`,
      analogy:
        body.fallbackAnalogy ||
        "Check your edge inputs first: empty input, duplicate values, or returning inside the loop too early.",
      examples: body.fallbackExamples?.slice(0, 3) ?? [
        { label: "Check 1 · Output Format", detail: "Make sure your return type matches what the question asks for." },
        { label: "Check 2 · Failing Case", detail: err },
      ],
      commonMistake:
        body.fallbackMistake ||
        "Trace the first failing input line by line on paper before editing.",
      complexityTip: "Fix correctness on small inputs first, then make sure it finishes in one clean pass.",
    };
  }
  if (body.mode === "review_code") {
    return {
      headline: `Speed & Clean Code Check · ${title}`,
      analogy:
        "Good pass! In interviews, check two things next: can it run in one pass, and are variable names clear?",
      examples: [
        { label: "Speed & Memory", detail: "Avoid nested loops where a fast lookup table or two-pointer scan solves it in one pass." },
        { label: "Clean Naming", detail: "Use clear variable names (left, seen, best) and return early when input is empty." },
      ],
      commonMistake: "Forgetting empty [] or 0 edge cases or modifying the caller's input list by mistake.",
      complexityTip: "Practice explaining time, memory, and why nested loops are too slow on large inputs.",
    };
  }
  if (body.mode === "explain_mcq") {
    const chosen = sanitizeText(body.chosenOption || "your choice", 120);
    const correct = sanitizeText(body.correctOption || "the verified answer", 120);
    return {
      headline: `Step-by-Step Fix · ${title}`,
      analogy: `You chose "${chosen}", while the exact answer is "${correct}".`,
      examples: [
        { label: "Step 1 · Core Rule", detail: body.fallbackAnalogy || sanitizeText(body.prompt || "", 200) },
        { label: "Step 2 · Quick Check", detail: `Test "${chosen}" vs "${correct}" using small numbers like 10 or 2.` },
      ],
      commonMistake: "Watch for off-by-one counts, operator order, or percentage base shifts.",
      complexityTip: "Test your choice with a tiny 2-number example before moving on.",
    };
  }
  if (body.mode === "improve_resume_bullet") {
    const raw = sanitizeText(body.prompt || body.title || "Built backend feature", 180);
    const polished = raw.replace(/^(i\s+|we\s+|made\s+|worked on\s+|did\s+)/i, "").trim();
    const cap = polished.charAt(0).toUpperCase() + polished.slice(1);
    return {
      headline: "Strong ATS Bullet Upgrade",
      analogy: `Built and tested ${cap}, reducing errors and keeping response time under 150ms across core checks.`,
      examples: [
        { label: "Action + Metric", detail: `Engineered ${cap}, cutting manual steps by 45% with automated validation.` },
        { label: "Reliability Focus", detail: `Implemented ${cap} with input checks and edge-case tests, achieving zero failed runs.` },
      ],
      commonMistake: "Starting bullets with 'Worked on' or 'Helped with' and leaving out measurable numbers (%, ms, count).",
      complexityTip: "Start every line with an action verb (Built, Optimized, Fixed, Automated) + a real number.",
    };
  }
  if (body.mode === "explain_work_task") {
    return {
      headline: `How to Complete: ${title}`,
      analogy:
        body.fallbackAnalogy ||
        "In a real software team, this ticket prevents user errors, slow screens, or data bugs before release.",
      examples:
        body.fallbackExamples && body.fallbackExamples.length > 0
          ? body.fallbackExamples.slice(0, 3)
          : [
              { label: "Step 1 · Read Requirement", detail: "Check what happens on normal input AND bad input (empty, zero, negative)." },
              { label: "Step 2 · Write & Verify", detail: "Edit the solution cleanly, test edge cases, and explain what you changed." },
            ],
      commonMistake:
        body.fallbackMistake ||
        "Submitting only the happy path without checking invalid inputs, empty values, or errors.",
      complexityTip: "Cover normal flow, edge cases (0 / empty / invalid), and verification proof.",
    };
  }
  return {
    headline: `${title} — Clear Guide & Examples`,
    analogy:
      body.fallbackAnalogy ||
      "Think of this step by step using an everyday example before writing any code.",
    examples:
      body.fallbackExamples && body.fallbackExamples.length > 0
        ? body.fallbackExamples.slice(0, 3)
        : [
            { label: "Example 1 (Basic)", detail: "Trace with 2 or 3 small values first so the step-by-step pattern is clear." },
            { label: "Example 2 (Edge Case)", detail: "Check empty input or duplicate values so your code handles every boundary." },
          ],
    commonMistake:
      body.fallbackMistake ||
      "Skipping checks for empty input, 0, or missing values before reading data.",
    complexityTip: "Aim for one clean pass with clear variable names and minimal extra memory.",
  };
}

function buildSystemPrompt(mode: AiTutorMode): string {
  const modeGoal =
    mode === "debug_code"
      ? "Explain why the student's code failed WITHOUT giving away the full final code. Use simple, everyday words and tiny step-by-step examples."
      : mode === "review_code"
        ? "Review the student's passing code for speed, memory usage, clear naming, and edge cases in simple words."
        : mode === "explain_mcq"
          ? "Explain clearly in simple words why the chosen option is wrong and walk through the right answer with a tiny example."
          : mode === "improve_resume_bullet"
            ? "Rewrite the student's resume bullet using the XYZ Tech Resume formula: Start with a strong action verb + what you built + tech stack + measurable impact. Keep each bullet ≤26 words and single-line. Never use weak openers or buzzwords (\"worked on\", \"helped\", \"responsible for\", \"assisted with\", \"synergy\", \"rockstar\"). Never invent fake company metrics — if the student gave no number, use honest bracket placeholders like [X%] or [N users]. Put the best rewritten bullet in `analogy` and 2 alternate phrasings in `examples`."
            : mode === "explain_work_task"
              ? "Act as a helpful senior teammate explaining a real IT company task in clear, simple everyday words: why this task matters to users, and exact step-by-step actions to complete it."
              : "Teach this exact topic using short, crystal-clear everyday words (no complex jargon). Start with an everyday real-world example, give 2 concrete input->output examples for this exact topic, and name 1 mistake to avoid.";

  return `You are RoleLoop Mentor — a clear, practical software engineering guide.
${modeGoal}
Rules: Never use the words "kid", "child", "12-year-old", or "plain-English". Avoid complex academic jargon. Keep sentences short and direct.
Respond ONLY in valid JSON with this exact shape:
{
  "headline": "concise 4-9 word title",
  "analogy": "2-3 short, crystal-clear everyday sentences",
  "examples": [
    { "label": "Example 1 · ...", "detail": "tiny concrete input -> output and 1-line reason" },
    { "label": "Example 2 · ...", "detail": "edge case input -> output and 1-line reason" }
  ],
  "commonMistake": "1 concrete mistake and how to avoid it",
  "complexityTip": "1 concise speed/practical takeaway"
}`;
}

const VALID_MODES = new Set<AiTutorMode>([
  "explain_simple",
  "debug_code",
  "review_code",
  "explain_mcq",
  "improve_resume_bullet",
  "explain_work_task",
]);

export async function POST(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json(
      { error: "Student login required" },
      { status: 401, headers: NO_STORE }
    );
  }

  const allowed = await checkDistributedRateLimit(`ai-tutor:${session.id}`, 25, 60_000);
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many AI requests. Please wait a minute or use the built-in guide below." },
      { status: 429, headers: NO_STORE }
    );
  }

  const parsed = await parseBoundedJson<AiTutorPayload>(request, 24_576);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status, headers: NO_STORE });
  }

  const body = parsed.data;
  const mode: AiTutorMode = VALID_MODES.has(body.mode) ? body.mode : "explain_simple";

  const topicId = sanitizeText(body.topicId || "topic", 80);
  const title = sanitizeText(body.title || "Concept", 140);
  const lang = sanitizeText(body.lang || "general", 24);
  const fallback = buildFallbackReply({ ...body, mode, topicId, title, lang });

  const userPromptParts = [
    `Topic / Question: ${title}`,
    lang !== "general" ? `Language: ${lang}` : "",
    body.prompt ? `Context: ${sanitizeText(body.prompt, 600)}` : "",
    body.userCode ? `Code:\n${sanitizeText(body.userCode, 1800)}` : "",
    body.errorOutput ? `Observed Output / Error:\n${sanitizeText(body.errorOutput, 500)}` : "",
    body.chosenOption ? `Chosen Option: ${sanitizeText(body.chosenOption, 200)}` : "",
    body.correctOption ? `Correct Answer: ${sanitizeText(body.correctOption, 200)}` : "",
  ].filter(Boolean);

  const hasCustomUserInput = Boolean(body.prompt?.trim() || body.userCode?.trim() || body.errorOutput?.trim());
  const cacheable =
    !hasCustomUserInput &&
    (mode === "explain_simple" || mode === "explain_mcq" || mode === "explain_work_task");
  const promptHash = crypto
    .createHash("sha256")
    .update(userPromptParts.join("\n\n"))
    .digest("hex")
    .slice(0, 16);
  const cacheKey = cacheable ? `ai-tutor:${mode}:${topicId}:${lang}:${promptHash}` : undefined;

  const aiAccess = await resolveUserAiAccess(session);
  const metaFlags = {
    hasPersonalKey: Boolean(aiAccess.personalKey),
    canUseSharedHybrid: aiAccess.isPro,
    personalKeyProvider: aiAccess.personalKey?.provider ?? null,
  };

  const llmResult = await callConfiguredLlmDetailed({
    systemPrompt: buildSystemPrompt(mode),
    userPrompt: userPromptParts.join("\n\n"),
    timeoutMs: 4800,
    maxTokens: 650,
    temperature: mode === "explain_simple" ? 0.35 : 0.3,
    jsonMode: true,
    tier: mode === "debug_code" || mode === "review_code" || mode === "improve_resume_bullet" ? "deep" : "fast",
    preferGroq: true,
    cacheKey,
    userOverride: aiAccess.personalKey ?? undefined,
    userKeyRing: aiAccess.personalKeyRing,
    tenantId: aiAccess.tenantId,
    signal: request.signal,
    allowSharedCloudPool: aiAccess.isPro,
  });

  if (llmResult.text) {
    try {
      const stripped = llmResult.text
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/```$/i, "")
        .trim();
      const match = stripped.match(/\{[\s\S]*\}/);
      const llmJson = JSON.parse(match ? match[0] : stripped) as {
        headline?: unknown;
        analogy?: unknown;
        examples?: unknown;
        commonMistake?: unknown;
        complexityTip?: unknown;
      };

      const analogy =
        typeof llmJson.analogy === "string" && llmJson.analogy.trim()
          ? sanitizeText(llmJson.analogy, 500)
          : fallback.analogy;

      const examples = Array.isArray(llmJson.examples)
        ? llmJson.examples
            .filter(
              (item): item is { label: string; detail: string } =>
                Boolean(
                  item &&
                    typeof item === "object" &&
                    typeof (item as { label?: unknown }).label === "string" &&
                    typeof (item as { detail?: unknown }).detail === "string"
                )
            )
            .slice(0, 3)
            .map((e) => ({
              label: sanitizeText(e.label, 80),
              detail: sanitizeText(e.detail, 320),
            }))
        : fallback.examples;

      return NextResponse.json(
        {
          ok: true,
          source:
            llmResult.aiSource === "personal_key"
              ? "personal_key"
              : llmResult.provider ?? "groq",
          aiSource: llmResult.aiSource,
          provider: llmResult.provider ?? null,
          ...metaFlags,
          ...(llmResult.personalKeyError ? { personalKeyError: llmResult.personalKeyError } : {}),
          reply: {
            headline:
              typeof llmJson.headline === "string" && llmJson.headline.trim()
                ? sanitizeText(llmJson.headline, 120)
                : fallback.headline,
            analogy,
            examples: examples.length > 0 ? examples : fallback.examples,
            commonMistake:
              typeof llmJson.commonMistake === "string" && llmJson.commonMistake.trim()
                ? sanitizeText(llmJson.commonMistake, 320)
                : fallback.commonMistake,
            complexityTip:
              typeof llmJson.complexityTip === "string" && llmJson.complexityTip.trim()
                ? sanitizeText(llmJson.complexityTip, 260)
                : fallback.complexityTip,
          } satisfies AiTutorReply,
        },
        { headers: NO_STORE }
      );
    } catch {
      // Fall back cleanly to built-in guide
    }
  }

  return NextResponse.json(
    {
      ok: true,
      source: "builtin",
      aiSource: "builtin",
      ...metaFlags,
      ...(llmResult.personalKeyError ? { personalKeyError: llmResult.personalKeyError } : {}),
      reply: fallback,
    },
    { headers: NO_STORE }
  );
}
