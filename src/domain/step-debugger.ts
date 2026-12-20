import { explainCodeLine } from "./code-explainer";

export const MAX_TRACE_STEPS = 120;

export type StepDebugLanguage =
  | "python"
  | "javascript"
  | "java"
  | "html"
  | "c"
  | "cpp"
  | "sql";

export interface StepTraceFrame {
  stepIndex: number;
  lineNumber: number;
  codeLine: string;
  variables: Record<string, string>;
  outputSoFar: string[];
  note: string;
}

export interface StepTraceResult {
  supported: boolean;
  reason?: string;
  steps: StepTraceFrame[];
}

class TraceStepCapError extends Error {
  constructor() {
    super(`Trace stopped at ${MAX_TRACE_STEPS} steps.`);
    this.name = "TraceStepCapError";
  }
}

function formatTraceValue(value: unknown, depth = 0): string {
  if (value === null) return "null";
  if (value === undefined) return "undefined";
  if (typeof value === "string") {
    const trimmed = value.length > 60 ? `${value.slice(0, 57)}...` : value;
    return JSON.stringify(trimmed);
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (typeof value === "function") {
    return `[fn ${value.name || "anonymous"}]`;
  }
  if (depth >= 2) {
    return Array.isArray(value) ? `[Array(${value.length})]` : "{...}";
  }
  if (Array.isArray(value)) {
    const preview = value.slice(0, 12).map((item) => formatTraceValue(item, depth + 1));
    if (value.length > 12) preview.push(`...+${value.length - 12}`);
    return `[${preview.join(", ")}]`;
  }
  if (value instanceof Map) {
    const entries = Array.from(value.entries())
      .slice(0, 8)
      .map(([k, v]) => `${formatTraceValue(k, depth + 1)}: ${formatTraceValue(v, depth + 1)}`);
    return `{${entries.join(", ")}}`;
  }
  if (value instanceof Set) {
    const items = Array.from(value.values())
      .slice(0, 8)
      .map((v) => formatTraceValue(v, depth + 1));
    return `{${items.join(", ")}}`;
  }
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    const shown = entries
      .slice(0, 8)
      .map(([k, v]) => `${k}: ${formatTraceValue(v, depth + 1)}`);
    if (entries.length > 8) shown.push(`...+${entries.length - 8}`);
    return `{${shown.join(", ")}}`;
  }
  return String(value);
}

function formatConsoleArg(value: unknown): string {
  if (value === null) return "null";
  if (value === undefined) return "undefined";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

/* ============================================================================
 * 1. PYTHON SAFE MINI-INTERPRETER & STEP TRACER
 * ========================================================================== */

type PyValue =
  | number
  | string
  | boolean
  | null
  | PyValue[]
  | PyDict
  | PyTuple
  | PyFunction;

interface PyTuple {
  __pyTuple: true;
  items: PyValue[];
}

interface PyDict {
  __pyDict: true;
  entries: Array<[string, PyValue]>;
}

interface PyFunction {
  __pyFunc: true;
  name: string;
  params: Array<{ name: string; hasDefault: boolean; defaultValue?: PyValue }>;
  body: PyStmt[];
  closure: PyScope;
  native?: (args: PyValue[]) => PyValue;
}

const PY_MATH_FUNCS: Record<string, (args: PyValue[]) => PyValue> = {
  sqrt: (args) => Math.sqrt(Number(args[0] ?? 0)),
  floor: (args) => Math.floor(Number(args[0] ?? 0)),
  ceil: (args) => Math.ceil(Number(args[0] ?? 0)),
  fabs: (args) => Math.abs(Number(args[0] ?? 0)),
  pow: (args) => Math.pow(Number(args[0] ?? 0), Number(args[1] ?? 1)),
};

const PY_MATH_CONSTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
};

interface PyScope {
  parent: PyScope | null;
  vars: Map<string, PyValue>;
}

function isPyTuple(v: unknown): v is PyTuple {
  return Boolean(v && typeof v === "object" && "__pyTuple" in v);
}

function isPyDict(v: unknown): v is PyDict {
  return Boolean(v && typeof v === "object" && "__pyDict" in v);
}

function isPyFunc(v: unknown): v is PyFunction {
  return Boolean(v && typeof v === "object" && "__pyFunc" in v);
}

function pyTruthiness(v: PyValue): boolean {
  if (v === null || v === false) return false;
  if (typeof v === "number") return v !== 0;
  if (typeof v === "string") return v.length > 0;
  if (Array.isArray(v)) return v.length > 0;
  if (isPyTuple(v)) return v.items.length > 0;
  if (isPyDict(v)) return v.entries.length > 0;
  return true;
}

function formatPyValue(v: PyValue, forPrint = false, depth = 0): string {
  if (v === null) return "None";
  if (v === true) return "True";
  if (v === false) return "False";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "nan";
  if (typeof v === "string") {
    if (forPrint && depth === 0) return v;
    const clipped = v.length > 60 ? `${v.slice(0, 57)}...` : v;
    return `'${clipped}'`;
  }
  if (depth >= 2) {
    if (Array.isArray(v)) return `[...${v.length} items]`;
    if (isPyDict(v)) return `{...${v.entries.length} keys}`;
    if (isPyTuple(v)) return `(...${v.items.length})`;
  }
  if (Array.isArray(v)) {
    const items = v.slice(0, 12).map((x) => formatPyValue(x, false, depth + 1));
    if (v.length > 12) items.push(`...+${v.length - 12}`);
    return `[${items.join(", ")}]`;
  }
  if (isPyTuple(v)) {
    const items = v.items.map((x) => formatPyValue(x, false, depth + 1));
    return items.length === 1 ? `(${items[0]},)` : `(${items.join(", ")})`;
  }
  if (isPyDict(v)) {
    const items = v.entries
      .slice(0, 8)
      .map(([k, val]) => `${formatPyValue(k, false, depth + 1)}: ${formatPyValue(val, false, depth + 1)}`);
    if (v.entries.length > 8) items.push("...");
    return `{${items.join(", ")}}`;
  }
  if (isPyFunc(v)) return `<function ${v.name}>`;
  return String(v);
}

function pyEqual(a: PyValue, b: PyValue): boolean {
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, idx) => pyEqual(item, b[idx]));
  }
  if (isPyTuple(a) && isPyTuple(b)) {
    return a.items.length === b.items.length && a.items.every((item, idx) => pyEqual(item, b.items[idx]));
  }
  if (isPyDict(a) && isPyDict(b)) {
    if (a.entries.length !== b.entries.length) return false;
    return a.entries.every(([k, v]) => {
      const other = b.entries.find(([ok]) => ok === k);
      return other !== undefined && pyEqual(v, other[1]);
    });
  }
  if (
    (typeof a === "boolean" && typeof b === "number") ||
    (typeof a === "number" && typeof b === "boolean")
  ) {
    return Number(a) === Number(b);
  }
  return a === b;
}

function comparePyValues(a: PyValue, b: PyValue): number {
  if (typeof a === "string" && typeof b === "string") {
    return a < b ? -1 : a > b ? 1 : 0;
  }
  if (isPyTuple(a) && isPyTuple(b)) {
    const len = Math.min(a.items.length, b.items.length);
    for (let i = 0; i < len; i++) {
      const cmp = comparePyValues(a.items[i], b.items[i]);
      if (cmp !== 0) return cmp;
    }
    return a.items.length - b.items.length;
  }
  const na = Number(a);
  const nb = Number(b);
  return na < nb ? -1 : na > nb ? 1 : 0;
}

function pyToIterable(v: PyValue): PyValue[] {
  if (Array.isArray(v)) return v;
  if (isPyTuple(v)) return v.items;
  if (typeof v === "string") return v.split("");
  if (isPyDict(v)) return v.entries.map(([k]) => k);
  throw new Error("Value is not iterable in Python trace.");
}

function pyScopeLookup(scope: PyScope, name: string): { found: boolean; value: PyValue } {
  let cur: PyScope | null = scope;
  while (cur) {
    if (cur.vars.has(name)) {
      return { found: true, value: cur.vars.get(name)! };
    }
    cur = cur.parent;
  }
  return { found: false, value: null };
}

function pyScopeSnapshot(scope: PyScope): Record<string, string> {
  const chain: PyScope[] = [];
  let cur: PyScope | null = scope;
  while (cur) {
    chain.unshift(cur);
    cur = cur.parent;
  }
  const out: Record<string, string> = {};
  for (const s of chain) {
    for (const [k, v] of s.vars.entries()) {
      if (isPyFunc(v)) continue;
      out[k] = formatPyValue(v, false);
    }
  }
  return out;
}

interface PyToken {
  type: "num" | "str" | "fstr" | "id" | "op" | "punc";
  value: string;
}

function tokenizePyExpr(expr: string): PyToken[] {
  const tokens: PyToken[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === "#") break;

    // f-string: f"..." or f'...'
    if ((ch === "f" || ch === "F") && (expr[i + 1] === '"' || expr[i + 1] === "'")) {
      const q = expr[i + 1];
      let j = i + 2;
      let raw = "";
      while (j < expr.length && expr[j] !== q) {
        if (expr[j] === "\\" && j + 1 < expr.length) {
          raw += expr[j] + expr[j + 1];
          j += 2;
          continue;
        }
        raw += expr[j];
        j++;
      }
      tokens.push({ type: "fstr", value: raw });
      i = j + 1;
      continue;
    }

    // String literal
    if (ch === '"' || ch === "'") {
      const q = ch;
      let j = i + 1;
      let str = "";
      while (j < expr.length && expr[j] !== q) {
        if (expr[j] === "\\" && j + 1 < expr.length) {
          const esc = expr[j + 1];
          if (esc === "n") str += "\n";
          else if (esc === "t") str += "\t";
          else str += esc;
          j += 2;
          continue;
        }
        str += expr[j];
        j++;
      }
      tokens.push({ type: "str", value: str });
      i = j + 1;
      continue;
    }

    // Number
    if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(expr[i + 1] ?? ""))) {
      let j = i;
      while (j < expr.length && /[0-9._]/.test(expr[j])) j++;
      tokens.push({ type: "num", value: expr.slice(i, j).replace(/_/g, "") });
      i = j;
      continue;
    }

    // Identifier / keyword
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < expr.length && /[A-Za-z0-9_]/.test(expr[j])) j++;
      tokens.push({ type: "id", value: expr.slice(i, j) });
      i = j;
      continue;
    }

    // Multi-char operators
    const two = expr.slice(i, i + 2);
    if (["//", "**", "==", "!=", "<=", ">="].includes(two)) {
      tokens.push({ type: "op", value: two });
      i += 2;
      continue;
    }

    if ("+-*/%<>".includes(ch)) {
      tokens.push({ type: "op", value: ch });
      i++;
      continue;
    }

    if ("()[]{},:.".includes(ch)) {
      tokens.push({ type: "punc", value: ch });
      i++;
      continue;
    }

    if (ch === "=") {
      tokens.push({ type: "punc", value: "=" });
      i++;
      continue;
    }

    throw new Error(`Unsupported Python syntax token '${ch}'.`);
  }
  return tokens;
}

interface PyExecCtx {
  scope: PyScope;
  outputs: string[];
  steps: StepTraceFrame[];
  mathImported: boolean;
  callDepth: number;
}

function recordPyStep(
  ctx: PyExecCtx,
  lineNumber: number,
  codeLine: string,
  note: string
): void {
  if (ctx.steps.length >= MAX_TRACE_STEPS) {
    throw new TraceStepCapError();
  }
  ctx.steps.push({
    stepIndex: ctx.steps.length,
    lineNumber,
    codeLine: codeLine.trim(),
    variables: pyScopeSnapshot(ctx.scope),
    outputSoFar: [...ctx.outputs],
    note,
  });
}

