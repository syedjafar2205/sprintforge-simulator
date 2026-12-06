import type { SqlVisualLesson, VisualTrack } from "./types";
import { SQL_MODULES_1_TO_3 } from "./sql-part1";
import { SQL_MODULES_4_TO_6 } from "./sql-part2";
import { SQL_MODULES_7_TO_9 } from "./sql-part3";

export const SQL_VISUAL_TRACK: VisualTrack<SqlVisualLesson> = {
  id: "sql",
  name: "SQL & Databases",
  tagline:
    "3-Zone Database -> Result -> Real App canvas across Queries, Joins, Windows, B-Trees & Real Apps",
  color: "mint",
  modules: [
    ...SQL_MODULES_1_TO_3,
    ...SQL_MODULES_4_TO_6,
    ...SQL_MODULES_7_TO_9,
  ],
};
