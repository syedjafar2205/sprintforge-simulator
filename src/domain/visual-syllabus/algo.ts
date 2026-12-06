import { ALGO_MODULES_1_TO_4 } from "./algo-part1";
import { ALGO_MODULES_5_TO_8 } from "./algo-part2";
import { ALGO_MODULES_9_TO_14 } from "./algo-part3";
import type { AlgoVisualLesson, VisualTrack } from "./types";

export const ALGO_VISUAL_TRACK: Omit<VisualTrack<AlgoVisualLesson>, "id"> & {
  id: VisualTrack["id"];
} = {
  id: "java",
  name: "Java & DSA",
  tagline:
    "Isometric SVG visualizations synchronized with Java 17 code & Live Java Console",
  color: "blue",
  modules: [
    ...ALGO_MODULES_1_TO_4,
    ...ALGO_MODULES_5_TO_8,
    ...ALGO_MODULES_9_TO_14,
  ],
};
