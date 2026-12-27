import {
  buildPersonalizedOpeningQuestion,
  buildSafeLessonPath,
  getCameraPromptById,
  getTrackDisplayName,
  matchPromptByQuestionText,
  SEEDED_CAMERA_PROMPTS,
} from "../domain/camera-prompts";
import type {
  CameraRubric,
  FixItCard,
  ImprovementStep,
  InterviewDifficulty,
  InterviewPersonaId,
  InterviewTurnRecord,
  ResumeContext,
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

export function isSelfIntroTurn(turn: {
  turnNumber: number;
  promptId?: string;
  questionText: string;
}): boolean {
  if (turn.promptId === "self-intro" || turn.promptId === "hr-intro-01") return true;
  if (
    turn.turnNumber === 1 &&
    /(introduce yourself|tell me about yourself)/i.test(turn.questionText || "")
  ) {
    return true;
  }
  return false;
}

function pickQuotedSnippet(answerText: string): string {
  const clean = (answerText || "").trim().replace(/\s+/g, " ");
  if (!clean) return "";
  const words = clean.split(" ").filter((w) => w.length >= 2);
  if (words.length < 3) return clean.slice(0, 32);
  return words.slice(0, 6).join(" ").replace(/[.,;!?]+$/, "");
}

function resolveTurnPrompt(
  turn: InterviewTurnRecord,
  fallbackPrompt: VideoPromptRecord
): VideoPromptRecord {
  if (turn.promptId) {
    const byId = getCameraPromptById(turn.promptId);
    if (byId) return byId;
  }
  const matched = matchPromptByQuestionText(turn.questionText);
  if (matched) return matched;
  return fallbackPrompt;
}

const INTERVIEW_STOP_WORDS = new Set([
  "what", "when", "where", "which", "would", "could", "should", "about", "there", "their",
  "have", "that", "this", "with", "from", "your", "into", "then", "than", "also", "just",
  "tell", "explain", "describe", "please", "great", "good", "nice", "thanks", "thank",
  "question", "next", "answer", "project", "using", "like", "very", "more", "some", "give",
]);

function questionTokenSet(text: string): Set<string> {
  const words = (text || "")
    .toLowerCase()
    .replace(/[^a-z0-9+#\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !INTERVIEW_STOP_WORDS.has(w));
  return new Set(words);
}

/** Harness guard: detect whether a newly generated question repeats an earlier turn. */
export function isDuplicateQuestion(
  candidate: string,
  previousTurns: Array<{ questionText: string }>
): boolean {
  const candTokens = questionTokenSet(candidate);
  if (candTokens.size < 3) return false;
  for (const prev of previousTurns) {
    const prevTokens = questionTokenSet(prev.questionText);
    if (prevTokens.size < 3) continue;
    let overlap = 0;
    for (const tok of candTokens) {
      if (prevTokens.has(tok)) overlap += 1;
    }
    const union = candTokens.size + prevTokens.size - overlap;
    if (union > 0 && overlap / union >= 0.52) return true;
  }
  return false;
}

/** Harness adaptive loop: picks the smartest coaching strategy from resume + live answer quality. */
export function computeAdaptiveHarnessDirective(options: {
  previousTurns: Array<{ questionText: string; answerText: string; evaluation?: TurnEvaluation | null }>;
  latestScore: number;
  latestAnswer: string;
  missingConcepts: string[];
  resumeContext?: ResumeContext | null;
  nextTurnNumber: number;
  personaId: InterviewPersonaId;
}): { mode: "resume_deep_dive" | "probe_deeper" | "step_down_hint" | "followup_gap"; instruction: string } {
  const askedText = options.previousTurns.map((t) => t.questionText.toLowerCase()).join(" ");
  const projects = (options.resumeContext?.projects ?? []).filter(Boolean);
  const skills = (options.resumeContext?.skills ?? []).filter(Boolean);
  const unprobedProject = projects.find(
    (p) => !askedText.includes(p.toLowerCase().slice(0, 12))
  );
  // Word-boundary check so short skills like "OS", "CN", "ML" don't match inside "choose"/"position"/"across"
  const unprobedSkill = skills.find((s) => {
    const escaped = s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return !new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i").test(askedText);
  });

  const latestWordCount = (options.latestAnswer || "").trim().split(/\s+/).filter(Boolean).length;
  // Find the most recent PREVIOUS turn that actually carries an evaluation (skipping the trailing ungraded current turn)
  const lastPrevScore =
    [...options.previousTurns]
      .reverse()
      .find((t) => t.evaluation && typeof t.evaluation.scoreEstimate === "number")
      ?.evaluation?.scoreEstimate ?? null;

  // 1. Resume-grounded probing on early/alternating turns when unprobed items exist
  if (
    (options.nextTurnNumber === 2 || options.nextTurnNumber === 4 || options.nextTurnNumber === 6) &&
    (unprobedProject || unprobedSkill)
  ) {
    const target = unprobedProject
      ? `their resume project "${unprobedProject}" (ask about one real design choice, bug, or trade-off in it)`
      : `their resume skill "${unprobedSkill}" (ask a practical real-world scenario using it)`;
    return {
      mode: "resume_deep_dive",
      instruction: `RESUME DEEP-DIVE: Anchor the next question directly on ${target}. Make it sound like you genuinely read their resume.`,
    };
  }

  // 2. Genuinely blank/very brief answer -> compassionate step-down (avoid keyword bias on real multi-word answers)
  if (latestWordCount < 6) {
    return {
      mode: "step_down_hint",
      instruction:
        options.personaId === "meera"
          ? "ADAPTIVE SUPPORT: Student struggled or stayed brief. Warmly reassure them in 1 line and ask an easier, concrete everyday scenario with a gentle prompt."
          : "ADAPTIVE SUPPORT: Student struggled or stayed brief. Briefly give the core idea in 1 simple line, then step down to one approachable foundational question.",
    };
  }

  // 3. Strong streak -> escalate naturally to trade-offs, failure modes, or scale
  if (options.latestScore >= 80 || (lastPrevScore !== null && lastPrevScore >= 76 && options.latestScore >= 76)) {
    return {
      mode: "probe_deeper",
      instruction:
        options.personaId === "meera"
          ? "ADAPTIVE ESCALATION: Student is doing great! Probe one realistic harder twist (conflict, tight deadline, or ownership trade-off) tied directly to their last answer."
          : "ADAPTIVE ESCALATION: Student is doing great! Ask a sharper follow-up probing ONE edge case, performance bottleneck, or 'why X instead of Y?' trade-off based directly on their last answer.",
    };
  }

  // 4. Mid answer -> follow up on exact missing point naturally
  const gapHint = options.missingConcepts[0];
  return {
    mode: "followup_gap",
    instruction: gapHint
      ? `ADAPTIVE FOLLOW-UP: Acknowledge what was right, then ask a natural follow-up specifically checking their understanding of "${gapHint}" (or a real example of what they just mentioned).`
      : "ADAPTIVE FOLLOW-UP: Acknowledge the strongest detail in their latest answer and ask a connected 1-step follow-up question.",
  };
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
        ? `To make this stronger, also mention ${missing.slice(0, 2).join(" and ")}.`
        : "Solid coverage — add a quick edge case or real example to stand out.",
    scoreEstimate,
  };
}

export async function generateTurnReactionAndFollowUp(options: {
  personaId: InterviewPersonaId;
  prompt: VideoPromptRecord;
  nextPrompt?: VideoPromptRecord;
  resumeContext?: ResumeContext | null;
  focusTopics?: string[];
  difficulty?: InterviewDifficulty;
  targetRole?: string;
  maxTurns?: number;
  completedTurnNumber?: number;
  previousTurns: InterviewTurnRecord[];
  latestAnswer: string;
  nextTurnNumber: number;
  allowSharedCloudPool: boolean;
  userOverride?: {
    credentialId?: string;
    label?: string;
    provider: "groq" | "gemini" | "openrouter" | "openai" | "nvidia" | "deepseek";
    apiKey: string;
  };
  userKeyRing?: Array<{
    credentialId?: string;
    label?: string;
    provider: "groq" | "gemini" | "openrouter" | "openai" | "nvidia" | "deepseek";
    apiKey: string;
  }>;
}): Promise<{
  evaluation: TurnEvaluation;
  nextQuestion: string;
  usedLlm: boolean;
  aiProvider?: string;
}> {
  const isIntro = options.completedTurnNumber === 1;
  const expectedForEval = isIntro
    ? ["name", "branch", "year", "skill", "project"]
    : options.prompt.expectedConcepts;
  const detEval = evaluateConceptsDeterministically(options.latestAnswer, expectedForEval);

  const personaName =
    options.personaId === "arjun" ? "Arjun (Senior Engineer)" : "Meera (HR Manager)";
  const hasResume = Boolean(
    options.resumeContext &&
      (options.resumeContext.source === "resume_upload" ||
        options.resumeContext.source === "combined" ||
        options.resumeContext.projects.length > 0)
  );
  const modeForPrompt = options.personaId === "arjun" ? "tech_interview" : "hr_interview";
  const totalTurns = options.maxTurns ?? 10;
  const snippet = pickQuotedSnippet(options.latestAnswer);

  const nextTargetPrompt = options.nextPrompt ?? options.prompt;
  let fallbackNext = "";
  if (isIntro) {
    const mainQ =
      hasResume || options.difficulty === "project_deep_dive"
        ? buildPersonalizedOpeningQuestion({
            mode: modeForPrompt,
            basePrompt: nextTargetPrompt,
            skills: options.resumeContext?.skills ?? [],
            projects: options.resumeContext?.projects ?? [],
          })
        : nextTargetPrompt.promptText;
    const ackIntro = snippet
      ? `Nice to meet you! Thanks for sharing "${snippet}..."`
      : `Nice to meet you! Tip: keep your intro short — name, branch, and one skill or project.`;
    fallbackNext = `${ackIntro} Let's start with your first ${
      modeForPrompt === "hr_interview" ? "question" : "technical question"
    }: ${mainQ}`;
  } else {
    const ack =
      options.latestAnswer.trim().length < 8
        ? "No worries at all — I've saved the answer in your report so you can practice it later."
        : detEval.needsHint
          ? `Got it${snippet ? ` when you mentioned "${snippet}"` : ""}. One quick note: remember ${
              detEval.missingConcepts[0] ?? "to give a simple example"
            }.`
          : `Nice answer${
              detEval.coveredConcepts[0] ? ` mentioning ${detEval.coveredConcepts[0]}` : ""
            }!`;
    fallbackNext = `${ack} Next question: ${nextTargetPrompt.promptText}`;
  }

  const historyLines = options.previousTurns
    .slice(-4)
    .map(
      (t) =>
        `Turn ${t.turnNumber} Q: ${t.questionText}\nTurn ${t.turnNumber} Student A: ${
          t.answerText || "(silence / very brief)"
        }`
    )
    .join("\n\n");

  const alreadyAskedQuestions = options.previousTurns
    .map((t) => `- Turn ${t.turnNumber}: ${t.questionText.slice(0, 140)}`)
    .join("\n");

  const hasResumeContext = hasResume || (options.resumeContext?.skills?.length ?? 0) > 0;
  const adaptive = computeAdaptiveHarnessDirective({
    previousTurns: options.previousTurns,
    latestScore: detEval.scoreEstimate,
    latestAnswer: options.latestAnswer,
    missingConcepts: detEval.missingConcepts,
    resumeContext: hasResumeContext ? options.resumeContext : null,
    nextTurnNumber: options.nextTurnNumber,
    personaId: options.personaId,
  });

  const llm = await callConfiguredLlmDetailed({
    systemPrompt: `You are ${personaName}, a real, friendly, sharp Indian software interviewer running Turn ${options.nextTurnNumber} of ${totalTurns} with a college graduate.

Candidate setup:
- Target role: ${options.targetRole || "Software Engineer Fresher"}
- Focus areas: ${(options.focusTopics ?? []).join(", ") || (modeForPrompt === "hr_interview" ? "HR & behavioral" : "Java, SQL & Core CS")}
- Difficulty: ${options.difficulty || "beginner"}

HARNESS DIRECTIVE FOR THIS TURN:
${adaptive.instruction}

YOUR JOB (act like a REAL human interviewer — NOT a scripted bot):
1. Judge the student's latest answer by REAL MEANING (accept simple everyday English and synonyms; do NOT fail someone just for missing exact textbook words).
   - Strong & factually correct -> scoreEstimate 78-95, praise the exact point they nailed!
   - Partially right -> scoreEstimate 50-75, confirm what was right and mention 1 missing point politely.
   - Wrong or blank -> scoreEstimate 15-45, gently correct the mistake in 1 simple sentence (never say "WRONG!" harshly).
2. INVENT a BRAND-NEW, natural next question dynamically (NEVER repeat any question already asked below!).
   - Follow the HARNESS DIRECTIVE above so every turn feels genuinely reactive to their resume AND their previous answer.
   - Use "${nextTargetPrompt.domain}" only as a loose fallback inspiration if you need a fresh topic — DO NOT blindly copy the same textbook question every round.
3. Keep sentences short, warm, and VERY SIMPLE everyday English (max 42 words total for nextQuestion).
4. NEVER penalize Indian accent, small grammar slips, camera quality, or background.

Respond ONLY with valid JSON:
{
  "strengthNote": "1 short honest sentence referencing what they actually said",
  "gentleNote": "1 short plain-English correction or next improvement tip",
  "needsHint": boolean,
  "scoreEstimate": number (0-100),
  "nextQuestion": "1 short natural reaction + 1 fresh dynamic question in simple English (max 42 words)"
}`,
    userPrompt: `Resume/portfolio skills: ${(options.resumeContext?.skills ?? []).join(", ") || "none shared"}\nProjects: ${(options.resumeContext?.projects ?? []).join(" | ") || "none shared"}\n\nAlready asked (DO NOT REPEAT):\n${alreadyAskedQuestions || "(none yet)"}\n\nRecent conversation:\n${historyLines}\n\nLatest answer to judge now: ${options.latestAnswer || "(blank / silent)"}`,
    jsonMode: true,
    tier: "fast",
    preferGroq: true,
    timeoutMs: 6_500,
    maxTokens: 240,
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
    const candidateQ = parsed.nextQuestion.trim().slice(0, 340);
    let finalNextQuestion = candidateQ;
    if (isDuplicateQuestion(candidateQ, options.previousTurns)) {
      if (!isDuplicateQuestion(fallbackNext, options.previousTurns)) {
        finalNextQuestion = fallbackNext;
      } else {
        const fresh = SEEDED_CAMERA_PROMPTS.find(
          (p) =>
            p.isActive &&
            p.mode === modeForPrompt &&
            !isDuplicateQuestion(p.promptText, options.previousTurns)
        );
        finalNextQuestion = fresh ? `Next question: ${fresh.promptText}` : fallbackNext;
      }
    }
    return {
      evaluation: {
        coveredConcepts: detEval.coveredConcepts,
        missingConcepts: detEval.missingConcepts,
        needsHint: typeof parsed.needsHint === "boolean" ? parsed.needsHint : detEval.needsHint,
        strengthNote: parsed.strengthNote?.trim() || detEval.strengthNote,
        gentleNote: parsed.gentleNote?.trim() || detEval.gentleNote,
        scoreEstimate: clampScore(parsed.scoreEstimate, detEval.scoreEstimate),
      },
      nextQuestion: finalNextQuestion,
      usedLlm: true,
      aiProvider: llm.provider,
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
  personaId: InterviewPersonaId,
  isSelfIntro = false
): string {
  if (isSelfIntro) {
    return `Hi, I am [Your Name], a final-year [Branch] student focused on [Java / SQL / React]. Recently I built [Project Name], where I solved [simple problem]. I am excited to start my career as a fresher software engineer.`;
  }
  if (prompt.modelAnswer30s) {
    return prompt.modelAnswer30s;
  }
  const concepts = prompt.expectedConcepts.slice(0, 4).join(", ");
  return personaId === "meera"
    ? `Start with the clear situation in 1 sentence, explain the specific action you personally took (calm communication & ownership), and finish with the outcome and what you learned.`
    : `Start with a 1-line direct definition, then explain ${concepts || "the main idea and trade-off"} clearly, and close with one short real example.`;
}

function buildStrengthsAndGapsFromTurns(options: {
  personaId: InterviewPersonaId;
  prompt: VideoPromptRecord;
  turns: InterviewTurnRecord[];
  fixItCards: FixItCard[];
}): {
  strengths: string[];
  missingAreas: string[];
  improvementPlan: ImprovementStep[];
} {
  const strengths: string[] = [];
  const missingAreas: string[] = [];
  const improvementMap = new Map<string, ImprovementStep>();

  for (const t of options.turns) {
    const isIntro = isSelfIntroTurn(t);
    const turnPrompt = resolveTurnPrompt(t, options.prompt);
    const expected = isIntro
      ? ["name", "branch", "year", "skill", "project"]
      : turnPrompt.expectedConcepts;
    const evalObj = t.evaluation ?? evaluateConceptsDeterministically(t.answerText, expected);
    const topicLabel = isIntro ? "Self Introduction" : getTrackDisplayName(turnPrompt.linkedTrackId);

    if (t.answerText.trim() && evalObj.scoreEstimate >= 68) {
      const covered =
        evalObj.coveredConcepts.length > 0
          ? ` (covered ${evalObj.coveredConcepts.slice(0, 2).join(", ")})`
          : "";
      strengths.push(`Turn ${t.turnNumber} (${topicLabel}): ${evalObj.strengthNote}${covered}`);
    } else if (!t.answerText.trim()) {
      missingAreas.push(
        `Turn ${t.turnNumber} (${topicLabel}): No spoken answer was captured — practice speaking one short 20-second answer first.`
      );
    } else if (evalObj.missingConcepts.length > 0) {
      missingAreas.push(
        `Turn ${t.turnNumber} (${topicLabel}): Missed ${evalObj.missingConcepts.slice(0, 2).join(" & ")}.`
      );
    }

    if (evalObj.scoreEstimate < 78 || !t.answerText.trim()) {
      const key = isIntro ? "self-intro" : turnPrompt.linkedTrackId;
      if (!improvementMap.has(key)) {
        const path = buildSafeLessonPath(turnPrompt.linkedTrackId, turnPrompt.linkedLessonSlug);
        const label = getTrackDisplayName(turnPrompt.linkedTrackId);
        improvementMap.set(key, {
          title: isIntro ? "Polish your 30-second Self Intro" : `Revise ${label}`,
          action: isIntro
            ? "Use the 3-line formula: Name & branch → 2 strongest skills → 1 project you built."
            : `Review "${expected.slice(0, 3).join(", ")}" and retry Turn ${t.turnNumber} aloud using the model answer.`,
          lessonPath: path,
          lessonLabel: `Open ${label}`,
        });
      }
    }
  }

  if (strengths.length === 0) {
    const anySpoken = options.turns.some((t) => t.answerText.trim().length > 0);
    strengths.push(
      anySpoken
        ? "You showed up and attempted the questions under live timer pressure — that builds real interview confidence."
        : "Good first setup! Next round, speak into your mic (or type in the backup box) so we can highlight your strong answers."
    );
  }

  if (missingAreas.length === 0) {
    missingAreas.push(
      "No major missing concepts detected in this round — focus next on adding concise real-world examples and edge cases."
    );
  }

  const improvementPlan = Array.from(improvementMap.values()).slice(0, 4);
  if (improvementPlan.length === 0) {
    improvementPlan.push({
      title: "Level up to Placement Ready",
      action:
        options.personaId === "arjun"
          ? "Try a Placement Ready round with scenario & project deep-dive questions to stretch your depth."
          : "Record a Verified Camera round and pin your strongest take to your RoleLoop portfolio.",
      lessonPath: buildSafeLessonPath(options.prompt.linkedTrackId, options.prompt.linkedLessonSlug),
      lessonLabel: `Explore ${getTrackDisplayName(options.prompt.linkedTrackId)}`,
    });
  }

  return {
    strengths: strengths.slice(0, 5),
    missingAreas: missingAreas.slice(0, 5),
    improvementPlan,
  };
}

export function buildDeterministicRubricAndFixIts(options: {
  personaId: InterviewPersonaId;
  prompt: VideoPromptRecord;
  turns: InterviewTurnRecord[];
}): { rubric: CameraRubric; fixItCards: FixItCard[] } {
  const answeredTurns = options.turns.filter((t) => (t.answerText ?? "").trim().length > 0);

  const perTurnScores = options.turns.map((t) => {
    const isIntro = isSelfIntroTurn(t);
    const turnPrompt = resolveTurnPrompt(t, options.prompt);
    const expected = isIntro
      ? ["name", "branch", "year", "skill", "project"]
      : turnPrompt.expectedConcepts;
    return (
      t.evaluation?.scoreEstimate ??
      evaluateConceptsDeterministically(t.answerText, expected).scoreEstimate
    );
  });

  const avgTurnScore =
    perTurnScores.length > 0
      ? Math.round(perTurnScores.reduce((sum, s) => sum + s, 0) / perTurnScores.length)
      : 20;

  const wordCounts = options.turns.map(
    (t) => (t.answerText || "").trim().split(/\s+/).filter(Boolean).length
  );
  const avgWords = wordCounts.length
    ? wordCounts.reduce((a, b) => a + b, 0) / wordCounts.length
    : 0;

  const clarity = clampScore(
    avgWords >= 20 ? 74 + Math.min(18, (avgWords - 20) * 0.4) : 45 + avgWords * 1.2
  );
  const structure = clampScore(avgTurnScore + (answeredTurns.length >= 2 ? 6 : -8));
  const techDepth = clampScore(avgTurnScore);
  const originality = clampScore(
    answeredTurns.length > 0 ? Math.min(92, 54 + Math.round(avgWords * 0.6)) : 30
  );
  const composure = clampScore(
    answeredTurns.length >= Math.min(3, options.turns.length)
      ? 80
      : answeredTurns.length >= 1
        ? 64
        : 42
  );
  const overall = Math.round(
    clarity * 0.2 + structure * 0.2 + techDepth * 0.3 + originality * 0.15 + composure * 0.15
  );

  const fixItCards: FixItCard[] = [];
  for (const t of options.turns) {
    const isSelfIntro = isSelfIntroTurn(t);
    const turnPrompt = resolveTurnPrompt(t, options.prompt);
    const expected = isSelfIntro
      ? ["name", "branch", "year", "skill", "project"]
      : turnPrompt.expectedConcepts;
    const evalObj =
      t.evaluation ?? evaluateConceptsDeterministically(t.answerText, expected);
    if (evalObj.scoreEstimate < 78 || evalObj.missingConcepts.length > 0 || !t.answerText.trim()) {
      const turnLessonPath = buildSafeLessonPath(
        turnPrompt.linkedTrackId,
        turnPrompt.linkedLessonSlug
      );
      const turnLessonLabel = getTrackDisplayName(turnPrompt.linkedTrackId);
      fixItCards.push({
        turnNumber: t.turnNumber,
        questionText: t.questionText,
        whatYouSaid: t.answerText.trim() || "(No spoken answer captured on this turn)",
        whatWasMissing: isSelfIntro
          ? "In a strong Self Intro, include your name, college year/branch, 1–2 main skills, and one project or learning goal."
          : evalObj.missingConcepts.length > 0
            ? `Missing key ideas: ${evalObj.missingConcepts.slice(0, 3).join(", ")}. ${evalObj.gentleNote}`
            : evalObj.gentleNote,
        modelAnswer30s: buildFallbackModelAnswer(turnPrompt, options.personaId, isSelfIntro),
        linkedTrackId: turnPrompt.linkedTrackId,
        linkedLessonSlug: turnPrompt.linkedLessonSlug,
        linkedLessonPath: turnLessonPath,
        linkedLessonLabel: turnLessonLabel,
        retryPrompt: t.questionText,
      });
    }
  }

  const insights = buildStrengthsAndGapsFromTurns({
    personaId: options.personaId,
    prompt: options.prompt,
    turns: options.turns,
    fixItCards,
  });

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
            ? "Solid foundation — tighten structure and review the missing concepts below to push above 80."
            : "Good warm-up! Read the correct answers below, review the linked lessons, and retry privately.",
      coachingTips: [
        "Open with a 1-line direct answer before explaining details.",
        options.personaId === "arjun"
          ? `Connect concepts to a real example or trade-off (${options.prompt.expectedConcepts.slice(0, 2).join(", ") || "why you chose this approach"}).`
          : "Follow Situation → Action → Result so HR hears your personal ownership clearly.",
        "Aim for 25–45 focused seconds per question — pause briefly if you need a second to think.",
      ],
      strengths: insights.strengths,
      missingAreas: insights.missingAreas,
      improvementPlan: insights.improvementPlan,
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
  focusTopics?: string[];
  difficulty?: InterviewDifficulty;
  targetRole?: string;
  allowSharedCloudPool: boolean;
  userOverride?: {
    credentialId?: string;
    label?: string;
    provider: "groq" | "gemini" | "openrouter" | "openai" | "nvidia" | "deepseek";
    apiKey: string;
  };
  userKeyRing?: Array<{
    credentialId?: string;
    label?: string;
    provider: "groq" | "gemini" | "openrouter" | "openai" | "nvidia" | "deepseek";
    apiKey: string;
  }>;
}): Promise<{ rubric: CameraRubric; fixItCards: FixItCard[] }> {
  const fallback = buildDeterministicRubricAndFixIts(options);
  const transcriptBlock = options.turns
    .map(
      (t) =>
        `Turn ${t.turnNumber}\nQuestion: ${t.questionText}\nStudent Answer: ${
          t.answerText.trim() || "(blank / silent)"
        }`
    )
    .join("\n\n");

  const llm = await callConfiguredLlmDetailed({
    systemPrompt: `You are a fair, friendly Indian hiring mentor giving a detailed, honest report after a graduate's interview.
Target role: ${options.targetRole || "Software Engineer Fresher"}
Focus areas: ${(options.focusTopics ?? []).join(", ") || options.prompt.domain}
Level: ${options.difficulty || "beginner"}

Rules:
- Write EVERYTHING in VERY SIMPLE, clear everyday English.
- Be specific: quote or reference actual turn numbers and what the student said.
- Clearly separate: (1) where they are good ("strengths"), (2) what they are missing ("missingAreas"), and (3) how to improve ("improvementPlan").
- For EVERY turn that had a mistake, missing point, or blank answer, create a Fix-It Card with the exact simple correct answer.
- NEVER penalize Indian accent, small grammar slips, camera quality, or background.

Respond ONLY with valid JSON:
{
  "clarity": 0-100,
  "structure": 0-100,
  "techDepth": 0-100,
  "originality": 0-100,
  "composure": 0-100,
  "summary": "1-2 short clear sentences summarizing performance and next step",
  "strengths": ["2-4 specific things the student did well"],
  "missingAreas": ["2-4 specific gaps or mistakes across the round"],
  "improvementPlan": [
    { "title": "Short step title", "action": "Concrete 1-sentence action to practice" }
  ],
  "coachingTips": ["3 short study notes easy to remember"],
  "fixItCards": [
    {
      "turnNumber": 1,
      "whatWasMissing": "simple plain-English explanation of what was wrong or missing",
      "modelAnswer30s": "correct, easy-to-remember 30-second spoken answer (~45-65 words in simple English)"
    }
  ]
}`,
    userPrompt: `Persona: ${
      options.personaId === "arjun" ? "Arjun (Senior Engineer)" : "Meera (HR Manager)"
    }\n\n${transcriptBlock}`,
    jsonMode: true,
    tier: "deep",
    timeoutMs: 20_000,
    maxTokens: 1200,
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
    strengths?: string[];
    missingAreas?: string[];
    improvementPlan?: Array<{ title?: string; action?: string }>;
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

  const llmFixByTurn = new Map<number, { whatWasMissing?: string; modelAnswer30s?: string }>();
  if (Array.isArray(parsed.fixItCards)) {
    for (const fc of parsed.fixItCards) {
      if (typeof fc?.turnNumber === "number") {
        llmFixByTurn.set(fc.turnNumber, fc);
      }
    }
  }

  // Keep each card's OWN accurate per-turn lesson link (never overwrite with Turn 1's track!)
  const fixItCards = fallback.fixItCards.map((baseCard) => {
    const override = llmFixByTurn.get(baseCard.turnNumber);
    if (!override) return baseCard;
    return {
      ...baseCard,
      whatWasMissing: override.whatWasMissing?.trim() || baseCard.whatWasMissing,
      modelAnswer30s: override.modelAnswer30s?.trim() || baseCard.modelAnswer30s,
    };
  });

  const mergedImprovementPlan: ImprovementStep[] =
    Array.isArray(parsed.improvementPlan) && parsed.improvementPlan.length > 0
      ? parsed.improvementPlan
          .slice(0, 4)
          .map((item, idx) => {
            const fallbackItem = fallback.rubric.improvementPlan?.[idx];
            return {
              title: String(item?.title ?? fallbackItem?.title ?? "Practice Next").trim(),
              action: String(item?.action ?? fallbackItem?.action ?? "").trim(),
              lessonPath: fallbackItem?.lessonPath,
              lessonLabel: fallbackItem?.lessonLabel,
            };
          })
          .filter((item) => item.action.length > 0)
      : fallback.rubric.improvementPlan ?? [];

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
      strengths:
        Array.isArray(parsed.strengths) && parsed.strengths.length > 0
          ? parsed.strengths.slice(0, 5).map((s) => String(s).trim()).filter(Boolean)
          : fallback.rubric.strengths,
      missingAreas:
        Array.isArray(parsed.missingAreas) && parsed.missingAreas.length > 0
          ? parsed.missingAreas.slice(0, 5).map((s) => String(s).trim()).filter(Boolean)
          : fallback.rubric.missingAreas,
      improvementPlan: mergedImprovementPlan,
      gradedBy: "llm",
      fairnessNote: FAIRNESS_NOTE,
    },
    fixItCards,
  };
}
