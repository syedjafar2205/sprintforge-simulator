/**
 * Full relational SQL sandbox for DB Studio (/tools?tool=db) and Academy (/learn).
 * Executes CREATE TABLE, CREATE INDEX, INSERT INTO, UPDATE, DELETE, INNER/LEFT JOIN,
 * WHERE comparisons (with SQL 3-valued logic), GROUP BY + HAVING + aggregates
 * (COUNT/COUNT DISTINCT/SUM/AVG/MIN/MAX), ORDER BY, and EXPLAIN ANALYZE
 * against in-memory seeded + persisted per-student tables.
 */

export interface SqlExecutionResult {
  ok: boolean;
  error?: string;
  plan?: string;
  latency: string;
  columns: string[];
  rows: Array<Record<string, string | number>>;
  mutatedStatements?: string[];
  persistedCount?: number;
}

type CellVal = string | number | null;
type SqlRow = Record<string, CellVal>;

interface TableData {
  columns: string[];
  indexes: string[][];
  rows: SqlRow[];
}

class SqlEvalError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SqlEvalError";
  }
}

const DEFAULT_ROW_LIMIT = 500;
const QUOTED_LITERAL_RE = /'(?:''|[^'])*'|"[^"]*"/;
const AGG_EXPR_RE = /^(COUNT|SUM|AVG|MIN|MAX)\s*\(\s*(DISTINCT\s+)?([\w.*]+)\s*\)$/i;

function createInitialTables(): Record<string, TableData> {
  return {
    products: {
      columns: ["id", "title", "category", "stock", "price_paise"],
      indexes: [["id"]],
      rows: [
        { id: "prod_101", title: "Mechanical Keyboard", category: "peripherals", stock: 0, price_paise: 249900 },
        { id: "prod_102", title: "USB-C Hub 7-in-1", category: "accessories", stock: 0, price_paise: 129900 },
        { id: "prod_103", title: "27-inch IPS Monitor", category: "displays", stock: 14, price_paise: 1899900 },
        { id: "prod_104", title: "Wireless Mouse", category: "peripherals", stock: 22, price_paise: 89900 },
      ],
    },
    orders: {
      columns: ["id", "user_id", "product_id", "total_paise", "status"],
      indexes: [["id"]],
      rows: [
        { id: "ord_501", user_id: "u-fe-1", product_id: "prod_101", total_paise: 249900, status: "paid" },
        { id: "ord_502", user_id: "u-be-1", product_id: "prod_104", total_paise: 89900, status: "pending" },
        { id: "ord_503", user_id: "u-fe-1", product_id: "prod_103", total_paise: 1899900, status: "paid" },
      ],
    },
    users: {
      columns: ["id", "name", "tier"],
      indexes: [["id"]],
      rows: [
        { id: "u-fe-1", name: "Aarav Mehta", tier: "pro" },
        { id: "u-be-1", name: "Priya Nair", tier: "free" },
      ],
    },
  };
}

