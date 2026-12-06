"use client";

import React from "react";
import type { AcademyTopic, AcademyTrackId } from "../../domain/academy-types";
import {
  getAlgoVisualScenario,
  getSqlVisualScenario,
  getSystemDesignVisualScenario,
} from "../../domain/visual-lessons";
import { AlgoStepCanvas } from "./AlgoStepCanvas";
import { SqlVisualCanvas } from "./SqlVisualCanvas";
import { SystemDesignFlowCanvas } from "./SystemDesignFlowCanvas";
import { VisualStepper } from "./VisualStepper";

interface InteractiveLearningEngineProps {
  topic: AcademyTopic;
  trackId: AcademyTrackId;
  phaseNumber: number;
  onLoadPracticeCode?: (snippet: string) => void;
}

export function InteractiveLearningEngine({
  topic,
  trackId,
  phaseNumber,
  onLoadPracticeCode,
}: InteractiveLearningEngineProps) {
  if (trackId === "sql") {
    const scenario = getSqlVisualScenario(topic);
    return (
      <SqlVisualCanvas
        scenario={scenario}
        onLoadPracticeSql={onLoadPracticeCode}
      />
    );
  }

  if (trackId === "dsa" || trackId === "java" || trackId === "python") {
    const scenario = getAlgoVisualScenario(topic, trackId);
    return (
      <AlgoStepCanvas
        scenario={scenario}
        defaultLang={trackId === "python" ? "python" : "java"}
        onLoadPracticePython={onLoadPracticeCode}
      />
    );
  }

  if (trackId === "sysdesign" || trackId === "devops" || trackId === "tools") {
    const scenario = getSystemDesignVisualScenario(topic);
    return <SystemDesignFlowCanvas scenario={scenario} />;
  }

  return (
    <VisualStepper
      topic={topic}
      trackId={trackId}
      phaseNumber={phaseNumber}
    />
  );
}
