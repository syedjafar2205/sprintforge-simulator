const FORBIDDEN_IDENTIFIERS = new Set([
  "process",
  "require",
  "globalThis",
  "Function",
  "eval",
  "child_process",
]);

const BLOCKED_PROPS = new Set([
  "__proto__",
  "constructor",
  "prototype",
  "__defineGetter__",
  "__defineSetter__",
  "__lookupGetter__",
  "__lookupSetter__",
]);

const MAX_OPS = 10_000;
const MAX_DEPTH = 32;
const MAX_PARSE_DEPTH = 40;
const MAX_ARRAY_LEN = 2_000;
const MAX_STRING_LEN = 65_536;
const MAX_REGEX_LEN = 200;
const MAX_CLONE_NODES = 2_000;

function assertSafeStringLength(value: string): string {
  if (value.length > MAX_STRING_LEN) {
    throw new Error(`String length exceeds maximum safe workflow limit (${MAX_STRING_LEN} chars).`);
  }
  return value;
}

function assertSafeRegexPattern(pattern: string): void {
  if (pattern.length > MAX_REGEX_LEN) {
    throw new Error("Regular expression exceeds maximum safe length.");
  }
  if (/\\[1-9]/.test(pattern)) {
    throw new Error("Unsafe regular expression: backreferences are not permitted.");
  }
  if (/([+*]|\{\d+,?\d*\})\s*[+*]/.test(pattern)) {
    throw new Error("Unsafe regular expression: nested quantifiers are not permitted.");
  }
  if (/\([^)]*[+*][^)]*\)[+*?{]/.test(pattern)) {
    throw new Error("Unsafe regular expression: nested quantifiers in group are not permitted.");
  }
  let groupDepth = 0;
  const groupHasQuantifier: boolean[] = [];
  const groupHasAlternation: boolean[] = [];
  let inCharClass = false;
  for (let i = 0; i < pattern.length; i += 1) {
    const ch = pattern[i];
    if (ch === "\\") {
      i += 1;
      continue;
    }
    if (ch === "[") {
      inCharClass = true;
      continue;
    }
    if (ch === "]") {
      inCharClass = false;
      continue;
    }
    if (inCharClass) continue;
    if (ch === "(") {
      groupDepth += 1;
      groupHasQuantifier.push(false);
      groupHasAlternation.push(false);
    } else if (ch === "|") {
      if (groupHasAlternation.length > 0) {
        groupHasAlternation[groupHasAlternation.length - 1] = true;
      }
    } else if (ch === ")") {
      if (groupDepth > 0) {
        const hadQuant = groupHasQuantifier.pop() ?? false;
        const hadAlt = groupHasAlternation.pop() ?? false;
        groupDepth -= 1;
        const nextCh = pattern[i + 1];
        const isQuantified = nextCh === "+" || nextCh === "*" || nextCh === "{";
        if (hadQuant && isQuantified) {
          throw new Error("Unsafe regular expression: nested quantifiers in group are not permitted.");
        }
        if (hadAlt && isQuantified) {
          throw new Error("Unsafe regular expression: quantified alternation group is not permitted.");
        }
        if ((hadQuant || isQuantified) && groupHasQuantifier.length > 0) {
          groupHasQuantifier[groupHasQuantifier.length - 1] = true;
        }
      }
    } else if (ch === "+" || ch === "*" || ch === "{") {
      if (groupHasQuantifier.length > 0) {
        groupHasQuantifier[groupHasQuantifier.length - 1] = true;
      }
    }
  }
}

function deepCloneSafe<T>(val: T): T {
  if (val === undefined || val === null) return val;
  let visited = 0;
  const stack = new Set<object>();

  const clone = (node: unknown, depth: number): unknown => {
    visited += 1;
    if (visited > MAX_CLONE_NODES) {
      throw new Error(`Workflow script data exceeds maximum safe size (${MAX_CLONE_NODES} nodes).`);
    }
    if (depth > MAX_DEPTH) {
      throw new Error("Workflow script data exceeds maximum nesting depth.");
    }
    if (node === null || node === undefined) return node;
    if (typeof node === "string") {
      return assertSafeStringLength(node);
    }
    if (typeof node === "number") {
      return Number.isFinite(node) ? node : null;
    }
    if (typeof node === "boolean") return node;
    if (typeof node === "function" || isSafeCallable(node)) return undefined;
    if (node instanceof Date) {
      return Number.isNaN(node.getTime()) ? null : node.toISOString();
    }
    if (typeof node !== "object") return undefined;

    if (stack.has(node)) {
      throw new Error("Circular reference detected in workflow script data.");
    }
    stack.add(node);
    try {
      if (Array.isArray(node)) {
        const out: unknown[] = [];
        for (let i = 0; i < node.length; i += 1) {
          const clonedEl = clone(node[i], depth + 1);
          out.push(clonedEl === undefined ? null : clonedEl);
        }
        return out;
      }
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
        if (BLOCKED_PROPS.has(k)) continue;
        const clonedVal = clone(v, depth + 1);
        if (clonedVal !== undefined) {
          out[k] = clonedVal;
        }
      }
      return out;
    } finally {
      stack.delete(node);
    }
  };

  return clone(val, 0) as T;
}

// ---------------------------------------------------------------------------
// Lexer
// ---------------------------------------------------------------------------

type TokType =
  | "number"
  | "string"
  | "template"
  | "regex"
  | "ident"
  | "punct"
  | "eof";

interface Token {
  type: TokType;
  value: string;
  flags?: string;
}

const REGEX_PRECEDING_PUNCTS = new Set([
  "(",
  ",",
  "=",
  ":",
  "[",
  "!",
  "?",
  "&&",
  "||",
  "??",
  ";",
  "{",
  "=>",
]);

const REGEX_PRECEDING_KEYWORDS = new Set(["return", "typeof"]);