function evalPyExpr(expr: string, ctx: PyExecCtx, allowTopLevelTuple = false): PyValue {
  const tokens = tokenizePyExpr(expr);
  if (tokens.length === 0) return null;
  let pos = 0;

  const peek = (offset = 0): PyToken | undefined => tokens[pos + offset];
  const consume = (): PyToken => tokens[pos++];
  const match = (type: PyToken["type"], value?: string): boolean => {
    const t = peek();
    if (!t || t.type !== type) return false;
    if (value !== undefined && t.value !== value) return false;
    pos++;
    return true;
  };

  function evalFString(template: string): string {
    let out = "";
    let idx = 0;
    while (idx < template.length) {
      if (template[idx] === "{") {
        if (template[idx + 1] === "{") {
          out += "{";
          idx += 2;
          continue;
        }
        let depth = 1;
        let j = idx + 1;
        while (j < template.length && depth > 0) {
          if (template[j] === "{") depth++;
          else if (template[j] === "}") depth--;
          j++;
        }
        const inner = template.slice(idx + 1, j - 1);
        let colonIdx = -1;
        let innerDepth = 0;
        let innerQuote: string | null = null;
        for (let c = 0; c < inner.length; c++) {
          const ch = inner[c];
          if (innerQuote) {
            if (ch === "\\" && c + 1 < inner.length) {
              c++;
              continue;
            }
            if (ch === innerQuote) innerQuote = null;
            continue;
          }
          if (ch === '"' || ch === "'") {
            innerQuote = ch;
            continue;
          }
          if ("([{".includes(ch)) innerDepth++;
          else if (")]}".includes(ch)) innerDepth = Math.max(0, innerDepth - 1);
          else if (ch === ":" && innerDepth === 0) {
            colonIdx = c;
            break;
          }
        }
        const exprPart = colonIdx !== -1 ? inner.slice(0, colonIdx) : inner;
        const fmtPart = colonIdx !== -1 ? inner.slice(colonIdx + 1) : "";
        const val = evalPyExpr(exprPart, ctx);
        if (fmtPart && /\.\d+f$/.test(fmtPart) && typeof val === "number") {
          const digits = Number(fmtPart.match(/\.(\d+)f$/)![1]);
          out += val.toFixed(digits);
        } else {
          out += formatPyValue(val, true);
        }
        idx = j;
        continue;
      }
      if (template[idx] === "}" && template[idx + 1] === "}") {
        out += "}";
        idx += 2;
        continue;
      }
      out += template[idx];
      idx++;
    }
    return out;
  }

  function parseTernary(): PyValue {
    const valStart = pos;
    // Scan ahead at top paren/bracket/brace depth to check for a conditional `... if <cond> else <alt>`
    let depth = 0;
    let ifIdx = -1;
    for (let i = valStart; i < tokens.length; i++) {
      const tk = tokens[i];
      if (tk.type === "punc" && (tk.value === "(" || tk.value === "[" || tk.value === "{")) depth++;
      else if (tk.type === "punc" && (tk.value === ")" || tk.value === "]" || tk.value === "}")) {
        if (depth === 0) break;
        depth--;
      } else if (depth === 0 && tk.type === "punc" && tk.value === ",") {
        break;
      } else if (depth === 0 && tk.type === "id" && tk.value === "if") {
        ifIdx = i;
        break;
      }
    }
    if (ifIdx === -1) {
      return parseOr();
    }
    // Locate matching `else` at same depth (accounting for nested `if ... else` inside cond)
    let elseIdx = -1;
    let cDepth = 0;
    let nestedIfs = 0;
    for (let i = ifIdx + 1; i < tokens.length; i++) {
      const tk = tokens[i];
      if (tk.type === "punc" && (tk.value === "(" || tk.value === "[" || tk.value === "{")) cDepth++;
      else if (tk.type === "punc" && (tk.value === ")" || tk.value === "]" || tk.value === "}")) {
        if (cDepth === 0) break;
        cDepth--;
      } else if (cDepth === 0 && tk.type === "punc" && tk.value === ",") {
        break;
      } else if (cDepth === 0 && tk.type === "id" && tk.value === "if") {
        nestedIfs++;
      } else if (cDepth === 0 && tk.type === "id" && tk.value === "else") {
        if (nestedIfs === 0) {
          elseIdx = i;
          break;
        }
        nestedIfs--;
      }
    }
    if (elseIdx === -1) {
      throw new Error("Expected 'else' in conditional expression.");
    }
    // Short-circuit: evaluate condition first, then ONLY the chosen branch!
    const condTokens = tokens.slice(ifIdx + 1, elseIdx);
    const cond = evalPyTokenSlice(condTokens, ctx);
    if (pyTruthiness(cond)) {
      const valTokens = tokens.slice(valStart, ifIdx);
      const val = evalPyTokenSlice(valTokens, ctx);
      // Advance pos past the entire ternary expression
      pos = elseIdx + 1;
      skipUntilLowerOrEnd([]);
      return val;
    }
    pos = elseIdx + 1;
    return parseTernary();
  }

  function parseOr(): PyValue {
    let left = parseAnd();
    while (peek()?.type === "id" && peek()?.value === "or") {
      consume();
      if (pyTruthiness(left)) {
        skipUntilLowerOrEnd(["or", "if"]);
        continue;
      }
      left = parseAnd();
    }
    return left;
  }

  function skipUntilLowerOrEnd(stopWords: string[]): void {
    let depth = 0;
    while (pos < tokens.length) {
      const t = tokens[pos];
      if (t.type === "punc" && "([{".includes(t.value)) depth++;
      else if (t.type === "punc" && ")]}".includes(t.value)) {
        if (depth === 0) break;
        depth--;
      } else if (depth === 0) {
        if (t.type === "punc" && ",:]".includes(t.value)) break;
        if (t.type === "id" && (stopWords.includes(t.value) || t.value === "else" || t.value === "for")) break;
      }
      pos++;
    }
  }

  function parseAnd(): PyValue {
    let left = parseNot();
    while (peek()?.type === "id" && peek()?.value === "and") {
      consume();
      if (!pyTruthiness(left)) {
        skipUntilLowerOrEnd(["or", "and", "if"]);
        continue;
      }
      left = parseNot();
    }
    return left;
  }

  function parseNot(): PyValue {
    if (peek()?.type === "id" && peek()?.value === "not") {
      consume();
      return !pyTruthiness(parseNot());
    }
    return parseComparison();
  }

  function isCompOp(): string | null {
    const t = peek();
    if (!t) return null;
    if (t.type === "op" && ["==", "!=", "<", "<=", ">", ">="].includes(t.value)) {
      return t.value;
    }
    if (t.type === "id" && t.value === "in") return "in";
    if (t.type === "id" && t.value === "not" && peek(1)?.type === "id" && peek(1)?.value === "in") {
      return "not in";
    }
    return null;
  }

  function parseComparison(): PyValue {
    let left = parseAddSub();
    let op = isCompOp();
    if (!op) return left;
    let result = true;
    while (op) {
      if (op === "not in") {
        consume();
        consume();
      } else {
        consume();
      }
      const right = parseAddSub();
      let ok = false;
      if (op === "==") ok = pyEqual(left, right);
      else if (op === "!=") ok = !pyEqual(left, right);
      else if (op === "<") ok = (left as number) < (right as number);
      else if (op === "<=") ok = (left as number) <= (right as number);
      else if (op === ">") ok = (left as number) > (right as number);
      else if (op === ">=") ok = (left as number) >= (right as number);
      else if (op === "in" || op === "not in") {
        let found = false;
        if (typeof right === "string" && typeof left === "string") {
          found = right.includes(left);
        } else if (isPyDict(right)) {
          const keyStr = typeof left === "string" ? left : formatPyValue(left, true);
          found = right.entries.some(([k]) => k === keyStr);
        } else {
          found = pyToIterable(right).some((item) => pyEqual(item, left));
        }
        ok = op === "in" ? found : !found;
      }
      result = result && ok;
      left = right;
      op = isCompOp();
    }
    return result;
  }

  function parseAddSub(): PyValue {
    let left = parseMulDiv();
    while (peek()?.type === "op" && (peek()?.value === "+" || peek()?.value === "-")) {
      const op = consume().value;
      const right = parseMulDiv();
      if (op === "+") {
        if (typeof left === "string" && typeof right === "string") left = left + right;
        else if (Array.isArray(left) && Array.isArray(right)) left = [...left, ...right];
        else if (isPyTuple(left) && isPyTuple(right)) left = { __pyTuple: true, items: [...left.items, ...right.items] };
        else left = Number(left) + Number(right);
      } else {
        left = Number(left) - Number(right);
      }
    }
    return left;
  }

  function parseMulDiv(): PyValue {
    let left = parseUnary();
    while (peek()?.type === "op" && ["*", "/", "//", "%"].includes(peek()!.value)) {
      const op = consume().value;
      const right = parseUnary();
      if (op === "*") {
        if (typeof left === "string" && typeof right === "number") {
          left = left.repeat(Math.max(0, Math.floor(right)));
        } else if (typeof left === "number" && typeof right === "string") {
          left = right.repeat(Math.max(0, Math.floor(left)));
        } else if (Array.isArray(left) && typeof right === "number") {
          const count = Math.max(0, Math.floor(right));
          const out: PyValue[] = [];
          for (let k = 0; k < count; k++) out.push(...left);
          left = out;
        } else if (typeof left === "number" && Array.isArray(right)) {
          const count = Math.max(0, Math.floor(left));
          const out: PyValue[] = [];
          for (let k = 0; k < count; k++) out.push(...right);
          left = out;
        } else if (isPyTuple(left) && typeof right === "number") {
          const count = Math.max(0, Math.floor(right));
          const out: PyValue[] = [];
          for (let k = 0; k < count; k++) out.push(...left.items);
          left = { __pyTuple: true, items: out };
        } else if (typeof left === "number" && isPyTuple(right)) {
          const count = Math.max(0, Math.floor(left));
          const out: PyValue[] = [];
          for (let k = 0; k < count; k++) out.push(...right.items);
          left = { __pyTuple: true, items: out };
        } else {
          left = Number(left) * Number(right);
        }
      } else if (op === "/") {
        if (Number(right) === 0) throw new Error("ZeroDivisionError: division by zero");
        left = Number(left) / Number(right);
      } else if (op === "//") {
        if (Number(right) === 0) throw new Error("ZeroDivisionError: integer division by zero");
        left = Math.floor(Number(left) / Number(right));
      } else {
        if (Number(right) === 0) throw new Error("ZeroDivisionError: modulo by zero");
        const a = Number(left);
        const b = Number(right);
        left = ((a % b) + b) % b;
      }
    }
    return left;
  }

  function parseUnary(): PyValue {
    if (peek()?.type === "op" && (peek()?.value === "-" || peek()?.value === "+")) {
      const op = consume().value;
      const v = parseUnary();
      return op === "-" ? -Number(v) : Number(v);
    }
    return parsePower();
  }

  function parsePower(): PyValue {
    const base = parsePostfix();
    if (peek()?.type === "op" && peek()?.value === "**") {
      consume();
      const exp = parseUnary();
      return Math.pow(Number(base), Number(exp));
    }
    return base;
  }

  function parseArgList(): { positional: PyValue[]; keyword: Record<string, PyValue> } {
    const positional: PyValue[] = [];
    const keyword: Record<string, PyValue> = {};
    if (match("punc", ")")) return { positional, keyword };

    // Handle single generator expression inside call like sum(x * y for x, y in zip(a, b))
    const savedPos = pos;
    const maybeGen = tryParseComprehensionBody();
    if (maybeGen !== null) {
      if (!match("punc", ")")) throw new Error("Expected ')' after generator expression.");
      positional.push(maybeGen);
      return { positional, keyword };
    }
    pos = savedPos;

    while (pos < tokens.length) {
      if (peek()?.type === "id" && peek(1)?.type === "punc" && peek(1)?.value === "=") {
        const kw = consume().value;
        consume(); // =
        keyword[kw] = parseTernary();
      } else {
        positional.push(parseTernary());
      }
      if (match("punc", ",")) {
        if (match("punc", ")")) break;
        continue;
      }
      if (!match("punc", ")")) throw new Error("Expected ')' in function call.");
      break;
    }
    return { positional, keyword };
  }

  function tryParseComprehensionBody(): PyValue[] | null {
    // Check at current pos whether there is a top-level `for` before `,` or `)` or `]`
    let depth = 0;
    let forIdx = -1;
    for (let k = pos; k < tokens.length; k++) {
      const t = tokens[k];
      if (t.type === "punc" && "([{".includes(t.value)) depth++;
      else if (t.type === "punc" && ")]}".includes(t.value)) {
        if (depth === 0) break;
        depth--;
      } else if (depth === 0) {
        if (t.type === "punc" && t.value === ",") return null;
        if (t.type === "id" && t.value === "for") {
          forIdx = k;
          break;
        }
      }
    }
    if (forIdx === -1) return null;

    const eltStart = pos;
    const eltEnd = forIdx;
    pos = forIdx + 1; // after `for`

    const targets: string[] = [];
    while (pos < tokens.length) {
      const t = peek();
      if (t?.type === "id" && t.value !== "in") {
        targets.push(consume().value);
        if (match("punc", ",")) continue;
      }
      break;
    }
    if (!(peek()?.type === "id" && peek()?.value === "in")) return null;
    consume(); // in
    const iterVal = parseOr();
    let condTokens: PyToken[] | null = null;
    if (peek()?.type === "id" && peek()?.value === "if") {
      consume(); // if
      const cStart = pos;
      skipUntilLowerOrEnd([]);
      condTokens = tokens.slice(cStart, pos);
    }

    const afterPos = pos;
    const eltExprTokens = tokens.slice(eltStart, eltEnd);
    const items = pyToIterable(iterVal);
    const results: PyValue[] = [];
    for (const item of items) {
      const childScope: PyScope = { parent: ctx.scope, vars: new Map() };
      assignPyTargets(targets, item, childScope);
      const prevScope = ctx.scope;
      ctx.scope = childScope;
      try {
        let include = true;
        if (condTokens) {
          include = pyTruthiness(evalPyTokenSlice(condTokens, ctx));
        }
        if (include) {
          results.push(evalPyTokenSlice(eltExprTokens, ctx));
        }
      } finally {
        ctx.scope = prevScope;
      }
    }
    pos = afterPos;
    return results;
  }

  function parsePostfix(): PyValue {
    let base = parseAtom();
    while (pos < tokens.length) {
      if (match("punc", ".")) {
        const attrTok = consume();
        if (attrTok.type !== "id") throw new Error("Expected attribute name after '.'.");
        const attr = attrTok.value;
        if (match("punc", "(")) {
          const { positional } = parseArgList();
          base = callPyMethod(base, attr, positional, ctx);
        } else {
          if (isPyDict(base) && base.entries.some(([k]) => k === attr)) {
            base = base.entries.find(([k]) => k === attr)![1];
          } else if (attr === "pi" && base && typeof base === "object" && "__pyMath" in base) {
            base = Math.PI;
          } else {
            throw new Error(`Attribute '.${attr}' is not supported in trace.`);
          }
        }
        continue;
      }
      if (match("punc", "[")) {
        // Slice or index
        if (match("punc", ":")) {
          const stop = peek()?.type === "punc" && peek()?.value === "]" ? null : parseTernary();
          if (!match("punc", "]")) throw new Error("Expected ']' in slice.");
          base = slicePyVal(base, null, stop);
        } else {
          const first = parseTernary();
          if (match("punc", ":")) {
            const stop = peek()?.type === "punc" && peek()?.value === "]" ? null : parseTernary();
            if (!match("punc", "]")) throw new Error("Expected ']' in slice.");
            base = slicePyVal(base, first, stop);
          } else {
            if (!match("punc", "]")) throw new Error("Expected ']' in index access.");
            base = indexPyVal(base, first);
          }
        }
        continue;
      }
      if (match("punc", "(")) {
        const { positional, keyword } = parseArgList();
        base = callPyCallable(base, positional, keyword, ctx);
        continue;
      }
      break;
    }
    return base;
  }

  function parseAtom(): PyValue {
    const t = peek();
    if (!t) throw new Error("Unexpected end of expression.");

    if (t.type === "num") {
      consume();
      return Number(t.value);
    }
    if (t.type === "str") {
      consume();
      return t.value;
    }
    if (t.type === "fstr") {
      consume();
      return evalFString(t.value);
    }
    if (t.type === "id") {
      consume();
      if (t.value === "True") return true;
      if (t.value === "False") return false;
      if (t.value === "None") return null;

      // Built-in call intercept if followed by `(`
      if (peek()?.type === "punc" && peek()?.value === "(") {
        const builtinName = t.value;
        const looked = pyScopeLookup(ctx.scope, builtinName);
        if (!looked.found) {
          consume(); // (
          const { positional, keyword } = parseArgList();
          return callPyBuiltin(builtinName, positional, keyword, ctx);
        }
      }

      if (t.value === "math" && ctx.mathImported) {
        return { __pyMath: true } as unknown as PyValue;
      }

      const looked = pyScopeLookup(ctx.scope, t.value);
      if (!looked.found) {
        throw new Error(`NameError: name '${t.value}' is not defined`);
      }
      return looked.value;
    }
    if (match("punc", "(")) {
      if (match("punc", ")")) return { __pyTuple: true, items: [] };
      const first = parseTernary();
      if (match("punc", ",")) {
        const items: PyValue[] = [first];
        while (!match("punc", ")")) {
          items.push(parseTernary());
          if (!match("punc", ",")) {
            if (!match("punc", ")")) throw new Error("Expected ')' in tuple.");
            break;
          }
        }
        return { __pyTuple: true, items };
      }
      if (!match("punc", ")")) throw new Error("Expected ')' after expression.");
      return first;
    }
    if (match("punc", "[")) {
      if (match("punc", "]")) return [];
      const saved = pos;
      const comp = tryParseComprehensionBody();
      if (comp !== null) {
        if (!match("punc", "]")) throw new Error("Expected ']' after list comprehension.");
        return comp;
      }
      pos = saved;
      const items: PyValue[] = [];
      while (pos < tokens.length) {
        items.push(parseTernary());
        if (match("punc", ",")) {
          if (match("punc", "]")) break;
          continue;
        }
        if (!match("punc", "]")) throw new Error("Expected ']' in list.");
        break;
      }
      return items;
    }
    if (match("punc", "{")) {
      if (match("punc", "}")) return { __pyDict: true, entries: [] };
      const entries: Array<[string, PyValue]> = [];
      while (pos < tokens.length) {
        const k = parseTernary();
        if (!match("punc", ":")) throw new Error("Expected ':' in dictionary literal.");
        const v = parseTernary();
        const keyStr = typeof k === "string" ? k : formatPyValue(k, true);
        const existingIdx = entries.findIndex(([ek]) => ek === keyStr);
        if (existingIdx !== -1) entries[existingIdx] = [keyStr, v];
        else entries.push([keyStr, v]);
        if (match("punc", ",")) {
          if (match("punc", "}")) break;
          continue;
        }
        if (!match("punc", "}")) throw new Error("Expected '}' in dictionary literal.");
        break;
      }
      return { __pyDict: true, entries };
    }

    throw new Error(`Unexpected token '${t.value}'.`);
  }

  function parseTopLevel(): PyValue {
    const first = parseTernary();
    if (!allowTopLevelTuple || !match("punc", ",")) return first;
    const items: PyValue[] = [first];
    while (pos < tokens.length) {
      items.push(parseTernary());
      if (!match("punc", ",")) break;
    }
    return { __pyTuple: true, items };
  }

  const result = parseTopLevel();
  if (pos < tokens.length) {
    throw new Error(`SyntaxError: unexpected token '${tokens[pos].value}'`);
  }
  return result;
}

