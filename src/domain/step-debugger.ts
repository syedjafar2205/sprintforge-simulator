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
  params: Array<{ name: string; defaultExpr?: string }>;
  body: PyStmt[];
  closure: PyScope;
}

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
  return a === b;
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

function evalPyExpr(expr: string, ctx: PyExecCtx): PyValue {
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
        const colonIdx = inner.indexOf(":");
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
    const val = parseOr();
    if (peek()?.type === "id" && peek()?.value === "if") {
      consume(); // if
      const cond = parseOr();
      if (!(peek()?.type === "id" && peek()?.value === "else")) {
        throw new Error("Expected 'else' in conditional expression.");
      }
      consume(); // else
      const alt = parseTernary();
      return pyTruthiness(cond) ? val : alt;
    }
    return val;
  }

  function parseOr(): PyValue {
    let left = parseAnd();
    while (peek()?.type === "id" && peek()?.value === "or") {
      consume();
      if (pyTruthiness(left)) {
        // Short-circuit: consume RHS tokens without evaluating side-effects if simple, or parse & discard?
        // Actually parsing and evaluating right side only when false is proper Python semantics;
        // skipping tokens accurately needs parsing without eval. Let's support clean short-circuit via parseAnd only when needed:
        // Wait: to advance `pos` past RHS safely, evaluate or skip: for pure beginner expressions, skip balanced tokens at `or` precedence:
        skipUntilLowerOrEnd(["or"]);
        return left;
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
        skipUntilLowerOrEnd(["or", "and"]);
        return left;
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
          found = right.entries.some(([k]) => k === String(left));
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
        } else if (Array.isArray(left) && typeof right === "number") {
          const out: PyValue[] = [];
          for (let k = 0; k < Math.floor(right); k++) out.push(...left);
          left = out;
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

  return parseTernary();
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
    const x = Number(args[0] ?? 0);
    if (method === "sqrt") return Math.sqrt(x);
    if (method === "floor") return Math.floor(x);
    if (method === "ceil") return Math.ceil(x);
    if (method === "fabs") return Math.abs(x);
    if (method === "pow") return Math.pow(x, Number(args[1] ?? 1));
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
      base.sort((a, b) => (Number(a) < Number(b) ? -1 : Number(a) > Number(b) ? 1 : 0));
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
      return args.length > 0 ? base.split(String(args[0])) : base.trim().split(/\s+/);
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
    const out: number[] = [];
    for (let k = start; step > 0 ? k < stop : k > stop; k += step) {
      out.push(k);
      if (out.length > 500) break;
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
  if (name === "int") return Math.trunc(Number(args[0] ?? 0));
  if (name === "float") return Number(args[0] ?? 0);
  if (name === "str") return formatPyValue(args[0] ?? "", true);
  if (name === "bool") return pyTruthiness(args[0] ?? false);
  if (name === "list") return [...pyToIterable(args[0] ?? [])];
  if (name === "sorted") {
    const rev = Boolean(keyword.reverse);
    const copy = [...pyToIterable(args[0] ?? [])];
    copy.sort((a, b) => (Number(a) < Number(b) ? -1 : Number(a) > Number(b) ? 1 : 0));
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
    } else if (p.defaultExpr !== undefined) {
      fnScope.vars.set(p.name, evalPyExpr(p.defaultExpr, ctx));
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
  | { kind: "import"; line: number; raw: string; module: string }
  | { kind: "def"; line: number; raw: string; name: string; params: Array<{ name: string; defaultExpr?: string }>; body: PyStmt[] }
  | { kind: "if"; line: number; raw: string; branches: Array<{ line: number; raw: string; cond: string | null; body: PyStmt[] }> }
  | { kind: "for"; line: number; raw: string; targets: string[]; iterExpr: string; body: PyStmt[] }
  | { kind: "while"; line: number; raw: string; cond: string; body: PyStmt[] }
  | { kind: "return"; line: number; raw: string; expr: string | null }
  | { kind: "break"; line: number; raw: string }
  | { kind: "continue"; line: number; raw: string }
  | { kind: "pass"; line: number; raw: string }
  | { kind: "aug"; line: number; raw: string; target: string; op: string; expr: string }
  | { kind: "assign"; line: number; raw: string; targets: string[]; expr: string }
  | { kind: "subAssign"; line: number; raw: string; objExpr: string; keyExpr: string; expr: string }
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
    const m = trimmed.match(/^(?:from\s+([A-Za-z0-9_.]+)\s+import|import\s+([A-Za-z0-9_.]+))/);
    return { kind: "import", line: lineNumber, raw: trimmed, module: m?.[1] || m?.[2] || "" };
  }
  const aug = trimmed.match(/^([A-Za-z_]\w*)\s*(\+=|-=|\*=|\/=|\/\/=|%=)\s*(.+)$/);
  if (aug) {
    return { kind: "aug", line: lineNumber, raw: trimmed, target: aug[1], op: aug[2], expr: aug[3].trim() };
  }
  const subAssign = trimmed.match(/^([A-Za-z_]\w*)\[(.+?)\]\s*=\s*(?!=)(.+)$/);
  if (subAssign) {
    return {
      kind: "subAssign",
      line: lineNumber,
      raw: trimmed,
      objExpr: subAssign[1],
      keyExpr: subAssign[2].trim(),
      expr: subAssign[3].trim(),
    };
  }
  // Standard assignment: x = expr or a, b = expr (outside quotes/brackets)
  let depth = 0;
  let quote: string | null = null;
  let assignEqIdx = -1;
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
      assignEqIdx = i;
      break;
    }
  }
  if (assignEqIdx !== -1) {
    const lhs = trimmed.slice(0, assignEqIdx).trim();
    const rhs = trimmed.slice(assignEqIdx + 1).trim();
    // Strip optional Python variable type annotation `x: int = 5`
    const cleanLhs = lhs.includes(":") ? lhs.slice(0, lhs.indexOf(":")).trim() : lhs;
    const targets = splitTopLevelCommas(cleanLhs);
    if (targets.length > 0 && targets.every((t) => /^[A-Za-z_]\w*$/.test(t))) {
      return { kind: "assign", line: lineNumber, raw: trimmed, targets, expr: rhs };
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
      if (stmt.module === "math") ctx.mathImported = true;
      recordPyStep(ctx, stmt.line, stmt.raw, `Imported module '${stmt.module}'.`);
      continue;
    }
    if (stmt.kind === "def") {
      const fn: PyFunction = {
        __pyFunc: true,
        name: stmt.name,
        params: stmt.params,
        body: stmt.body,
        closure: ctx.scope,
      };
      ctx.scope.vars.set(stmt.name, fn);
      recordPyStep(ctx, stmt.line, stmt.raw, `Defined function '${stmt.name}'.`);
      continue;
    }
    if (stmt.kind === "return") {
      const val = stmt.expr ? evalPyExpr(stmt.expr, ctx) : null;
      recordPyStep(ctx, stmt.line, stmt.raw, `Returns ${formatPyValue(val, false)}.`);
      return { kind: "return", value: val };
    }
    if (stmt.kind === "assign") {
      const val = evalPyExpr(stmt.expr, ctx);
      assignPyTargets(stmt.targets, val, ctx.scope);
      recordPyStep(
        ctx,
        stmt.line,
        stmt.raw,
        `Set ${stmt.targets.join(", ")} = ${formatPyValue(val, false)}.`
      );
      continue;
    }
    if (stmt.kind === "subAssign") {
      const looked = pyScopeLookup(ctx.scope, stmt.objExpr);
      if (!looked.found) throw new Error(`NameError: '${stmt.objExpr}' is not defined`);
      const key = evalPyExpr(stmt.keyExpr, ctx);
      const val = evalPyExpr(stmt.expr, ctx);
      if (Array.isArray(looked.value)) {
        looked.value[Number(key)] = val;
      } else if (isPyDict(looked.value)) {
        const keyStr = typeof key === "string" ? key : formatPyValue(key, true);
        const existing = looked.value.entries.findIndex(([k]) => k === keyStr);
        if (existing !== -1) looked.value.entries[existing] = [keyStr, val];
        else looked.value.entries.push([keyStr, val]);
      } else {
        throw new Error(`Object '${stmt.objExpr}' does not support item assignment.`);
      }
      recordPyStep(
        ctx,
        stmt.line,
        stmt.raw,
        `Updated ${stmt.objExpr}[${formatPyValue(key, false)}] = ${formatPyValue(val, false)}.`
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
      else if (stmt.op === "*=") next = Number(next) * Number(rhs);
      else if (stmt.op === "/=") next = Number(next) / Number(rhs);
      else if (stmt.op === "//=") next = Math.floor(Number(next) / Number(rhs));
      else if (stmt.op === "%=") next = Number(next) % Number(rhs);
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
      const items = pyToIterable(evalPyExpr(stmt.iterExpr, ctx));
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
      const stripped = params
        .split(",")
        .map((p) => {
          const colon = p.indexOf(":");
          if (colon === -1) return p;
          const eq = p.indexOf("=");
          if (eq !== -1 && eq > colon) {
            return `${p.slice(0, colon).replace(/\?\s*$/, "")} ${p.slice(eq)}`;
          }
          return p.slice(0, colon).replace(/\?\s*$/, "");
        })
        .join(",");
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
      const next = tokens[i + 1];
      if (next.type === "id" && !skip.has(next.value) && !BANNED_JS_IDENTIFIERS.has(next.value)) {
        vars.add(next.value);
      } else if (next.type === "punc" && (next.value === "{" || next.value === "[")) {
        const close = next.value === "{" ? "}" : "]";
        let k = i + 2;
        while (k < tokens.length && tokens[k].value !== close) {
          if (tokens[k].type === "id" && !skip.has(tokens[k].value) && !BANNED_JS_IDENTIFIERS.has(tokens[k].value)) {
            vars.add(tokens[k].value);
          }
          k++;
        }
      }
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
      if (needSpace || opSpace) out += " ";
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

function traceJavaScript(code: string): StepTraceResult {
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

  const __fmt = (val: unknown) => formatTraceValue(val);
  const __trace = (lineNumber: number, variables: Record<string, string>, note: string) => {
    if (steps.length >= MAX_TRACE_STEPS) throw new TraceStepCapError();
    steps.push({
      stepIndex: steps.length,
      lineNumber,
      codeLine: (rawLines[lineNumber - 1] ?? "").trim(),
      variables,
      outputSoFar: [...outputs],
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
    log: (...args: unknown[]) => outputs.push(args.map(formatConsoleArg).join(" ")),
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
      let mainBraceDepth = 1;
      const jsShadowLines: string[] = lines.map((line, idx) => {
        if (idx <= mainIdx || mainBraceDepth <= 0) return "";
        const t = line.trim();
        if (!t || t.startsWith("//")) return "";
        let converted = line
          .replace(/\bSystem\.out\.println\s*\(/g, "console.log(")
          .replace(/\bSystem\.out\.print\s*\(/g, "console.log(")
          .replace(/\b(?:int|long|double|float)\[\]\s+([A-Za-z_]\w*)\s*=\s*\{([^}]*)\}/g, "let $1 = [$2]")
          .replace(/\bString\[\]\s+([A-Za-z_]\w*)\s*=\s*\{([^}]*)\}/g, "let $1 = [$2]")
          .replace(/\b(?:int|long|double|float|boolean|String)\s+([A-Za-z_]\w*)\s*=/g, "let $1 =")
          .replace(/\bfor\s*\(\s*(?:int|long|double|String)\s+([A-Za-z_]\w*)\s*:\s*([^)]+)\)/g, "for (let $1 of $2)");

        for (const ch of converted) {
          if (ch === "{") mainBraceDepth++;
          else if (ch === "}") mainBraceDepth--;
        }
        if (mainBraceDepth <= 0) {
          return "";
        }
        return converted;
      });
      // Remove unmatched final class closing brace if balanced
      const res = traceJavaScript(jsShadowLines.join("\n"));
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

function traceSql(code: string): StepTraceResult {
  const lines = code.replace(/\r\n/g, "\n").split("\n");
  const nonEmpty = lines
    .map((raw, idx) => ({ lineNumber: idx + 1, trimmed: raw.trim() }))
    .filter((l) => l.trimmed && !l.trimmed.startsWith("--"));

  if (nonEmpty.length === 0) {
    return { supported: false, reason: "Write a SQL query first to trace how it runs.", steps: [] };
  }

  const hasSqlKeyword = nonEmpty.some((l) =>
    /\b(SELECT|FROM|WHERE|JOIN|GROUP\s+BY|ORDER\s+BY|CREATE\s+TABLE|CREATE\s+(?:UNIQUE\s+)?INDEX|INSERT\s+INTO|UPDATE|DELETE\s+FROM|WITH|EXPLAIN)\b/i.test(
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

  const steps: StepTraceFrame[] = [];
  const tableState: Record<string, string> = {};
  const outputSoFar: string[] = [];

  for (const item of nonEmpty) {
    if (steps.length >= MAX_TRACE_STEPS) break;
    const t = item.trimmed;
    const exp = explainCodeLine(t, "sql");

    const fromMatch = t.match(/\bFROM\s+([A-Za-z_][\w.]*(?:\s+(?:AS\s+)?[A-Za-z_]\w*)?)/i);
    if (fromMatch) tableState.source_table = fromMatch[1];

    const joinMatch = t.match(/\bJOIN\s+([A-Za-z_][\w.]*(?:\s+(?:AS\s+)?[A-Za-z_]\w*)?)/i);
    if (joinMatch) tableState.joined_with = joinMatch[1];

    const whereMatch = t.match(/\bWHERE\s+(.+?)(?:;|$)/i);
    if (whereMatch) tableState.active_filter = whereMatch[1].trim();

    const groupMatch = t.match(/\bGROUP\s+BY\s+(.+?)(?:;|$)/i);
    if (groupMatch) tableState.grouped_by = groupMatch[1].trim();

    const orderMatch = t.match(/\bORDER\s+BY\s+(.+?)(?:;|$)/i);
    if (orderMatch) tableState.sorted_by = orderMatch[1].trim();

    const selectMatch = t.match(/^SELECT\s+(.+?)(?:\s+FROM\b|;|$)/i);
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
