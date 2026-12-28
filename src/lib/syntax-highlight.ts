/**
 * Zero-dependency client-side syntax tokenizer for RoleLoop code windows and editors.
 * Supports TypeScript/JavaScript, Python, Java, SQL, HTML/CSS, JSON, and Shell.
 */

export type SyntaxTokenType =
  | "plain"
  | "keyword"
  | "string"
  | "comment"
  | "number"
  | "type"
  | "function"
  | "operator";

export interface SyntaxToken {
  type: SyntaxTokenType;
  value: string;
}

const JS_TS_KEYWORDS = new Set([
  "import", "from", "export", "default", "const", "let", "var", "function",
  "async", "await", "return", "if", "else", "for", "while", "do", "switch",
  "case", "break", "continue", "try", "catch", "finally", "throw", "new",
  "class", "extends", "implements", "interface", "type", "enum", "public",
  "private", "protected", "readonly", "static", "this", "super", "typeof",
  "instanceof", "in", "of", "as", "true", "false", "null", "undefined", "void",
]);

const PYTHON_KEYWORDS = new Set([
  "def", "class", "return", "if", "elif", "else", "for", "while", "break",
  "continue", "pass", "import", "from", "as", "with", "try", "except",
  "finally", "raise", "lambda", "yield", "async", "await", "in", "not",
  "and", "or", "is", "global", "nonlocal", "del", "assert", "True", "False", "None",
]);

const JAVA_KEYWORDS = new Set([
  "public", "private", "protected", "class", "interface", "enum", "extends",
  "implements", "static", "final", "void", "return", "if", "else", "for",
  "while", "do", "switch", "case", "break", "continue", "try", "catch",
  "finally", "throw", "throws", "new", "this", "super", "import", "package",
  "boolean", "int", "long", "double", "float", "char", "byte", "short",
  "true", "false", "null", "var", "record",
]);

const SQL_KEYWORDS = new Set([
  "SELECT", "FROM", "WHERE", "JOIN", "INNER", "LEFT", "RIGHT", "FULL", "OUTER",
  "ON", "AS", "GROUP", "BY", "ORDER", "HAVING", "LIMIT", "OFFSET", "DISTINCT",
  "INSERT", "INTO", "VALUES", "UPDATE", "SET", "DELETE", "CREATE", "TABLE",
  "ALTER", "DROP", "INDEX", "VIEW", "WITH", "UNION", "ALL", "CASE", "WHEN",
  "THEN", "ELSE", "END", "AND", "OR", "NOT", "IN", "IS", "NULL", "BETWEEN",
  "LIKE", "ILIKE", "EXISTS", "ASC", "DESC", "PRIMARY", "KEY", "FOREIGN",
  "REFERENCES", "DEFAULT", "CHECK", "UNIQUE", "OVER", "PARTITION", "RANK",
  "DENSE_RANK", "ROW_NUMBER", "COUNT", "SUM", "AVG", "MIN", "MAX", "COALESCE",
  "CAST", "TRUE", "FALSE", "EXPLAIN", "ANALYZE", "BEGIN", "COMMIT", "ROLLBACK",
]);

const BUILTIN_TYPES = new Set([
  "string", "number", "boolean", "any", "unknown", "never", "object", "symbol",
  "Promise", "Array", "Record", "Map", "Set", "Partial", "Required", "Omit", "Pick",
  "String", "Integer", "Long", "Double", "Boolean", "List", "ArrayList", "HashMap",
  "HashSet", "Map", "Queue", "Deque", "Stack", "TreeMap", "PriorityQueue", "Optional",
  "System", "Math", "Arrays", "Collections", "Objects",
  "int", "float", "str", "bool", "list", "dict", "set", "tuple", "bytes",
  "INT", "INTEGER", "BIGINT", "VARCHAR", "TEXT", "BOOLEAN", "TIMESTAMP", "DATE", "NUMERIC", "DECIMAL", "JSONB",
]);