function tokenize(src: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const len = src.length;

  const canStartRegex = (): boolean => {
    const prev = tokens[tokens.length - 1];
    if (!prev) return true;
    if (prev.type === "punct") return REGEX_PRECEDING_PUNCTS.has(prev.value);
    if (prev.type === "ident") return REGEX_PRECEDING_KEYWORDS.has(prev.value);
    return false;
  };

  while (i < len) {
    const ch = src[i];

    // Whitespace
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    // Line comment
    if (ch === "/" && src[i + 1] === "/") {
      i += 2;
      while (i < len && src[i] !== "\n") i += 1;
      continue;
    }

    // Block comment
    if (ch === "/" && src[i + 1] === "*") {
      i += 2;
      while (i < len && !(src[i] === "*" && src[i + 1] === "/")) i += 1;
      i += 2;
      continue;
    }

    // Regex literal
    if (ch === "/" && canStartRegex()) {
      i += 1;
      let pattern = "";
      let inClass = false;
      let closed = false;
      while (i < len) {
        const c = src[i];
        if (c === "\\") {
          if (i + 1 >= len) throw new Error("Unterminated regular expression.");
          pattern += c + src[i + 1];
          i += 2;
          continue;
        }
        if (c === "[") inClass = true;
        else if (c === "]") inClass = false;
        else if (c === "/" && !inClass) {
          closed = true;
          i += 1;
          break;
        }
        pattern += c;
        i += 1;
      }
      if (!closed) {
        throw new Error("Unterminated regular expression.");
      }
      let flags = "";
      while (i < len && /[a-z]/i.test(src[i])) {
        flags += src[i];
        i += 1;
      }
      assertSafeRegexPattern(pattern);
      if (/[^gimsu]/.test(flags)) {
        throw new Error(`Unsupported regex flags: ${flags}`);
      }
      tokens.push({ type: "regex", value: pattern, flags });
      continue;
    }

    // String literal ('...' or "...")
    if (ch === "'" || ch === '"') {
      const quote = ch;
      i += 1;
      let str = "";
      while (i < len && src[i] !== quote) {
        if (src[i] === "\\") {
          i += 1;
          if (i >= len) throw new Error("Unterminated string literal.");
          const esc = src[i];
          if (esc === "n") str += "\n";
          else if (esc === "r") str += "\r";
          else if (esc === "t") str += "\t";
          else if (esc === "\\") str += "\\";
          else if (esc === "'" || esc === '"') str += esc;
          else str += esc;
          i += 1;
        } else {
          str += src[i];
          i += 1;
        }
      }
      if (i >= len) throw new Error("Unterminated string literal.");
      i += 1;
      tokens.push({ type: "string", value: str });
      continue;
    }

    // Template literal (`...`)
    if (ch === "`") {
      i += 1;
      let raw = "";
      while (i < len && src[i] !== "`") {
        if (src[i] === "\\") {
          i += 1;
          if (i >= len) throw new Error("Unterminated template literal.");
          const esc = src[i];
          if (esc === "n") raw += "\n";
          else if (esc === "r") raw += "\r";
          else if (esc === "t") raw += "\t";
          else raw += esc;
          i += 1;
        } else {
          raw += src[i];
          i += 1;
        }
      }
      if (i >= len) throw new Error("Unterminated template literal.");
      i += 1;
      tokens.push({ type: "template", value: raw });
      continue;
    }

    // Number literal
    if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(src[i + 1] ?? ""))) {
      let num = "";
      let hasDot = false;
      while (i < len && (/[0-9]/.test(src[i]) || (!hasDot && src[i] === "."))) {
        if (src[i] === ".") hasDot = true;
        num += src[i];
        i += 1;
      }
      tokens.push({ type: "number", value: num });
      continue;
    }

    // Identifier / keyword
    if (/[a-zA-Z_$]/.test(ch)) {
      let id = "";
      while (i < len && /[a-zA-Z0-9_$]/.test(src[i])) {
        id += src[i];
        i += 1;
      }
      tokens.push({ type: "ident", value: id });
      continue;
    }

    // Multi-char punctuators
    const three = src.slice(i, i + 3);
    if (three === "===" || three === "!==" || three === "...") {
      tokens.push({ type: "punct", value: three });
      i += 3;
      continue;
    }

    const two = src.slice(i, i + 2);
    if (
      two === "==" ||
      two === "!=" ||
      two === "<=" ||
      two === ">=" ||
      two === "&&" ||
      two === "||" ||
      two === "??" ||
      two === "=>" ||
      two === "?."
    ) {
      tokens.push({ type: "punct", value: two });
      i += 2;
      continue;
    }

    // Single-char punctuators
    if ("+-*/%!<>=?:.,;(){}[]".includes(ch)) {
      tokens.push({ type: "punct", value: ch });
      i += 1;
      continue;
    }

    throw new Error(`Unexpected character in workflow script: "${ch}"`);
  }

  tokens.push({ type: "eof", value: "" });
  return tokens;
}

// ---------------------------------------------------------------------------
// AST Nodes
// ---------------------------------------------------------------------------

type Stmt =
  | { type: "VarDecl"; name: string; init: Expr }
  | { type: "Return"; arg: Expr | null }
  | { type: "If"; test: Expr; consequent: Stmt; alternate: Stmt | null }
  | { type: "Block"; body: Stmt[] }
  | { type: "ExprStmt"; expr: Expr };

type Expr =
  | { type: "Literal"; value: unknown }
  | { type: "Template"; raw: string }
  | { type: "Ident"; name: string }
  | { type: "Array"; elements: Array<{ spread: boolean; expr: Expr }> }
  | {
      type: "Object";
      properties: Array<
        | { spread: true; expr: Expr }
        | { spread: false; key: string; value: Expr }
      >;
    }
  | { type: "Unary"; op: string; arg: Expr }
  | { type: "Binary"; op: string; left: Expr; right: Expr }
  | { type: "Logical"; op: string; left: Expr; right: Expr }
  | { type: "Conditional"; test: Expr; consequent: Expr; alternate: Expr }
  | { type: "Assign"; name: string; value: Expr }
  | { type: "Member"; object: Expr; property: Expr; computed: boolean; optional: boolean }
  | { type: "Call"; callee: Expr; args: Expr[] }
  | { type: "New"; callee: string; args: Expr[] }
  | { type: "Arrow"; params: string[]; body: Expr | Stmt[] };

// ---------------------------------------------------------------------------
// Recursive-Descent Parser
// ---------------------------------------------------------------------------

class Parser {
  private pos = 0;
  private depth = 0;
  constructor(private readonly tokens: Token[]) {}

  private withDepth<T>(fn: () => T): T {
    this.depth += 1;
    if (this.depth > MAX_PARSE_DEPTH) {
      throw new Error(`Workflow script exceeds maximum syntax nesting depth (${MAX_PARSE_DEPTH}).`);
    }
    try {
      return fn();
    } finally {
      this.depth -= 1;
    }
  }

  private peek(offset = 0): Token {
    return this.tokens[this.pos + offset] ?? { type: "eof", value: "" };
  }

  private next(): Token {
    const t = this.peek();
    this.pos += 1;
    return t;
  }

  private matchPunct(val: string): boolean {
    const t = this.peek();
    if (t.type === "punct" && t.value === val) {
      this.pos += 1;
      return true;
    }
    return false;
  }

  private expectPunct(val: string): void {
    const t = this.next();
    if (t.type !== "punct" || t.value !== val) {
      throw new Error(`Expected "${val}" but found "${t.value || "EOF"}"`);
    }
  }

  parseProgram(): Stmt[] {
    const stmts: Stmt[] = [];
    while (this.peek().type !== "eof") {
      stmts.push(this.parseStmt());
    }
    return stmts;
  }

  private parseStmt(): Stmt {
    return this.withDepth(() => {
      const t = this.peek();
      if (t.type === "ident" && (t.value === "const" || t.value === "let" || t.value === "var")) {
        this.next();
        const id = this.next();
        if (id.type !== "ident") throw new Error(`Expected variable name, got "${id.value}"`);
        this.expectPunct("=");
        const init = this.parseExpr();
        this.matchPunct(";");
        return { type: "VarDecl", name: id.value, init };
      }
      if (t.type === "ident" && t.value === "return") {
        this.next();
        if (this.matchPunct(";") || this.peek().type === "eof" || (this.peek().type === "punct" && this.peek().value === "}")) {
          return { type: "Return", arg: null };
        }
        const arg = this.parseExpr();
        this.matchPunct(";");
        return { type: "Return", arg };
      }
      if (t.type === "ident" && t.value === "if") {
        this.next();
        this.expectPunct("(");
        const test = this.parseExpr();
        this.expectPunct(")");
        const consequent = this.parseStmt();
        let alternate: Stmt | null = null;
        if (this.peek().type === "ident" && this.peek().value === "else") {
          this.next();
          alternate = this.parseStmt();
        }
        return { type: "If", test, consequent, alternate };
      }
      if (t.type === "punct" && t.value === "{") {
        return this.parseBlock();
      }
      const expr = this.parseExpr();
      this.matchPunct(";");
      return { type: "ExprStmt", expr };
    });
  }