function evalPyTokenSlice(tokens: PyToken[], ctx: PyExecCtx): PyValue {
  // Reconstruct minimal expression text from tokens safely
  const reconstructed = tokens
    .map((t) => {
      if (t.type === "str") return JSON.stringify(t.value);
      if (t.type === "fstr") return `f${JSON.stringify(t.value)}`;
      return t.value;
    })
    .join(" ");
  return evalPyExpr(reconstructed, ctx);
}

function indexPyVal(base: PyValue, idxVal: PyValue): PyValue {
  if (isPyDict(base)) {
    const keyStr = typeof idxVal === "string" ? idxVal : formatPyValue(idxVal, true);
    const found = base.entries.find(([k]) => k === keyStr);
    if (!found) throw new Error(`KeyError: ${keyStr}`);
    return found[1];
  }
  const idx = Number(idxVal);
  if (typeof base === "string") {
    const real = idx < 0 ? base.length + idx : idx;
    if (real < 0 || real >= base.length) throw new Error("IndexError: string index out of range");
    return base[real];
  }
  if (Array.isArray(base)) {
    const real = idx < 0 ? base.length + idx : idx;
    if (real < 0 || real >= base.length) throw new Error("IndexError: list index out of range");
    return base[real];
  }
  if (isPyTuple(base)) {
    const real = idx < 0 ? base.items.length + idx : idx;
    if (real < 0 || real >= base.items.length) throw new Error("IndexError: tuple index out of range");
    return base.items[real];
  }
  throw new Error("Object is not subscriptable.");
}

function slicePyVal(base: PyValue, startVal: PyValue, stopVal: PyValue): PyValue {
  const len = typeof base === "string" ? base.length : Array.isArray(base) ? base.length : isPyTuple(base) ? base.items.length : 0;
  let start = startVal === null ? 0 : Number(startVal);
  let stop = stopVal === null ? len : Number(stopVal);
  if (start < 0) start = Math.max(0, len + start);
  if (stop < 0) stop = Math.max(0, len + stop);
  if (typeof base === "string") return base.slice(start, stop);
  if (Array.isArray(base)) return base.slice(start, stop);
  if (isPyTuple(base)) return { __pyTuple: true, items: base.items.slice(start, stop) };
  throw new Error("Object cannot be sliced.");
}

function callPyMethod(
  base: PyValue,
  method: string,
  args: PyValue[],
  ctx: PyExecCtx
): PyValue {
  if (base && typeof base === "object" && "__pyMath" in base) {
    if (method in PY_MATH_FUNCS) return PY_MATH_FUNCS[method](args);
    throw new Error(`math.${method} is not supported in tracer.`);
  }
  if (Array.isArray(base)) {
    if (method === "append") {
      base.push(args[0] ?? null);
      return null;
    }
    if (method === "pop") {
      if (base.length === 0) throw new Error("IndexError: pop from empty list");
      if (args.length > 0) {
        const idx = Number(args[0]);
        return base.splice(idx, 1)[0];
      }
      return base.pop()!;
    }
    if (method === "insert") {
      base.splice(Number(args[0] ?? 0), 0, args[1] ?? null);
      return null;
    }
    if (method === "remove") {
      const idx = base.findIndex((x) => pyEqual(x, args[0] ?? null));
      if (idx === -1) throw new Error("ValueError: item not in list");
      base.splice(idx, 1);
      return null;
    }
    if (method === "sort") {
      base.sort(comparePyValues);
      return null;
    }
    if (method === "reverse") {
      base.reverse();
      return null;
    }
    if (method === "clear") {
      base.length = 0;
      return null;
    }
    if (method === "copy") return [...base];
  }
  if (typeof base === "string") {
    if (method === "upper") return base.toUpperCase();
    if (method === "lower") return base.toLowerCase();
    if (method === "strip") return base.trim();
    if (method === "split") {
      if (args.length > 0) return base.split(String(args[0]));
      const trimmed = base.trim();
      return trimmed.length === 0 ? [] : trimmed.split(/\s+/);
    }
    if (method === "join") {
      return pyToIterable(args[0] ?? []).map((x) => formatPyValue(x, true)).join(base);
    }
    if (method === "replace") {
      return base.split(String(args[0] ?? "")).join(String(args[1] ?? ""));
    }
    if (method === "startswith") return base.startsWith(String(args[0] ?? ""));
    if (method === "endswith") return base.endsWith(String(args[0] ?? ""));
  }
  if (isPyDict(base)) {
    if (method === "get") {
      const k = typeof args[0] === "string" ? args[0] : formatPyValue(args[0] ?? null, true);
      const found = base.entries.find(([ek]) => ek === k);
      return found ? found[1] : args[1] ?? null;
    }
    if (method === "keys") return base.entries.map(([k]) => k);
    if (method === "values") return base.entries.map(([, v]) => v);
    if (method === "items") {
      return base.entries.map(([k, v]) => ({ __pyTuple: true, items: [k, v] }) as PyTuple);
    }
  }
  void ctx;
  throw new Error(`Method '.${method}()' is not supported in trace.`);
}

function callPyBuiltin(
  name: string,
  args: PyValue[],
  keyword: Record<string, PyValue>,
  ctx: PyExecCtx
): PyValue {
  if (name === "print") {
    const sep = typeof keyword.sep === "string" ? keyword.sep : " ";
    const line = args.map((a) => formatPyValue(a, true)).join(sep);
    ctx.outputs.push(line);
    return null;
  }
  if (name === "len") {
    const v = args[0];
    if (typeof v === "string" || Array.isArray(v)) return v.length;
    if (isPyTuple(v)) return v.items.length;
    if (isPyDict(v)) return v.entries.length;
    throw new Error("TypeError: object has no len()");
  }
  if (name === "range") {
    let start = 0;
    let stop = 0;
    let step = 1;
    if (args.length === 1) {
      stop = Number(args[0]);
    } else if (args.length === 2) {
      start = Number(args[0]);
      stop = Number(args[1]);
    } else if (args.length >= 3) {
      start = Number(args[0]);
      stop = Number(args[1]);
      step = Number(args[2]);
    }
    if (step === 0) throw new Error("ValueError: range() arg 3 must not be zero");
    const MAX_RANGE_ITEMS = 2000;
    const out: number[] = [];
    for (let k = start; step > 0 ? k < stop : k > stop; k += step) {
      if (out.length >= MAX_RANGE_ITEMS) {
        throw new Error(`ValueError: range() exceeds step tracer limit (${MAX_RANGE_ITEMS} items)`);
      }
      out.push(k);
    }
    return out;
  }
  if (name === "sum") {
    const items = pyToIterable(args[0] ?? []);
    return items.reduce<number>((acc, x) => acc + Number(x), Number(args[1] ?? 0));
  }
  if (name === "min") {
    const items = args.length === 1 ? pyToIterable(args[0]) : args;
    return Math.min(...items.map((x) => Number(x)));
  }
  if (name === "max") {
    const items = args.length === 1 ? pyToIterable(args[0]) : args;
    return Math.max(...items.map((x) => Number(x)));
  }
  if (name === "abs") return Math.abs(Number(args[0] ?? 0));
  if (name === "round") {
    const val = Number(args[0] ?? 0);
    const digits = Number(args[1] ?? 0);
    const factor = Math.pow(10, digits);
    return Math.round(val * factor) / factor;
  }
  if (name === "int") {
    if (args.length >= 2) {
      const base = Math.trunc(Number(args[1]));
      if (base !== 0 && (base < 2 || base > 36)) {
        throw new Error("ValueError: int() base must be >= 2 and <= 36, or 0");
      }
      const parsed = parseInt(String(args[0]).trim(), base);
      if (Number.isNaN(parsed)) {
        throw new Error(`ValueError: invalid literal for int() with base ${base}: '${String(args[0])}'`);
      }
      return parsed;
    }
    return Math.trunc(Number(args[0] ?? 0));
  }
  if (name === "float") return Number(args[0] ?? 0);
  if (name === "str") return formatPyValue(args[0] ?? "", true);
  if (name === "bool") return pyTruthiness(args[0] ?? false);
  if (name === "list") return [...pyToIterable(args[0] ?? [])];
  if (name === "sorted") {
    const rev = keyword.reverse !== undefined ? pyTruthiness(keyword.reverse) : false;
    const copy = [...pyToIterable(args[0] ?? [])];
    copy.sort(comparePyValues);
    if (rev) copy.reverse();
    return copy;
  }
  if (name === "enumerate") {
    const start = Number(args[1] ?? 0);
    return pyToIterable(args[0] ?? []).map((val, idx) => ({
      __pyTuple: true,
      items: [start + idx, val],
    }));
  }
  if (name === "zip") {
    const lists = args.map((a) => pyToIterable(a));
    if (lists.length === 0) return [];
    const minLen = Math.min(...lists.map((l) => l.length));
    const zipped: PyTuple[] = [];
    for (let i = 0; i < minLen; i++) {
      zipped.push({ __pyTuple: true, items: lists.map((l) => l[i]) });
    }
    return zipped;
  }
  throw new Error(`Function '${name}' is not defined in tracer.`);
}

function callPyCallable(
  callee: PyValue,
  args: PyValue[],
  keyword: Record<string, PyValue>,
  ctx: PyExecCtx
): PyValue {
  if (!isPyFunc(callee)) {
    throw new Error("Object is not callable.");
  }
  if (callee.native) {
    return callee.native(args);
  }
  if (ctx.callDepth >= 40) {
    throw new Error("Maximum recursion depth reached (40).");
  }
  const fnScope: PyScope = { parent: callee.closure, vars: new Map() };
  for (let i = 0; i < callee.params.length; i++) {
    const p = callee.params[i];
    if (i < args.length) {
      fnScope.vars.set(p.name, args[i]);
    } else if (p.name in keyword) {
      fnScope.vars.set(p.name, keyword[p.name]);
    } else if (p.hasDefault) {
      fnScope.vars.set(p.name, p.defaultValue as PyValue);
    } else {
      throw new Error(`TypeError: ${callee.name}() missing argument '${p.name}'`);
    }
  }

  const prevScope = ctx.scope;
  ctx.scope = fnScope;
  ctx.callDepth += 1;
  try {
    const signal = execPyBlock(callee.body, ctx);
    if (signal.kind === "return") return signal.value;
    return null;
  } finally {
    ctx.callDepth -= 1;
    ctx.scope = prevScope;
  }
}

type PyStmt =
  | { kind: "import"; line: number; raw: string; module: string; imports?: Array<{ orig: string; local: string }> }
  | { kind: "def"; line: number; raw: string; name: string; params: Array<{ name: string; defaultExpr?: string }>; body: PyStmt[] }
  | { kind: "if"; line: number; raw: string; branches: Array<{ line: number; raw: string; cond: string | null; body: PyStmt[] }> }
  | { kind: "for"; line: number; raw: string; targets: string[]; iterExpr: string; body: PyStmt[] }
  | { kind: "while"; line: number; raw: string; cond: string; body: PyStmt[] }
  | { kind: "return"; line: number; raw: string; expr: string | null }
  | { kind: "break"; line: number; raw: string }
  | { kind: "continue"; line: number; raw: string }
  | { kind: "pass"; line: number; raw: string }
  | { kind: "aug"; line: number; raw: string; target: string; op: string; expr: string }
  | { kind: "assign"; line: number; raw: string; targetGroups: string[][]; expr: string }
  | { kind: "subAssign"; line: number; raw: string; objExpr: string; keyExprs: string[]; expr: string }
  | { kind: "expr"; line: number; raw: string; expr: string };

interface PyRawLine {
  lineNumber: number;
  indent: number;
  raw: string;
  trimmed: string;
}

function splitTopLevelCommas(s: string): string[] {
  const parts: string[] = [];
  let start = 0;
  let depth = 0;
  let quote: string | null = null;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quote) {
      if (ch === "\\" && i + 1 < s.length) {
        i++;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if ("([{".includes(ch)) depth++;
    else if (")]}".includes(ch)) depth = Math.max(0, depth - 1);
    else if (ch === "," && depth === 0) {
      parts.push(s.slice(start, i).trim());
      start = i + 1;
    }
  }
  const tail = s.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}

function parsePyDefParams(rawParams: string): Array<{ name: string; defaultExpr?: string }> {
  if (!rawParams.trim()) return [];
  return splitTopLevelCommas(rawParams).map((part) => {
    const eqIdx = part.indexOf("=");
    const left = (eqIdx !== -1 ? part.slice(0, eqIdx) : part).trim();
    const colonIdx = left.indexOf(":");
    const name = (colonIdx !== -1 ? left.slice(0, colonIdx) : left).trim();
    const defaultExpr = eqIdx !== -1 ? part.slice(eqIdx + 1).trim() : undefined;
    return { name, defaultExpr };
  });
}

function stripInlineComment(line: string): string {
  let quote: string | null = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === "\\" && i + 1 < line.length) {
        i++;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === "#") return line.slice(0, i).trimEnd();
  }
  return line;
}

