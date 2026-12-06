import { PYTHON_PHASES } from "../academy-data-python";
import { PYTHON_EXTRA_PHASES } from "../academy-extra-1";
import { buildRichTrackPhases, type AcademyTrack } from "../academy-types";

export const PYTHON_TRACK: AcademyTrack = {
  id: "python",
  name: "Python & FastAPI",
  tagline: "Readable Backend, Automation & AI Scripting — zero-to-production in 15 guided phases",
  color: "blue",
  phases: buildRichTrackPhases("python", "Python & FastAPI", [
    ...PYTHON_PHASES,
    ...PYTHON_EXTRA_PHASES,
  ]),
};
