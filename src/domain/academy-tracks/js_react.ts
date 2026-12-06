import { JS_REACT_PHASES } from "../academy-data-js";
import { JS_REACT_EXTRA_PHASES } from "../academy-extra-1";
import { buildRichTrackPhases, type AcademyTrack } from "../academy-types";

export const JS_REACT_TRACK: AcademyTrack = {
  id: "js_react",
  name: "JavaScript, React & Next.js",
  tagline: "Accessible Components, Async Hooks, App Router, Security & Web Vitals",
  color: "lavender",
  phases: buildRichTrackPhases("js_react", "JS & React", [
    ...JS_REACT_PHASES,
    ...JS_REACT_EXTRA_PHASES,
  ]),
};
