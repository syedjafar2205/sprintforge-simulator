import { DEVOPS_PHASES } from "../academy-data-devops";
import { DEVOPS_EXTRA_PHASES } from "../academy-extra-2";
import { buildRichTrackPhases, type AcademyTrack } from "../academy-types";

export const DEVOPS_TRACK: AcademyTrack = {
  id: "devops",
  name: "Cloud, Linux, Docker & DevOps",
  tagline: "Linux Signals, Nginx TLS, Multi-Stage Docker, GitHub CI/CD, Kubernetes, Tracing & Zero-Downtime Rollouts",
  color: "mint",
  phases: buildRichTrackPhases("devops", "Cloud & DevOps", [
    ...DEVOPS_PHASES,
    ...DEVOPS_EXTRA_PHASES,
  ]),
};
