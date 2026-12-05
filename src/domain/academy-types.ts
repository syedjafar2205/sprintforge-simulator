export type AcademyTrackId =
  | "java"
  | "python"
  | "sql"
  | "js_react"
  | "ml"
  | "llm"
  | "tools";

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
  color: "orange" | "blue" | "mint" | "lavender" | "yellow" | "pink" | "acid";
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

  const commentPrefix = trackId === "sql" ? "--" : trackId === "python" || trackId === "ml" || trackId === "llm" ? "#" : "//";

  return {
    id: `${trackId}-p${pIdx + 1}-t${tIdx + 1}`,
    phaseNumber: pIdx + 1,
    title: `${tIdx + 1}. ${seed.name}`,
    kidAnalogy: seed.analogy,
    studyNotes: [
      `Plain English: ${seed.analogy}`,
      `Architecture Blueprint: ${blueprintLayers.map((b) => `${b.layer} (${b.component})`).join(" -> ")}.`,
      `Common Pitfall: ${seed.mistake}`,
      `Real MNC Application: Used for ${cleanRealUse}.`,
    ],
    blueprintLayers,
    visualSteps,
    simpleExample: {
      title: `Simple Example: ${seed.name}`,
      code: seed.code,
      output: seed.out,
    },
    realWorldExample: {
      title: `Production Blueprint: ${seed.name}`,
      code: `${commentPrefix} Production Check (${domainLabel} · Phase ${pIdx + 1})\n${seed.code}\n${commentPrefix} Used for ${cleanRealUse}`,
      output: `Expected: ${seed.out} (${cleanRealUse})`,
    },
    whereUsedInRealProjects: [cleanRealUse],
    starterCode: seed.code,
    nextLineHints: lines,
    expectedOutput: seed.out,
    checkKeywords: seed.kw,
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
