import {
  buildSafeLessonPath,
  getTrackDisplayName,
} from "../domain/camera-prompts";
import type {
  CameraRubric,
  FixItCard,
  InterviewPersonaId,
  InterviewTurnRecord,
  TurnEvaluation,
  VideoPromptRecord,
} from "../domain/camera-types";
import { callConfiguredLlmDetailed } from "./llm-client";

const FAIRNESS_NOTE =
  "Scored strictly on clarity, structure, technical accuracy & problem-solving — never on Indian accent, camera quality, or background.";

function clampScore(value: unknown, fallback = 60): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function safeParseJson<T>(raw: string | null | undefined): T | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const cleaned = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]) as T;
    } catch {
      return null;
    }
  }
}

export function evaluateConceptsDeterministically(
  answerText: string,
  expectedConcepts: string[]
): TurnEvaluation {
  const clean = (answerText || "").trim();
  const lower = clean.toLowerCase();
  const wordCount = clean ? clean.split(/\s+/).length : 0;

  if (wordCount < 4) {
    return {
      coveredConcepts: [],
      missingConcepts: expectedConcepts.slice(0, 5),
      needsHint: true,
      strengthNote: "Take a breath — every strong interview answer starts with one simple idea.",
      gentleNote: `Try starting with one core point around: ${expectedConcepts.slice(0, 2).join(" or ") || "a real project example"}.`,
      scoreEstimate: 22,
    };
  }

  const covered: string[] = [];
  const missing: string[] = [];
  for (const concept of expectedConcepts) {
    const words = concept.toLowerCase().split(/\s+/).filter((w) => w.length >= 2);
    const hit =
      lower.includes(concept.toLowerCase()) ||
      (words.length > 0 && words.every((w) => lower.includes(w)));
    if (hit) covered.push(concept);
    else missing.push(concept);
  }

  const conceptRatio =
    expectedConcepts.length > 0 ? covered.length / expectedConcepts.length : 0.5;
  const lengthBonus = Math.min(28, wordCount * 0.7);
  const scoreEstimate = clampScore(Math.round(conceptRatio * 68 + lengthBonus + 8), 52);
  const needsHint = wordCount < 18 || conceptRatio < 0.35;

  return {
    coveredConcepts: covered,
    missingConcepts: missing.slice(0, 5),
    needsHint,
    strengthNote:
      covered.length > 0
        ? `Good mention of ${covered.slice(0, 2).join(" and ")}.`
        : "Thanks for sharing your initial thought clearly.",
    gentleNote:
      missing.length > 0
        ? `Next, try connecting your answer to ${missing.slice(0, 2).join(" and ")}.`
        : "Solid coverage — add a quick edge case or trade-off to stand out.",
    scoreEstimate,
  };
}