  private parseBlock(): { type: "Block"; body: Stmt[] } {
    this.expectPunct("{");
    const body: Stmt[] = [];
    while (!(this.peek().type === "punct" && this.peek().value === "}")) {
      if (this.peek().type === "eof") throw new Error("Unterminated block.");
      body.push(this.parseStmt());
    }
    this.expectPunct("}");
    return { type: "Block", body };
  }

  parseExpr(): Expr {
    return this.withDepth(() => {
      // Check single-param arrow: `ident => ...`
      if (this.peek().type === "ident" && this.peek(1).type === "punct" && this.peek(1).value === "=>") {
        const param = this.next().value;
        this.next(); // =>
        return this.parseArrowBody([param]);
      }

      // Check multi-param or zero-param arrow: `(a, b) => ...` or `() => ...`
      if (this.peek().type === "punct" && this.peek().value === "(") {
        const saved = this.pos;
        const params = this.tryParseArrowParams();
        if (params !== null) {
          return this.parseArrowBody(params);
        }
        this.pos = saved;
      }

      // Check simple assignment: `ident = expr`
      if (this.peek().type === "ident" && this.peek(1).type === "punct" && this.peek(1).value === "=") {
        const name = this.next().value;
        this.next(); // =
        const value = this.parseExpr();
        return { type: "Assign", name, value };
      }

      return this.parseConditional();
    });
  }

  private tryParseArrowParams(): string[] | null {
    if (!this.matchPunct("(")) return null;
    const params: string[] = [];
    if (!this.matchPunct(")")) {
      while (true) {
        const tok = this.peek();
        if (tok.type !== "ident") return null;
        params.push(this.next().value);
        if (this.matchPunct(")")) break;
        if (!this.matchPunct(",")) return null;
      }
    }
    if (!this.matchPunct("=>")) return null;
    return params;
  }

  private parseArrowBody(params: string[]): Expr {
    if (this.peek().type === "punct" && this.peek().value === "{") {
      const blk = this.parseBlock();
      return { type: "Arrow", params, body: blk.body };
    }
    return { type: "Arrow", params, body: this.parseExpr() };
  }

  private parseConditional(): Expr {
    const test = this.parseNullish();
    if (this.matchPunct("?")) {
      const consequent = this.parseExpr();
      this.expectPunct(":");
      const alternate = this.parseExpr();
      return { type: "Conditional", test, consequent, alternate };
    }
    return test;
  }

  private parseNullish(): Expr {
    let left = this.parseOr();
    while (this.matchPunct("??")) {
      left = { type: "Logical", op: "??", left, right: this.parseOr() };
    }
    return left;
  }

  private parseOr(): Expr {
    let left = this.parseAnd();
    while (this.matchPunct("||")) {
      left = { type: "Logical", op: "||", left, right: this.parseAnd() };
    }
    return left;
  }

  private parseAnd(): Expr {
    let left = this.parseEquality();
    while (this.matchPunct("&&")) {
      left = { type: "Logical", op: "&&", left, right: this.parseEquality() };
    }
    return left;
  }

  private parseEquality(): Expr {
    let left = this.parseRelational();
    while (
      this.peek().type === "punct" &&
      (this.peek().value === "===" ||
        this.peek().value === "!==" ||
        this.peek().value === "==" ||
        this.peek().value === "!=")
    ) {
      const op = this.next().value;
      left = { type: "Binary", op, left, right: this.parseRelational() };
    }
    return left;
  }

  private parseRelational(): Expr {
    let left = this.parseAdditive();
    while (
      this.peek().type === "punct" &&
      (this.peek().value === "<" ||
        this.peek().value === "<=" ||
        this.peek().value === ">" ||
        this.peek().value === ">=")
    ) {
      const op = this.next().value;
      left = { type: "Binary", op, left, right: this.parseAdditive() };
    }
    return left;
  }

  private parseAdditive(): Expr {
    let left = this.parseMultiplicative();
    while (this.peek().type === "punct" && (this.peek().value === "+" || this.peek().value === "-")) {
      const op = this.next().value;
      left = { type: "Binary", op, left, right: this.parseMultiplicative() };
    }
    return left;
  }

  private parseMultiplicative(): Expr {
    let left = this.parseUnary();
    while (
      this.peek().type === "punct" &&
      (this.peek().value === "*" || this.peek().value === "/" || this.peek().value === "%")
    ) {
      const op = this.next().value;
      left = { type: "Binary", op, left, right: this.parseUnary() };
    }
    return left;
  }

  private parseUnary(): Expr {
    return this.withDepth(() => {
      const t = this.peek();
      if (
        (t.type === "punct" && (t.value === "!" || t.value === "-" || t.value === "+")) ||
        (t.type === "ident" && t.value === "typeof")
      ) {
        const op = this.next().value;
        return { type: "Unary", op, arg: this.parseUnary() };
      }
      if (t.type === "ident" && t.value === "new") {
        this.next();
        const ctor = this.next();
        if (ctor.type !== "ident") {
          throw new Error(`Expected constructor name after new, got "${ctor.value}"`);
        }
        const args: Expr[] = [];
        if (this.matchPunct("(")) {
          if (!this.matchPunct(")")) {
            while (true) {
              args.push(this.parseExpr());
              if (this.matchPunct(")")) break;
              this.expectPunct(",");
            }
          }
        }
        return this.parsePostfix({ type: "New", callee: ctor.value, args });
      }
      return this.parsePostfix(this.parsePrimary());
    });
  }

  private parsePostfix(base: Expr): Expr {
    let expr = base;
    while (true) {
      if (this.matchPunct(".")) {
        const prop = this.next();
        if (prop.type !== "ident") throw new Error(`Expected property name, got "${prop.value}"`);
        expr = {
          type: "Member",
          object: expr,
          property: { type: "Literal", value: prop.value },
          computed: false,
          optional: false,
        };
      } else if (this.matchPunct("?.")) {
        if (this.matchPunct("[")) {
          const propExpr = this.parseExpr();
          this.expectPunct("]");
          expr = { type: "Member", object: expr, property: propExpr, computed: true, optional: true };
        } else {
          const prop = this.next();
          if (prop.type !== "ident") throw new Error(`Expected property name, got "${prop.value}"`);
          expr = {
            type: "Member",
            object: expr,
            property: { type: "Literal", value: prop.value },
            computed: false,
            optional: true,
          };
        }
      } else if (this.matchPunct("[")) {
        const propExpr = this.parseExpr();
        this.expectPunct("]");
        expr = { type: "Member", object: expr, property: propExpr, computed: true, optional: false };
      } else if (this.matchPunct("(")) {
        const args: Expr[] = [];
        if (!this.matchPunct(")")) {
          while (true) {
            args.push(this.parseExpr());
            if (this.matchPunct(")")) break;
            this.expectPunct(",");
            if (this.matchPunct(")")) break;
          }
        }
        expr = { type: "Call", callee: expr, args };
      } else {
        break;
      }
    }
    return expr;
  }