function splitOutsideQuotes(
  input: string,
  delimiter: string,
  topLevelParensOnly = false
): string[] {
  const parts: string[] = [];
  let cur = "";
  let inSingle = false;
  let inDouble = false;
  let depth = 0;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (inSingle) {
      cur += ch;
      if (ch === "'") {
        if (input[i + 1] === "'") {
          cur += input[i + 1];
          i += 1;
        } else {
          inSingle = false;
        }
      }
      continue;
    }
    if (inDouble) {
      cur += ch;
      if (ch === '"') {
        inDouble = false;
      }
      continue;
    }
    if (ch === "'") {
      inSingle = true;
      cur += ch;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
      cur += ch;
      continue;
    }
    if (topLevelParensOnly) {
      if (ch === "(") depth += 1;
      else if (ch === ")") depth = Math.max(0, depth - 1);
    }
    if (ch === delimiter && (!topLevelParensOnly || depth === 0)) {
      parts.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  parts.push(cur);
  return parts;
}

function extractValueTuples(valuesClause: string): string[] | null {
  const tuples: string[] = [];
  let inSingle = false;
  let inDouble = false;
  let depth = 0;
  let start = -1;

  for (let i = 0; i < valuesClause.length; i += 1) {
    const ch = valuesClause[i];
    if (inSingle) {
      if (ch === "'") {
        if (valuesClause[i + 1] === "'") {
          i += 1;
        } else {
          inSingle = false;
        }
      }
      continue;
    }
    if (inDouble) {
      if (ch === '"') inDouble = false;
      continue;
    }
    if (ch === "'") {
      inSingle = true;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
      continue;
    }
    if (ch === "(") {
      if (depth === 0) start = i + 1;
      depth += 1;
    } else if (ch === ")") {
      depth -= 1;
      if (depth < 0) return null;
      if (depth === 0 && start !== -1) {
        tuples.push(valuesClause.slice(start, i));
        start = -1;
      }
    }
  }
  if (inSingle || inDouble || depth !== 0) return null;
  return tuples;
}

function stripOuterParens(expr: string): string {
  let s = expr.trim();
  while (s.startsWith("(") && s.endsWith(")")) {
    let inSingle = false;
    let inDouble = false;
    let depth = 0;
    let wrapsEntire = true;
    for (let i = 0; i < s.length; i += 1) {
      const ch = s[i];
      if (inSingle) {
        if (ch === "'") {
          if (s[i + 1] === "'") i += 1;
          else inSingle = false;
        }
        continue;
      }
      if (inDouble) {
        if (ch === '"') inDouble = false;
        continue;
      }
      if (ch === "'") {
        inSingle = true;
        continue;
      }
      if (ch === '"') {
        inDouble = true;
        continue;
      }
      if (ch === "(") depth += 1;
      else if (ch === ")") depth -= 1;
      if (depth === 0 && i < s.length - 1) {
        wrapsEntire = false;
        break;
      }
    }
    if (!wrapsEntire) break;
    s = s.slice(1, -1).trim();
  }
  return s;
}

function splitTopLevelLogical(expr: string, keyword: "OR" | "AND"): string[] {
  const parts: string[] = [];
  let inSingle = false;
  let inDouble = false;
  let depth = 0;
  let inBetween = false;
  let start = 0;
  const kwLen = keyword.length;

  const isIdentChar = (c: string | undefined) =>
    c !== undefined && /[a-zA-Z0-9_]/.test(c);

  for (let i = 0; i < expr.length; i += 1) {
    const ch = expr[i];
    if (inSingle) {
      if (ch === "'") {
        if (expr[i + 1] === "'") i += 1;
        else inSingle = false;
      }
      continue;
    }
    if (inDouble) {
      if (ch === '"') inDouble = false;
      continue;
    }
    if (ch === "'") {
      inSingle = true;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
      continue;
    }
    if (ch === "(") {
      depth += 1;
      continue;
    }
    if (ch === ")") {
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (depth !== 0) continue;

    if (
      keyword === "AND" &&
      expr.slice(i, i + 7).toUpperCase() === "BETWEEN" &&
      !isIdentChar(expr[i - 1]) &&
      !isIdentChar(expr[i + 7])
    ) {
      inBetween = true;
      i += 6;
      continue;
    }

    if (
      expr.slice(i, i + kwLen).toUpperCase() === keyword &&
      !isIdentChar(expr[i - 1]) &&
      !isIdentChar(expr[i + kwLen])
    ) {
      if (keyword === "AND" && inBetween) {
        inBetween = false;
        i += kwLen - 1;
        continue;
      }
      const prev = expr.slice(start, i).trim();
      const next = expr.slice(i + kwLen).trim();
      if (prev.length > 0 && next.length > 0) {
        parts.push(prev);
        start = i + kwLen;
        i += kwLen - 1;
      }
    }
  }
  const tail = expr.slice(start).trim();
  if (tail.length > 0 || parts.length === 0) {
    parts.push(tail);
  }
  return parts;
}

function parseLiteral(raw: string): CellVal {
  const cleaned = raw.trim();
  if (cleaned.startsWith("'") && cleaned.endsWith("'") && cleaned.length >= 2) {
    return cleaned.slice(1, -1).replace(/''/g, "'");
  }
  if (cleaned.startsWith('"') && cleaned.endsWith('"') && cleaned.length >= 2) {
    return cleaned.slice(1, -1);
  }
  if (/^NULL$/i.test(cleaned)) {
    return null;
  }
  if (/^-?\d+(?:\.\d+)?$/.test(cleaned)) {
    return Number(cleaned);
  }
  return cleaned;
}

function isQuotedLiteral(raw: string): boolean {
  const cleaned = raw.trim();
  return (
    cleaned.length >= 2 &&
    ((cleaned.startsWith("'") && cleaned.endsWith("'")) ||
      (cleaned.startsWith('"') && cleaned.endsWith('"')))
  );
}

function extractOutputColName(item: string): string {
  const asMatch = item.match(/^(.+?)\s+AS\s+(\w+)$/i);
  if (asMatch) return asMatch[2].toLowerCase();
  const clean = item.trim().toLowerCase();
  if (!clean.includes("(") && clean.includes(".")) {
    return clean.split(".").pop()!;
  }
  return clean;
}

function hasCol(row: SqlRow, colRef: string): boolean {
  const lower = colRef.trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(row, lower)) return true;
  if (lower.includes(".")) {
    const bare = lower.split(".").pop()!;
    return Object.prototype.hasOwnProperty.call(row, bare);
  }
  return false;
}

function resolveColValue(row: SqlRow, colRef: string): CellVal {
  const lower = colRef.trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(row, lower)) {
    const v = row[lower];
    return v === undefined ? null : v;
  }
  if (lower.includes(".")) {
    const bare = lower.split(".").pop()!;
    if (Object.prototype.hasOwnProperty.call(row, bare)) {
      const v = row[bare];
      return v === undefined ? null : v;
    }
  }
  return null;
}

function resolveOperand(row: SqlRow, rawToken: string): CellVal {
  const trimmed = rawToken.trim();
  if (isQuotedLiteral(trimmed)) return parseLiteral(trimmed);
  if (/^NULL$/i.test(trimmed)) return null;
  if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) return Number(trimmed);
  if (hasCol(row, trimmed)) return resolveColValue(row, trimmed);
  return trimmed;
}

function compareNonNull(a: string | number, b: string | number): number {
  if (typeof a === "number" && typeof b === "number") {
    return a - b;
  }
  const as = String(a);
  const bs = String(b);
  if (as < bs) return -1;
  if (as > bs) return 1;
  return 0;
}

function cellsEqual(a: CellVal, b: CellVal): boolean {
  if (a === null || b === null) return false;
  if (typeof a === "number" && typeof b === "number") return a === b;
  return String(a) === String(b);
}

function evalBinaryOp(left: CellVal, op: string, right: CellVal): boolean | null {
  if (left === null || right === null) return null;
  if (op === "=") return cellsEqual(left, right);
  if (op === "!=" || op === "<>") return !cellsEqual(left, right);
  const cmp = compareNonNull(left, right);
  if (op === ">") return cmp > 0;
  if (op === "<") return cmp < 0;
  if (op === ">=") return cmp >= 0;
  if (op === "<=") return cmp <= 0;
  throw new SqlEvalError(`Unsupported comparison operator: "${op}"`);
}

function cellKey(val: CellVal): string {
  if (val === null) return "__SQL_NULL__";
  return `${typeof val}:${String(val)}`;
}

