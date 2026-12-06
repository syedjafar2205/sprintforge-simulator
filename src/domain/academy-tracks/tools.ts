import { TOOLS_PHASES } from "../academy-data-tools";
import { TOOLS_EXTRA_PHASES } from "../academy-extra-2";
import { buildRichTrackPhases, type AcademyTrack } from "../academy-types";

export const TOOLS_TRACK: AcademyTrack = {
  id: "tools",
  name: "Company Tools (Git, Jira, Figma, Postman, Sentry)",
  tagline: "Full MNC Workflow: Planning, Design Tokens, API Testing, E2E Specs, Docker & Observability",
  color: "acid",
  phases: buildRichTrackPhases("tools", "MNC Tools", [
    ...TOOLS_PHASES,
    ...TOOLS_EXTRA_PHASES,
  ]),
};