  private parsePrimary(): Expr {
    const t = this.peek();

    if (t.type === "number") {
      this.next();
      return { type: "Literal", value: Number(t.value) };
    }
    if (t.type === "string") {
      this.next();
      return { type: "Literal", value: t.value };
    }
    if (t.type === "template") {
      this.next();
      return { type: "Template", raw: t.value };
    }
    if (t.type === "regex") {
      this.next();
      assertSafeRegexPattern(t.value);
      return { type: "Literal", value: new RegExp(t.value, t.flags ?? "") };
    }
    if (t.type === "ident") {
      this.next();
      if (t.value === "true") return { type: "Literal", value: true };
      if (t.value === "false") return { type: "Literal", value: false };
      if (t.value === "null") return { type: "Literal", value: null };
      if (t.value === "undefined") return { type: "Literal", value: undefined };
      return { type: "Ident", name: t.value };
    }
    if (this.matchPunct("(")) {
      const inner = this.parseExpr();
      this.expectPunct(")");
      return inner;
    }
    if (this.matchPunct("[")) {
      const elements: Array<{ spread: boolean; expr: Expr }> = [];
      if (!this.matchPunct("]")) {
        while (true) {
          const spread = this.matchPunct("...");
          elements.push({ spread, expr: this.parseExpr() });
          if (this.matchPunct("]")) break;
          this.expectPunct(",");
          if (this.matchPunct("]")) break;
        }
      }
      return { type: "Array", elements };
    }
    if (this.matchPunct("{")) {
      const properties: Array<
        { spread: true; expr: Expr } | { spread: false; key: string; value: Expr }
      > = [];
      if (!this.matchPunct("}")) {
        while (true) {
          if (this.matchPunct("...")) {
            properties.push({ spread: true, expr: this.parseExpr() });
          } else {
            const keyTok = this.next();
            if (keyTok.type !== "ident" && keyTok.type !== "string" && keyTok.type !== "number") {
              throw new Error(`Invalid object key: "${keyTok.value}"`);
            }
            const key = keyTok.value;
            if (this.matchPunct(":")) {
              properties.push({ spread: false, key, value: this.parseExpr() });
            } else if (keyTok.type === "ident") {
              properties.push({ spread: false, key, value: { type: "Ident", name: key } });
            } else {
              throw new Error(`Expected ":" after object key "${key}"`);
            }
          }
          if (this.matchPunct("}")) break;
          this.expectPunct(",");
          if (this.matchPunct("}")) break;
        }
      }
      return { type: "Object", properties };
    }

    throw new Error(`Unexpected token in workflow script: "${t.value || t.type}"`);
  }
}

// ---------------------------------------------------------------------------
// Safe Pure-JS Evaluator (Zero eval / Function / node:vm)
// ---------------------------------------------------------------------------

interface SafeCallable {
  __safeFn: true;
  invoke: (args: unknown[]) => unknown;
}

function isSafeCallable(v: unknown): v is SafeCallable {
  return typeof v === "object" && v !== null && (v as SafeCallable).__safeFn === true;
}

function assertSafePropName(prop: string): void {
  if (BLOCKED_PROPS.has(prop)) {
    throw new Error(`Disallowed token in workflow script: ${prop}`);
  }
}

function assertSafeTokens(tokens: Token[]): void {
  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    if (tok.type !== "ident") continue;
    if (BLOCKED_PROPS.has(tok.value)) {
      throw new Error(`Disallowed token in workflow script: ${tok.value}`);
    }
    const prev = tokens[i - 1];
    const next = tokens[i + 1];
    const isMemberProp = prev?.type === "punct" && (prev.value === "." || prev.value === "?.");
    const isObjectKey =
      prev?.type === "punct" &&
      (prev.value === "{" || prev.value === ",") &&
      next?.type === "punct" &&
      next.value === ":";
    if (isMemberProp || isObjectKey) continue;
    if (FORBIDDEN_IDENTIFIERS.has(tok.value)) {
      throw new Error(`Disallowed token in workflow script: ${tok.value}`);
    }
    if (tok.value === "import" && next?.type === "punct" && next.value === "(") {
      throw new Error("Disallowed token in workflow script: import(");
    }
  }
}

function findTemplateExprEnd(raw: string, startIndex: number): number {
  let i = startIndex;
  let braceDepth = 1;
  let inQuote: "'" | '"' | "`" | null = null;
  while (i < raw.length && braceDepth > 0) {
    const ch = raw[i];
    if (inQuote !== null) {
      if (ch === "\\") {
        i += 2;
        continue;
      }
      if (ch === inQuote) {
        inQuote = null;
      }
    } else if (ch === "'" || ch === '"' || ch === "`") {
      inQuote = ch;
    } else if (ch === "{") {
      braceDepth += 1;
    } else if (ch === "}") {
      braceDepth -= 1;
    }
    i += 1;
  }
  if (braceDepth > 0) {
    throw new Error("Unterminated template expression.");
  }
  return i - 1;
}

function tokensContainContextRef(tokens: Token[]): boolean {
  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    if (tok.type === "ident" && (tok.value === "$context" || tok.value === "context")) {
      const prev = tokens[i - 1];
      if (!(prev?.type === "punct" && (prev.value === "." || prev.value === "?."))) {
        return true;
      }
    }
    if (tok.type === "template" && tok.value.includes("${")) {
      let j = 0;
      const raw = tok.value;
      while (j < raw.length) {
        if (raw[j] === "$" && raw[j + 1] === "{") {
          try {
            const endIdx = findTemplateExprEnd(raw, j + 2);
            const exprSrc = raw.slice(j + 2, endIdx);
            const subTokens = tokenize(exprSrc);
            if (tokensContainContextRef(subTokens)) return true;
            j = endIdx + 1;
          } catch {
            break;
          }
        } else {
          j += 1;
        }
      }
    }
  }
  return false;
}