function parsePySingleLineStmt(lineNumber: number, trimmed: string): PyStmt {
  if (trimmed === "pass") return { kind: "pass", line: lineNumber, raw: trimmed };
  if (trimmed === "break") return { kind: "break", line: lineNumber, raw: trimmed };
  if (trimmed === "continue") return { kind: "continue", line: lineNumber, raw: trimmed };
  if (trimmed === "return" || trimmed.startsWith("return ")) {
    const expr = trimmed === "return" ? null : trimmed.slice(7).trim();
    return { kind: "return", line: lineNumber, raw: trimmed, expr: expr || null };
  }
  if (/^(?:import|from)\s+/.test(trimmed)) {
    const fromMatch = trimmed.match(/^from\s+([A-Za-z0-9_.]+)\s+import\s+(.+)$/);
    if (fromMatch) {
      const imports = fromMatch[2]
        .split(",")
        .map((part) => {
          const [origRaw, localRaw] = part.trim().split(/\s+as\s+/);
          const orig = (origRaw ?? "").trim();
          const local = (localRaw ?? orig).trim();
          return orig ? { orig, local } : null;
        })
        .filter((x): x is { orig: string; local: string } => x !== null);
      return { kind: "import", line: lineNumber, raw: trimmed, module: fromMatch[1], imports };
    }
    const impMatch = trimmed.match(/^import\s+([A-Za-z0-9_.]+)/);
    return { kind: "import", line: lineNumber, raw: trimmed, module: impMatch?.[1] || "" };
  }
  const aug = trimmed.match(/^([A-Za-z_]\w*)\s*(\+=|-=|\*=|\*\*=|\/=|\/\/=|%=)\s*(.+)$/);
  if (aug) {
    return { kind: "aug", line: lineNumber, raw: trimmed, target: aug[1], op: aug[2], expr: aug[3].trim() };
  }
  const subAssign = trimmed.match(/^([A-Za-z_]\w*)((?:\[[^\]]+\])+)\s*=\s*(?!=)(.+)$/);
  if (subAssign) {
    const keyExprs: string[] = [];
    const chain = subAssign[2];
    const re = /\[([^\]]+)\]/g;
    let km: RegExpExecArray | null;
    while ((km = re.exec(chain)) !== null) {
      keyExprs.push(km[1].trim());
    }
    return {
      kind: "subAssign",
      line: lineNumber,
      raw: trimmed,
      objExpr: subAssign[1],
      keyExprs,
      expr: subAssign[3].trim(),
    };
  }
  // Standard assignment: x = expr, a, b = expr, or chained a = b = expr (outside quotes/brackets)
  let depth = 0;
  let quote: string | null = null;
  const assignEqPositions: number[] = [];
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (quote) {
      if (ch === "\\" && i + 1 < trimmed.length) {
        i++;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if ("([{".includes(ch)) depth++;
    else if (")]}".includes(ch)) depth = Math.max(0, depth - 1);
    else if (
      depth === 0 &&
      ch === "=" &&
      trimmed[i + 1] !== "=" &&
      trimmed[i - 1] !== "=" &&
      trimmed[i - 1] !== "!" &&
      trimmed[i - 1] !== "<" &&
      trimmed[i - 1] !== ">"
    ) {
      assignEqPositions.push(i);
    }
  }
  if (assignEqPositions.length > 0) {
    const targetGroups: string[][] = [];
    let start = 0;
    let valid = true;
    for (const eqIdx of assignEqPositions) {
      const lhs = trimmed.slice(start, eqIdx).trim();
      // Strip optional Python variable type annotation `x: int = 5`
      const cleanLhs = lhs.includes(":") ? lhs.slice(0, lhs.indexOf(":")).trim() : lhs;
      const targets = splitTopLevelCommas(cleanLhs);
      if (targets.length === 0 || !targets.every((t) => /^[A-Za-z_]\w*$/.test(t))) {
        valid = false;
        break;
      }
      targetGroups.push(targets);
      start = eqIdx + 1;
    }
    if (valid) {
      const rhs = trimmed.slice(start).trim();
      return { kind: "assign", line: lineNumber, raw: trimmed, targetGroups, expr: rhs };
    }
  }
  return { kind: "expr", line: lineNumber, raw: trimmed, expr: trimmed };
}