export function sqlLikeMatch(value: string, pattern: string): boolean {
  const s = value.toLowerCase();
  const p = pattern.toLowerCase();
  let si = 0;
  let pi = 0;
  let starIdx = -1;
  let matchIdx = 0;

  while (si < s.length) {
    if (pi < p.length && (p[pi] === "_" || p[pi] === s[si])) {
      si += 1;
      pi += 1;
    } else if (pi < p.length && p[pi] === "%") {
      starIdx = pi;
      matchIdx = si;
      pi += 1;
    } else if (starIdx !== -1) {
      pi = starIdx + 1;
      matchIdx += 1;
      si = matchIdx;
    } else {
      return false;
    }
  }

  while (pi < p.length && p[pi] === "%") {
    pi += 1;
  }

  return pi === p.length;
}

function evalAggregate(
  fnRaw: string,
  argRaw: string,
  isDistinct: boolean,
  bucket: SqlRow[]
): CellVal {
  const fn = fnRaw.toUpperCase();
  const arg = argRaw.trim();
  if (fn === "COUNT") {
    if (arg === "*") return bucket.length;
    const nonNull = bucket
      .map((r) => resolveColValue(r, arg))
      .filter((v): v is string | number => v !== null);
    if (isDistinct) {
      return new Set(nonNull.map(cellKey)).size;
    }
    return nonNull.length;
  }

  let vals = bucket
    .map((r) => resolveColValue(r, arg))
    .filter((v): v is string | number => v !== null);

  if (isDistinct) {
    const seen = new Set<string>();
    vals = vals.filter((v) => {
      const k = cellKey(v);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }

  if (vals.length === 0) return null;

  if (fn === "SUM" || fn === "AVG") {
    const nums = vals
      .map((v) => (typeof v === "number" ? v : v === "" ? NaN : Number(v)))
      .filter((n) => !Number.isNaN(n));
    if (nums.length === 0) return null;
    const total = nums.reduce((a, b) => a + b, 0);
    return fn === "SUM" ? total : Math.round((total / nums.length) * 100) / 100;
  }

  if (fn === "MIN" || fn === "MAX") {
    let best = vals[0];
    for (let i = 1; i < vals.length; i += 1) {
      const cmp = compareNonNull(vals[i], best);
      if ((fn === "MIN" && cmp < 0) || (fn === "MAX" && cmp > 0)) {
        best = vals[i];
      }
    }
    return best;
  }

  throw new SqlEvalError(`Unsupported aggregate function: "${fn}"`);
}

function evalPredicate(
  expr: string,
  resolveTerm: (token: string, isRhs: boolean) => CellVal
): boolean | null {
  const normalized = stripOuterParens(expr);
  if (!normalized) {
    throw new SqlEvalError("Empty SQL predicate.");
  }

  const orParts = splitTopLevelLogical(normalized, "OR");
  if (orParts.length > 1) {
    let sawNull = false;
    for (const part of orParts) {
      const res = evalPredicate(part, resolveTerm);
      if (res === true) return true;
      if (res === null) sawNull = true;
    }
    return sawNull ? null : false;
  }

  const andParts = splitTopLevelLogical(normalized, "AND");
  if (andParts.length > 1) {
    let sawNull = false;
    for (const part of andParts) {
      const res = evalPredicate(part, resolveTerm);
      if (res === false) return false;
      if (res === null) sawNull = true;
    }
    return sawNull ? null : true;
  }

  const notMatch = normalized.match(/^NOT\s+(.+)$/i);
  if (notMatch) {
    const inner = evalPredicate(notMatch[1], resolveTerm);
    return inner === null ? null : !inner;
  }

  const termSrc = `(?:(?:COUNT|SUM|AVG|MIN|MAX)\\s*\\(\\s*(?:DISTINCT\\s+)?[\\w.*]+\\s*\\)|[\\w.]+)`;
  const valSrc = `(?:${QUOTED_LITERAL_RE.source}|-?[\\w.]+)`;

  const betweenMatch = normalized.match(
    new RegExp(`^(${termSrc})\\s+(NOT\\s+)?BETWEEN\\s+(${valSrc})\\s+AND\\s+(${valSrc})$`, "i")
  );
  if (betweenMatch) {
    const colVal = resolveTerm(betweenMatch[1], false);
    const low = resolveTerm(betweenMatch[3], true);
    const high = resolveTerm(betweenMatch[4], true);
    if (colVal === null || low === null || high === null) return null;
    const inside = compareNonNull(colVal, low) >= 0 && compareNonNull(colVal, high) <= 0;
    return betweenMatch[2] ? !inside : inside;
  }

  const inMatch = normalized.match(
    new RegExp(`^(${termSrc})\\s+(NOT\\s+)?IN\\s*\\(([\\s\\S]+)\\)$`, "i")
  );
  if (inMatch) {
    const colVal = resolveTerm(inMatch[1], false);
    if (colVal === null) return null;
    const items = splitOutsideQuotes(inMatch[3], ",", true).map((x) => parseLiteral(x));
    const found = items.some((it) => it !== null && cellsEqual(colVal, it));
    if (inMatch[2]) {
      if (found) return false;
      if (items.some((it) => it === null)) return null;
      return true;
    }
    if (found) return true;
    return items.some((it) => it === null) ? null : false;
  }

  const likeMatch = normalized.match(
    new RegExp(`^(${termSrc})\\s+(NOT\\s+)?(I?LIKE)\\s+(${QUOTED_LITERAL_RE.source})$`, "i")
  );
  if (likeMatch) {
    const colVal = resolveTerm(likeMatch[1], false);
    const rawPat = parseLiteral(likeMatch[4]);
    if (colVal === null || rawPat === null) return null;
    const matched = sqlLikeMatch(String(colVal), String(rawPat));
    return likeMatch[2] ? !matched : matched;
  }

  const nullMatch = normalized.match(new RegExp(`^(${termSrc})\\s+IS\\s+(NOT\\s+)?NULL$`, "i"));
  if (nullMatch) {
    const colVal = resolveTerm(nullMatch[1], false);
    const isNull = colVal === null || colVal === undefined;
    return nullMatch[2] ? !isNull : isNull;
  }

  const cmpMatch = normalized.match(
    new RegExp(`^(${termSrc})\\s*(=|!=|<>|>=|<=|>|<)\\s*(${termSrc}|${QUOTED_LITERAL_RE.source}|-?[\\w.]+)$`, "i")
  );
  if (cmpMatch) {
    const leftVal = resolveTerm(cmpMatch[1], false);
    const op = cmpMatch[2];
    const rightVal = resolveTerm(cmpMatch[3], true);
    return evalBinaryOp(leftVal, op, rightVal);
  }

  throw new SqlEvalError(
    `Unsupported or invalid SQL predicate: "${normalized.slice(0, 60)}"`
  );
}

function evalWhere(row: SqlRow, whereRaw?: string): boolean {
  if (!whereRaw) return true;
  return (
    evalPredicate(whereRaw, (token, isRhs) =>
      isRhs ? resolveOperand(row, token) : resolveColValue(row, token)
    ) === true
  );
}

function evalHaving(aggRow: SqlRow, bucket: SqlRow[], havingRaw: string): boolean {
  const sampleRow = bucket[0] ?? {};
  return (
    evalPredicate(havingRaw, (token, isRhs) => {
      const aggMatch = token.trim().match(AGG_EXPR_RE);
      if (aggMatch) {
        return evalAggregate(aggMatch[1], aggMatch[3], Boolean(aggMatch[2]), bucket);
      }
      if (isRhs) {
        if (isQuotedLiteral(token)) return parseLiteral(token);
        if (/^NULL$/i.test(token.trim())) return null;
        if (/^-?\d+(?:\.\d+)?$/.test(token.trim())) return Number(token.trim());
        if (hasCol(aggRow, token)) return resolveColValue(aggRow, token);
        if (hasCol(sampleRow, token)) return resolveColValue(sampleRow, token);
        return token.trim();
      }
      if (hasCol(aggRow, token)) return resolveColValue(aggRow, token);
      return resolveColValue(sampleRow, token);
    }) === true
  );
}

function findBestIndex(
  table: TableData,
  tableName: string,
  tableAlias: string,
  whereClause?: string
): string[] | null {
  if (!whereClause) return null;
  const trimmed = stripOuterParens(whereClause);
  // Top-level OR prevents a single B-tree index scan
  if (splitTopLevelLogical(trimmed, "OR").length > 1) return null;

  const eqCols = new Set<string>();
  const rangeCols = new Set<string>();

  const matchesTableCol = (rawCol: string): string | null => {
    const lower = rawCol.trim().toLowerCase();
    if (!lower.includes(".")) {
      return table.columns.includes(lower) ? lower : null;
    }
    const [prefix, bare] = lower.split(".");
    if ((prefix === tableName || prefix === tableAlias) && table.columns.includes(bare)) {
      return bare;
    }
    return null;
  };

  for (const part of splitTopLevelLogical(trimmed, "AND")) {
    const conj = stripOuterParens(part);
    if (/^NOT\s+/i.test(conj)) continue;
    if (splitTopLevelLogical(conj, "OR").length > 1) continue;

    const eqM = conj.match(/^([\w.]+)\s*=\s*.+$/i);
    if (eqM) {
      const col = matchesTableCol(eqM[1]);
      if (col) eqCols.add(col);
      continue;
    }

    const inM = conj.match(/^([\w.]+)\s+IN\s*\(/i);
    if (inM) {
      const col = matchesTableCol(inM[1]);
      if (col) eqCols.add(col);
      continue;
    }

    const rangeM = conj.match(/^([\w.]+)\s*(?:>=|<=|>|<|BETWEEN\b)/i);
    if (rangeM && !/\bNOT\s+BETWEEN\b/i.test(conj)) {
      const col = matchesTableCol(rangeM[1]);
      if (col) rangeCols.add(col);
      continue;
    }

    // Only prefix LIKE without leading wildcard (% or _) can use a B-tree index
    const likeM = conj.match(
      new RegExp(`^([\\w.]+)\\s+LIKE\\s+(${QUOTED_LITERAL_RE.source})$`, "i")
    );
    if (likeM) {
      const pat = String(parseLiteral(likeM[2]) ?? "");
      if (pat.length > 0 && !pat.startsWith("%") && !pat.startsWith("_")) {
        const col = matchesTableCol(likeM[1]);
        if (col) rangeCols.add(col);
      }
    }
  }

  let best: { cols: string[]; matchedLen: number } | null = null;
  for (const idxCols of table.indexes) {
    if (idxCols.length === 0) continue;
    let matchedLen = 0;
    for (const c of idxCols) {
      if (eqCols.has(c)) {
        matchedLen += 1;
      } else if (rangeCols.has(c)) {
        matchedLen += 1;
        break; // B-tree stops matching subsequent columns after first range predicate
      } else {
        break;
      }
    }
    if (matchedLen > 0 && (!best || matchedLen > best.matchedLen)) {
      best = { cols: idxCols, matchedLen };
    }
  }

  return best ? best.cols : null;
}

export function executeSandboxSql(
  rawSql: string,
  persistedStatements: string[] = []
): SqlExecutionResult {
  if (rawSql.length > 8000) {
    return {
      ok: false,
      error: "SQL input exceeds 8,000 character sandbox limit.",
      latency: "0.1 ms",
      columns: [],
      rows: [],
    };
  }
  const tables = createInitialTables();

  for (const prevStmt of persistedStatements.slice(-120)) {
    applyStatement(tables, prevStmt);
  }

  const cleanedSql = rawSql
    .split(/\r?\n/)
    .map((line) => {
      let inSingle = false;
      for (let i = 0; i < line.length; i += 1) {
        const ch = line[i];
        if (inSingle) {
          if (ch === "'") {
            if (line[i + 1] === "'") i += 1;
            else inSingle = false;
          }
          continue;
        }
        if (ch === "'") {
          inSingle = true;
          continue;
        }
        if (ch === "-" && line[i + 1] === "-") {
          return line.slice(0, i);
        }
      }
      return line;
    })
    .join("\n");

  const statements = splitOutsideQuotes(cleanedSql, ";")
    .map((s) => s.trim())
    .filter(Boolean);

  if (statements.length === 0) {
    return {
      ok: false,
      error: "Empty SQL query. Enter a SELECT, INSERT INTO, UPDATE, DELETE, CREATE TABLE, or CREATE INDEX statement.",
      latency: "0.1 ms",
      columns: [],
      rows: [],
    };
  }
  if (statements.length > 15) {
    return {
      ok: false,
      error: "Too many statements in one query (max 15 per run).",
      latency: "0.2 ms",
      columns: [],
      rows: [],
    };
  }

  let lastResult: SqlExecutionResult = {
    ok: true,
    plan: "DDL executed successfully",
    latency: "1.2 ms",
    columns: [],
    rows: [],
  };
  const mutatedStatements: string[] = [];

  for (const stmt of statements) {
    const step = applyStatement(tables, stmt);
    if (!step.ok) {
      return step;
    }
    if (step.mutated) {
      mutatedStatements.push(stmt);
    }
    lastResult = step.result;
  }

  return {
    ...lastResult,
    mutatedStatements,
    persistedCount: persistedStatements.length + mutatedStatements.length,
  };
}

function applyStatement(
  tables: Record<string, TableData>,
  stmt: string
):
  | { ok: true; mutated: boolean; result: SqlExecutionResult }
  | { ok: false; error: string; latency: string; columns: string[]; rows: Array<Record<string, string | number>> } {
  try {
    // 1. CREATE INDEX (supports single or multi-column composite B-tree indexes)
    const createIdx = stmt.match(
      /^CREATE\s+(?:UNIQUE\s+)?INDEX\s+(?:CONCURRENTLY\s+)?(?:IF\s+NOT\s+EXISTS\s+)?\w+\s+ON\s+(\w+)\s*\(\s*([^)]+)\s*\)$/i
    );
    if (createIdx) {
      const tableName = createIdx[1].toLowerCase();
      const cols = splitOutsideQuotes(createIdx[2], ",", true)
        .map((c) => c.trim().split(/\s+/)[0]?.toLowerCase())
        .filter(Boolean);
      const isBlockedKey = (k: string) =>
        k === "__proto__" || k === "constructor" || k === "prototype";
      if (isBlockedKey(tableName) || !Object.prototype.hasOwnProperty.call(tables, tableName) || cols.length === 0) {
        return {
          ok: false,
          error: `Table "${tableName}" does not exist.`,
          latency: "0.4 ms",
          columns: [],
          rows: [],
        };
      }
      const key = cols.join(",");
      if (!tables[tableName].indexes.some((idx) => idx.join(",") === key)) {
        tables[tableName].indexes.push(cols);
      }
      const colList = cols.join(", ");
      return {
        ok: true,
        mutated: true,
        result: {
          ok: true,
          plan: `Index created on ${tableName}(${colList})`,
          latency: "2.1 ms",
          columns: ["status"],
          rows: [{ status: `INDEX ${tableName}(${colList}) CREATED` }],
        },
      };
    }

    // 2. CREATE TABLE (supports IF NOT EXISTS & CHECK/PRIMARY constraints cleanly)
    const createTbl = stmt.match(
      /^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(\w+)\s*\(([\s\S]+)\)$/i
    );
    if (createTbl) {
      const tableName = createTbl[1].toLowerCase();
      const parts = splitOutsideQuotes(createTbl[2], ",", true)
        .map((p) => p.trim())
        .filter(Boolean);
      const cols = parts
        .filter((p) => !/^(?:CONSTRAINT|PRIMARY\s+KEY|FOREIGN\s+KEY|UNIQUE|CHECK)\b/i.test(p))
        .map((c) => c.trim().split(/\s+/)[0]?.toLowerCase())
        .filter(Boolean);
      tables[tableName] = {
        columns: cols,
        indexes: cols.length > 0 ? [[cols[0]]] : [],
        rows: [],
      };
      return {
        ok: true,
        mutated: true,
        result: {
          ok: true,
          plan: `Table ${tableName} created (${cols.length} columns)`,
          latency: "1.9 ms",
          columns: ["status"],
          rows: [{ status: `TABLE ${tableName} CREATED` }],
        },
      };
    }

    // 3. INSERT INTO (quote-aware single or multi-row VALUES (...), (...))
    const insertMatch = stmt.match(
      /^INSERT\s+INTO\s+(\w+)\s*\(([^)]+)\)\s*VALUES\s*([\s\S]+)$/i
    );
    if (insertMatch) {
      const tableName = insertMatch[1].toLowerCase();
      const table = tables[tableName];
      if (!table) {
        return {
          ok: false,
          error: `Relation "${tableName}" does not exist.`,
          latency: "0.4 ms",
          columns: [],
          rows: [],
        };
      }
      const cols = splitOutsideQuotes(insertMatch[2], ",", true).map((c) =>
        c.trim().toLowerCase()
      );
      const tuples = extractValueTuples(insertMatch[3]);
      if (!tuples || tuples.length === 0) {
        return {
          ok: false,
          error: "Invalid VALUES syntax in INSERT INTO.",
          latency: "0.3 ms",
          columns: [],
          rows: [],
        };
      }
      if (table.rows.length + tuples.length > 500) {
        return {
          ok: false,
          error: `Sandbox row cap reached for "${tableName}" (max 500 rows).`,
          latency: "0.3 ms",
          columns: [],
          rows: [],
        };
      }
      for (const tupleInner of tuples) {
        const vals = splitOutsideQuotes(tupleInner, ",", true).map(parseLiteral);
        if (cols.length !== vals.length) {
          return {
            ok: false,
            error: "INSERT column count does not match VALUES count.",
            latency: "0.3 ms",
            columns: [],
            rows: [],
          };
        }
        const row: SqlRow = Object.create(null);
        cols.forEach((c, idx) => {
          if (c !== "__proto__" && c !== "constructor" && c !== "prototype") {
            row[c] = vals[idx];
          }
        });
        table.rows.push(row);
      }
      return {
        ok: true,
        mutated: true,
        result: {
          ok: true,
          plan: `Inserted ${tuples.length} row(s) into ${tableName}`,
          latency: "1.4 ms",
          columns: ["status"],
          rows: [{ status: `INSERT 0 ${tuples.length} (${tableName})` }],
        },
      };
    }

    // 4. UPDATE table SET a = x, b = y [WHERE ...] (supports arithmetic col = col +/- N)
    const updateMatch = stmt.match(
      /^UPDATE\s+(\w+)\s+SET\s+([\s\S]+?)(?:\s+WHERE\s+([\s\S]+))?$/i
    );
    if (updateMatch) {
      const tableName = updateMatch[1].toLowerCase();
      const setRaw = updateMatch[2].trim();
      const whereClause = updateMatch[3]?.trim();
      const table = tables[tableName];
      if (!table) {
        return {
          ok: false,
          error: `Relation "${tableName}" does not exist.`,
          latency: "0.4 ms",
          columns: [],
          rows: [],
        };
      }
      const assignments = splitOutsideQuotes(setRaw, ",", true).map((part) => {
        const eqIdx = part.indexOf("=");
        if (eqIdx === -1) {
          throw new SqlEvalError(`Invalid SET assignment: "${part.trim()}"`);
        }
        const col = part.slice(0, eqIdx).trim().toLowerCase();
        const expr = part.slice(eqIdx + 1).trim();
        if (!/^\w+$/.test(col) || !expr) {
          throw new SqlEvalError(`Invalid SET assignment: "${part.trim()}"`);
        }
        return { col, expr };
      });
      if (whereClause && table.rows.length === 0) {
        evalWhere({}, whereClause);
      }
      let updatedCount = 0;
      for (const row of table.rows) {
        if (evalWhere(row, whereClause)) {
          const updates: Array<[string, CellVal]> = [];
          for (const { col, expr } of assignments) {
            const arithM = expr.match(/^([\w.]+)\s*([+-])\s*(\d+(?:\.\d+)?)$/);
            if (arithM) {
              const base = resolveColValue(row, arithM[1]);
              if (base === null) {
                updates.push([col, null]);
              } else {
                const baseNum = Number(base);
                const delta = Number(arithM[3]);
                if (Number.isNaN(baseNum) || Number.isNaN(delta)) {
                  throw new SqlEvalError(`Invalid numeric expression: "${expr}"`);
                }
                updates.push([col, arithM[2] === "+" ? baseNum + delta : baseNum - delta]);
              }
            } else {
              updates.push([col, resolveOperand(row, expr)]);
            }
          }
          for (const [col, val] of updates) {
            row[col] = val;
          }
          updatedCount += 1;
        }
      }
      return {
        ok: true,
        mutated: true,
        result: {
          ok: true,
          plan: `Updated ${updatedCount} row(s) in ${tableName}`,
          latency: "1.5 ms",
          columns: ["status"],
          rows: [{ status: `UPDATE ${updatedCount}` }],
        },
      };
    }

    // 5. DELETE FROM table [WHERE ...]
    const deleteMatch = stmt.match(
      /^DELETE\s+FROM\s+(\w+)(?:\s+WHERE\s+([\s\S]+))?$/i
    );
    if (deleteMatch) {
      const tableName = deleteMatch[1].toLowerCase();
      const whereClause = deleteMatch[2]?.trim();
      const table = tables[tableName];
      if (!table) {
        return {
          ok: false,
          error: `Relation "${tableName}" does not exist.`,
          latency: "0.4 ms",
          columns: [],
          rows: [],
        };
      }
      if (whereClause && table.rows.length === 0) {
        evalWhere({}, whereClause);
      }
      const before = table.rows.length;
      table.rows = whereClause ? table.rows.filter((r) => !evalWhere(r, whereClause)) : [];
      const deletedCount = before - table.rows.length;
      return {
        ok: true,
        mutated: true,
        result: {
          ok: true,
          plan: `Deleted ${deletedCount} row(s) from ${tableName}`,
          latency: "1.3 ms",
          columns: ["status"],
          rows: [{ status: `DELETE ${deletedCount}` }],
        },
      };
    }

    // 6. SELECT (supports DISTINCT, INNER/LEFT JOIN with ON AND, WHERE, GROUP BY + HAVING, ORDER BY multi-col, LIMIT + OFFSET)
    const selectMatch = stmt.match(
      /^(?:EXPLAIN\s+(?:ANALYZE\s+)?)?SELECT\s+(?:(DISTINCT)\s+)?(.+?)\s+FROM\s+(\w+)(?:\s+(?:AS\s+)?(\w+))?(?:\s+(INNER|LEFT)\s+JOIN\s+(\w+)(?:\s+(?:AS\s+)?(\w+))?\s+ON\s+([\w.]+)\s*=\s*([\w.]+)(?:\s+AND\s+(.+?))?)?(?:\s+WHERE\s+(.+?))?(?:\s+GROUP\s+BY\s+([\w.,\s]+?))?(?:\s+HAVING\s+(.+?))?(?:\s+ORDER\s+BY\s+([\w.,\s]+?))?(?:\s+LIMIT\s+(\d+)(?:\s+OFFSET\s+(\d+))?)?$/i
    );
    if (selectMatch) {
      const isDistinct = Boolean(selectMatch[1]);
      const colsRaw = selectMatch[2].trim();
      const leftName = selectMatch[3].toLowerCase();
      const leftAlias = selectMatch[4]?.toLowerCase() ?? leftName;
      const joinType = selectMatch[5]?.toUpperCase() as "INNER" | "LEFT" | undefined;
      const rightName = selectMatch[6]?.toLowerCase();
      const rightAlias = selectMatch[7]?.toLowerCase() ?? rightName;
      const joinLeftExpr = selectMatch[8]?.toLowerCase();
      const joinRightExpr = selectMatch[9]?.toLowerCase();
      const joinExtraAnd = selectMatch[10]?.trim();
      const whereClause = selectMatch[11]?.trim();
      const groupByRaw = selectMatch[12]?.trim();
      const havingClause = selectMatch[13]?.trim();
      const orderByRaw = selectMatch[14]?.trim();
      const limit = selectMatch[15] ? Number(selectMatch[15]) : DEFAULT_ROW_LIMIT;
      const offset = selectMatch[16] ? Number(selectMatch[16]) : 0;

      const leftTable = tables[leftName];
      if (!leftTable) {
        return {
          ok: false,
          error: `Relation "${leftName}" does not exist.`,
          latency: "0.5 ms",
          columns: [],
          rows: [],
        };
      }

      let combinedRows: SqlRow[] = [];
      let availableItems: string[] = [...leftTable.columns];

      if (joinType && rightName && joinLeftExpr && joinRightExpr) {
        const rightTable = tables[rightName];
        if (!rightTable) {
          return {
            ok: false,
            error: `Joined relation "${rightName}" does not exist.`,
            latency: "0.5 ms",
            columns: [],
            rows: [],
          };
        }
        const colliding = new Set(
          leftTable.columns.filter((c) => rightTable.columns.includes(c))
        );
        availableItems = [
          ...leftTable.columns.map((c) => (colliding.has(c) ? `${leftAlias}.${c}` : c)),
          ...rightTable.columns.map((c) => (colliding.has(c) ? `${rightAlias}.${c}` : c)),
        ];

        for (const lRow of leftTable.rows) {
          const scopedLeft: SqlRow = {};
          for (const k of leftTable.columns) {
            const v = lRow[k] === undefined ? null : lRow[k];
            scopedLeft[`${leftName}.${k}`] = v;
            scopedLeft[`${leftAlias}.${k}`] = v;
            if (!colliding.has(k)) scopedLeft[k] = v;
          }
          let matchedAny = false;
          for (const rRow of rightTable.rows) {
            const scoped: SqlRow = { ...scopedLeft };
            for (const k of rightTable.columns) {
              const v = rRow[k] === undefined ? null : rRow[k];
              scoped[`${rightName}.${k}`] = v;
              scoped[`${rightAlias}.${k}`] = v;
              if (!colliding.has(k)) scoped[k] = v;
            }
            const lKey = resolveColValue(scoped, joinLeftExpr);
            const rKey = resolveColValue(scoped, joinRightExpr);
            const keysMatch = cellsEqual(lKey, rKey);
            if (keysMatch && (!joinExtraAnd || evalWhere(scoped, joinExtraAnd))) {
              if (combinedRows.length >= 5000) {
                return {
                  ok: false,
                  error: "JOIN result exceeded 5,000 intermediate rows limit in browser sandbox.",
                  latency: "0.5 ms",
                  columns: [],
                  rows: [],
                };
              }
              matchedAny = true;
              combinedRows.push(scoped);
            }
          }
          if (joinType === "LEFT" && !matchedAny) {
            if (combinedRows.length >= 5000) {
              return {
                ok: false,
                error: "JOIN result exceeded 5,000 intermediate rows limit in browser sandbox.",
                latency: "0.5 ms",
                columns: [],
                rows: [],
              };
            }
            const nullRight: SqlRow = { ...scopedLeft };
            for (const k of rightTable.columns) {
              nullRight[`${rightName}.${k}`] = null;
              nullRight[`${rightAlias}.${k}`] = null;
              if (!colliding.has(k)) nullRight[k] = null;
            }
            combinedRows.push(nullRight);
          }
        }
      } else {
        combinedRows = leftTable.rows.map((r) => {
          const copy: SqlRow = {};
          for (const k of leftTable.columns) {
            const v = r[k] === undefined ? null : r[k];
            copy[k] = v;
            copy[`${leftName}.${k}`] = v;
            copy[`${leftAlias}.${k}`] = v;
          }
          return copy;
        });
      }

      if (whereClause) {
        if (combinedRows.length === 0) {
          evalWhere({}, whereClause);
        }
        combinedRows = combinedRows.filter((r) => evalWhere(r, whereClause));
      }

      const selectItems =
        colsRaw === "*"
          ? availableItems
          : splitOutsideQuotes(colsRaw, ",", true).map((c) => c.trim());

      const parsedSelect = selectItems.map((rawExpr) => {
        const asMatch = rawExpr.match(/^(.+?)\s+AS\s+(\w+)$/i);
        const expr = (asMatch ? asMatch[1] : rawExpr).trim();
        const alias = asMatch ? asMatch[2].toLowerCase() : null;
        const baseName = extractOutputColName(rawExpr);
        return { rawExpr, expr, alias, baseName };
      });

      // Disambiguate colliding bare column names across JOINs (e.g., p.id, o.id -> p_id, o_id)
      const nameCounts = new Map<string, number>();
      for (const item of parsedSelect) {
        nameCounts.set(item.baseName, (nameCounts.get(item.baseName) ?? 0) + 1);
      }
      const outputCols: string[] = parsedSelect.map((item) => {
        if (
          !item.alias &&
          (nameCounts.get(item.baseName) ?? 0) > 1 &&
          !item.expr.includes("(") &&
          item.expr.includes(".")
        ) {
          return item.expr.toLowerCase().replace(/\./g, "_");
        }
        return item.baseName;
      });
      const aliasSet = new Set(
        parsedSelect.filter((i) => i.alias !== null).map((i) => i.alias!)
      );

      const hasAggregates =
        Boolean(groupByRaw) ||
        Boolean(havingClause) ||
        parsedSelect.some((item) => AGG_EXPR_RE.test(item.expr));

      const orderSpecs = orderByRaw
        ? orderByRaw
            .split(",")
            .map((part) => {
              const m = part.trim().match(/^([\w.]+)(?:\s+(ASC|DESC))?$/i);
              if (!m) return null;
              return {
                col: m[1].toLowerCase(),
                dir: m[2]?.toUpperCase() === "DESC" ? -1 : 1,
              };
            })
            .filter((s): s is { col: string; dir: number } => Boolean(s))
        : [];

      const sortEntries = (entries: Array<{ source: SqlRow; out: SqlRow }>) => {
        if (orderSpecs.length === 0) return;
        entries.sort((a, b) => {
          for (const spec of orderSpecs) {
            const av = aliasSet.has(spec.col)
              ? (a.out[spec.col] ?? null)
              : hasCol(a.source, spec.col)
                ? resolveColValue(a.source, spec.col)
                : (a.out[spec.col] ?? null);
            const bv = aliasSet.has(spec.col)
              ? (b.out[spec.col] ?? null)
              : hasCol(b.source, spec.col)
                ? resolveColValue(b.source, spec.col)
                : (b.out[spec.col] ?? null);
            if (av === null && bv === null) continue;
            if (av === null) return 1 * spec.dir;
            if (bv === null) return -1 * spec.dir;
            const cmp = compareNonNull(av, bv);
            if (cmp !== 0) return cmp * spec.dir;
          }
          return 0;
        });
      };

      let outputRows: SqlRow[] = [];

      if (hasAggregates) {
        const groupKeys = groupByRaw
          ? splitOutsideQuotes(groupByRaw, ",", true).map((g) => g.trim().toLowerCase())
          : [];
        const groups = new Map<string, SqlRow[]>();

        for (const row of combinedRows) {
          const key = groupKeys.map((gk) => cellKey(resolveColValue(row, gk))).join("||");
          const bucket = groups.get(key) ?? [];
          bucket.push(row);
          groups.set(key, bucket);
        }

        if (groups.size === 0 && groupKeys.length === 0) {
          groups.set("__all__", []);
        }
        if (havingClause && groups.size === 0) {
          evalHaving({}, [], havingClause);
        }

        const aggEntries: Array<{ source: SqlRow; out: SqlRow }> = [];

        for (const [, bucket] of groups) {
          const aggRow: SqlRow = {};
          parsedSelect.forEach((item, idx) => {
            const outKey = outputCols[idx];
            const fnMatch = item.expr.match(AGG_EXPR_RE);
            if (fnMatch) {
              aggRow[outKey] = evalAggregate(
                fnMatch[1],
                fnMatch[3],
                Boolean(fnMatch[2]),
                bucket
              );
            } else {
              aggRow[outKey] = bucket[0] ? resolveColValue(bucket[0], item.expr) : null;
            }
          });
          if (!havingClause || evalHaving(aggRow, bucket, havingClause)) {
            aggEntries.push({ source: bucket[0] ?? {}, out: aggRow });
          }
        }

        sortEntries(aggEntries);
        outputRows = aggEntries.map((e) => e.out);
      } else {
        const rowEntries = combinedRows.map((row) => {
          const out: SqlRow = {};
          parsedSelect.forEach((item, idx) => {
            out[outputCols[idx]] = resolveColValue(row, item.expr);
          });
          return { source: row, out };
        });

        sortEntries(rowEntries);
        outputRows = rowEntries.map((e) => e.out);
      }

      if (isDistinct) {
        const seenKeys = new Set<string>();
        outputRows = outputRows.filter((row) => {
          const key = outputCols.map((c) => cellKey(row[c] ?? null)).join("|");
          if (seenKeys.has(key)) return false;
          seenKeys.add(key);
          return true;
        });
      }

      outputRows = outputRows.slice(offset, offset + limit);

      const matchedIndex = findBestIndex(leftTable, leftName, leftAlias, whereClause);
      const usesIndex = Boolean(matchedIndex);

      const planPrefix = joinType
        ? `${joinType} Join (${leftName}, ${rightName})`
        : matchedIndex
          ? `Index Scan using idx_${leftName}_${matchedIndex.join("_")}`
          : `Seq Scan on ${leftName}`;

      const formattedRows: Array<Record<string, string | number>> = outputRows.map(
        (row) => {
          const out: Record<string, string | number> = {};
          for (const col of outputCols) {
            const val = row[col];
            out[col] = val === null || val === undefined ? "NULL" : val;
          }
          return out;
        }
      );

      return {
        ok: true,
        mutated: false,
        result: {
          ok: true,
          plan: `${planPrefix} (rows=${formattedRows.length})`,
          latency: usesIndex || joinType ? "1.6 ms" : "184.2 ms",
          columns: outputCols,
          rows: formattedRows,
        },
      };
    }

    return {
      ok: false,
      error: `SQL syntax error near "${stmt.slice(0, 40)}". Supported: SELECT (with JOIN, WHERE, GROUP BY, HAVING, ORDER BY), INSERT INTO, UPDATE, DELETE, CREATE TABLE, CREATE INDEX.`,
      latency: "0.3 ms",
      columns: [],
      rows: [],
    };
  } catch (err) {
    if (err instanceof SqlEvalError) {
      return {
        ok: false,
        error: err.message,
        latency: "0.3 ms",
        columns: [],
        rows: [],
      };
    }
    throw err;
  }
}
