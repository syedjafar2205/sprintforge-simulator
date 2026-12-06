import { explainCodeLineInSimpleWords } from "./plain-english";

export type AcademyTrackId =
  | "java"
  | "python"
  | "sql"
  | "js_react"
  | "dsa"
  | "ml"
  | "llm"
  | "tools"
  | "sysdesign"
  | "devops";

export interface AcademyTopic {
  id: string;
  phaseNumber: number;
  title: string;
  kidAnalogy: string;
  studyNotes: string[];
  blueprintLayers: Array<{ layer: string; component: string; detail: string }>;
  visualSteps: Array<{ box: string; note: string }>;
  simpleExample: { title: string; code: string; output: string };
  realWorldExample: { title: string; code: string; output: string };
  whereUsedInRealProjects: string[];
  starterCode: string;
  nextLineHints: string[];
  expectedOutput: string;
  checkKeywords: string[];
  bugHunt: {
    buggyCode: string;
    question: string;
    options: string[];
    answerIndex: number;
    explanation: string;
  };
  flashcard: {
    question: string;
    answer: string;
  };
}

export interface AcademyPhase {
  phaseNumber: number;
  title: string;
  topics: AcademyTopic[];
}

export interface AcademyTrack {
  id: AcademyTrackId;
  name: string;
  tagline: string;
  color: "orange" | "blue" | "mint" | "lavender" | "yellow" | "pink" | "acid" | "cyan";
  phases: AcademyPhase[];
}

export interface RichLessonSeed {
  name: string;
  analogy: string;
  mistake: string;
  code: string;
  out: string;
  realUse: string;
  kw: string[];
  /** 4 architecture blueprint stages formatted as "Layer Title | Component | Detail" */
  blueprint: [string, string, string, string];
  bugCode: string;
  bugQ: string;
  bugFix: string;
  bugWrongs: [string, string];
  bugWhy: string;
  flashQ: string;
  flashA: string;
}

export function buildRichAcademyTopic(
  trackId: Exclude<AcademyTrackId, "java">,
  domainLabel: string,
  pIdx: number,
  tIdx: number,
  seed: RichLessonSeed
): AcademyTopic {
  const lines = seed.code.split("\n").filter(Boolean);
  const cleanRealUse = seed.realUse.replace(/\.$/, "");
  const blueprintLayers = seed.blueprint.map((entry, idx) => {
    const parts = entry.split("|").map((s) => s.trim());
    return {
      layer: parts[0] || `Stage ${idx + 1}`,
      component: parts[1] || seed.name,
      detail: parts[2] || cleanRealUse,
    };
  });

  const visualSteps = [
    { box: blueprintLayers[0].component, note: blueprintLayers[0].layer },
    { box: blueprintLayers[1].component, note: blueprintLayers[2].component },
    { box: blueprintLayers[3].component, note: "Verified Output" },
  ];

  // Rotate correct answer slot across 0, 1, 2 so students read options actively
  const answerIndex = (pIdx + tIdx) % 3;
  const options = [...seed.bugWrongs];
  options.splice(answerIndex, 0, seed.bugFix);

  const commentPrefix =
    trackId === "sql"
      ? "--"
      : trackId === "python" || trackId === "ml" || trackId === "llm"
        ? "#"
        : "//";
  const lineSteps = lines
    .slice(0, 4)
    .map((line, i) => `Line ${i + 1}: \`${line.trim()}\` — ${explainCodeLineInSimpleWords(line)}`);

  return {
    id: `${trackId}-p${pIdx + 1}-t${tIdx + 1}`,
    phaseNumber: pIdx + 1,
    title: `${tIdx + 1}. ${seed.name}`,
    kidAnalogy: seed.analogy,
    studyNotes: [
      `Simple Everyday Idea: ${seed.analogy}`,
      `Step-by-Step Flow: ${blueprintLayers.map((b) => `${b.layer} (${b.component}: ${b.detail})`).join(" -> ")}.`,
      ...lineSteps,
      `Common Mistake to Avoid: ${seed.mistake}`,
      `Where Real Companies Use This (${domainLabel}): Used directly for ${cleanRealUse}.`,
    ],
    blueprintLayers,
    visualSteps,
    simpleExample: {
      title: `Starter Example: ${seed.name}`,
      code: seed.code,
      output: seed.out,
    },
    realWorldExample: {
      title: `Production Context: ${seed.name}`,
      code:
        trackId === "sql"
          ? `${commentPrefix} Production Query (${domainLabel} · Phase ${pIdx + 1})\n${seed.code}`
          : `${commentPrefix} Production Context (${domainLabel} · ${cleanRealUse})\n${seed.code}\n${commentPrefix} Verified Expected Output: ${seed.out}`,
      output: `${seed.out} — applied to ${cleanRealUse}`,
    },
    whereUsedInRealProjects: [cleanRealUse],
    starterCode: seed.code,
    nextLineHints: lines,
    expectedOutput: seed.out,
    checkKeywords: seed.kw.map((k) => k.toLowerCase()),
    bugHunt: {
      buggyCode: seed.bugCode,
      question: seed.bugQ,
      options,
      answerIndex,
      explanation: seed.bugWhy,
    },
    flashcard: {
      question: seed.flashQ,
      answer: seed.flashA,
    },
  };
}

