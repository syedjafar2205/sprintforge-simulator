import { ALGO_MODULES_1_TO_4 } from "./algo-part1";
import { ALGO_MODULES_5_TO_8 } from "./algo-part2";
import { ALGO_MODULES_9_TO_14 } from "./algo-part3";
import type { AlgoVisualLesson, VisualTrack } from "./types";

export const ALGO_VISUAL_TRACK: VisualTrack<AlgoVisualLesson> = {
  id: "algo",
  name: "Algorithms (Java & Python)",
  tagline:
    "Isometric SVG visualizations synchronized with Java & Python code from Big-O through Dynamic Programming",
  color: "blue",
  modules: [
    ...ALGO_MODULES_1_TO_4,
    ...ALGO_MODULES_5_TO_8,
    ...ALGO_MODULES_9_TO_14,
  ],
};
