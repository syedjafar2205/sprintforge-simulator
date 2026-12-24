export interface VisualColorToken {
  role: "input" | "active" | "output" | "compare" | "dropped";
  label: string;
  colorVar: string;
}

/**
 * Shared semantic color grammar for all RoleLoop visual learning engines.
 * Mapped strictly to existing theme CSS variables for Light & Dark parity.
 */
export const VISUAL_COLOR_GRAMMAR: readonly VisualColorToken[] = [
  { role: "input", label: "Input", colorVar: "var(--blue)" },
  { role: "active", label: "Active", colorVar: "var(--accent)" },
  { role: "output", label: "Output", colorVar: "var(--success)" },
  { role: "compare", label: "Filter / Check", colorVar: "var(--warning)" },
  { role: "dropped", label: "Drop / Error", colorVar: "var(--danger)" },
] as const;

const SHRINKING_DELAYS_MS = [0, 42, 74, 98, 114, 124] as const;

/**
 * Non-uniform shrinking overlap delay (capped at 124ms) so short groups
 * read as a single organic wave without delaying long lists or clicks.
 */
export function getOverlapDelayMs(index: number): number {
  if (!Number.isFinite(index) || index <= 0) return 0;
  const i = Math.floor(index);
  return SHRINKING_DELAYS_MS[i] ?? SHRINKING_DELAYS_MS[SHRINKING_DELAYS_MS.length - 1];
}

export type SqlExecutionClause =
  | "WITH"
  | "FROM"
  | "JOIN"
  | "WHERE"
  | "GROUP BY"
  | "HAVING"
  | "WINDOW"
  | "SELECT"
  | "DISTINCT"
  | "ORDER BY"
  | "LIMIT"
  | "INSERT"
  | "UPDATE"
  | "DELETE"
  | "DDL";

const CLAUSE_CHECKS: ReadonlyArray<{ clause: SqlExecutionClause; pattern: RegExp }> = [
  { clause: "WITH", pattern: /\bWITH\b/ },
  { clause: "FROM", pattern: /\bFROM\b/ },
  { clause: "JOIN", pattern: /\bJOIN\b/ },
  { clause: "WHERE", pattern: /\bWHERE\b/ },
  { clause: "GROUP BY", pattern: /\bGROUP\s+BY\b/ },
  { clause: "HAVING", pattern: /\bHAVING\b/ },
  { clause: "WINDOW", pattern: /\bOVER\s*\(/ },
  { clause: "SELECT", pattern: /\bSELECT\b/ },
  { clause: "DISTINCT", pattern: /\bDISTINCT\b/ },
  { clause: "ORDER BY", pattern: /\bORDER\s+BY\b/ },
  { clause: "LIMIT", pattern: /\b(LIMIT|FETCH\s+FIRST|TOP)\b/ },
];

function stripSqlCommentsAndStrings(sql: string): string {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/--[^\n\r]*/g, " ")
    .replace(/'(?:''|[^'])*'/g, "''");
}

/**
 * Extracts SQL clauses present in a query in true database execution order
 * (FROM/JOIN -> WHERE -> GROUP BY -> HAVING -> WINDOW -> SELECT -> DISTINCT -> ORDER BY -> LIMIT),
 * ignoring SQL comments and string literals.
 */
export function extractSqlExecutionOrder(sql: string | null | undefined): SqlExecutionClause[] {
  if (!sql) return [];
  const cleaned = stripSqlCommentsAndStrings(sql).toUpperCase().trim();
  if (!cleaned) return [];

  const clauses: SqlExecutionClause[] = [];
  if (/\b(CREATE|ALTER|DROP|TRUNCATE|GRANT|REVOKE)\b/.test(cleaned) && !/\bSELECT\b/.test(cleaned)) {
    return ["DDL"];
  }
  if (/^\s*INSERT\b/.test(cleaned)) clauses.push("INSERT");
  if (/^\s*UPDATE\b/.test(cleaned)) clauses.push("UPDATE");
  if (/^\s*DELETE\b/.test(cleaned)) clauses.push("DELETE");

  for (const { clause, pattern } of CLAUSE_CHECKS) {
    if (pattern.test(cleaned)) {
      clauses.push(clause);
    }
  }
  return clauses;
}
