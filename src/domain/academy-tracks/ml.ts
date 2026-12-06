import { ML_PHASES } from "../academy-data-ml";
import { ML_EXTRA_PHASES } from "../academy-extra-2";
import { buildRichTrackPhases, type AcademyTrack } from "../academy-types";

export const ML_TRACK: AcademyTrack = {
  id: "ml",
  name: "Machine Learning & Data Science",
  tagline: "Features, Leakage Prevention, Precision/Recall, Model Serving & Drift Monitoring",
  color: "yellow",
  phases: buildRichTrackPhases("ml", "Machine Learning", [
    ...ML_PHASES,
    ...ML_EXTRA_PHASES,
  ]),
};