function splitHeaderColon(trimmed: string): { header: string; inlineTail: string | null } {
  let depth = 0;
  let quote: string | null = null;
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (quote) {
      if (ch === "\\" && i + 1 < trimmed.length) {
        i++;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if ("([{".includes(ch)) depth++;
    else if (")]}".includes(ch)) depth = Math.max(0, depth - 1);
    else if (depth === 0 && ch === ":") {
      const rest = trimmed.slice(i + 1).trim();
      return { header: trimmed.slice(0, i).trim(), inlineTail: rest || null };
    }
  }
  return { header: trimmed, inlineTail: null };
}

function parsePyBlock(lines: PyRawLine[], startIdx: number, expectedIndent: number): { stmts: PyStmt[]; nextIdx: number } {
  const stmts: PyStmt[] = [];
  let idx = startIdx;

  while (idx < lines.length) {
    const cur = lines[idx];
    if (cur.indent < expectedIndent) break;
    if (cur.indent > expectedIndent) {
      throw new Error(`IndentationError on line ${cur.lineNumber}.`);
    }

    const { trimmed, lineNumber } = cur;

    // def
    if (/^def\s+[A-Za-z_]\w*\s*\(/.test(trimmed)) {
      const { header, inlineTail } = splitHeaderColon(trimmed);
      const m = header.match(/^def\s+([A-Za-z_]\w*)\s*\((.*)\)(?:\s*->\s*.+)?$/);
      if (!m) throw new Error(`Invalid def syntax on line ${lineNumber}.`);
      idx++;
      let body: PyStmt[] = [];
      if (inlineTail) {
        body = [parsePySingleLineStmt(lineNumber, inlineTail)];
      } else if (idx < lines.length && lines[idx].indent > expectedIndent) {
        const sub = parsePyBlock(lines, idx, lines[idx].indent);
        body = sub.stmts;
        idx = sub.nextIdx;
      }
      stmts.push({
        kind: "def",
        line: lineNumber,
        raw: trimmed,
        name: m[1],
        params: parsePyDefParams(m[2]),
        body,
      });
      continue;
    }

    // if / elif / else
    if (/^if\s+/.test(trimmed)) {
      const branches: Array<{ line: number; raw: string; cond: string | null; body: PyStmt[] }> = [];
      const first = splitHeaderColon(trimmed);
      const firstCond = first.header.replace(/^if\s+/, "").trim();
      idx++;
      let firstBody: PyStmt[] = [];
      if (first.inlineTail) {
        firstBody = [parsePySingleLineStmt(lineNumber, first.inlineTail)];
      } else if (idx < lines.length && lines[idx].indent > expectedIndent) {
        const sub = parsePyBlock(lines, idx, lines[idx].indent);
        firstBody = sub.stmts;
        idx = sub.nextIdx;
      }
      branches.push({ line: lineNumber, raw: trimmed, cond: firstCond, body: firstBody });

      while (idx < lines.length && lines[idx].indent === expectedIndent) {
        const nextLine = lines[idx];
        if (/^elif\s+/.test(nextLine.trimmed)) {
          const sp = splitHeaderColon(nextLine.trimmed);
          const c = sp.header.replace(/^elif\s+/, "").trim();
          idx++;
          let b: PyStmt[] = [];
          if (sp.inlineTail) {
            b = [parsePySingleLineStmt(nextLine.lineNumber, sp.inlineTail)];
          } else if (idx < lines.length && lines[idx].indent > expectedIndent) {
            const sub = parsePyBlock(lines, idx, lines[idx].indent);
            b = sub.stmts;
            idx = sub.nextIdx;
          }
          branches.push({ line: nextLine.lineNumber, raw: nextLine.trimmed, cond: c, body: b });
          continue;
        }
        if (/^else\s*:/.test(nextLine.trimmed)) {
          const sp = splitHeaderColon(nextLine.trimmed);
          idx++;
          let b: PyStmt[] = [];
          if (sp.inlineTail) {
            b = [parsePySingleLineStmt(nextLine.lineNumber, sp.inlineTail)];
          } else if (idx < lines.length && lines[idx].indent > expectedIndent) {
            const sub = parsePyBlock(lines, idx, lines[idx].indent);
            b = sub.stmts;
            idx = sub.nextIdx;
          }
          branches.push({ line: nextLine.lineNumber, raw: nextLine.trimmed, cond: null, body: b });
          break;
        }
        break;
      }
      stmts.push({ kind: "if", line: lineNumber, raw: trimmed, branches });
      continue;
    }

    // for
    if (/^for\s+/.test(trimmed)) {
      const sp = splitHeaderColon(trimmed);
      const m = sp.header.match(/^for\s+(.+?)\s+in\s+(.+)$/);
      if (!m) throw new Error(`Invalid for loop on line ${lineNumber}.`);
      const targets = splitTopLevelCommas(m[1]).map((t) => t.trim());
      idx++;
      let body: PyStmt[] = [];
      if (sp.inlineTail) {
        body = [parsePySingleLineStmt(lineNumber, sp.inlineTail)];
      } else if (idx < lines.length && lines[idx].indent > expectedIndent) {
        const sub = parsePyBlock(lines, idx, lines[idx].indent);
        body = sub.stmts;
        idx = sub.nextIdx;
      }
      stmts.push({ kind: "for", line: lineNumber, raw: trimmed, targets, iterExpr: m[2].trim(), body });
      continue;
    }

    // while
    if (/^while\s+/.test(trimmed)) {
      const sp = splitHeaderColon(trimmed);
      const cond = sp.header.replace(/^while\s+/, "").trim();
      idx++;
      let body: PyStmt[] = [];
      if (sp.inlineTail) {
        body = [parsePySingleLineStmt(lineNumber, sp.inlineTail)];
      } else if (idx < lines.length && lines[idx].indent > expectedIndent) {
        const sub = parsePyBlock(lines, idx, lines[idx].indent);
        body = sub.stmts;
        idx = sub.nextIdx;
      }
      stmts.push({ kind: "while", line: lineNumber, raw: trimmed, cond, body });
      continue;
    }

    stmts.push(parsePySingleLineStmt(lineNumber, trimmed));
    idx++;
  }

  return { stmts, nextIdx: idx };
}

function assignPyTargets(targets: string[], val: PyValue, scope: PyScope): void {
  if (targets.length === 1) {
    scope.vars.set(targets[0], val);
    return;
  }
  const items = pyToIterable(val);
  targets.forEach((name, i) => {
    scope.vars.set(name, items[i] ?? null);
  });
}

type PySignal =
  | { kind: "none" }
  | { kind: "break" }
  | { kind: "continue" }
  | { kind: "return"; value: PyValue };

function execPyBlock(stmts: PyStmt[], ctx: PyExecCtx): PySignal {
  for (const stmt of stmts) {
    if (stmt.kind === "pass") continue;
    if (stmt.kind === "break") {
      recordPyStep(ctx, stmt.line, stmt.raw, "Breaks out of the current loop.");
      return { kind: "break" };
    }
    if (stmt.kind === "continue") {
      recordPyStep(ctx, stmt.line, stmt.raw, "Skips ahead to the next loop iteration.");
      return { kind: "continue" };
    }
    if (stmt.kind === "import") {
      if (stmt.module === "math") {
        ctx.mathImported = true;
        if (stmt.imports && stmt.imports.length > 0) {
          for (const { orig, local } of stmt.imports) {
            if (orig === "*") {
              for (const [fnName, fnImpl] of Object.entries(PY_MATH_FUNCS)) {
                ctx.scope.vars.set(fnName, {
                  __pyFunc: true,
                  name: fnName,
                  params: [],
                  body: [],
                  closure: ctx.scope,
                  native: fnImpl,
                });
              }
              for (const [constName, constVal] of Object.entries(PY_MATH_CONSTS)) {
                ctx.scope.vars.set(constName, constVal);
              }
            } else if (orig in PY_MATH_FUNCS) {
              ctx.scope.vars.set(local, {
                __pyFunc: true,
                name: orig,
                params: [],
                body: [],
                closure: ctx.scope,
                native: PY_MATH_FUNCS[orig],
              });
            } else if (orig in PY_MATH_CONSTS) {
              ctx.scope.vars.set(local, PY_MATH_CONSTS[orig]);
            }
          }
        }
      }
      recordPyStep(ctx, stmt.line, stmt.raw, `Imported module '${stmt.module}'.`);
      continue;
    }
    if (stmt.kind === "def") {
      const evaluatedParams = stmt.params.map((p) =>
        p.defaultExpr !== undefined
          ? { name: p.name, hasDefault: true, defaultValue: evalPyExpr(p.defaultExpr, ctx) }
          : { name: p.name, hasDefault: false }
      );
      const fn: PyFunction = {
        __pyFunc: true,
        name: stmt.name,
        params: evaluatedParams,
        body: stmt.body,
        closure: ctx.scope,
      };
      ctx.scope.vars.set(stmt.name, fn);
      recordPyStep(ctx, stmt.line, stmt.raw, `Defined function '${stmt.name}'.`);
      continue;
    }
    if (stmt.kind === "return") {
      const val = stmt.expr ? evalPyExpr(stmt.expr, ctx, true) : null;
      recordPyStep(ctx, stmt.line, stmt.raw, `Returns ${formatPyValue(val, false)}.`);
      return { kind: "return", value: val };
    }
    if (stmt.kind === "assign") {
      const val = evalPyExpr(stmt.expr, ctx, true);
      for (const targets of stmt.targetGroups) {
        assignPyTargets(targets, val, ctx.scope);
      }
      const label = stmt.targetGroups.map((g) => g.join(", ")).join(" = ");
      recordPyStep(
        ctx,
        stmt.line,
        stmt.raw,
        `Set ${label} = ${formatPyValue(val, false)}.`
      );
      continue;
    }
    if (stmt.kind === "subAssign") {
      const looked = pyScopeLookup(ctx.scope, stmt.objExpr);
      if (!looked.found) throw new Error(`NameError: '${stmt.objExpr}' is not defined`);
      const keys = stmt.keyExprs.map((ke) => evalPyExpr(ke, ctx));
      const val = evalPyExpr(stmt.expr, ctx, true);
      let container: PyValue = looked.value;
      for (let ki = 0; ki < keys.length - 1; ki++) {
        const k = keys[ki];
        if (Array.isArray(container)) {
          const idx = Number(k);
          const real = idx < 0 ? container.length + idx : idx;
          if (!Number.isInteger(real) || real < 0 || real >= container.length) {
            throw new Error("IndexError: list index out of range");
          }
          container = container[real];
        } else if (isPyDict(container)) {
          const ks = typeof k === "string" ? k : formatPyValue(k, true);
          const found = container.entries.find(([ek]) => ek === ks);
          if (!found) throw new Error(`KeyError: ${formatPyValue(k, false)}`);
          container = found[1];
        } else {
          throw new Error(`Object '${stmt.objExpr}' is not subscriptable.`);
        }
      }
      const key = keys[keys.length - 1];
      if (Array.isArray(container)) {
        const idx = Number(key);
        const real = idx < 0 ? container.length + idx : idx;
        if (!Number.isInteger(real) || real < 0 || real >= container.length) {
          throw new Error("IndexError: list assignment index out of range");
        }
        container[real] = val;
      } else if (isPyDict(container)) {
        const keyStr = typeof key === "string" ? key : formatPyValue(key, true);
        const existing = container.entries.findIndex(([k]) => k === keyStr);
        if (existing !== -1) container.entries[existing] = [keyStr, val];
        else container.entries.push([keyStr, val]);
      } else {
        throw new Error(`Object '${stmt.objExpr}' does not support item assignment.`);
      }
      recordPyStep(
        ctx,
        stmt.line,
        stmt.raw,
        `Updated ${stmt.objExpr}${keys.map((k) => `[${formatPyValue(k, false)}]`).join("")} = ${formatPyValue(val, false)}.`
      );
      continue;
    }
    if (stmt.kind === "aug") {
      const looked = pyScopeLookup(ctx.scope, stmt.target);
      if (!looked.found) throw new Error(`NameError: '${stmt.target}' is not defined`);
      const rhs = evalPyExpr(stmt.expr, ctx);
      let next: PyValue = looked.value;
      if (stmt.op === "+=") {
        if (typeof next === "string") next = next + formatPyValue(rhs, true);
        else if (Array.isArray(next) && Array.isArray(rhs)) next = [...next, ...rhs];
        else next = Number(next) + Number(rhs);
      } else if (stmt.op === "-=") next = Number(next) - Number(rhs);
      else if (stmt.op === "*=") {
        if (typeof next === "string" && typeof rhs === "number") {
          next = next.repeat(Math.max(0, Math.floor(rhs)));
        } else if (Array.isArray(next) && typeof rhs === "number") {
          const count = Math.max(0, Math.floor(rhs));
          const out: PyValue[] = [];
          for (let k = 0; k < count; k++) out.push(...next);
          next = out;
        } else if (isPyTuple(next) && typeof rhs === "number") {
          const count = Math.max(0, Math.floor(rhs));
          const out: PyValue[] = [];
          for (let k = 0; k < count; k++) out.push(...next.items);
          next = { __pyTuple: true, items: out };
        } else {
          next = Number(next) * Number(rhs);
        }
      }
      else if (stmt.op === "**=") next = Math.pow(Number(next), Number(rhs));
      else if (stmt.op === "/=") {
        if (Number(rhs) === 0) throw new Error("ZeroDivisionError: division by zero");
        next = Number(next) / Number(rhs);
      } else if (stmt.op === "//=") {
        if (Number(rhs) === 0) throw new Error("ZeroDivisionError: integer division by zero");
        next = Math.floor(Number(next) / Number(rhs));
      } else if (stmt.op === "%=") {
        const b = Number(rhs);
        if (b === 0) throw new Error("ZeroDivisionError: modulo by zero");
        const a = Number(next);
        next = ((a % b) + b) % b;
      }
      ctx.scope.vars.set(stmt.target, next);
      recordPyStep(
        ctx,
        stmt.line,
        stmt.raw,
        `Updated '${stmt.target}' to ${formatPyValue(next, false)}.`
      );
      continue;
    }
    if (stmt.kind === "if") {
      let matched = false;
      for (const br of stmt.branches) {
        if (br.cond === null) {
          recordPyStep(ctx, br.line, br.raw, "Earlier condition was false — entering else branch.");
          const sig = execPyBlock(br.body, ctx);
          if (sig.kind !== "none") return sig;
          matched = true;
          break;
        }
        const ok = pyTruthiness(evalPyExpr(br.cond, ctx));
        recordPyStep(
          ctx,
          br.line,
          br.raw,
          `Checked (${br.cond}) -> ${ok ? "True (entering block)" : "False (skipping block)"}.`
        );
        if (ok) {
          const sig = execPyBlock(br.body, ctx);
          if (sig.kind !== "none") return sig;
          matched = true;
          break;
        }
      }
      void matched;
      continue;
    }
    if (stmt.kind === "for") {
      const items = pyToIterable(evalPyExpr(stmt.iterExpr, ctx, true));
      for (const item of items) {
        assignPyTargets(stmt.targets, item, ctx.scope);
        recordPyStep(
          ctx,
          stmt.line,
          stmt.raw,
          `Loop turn: ${stmt.targets.join(", ")} = ${formatPyValue(item, false)}.`
        );
        const sig = execPyBlock(stmt.body, ctx);
        if (sig.kind === "break") break;
        if (sig.kind === "return") return sig;
      }
      continue;
    }
    if (stmt.kind === "while") {
      while (true) {
        const ok = pyTruthiness(evalPyExpr(stmt.cond, ctx));
        recordPyStep(
          ctx,
          stmt.line,
          stmt.raw,
          `Checked while (${stmt.cond}) -> ${ok ? "True (continuing loop)" : "False (loop finished)"}.`
        );
        if (!ok) break;
        const sig = execPyBlock(stmt.body, ctx);
        if (sig.kind === "break") break;
        if (sig.kind === "return") return sig;
      }
      continue;
    }
    if (stmt.kind === "expr") {
      const prevLen = ctx.outputs.length;
      const val = evalPyExpr(stmt.expr, ctx);
      const printed = ctx.outputs.length > prevLen;
      recordPyStep(
        ctx,
        stmt.line,
        stmt.raw,
        printed
          ? `Printed: ${ctx.outputs[ctx.outputs.length - 1]}`
          : val !== null
            ? `Evaluated expression -> ${formatPyValue(val, false)}.`
            : `Executed ${stmt.raw}.`
      );
    }
  }
  return { kind: "none" };
}

function tracePython(code: string): StepTraceResult {
  const rawLines = code.replace(/\r\n/g, "\n").split("\n");
  const parsedLines: PyRawLine[] = [];
  for (let i = 0; i < rawLines.length; i++) {
    const noComment = stripInlineComment(rawLines[i]);
    const trimmed = noComment.trim();
    if (!trimmed) continue;
    const indent = noComment.length - noComment.trimStart().length;
    parsedLines.push({ lineNumber: i + 1, indent, raw: rawLines[i], trimmed });
  }
  if (parsedLines.length === 0) {
    return { supported: false, reason: "Write some Python lines first to start tracing.", steps: [] };
  }

  const ctx: PyExecCtx = {
    scope: { parent: null, vars: new Map() },
    outputs: [],
    steps: [],
    mathImported: false,
    callDepth: 0,
  };

  try {
    const { stmts } = parsePyBlock(parsedLines, 0, parsedLines[0].indent);
    execPyBlock(stmts, ctx);
    return { supported: true, steps: ctx.steps };
  } catch (err) {
    if (err instanceof TraceStepCapError) {
      return {
        supported: true,
        reason: `Stopped after ${MAX_TRACE_STEPS} steps (infinite loop safety cap).`,
        steps: ctx.steps,
      };
    }
    const msg = err instanceof Error ? err.message : String(err);
    return {
      supported: false,
      reason: `Could not step-trace this Python snippet (${msg}). Use Run Code for full Pyodide execution or Explain Lines for line-by-line help.`,
      steps: [],
    };
  }
}

/* ============================================================================
 * 2. JAVASCRIPT SAFE INSTRUMENTED STEP TRACER
 * ========================================================================== */

const BANNED_JS_IDENTIFIERS = new Set([
  "window",
  "document",
  "fetch",
  "XMLHttpRequest",
  "WebSocket",
  "EventSource",
  "process",
  "require",
  "module",
  "exports",
  "global",
  "globalThis",
  "self",
  "Function",
  "eval",
  "importScripts",
  "localStorage",
  "sessionStorage",
  "indexedDB",
  "navigator",
  "location",
  "history",
  "constructor",
  "__proto__",
  "prototype",
  "Reflect",
  "Proxy",
]);

interface JsTok {
  type: "id" | "num" | "str" | "tpl" | "punc" | "regex";
  value: string;
  line: number;
}

function splitTsParams(raw: string): string[] {
  const parts: string[] = [];
  let start = 0;
  let angle = 0;
  let paren = 0;
  let bracket = 0;
  let brace = 0;
  let quote: string | null = null;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (quote) {
      if (ch === "\\" && i + 1 < raw.length) {
        i++;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      continue;
    }
    if (ch === "<") angle++;
    else if (ch === ">" && raw[i - 1] !== "=") angle = Math.max(0, angle - 1);
    else if (ch === "(") paren++;
    else if (ch === ")") paren = Math.max(0, paren - 1);
    else if (ch === "[") bracket++;
    else if (ch === "]") bracket = Math.max(0, bracket - 1);
    else if (ch === "{") brace++;
    else if (ch === "}") brace = Math.max(0, brace - 1);
    else if (ch === "," && angle === 0 && paren === 0 && bracket === 0 && brace === 0) {
      parts.push(raw.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(raw.slice(start));
  return parts;
}

function stripSingleTsParam(p: string): string {
  let angle = 0;
  let paren = 0;
  let bracket = 0;
  let brace = 0;
  let quote: string | null = null;
  let colon = -1;
  let eq = -1;
  for (let i = 0; i < p.length; i++) {
    const ch = p[i];
    if (quote) {
      if (ch === "\\" && i + 1 < p.length) {
        i++;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      continue;
    }
    if (ch === "<") angle++;
    else if (ch === ">" && p[i - 1] !== "=") angle = Math.max(0, angle - 1);
    else if (ch === "(") paren++;
    else if (ch === ")") paren = Math.max(0, paren - 1);
    else if (ch === "[") bracket++;
    else if (ch === "]") bracket = Math.max(0, bracket - 1);
    else if (ch === "{") brace++;
    else if (ch === "}") brace = Math.max(0, brace - 1);
    else if (angle === 0 && paren === 0 && bracket === 0 && brace === 0) {
      if (ch === ":" && colon === -1 && eq === -1) {
        colon = i;
      } else if (
        ch === "=" &&
        eq === -1 &&
        p[i + 1] !== ">" &&
        p[i + 1] !== "=" &&
        p[i - 1] !== "=" &&
        p[i - 1] !== "!" &&
        p[i - 1] !== "<" &&
        p[i - 1] !== ">"
      ) {
        eq = i;
      }
    }
  }
  if (colon === -1) return p;
  if (eq !== -1 && eq > colon) {
    return `${p.slice(0, colon).replace(/\?\s*$/, "")} ${p.slice(eq)}`;
  }
  return p.slice(0, colon).replace(/\?\s*$/, "");
}

function stripTypeScriptPreserveLines(code: string): string {
  // Preserve newlines when removing `interface Foo { ... }` blocks
  let out = "";
  let i = 0;
  while (i < code.length) {
    const slice = code.slice(i);
    const ifMatch = slice.match(
      /^(?:^|\n)[ \t]*(?:export[ \t]+)?interface[ \t]+\w+(?:<[^>{]+>)?(?:[ \t]+extends[ \t]+[^>{]+)?[ \t]*\{/
    );
    if (ifMatch && (i === 0 || code[i - 1] === "\n" || slice.startsWith("\n"))) {
      let j = i + ifMatch[0].length;
      let depth = 1;
      let quote: string | null = null;
      while (j < code.length && depth > 0) {
        const ch = code[j];
        if (quote) {
          if (ch === "\\" && j + 1 < code.length) {
            j += 2;
            continue;
          }
          if (ch === quote) quote = null;
        } else {
          if (ch === '"' || ch === "'" || ch === "`") quote = ch;
          else if (ch === "{") depth++;
          else if (ch === "}") depth--;
        }
        j++;
      }
      const removed = code.slice(i, j);
      out += "\n".repeat((removed.match(/\n/g) || []).length);
      i = j;
      continue;
    }
    out += code[i];
    i++;
  }

  let cleaned = out
    .replace(/^[ \t]*import\s+[^;\n]+;?[ \t]*$/gm, "")
    .replace(/^[ \t]*(?:export\s+)?type\s+\w+(?:<[^>]+>)?\s*=[^\n]*;?[ \t]*$/gm, "")
    .replace(/\bexport\s+(async\s+)?function\b/g, "$1function")
    .replace(/\bexport\s+(const|let|var|class)\b/g, "$1")
    .replace(/\b(const|let|var)[ \t]+([A-Za-z_$][\w$]*)[ \t]*:[ \t]*[^=;\n]+(?=[ \t]*=)/g, "$1 $2")
    .replace(/\s+as\s+(?:const|string|number|boolean|unknown|any|Record<[^>{]+>|[A-Z]\w*(?:\[\])?)/g, "");

  // Strip TS parameter types + return types inside function/arrow signatures
  cleaned = cleaned.replace(
    /((?:\basync\s+)?\bfunction(?:\s+[A-Za-z_$][\w$]*)?\s*|(?:\basync\s+)?)\(([^()\n]*)\)(\s*:\s*(?:Promise<[^>{]+>|Record<[^>{]+>|Array<[^>{]+>|[^=>{}\n]+?))?(\s*(?:\{|=>))/g,
    (full, prefix: string, params: string, _ret: string, tail: string) => {
      if (!prefix.includes("function") && tail.trim() === "{") {
        return full;
      }
      const stripped = splitTsParams(params).map(stripSingleTsParam).join(",");
      return `${prefix}(${stripped})${tail}`;
    }
  );
  return cleaned;
}

function tokenizeJs(code: string): JsTok[] {
  const tokens: JsTok[] = [];
  let line = 1;
  let i = 0;

  while (i < code.length) {
    const ch = code[i];
    if (ch === "\n") {
      line++;
      i++;
      continue;
    }
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === "/" && code[i + 1] === "/") {
      while (i < code.length && code[i] !== "\n") i++;
      continue;
    }
    if (ch === "/" && code[i + 1] === "*") {
      i += 2;
      while (i < code.length && !(code[i] === "*" && code[i + 1] === "/")) {
        if (code[i] === "\n") line++;
        i++;
      }
      i += 2;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const startLine = line;
      const q = ch;
      let j = i + 1;
      while (j < code.length && code[j] !== q) {
        if (code[j] === "\\" && j + 1 < code.length) {
          j += 2;
          continue;
        }
        if (code[j] === "\n") line++;
        j++;
      }
      tokens.push({ type: "str", value: code.slice(i, j + 1), line: startLine });
      i = j + 1;
      continue;
    }
    if (ch === "`") {
      const startLine = line;
      let j = i + 1;
      while (j < code.length && code[j] !== "`") {
        if (code[j] === "\\" && j + 1 < code.length) {
          j += 2;
          continue;
        }
        if (code[j] === "\n") line++;
        j++;
      }
      tokens.push({ type: "tpl", value: code.slice(i, j + 1), line: startLine });
      i = j + 1;
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let j = i;
      while (j < code.length && /[0-9a-zA-Z._]/.test(code[j])) j++;
      tokens.push({ type: "num", value: code.slice(i, j), line });
      i = j;
      continue;
    }
    if (/[A-Za-z_$]/.test(ch)) {
      let j = i;
      while (j < code.length && /[A-Za-z0-9_$]/.test(code[j])) j++;
      tokens.push({ type: "id", value: code.slice(i, j), line });
      i = j;
      continue;
    }

    const three = code.slice(i, i + 3);
    if (["===", "!==", "...", ">>>", "**="].includes(three)) {
      tokens.push({ type: "punc", value: three, line });
      i += 3;
      continue;
    }
    const two = code.slice(i, i + 2);
    if (
      [
        "==",
        "!=",
        "<=",
        ">=",
        "=>",
        "&&",
        "||",
        "??",
        "?.",
        "++",
        "--",
        "+=",
        "-=",
        "*=",
        "/=",
        "%=",
        "**",
      ].includes(two)
    ) {
      tokens.push({ type: "punc", value: two, line });
      i += 2;
      continue;
    }

    // Regex literal heuristic after operators/openers
    if (ch === "/") {
      const prev = tokens[tokens.length - 1];
      const canBeRegex =
        !prev ||
        (prev.type === "punc" && !" )]}++--".includes(prev.value)) ||
        (prev.type === "id" && ["return", "typeof", "case", "throw"].includes(prev.value));
      if (canBeRegex) {
        let j = i + 1;
        let inClass = false;
        let ok = false;
        while (j < code.length && code[j] !== "\n") {
          if (code[j] === "\\" && j + 1 < code.length) {
            j += 2;
            continue;
          }
          if (code[j] === "[") inClass = true;
          else if (code[j] === "]") inClass = false;
          else if (code[j] === "/" && !inClass) {
            ok = true;
            j++;
            while (j < code.length && /[gimsuy]/.test(code[j])) j++;
            break;
          }
          j++;
        }
        if (ok) {
          tokens.push({ type: "regex", value: code.slice(i, j), line });
          i = j;
          continue;
        }
      }
    }

    tokens.push({ type: "punc", value: ch, line });
    i++;
  }
  return tokens;
}

function collectJsVariables(tokens: JsTok[]): string[] {
  const vars = new Set<string>();
  const skip = new Set([
    "true",
    "false",
    "null",
    "undefined",
    "if",
    "else",
    "for",
    "while",
    "return",
    "function",
    "const",
    "let",
    "var",
    "of",
    "in",
    "new",
    "typeof",
    "try",
    "catch",
    "finally",
    "throw",
    "break",
    "continue",
    "async",
    "await",
    "console",
    "Response",
    "Math",
    "JSON",
    "Array",
    "Object",
    "String",
    "Number",
    "Boolean",
    "Map",
    "Set",
  ]);
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type !== "id") continue;
    if ((t.value === "const" || t.value === "let" || t.value === "var") && tokens[i + 1]) {
      let k = i + 1;
      while (k < tokens.length) {
        const declStart = tokens[k];
        if (!declStart) break;
        if (declStart.type === "id" && !skip.has(declStart.value) && !BANNED_JS_IDENTIFIERS.has(declStart.value)) {
          vars.add(declStart.value);
          k++;
        } else if (declStart.type === "punc" && (declStart.value === "{" || declStart.value === "[")) {
          const isObj = declStart.value === "{";
          let depth = 1;
          k++;
          let inDefault = false;
          while (k < tokens.length && depth > 0) {
            const tk = tokens[k];
            if (tk.value === "{" || tk.value === "[" || tk.value === "(") {
              depth++;
            } else if (tk.value === "}" || tk.value === "]" || tk.value === ")") {
              depth--;
              if (depth === 0) {
                k++;
                break;
              }
              if (depth === 1) inDefault = false;
            } else if (depth === 1) {
              if (tk.value === ",") {
                inDefault = false;
              } else if (tk.value === "=") {
                inDefault = true;
              } else if (
                !inDefault &&
                tk.type === "id" &&
                !(isObj && tokens[k + 1]?.value === ":") &&
                !skip.has(tk.value) &&
                !BANNED_JS_IDENTIFIERS.has(tk.value)
              ) {
                vars.add(tk.value);
              }
            }
            k++;
          }
        } else {
          break;
        }
        // Skip optional initializer expression until `,` or statement end at depth 0
        if (tokens[k]?.value === "=") {
          k++;
          let depth = 0;
          const prevCont = new Set([".", "?.", ",", "+", "-", "*", "/", "%", "=", "+=", "-=", "*=", "/=", "&&", "||", "??", "?", ":", "=>", "===", "!==", "==", "!=", "<", "<=", ">", ">="]);
          const nextCont = new Set([".", "?.", ",", ")", "]", "}", "&&", "||", "??", "?", ":", ";"]);
          while (k < tokens.length) {
            const tk = tokens[k];
            if (depth === 0) {
              if (tk.value === "," || tk.value === ";" || tk.value === ")" || tk.value === "]" || tk.value === "}") break;
              const prevTk = tokens[k - 1];
              if (
                prevTk &&
                tk.line > prevTk.line &&
                !(prevTk.type === "punc" && prevCont.has(prevTk.value)) &&
                !(tk.type === "punc" && nextCont.has(tk.value))
              ) {
                break;
              }
            }
            if (tk.value === "(" || tk.value === "[" || tk.value === "{") depth++;
            else if (tk.value === ")" || tk.value === "]" || tk.value === "}") depth = Math.max(0, depth - 1);
            k++;
          }
        }
        if (tokens[k]?.value === ",") {
          k++;
          continue;
        }
        break;
      }
      i = k - 1;
      continue;
    }
    if (t.value === "function") {
      const openIdx = tokens.findIndex((tk, idx) => idx > i && tk.value === "(");
      if (openIdx !== -1) {
        let k = openIdx + 1;
        let depth = 1;
        while (k < tokens.length && depth > 0) {
          if (tokens[k].value === "(") depth++;
          else if (tokens[k].value === ")") depth--;
          else if (
            depth === 1 &&
            tokens[k].type === "id" &&
            tokens[k - 1]?.value !== "." &&
            !skip.has(tokens[k].value) &&
            !BANNED_JS_IDENTIFIERS.has(tokens[k].value)
          ) {
            vars.add(tokens[k].value);
          }
          k++;
        }
      }
    }
  }
  return Array.from(vars);
}

function buildSnapshotExpr(varNames: string[]): string {
  if (varNames.length === 0) return "({})";
  const checks = varNames
    .map((v) => `try { __v[${JSON.stringify(v)}] = __fmt(${v}); } catch {}`)
    .join(" ");
  return `(() => { const __v = {}; ${checks} return __v; })()`;
}

function tokensToJsString(slice: JsTok[]): string {
  let out = "";
  for (let i = 0; i < slice.length; i++) {
    const prev = slice[i - 1];
    const cur = slice[i];
    if (prev) {
      const needSpace =
        (prev.type === "id" || prev.type === "num") &&
        (cur.type === "id" || cur.type === "num");
      const opSpace =
        (prev.type === "id" && cur.value === "=") ||
        (prev.value === "=" && cur.type === "id") ||
        prev.value === "return" ||
        prev.value === "const" ||
        prev.value === "let" ||
        prev.value === "var" ||
        prev.value === "of" ||
        prev.value === "in" ||
        prev.value === "new" ||
        prev.value === "typeof" ||
        prev.value === "throw";
      const signSpace =
        (prev.type === "punc" &&
          (prev.value === "+" || prev.value === "++") &&
          cur.type === "punc" &&
          (cur.value === "+" || cur.value === "++")) ||
        (prev.type === "punc" &&
          (prev.value === "-" || prev.value === "--") &&
          cur.type === "punc" &&
          (cur.value === "-" || cur.value === "--"));
      if (needSpace || opSpace || signSpace) out += " ";
    }
    out += cur.value;
  }
  return out;
}

function instrumentJsTokens(tokens: JsTok[], varNames: string[]): string {
  let pos = 0;
  const snapExpr = buildSnapshotExpr(varNames);

  function readBalanced(open: string, close: string): JsTok[] {
    pos++; // skip open
    const collected: JsTok[] = [];
    let depth = 1;
    while (pos < tokens.length && depth > 0) {
      const t = tokens[pos++];
      if (t.value === open) depth++;
      else if (t.value === close) {
        depth--;
        if (depth === 0) break;
      }
      collected.push(t);
    }
    return collected;
  }

  function isStatementContinuation(prev: JsTok, next: JsTok): boolean {
    if (next.line === prev.line) return true;
    const prevCont = new Set([".", "?.", ",", "+", "-", "*", "/", "%", "=", "+=", "-=", "*=", "/=", "&&", "||", "??", "?", ":", "=>", "===", "!==", "==", "!=", "<", "<=", ">", ">="]);
    const nextCont = new Set([".", "?.", ",", ")", "]", "}", "&&", "||", "??", "?", ":", ";"]);
    if (prev.type === "punc" && prevCont.has(prev.value)) return true;
    if (next.type === "punc" && nextCont.has(next.value)) return true;
    return false;
  }

  function readSimpleStmtTokens(): JsTok[] {
    const collected: JsTok[] = [];
    let paren = 0;
    let bracket = 0;
    let brace = 0;
    while (pos < tokens.length) {
      const t = tokens[pos];
      if (paren === 0 && bracket === 0 && brace === 0) {
        if (t.value === ";") {
          pos++;
          break;
        }
        if (t.value === "}") break;
        if (collected.length > 0 && !isStatementContinuation(collected[collected.length - 1], t)) {
          break;
        }
      }
      if (t.value === "(") paren++;
      else if (t.value === ")") paren = Math.max(0, paren - 1);
      else if (t.value === "[") bracket++;
      else if (t.value === "]") bracket = Math.max(0, bracket - 1);
      else if (t.value === "{") brace++;
      else if (t.value === "}") brace = Math.max(0, brace - 1);
      collected.push(t);
      pos++;
    }
    return collected;
  }

  function parseBlock(): string {
    pos++; // {
    let body = "";
    while (pos < tokens.length && tokens[pos].value !== "}") {
      body += parseStatement();
    }
    if (tokens[pos]?.value === "}") pos++;
    return body;
  }

  function parseBlockOrSingle(): string {
    if (tokens[pos]?.value === "{") return parseBlock();
    return parseStatement();
  }

  function parseStatement(): string {
    while (tokens[pos]?.value === ";") pos++;
    if (pos >= tokens.length || tokens[pos].value === "}") return "";

    const cur = tokens[pos];

    if (cur.value === "{") {
      return `{ ${parseBlock()} } `;
    }

    // function declaration
    if (
      cur.type === "id" &&
      (cur.value === "function" || (cur.value === "async" && tokens[pos + 1]?.value === "function"))
    ) {
      const isAsync = cur.value === "async";
      if (isAsync) pos++;
      pos++; // function
      const name = tokens[pos]?.type === "id" ? tokens[pos++].value : "";
      const params = readBalanced("(", ")");
      const body = tokens[pos]?.value === "{" ? parseBlock() : "";
      return `${isAsync ? "async " : ""}function ${name}(${tokensToJsString(params)}) { ${body} } `;
    }

    // if / else
    if (cur.type === "id" && cur.value === "if") {
      const ifLine = cur.line;
      pos++;
      const condTokens = readBalanced("(", ")");
      const condJs = tokensToJsString(condTokens);
      const thenJs = parseBlockOrSingle();
      let elseJs = "";
      if (tokens[pos]?.type === "id" && tokens[pos].value === "else") {
        pos++;
        elseJs = ` else { ${parseBlockOrSingle()} }`;
      }
      return `if (__condTrace(${ifLine}, (${condJs}), ${JSON.stringify(condJs)}, () => ${snapExpr}, false)) { ${thenJs} }${elseJs} `;
    }

    // while
    if (cur.type === "id" && cur.value === "while") {
      const whileLine = cur.line;
      pos++;
      const condTokens = readBalanced("(", ")");
      const condJs = tokensToJsString(condTokens);
      const bodyJs = parseBlockOrSingle();
      return `while (__condTrace(${whileLine}, (${condJs}), ${JSON.stringify(condJs)}, () => ${snapExpr}, true)) { ${bodyJs} } `;
    }

    // do ... while
    if (cur.type === "id" && cur.value === "do") {
      pos++;
      const bodyJs = parseBlockOrSingle();
      if (tokens[pos]?.type === "id" && tokens[pos].value === "while") {
        const whileLine = tokens[pos].line;
        pos++;
        const condTokens = readBalanced("(", ")");
        const condJs = tokensToJsString(condTokens);
        if (tokens[pos]?.value === ";") pos++;
        return `do { ${bodyJs} } while (__condTrace(${whileLine}, (${condJs}), ${JSON.stringify(condJs)}, () => ${snapExpr}, true)); `;
      }
      return `{ ${bodyJs} } `;
    }

    // for
    if (cur.type === "id" && cur.value === "for") {
      const forLine = cur.line;
      pos++;
      const header = readBalanced("(", ")");
      const bodyJs = parseBlockOrSingle();
      // Split header by `;` at depth 0
      const semis: number[] = [];
      let depth = 0;
      header.forEach((tk, idx) => {
        if ("([{".includes(tk.value)) depth++;
        else if (")]}".includes(tk.value)) depth = Math.max(0, depth - 1);
        else if (depth === 0 && tk.value === ";") semis.push(idx);
      });
      if (semis.length === 2) {
        const initJs = tokensToJsString(header.slice(0, semis[0]));
        const condJs = tokensToJsString(header.slice(semis[0] + 1, semis[1])).trim();
        const updJs = tokensToJsString(header.slice(semis[1] + 1));
        const condCheck = condJs
          ? `__condTrace(${forLine}, (${condJs}), ${JSON.stringify(condJs)}, () => ${snapExpr}, true)`
          : `__loopGuard(${forLine}, () => ${snapExpr})`;
        return `for (${initJs}; ${condCheck}; ${updJs}) { ${bodyJs} } `;
      }
      return `for (${tokensToJsString(header)}) { __loopGuard(${forLine}, () => ${snapExpr}); ${bodyJs} } `;
    }

    // try / catch / finally
    if (cur.type === "id" && cur.value === "try") {
      pos++;
      const tryBody = parseBlockOrSingle();
      let catchPart = "";
      if (tokens[pos]?.type === "id" && tokens[pos].value === "catch") {
        pos++;
        const catchParam = tokens[pos]?.value === "(" ? `(${tokensToJsString(readBalanced("(", ")"))})` : "";
        catchPart = ` catch ${catchParam} { ${parseBlockOrSingle()} }`;
      }
      let finallyPart = "";
      if (tokens[pos]?.type === "id" && tokens[pos].value === "finally") {
        pos++;
        finallyPart = ` finally { ${parseBlockOrSingle()} }`;
      }
      return `try { ${tryBody} }${catchPart}${finallyPart} `;
    }

    // return
    if (cur.type === "id" && cur.value === "return") {
      const retLine = cur.line;
      pos++;
      // Honor JavaScript ASI: newline immediately after `return` means bare return
      if (pos >= tokens.length || tokens[pos].line > retLine || tokens[pos].value === ";" || tokens[pos].value === "}") {
        if (tokens[pos]?.value === ";") pos++;
        return `{ __trace(${retLine}, ${snapExpr}, "Returns from function"); return; } `;
      }
      const exprTokens = readSimpleStmtTokens();
      const exprJs = tokensToJsString(exprTokens).trim();
      if (exprJs) {
        return `{ const __retVal = (${exprJs}); __trace(${retLine}, ${snapExpr}, "Returns " + __fmt(__retVal)); return __retVal; } `;
      }
      return `{ __trace(${retLine}, ${snapExpr}, "Returns from function"); return; } `;
    }

    // break / continue
    if (cur.type === "id" && (cur.value === "break" || cur.value === "continue")) {
      const kw = cur.value;
      const kwLine = cur.line;
      readSimpleStmtTokens();
      const note = kw === "break" ? "Breaks out of loop." : "Skips to next loop iteration.";
      return `{ __trace(${kwLine}, ${snapExpr}, ${JSON.stringify(note)}); ${kw}; } `;
    }

    // throw
    if (cur.type === "id" && cur.value === "throw") {
      const tLine = cur.line;
      pos++;
      const exprTokens = readSimpleStmtTokens();
      return `{ __trace(${tLine}, ${snapExpr}, "Throws an error"); throw ${tokensToJsString(exprTokens)}; } `;
    }

    // Standard variable declaration or expression statement
    const stmtLine = cur.line;
    const stmtTokens = readSimpleStmtTokens();
    const stmtJs = tokensToJsString(stmtTokens).trim();
    if (!stmtJs) return "";
    const note = stmtJs.startsWith("console.")
      ? "Printed output to console."
      : /^(?:const|let|var)\s+/.test(stmtJs)
        ? `Evaluated and stored variable (${stmtJs.slice(0, 48)}).`
        : `Executed: ${stmtJs.slice(0, 56)}.`;
    return `${stmtJs}; __trace(${stmtLine}, ${snapExpr}, ${JSON.stringify(note)}); `;
  }

  let output = "";
  while (pos < tokens.length) {
    output += parseStatement();
  }
  return output;
}

function traceJavaScript(code: string, options?: { javaPrintMode?: boolean }): StepTraceResult {
  const javaPrintMode = Boolean(options?.javaPrintMode);
  const cleaned = stripTypeScriptPreserveLines(code.replace(/\r\n/g, "\n"));
  const rawLines = code.replace(/\r\n/g, "\n").split("\n");
  if (!cleaned.trim()) {
    return { supported: false, reason: "Write some JavaScript lines first to start tracing.", steps: [] };
  }

  let tokens: JsTok[];
  try {
    tokens = tokenizeJs(cleaned);
  } catch (err) {
    return {
      supported: false,
      reason: `Could not parse JavaScript: ${err instanceof Error ? err.message : String(err)}`,
      steps: [],
    };
  }

  if (tokens.length === 0) {
    return { supported: false, reason: "No executable JavaScript statements found.", steps: [] };
  }

  for (const tok of tokens) {
    if (tok.type === "id" && BANNED_JS_IDENTIFIERS.has(tok.value)) {
      return {
        supported: false,
        reason: `Blocked restricted identifier '${tok.value}' in sandboxed step tracer.`,
        steps: [],
      };
    }
    if (tok.type === "id" && tok.value === "await") {
      return {
        supported: false,
        reason: "Async/await step tracing is not supported here — use Run Code for async execution or Explain Lines.",
        steps: [],
      };
    }
  }

  const varNames = collectJsVariables(tokens);
  const instrumentedBody = instrumentJsTokens(tokens, varNames);

  const steps: StepTraceFrame[] = [];
  const outputs: string[] = [];
  let lineBuffer = "";
  const currentOutputs = (): string[] => (lineBuffer ? [...outputs, lineBuffer] : [...outputs]);

  const __fmt = (val: unknown) => formatTraceValue(val);
  const __trace = (lineNumber: number, variables: Record<string, string>, note: string) => {
    if (steps.length >= MAX_TRACE_STEPS) throw new TraceStepCapError();
    steps.push({
      stepIndex: steps.length,
      lineNumber,
      codeLine: (rawLines[lineNumber - 1] ?? "").trim(),
      variables,
      outputSoFar: currentOutputs(),
      note,
    });
  };
  const __condTrace = (
    lineNumber: number,
    result: unknown,
    condText: string,
    getVars: () => Record<string, string>,
    isLoop: boolean
  ): boolean => {
    const ok = Boolean(result);
    const note = isLoop
      ? `Loop check (${condText}) -> ${ok ? "true (continuing)" : "false (loop ended)"}`
      : `Condition (${condText}) -> ${ok ? "true (entering if branch)" : "false (skipping if branch)"}`;
    __trace(lineNumber, getVars(), note);
    return ok;
  };
  const __loopGuard = (lineNumber: number, getVars: () => Record<string, string>) => {
    __trace(lineNumber, getVars(), "Loop iteration");
  };

  const sandboxConsole = {
    log: (...args: unknown[]) => {
      const text = args.map(formatConsoleArg).join(" ");
      if (javaPrintMode) {
        outputs.push(lineBuffer + text);
        lineBuffer = "";
      } else {
        outputs.push(text);
      }
    },
    debug: (...args: unknown[]) => {
      const text = args.map(formatConsoleArg).join(" ");
      if (javaPrintMode) {
        lineBuffer += text;
      } else {
        outputs.push(text);
      }
    },
    info: (...args: unknown[]) => outputs.push(args.map(formatConsoleArg).join(" ")),
    warn: (...args: unknown[]) => outputs.push(`WARN: ${args.map(formatConsoleArg).join(" ")}`),
    error: (...args: unknown[]) => outputs.push(`ERROR: ${args.map(formatConsoleArg).join(" ")}`),
  };
  const sandboxResponse = {
    json: (body: unknown, init?: { status?: number }) => ({
      status: init?.status ?? 200,
      body,
    }),
  };

  try {
    const fn = new Function(
      "__trace",
      "__condTrace",
      "__loopGuard",
      "__fmt",
      "console",
      "Response",
      "window",
      "document",
      "fetch",
      "XMLHttpRequest",
      "WebSocket",
      "process",
      "globalThis",
      "self",
      "Function",
      "setTimeout",
      "setInterval",
      "require",
      `"use strict";\n${instrumentedBody}`
    );
    fn(
      __trace,
      __condTrace,
      __loopGuard,
      __fmt,
      sandboxConsole,
      sandboxResponse,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined
    );
    return { supported: true, steps };
  } catch (err) {
    if (err instanceof TraceStepCapError) {
      return {
        supported: true,
        reason: `Stopped after ${MAX_TRACE_STEPS} steps (infinite loop safety cap).`,
        steps,
      };
    }
    const msg = err instanceof Error ? err.message : String(err);
    if (steps.length > 0) {
      return {
        supported: true,
        reason: `Stopped on runtime error: ${msg}`,
        steps,
      };
    }
    return {
      supported: false,
      reason: `JavaScript trace error: ${msg}`,
      steps: [],
    };
  }
}

/* ============================================================================
 * 3. JAVA & SQL STEP TRACE BUILDERS
 * ========================================================================== */

function countJavaBraces(line: string, state: { inBlockComment: boolean }): number {
  let delta = 0;
  let i = 0;
  while (i < line.length) {
    if (state.inBlockComment) {
      const end = line.indexOf("*/", i);
      if (end === -1) break;
      state.inBlockComment = false;
      i = end + 2;
      continue;
    }
    const ch = line[i];
    if (ch === "/" && line[i + 1] === "/") break;
    if (ch === "/" && line[i + 1] === "*") {
      state.inBlockComment = true;
      i += 2;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const q = ch;
      i++;
      while (i < line.length) {
        if (line[i] === "\\" && i + 1 < line.length) {
          i += 2;
          continue;
        }
        if (line[i] === q) {
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    if (ch === "{") delta++;
    else if (ch === "}") delta--;
    i++;
  }
  return delta;
}

function replaceJavaPrintCallsOutsideStrings(line: string): string {
  let out = "";
  let i = 0;
  while (i < line.length) {
    const ch = line[i];
    if (ch === "/" && line[i + 1] === "/") {
      out += line.slice(i);
      break;
    }
    if (ch === '"' || ch === "'") {
      const q = ch;
      let j = i + 1;
      while (j < line.length) {
        if (line[j] === "\\" && j + 1 < line.length) {
          j += 2;
          continue;
        }
        if (line[j] === q) {
          j++;
          break;
        }
        j++;
      }
      out += line.slice(i, j);
      i = j;
      continue;
    }
    const rest = line.slice(i);
    const printlnMatch = rest.match(/^System\.out\.println\s*\(/);
    if (printlnMatch && (i === 0 || !/[A-Za-z0-9_$]/.test(line[i - 1]))) {
      out += "console.log(";
      i += printlnMatch[0].length;
      continue;
    }
    const printMatch = rest.match(/^System\.out\.print\s*\(/);
    if (printMatch && (i === 0 || !/[A-Za-z0-9_$]/.test(line[i - 1]))) {
      out += "console.debug(";
      i += printMatch[0].length;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

function stripOuterParens(expr: string): string {
  let s = expr.trim();
  while (s.startsWith("(") && s.endsWith(")")) {
    let depth = 0;
    let wrapsAll = true;
    for (let i = 0; i < s.length - 1; i++) {
      if (s[i] === "(") depth++;
      else if (s[i] === ")") depth--;
      if (depth === 0) {
        wrapsAll = false;
        break;
      }
    }
    if (!wrapsAll) break;
    s = s.slice(1, -1).trim();
  }
  return s;
}

function isJavaIntExpr(
  rawExpr: string,
  intVars: Set<string>,
  intArrayVars: Set<string>,
  floatVars: Set<string>
): boolean {
  const s = stripOuterParens(rawExpr);
  if (!s) return false;
  if (/\(\s*(?:double|float)\s*\)/.test(s) || s.includes('"')) return false;
  if (/^Math\.trunc\s*\([\s\S]*\)$/.test(s)) return true;
  if (/^[+-]?\d+[lL]?$/.test(s)) return true;
  if (/^[A-Za-z_]\w*$/.test(s)) return intVars.has(s) && !floatVars.has(s);
  const arrMatch = s.match(/^([A-Za-z_]\w*)\s*\[[\s\S]+\]$/);
  if (arrMatch) return intArrayVars.has(arrMatch[1]);

  // Scan atoms in a simple arithmetic expression
  let i = 0;
  let sawIntAtom = false;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch) || "+-*/%()".includes(ch)) {
      i++;
      continue;
    }
    if (/[0-9]/.test(ch) || ch === ".") {
      let j = i;
      while (j < s.length && /[0-9._a-zA-Z]/.test(s[j])) j++;
      const numTok = s.slice(i, j);
      if (/[.fFdDeE]/.test(numTok)) return false;
      sawIntAtom = true;
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < s.length && /[A-Za-z0-9_.]/.test(s[j])) j++;
      const id = s.slice(i, j);
      if (id === "Math.trunc" && s[j] === "(") {
        let depth = 1;
        j++;
        while (j < s.length && depth > 0) {
          if (s[j] === "(") depth++;
          else if (s[j] === ")") depth--;
          j++;
        }
        sawIntAtom = true;
        i = j;
        continue;
      }
      if (s[j] === "[") {
        let depth = 1;
        j++;
        while (j < s.length && depth > 0) {
          if (s[j] === "[") depth++;
          else if (s[j] === "]") depth--;
          j++;
        }
        if (!intArrayVars.has(id)) return false;
        sawIntAtom = true;
        i = j;
        continue;
      }
      if (floatVars.has(id) || !intVars.has(id)) return false;
      sawIntAtom = true;
      i = j;
      continue;
    }
    return false;
  }
  return sawIntAtom;
}

function extractLeftJavaOperand(src: string, endExclusive: number): { start: number; text: string } {
  let i = endExclusive - 1;
  while (i >= 0 && /\s/.test(src[i])) i--;
  if (i < 0) return { start: endExclusive, text: "" };
  const end = i + 1;

  if (src[i] === ")" || src[i] === "]") {
    const close = src[i];
    const open = close === ")" ? "(" : "[";
    let depth = 1;
    i--;
    while (i >= 0 && depth > 0) {
      if (src[i] === close) depth++;
      else if (src[i] === open) depth--;
      i--;
    }
    // Include preceding identifier for arr[i] or Math.trunc(...)
    while (i >= 0 && /\s/.test(src[i])) {
      if (close === ")" && src[i - 1] !== ")" && /[A-Za-z0-9_.]/.test(src[i - 1] ?? "")) i--;
      else break;
    }
    if (i >= 0 && /[A-Za-z0-9_.]/.test(src[i])) {
      while (i >= 0 && /[A-Za-z0-9_.]/.test(src[i])) i--;
    }
    const start = i + 1;
    return { start, text: src.slice(start, end) };
  }

  while (i >= 0 && /[A-Za-z0-9_.]/.test(src[i])) i--;
  const start = i + 1;
  return { start, text: src.slice(start, end) };
}

function extractRightJavaOperand(src: string, startIdx: number): { end: number; text: string } {
  let i = startIdx;
  while (i < src.length && /\s/.test(src[i])) i++;
  const start = i;
  if (src[i] === "+" || src[i] === "-") {
    i++;
    while (i < src.length && /\s/.test(src[i])) i++;
  }
  if (i >= src.length) return { end: startIdx, text: "" };
  if (src[i] === "(") {
    let depth = 1;
    i++;
    while (i < src.length && depth > 0) {
      if (src[i] === "(") depth++;
      else if (src[i] === ")") depth--;
      i++;
    }
    return { end: i, text: src.slice(start, i) };
  }
  while (i < src.length && /[A-Za-z0-9_.]/.test(src[i])) i++;
  if (src[i] === "(") {
    let depth = 1;
    i++;
    while (i < src.length && depth > 0) {
      if (src[i] === "(") depth++;
      else if (src[i] === ")") depth--;
      i++;
    }
  } else if (src[i] === "[") {
    let depth = 1;
    i++;
    while (i < src.length && depth > 0) {
      if (src[i] === "[") depth++;
      else if (src[i] === "]") depth--;
      i++;
    }
  }
  return { end: i, text: src.slice(start, i) };
}

function rewriteJavaIntDivision(
  line: string,
  intVars: Set<string>,
  intArrayVars: Set<string>,
  floatVars: Set<string>
): string {
  // Handle compound integer division `intVar /= rhs`
  const divAssign = line.match(/^(\s*)([A-Za-z_]\w*)\s*\/=\s*([^;]+);(.*)$/);
  if (
    divAssign &&
    intVars.has(divAssign[2]) &&
    isJavaIntExpr(divAssign[3], intVars, intArrayVars, floatVars)
  ) {
    return `${divAssign[1]}${divAssign[2]} = Math.trunc((${divAssign[2]}) / (${divAssign[3].trim()}));${divAssign[4]}`;
  }

  let out = "";
  let i = 0;
  while (i < line.length) {
    const ch = line[i];
    if (ch === "/" && line[i + 1] === "/") {
      out += line.slice(i);
      break;
    }
    if (ch === "/" && line[i + 1] === "*") {
      const end = line.indexOf("*/", i + 2);
      if (end === -1) {
        out += line.slice(i);
        break;
      }
      out += line.slice(i, end + 2);
      i = end + 2;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const q = ch;
      let j = i + 1;
      while (j < line.length) {
        if (line[j] === "\\" && j + 1 < line.length) {
          j += 2;
          continue;
        }
        if (line[j] === q) {
          j++;
          break;
        }
        j++;
      }
      out += line.slice(i, j);
      i = j;
      continue;
    }
    if (ch === "/" && line[i + 1] !== "=") {
      const left = extractLeftJavaOperand(out, out.length);
      const right = extractRightJavaOperand(line, i + 1);
      const beforeLeft = out.slice(0, left.start).trimEnd();
      const leftHasFloatCast = /\(\s*(?:double|float)\s*\)$/.test(beforeLeft);
      if (
        !leftHasFloatCast &&
        isJavaIntExpr(left.text, intVars, intArrayVars, floatVars) &&
        isJavaIntExpr(right.text, intVars, intArrayVars, floatVars)
      ) {
        out = `${out.slice(0, left.start)}Math.trunc((${left.text.trim()}) / (${right.text.trim()}))`;
        i = right.end;
        continue;
      }
    }
    out += ch;
    i++;
  }
  return out;
}

function stripJavaFloatCastsOutsideStrings(line: string): string {
  let out = "";
  let i = 0;
  while (i < line.length) {
    const ch = line[i];
    if (ch === "/" && line[i + 1] === "/") {
      out += line.slice(i);
      break;
    }
    if (ch === '"' || ch === "'") {
      const q = ch;
      let j = i + 1;
      while (j < line.length) {
        if (line[j] === "\\" && j + 1 < line.length) {
          j += 2;
          continue;
        }
        if (line[j] === q) {
          j++;
          break;
        }
        j++;
      }
      out += line.slice(i, j);
      i = j;
      continue;
    }
    const rest = line.slice(i);
    const castMatch = rest.match(/^\(\s*(?:double|float)\s*\)\s*/);
    if (castMatch) {
      i += castMatch[0].length;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

function collectJavaDeclaredTypes(
  line: string,
  intVars: Set<string>,
  intArrayVars: Set<string>,
  floatVars: Set<string>
): void {
  for (const m of line.matchAll(/\b(?:int|long)\[\]\s+([A-Za-z_]\w*)/g)) {
    intArrayVars.add(m[1]);
  }
  for (const m of line.matchAll(/\b(?:int|long)\s+([^;(){]+?)(?=[;):]|$)/g)) {
    for (const part of m[1].split(",")) {
      const name = part.split("=")[0].trim();
      if (/^[A-Za-z_]\w*$/.test(name)) intVars.add(name);
    }
  }
  for (const m of line.matchAll(/\b(?:double|float)\s+([^;(){]+?)(?=[;):]|$)/g)) {
    for (const part of m[1].split(",")) {
      const name = part.split("=")[0].trim();
      if (/^[A-Za-z_]\w*$/.test(name)) floatVars.add(name);
    }
  }
}

function traceJava(code: string): StepTraceResult {
  const normalized = code.replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");
  if (!normalized.trim()) {
    return { supported: false, reason: "Write some Java code first to trace.", steps: [] };
  }

  // Reject unsupported external/complex Java constructs cleanly
  if (
    /\b(?:extends|implements|interface|Socket|ServerSocket|FileInputStream|Thread|Runnable)\b/.test(
      normalized
    ) ||
    /^import\s+java\.(?:io|net|nio|sql)\b/m.test(normalized)
  ) {
    return {
      supported: false,
      reason:
        "Complex or external Java classes are not supported by the beginner step tracer. Use Run Code or Explain Lines instead.",
      steps: [],
    };
  }

  // Try genuine variable tracing for basic beginner Java inside main()
  const hasAdvancedCollections = /\b(?:HashMap|HashSet|Stack|ArrayDeque|PriorityQueue|ArrayList|Scanner)\b/.test(
    normalized
  );
  if (!hasAdvancedCollections && /\bpublic\s+static\s+void\s+main\b/.test(normalized)) {
    const mainIdx = lines.findIndex((l) => /\bpublic\s+static\s+void\s+main\b/.test(l));
    if (mainIdx !== -1) {
      // Translate simple beginner Java lines inside main() to line-aligned JS for deterministic variable stepping
      const braceState = { inBlockComment: false };
      let mainBraceDepth = countJavaBraces(lines[mainIdx], braceState);
      let seenMainOpen = mainBraceDepth > 0;
      const intVars = new Set<string>();
      const intArrayVars = new Set<string>();
      const floatVars = new Set<string>();
      const jsShadowLines: string[] = lines.map((line, idx) => {
        if (idx <= mainIdx || (seenMainOpen && mainBraceDepth <= 0)) return "";
        const delta = countJavaBraces(line, braceState);
        if (!seenMainOpen) {
          mainBraceDepth += delta;
          if (mainBraceDepth > 0) seenMainOpen = true;
          return "";
        }
        const t = line.trim();
        mainBraceDepth += delta;
        if (mainBraceDepth <= 0) {
          return "";
        }
        if (!t || t.startsWith("//")) return "";
        collectJavaDeclaredTypes(line, intVars, intArrayVars, floatVars);
        let converted = replaceJavaPrintCallsOutsideStrings(line)
          .replace(/\b(?:int|long|double|float)\[\]\s+([A-Za-z_]\w*)\s*=\s*\{([^}]*)\}/g, "let $1 = [$2]")
          .replace(/\bString\[\]\s+([A-Za-z_]\w*)\s*=\s*\{([^}]*)\}/g, "let $1 = [$2]")
          .replace(/\b(?:int|long|double|float|boolean|String)\s+([A-Za-z_]\w*)\s*=/g, "let $1 =")
          .replace(/\bfor\s*\(\s*(?:int|long|double|String)\s+([A-Za-z_]\w*)\s*:\s*([^)]+)\)/g, "for (let $1 of $2)");
        converted = rewriteJavaIntDivision(converted, intVars, intArrayVars, floatVars);
        converted = stripJavaFloatCastsOutsideStrings(converted);
        // Rewrite Java .equals(arg) -> strict equality (avoiding runtime TypeError in JS shadow trace)
        converted = converted.replace(
          /("(?:\\.|[^"\\])*"|[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)\s*\.equals\s*\(([^()]*)\)/g,
          "($1 === $2)"
        );
        return converted;
      });
      // Remove unmatched final class closing brace if balanced
      const res = traceJavaScript(jsShadowLines.join("\n"), { javaPrintMode: true });
      if (res.supported && res.steps.length > 0) {
        return {
          supported: true,
          reason: res.reason,
          steps: res.steps.map((s) => ({
            ...s,
            codeLine: (lines[s.lineNumber - 1] ?? s.codeLine).trim(),
          })),
        };
      }
    }
  }

  // Clean explanatory trace frames for collection/method-based Java snippets
  const steps: StepTraceFrame[] = [];
  const state: Record<string, string> = {};
  const out: string[] = [];

  for (let i = 0; i < lines.length && steps.length < MAX_TRACE_STEPS; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed || trimmed === "{" || trimmed === "}" || trimmed.startsWith("//")) continue;
    const exp = explainCodeLine(trimmed, "java");

    const decl = trimmed.match(
      /^(?:int\[\]|String\[\]|int|long|double|boolean|String|Map<[^>]+>|Stack<[^>]+>|List<[^>]+>)\s+([A-Za-z_]\w*)\s*=\s*(.+?);?$/
    );
    if (decl) {
      state[decl[1]] = decl[2].replace(/;$/, "");
    } else if (/^System\.out\.println/.test(trimmed)) {
      const inner = trimmed.replace(/^System\.out\.println\s*\(/, "").replace(/\)\s*;?$/, "");
      out.push(`[println] ${inner}`);
    }

    steps.push({
      stepIndex: steps.length,
      lineNumber: i + 1,
      codeLine: trimmed,
      variables: { ...state },
      outputSoFar: [...out],
      note: exp.summary,
    });
  }

  if (steps.length === 0) {
    return { supported: false, reason: "No traceable Java statements found.", steps: [] };
  }
  return { supported: true, steps };
}

function sqlExecutionRank(trimmed: string): number {
  if (/^(?:WITH|EXPLAIN|CREATE|INSERT|UPDATE|DELETE)\b/i.test(trimmed)) return 0;
  if (/^FROM\b/i.test(trimmed)) return 1;
  if (/^(?:(?:INNER|LEFT|RIGHT|FULL|CROSS)(?:\s+OUTER)?\s+)?JOIN\b/i.test(trimmed)) return 2;
  if (/^WHERE\b/i.test(trimmed)) return 3;
  if (/^GROUP\s+BY\b/i.test(trimmed)) return 4;
  if (/^HAVING\b/i.test(trimmed)) return 5;
  if (/^SELECT\b/i.test(trimmed)) return 6;
  if (/^ORDER\s+BY\b/i.test(trimmed)) return 7;
  if (/^(?:LIMIT|OFFSET)\b/i.test(trimmed)) return 8;
  return 9;
}

function traceSql(code: string): StepTraceResult {
  const lines = code.replace(/\r\n/g, "\n").split("\n");
  const nonEmpty = lines
    .map((raw, idx) => ({ lineNumber: idx + 1, trimmed: raw.trim() }))
    .filter((l) => l.trimmed && !l.trimmed.startsWith("--"));

  if (nonEmpty.length === 0) {
    return { supported: false, reason: "Write a SQL query first to trace how it runs.", steps: [] };
  }

  const hasSqlKeyword = nonEmpty.some((l) =>
    /\b(SELECT|FROM|WHERE|JOIN|GROUP\s+BY|HAVING|ORDER\s+BY|LIMIT|CREATE\s+TABLE|CREATE\s+(?:UNIQUE\s+)?INDEX|INSERT\s+INTO|UPDATE|DELETE\s+FROM|WITH|EXPLAIN)\b/i.test(
      l.trimmed
    )
  );
  if (!hasSqlKeyword) {
    return {
      supported: false,
      reason: "Unrecognized SQL statement — start with SELECT, INSERT, UPDATE, CREATE TABLE, or WITH.",
      steps: [],
    };
  }

  const hasNestedSubquery =
    /\(\s*SELECT\b/i.test(nonEmpty.map((l) => l.trimmed).join(" ")) ||
    nonEmpty.some((l) => l.trimmed.includes("(") && !l.trimmed.includes(")"));
  const isSelectQuery =
    !hasNestedSubquery &&
    nonEmpty.some((l) => /^SELECT\b/i.test(l.trimmed)) &&
    nonEmpty.some((l) =>
      /^(?:FROM|(?:INNER|LEFT|RIGHT|FULL|CROSS)(?:\s+OUTER)?\s+JOIN|JOIN|WHERE|GROUP\s+BY|HAVING|ORDER\s+BY|LIMIT)\b/i.test(
        l.trimmed
      )
    );
  const ordered = isSelectQuery
    ? [...nonEmpty].sort(
        (a, b) => sqlExecutionRank(a.trimmed) - sqlExecutionRank(b.trimmed) || a.lineNumber - b.lineNumber
      )
    : nonEmpty;

  const clauseEnd =
    "(?:\\s+(?:(?:INNER|LEFT|RIGHT|FULL|CROSS)(?:\\s+OUTER)?\\s+)?JOIN\\b|\\s+WHERE\\b|\\s+GROUP\\s+BY\\b|\\s+HAVING\\b|\\s+ORDER\\s+BY\\b|\\s+LIMIT\\b|\\s+OFFSET\\b|\\s+UNION\\b|\\s+EXCEPT\\b|\\s+INTERSECT\\b|\\s+WINDOW\\b|;|$)";
  const notAliasKw =
    "(?!WHERE\\b|INNER\\b|LEFT\\b|RIGHT\\b|FULL\\b|CROSS\\b|JOIN\\b|ON\\b|GROUP\\b|HAVING\\b|ORDER\\b|LIMIT\\b|OFFSET\\b|UNION\\b|SET\\b|VALUES\\b)";
  const fromRegex = new RegExp(`\\bFROM\\s+([A-Za-z_][\\w.]*(?:\\s+(?:AS\\s+)?${notAliasKw}[A-Za-z_]\\w*)?)`, "i");
  const joinRegex = new RegExp(`\\bJOIN\\s+([A-Za-z_][\\w.]*(?:\\s+(?:AS\\s+)?${notAliasKw}[A-Za-z_]\\w*)?)`, "i");
  const whereRegex = new RegExp(`\\bWHERE\\s+(.+?)${clauseEnd}`, "i");
  const groupRegex = new RegExp(`\\bGROUP\\s+BY\\s+(.+?)${clauseEnd}`, "i");
  const havingRegex = new RegExp(`\\bHAVING\\s+(.+?)${clauseEnd}`, "i");
  const orderRegex = new RegExp(`\\bORDER\\s+BY\\s+(.+?)${clauseEnd}`, "i");
  const limitRegex = new RegExp(`\\bLIMIT\\s+(.+?)${clauseEnd}`, "i");
  const selectRegex = new RegExp(`\\bSELECT\\s+(.+?)(?:\\s+FROM\\b|;|$)`, "i");

  const steps: StepTraceFrame[] = [];
  const tableState: Record<string, string> = {};
  const outputSoFar: string[] = [];

  for (const item of ordered) {
    if (steps.length >= MAX_TRACE_STEPS) break;
    const t = item.trimmed;
    const exp = explainCodeLine(t, "sql");

    const fromMatch = t.match(fromRegex);
    if (fromMatch) tableState.source_table = fromMatch[1];

    const joinMatch = t.match(joinRegex);
    if (joinMatch) tableState.joined_with = joinMatch[1];

    const whereMatch = t.match(whereRegex);
    if (whereMatch) tableState.active_filter = whereMatch[1].trim();

    const groupMatch = t.match(groupRegex);
    if (groupMatch) tableState.grouped_by = groupMatch[1].trim();

    const havingMatch = t.match(havingRegex);
    if (havingMatch) tableState.having_filter = havingMatch[1].trim();

    const orderMatch = t.match(orderRegex);
    if (orderMatch) tableState.sorted_by = orderMatch[1].trim();

    const limitMatch = t.match(limitRegex);
    if (limitMatch) tableState.row_limit = limitMatch[1].trim();

    const selectMatch = t.match(selectRegex);
    if (selectMatch) tableState.selected_columns = selectMatch[1].trim();

    const createTbl = t.match(/^CREATE\s+TABLE(?:\s+IF\s+NOT\s+EXISTS)?\s+([A-Za-z_][\w.]*)/i);
    if (createTbl) tableState.created_table = createTbl[1];

    const createIdx = t.match(/^CREATE\s+(?:UNIQUE\s+)?INDEX\s+([A-Za-z_]\w*)\s+ON\s+([A-Za-z_][\w.]*)/i);
    if (createIdx) tableState.indexed_table = `${createIdx[2]} (${createIdx[1]})`;

    outputSoFar.push(`Step ${steps.length + 1} (${exp.roleTag}): ${t}`);

    steps.push({
      stepIndex: steps.length,
      lineNumber: item.lineNumber,
      codeLine: t,
      variables: { ...tableState },
      outputSoFar: [...outputSoFar],
      note: exp.summary,
    });
  }

  return { supported: true, steps };
}

/* ============================================================================
 * PUBLIC ENTRYPOINT
 * ========================================================================== */

export function buildStepTrace(
  code: string,
  language: StepDebugLanguage
): StepTraceResult {
  const safeCode = code ?? "";
  if (language === "python") return tracePython(safeCode);
  if (language === "javascript") return traceJavaScript(safeCode);
  if (language === "java") return traceJava(safeCode);
  if (language === "sql") return traceSql(safeCode);

  if (language === "html") {
    return {
      supported: false,
      reason:
        "HTML/CSS renders visually rather than running step-by-step. Use Explain Lines to inspect each tag or Live Preview to check mobile vs desktop layout.",
      steps: [],
    };
  }

  return {
    supported: false,
    reason: `Step-by-step live tracing is currently available for Python, JavaScript, Java, and SQL (not ${language.toUpperCase()}). Use Explain Lines for a line-by-line explanation.`,
    steps: [],
  };
}
