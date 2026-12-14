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
    const ch = line[i];
    const next = i + 1 < len ? line[i + 1] : "";

    // Line comments
    if (
      (lang === "python" && ch === "#") ||
      (lang === "sql" && ch === "-" && next === "-") ||
      ((lang === "typescript" || lang === "javascript" || lang === "java" || lang === "css" || lang === "code") &&
        ch === "/" &&
        next === "/")
    ) {
      push("comment", line.slice(i));
      break;
    }

    // Inline block comment /* ... */
    if (ch === "/" && next === "*") {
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
    if (ch === "'" || ch === '"' || ch === "`") {
      const quote = ch;
      let j = i + 1;
      while (j < len) {
        if (line[j] === "\\" && j + 1 < len) {
          j += 2;
          continue;
        }
        if (line[j] === quote) {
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
    if (/\d/.test(ch) && (i === 0 || !/[A-Za-z0-9_$]/.test(line[i - 1]))) {
      let j = i + 1;
      while (j < len && /[0-9._xXa-fA-F]/.test(line[j])) j += 1;
      push("number", line.slice(i, j));
      i = j;
      continue;
    }

    // Identifiers / keywords / types / function calls
    if (/[A-Za-z_$]/.test(ch)) {
      let j = i + 1;
      while (j < len && /[A-Za-z0-9_$]/.test(line[j])) j += 1;
      const word = line.slice(i, j);
      const afterSpaces = line.slice(j).match(/^\s*\(/);

      let type: SyntaxTokenType = "plain";
      if (lang === "sql" && SQL_KEYWORDS.has(word.toUpperCase())) {
        type = "keyword";
      } else if (lang === "python" && PYTHON_KEYWORDS.has(word)) {
        type = "keyword";
      } else if (lang === "java" && JAVA_KEYWORDS.has(word)) {
        type = "keyword";
      } else if ((lang === "typescript" || lang === "javascript" || lang === "code") && JS_TS_KEYWORDS.has(word)) {
        type = "keyword";
      } else if (BUILTIN_TYPES.has(word) || (/^[A-Z][A-Za-z0-9_]*$/.test(word) && word.length > 1 && !afterSpaces)) {
        type = "type";
      } else if (afterSpaces) {
        type = "function";
      }

      push(type, word);
      i = j;
      continue;
    }

    // Operators & punctuation
    if (/[=<>!+\-*/%&|^~?:]/.test(ch)) {
      push("operator", ch);
      i += 1;
      continue;
    }

    push("plain", ch);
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
