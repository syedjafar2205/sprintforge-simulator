"use client";

import { useEffect, useState } from "react";

export type LearnerStageId = "beginner" | "builder" | "interview";

export interface LearnerStageMeta {
  id: LearnerStageId;
  shortLabel: string;
  title: string;
  subtitle: string;
  nextStepTitle: string;
  nextStepDesc: string;
  nextStepCta: string;
  nextStepHref: string;
  secondaryCta: string;
  secondaryHref: string;
  coreHrefs: string[];
}

export const LEARNER_STAGE_STORAGE_KEY = "roleloop_learner_stage_v1";
const STAGE_EVENT = "roleloop-learner-stage-change";

export const LEARNER_STAGES: Record<LearnerStageId, LearnerStageMeta> = {
  beginner: {
    id: "beginner",
    shortLabel: "College",
    title: "Started College / Degree",
    subtitle: "New to coding. Start from zero with visual lessons & 5-line programs.",
    nextStepTitle: "Start Lesson 1 from True Zero",
    nextStepDesc:
      "Understand what Java, Python, or SQL actually is with interactive visuals, then pass a quick 3-question quiz to earn real points.",
    nextStepCta: "Start Visual Lesson 1 →",
    nextStepHref: "/learn",
    secondaryCta: "Try 5-Line Code Sandbox",
    secondaryHref: "/playground",
    coreHrefs: ["/", "/learn", "/playground", "/workspace"],
  },
  builder: {
    id: "builder",
    shortLabel: "Learning",
    title: "Already Learning",
    subtitle: "Know the basics. Build real IT sprint projects & use company tools.",
    nextStepTitle: "Ship Today's Sprint Task",
    nextStepDesc:
      "Open your active company project workspace, write clean code in the IDE, and run real tests to earn verified shipping points.",
    nextStepCta: "Open Project Workspace →",
    nextStepHref: "/workspace",
    secondaryCta: "Practice Company Tools",
    secondaryHref: "/tools",
    coreHrefs: ["/", "/workspace", "/learn", "/tools"],
  },
  interview: {
    id: "interview",
    shortLabel: "Interview",
    title: "Interview & Placement Prep",
    subtitle: "Prepare for Aptitude, Technical, Managerial & HR rounds + ATS Resume.",
    nextStepTitle: "Practice All 4 Fresher Interview Rounds",
    nextStepDesc:
      "Master real-time Aptitude, Technical (Java/Python/SQL/CS), Managerial, and HR questions, then test yourself in Coding Arena.",
    nextStepCta: "Open 4-Round Interview Prep →",
    nextStepHref: "/interviews",
    secondaryCta: "Solve Must-Do Coding Arena",
    secondaryHref: "/challenges",
    coreHrefs: ["/", "/interviews", "/challenges", "/qualifier", "/portfolio"],
  },
};

export const LEARNER_STAGE_LIST: LearnerStageMeta[] = [
  LEARNER_STAGES.beginner,
  LEARNER_STAGES.builder,
  LEARNER_STAGES.interview,
];

export function readStoredLearnerStage(): LearnerStageId | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LEARNER_STAGE_STORAGE_KEY);
    if (raw === "beginner" || raw === "builder" || raw === "interview") {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveLearnerStage(stage: LearnerStageId): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LEARNER_STAGE_STORAGE_KEY, stage);
    window.dispatchEvent(new CustomEvent<LearnerStageId>(STAGE_EVENT, { detail: stage }));
  } catch {
    // ignore storage errors
  }
}

export function useLearnerStage(): {
  stage: LearnerStageId;
  stageChosen: boolean;
  setStage: (next: LearnerStageId) => void;
  meta: LearnerStageMeta;
} {
  const [stage, setStageState] = useState<LearnerStageId>("beginner");
  const [stageChosen, setStageChosen] = useState(false);

  useEffect(() => {
    const stored = readStoredLearnerStage();
    if (stored) {
      setStageState(stored);
      setStageChosen(true);
    }

    const onStageChange = (e: Event) => {
      const custom = e as CustomEvent<LearnerStageId>;
      if (custom.detail === "beginner" || custom.detail === "builder" || custom.detail === "interview") {
        setStageState(custom.detail);
        setStageChosen(true);
      }
    };
    window.addEventListener(STAGE_EVENT, onStageChange);
    return () => window.removeEventListener(STAGE_EVENT, onStageChange);
  }, []);

  const setStage = (next: LearnerStageId) => {
    setStageState(next);
    setStageChosen(true);
    saveLearnerStage(next);
  };

  return {
    stage,
    stageChosen,
    setStage,
    meta: LEARNER_STAGES[stage],
  };
}
