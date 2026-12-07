/**
 * Full relational SQL sandbox for DB Studio (/tools?tool=db) and Academy (/learn).
 * Executes CREATE TABLE, CREATE INDEX, INSERT INTO, UPDATE, DELETE, INNER/LEFT JOIN,
 * WHERE comparisons, GROUP BY + aggregates (COUNT/SUM/AVG/MIN/MAX), ORDER BY, and EXPLAIN ANALYZE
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

type CellVal = string | number;
type SqlRow = Record<string, CellVal>;

interface TableData {
  columns: string[];
  indexes: Set<string>;
  rows: SqlRow[];
}

function createInitialTables(): Record<string, TableData> {
  return {
    products: {
      columns: ["id", "title", "category", "stock", "price_paise"],
      indexes: new Set(["id"]),
      rows: [
        { id: "prod_101", title: "Mechanical Keyboard", category: "peripherals", stock: 0, price_paise: 249900 },
        { id: "prod_102", title: "USB-C Hub 7-in-1", category: "accessories", stock: 0, price_paise: 129900 },
        { id: "prod_103", title: "27-inch IPS Monitor", category: "displays", stock: 14, price_paise: 1899900 },
        { id: "prod_104", title: "Wireless Mouse", category: "peripherals", stock: 22, price_paise: 89900 },
      ],
    },
    orders: {
      columns: ["id", "user_id", "product_id", "total_paise", "status"],
      indexes: new Set(["id"]),
      rows: [
        { id: "ord_501", user_id: "u-fe-1", product_id: "prod_101", total_paise: 249900, status: "paid" },
        { id: "ord_502", user_id: "u-be-1", product_id: "prod_104", total_paise: 89900, status: "pending" },
        { id: "ord_503", user_id: "u-fe-1", product_id: "prod_103", total_paise: 1899900, status: "paid" },
      ],
    },
  };
}

function parseLiteral(raw: string): CellVal {
  const cleaned = raw.trim();
  if (
    (cleaned.startsWith("'") && cleaned.endsWith("'")) ||
    (cleaned.startsWith('"') && cleaned.endsWith('"'))
  ) {
    return cleaned.slice(1, -1);
  }
  const num = Number(cleaned);
  return Number.isNaN(num) ? cleaned : num;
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

function resolveColValue(row: SqlRow, colRef: string): CellVal {
  const lower = colRef.trim().toLowerCase();
  if (lower in row) return row[lower];
  const bare = lower.includes(".") ? lower.split(".").pop()! : lower;
  return row[bare] ?? "NULL";
}

function evalWhere(row: SqlRow, whereRaw?: string): boolean {
  if (!whereRaw) return true;
  if (/\s+AND\s+/i.test(whereRaw)) {
    return whereRaw
      .split(/\s+AND\s+/i)
      .every((part) => evalWhere(row, part.trim()));
  }
  const nullMatch = whereRaw
    .trim()
    .match(/^([\w.]+)\s+IS\s+(NOT\s+)?NULL$/i);
  if (nullMatch) {
    const colVal = resolveColValue(row, nullMatch[1]);
    const isNull = colVal === "NULL" || colVal === undefined;
    return nullMatch[2] ? !isNull : isNull;
  }
  const m = whereRaw
    .trim()
    .match(/^([\w.]+)\s*(=|!=|<>|>=|<=|>|<)\s*(['"][^'"]*['"]|[\w.-]+)$/i);
  if (!m) return true;
  const colVal = resolveColValue(row, m[1]);
  const op = m[2];
  const rhs = parseLiteral(m[3]);
  if (op === "=") return String(colVal) === String(rhs);
  if (op === "!=" || op === "<>") return String(colVal) !== String(rhs);
  const ln = Number(colVal);
  const rn = Number(rhs);
  if (Number.isNaN(ln) || Number.isNaN(rn)) return false;
  if (op === ">") return ln > rn;
  if (op === "<") return ln < rn;
  if (op === ">=") return ln >= rn;
  if (op === "<=") return ln <= rn;
  return true;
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

  for (const prevStmt of persistedStatements.slice(-50)) {
    applyStatement(tables, prevStmt);
  }

  const cleanedSql = rawSql
    .split(/\r?\n/)
    .map((line) => {
      const idx = line.indexOf("--");
      if (idx === -1) return line;
      const before = line.slice(0, idx);
      const singleQuotes = (before.match(/'/g) || []).length;
      return singleQuotes % 2 === 0 ? before : line;
    })
    .join("\n");

  const statements = cleanedSql
    .split(";")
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
  | { ok: false; error: string; latency: string; columns: string[]; rows: SqlRow[] } {
  // 1. CREATE INDEX (supports single or multi-column composite indexes, UNIQUE, CONCURRENTLY & IF NOT EXISTS)
  const createIdx = stmt.match(
    /^CREATE\s+(?:UNIQUE\s+)?INDEX\s+(?:CONCURRENTLY\s+)?(?:IF\s+NOT\s+EXISTS\s+)?\w+\s+ON\s+(\w+)\s*\(\s*([^)]+)\s*\)$/i
  );
  if (createIdx) {
    const tableName = createIdx[1].toLowerCase();
    const cols = createIdx[2]
      .split(",")
      .map((c) => c.trim().split(/\s+/)[0]?.toLowerCase())
      .filter(Boolean);
    if (!tables[tableName] || cols.length === 0) {
      return {
        ok: false,
        error: `Table "${tableName}" does not exist.`,
        latency: "0.4 ms",
        columns: [],
        rows: [],
      };
    }
    for (const c of cols) {
      tables[tableName].indexes.add(c);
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
    const parts: string[] = [];
    let cur = "";
    let depth = 0;
    for (const ch of createTbl[2]) {
      if (ch === "(") depth++;
      else if (ch === ")") depth = Math.max(0, depth - 1);
      if (ch === "," && depth === 0) {
        parts.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    if (cur.trim()) parts.push(cur.trim());
    const cols = parts
      .filter((p) => !/^(?:CONSTRAINT|PRIMARY\s+KEY|FOREIGN\s+KEY|UNIQUE|CHECK)\b/i.test(p))
      .map((c) => c.trim().split(/\s+/)[0]?.toLowerCase())
      .filter(Boolean);
    tables[tableName] = {
      columns: cols,
      indexes: new Set(cols.slice(0, 1)),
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

  // 3. INSERT INTO
  const insertMatch = stmt.match(
    /^INSERT\s+INTO\s+(\w+)\s*\(([^)]+)\)\s*VALUES\s*\(([^)]+)\)$/i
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
    const cols = insertMatch[2].split(",").map((c) => c.trim().toLowerCase());
    const vals = insertMatch[3].split(",").map(parseLiteral);
    if (cols.length !== vals.length) {
      return {
        ok: false,
        error: "INSERT column count does not match VALUES count.",
        latency: "0.3 ms",
        columns: [],
        rows: [],
      };
    }
    const row: SqlRow = {};
    cols.forEach((c, idx) => {
      row[c] = vals[idx];
    });
    table.rows.push(row);
    return {
      ok: true,
      mutated: true,
      result: {
        ok: true,
        plan: `Inserted 1 row into ${tableName}`,
        latency: "1.4 ms",
        columns: ["status"],
        rows: [{ status: `INSERT 0 1 (${tableName})` }],
      },
    };
  }

  // 4. UPDATE table SET col = val [WHERE ...]
  const updateMatch = stmt.match(
    /^UPDATE\s+(\w+)\s+SET\s+(\w+)\s*=\s*(['"][^'"]*['"]|[\w.-]+)(?:\s+WHERE\s+(.+))?$/i
  );
  if (updateMatch) {
    const tableName = updateMatch[1].toLowerCase();
    const setCol = updateMatch[2].toLowerCase();
    const setVal = parseLiteral(updateMatch[3]);
    const whereClause = updateMatch[4];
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
    let updatedCount = 0;
    for (const row of table.rows) {
      if (evalWhere(row, whereClause)) {
        row[setCol] = setVal;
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
    /^DELETE\s+FROM\s+(\w+)(?:\s+WHERE\s+(.+))?$/i
  );
  if (deleteMatch) {
    const tableName = deleteMatch[1].toLowerCase();
    const whereClause = deleteMatch[2];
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

  // 6. SELECT (supports INNER/LEFT JOIN with ON AND, WHERE, GROUP BY + HAVING, ORDER BY multi-col, LIMIT)
  const selectMatch = stmt.match(
    /^(?:EXPLAIN\s+(?:ANALYZE\s+)?)?SELECT\s+(.+?)\s+FROM\s+(\w+)(?:\s+(?:AS\s+)?(\w+))?(?:\s+(INNER|LEFT)\s+JOIN\s+(\w+)(?:\s+(?:AS\s+)?(\w+))?\s+ON\s+([\w.]+)\s*=\s*([\w.]+)(?:\s+AND\s+(.+?))?)?(?:\s+WHERE\s+(.+?))?(?:\s+GROUP\s+BY\s+([\w.,\s]+?))?(?:\s+HAVING\s+(.+?))?(?:\s+ORDER\s+BY\s+([\w.,\s]+?))?(?:\s+LIMIT\s+(\d+))?$/i
  );
  if (selectMatch) {
    const colsRaw = selectMatch[1].trim();
    const leftName = selectMatch[2].toLowerCase();
    const leftAlias = selectMatch[3]?.toLowerCase() ?? leftName;
    const joinType = selectMatch[4]?.toUpperCase() as "INNER" | "LEFT" | undefined;
    const rightName = selectMatch[5]?.toLowerCase();
    const rightAlias = selectMatch[6]?.toLowerCase() ?? rightName;
    const joinLeftExpr = selectMatch[7]?.toLowerCase();
    const joinRightExpr = selectMatch[8]?.toLowerCase();
    const joinExtraAnd = selectMatch[9]?.trim();
    const whereClause = selectMatch[10]?.trim();
    const groupByRaw = selectMatch[11]?.trim();
    const havingClause = selectMatch[12]?.trim();
    const orderByRaw = selectMatch[13]?.trim();
    const limit = selectMatch[14] ? Number(selectMatch[14]) : 50;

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
    let availableCols: string[] = [...leftTable.columns];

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
      availableCols = Array.from(
        new Set([...leftTable.columns, ...rightTable.columns])
      );

      for (const lRow of leftTable.rows) {
        const scopedLeft: SqlRow = { ...lRow };
        for (const [k, v] of Object.entries(lRow)) {
          scopedLeft[`${leftName}.${k}`] = v;
          scopedLeft[`${leftAlias}.${k}`] = v;
        }
        let matchedAny = false;
        for (const rRow of rightTable.rows) {
          const scoped: SqlRow = { ...rRow, ...scopedLeft };
          for (const [k, v] of Object.entries(rRow)) {
            scoped[`${rightName}.${k}`] = v;
            scoped[`${rightAlias}.${k}`] = v;
          }
          const keysMatch =
            String(resolveColValue(scoped, joinLeftExpr)) ===
            String(resolveColValue(scoped, joinRightExpr));
          if (keysMatch && (!joinExtraAnd || evalWhere(scoped, joinExtraAnd))) {
            matchedAny = true;
            combinedRows.push(scoped);
          }
        }
        if (joinType === "LEFT" && !matchedAny) {
          for (const k of rightTable.columns) {
            scopedLeft[`${rightName}.${k}`] = "NULL";
            scopedLeft[`${rightAlias}.${k}`] = "NULL";
          }
          combinedRows.push(scopedLeft);
        }
      }
    } else {
      combinedRows = leftTable.rows.map((r) => {
        const copy: SqlRow = { ...r };
        for (const [k, v] of Object.entries(r)) {
          copy[`${leftName}.${k}`] = v;
          copy[`${leftAlias}.${k}`] = v;
        }
        return copy;
      });
    }

    if (whereClause) {
      combinedRows = combinedRows.filter((r) => evalWhere(r, whereClause));
    }

    const selectItems =
      colsRaw === "*"
        ? availableCols
        : colsRaw.split(",").map((c) => c.trim());

    const hasAggregates =
      Boolean(groupByRaw) ||
      selectItems.some((c) => /^(COUNT|SUM|AVG|MIN|MAX)\s*\(/i.test(c));

    let outputRows: SqlRow[] = [];
    let outputCols: string[] = [];

    if (hasAggregates) {
      const groupKeys = groupByRaw
        ? groupByRaw.split(",").map((g) => g.trim().toLowerCase())
        : [];
      const groups = new Map<string, SqlRow[]>();

      for (const row of combinedRows) {
        const key = groupKeys.map((gk) => String(resolveColValue(row, gk))).join("||");
        const bucket = groups.get(key) ?? [];
        bucket.push(row);
        groups.set(key, bucket);
      }

      if (groups.size === 0 && groupKeys.length === 0) {
        groups.set("__all__", []);
      }

      outputCols = selectItems.map(extractOutputColName);

      for (const [, bucket] of groups) {
        const aggRow: SqlRow = {};
        selectItems.forEach((rawExpr, idx) => {
          const asMatch = rawExpr.match(/^(.+?)\s+AS\s+(\w+)$/i);
          const expr = (asMatch ? asMatch[1] : rawExpr).trim();
          const outKey = outputCols[idx];
          const fnMatch = expr.match(/^(COUNT|SUM|AVG|MIN|MAX)\s*\(\s*([\w.*]+)\s*\)$/i);
          if (fnMatch) {
            const fn = fnMatch[1].toUpperCase();
            const arg = fnMatch[2];
            if (fn === "COUNT") {
              aggRow[outKey] =
                arg === "*"
                  ? bucket.length
                  : bucket.filter((r) => resolveColValue(r, arg) !== "NULL").length;
            } else {
              const nums = bucket
                .map((r) => Number(resolveColValue(r, arg)))
                .filter((n) => !Number.isNaN(n));
              if (nums.length === 0) {
                aggRow[outKey] = 0;
              } else if (fn === "SUM") {
                aggRow[outKey] = nums.reduce((a, b) => a + b, 0);
              } else if (fn === "AVG") {
                aggRow[outKey] = Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 100) / 100;
              } else if (fn === "MIN") {
                aggRow[outKey] = Math.min(...nums);
              } else {
                aggRow[outKey] = Math.max(...nums);
              }
            }
          } else {
            aggRow[outKey] = bucket[0] ? resolveColValue(bucket[0], expr) : "NULL";
          }
        });
        let keepGroup = true;
        if (havingClause) {
          const cntM = havingClause.match(/^COUNT\(\s*\*\s*\)\s*(>=|<=|!=|<>|=|>|<)\s*(\d+)$/i);
          if (cntM) {
            const cmp = cntM[1];
            const rhs = Number(cntM[2]);
            const lhs = bucket.length;
            keepGroup =
              cmp === ">" ? lhs > rhs :
              cmp === ">=" ? lhs >= rhs :
              cmp === "<" ? lhs < rhs :
              cmp === "<=" ? lhs <= rhs :
              cmp === "=" ? lhs === rhs :
              lhs !== rhs;
          } else {
            keepGroup = evalWhere(aggRow, havingClause);
          }
        }
        if (keepGroup) {
          outputRows.push(aggRow);
        }
      }
    } else {
      outputCols = selectItems.map(extractOutputColName);
      outputRows = combinedRows.map((row) => {
        const out: SqlRow = {};
        selectItems.forEach((rawExpr, idx) => {
          const asMatch = rawExpr.match(/^(.+?)\s+AS\s+(\w+)$/i);
          const expr = (asMatch ? asMatch[1] : rawExpr).trim();
          out[outputCols[idx]] = resolveColValue(row, expr);
        });
        return out;
      });
    }

    if (orderByRaw) {
      const orderSpecs = orderByRaw
        .split(",")
        .map((part) => {
          const m = part.trim().match(/^([\w.]+)(?:\s+(ASC|DESC))?$/i);
          if (!m) return null;
          return {
            col: m[1].toLowerCase(),
            dir: m[2]?.toUpperCase() === "DESC" ? -1 : 1,
          };
        })
        .filter((s): s is { col: string; dir: number } => Boolean(s));

      if (orderSpecs.length > 0) {
        outputRows.sort((a, b) => {
          for (const spec of orderSpecs) {
            const av = a[spec.col] ?? resolveColValue(a, spec.col);
            const bv = b[spec.col] ?? resolveColValue(b, spec.col);
            let cmp = 0;
            if (typeof av === "number" && typeof bv === "number") {
              cmp = av - bv;
            } else {
              cmp = String(av).localeCompare(String(bv));
            }
            if (cmp !== 0) return cmp * spec.dir;
          }
          return 0;
        });
      }
    }

    outputRows = outputRows.slice(0, limit);

    const whereColMatch = whereClause?.match(/^([\w.]+)/)?.[1]?.toLowerCase();
    const bareWhere = whereColMatch?.includes(".") ? whereColMatch.split(".").pop() : whereColMatch;
    const usesIndex = bareWhere ? leftTable.indexes.has(bareWhere) : Boolean(joinType);

    const planPrefix = joinType ? `${joinType} Join (${leftName}, ${rightName})` : usesIndex
      ? `Index Scan using idx_${leftName}_${bareWhere}`
      : `Seq Scan on ${leftName}`;

    return {
      ok: true,
      mutated: false,
      result: {
        ok: true,
        plan: `${planPrefix} (rows=${outputRows.length})`,
        latency: usesIndex || joinType ? "1.6 ms" : "184.2 ms",
        columns: outputCols,
        rows: outputRows,
      },
    };
  }

  return {
    ok: false,
    error: `SQL syntax error near "${stmt.slice(0, 40)}". Supported: SELECT (with JOIN, WHERE, GROUP BY, ORDER BY), INSERT INTO, UPDATE, DELETE, CREATE TABLE, CREATE INDEX.`,
    latency: "0.3 ms",
    columns: [],
    rows: [],
  };
}