function expandReplacementWithLimit(
  replacement: string,
  match: string,
  cbArgs: unknown[]
): string {
  const lastArg = cbArgs[cbArgs.length - 1];
  const hasGroups = lastArg !== null && typeof lastArg === "object";
  const metaStart = hasGroups ? cbArgs.length - 3 : cbArgs.length - 2;
  const captures = cbArgs.slice(0, Math.max(0, metaStart));
  const offset = Number(cbArgs[metaStart] ?? 0);
  const inputStr = String(cbArgs[metaStart + 1] ?? "");

  let out = "";
  const append = (chunk: string): void => {
    if (out.length + chunk.length > MAX_STRING_LEN) {
      throw new Error(`String length exceeds maximum safe workflow limit (${MAX_STRING_LEN} chars).`);
    }
    out += chunk;
  };

  for (let i = 0; i < replacement.length; i += 1) {
    if (replacement[i] !== "$" || i + 1 >= replacement.length) {
      append(replacement[i]);
      continue;
    }
    const next = replacement[i + 1];
    if (next === "$") {
      append("$");
      i += 1;
    } else if (next === "&") {
      append(match);
      i += 1;
    } else if (next === "`") {
      append(inputStr.slice(0, offset));
      i += 1;
    } else if (next === "'") {
      append(inputStr.slice(offset + match.length));
      i += 1;
    } else if (next >= "0" && next <= "9") {
      const twoDigits = replacement.slice(i + 1, i + 3);
      const idxTwo = /^\d{2}$/.test(twoDigits) ? Number(twoDigits) : -1;
      if (idxTwo >= 1 && idxTwo <= captures.length) {
        append(captures[idxTwo - 1] !== undefined ? String(captures[idxTwo - 1]) : "");
        i += 2;
      } else {
        const idxOne = Number(next);
        if (idxOne >= 1 && idxOne <= captures.length) {
          append(captures[idxOne - 1] !== undefined ? String(captures[idxOne - 1]) : "");
          i += 1;
        } else {
          append("$");
        }
      }
    } else {
      append("$");
    }
  }
  return out;
}

class Scope {
  private readonly bindings = new Map<string, unknown>();
  constructor(private readonly parent: Scope | null = null) {}

  define(name: string, value: unknown): void {
    this.bindings.set(name, value);
  }

  has(name: string): boolean {
    if (this.bindings.has(name)) return true;
    return this.parent ? this.parent.has(name) : false;
  }

  get(name: string): unknown {
    if (this.bindings.has(name)) return this.bindings.get(name);
    return this.parent ? this.parent.get(name) : undefined;
  }

  assign(name: string, value: unknown): boolean {
    if (this.bindings.has(name)) {
      this.bindings.set(name, value);
      return true;
    }
    return this.parent ? this.parent.assign(name, value) : false;
  }
}

const OPTIONAL_SHORT_CIRCUIT = Symbol("OPTIONAL_SHORT_CIRCUIT");

class ReturnSignal {
  constructor(public readonly value: unknown) {}
}

class SafeEvaluator {
  private ops = 0;

  private tick(): void {
    this.ops += 1;
    if (this.ops > MAX_OPS) {
      throw new Error("Workflow script exceeded maximum safe execution operations.");
    }
  }

  run(stmts: Stmt[], env: Scope, depth = 0): unknown {
    if (depth > MAX_DEPTH) {
      throw new Error("Workflow script exceeded maximum recursion depth.");
    }
    let lastVal: unknown = undefined;
    for (const stmt of stmts) {
      const res = this.execStmt(stmt, env, depth);
      if (res instanceof ReturnSignal) {
        return res.value;
      }
      lastVal = res;
    }
    return lastVal;
  }

  private execStmt(stmt: Stmt, env: Scope, depth: number): unknown {
    this.tick();
    switch (stmt.type) {
      case "VarDecl": {
        assertSafePropName(stmt.name);
        const val = this.evalExpr(stmt.init, env, depth);
        env.define(stmt.name, val);
        return undefined;
      }
      case "Return": {
        const val = stmt.arg ? this.evalExpr(stmt.arg, env, depth) : undefined;
        return new ReturnSignal(val);
      }
      case "If": {
        const cond = this.evalExpr(stmt.test, env, depth);
        if (cond) {
          return this.execStmt(stmt.consequent, new Scope(env), depth + 1);
        }
        if (stmt.alternate) {
          return this.execStmt(stmt.alternate, new Scope(env), depth + 1);
        }
        return undefined;
      }
      case "Block": {
        const blockEnv = new Scope(env);
        for (const s of stmt.body) {
          const res = this.execStmt(s, blockEnv, depth + 1);
          if (res instanceof ReturnSignal) return res;
        }
        return undefined;
      }
      case "ExprStmt":
        return this.evalExpr(stmt.expr, env, depth);
    }
  }

  private evalTemplate(raw: string, env: Scope, depth: number): string {
    let out = "";
    let i = 0;
    while (i < raw.length) {
      if (raw[i] === "$" && raw[i + 1] === "{") {
        const endIdx = findTemplateExprEnd(raw, i + 2);
        const exprSrc = raw.slice(i + 2, endIdx);
        i = endIdx + 1;
        const subTokens = tokenize(exprSrc);
        assertSafeTokens(subTokens);
        const subExpr = new Parser(subTokens).parseExpr();
        const val = this.evalExpr(subExpr, env, depth + 1);
        const piece = val === undefined || val === null ? "" : String(val);
        if (out.length + piece.length > MAX_STRING_LEN) {
          throw new Error(`String length exceeds maximum safe workflow limit (${MAX_STRING_LEN} chars).`);
        }
        out += piece;
      } else {
        if (out.length + 1 > MAX_STRING_LEN) {
          throw new Error(`String length exceeds maximum safe workflow limit (${MAX_STRING_LEN} chars).`);
        }
        out += raw[i];
        i += 1;
      }
    }
    return out;
  }

  private evalExpr(expr: Expr, env: Scope, depth: number): unknown {
    const res = this.evalExprInternal(expr, env, depth);
    return res === OPTIONAL_SHORT_CIRCUIT ? undefined : res;
  }

