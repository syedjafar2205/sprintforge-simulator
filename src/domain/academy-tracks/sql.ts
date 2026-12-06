import { SQL_PHASES } from "../academy-data-sql";
import { SQL_EXTRA_PHASES } from "../academy-extra-1";
import { buildRichTrackPhases, type AcademyTrack } from "../academy-types";

export const SQL_TRACK: AcademyTrack = {
  id: "sql",
  name: "SQL & PostgreSQL",
  tagline: "Relational Modeling, Joins, B-Tree Indexes, EXPLAIN ANALYZE & Multi-Tenant Security",
  color: "mint",
  phases: buildRichTrackPhases("sql", "SQL & PostgreSQL", [
    ...SQL_PHASES,
    ...SQL_EXTRA_PHASES,
  ]),
};