export async function generateTurnReactionAndFollowUp(options: {
  personaId: InterviewPersonaId;
  prompt: VideoPromptRecord;
  previousTurns: InterviewTurnRecord[];
  latestAnswer: string;
  nextTurnNumber: number;
  allowSharedCloudPool: boolean;
  userOverride?: {
    credentialId?: string;
    label?: string;
    provider: "groq" | "gemini" | "openrouter" | "openai" | "nvidia";
    apiKey: string;
  };
  userKeyRing?: Array<{
    credentialId?: string;
    label?: string;
    provider: "groq" | "gemini" | "openrouter" | "openai" | "nvidia";
    apiKey: string;
  }>;
}): Promise<{ evaluation: TurnEvaluation; nextQuestion: string; usedLlm: boolean }> {
  const detEval = evaluateConceptsDeterministically(
    options.latestAnswer,
    options.prompt.expectedConcepts
  );

  const snippet = options.latestAnswer.trim().replace(/\s+/g, " ").slice(0, 90);
  const personaName = options.personaId === "arjun" ? "Arjun (Senior Engineer)" : "Meera (HR Manager)";

  let fallbackNext = "";
  if (detEval.needsHint) {
    const hintTopic = detEval.missingConcepts[0] ?? "a concrete step or example";
    fallbackNext =
      options.personaId === "arjun"
        ? `No worries — let's take a simpler stepping-stone angle. If you focused just on ${hintTopic}, how would you apply it here?`
        : `Take your time! Think of one small project moment — what was the situation, what action did you take, and what happened next?`;
  } else if (snippet) {
    const probe = detEval.missingConcepts[0] ?? "failure mode or edge case";
    fallbackNext =
      options.personaId === "arjun"
        ? `You mentioned "${snippet}". Good start — how would that handle ${probe} if traffic spiked 10x or a request retried twice?`
        : `You shared "${snippet}". What did you personally learn from that experience, and what would you do differently next time?`;
  } else {
    fallbackNext = `Walk me through one concrete example from your project related to ${detEval.missingConcepts[0] ?? "your main contribution"}.`;
  }

  const historyLines = options.previousTurns
    .map(
      (t) =>
        `Turn ${t.turnNumber} Q: ${t.questionText}\nTurn ${t.turnNumber} Student A: ${t.answerText || "(silence / very brief)"}`
    )
    .join("\n\n");

  const llm = await callConfiguredLlmDetailed({
    systemPrompt: `You are ${personaName}, a warm, realistic Indian interviewer running Turn ${options.nextTurnNumber} of 3 with a college graduate.
Rules:
- NEVER mock, scold, or say "WRONG!" harshly.
- Reference what the student ACTUALLY said in their previous answer.
- If their answer was blank, very short, or missed key concepts, give a gentle stepping-stone hint so they can recover.
- NEVER comment on Indian accent, grammar minor slips, camera, or background.
Respond ONLY with valid JSON:
{
  "strengthNote": "1 short encouraging sentence referencing what they got right",
  "gentleNote": "1 short sentence naming the missing concept or angle",
  "needsHint": boolean,
  "scoreEstimate": number (0-100),
  "nextQuestion": "1 natural spoken follow-up question (max 38 words) reacting directly to their answer"
}`,
    userPrompt: `Expected concepts: ${options.prompt.expectedConcepts.join(", ")}\n\n${historyLines}\n\nLatest answer: ${options.latestAnswer || "(blank)"}`,
    jsonMode: true,
    tier: "fast",
    timeoutMs: 12_000,
    maxTokens: 320,
    allowSharedCloudPool: options.allowSharedCloudPool,
    userOverride: options.userOverride,
    userKeyRing: options.userKeyRing,
  });

  const parsed = safeParseJson<{
    strengthNote?: string;
    gentleNote?: string;
    needsHint?: boolean;
    scoreEstimate?: number;
    nextQuestion?: string;
  }>(llm.text);

  if (parsed?.nextQuestion && parsed.nextQuestion.trim().length >= 12) {
    return {
      evaluation: {
        coveredConcepts: detEval.coveredConcepts,
        missingConcepts: detEval.missingConcepts,
        needsHint: typeof parsed.needsHint === "boolean" ? parsed.needsHint : detEval.needsHint,
        strengthNote: parsed.strengthNote?.trim() || detEval.strengthNote,
        gentleNote: parsed.gentleNote?.trim() || detEval.gentleNote,
        scoreEstimate: clampScore(parsed.scoreEstimate, detEval.scoreEstimate),
      },
      nextQuestion: parsed.nextQuestion.trim().slice(0, 320),
      usedLlm: true,
    };
  }

  return {
    evaluation: detEval,
    nextQuestion: fallbackNext,
    usedLlm: false,
  };
}

function buildFallbackModelAnswer(
  prompt: VideoPromptRecord,
  personaId: InterviewPersonaId
): string {
  const concepts = prompt.expectedConcepts.slice(0, 4).join(", ");
  return personaId === "meera"
    ? `Start with the clear situation in 1 sentence, explain the specific action you personally took (calm communication & ownership), and finish with the measurable outcome and what you learned.`
    : `Structure your 30-second answer around the core problem first, then mention ${concepts || "the trade-offs and edge cases"}, and close with how you would verify or monitor it in production.`;
}

