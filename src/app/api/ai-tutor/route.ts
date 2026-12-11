import { NextResponse } from "next/server";
import {
  parseBoundedJson,
  readVerifiedSessionFromRequest,
  sanitizeText,
} from "../../../domain/security";
import { callConfiguredLlm } from "../../../lib/llm-client";
import { checkDistributedRateLimit } from "../../../repositories/auth-state";

const NO_STORE = { "Cache-Control": "no-store" };

export type AiTutorMode = "explain_simple" | "debug_code" | "review_code" | "explain_mcq";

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
  const title = sanitizeText(body.title || "this concept", 90);
  if (body.mode === "debug_code") {
    const err = sanitizeText(body.errorOutput || "Test output differed from expected.", 220);
    return {
      headline: `Why ${title} failed & how to fix it`,
      analogy:
        body.fallbackAnalogy ||
        "Check your boundary conditions first: empty input, duplicate values, or returning inside the loop too early.",
      examples: body.fallbackExamples?.slice(0, 3) ?? [
        { label: "Check 1 · Output Type", detail: "Verify your return type matches expected format (list vs int vs boolean)." },
        { label: "Check 2 · Failing Run", detail: err },
      ],
      commonMistake:
        body.fallbackMistake ||
        "Trace the first failing input line-by-line on paper before editing.",
      complexityTip: "Fix correctness on small inputs first, then verify linear O(n) runtime.",
    };
  }
  if (body.mode === "review_code") {
    return {
      headline: `Complexity & Clean Code Review · ${title}`,
      analogy:
        "Great pass! Interviewers look for two things next: single-pass complexity and clean edge-case guards.",
      examples: [
        { label: "Time & Space", detail: "Ensure you avoid nested scans where a HashMap/two-pointer works in O(n)." },
        { label: "Readability", detail: "Keep variable names descriptive (`left`, `seen`, `best`) and return early on empty input." },
      ],
      commonMistake: "Forgetting empty `[]` / `0` edge cases or mutating caller inputs unexpectedly.",
      complexityTip: "Be ready to explain Time, Space, and why brute-force times out at 10^5 items.",
    };
  }
  if (body.mode === "explain_mcq") {
    const chosen = sanitizeText(body.chosenOption || "your choice", 120);
    const correct = sanitizeText(body.correctOption || "the verified answer", 120);
    return {
      headline: `Step-by-Step Fix · ${title}`,
      analogy: `You picked "${chosen}", whereas the exact answer is "${correct}".`,
      examples: [
        { label: "Step 1 · Core Rule", detail: body.fallbackAnalogy || sanitizeText(body.prompt || "", 200) },
        { label: "Step 2 · Eliminate Traps", detail: `Compare "${chosen}" against "${correct}" on a tiny 2-value test.` },
      ],
      commonMistake: "Watch for off-by-one counts, operator precedence, or percentage base shifts.",
      complexityTip: "Double-check with a small plug-in number (like 100 or n=2) before locking an MCQ.",
    };
  }
  return {
    headline: `${title} — Kid-Friendly Guide + Examples`,
    analogy:
      body.fallbackAnalogy ||
      "Think of this step by step using a simple everyday example before writing any syntax.",
    examples:
      body.fallbackExamples && body.fallbackExamples.length > 0
        ? body.fallbackExamples.slice(0, 3)
        : [
            { label: "Example 1 (Basic)", detail: "Trace with 2-3 small numbers first so you see the pattern clearly." },
            { label: "Example 2 (Edge)", detail: "Test empty input or duplicate values so nothing breaks." },
          ],
    commonMistake:
      body.fallbackMistake ||
      "Skipping edge-case checks (`empty`, `0`, `null`) or modifying state before reading it.",
    complexityTip: "Aim for a single clean pass (`O(n)`) with minimal extra memory.",
  };
}