  private evalExprInternal(expr: Expr, env: Scope, depth: number): unknown {
    this.tick();
    if (depth > MAX_DEPTH) {
      throw new Error("Workflow script exceeded maximum expression depth.");
    }

    switch (expr.type) {
      case "Literal":
        return expr.value instanceof RegExp
          ? new RegExp(expr.value.source, expr.value.flags)
          : expr.value;

      case "Template":
        return this.evalTemplate(expr.raw, env, depth);

      case "Ident": {
        assertSafePropName(expr.name);
        if (!env.has(expr.name)) {
          return undefined;
        }
        return env.get(expr.name);
      }

      case "Array": {
        const arr: unknown[] = [];
        for (const el of expr.elements) {
          const val = this.evalExpr(el.expr, env, depth + 1);
          if (el.spread) {
            if (Array.isArray(val)) arr.push(...val);
          } else {
            arr.push(val);
          }
          if (arr.length > MAX_ARRAY_LEN) {
            throw new Error("Array size exceeds safe workflow cap.");
          }
        }
        return arr;
      }

      case "Object": {
        const obj: Record<string, unknown> = Object.create(null);
        for (const prop of expr.properties) {
          if (prop.spread) {
            const val = this.evalExpr(prop.expr, env, depth + 1);
            if (val && typeof val === "object" && !Array.isArray(val)) {
              for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
                if (BLOCKED_PROPS.has(k)) continue;
                obj[k] = v;
              }
            }
          } else {
            assertSafePropName(prop.key);
            obj[prop.key] = this.evalExpr(prop.value, env, depth + 1);
          }
        }
        return obj;
      }

      case "Assign": {
        assertSafePropName(expr.name);
        if (!env.has(expr.name)) {
          throw new Error(`Cannot assign to undeclared variable "${expr.name}".`);
        }
        const val = this.evalExpr(expr.value, env, depth + 1);
        if (!env.assign(expr.name, val)) {
          throw new Error(`Cannot assign to undeclared variable "${expr.name}".`);
        }
        return val;
      }

      case "Unary": {
        const v = this.evalExpr(expr.arg, env, depth + 1);
        switch (expr.op) {
          case "!":
            return !v;
          case "-":
            return -Number(v);
          case "+":
            return +Number(v);
          case "typeof":
            return typeof v;
          default:
            throw new Error(`Unsupported unary operator: ${expr.op}`);
        }
      }

      case "Logical": {
        const left = this.evalExpr(expr.left, env, depth + 1);
        if (expr.op === "||") return left || this.evalExpr(expr.right, env, depth + 1);
        if (expr.op === "&&") return left && this.evalExpr(expr.right, env, depth + 1);
        if (expr.op === "??") {
          return left !== null && left !== undefined ? left : this.evalExpr(expr.right, env, depth + 1);
        }
        throw new Error(`Unsupported logical operator: ${expr.op}`);
      }

      case "Binary": {
        const l = this.evalExpr(expr.left, env, depth + 1);
        const r = this.evalExpr(expr.right, env, depth + 1);
        switch (expr.op) {
          case "+": {
            if (typeof l === "string" || typeof r === "string") {
              const ls = l === null || l === undefined ? "" : String(l);
              const rs = r === null || r === undefined ? "" : String(r);
              if (ls.length + rs.length > MAX_STRING_LEN) {
                throw new Error(`String length exceeds maximum safe workflow limit (${MAX_STRING_LEN} chars).`);
              }
              return `${ls}${rs}`;
            }
            return Number(l) + Number(r);
          }
          case "-":
            return Number(l) - Number(r);
          case "*":
            return Number(l) * Number(r);
          case "/":
            return Number(l) / Number(r);
          case "%":
            return Number(l) % Number(r);
          case "===":
            return l === r;
          case "!==":
            return l !== r;
          case "==":
            return l == r;
          case "!=":
            return l != r;
          case "<":
            return Number(l) < Number(r);
          case "<=":
            return Number(l) <= Number(r);
          case ">":
            return Number(l) > Number(r);
          case ">=":
            return Number(l) >= Number(r);
          default:
            throw new Error(`Unsupported binary operator: ${expr.op}`);
        }
      }

      case "Conditional": {
        const test = this.evalExpr(expr.test, env, depth + 1);
        return test
          ? this.evalExpr(expr.consequent, env, depth + 1)
          : this.evalExpr(expr.alternate, env, depth + 1);
      }

      case "New": {
        if (expr.callee !== "Date") {
          throw new Error(`Constructor "new ${expr.callee}()" is not permitted in workflow scripts.`);
        }
        const args = expr.args.map((a) => this.evalExpr(a, env, depth + 1));
        if (args.length === 0) return new Date();
        if (args.length === 1) return new Date(args[0] as string | number);
        return new Date(
          Number(args[0]),
          Number(args[1] ?? 0),
          Number(args[2] ?? 1),
          Number(args[3] ?? 0),
          Number(args[4] ?? 0),
          Number(args[5] ?? 0)
        );
      }

      case "Arrow": {
        const capturedEnv = env;
        const callable: SafeCallable = {
          __safeFn: true,
          invoke: (args: unknown[]) => {
            const fnEnv = new Scope(capturedEnv);
            expr.params.forEach((p, idx) => {
              assertSafePropName(p);
              fnEnv.define(p, args[idx]);
            });
            if (Array.isArray(expr.body)) {
              return this.run(expr.body, fnEnv, depth + 1);
            }
            return this.evalExpr(expr.body, fnEnv, depth + 1);
          },
        };
        return callable;
      }

      case "Member": {
        const obj = this.evalExprInternal(expr.object, env, depth + 1);
        if (obj === OPTIONAL_SHORT_CIRCUIT) {
          return OPTIONAL_SHORT_CIRCUIT;
        }
        if (obj === null || obj === undefined) {
          if (expr.optional) return OPTIONAL_SHORT_CIRCUIT;
          throw new Error("Cannot read properties of null or undefined.");
        }
        const propVal = this.evalExpr(expr.property, env, depth + 1);
        return this.readMember(obj, propVal);
      }

      case "Call": {
        if (expr.callee.type === "Member") {
          const obj = this.evalExprInternal(expr.callee.object, env, depth + 1);
          if (obj === OPTIONAL_SHORT_CIRCUIT) {
            return OPTIONAL_SHORT_CIRCUIT;
          }
          if (obj === null || obj === undefined) {
            if (expr.callee.optional) return OPTIONAL_SHORT_CIRCUIT;
            throw new Error("Cannot call method on null or undefined.");
          }
          const propVal = this.evalExpr(expr.callee.property, env, depth + 1);
          const args = expr.args.map((a) => this.evalExpr(a, env, depth + 1));
          return this.callMember(obj, String(propVal), args);
        }
        const fn = this.evalExprInternal(expr.callee, env, depth + 1);
        if (fn === OPTIONAL_SHORT_CIRCUIT) {
          return OPTIONAL_SHORT_CIRCUIT;
        }
        const args = expr.args.map((a) => this.evalExpr(a, env, depth + 1));
        if (isSafeCallable(fn)) {
          return fn.invoke(args);
        }
        throw new Error("Attempted to call a non-callable or disallowed function.");
      }
    }
  }

  private readMember(obj: unknown, rawProp: unknown): unknown {
    const prop = String(rawProp);
    assertSafePropName(prop);

    if (typeof obj === "string") {
      if (prop === "length") return obj.length;
      const idx = Number(prop);
      if (Number.isInteger(idx) && idx >= 0 && idx < obj.length) return obj[idx];
      return undefined;
    }

    if (Array.isArray(obj)) {
      if (prop === "length") return obj.length;
      const idx = Number(prop);
      if (Number.isInteger(idx) && idx >= 0 && idx < obj.length) return obj[idx];
      return undefined;
    }

    if (obj && typeof obj === "object") {
      const rec = obj as Record<string, unknown>;
      if (Object.prototype.hasOwnProperty.call(rec, prop)) {
        return rec[prop];
      }
      return undefined;
    }

    return undefined;
  }

  private invokeCallback(cb: unknown, args: unknown[]): unknown {
    if (isSafeCallable(cb)) {
      return cb.invoke(args);
    }
    throw new Error("Callback argument must be a safe function.");
  }

  private callMember(obj: unknown, method: string, args: unknown[]): unknown {
    assertSafePropName(method);

    // Namespace objects (Math, JSON, Object, Array, Date)
    if (obj && typeof obj === "object" && Object.prototype.hasOwnProperty.call(obj, method)) {
      const candidate = (obj as Record<string, unknown>)[method];
      if (isSafeCallable(candidate)) {
        return candidate.invoke(args);
      }
    }

    if (typeof obj === "string") {
      switch (method) {
        case "trim":
          return obj.trim();
        case "trimStart":
          return obj.trimStart();
        case "trimEnd":
          return obj.trimEnd();
        case "toUpperCase":
          return obj.toUpperCase();
        case "toLowerCase":
          return obj.toLowerCase();
        case "slice":
          return obj.slice(
            args[0] !== undefined ? Number(args[0]) : undefined,
            args[1] !== undefined ? Number(args[1]) : undefined
          );
        case "substring":
          return obj.substring(
            Number(args[0] ?? 0),
            args[1] !== undefined ? Number(args[1]) : undefined
          );
        case "split": {
          if (args[0] instanceof RegExp) {
            assertSafeRegexPattern(args[0].source);
          }
          const sep = args[0] instanceof RegExp ? args[0] : String(args[0] ?? "");
          const rawLimit = args[1] !== undefined ? Number(args[1]) : MAX_ARRAY_LEN;
          const limit = Number.isFinite(rawLimit)
            ? Math.max(0, Math.min(MAX_ARRAY_LEN, Math.floor(rawLimit)))
            : MAX_ARRAY_LEN;
          return obj.split(sep, limit);
        }
        case "replace": {
          if (args[0] instanceof RegExp) {
            assertSafeRegexPattern(args[0].source);
          }
          const search = args[0] instanceof RegExp ? args[0] : String(args[0] ?? "");
          const replacement = String(args[1] ?? "");
          assertSafeStringLength(obj);
          assertSafeStringLength(replacement);
          let projectedLen = obj.length;
          const hasDollar = replacement.includes("$");
          const result = obj.replace(search, (match: string, ...cbArgs: unknown[]) => {
            const piece = hasDollar
              ? expandReplacementWithLimit(replacement, match, cbArgs)
              : replacement;
            projectedLen = projectedLen - match.length + piece.length;
            if (projectedLen > MAX_STRING_LEN) {
              throw new Error(`String length exceeds maximum safe workflow limit (${MAX_STRING_LEN} chars).`);
            }
            return piece;
          });
          return assertSafeStringLength(result);
        }
        case "replaceAll": {
          if (args[0] instanceof RegExp) {
            assertSafeRegexPattern(args[0].source);
          }
          const search = args[0] instanceof RegExp ? args[0] : String(args[0] ?? "");
          const replacement = String(args[1] ?? "");
          assertSafeStringLength(obj);
          assertSafeStringLength(replacement);
          let projectedLen = obj.length;
          const hasDollar = replacement.includes("$");
          const result = obj.replaceAll(search, (match: string, ...cbArgs: unknown[]) => {
            const piece = hasDollar
              ? expandReplacementWithLimit(replacement, match, cbArgs)
              : replacement;
            projectedLen = projectedLen - match.length + piece.length;
            if (projectedLen > MAX_STRING_LEN) {
              throw new Error(`String length exceeds maximum safe workflow limit (${MAX_STRING_LEN} chars).`);
            }
            return piece;
          });
          return assertSafeStringLength(result);
        }
        case "includes":
          return obj.includes(String(args[0] ?? ""));
        case "startsWith":
          return obj.startsWith(String(args[0] ?? ""));
        case "endsWith":
          return obj.endsWith(String(args[0] ?? ""));
        case "indexOf":
          return obj.indexOf(String(args[0] ?? ""));
        case "lastIndexOf":
          return obj.lastIndexOf(String(args[0] ?? ""));
        case "padStart": {
          const targetLen = Number(args[0] ?? 0);
          if (targetLen > MAX_STRING_LEN) {
            throw new Error(`String length exceeds maximum safe workflow limit (${MAX_STRING_LEN} chars).`);
          }
          return assertSafeStringLength(
            obj.padStart(targetLen, args[1] !== undefined ? String(args[1]) : undefined)
          );
        }
        case "padEnd": {
          const targetLen = Number(args[0] ?? 0);
          if (targetLen > MAX_STRING_LEN) {
            throw new Error(`String length exceeds maximum safe workflow limit (${MAX_STRING_LEN} chars).`);
          }
          return assertSafeStringLength(
            obj.padEnd(targetLen, args[1] !== undefined ? String(args[1]) : undefined)
          );
        }
        case "repeat": {
          const count = Number(args[0] ?? 0);
          if (!Number.isFinite(count) || count < 0) {
            throw new Error("Invalid repeat count in workflow script.");
          }
          const intCount = Math.floor(count);
          if (obj.length * intCount > MAX_STRING_LEN) {
            throw new Error(`String length exceeds maximum safe workflow limit (${MAX_STRING_LEN} chars).`);
          }
          return obj.repeat(intCount);
        }
        case "charAt":
          return obj.charAt(Number(args[0] ?? 0));
        case "match": {
          let pat: RegExp;
          if (args[0] instanceof RegExp) {
            assertSafeRegexPattern(args[0].source);
            pat = args[0];
          } else {
            const rawPat = String(args[0] ?? "");
            assertSafeRegexPattern(rawPat);
            pat = new RegExp(rawPat);
          }
          const m = obj.match(pat);
          return m ? Array.from(m) : null;
        }
        default:
          throw new Error(`String method "${method}" is not permitted in workflow scripts.`);
      }
    }

    if (Array.isArray(obj)) {
      switch (method) {
        case "map":
          return obj.slice(0, MAX_ARRAY_LEN).map((el, i) => this.invokeCallback(args[0], [el, i]));
        case "filter":
          return obj.slice(0, MAX_ARRAY_LEN).filter((el, i) => Boolean(this.invokeCallback(args[0], [el, i])));
        case "find":
          return obj.slice(0, MAX_ARRAY_LEN).find((el, i) => Boolean(this.invokeCallback(args[0], [el, i])));
        case "findIndex":
          return obj.slice(0, MAX_ARRAY_LEN).findIndex((el, i) => Boolean(this.invokeCallback(args[0], [el, i])));
        case "some":
          return obj.slice(0, MAX_ARRAY_LEN).some((el, i) => Boolean(this.invokeCallback(args[0], [el, i])));
        case "every":
          return obj.slice(0, MAX_ARRAY_LEN).every((el, i) => Boolean(this.invokeCallback(args[0], [el, i])));
        case "reduce": {
          const capped = obj.slice(0, MAX_ARRAY_LEN);
          if (args.length >= 2) {
            let acc = args[1];
            for (let i = 0; i < capped.length; i += 1) {
              acc = this.invokeCallback(args[0], [acc, capped[i], i]);
            }
            return acc;
          }
          if (capped.length === 0) return undefined;
          let acc = capped[0];
          for (let i = 1; i < capped.length; i += 1) {
            acc = this.invokeCallback(args[0], [acc, capped[i], i]);
          }
          return acc;
        }
        case "slice":
          return obj.slice(
            args[0] !== undefined ? Number(args[0]) : undefined,
            args[1] !== undefined ? Number(args[1]) : undefined
          );
        case "join": {
          const sep = args[0] !== undefined ? String(args[0]) : ",";
          let totalLen = 0;
          const parts: string[] = [];
          for (let i = 0; i < obj.length; i += 1) {
            const piece = obj[i] === null || obj[i] === undefined ? "" : String(obj[i]);
            totalLen += piece.length + (i > 0 ? sep.length : 0);
            if (totalLen > MAX_STRING_LEN) {
              throw new Error(`String length exceeds maximum safe workflow limit (${MAX_STRING_LEN} chars).`);
            }
            parts.push(piece);
          }
          return parts.join(sep);
        }
        case "includes":
          return obj.includes(args[0]);
        case "indexOf":
          return obj.indexOf(args[0]);
        case "concat":
          return obj.concat(...args).slice(0, MAX_ARRAY_LEN);
        case "flat":
          return obj.flat(Math.min(4, Number(args[0] ?? 1))).slice(0, MAX_ARRAY_LEN);
        case "reverse":
          return [...obj].reverse();
        case "sort":
          if (args[0]) {
            return [...obj].sort((a, b) => Number(this.invokeCallback(args[0], [a, b])));
          }
          return [...obj].sort();
        case "at":
          return obj.at(Number(args[0] ?? 0));
        default:
          throw new Error(`Array method "${method}" is not permitted in workflow scripts.`);
      }
    }

    if (typeof obj === "number") {
      if (method === "toFixed") return obj.toFixed(Math.max(0, Math.min(20, Number(args[0] ?? 0))));
      if (method === "toString") return obj.toString(args[0] !== undefined ? Number(args[0]) : 10);
      throw new Error(`Number method "${method}" is not permitted in workflow scripts.`);
    }

    if (obj instanceof Date) {
      switch (method) {
        case "toISOString":
          return obj.toISOString();
        case "getTime":
          return obj.getTime();
        case "toUTCString":
          return obj.toUTCString();
        case "toDateString":
          return obj.toDateString();
        case "getFullYear":
          return obj.getFullYear();
        case "getMonth":
          return obj.getMonth();
        case "getDate":
          return obj.getDate();
        case "getHours":
          return obj.getHours();
        case "getMinutes":
          return obj.getMinutes();
        case "getSeconds":
          return obj.getSeconds();
        default:
          throw new Error(`Date method "${method}" is not permitted in workflow scripts.`);
      }
    }

    if (obj instanceof RegExp) {
      if (method === "test") return obj.test(String(args[0] ?? ""));
      throw new Error(`RegExp method "${method}" is not permitted in workflow scripts.`);
    }

    throw new Error(`Method "${method}" is not permitted in workflow scripts.`);
  }
}

