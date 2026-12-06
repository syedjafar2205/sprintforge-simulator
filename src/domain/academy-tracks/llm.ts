import { LLM_PHASES } from "../academy-data-llm";
import { LLM_EXTRA_PHASES } from "../academy-extra-2";
import { buildRichTrackPhases, type AcademyTrack } from "../academy-types";

export const LLM_TRACK: AcademyTrack = {
  id: "llm",
  name: "Gen-AI, LLMs, RAG & Agents",
  tagline: "Tokens, Structured JSON, Embeddings, Hybrid Search, Grounded RAG, Evals & Guardrails",
  color: "pink",
  phases: buildRichTrackPhases("llm", "LLMs & RAG", [
    ...LLM_PHASES,
    ...LLM_EXTRA_PHASES,
  ]),
};
