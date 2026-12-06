import type {
  AcademyTrackId,
  AcademyTopic,
  AcademyPhase,
  AcademyTrack,
} from "./academy-types";
import { JAVA_TRACK } from "./academy-tracks/java";
import { PYTHON_TRACK } from "./academy-tracks/python";
import { SQL_TRACK } from "./academy-tracks/sql";
import { JS_REACT_TRACK } from "./academy-tracks/js_react";
import { DSA_TRACK } from "./academy-tracks/dsa";
import { ML_TRACK } from "./academy-tracks/ml";
import { LLM_TRACK } from "./academy-tracks/llm";
import { TOOLS_TRACK } from "./academy-tracks/tools";
import { SYSDESIGN_TRACK } from "./academy-tracks/sysdesign";
import { DEVOPS_TRACK } from "./academy-tracks/devops";

export type { AcademyTrackId, AcademyTopic, AcademyPhase, AcademyTrack };

export const ACADEMY_TRACKS: AcademyTrack[] = [
  JAVA_TRACK,
  PYTHON_TRACK,
  SQL_TRACK,
  JS_REACT_TRACK,
  DSA_TRACK,
  ML_TRACK,
  LLM_TRACK,
  TOOLS_TRACK,
  SYSDESIGN_TRACK,
  DEVOPS_TRACK,
];