export const PHASE_NAMES_1_TO_15 = [
  "Phase 1: Core Foundations",
  "Phase 2: Control Flow & Logic",
  "Phase 3: Modeling & Structure",
  "Phase 4: Data & Collections",
  "Phase 5: Error & Edge Handling",
  "Phase 6: APIs & Integration",
  "Phase 7: Storage & Performance",
  "Phase 8: Automated Testing",
  "Phase 9: Security & Scale",
  "Phase 10: Production & Interviews",
  "Phase 11: Internals & Memory",
  "Phase 12: Concurrency & Async",
  "Phase 13: Advanced Patterns",
  "Phase 14: Observability & Tuning",
  "Phase 15: Senior Architecture & Drills",
];

export function buildRichTrackPhases(
  trackId: Exclude<AcademyTrackId, "java">,
  domainLabel: string,
  phasesData: RichLessonSeed[][]
): AcademyPhase[] {
  return phasesData.map((topics, pIdx) => ({
    phaseNumber: pIdx + 1,
    title: PHASE_NAMES_1_TO_15[pIdx] ?? `Phase ${pIdx + 1}: Deep Mastery`,
    topics: topics.map((seed, tIdx) =>
      buildRichAcademyTopic(trackId, domainLabel, pIdx, tIdx, seed)
    ),
  }));
}

export interface PhaseCheckQuestion {
  id: string;
  prompt: string;
  codeSnippet?: string;
  options: [string, string, string];
  answerIndex: number;
  explanation: string;
}

/**
 * Generates 2 deterministic end-of-phase mastery check questions for every
 * Academy phase (10 tracks x 10 phases = 100 phases) using the phase's real topics.
 */
export function buildPhaseCheckQuestions(
  trackId: AcademyTrackId,
  phase: AcademyPhase
): [PhaseCheckQuestion, PhaseCheckQuestion] {
  const topics = phase.topics;
  const bugTopic = topics[1] ?? topics[0];
  const archTopic = topics[3] ?? topics[topics.length - 1] ?? topics[0];
  const decoyTopicA = topics[0] ?? archTopic;
  const decoyTopicB = topics[2] ?? bugTopic;

  const q1: PhaseCheckQuestion = {
    id: `${trackId}-p${phase.phaseNumber}-q1`,
    prompt: `Q1 (${bugTopic.title.replace(/^\d+\.\s*/, "")}): ${bugTopic.bugHunt.question}`,
    codeSnippet: bugTopic.bugHunt.buggyCode,
    options: [
      bugTopic.bugHunt.options[0] ?? "Fix input guard",
      bugTopic.bugHunt.options[1] ?? "Ignore error",
      bugTopic.bugHunt.options[2] ?? "Return null",
    ],
    answerIndex: bugTopic.bugHunt.answerIndex,
    explanation: bugTopic.bugHunt.explanation,
  };

  const correctUse =
    archTopic.whereUsedInRealProjects[0]?.replace(/\.$/, "") ??
    archTopic.flashcard.answer;
  const findPitfall = (tp: AcademyTopic) =>
    tp.studyNotes.find((n) => /^(Pitfall to Guard|Common Mistake to Avoid):/i.test(n))
      ?.replace(/^(Pitfall to Guard|Common Mistake to Avoid):\s*/i, "");
  const wrongA =
    findPitfall(decoyTopicA) ||
    "Disable type checks & input validation in production routes";
  const wrongB =
    findPitfall(decoyTopicB) ||
    "Skip automated tests and trust raw client payloads directly";

  const q2AnswerIndex = (phase.phaseNumber + trackId.length) % 3;
  const q2Opts = [wrongA, wrongB];
  q2Opts.splice(q2AnswerIndex, 0, correctUse);

  const q2: PhaseCheckQuestion = {
    id: `${trackId}-p${phase.phaseNumber}-q2`,
    prompt: `Q2 (Real Production Choice): When applying "${archTopic.title.replace(/^\d+\.\s*/, "")}" cleanly, what is the right engineering outcome?`,
    options: [q2Opts[0], q2Opts[1], q2Opts[2]],
    answerIndex: q2AnswerIndex,
    explanation: `${archTopic.flashcard.question} → ${archTopic.flashcard.answer}`,
  };

  return [q1, q2];
}
