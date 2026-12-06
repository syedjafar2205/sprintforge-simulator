import { SYSDESIGN_PHASES } from "../academy-data-sysdesign";
import { SYSDESIGN_EXTRA_PHASES } from "../academy-extra-2";
import { buildRichTrackPhases, type AcademyTrack } from "../academy-types";

export const SYSDESIGN_TRACK: AcademyTrack = {
  id: "sysdesign",
  name: "System Design (LLD & HLD)",
  tagline: "P99 Latency, Caching Stampedes, Sharding, CAP, Idempotency, Queues & High-Scale MNC Blueprints",
  color: "cyan",
  phases: buildRichTrackPhases("sysdesign", "System Design", [
    ...SYSDESIGN_PHASES,
    ...SYSDESIGN_EXTRA_PHASES,
  ]),
};