export function buildDeterministicRubricAndFixIts(options: {
  personaId: InterviewPersonaId;
  prompt: VideoPromptRecord;
  turns: InterviewTurnRecord[];
}): { rubric: CameraRubric; fixItCards: FixItCard[] } {
  const answeredTurns = options.turns.filter((t) => (t.answerText ?? "").trim().length > 0);
  const avgTurnScore =
    options.turns.length > 0
      ? Math.round(
          options.turns.reduce(
            (sum, t) =>
              sum +
              (t.evaluation?.scoreEstimate ??
                evaluateConceptsDeterministically(t.answerText, options.prompt.expectedConcepts).scoreEstimate),
            0
          ) / options.turns.length
        )
      : 20;

  const wordCounts = options.turns.map((t) => (t.answerText || "").trim().split(/\s+/).filter(Boolean).length);
  const avgWords = wordCounts.length ? wordCounts.reduce((a, b) => a + b, 0) / wordCounts.length : 0;

  const clarity = clampScore(avgWords >= 20 ? 74 + Math.min(18, (avgWords - 20) * 0.4) : 45 + avgWords * 1.2);
  const structure = clampScore(avgTurnScore + (answeredTurns.length >= 2 ? 6 : -8));
  const techDepth = clampScore(avgTurnScore);
  const originality = clampScore(answeredTurns.length > 0 ? Math.min(92, 54 + Math.round(avgWords * 0.6)) : 30);
  const composure = clampScore(answeredTurns.length >= 2 ? 78 : answeredTurns.length === 1 ? 62 : 42);
  const overall = Math.round(
    clarity * 0.2 + structure * 0.2 + techDepth * 0.3 + originality * 0.15 + composure * 0.15
  );

  const lessonPath = buildSafeLessonPath(options.prompt.linkedTrackId, options.prompt.linkedLessonSlug);
  const lessonLabel = getTrackDisplayName(options.prompt.linkedTrackId);

  const fixItCards: FixItCard[] = [];
  for (const t of options.turns) {
    const evalObj =
      t.evaluation ??
      evaluateConceptsDeterministically(t.answerText, options.prompt.expectedConcepts);
    if (evalObj.scoreEstimate < 78 || evalObj.missingConcepts.length > 0 || !t.answerText.trim()) {
      fixItCards.push({
        turnNumber: t.turnNumber,
        questionText: t.questionText,
        whatYouSaid: t.answerText.trim() || "(No spoken answer captured on this turn)",
        whatWasMissing:
          evalObj.missingConcepts.length > 0
            ? `Missing key ideas: ${evalObj.missingConcepts.slice(0, 3).join(", ")}. ${evalObj.gentleNote}`
            : evalObj.gentleNote,
        modelAnswer30s: buildFallbackModelAnswer(options.prompt, options.personaId),
        linkedTrackId: options.prompt.linkedTrackId,
        linkedLessonSlug: options.prompt.linkedLessonSlug,
        linkedLessonPath: lessonPath,
        linkedLessonLabel: lessonLabel,
        retryPrompt: t.questionText,
      });
    }
  }

  return {
    rubric: {
      clarity,
      structure,
      techDepth,
      originality,
      composure,
      overall,
      summary:
        overall >= 75
          ? "Strong, composed interview delivery covering core concepts clearly."
          : overall >= 50
            ? "Solid foundation — tighten structure and hit the missing concepts listed in your Fix-It Cards."
            : "Good warm-up! Review the Fix-It Cards below and retry privately to see your score jump.",
      coachingTips: [
        "Open with a 1-line direct answer before explaining details.",
        options.personaId === "arjun"
          ? `Weave in concrete trade-offs (${options.prompt.expectedConcepts.slice(0, 2).join(", ") || "time/space & edge cases"}).`
          : "Follow Situation → Action → Result so HR hears your personal ownership clearly.",
        "Aim for 30–45 focused seconds per turn — pause briefly if you need a moment to think.",
      ],
      gradedBy: "builtin",
      fairnessNote: FAIRNESS_NOTE,
    },
    fixItCards,
  };
}