function buildSystemPrompt(mode: AiTutorMode): string {
  const modeGoal =
    mode === "debug_code"
      ? "Explain why the student's code failed WITHOUT pasting the full final solution code. Give clear debugging hints and concrete small input examples."
      : mode === "review_code"
        ? "Review the student's passing code for Big-O time/space complexity, cleaner naming, and any edge cases an interviewer would probe."
        : mode === "explain_mcq"
          ? "Explain clearly in simple language why the student's chosen option is wrong and walk through reaching the right answer with a tiny concrete example."
          : "Teach the concept so clearly even a 12-year-old understands it: start with an everyday real-world analogy, then give 2-3 concrete tiny examples with exact inputs and outputs, plus 1 common mistake.";

  return `You are RoleLoop AI Tutor — a warm, ultra-clear coding & CS teacher helping beginner and placement-prep students.
${modeGoal}
Respond ONLY in valid JSON with this exact shape:
{
  "headline": "concise 4-9 word title",
  "analogy": "2-3 crystal clear plain-English sentences (everyday analogy for beginners)",
  "examples": [
    { "label": "Example 1 · ...", "detail": "exact tiny input -> output and 1-line why" },
    { "label": "Example 2 · ...", "detail": "edge or tricky input -> output and 1-line why" }
  ],
  "commonMistake": "1 concrete mistake beginners make and how to avoid it",
  "complexityTip": "1 concise Big-O or practical interview takeaway"
}`;
}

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
      { error: "AI Tutor rate limit reached. Wait a minute or use the built-in examples below." },
      { status: 429, headers: NO_STORE }
    );
  }

  const parsed = await parseBoundedJson<AiTutorPayload>(request, 24_576);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status, headers: NO_STORE });
  }

  const body = parsed.data;
  const mode: AiTutorMode =
    body.mode === "debug_code" ||
    body.mode === "review_code" ||
    body.mode === "explain_mcq"
      ? body.mode
      : "explain_simple";

  const topicId = sanitizeText(body.topicId || "topic", 80);
  const title = sanitizeText(body.title || "Concept", 140);
  const lang = sanitizeText(body.lang || "general", 24);
  const fallback = buildFallbackReply({ ...body, mode, topicId, title, lang });

  const cacheable = mode === "explain_simple" || mode === "explain_mcq";
  const cacheKey = cacheable
    ? `ai-tutor:${mode}:${topicId}:${lang}:${sanitizeText(body.chosenOption ?? "", 40)}`
    : undefined;

  const userPromptParts = [
    `Topic / Question: ${title}`,
    lang !== "general" ? `Language: ${lang}` : "",
    body.prompt ? `Problem/Lesson Context: ${sanitizeText(body.prompt, 500)}` : "",
    body.userCode ? `Student Code:\n${sanitizeText(body.userCode, 1800)}` : "",
    body.errorOutput ? `Observed Output / Failure:\n${sanitizeText(body.errorOutput, 500)}` : "",
    body.chosenOption ? `Student Chosen Option: ${sanitizeText(body.chosenOption, 200)}` : "",
    body.correctOption ? `Correct Answer: ${sanitizeText(body.correctOption, 200)}` : "",
  ].filter(Boolean);

  const rawLlm = await callConfiguredLlm({
    systemPrompt: buildSystemPrompt(mode),
    userPrompt: userPromptParts.join("\n\n"),
    timeoutMs: 4800,
    maxTokens: 650,
    temperature: mode === "explain_simple" ? 0.35 : 0.3,
    jsonMode: true,
    tier: mode === "debug_code" || mode === "review_code" ? "deep" : "fast",
    preferGroq: true,
    cacheKey,
  });

  if (rawLlm) {
    try {
      const stripped = rawLlm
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
          source: "groq",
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
      // Fall back cleanly to built-in deep guide
    }
  }

  return NextResponse.json(
    {
      ok: true,
      source: "builtin",
      reply: fallback,
    },
    { headers: NO_STORE }
  );
}