function safeFn(fn: (...args: unknown[]) => unknown): SafeCallable {
  return { __safeFn: true, invoke: (args) => fn(...args) };
}

function createSafeBuiltins(): Scope {
  const env = new Scope(null);

  env.define("String", safeFn((v) => (v === undefined ? "" : String(v))));
  env.define("Number", safeFn((v) => Number(v)));
  env.define("Boolean", safeFn((v) => Boolean(v)));
  env.define("parseInt", safeFn((v, r) => parseInt(String(v ?? ""), r !== undefined ? Number(r) : 10)));
  env.define("parseFloat", safeFn((v) => parseFloat(String(v ?? ""))));
  env.define("isNaN", safeFn((v) => Number.isNaN(Number(v))));
  env.define("isFinite", safeFn((v) => Number.isFinite(Number(v))));
  env.define("encodeURIComponent", safeFn((v) => encodeURIComponent(String(v ?? ""))));
  env.define("decodeURIComponent", safeFn((v) => decodeURIComponent(String(v ?? ""))));

  const safeJson = Object.create(null) as Record<string, unknown>;
  safeJson.parse = safeFn((s) => JSON.parse(String(s ?? "")));
  safeJson.stringify = safeFn((v, _r, space) =>
    JSON.stringify(v, null, typeof space === "number" ? Math.min(4, space) : undefined)
  );
  env.define("JSON", safeJson);

  const safeMath = Object.create(null) as Record<string, unknown>;
  safeMath.PI = Math.PI;
  safeMath.E = Math.E;
  safeMath.abs = safeFn((x) => Math.abs(Number(x)));
  safeMath.round = safeFn((x) => Math.round(Number(x)));
  safeMath.floor = safeFn((x) => Math.floor(Number(x)));
  safeMath.ceil = safeFn((x) => Math.ceil(Number(x)));
  safeMath.min = safeFn((...xs) => Math.min(...xs.map(Number)));
  safeMath.max = safeFn((...xs) => Math.max(...xs.map(Number)));
  safeMath.pow = safeFn((a, b) => Math.pow(Number(a), Number(b)));
  safeMath.sqrt = safeFn((x) => Math.sqrt(Number(x)));
  safeMath.trunc = safeFn((x) => Math.trunc(Number(x)));
  env.define("Math", safeMath);

  const safeArray = Object.create(null) as Record<string, unknown>;
  safeArray.isArray = safeFn((x) => Array.isArray(x));
  safeArray.from = safeFn((x) => (Array.isArray(x) ? [...x].slice(0, MAX_ARRAY_LEN) : []));
  env.define("Array", safeArray);

  const safeObject = Object.create(null) as Record<string, unknown>;
  safeObject.keys = safeFn((x) =>
    x && typeof x === "object" ? Object.keys(x as Record<string, unknown>).filter((k) => !BLOCKED_PROPS.has(k)) : []
  );
  safeObject.values = safeFn((x) =>
    x && typeof x === "object" ? Object.values(x as Record<string, unknown>) : []
  );
  safeObject.entries = safeFn((x) =>
    x && typeof x === "object"
      ? Object.entries(x as Record<string, unknown>).filter(([k]) => !BLOCKED_PROPS.has(k))
      : []
  );
  safeObject.fromEntries = safeFn((entries) => {
    const out: Record<string, unknown> = Object.create(null);
    if (Array.isArray(entries)) {
      for (const pair of entries) {
        if (Array.isArray(pair) && pair.length >= 2) {
          const k = String(pair[0]);
          if (!BLOCKED_PROPS.has(k)) out[k] = pair[1];
        }
      }
    }
    return out;
  });
  env.define("Object", safeObject);

  const safeDate = Object.create(null) as Record<string, unknown>;
  safeDate.now = safeFn(() => Date.now());
  safeDate.parse = safeFn((s) => Date.parse(String(s ?? "")));
  env.define("Date", safeDate);

  return env;
}