export async function gradeCompletedCameraInterview(options: {
  personaId: InterviewPersonaId;
  prompt: VideoPromptRecord;
  turns: InterviewTurnRecord[];
  allowSharedCloudPool: boolean;
  userOverride?: {
    credentialId?: string;
    label?: string;
    provider: "groq" | "gemini" | "openrouter" | "openai" | "nvidia";
    apiKey: string;
  };
  userKeyRing?: Array<{
    credentialId?: string;
    label?: string;
    provider: "groq" | "gemini" | "openrouter" | "openai" | "nvidia";
    apiKey: string;
  }>;
}): Promise<{ rubric: CameraRubric; fixItCards: FixItCard[] }> {
  const fallback = buildDeterministicRubricAndFixIts(options);
  const transcriptBlock = options.turns
    .map(
      (t) =>
        `Turn ${t.turnNumber}\nQuestion: ${t.questionText}\nStudent Answer: ${t.answerText.trim() || "(blank / silent)"}`
    )
    .join("\n\n");

  const llm = await callConfiguredLlmDetailed({
    systemPrompt: `You are a fair, supportive Indian Tier-1 hiring panelist grading a graduate's 3-turn mock interview.
STRICT FAIRNESS: NEVER penalize Indian accent, minor grammar slips, camera quality, or background. Grade ONLY clarity, structure, technical depth, originality, and composure against expected concepts.
Respond ONLY with valid JSON:
{
  "clarity": 0-100,
  "structure": 0-100,
  "techDepth": 0-100,
  "originality": 0-100,
  "composure": 0-100,
  "summary": "1-2 concise plain-English sentences",
  "coachingTips": ["3 crisp actionable tips"],
  "fixItCards": [
    {
      "turnNumber": 1,
      "whatWasMissing": "plain-English gap for this turn",
      "modelAnswer30s": "strong natural 30-second spoken answer (~55-75 words)"
    }
  ]
}`,
    userPrompt: `Persona: ${options.personaId === "arjun" ? "Arjun (Senior Engineer)" : "Meera (HR Manager)"}\nExpected concepts: ${options.prompt.expectedConcepts.join(", ")}\n\n${transcriptBlock}`,
    jsonMode: true,
    tier: "deep",
    timeoutMs: 18_000,
    maxTokens: 900,
    allowSharedCloudPool: options.allowSharedCloudPool,
    userOverride: options.userOverride,
    userKeyRing: options.userKeyRing,
  });

  const parsed = safeParseJson<{
    clarity?: number;
    structure?: number;
    techDepth?: number;
    originality?: number;
    composure?: number;
    summary?: string;
    coachingTips?: string[];
    fixItCards?: Array<{
      turnNumber?: number;
      whatWasMissing?: string;
      modelAnswer30s?: string;
    }>;
  }>(llm.text);

  if (!parsed) return fallback;

  const clarity = clampScore(parsed.clarity, fallback.rubric.clarity);
  const structure = clampScore(parsed.structure, fallback.rubric.structure);
  const techDepth = clampScore(parsed.techDepth, fallback.rubric.techDepth);
  const originality = clampScore(parsed.originality, fallback.rubric.originality);
  const composure = clampScore(parsed.composure, fallback.rubric.composure);
  const overall = Math.round(
    clarity * 0.2 + structure * 0.2 + techDepth * 0.3 + originality * 0.15 + composure * 0.15
  );

  const lessonPath = buildSafeLessonPath(
    options.prompt.linkedTrackId,
    options.prompt.linkedLessonSlug
  );
  const lessonLabel = getTrackDisplayName(options.prompt.linkedTrackId);

  const llmFixByTurn = new Map<number, { whatWasMissing?: string; modelAnswer30s?: string }>();
  if (Array.isArray(parsed.fixItCards)) {
    for (const fc of parsed.fixItCards) {
      if (typeof fc?.turnNumber === "number") {
        llmFixByTurn.set(fc.turnNumber, fc);
      }
    }
  }

  const fixItCards = fallback.fixItCards.map((baseCard) => {
    const override = llmFixByTurn.get(baseCard.turnNumber);
    if (!override) return baseCard;
    return {
      ...baseCard,
      whatWasMissing: override.whatWasMissing?.trim() || baseCard.whatWasMissing,
      modelAnswer30s: override.modelAnswer30s?.trim() || baseCard.modelAnswer30s,
      linkedLessonPath: lessonPath,
      linkedLessonLabel: lessonLabel,
    };
  });

  return {
    rubric: {
      clarity,
      structure,
      techDepth,
      originality,
      composure,
      overall,
      summary: parsed.summary?.trim() || fallback.rubric.summary,
      coachingTips:
        Array.isArray(parsed.coachingTips) && parsed.coachingTips.length > 0
          ? parsed.coachingTips.slice(0, 4).map((s) => String(s).trim()).filter(Boolean)
          : fallback.rubric.coachingTips,
      gradedBy: "llm",
      fairnessNote: FAIRNESS_NOTE,
    },
    fixItCards,
  };
}
