import type { AnyVisualLesson } from "./visual-syllabus/types";

export interface TopicQuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

function cleanSnippet(text: string | undefined, fallback: string, maxLen = 110): string {
  const cleaned = (text || "").replace(/`+/g, "").replace(/\s+/g, " ").trim();
  if (!cleaned) return fallback;
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trim()}…`;
}

/**
 * Generates a deterministic 3-question real-time comprehension & product-scenario quiz
 * for any Visual Learning lesson. Students must score at least 2/3 to mark the topic
 * mastered and earn real Learning Points (opening and closing a lesson awards 0 points).
 */
export function buildRealTimeTopicQuiz(
  lesson: AnyVisualLesson,
  trackTitle: string
): TopicQuizQuestion[] {
  const firstStep = lesson.steps[0];
  const lastStep = lesson.steps[lesson.steps.length - 1] ?? firstStep;

  const firstNotice =
    firstStep && "notice" in firstStep
      ? firstStep.notice
      : firstStep && "explanation" in firstStep
        ? firstStep.explanation
        : "";
  const lastExplanation =
    lastStep && "explanation" in lastStep
      ? lastStep.explanation
      : firstStep && "explanation" in firstStep
        ? firstStep.explanation
        : "";

  const q1Correct = cleanSnippet(
    firstNotice || firstStep?.title,
    `Apply ${lesson.title} cleanly before scaling to production.`
  );
  const q2Correct = cleanSnippet(
    lastExplanation,
    `Verify ${lesson.title} with real inputs and edge cases before shipping.`
  );

  // Deterministic option rotation based on lesson id hash so correct answer isn't always index 0
  let hash = 0;
  for (let i = 0; i < lesson.id.length; i++) {
    hash = (hash * 31 + lesson.id.charCodeAt(i)) >>> 0;
  }

  const rotate = (
    correct: string,
    distractors: [string, string, string],
    offset: number
  ): { options: string[]; correctIndex: number } => {
    const idx = (hash + offset) % 4;
    const options = [...distractors];
    options.splice(idx, 0, correct);
    return { options, correctIndex: idx };
  };

  const q1 = rotate(
    q1Correct,
    [
      "Ignore input validation and hardcode one static response for every user.",
      "Disable error checks so failures stay hidden in production logs.",
      "Copy random code snippets without checking types, state, or output.",
    ],
    0
  );

  const q2 = rotate(
    q2Correct,
    [
      "Skip testing edge cases because the happy path worked once locally.",
      "Store all sensitive user secrets in plain client-side browser storage.",
      "Restart the entire database whenever a single user request fails.",
    ],
    1
  );

  const q3 = rotate(
    `Trace how ${lesson.title} behaves on real user traffic & edge cases in ${trackTitle}.`,
    [
      `Avoid using ${lesson.title} in real projects and only memorize its textbook name.`,
      "Deploy straight to production without running unit tests or checking outputs.",
      "Remove all logging and monitoring so the app appears faster.",
    ],
    2
  );

  return [
    {
      id: `${lesson.id}-q1`,
      prompt: `Core Concept Check (${lesson.title}): Which key rule did this lesson highlight?`,
      options: q1.options,
      correctIndex: q1.correctIndex,
      explanation: `Key takeaway: ${q1Correct}`,
    },
    {
      id: `${lesson.id}-q2`,
      prompt: `How It Works: What happens in the final stage of "${lesson.title}"?`,
      options: q2.options,
      correctIndex: q2.correctIndex,
      explanation: `Verified behavior: ${q2Correct}`,
    },
    {
      id: `${lesson.id}-q3`,
      prompt: `Real Product Scenario: Your team asks you to use "${lesson.title}" in a live app. What is the right engineering approach?`,
      options: q3.options,
      correctIndex: q3.correctIndex,
      explanation: `Real product teams always validate ${lesson.title} against real inputs, edge cases, and clear outputs.`,
    },
  ];
}