/**
 * Executes user-supplied workflow transform scripts using a strictly bounded,
 * pure-JS AST evaluator (ZERO `node:vm`, ZERO `eval`, ZERO `new Function`).
 */
export function executeSandboxedTransformCode(params: {
  codeScript: string;
  input: unknown;
  trigger: unknown;
  context: Record<string, unknown>;
}): unknown {
  const src = (params.codeScript || "").trim();
  if (!src) {
    return params.input;
  }
  if (src.length > 8_000) {
    throw new Error("Script length exceeds 8,000 character safety cap.");
  }

  const tokens = tokenize(src);
  assertSafeTokens(tokens);
  const ast = new Parser(tokens).parseProgram();

  const env = createSafeBuiltins();
  const safeInput = deepCloneSafe(params.input ?? {});
  const safeTrigger = deepCloneSafe(params.trigger ?? {});
  const safeContext = tokensContainContextRef(tokens)
    ? deepCloneSafe(params.context ?? {})
    : {};

  env.define("$input", safeInput);
  env.define("input", safeInput);
  env.define("$json", deepCloneSafe(params.input ?? {}));
  env.define("$trigger", safeTrigger);
  env.define("trigger", safeTrigger);
  env.define("$context", safeContext);
  env.define("context", safeContext);

  const evaluator = new SafeEvaluator();
  const result = evaluator.run(ast, env);
  return deepCloneSafe(result);
}
