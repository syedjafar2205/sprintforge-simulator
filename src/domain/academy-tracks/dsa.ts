import { DSA_PHASES } from "../academy-data-dsa";
import { DSA_EXTRA_PHASES } from "../academy-extra-1";
import { buildRichTrackPhases, type AcademyTrack } from "../academy-types";

export const DSA_TRACK: AcademyTrack = {
  id: "dsa",
  name: "DSA & Coding Interviews",
  tagline: "Arrays, Hashing, Sliding Window, Stacks, Trees, Graphs & DP paired with Real Production Systems",
  color: "cyan",
  phases: buildRichTrackPhases("dsa", "DSA & Systems", [
    ...DSA_PHASES,
    ...DSA_EXTRA_PHASES,
  ]),
};