export function normalizeSyntaxLanguage(lang?: string): string {
  const raw = (lang || "").trim().toLowerCase();
  if (raw === "py" || raw === "python" || raw === "python3") return "python";
  if (raw === "java" || raw === "java17") return "java";
  if (raw === "sql" || raw === "postgres" || raw === "postgresql") return "sql";
  if (raw === "tsx" || raw === "ts" || raw === "typescript") return "typescript";
  if (raw === "jsx" || raw === "js" || raw === "javascript") return "javascript";
  if (raw === "html" || raw === "xml") return "html";
  if (raw === "css") return "css";
  if (raw === "json") return "json";
  if (raw === "md" || raw === "markdown") return "markdown";
  return raw || "code";
}

export function detectLanguageFromCode(code: string, hint?: string): string {
  if (hint && hint.trim() && hint.toLowerCase() !== "code") {
    return normalizeSyntaxLanguage(hint);
  }
  const sample = (code || "").slice(0, 600);
  if (/\b(SELECT|CREATE TABLE|INSERT INTO|GROUP BY|ORDER BY)\b/i.test(sample)) return "sql";
  if (/\b(public\s+class|System\.out\.println|public\s+static\s+void\s+main)\b/.test(sample)) return "java";
  if (/(^\s*def\s+\w+\s*\(|^\s*import\s+\w+|print\s*\(|elif\s+)/m.test(sample)) return "python";
  if (/\b(interface\s+\w+|type\s+\w+\s*=|:\s*(string|number|boolean)\b|import\s+\{)/.test(sample)) return "typescript";
  if (/<(!DOCTYPE|html|div|section|button)\b/i.test(sample)) return "html";
  return "javascript";
}

export function formatLanguageBadge(lang?: string, code?: string): string {
  const normalized = detectLanguageFromCode(code || "", lang);
  switch (normalized) {
    case "typescript":
      return "TYPESCRIPT";
    case "javascript":
      return "JAVASCRIPT";
    case "python":
      return "PYTHON";
    case "java":
      return "JAVA";
    case "sql":
      return "SQL";
    case "html":
      return "HTML";
    case "css":
      return "CSS";
    case "json":
      return "JSON";
    case "markdown":
      return "MARKDOWN";
    default:
      return normalized.toUpperCase();
  }
}

function isDigitCode(c: number): boolean {
  return c >= 48 && c <= 57;
}

function isIdentStartCode(c: number): boolean {
  return (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 95 || c === 36;
}

function isIdentCharCode(c: number): boolean {
  return isIdentStartCode(c) || isDigitCode(c);
}

function isNumberCharCode(c: number): boolean {
  return (
    isDigitCode(c) ||
    c === 46 || // .
    c === 95 || // _
    c === 120 || // x
    c === 88 || // X
    (c >= 97 && c <= 102) || // a-f
    (c >= 65 && c <= 70) // A-F
  );
}

function isOperatorCode(c: number): boolean {
  switch (c) {
    case 61: // =
    case 60: // <
    case 62: // >
    case 33: // !
    case 43: // +
    case 45: // -
    case 42: // *
    case 47: // /
    case 37: // %
    case 38: // &
    case 124: // |
    case 94: // ^
    case 126: // ~
    case 63: // ?
    case 58: // :
      return true;
    default:
      return false;
  }
}

function isSpaceCode(c: number): boolean {
  return c === 32 || c === 9 || c === 13 || c === 10 || c === 12 || c === 11;
}

function hasCallParenAhead(line: string, start: number, len: number): boolean {
  let k = start;
  while (k < len && isSpaceCode(line.charCodeAt(k))) k += 1;
  return k < len && line.charCodeAt(k) === 40;
}

function isPascalCase(word: string): boolean {
  const len = word.length;
  if (len <= 1) return false;
  const first = word.charCodeAt(0);
  if (first < 65 || first > 90) return false;
  for (let k = 1; k < len; k++) {
    const c = word.charCodeAt(k);
    if (!((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || isDigitCode(c) || c === 95)) {
      return false;
    }
  }
  return true;
}

export function tokenizeCodeLine(line: string, language: string): SyntaxToken[] {
  const tokens: SyntaxToken[] = [];
  if (!line) return tokens;

  const lang = normalizeSyntaxLanguage(language);
  const len = line.length;
  let i = 0;

  const push = (type: SyntaxTokenType, value: string) => {
    if (!value) return;
    const prev = tokens[tokens.length - 1];
    if (prev && prev.type === type) {
      prev.value += value;
    } else {
      tokens.push({ type, value });
    }
  };

  while (i < len) {
    const code = line.charCodeAt(i);
    const nextCode = i + 1 < len ? line.charCodeAt(i + 1) : -1;

    // Line comments
    if (
      (lang === "python" && code === 35) || // #
      (lang === "sql" && code === 45 && nextCode === 45) || // --
      ((lang === "typescript" || lang === "javascript" || lang === "java" || lang === "css" || lang === "code") &&
        code === 47 &&
        nextCode === 47) // //
    ) {
      push("comment", line.slice(i));
      break;
    }

    // Inline block comment /* ... */
    if (code === 47 && nextCode === 42) {
      const endIdx = line.indexOf("*/", i + 2);
      if (endIdx >= 0) {
        push("comment", line.slice(i, endIdx + 2));
        i = endIdx + 2;
      } else {
        push("comment", line.slice(i));
        break;
      }
      continue;
    }

    // Strings: '...', "...", `...`
    if (code === 39 || code === 34 || code === 96) {
      let j = i + 1;
      while (j < len) {
        const c = line.charCodeAt(j);
        if (c === 92 && j + 1 < len) {
          j += 2;
          continue;
        }
        if (c === code) {
          j += 1;
          break;
        }
        j += 1;
      }
      push("string", line.slice(i, j));
      i = j;
      continue;
    }

    // Numbers
    if (isDigitCode(code) && (i === 0 || !isIdentCharCode(line.charCodeAt(i - 1)))) {
      let j = i + 1;
      while (j < len && isNumberCharCode(line.charCodeAt(j))) j += 1;
      push("number", line.slice(i, j));
      i = j;
      continue;
    }

    // Identifiers / keywords / types / function calls
    if (isIdentStartCode(code)) {
      let j = i + 1;
      while (j < len && isIdentCharCode(line.charCodeAt(j))) j += 1;
      const word = line.slice(i, j);
      const isCall = hasCallParenAhead(line, j, len);

      let type: SyntaxTokenType = "plain";
      if (lang === "sql" && SQL_KEYWORDS.has(word.toUpperCase())) {
        type = "keyword";
      } else if (lang === "python" && PYTHON_KEYWORDS.has(word)) {
        type = "keyword";
      } else if (lang === "java" && JAVA_KEYWORDS.has(word)) {
        type = "keyword";
      } else if ((lang === "typescript" || lang === "javascript" || lang === "code") && JS_TS_KEYWORDS.has(word)) {
        type = "keyword";
      } else if (BUILTIN_TYPES.has(word) || (isPascalCase(word) && !isCall)) {
        type = "type";
      } else if (isCall) {
        type = "function";
      }

      push(type, word);
      i = j;
      continue;
    }

    // Operators & punctuation
    if (isOperatorCode(code)) {
      push("operator", line[i]);
      i += 1;
      continue;
    }

    push("plain", line[i]);
    i += 1;
  }

  return tokens;
}

export const SYNTAX_TOKEN_COLORS: Record<SyntaxTokenType, string> = {
  plain: "#E2E8F0",
  keyword: "#C084FC",
  string: "#86EFAC",
  comment: "#6B7280",
  number: "#FB923C",
  type: "#67E8F9",
  function: "#FDE047",
  operator: "#94A3B8",
};
