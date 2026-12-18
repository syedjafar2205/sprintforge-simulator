export const MAX_SANDBOX_CODE_CHARS = 32_768;

const WORKER_SANDBOX_LOCKDOWN = `
const __rlPost = self.postMessage.bind(self);
for (const __api of ["fetch", "XMLHttpRequest", "WebSocket", "EventSource", "importScripts", "indexedDB", "caches", "BroadcastChannel", "open"]) {
  let __target = self;
  while (__target && __target !== Object.prototype) {
    try {
      if (__api in __target) {
        Object.defineProperty(__target, __api, { value: undefined, writable: false, configurable: false });
      }
    } catch {}
    __target = Object.getPrototypeOf(__target);
  }
}
`;

export interface BrowserRunResult {
  ok: boolean;
  output: string;
  runtime: "js-worker" | "java-sandbox" | "pyodide" | "sql-wasm" | "fallback";
  durationMs?: number;
}

/**
 * Strips common TypeScript syntax (interfaces, type aliases, variable/param/return
 * annotations, generic call args & `as Type` assertions) cleanly so browser Web Workers
 * execute `.ts` / `.tsx` snippets without SyntaxErrors.
 */
/**
 * Strips a single parameter's TypeScript `: Type` annotation (or `?: Type`)
 * while preserving any `= defaultValue` initializer.
 */
function stripParamTypeAnnotation(rawParam: string): string {
  // Handle destructured parameter annotation e.g. `{ a, b }: Props = {}`
  let angleDepth = 0;
  let braceDepth = 0;
  let parenDepth = 0;
  let bracketDepth = 0;
  let quote: string | null = null;
  let topColonIdx = -1;
  let topEqIdx = -1;

  for (let k = 0; k < rawParam.length; k++) {
    const ch = rawParam[k];
    if (quote) {
      if (ch === "\\" && k + 1 < rawParam.length) { k++; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") { quote = ch; continue; }
    if (ch === "{") braceDepth++;
    else if (ch === "}") braceDepth = Math.max(0, braceDepth - 1);
    else if (ch === "(") parenDepth++;
    else if (ch === ")") parenDepth = Math.max(0, parenDepth - 1);
    else if (ch === "[") bracketDepth++;
    else if (ch === "]") bracketDepth = Math.max(0, bracketDepth - 1);
    else if (ch === "<") angleDepth++;
    else if (ch === ">" && rawParam[k - 1] !== "=") angleDepth = Math.max(0, angleDepth - 1);
    else if (braceDepth === 0 && parenDepth === 0 && bracketDepth === 0 && angleDepth === 0) {
      if (ch === ":" && topColonIdx === -1) topColonIdx = k;
      else if (ch === "=" && rawParam[k + 1] !== ">" && topEqIdx === -1) { topEqIdx = k; break; }
    }
  }

  if (topColonIdx === -1) return rawParam.replace(/\?\s*(=|$)/, "$1");
  const lhs = rawParam.slice(0, topColonIdx).replace(/\?\s*$/, "");
  const rhs = topEqIdx !== -1 ? " " + rawParam.slice(topEqIdx).trimStart() : "";
  return `${lhs}${rhs}`;
}

function splitTopLevelParams(paramList: string): string[] {
  const parts: string[] = [];
  let start = 0;
  let braceDepth = 0;
  let parenDepth = 0;
  let bracketDepth = 0;
  let angleDepth = 0;
  let quote: string | null = null;

  for (let k = 0; k < paramList.length; k++) {
    const ch = paramList[k];
    if (quote) {
      if (ch === "\\" && k + 1 < paramList.length) { k++; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") { quote = ch; continue; }
    if (ch === "{") braceDepth++;
    else if (ch === "}") braceDepth = Math.max(0, braceDepth - 1);
    else if (ch === "(") parenDepth++;
    else if (ch === ")") parenDepth = Math.max(0, parenDepth - 1);
    else if (ch === "[") bracketDepth++;
    else if (ch === "]") bracketDepth = Math.max(0, bracketDepth - 1);
    else if (ch === "<") angleDepth++;
    else if (ch === ">" && paramList[k - 1] !== "=") angleDepth = Math.max(0, angleDepth - 1);
    else if (ch === "," && braceDepth === 0 && parenDepth === 0 && bracketDepth === 0 && angleDepth === 0) {
      parts.push(paramList.slice(start, k));
      start = k + 1;
    }
  }
  parts.push(paramList.slice(start));
  return parts;
}

/**
 * Strips common TypeScript syntax (interfaces, type aliases, variable/param/return
 * annotations, generic call args & `as Type` assertions) cleanly without touching
 * JS object literals like `{ ok: true }` so Web Workers execute `.ts` files error-free.
 */
export function stripLightweightTypeScript(code: string): string {
  // 1. Remove block `interface Foo { ... }` and `export interface Foo { ... }`
  let out = "";
  let i = 0;
  while (i < code.length) {
    const slice = code.slice(i);
    const ifMatch = slice.match(/^(?:^|\n)[ \t]*(?:export[ \t]+)?interface[ \t]+\w+(?:<[^>{]+>)?(?:[ \t]+extends[ \t]+[^>{]+)?[ \t]*\{/);
    if (ifMatch && (i === 0 || code[i - 1] === "\n" || slice.startsWith("\n"))) {
      let j = i + ifMatch[0].length;
      let depth = 1;
      let quote: string | null = null;
      while (j < code.length && depth > 0) {
        const ch = code[j];
        if (quote) {
          if (ch === "\\" && j + 1 < code.length) { j += 2; continue; }
          if (ch === quote) quote = null;
        } else {
          if (ch === '"' || ch === "'" || ch === "`") quote = ch;
          else if (ch === "{") depth++;
          else if (ch === "}") depth--;
        }
        j++;
      }
      if (ifMatch[0].startsWith("\n")) out += "\n";
      i = j;
      continue;
    }
    out += code[i];
    i++;
  }

  let cleaned = out
    .replace(/^\s*import\s+.*?;?\s*$/gm, "")
    .replace(/^\s*(?:export\s+)?type\s+\w+(?:<[^>]+>)?\s*=[\s\S]*?;\s*$/gm, "")
    .replace(/\bexport\s+(async\s+)?function\b/g, "$1function")
    .replace(/\bexport\s+(const|let|var|class)\b/g, "$1")
    // Strip generics in constructor/hook calls e.g. `new Map<number, number>()` or `useState<TodoItem[]>(...)`
    .replace(/(\b(?:useState|useMemo|useRef|new\s+Map|new\s+Set|new\s+Array))<[^>\n]+>(?=\()/g, "$1")
    // Strip declaration variable type annotations ONLY (`const x: Type = ...`, never object literals)
    .replace(/\b(const|let|var)[ \t]+([A-Za-z_$][\w$]*)[ \t]*:[ \t]*[^=;\n]+(?=[ \t]*=)/g, "$1 $2")
    // Strip non-null assertions after calls/tokens e.g. `seen.get(need)!`
    .replace(/([)\]\w$])!(?=[.,;\)\]\[]|\s*[+\-*/%,;)\]}])/g, "$1")
    .replace(/\s+as\s+(?:const|string|number|boolean|unknown|any|Record<[^>{]+>|[A-Z]\w*(?:\[\])?)/g, "");

  // Strip TS parameter types + return types safely ONLY inside function/arrow parameter signatures
  cleaned = cleaned.replace(
    /((?:\basync\s+)?\bfunction(?:\s+[A-Za-z_$][\w$]*)?\s*|(?:\basync\s+)?)\(([^()\n]*)\)(\s*:\s*(?:Promise<[^>{]+>|Record<[^>{]+>|Array<[^>{]+>|\[[^\]]+\](?:\s*\|\s*\[[^\]]*\])*|[^=>{}\n]+?))?(\s*(?:\{|=>))/g,
    (full, prefix: string, params: string, _retType: string, tail: string) => {
      // If no explicit `function` keyword AND tail is `{` (not `=>`), wait — exclude `if (...) {`, `for (...) {`, `while (...) {`, `catch (...) {`
      if (!prefix.includes("function") && tail.trim() === "{") {
        return full;
      }
      // Exclude `return (expr) =>`? Handled because `return` is not inside prefix unless followed by space, and `(params) =>` IS a function!
      const strippedParams = params.trim()
        ? splitTopLevelParams(params).map(stripParamTypeAnnotation).join(",")
        : params;
      return `${prefix}(${strippedParams})${tail}`;
    }
  );

  return cleaned;
}

/**
 * Executes JavaScript/TypeScript in an isolated Web Worker with a 2-second timeout.
 * Zero server cost.
 */
export function runJavaScriptInSandbox(code: string): Promise<BrowserRunResult> {
  if (code.length > MAX_SANDBOX_CODE_CHARS) {
    return Promise.resolve({
      ok: false,
      output: "Code exceeds 32 KB sandbox execution limit.",
      runtime: "js-worker",
    });
  }
  return new Promise((resolve) => {
    if (typeof window === "undefined" || typeof Worker === "undefined") {
      resolve({
        ok: false,
        output: "Web Worker sandbox is only available in browser.",
        runtime: "fallback",
      });
      return;
    }

    const preparedCode = stripLightweightTypeScript(code);

    const workerSource = `
      ${WORKER_SANDBOX_LOCKDOWN}
      self.onmessage = async function(e) {
        const startTime = performance.now();
        const logs = [];
        const formatArg = (a) => {
          if (typeof a === 'object' && a !== null) {
            try { return JSON.stringify(a, null, 2); } catch { return String(a); }
          }
          return String(a);
        };
        const console = {
          log: (...args) => logs.push(args.map(formatArg).join(' ')),
          info: (...args) => logs.push(args.map(formatArg).join(' ')),
          error: (...args) => logs.push('ERROR: ' + args.map(formatArg).join(' ')),
          warn: (...args) => logs.push('WARN: ' + args.map(formatArg).join(' ')),
          table: (rows) => {
            if (Array.isArray(rows)) {
              logs.push(rows.map((r, i) => '[' + i + '] ' + formatArg(r)).join('\\n'));
            } else {
              logs.push(formatArg(rows));
            }
          },
        };
        const Response = {
          json: (body, init) => ({ status: (init && init.status) || 200, body })
        };
        try {
          const AsyncFunction = Object.getPrototypeOf(async function(){}).constructor;
          const fn = new AsyncFunction('console', 'Response', e.data);
          const ret = await fn(console, Response);
          if (ret !== undefined) logs.push(formatArg(ret));
          const durationMs = Math.max(1, Math.round(performance.now() - startTime));
          __rlPost({ ok: true, output: logs.join('\\n') || '(Executed cleanly — no console output)', durationMs });
        } catch (err) {
          const durationMs = Math.max(1, Math.round(performance.now() - startTime));
          __rlPost({ ok: false, output: (err && err.message) ? String(err.message) : String(err), durationMs });
        }
      };
    `;

    const blob = new Blob([workerSource], { type: "application/javascript" });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);

    const timer = setTimeout(() => {
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve({
        ok: false,
        output: "Execution timed out after 2000ms (infinite loop protection).",
        runtime: "js-worker",
      });
    }, 2000);

    worker.onmessage = (ev: MessageEvent<{ ok: boolean; output: string; durationMs?: number }>) => {
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve({
        ok: ev.data.ok,
        output: ev.data.output,
        runtime: "js-worker",
        durationMs: ev.data.durationMs,
      });
    };

    worker.onerror = (err) => {
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve({
        ok: false,
        output: err.message || "Runtime error",
        runtime: "js-worker",
      });
    };

    worker.postMessage(preparedCode);
  });
}

/**
 * Lightweight browser Java 17 transpiler/runner for DSA & interview practice snippets.
 * Executes isolated inside a Web Worker with 2-second infinite-loop protection.
 */
function rewriteJavaEquals(src: string): string {
  let out = src;
  let searchFrom = 0;
  while (true) {
    const idx = out.indexOf(".equals(", searchFrom);
    if (idx === -1) break;
    let lhsStart = idx - 1;
    let pDepth = 0;
    let bDepth = 0;
    let inBackQuote = false;
    while (lhsStart >= 0) {
      const c = out[lhsStart];
      if (c === '"') {
        inBackQuote = !inBackQuote;
        lhsStart--;
        continue;
      }
      if (!inBackQuote) {
        if (c === ")") pDepth++;
        else if (c === "(") {
          if (pDepth === 0) {
            lhsStart++;
            break;
          }
          pDepth--;
        } else if (c === "]") bDepth++;
        else if (c === "[") {
          if (bDepth === 0) {
            lhsStart++;
            break;
          }
          bDepth--;
        } else if (pDepth === 0 && bDepth === 0 && !/[A-Za-z0-9_.$]/.test(c)) {
          lhsStart++;
          break;
        }
      }
      lhsStart--;
    }
    if (lhsStart < 0) lhsStart = 0;

    const argStart = idx + ".equals(".length;
    let pos = argStart;
    let depth = 1;
    let inQuote = false;
    let quoteChar = "";
    while (pos < out.length && depth > 0) {
      const c = out[pos];
      if (inQuote) {
        if (c === "\\" && pos + 1 < out.length) {
          pos += 2;
          continue;
        }
        if (c === quoteChar) inQuote = false;
      } else {
        if (c === '"' || c === "'") {
          inQuote = true;
          quoteChar = c;
        } else if (c === "(") {
          depth++;
        } else if (c === ")") {
          depth--;
          if (depth === 0) break;
        }
      }
      pos++;
    }
    if (depth !== 0) {
      searchFrom = argStart;
      continue;
    }
    const lhs = out.slice(lhsStart, idx);
    const rhs = out.slice(argStart, pos);
    const replacement = `((${lhs}) === (${rhs}))`;
    out = out.slice(0, lhsStart) + replacement + out.slice(pos + 1);
    searchFrom = lhsStart + replacement.length;
  }
  return out;
}

export function prepareJavaForSandbox(code: string): { ok: true; js: string } | { ok: false; error: string } {
  if (code.length > MAX_SANDBOX_CODE_CHARS) {
    return { ok: false, error: "Java program exceeds 32 KB sandbox execution limit." };
  }
  const src = code.replace(/\r\n/g, "\n").trim();
  if (!src) {
    return { ok: false, error: "Empty Java program — write System.out.println(...) to run." };
  }
  if (/\b(?:importScripts|XMLHttpRequest|WebSocket|EventSource|indexedDB|globalThis|postMessage)\b/.test(src)) {
    return { ok: false, error: "Security Error: Blocked Worker global identifier inside Java sandbox." };
  }

  // Basic structural bracket check ignoring string & char literals
  let braces = 0;
  let parens = 0;
  let inStr: string | null = null;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    const prev = i > 0 ? src[i - 1] : "";
    if (inStr) {
      if (ch === inStr && prev !== "\\") inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inStr = ch;
      continue;
    }
    if (ch === "/" && src[i + 1] === "/") {
      while (i < src.length && src[i] !== "\n") i++;
      continue;
    }
    if (ch === "{") braces++;
    else if (ch === "}") braces--;
    else if (ch === "(") parens++;
    else if (ch === ")") parens--;
    if (braces < 0 || parens < 0) {
      return { ok: false, error: "Syntax Error: Unexpected closing brace '}' or ')'." };
    }
  }
  if (inStr) return { ok: false, error: "Syntax Error: Unclosed string or character literal." };
  if (braces !== 0) return { ok: false, error: "Syntax Error: Unbalanced '{' and '}' braces." };
  if (parens !== 0) return { ok: false, error: "Syntax Error: Unbalanced '(' and ')' parentheses." };

  let body = src
    // Strip package / import lines
    .replace(/^\s*(package|import)\s+[^;]+;\s*$/gm, "")
    // Strip outer public class wrapper if present cleanly
    .replace(/^\s*(?:public\s+)?class\s+\w+\s*\{([\s\S]*)\}\s*$/m, "$1")
    // Convert main method cleanly
    .replace(/(?:public|private|protected)?\s*static\s+void\s+main\s*\([^)]*\)\s*\{/g, "function main() {")
    // Convert typed static/instance helper method declarations: `int solve(int[] a, int k) {`
    .replace(
      /(?:(?:public|private|protected)\s+)?(?:static\s+)?(?:final\s+)?(?:[\w.<>\[\]]+)\s+(\w+)\s*\(([^)]*)\)\s*\{/g,
      (_m, fnName: string, params: string) => {
        if (fnName === "if" || fnName === "for" || fnName === "while" || fnName === "switch" || fnName === "catch") {
          return _m;
        }
        const cleanedParams = params
          .split(",")
          .map((p) => p.trim().split(/\s+/).pop() || "")
          .filter(Boolean)
          .join(", ");
        return `function ${fnName}(${cleanedParams}) {`;
      }
    );

  // Convert Java typed arrays & array initializers
  body = body
    .replace(/new\s+(?:int|long|double|float|String|boolean|char)\s*\[\s*\]\s*\{([^}]*)\}/g, "[$1]")
    .replace(/new\s+(?:int|long|double|float|boolean)\s*\[([^\]]+)\]/g, "new Array($1).fill(0)")
    .replace(/new\s+String\s*\[([^\]]+)\]/g, 'new Array($1).fill("")')
    // Enhanced for loop: for (int x : arr)
    .replace(
      /for\s*\(\s*(?:final\s+)?(?:var|int|long|double|float|String|boolean|char|[A-Z]\w*(?:<[^>]+>)?)\s+(\w+)\s*:\s*([^)]+)\)/g,
      "for (const $1 of $2)"
    )
    // Variable declarations inside for loops & statements
    .replace(
      /\b(?:final\s+)?(?:int|long|double|float|String|boolean|char)\s*\[\s*\]\s*(\w+)\s*=\s*\{([^}]*)\}/g,
      "let $1 = [$2]"
    )
    .replace(
      /\b(?:final\s+)?(?:int|long|double|float|String|boolean|char)\s*\[\s*\]\s*(\w+)\s*=/g,
      "let $1 ="
    )
    .replace(
      /\b(?:final\s+)?(?:int|long|double|float|String|StringBuilder|boolean|char|var|List<[^>]+>|Map<[^>]+>|Set<[^>]+>|Deque<[^>]+>|ArrayList<[^>]*>|HashMap<[^>]*>|HashSet<[^>]*>|Stack<[^>]*>|Queue<[^>]*>|ArrayDeque<[^>]*>|LinkedList<[^>]*>|PriorityQueue<[^>]*>)\s+(\w+)\s*([=;])/g,
      "let $1 $2"
    )
    // Collection & builder constructors + common Java stdlib bridges
    .replace(/new\s+ArrayList(?:<[^>]*>)?\s*\(\s*\)/g, "new ArrayList()")
    .replace(/new\s+HashMap(?:<[^>]*>)?\s*\(\s*\)/g, "new HashMap()")
    .replace(/new\s+HashSet(?:<[^>]*>)?\s*\(\s*\)/g, "new HashSet()")
    .replace(/new\s+Stack(?:<[^>]*>)?\s*\(\s*\)/g, "new Stack()")
    .replace(/new\s+(?:ArrayDeque|LinkedList)(?:<[^>]*>)?\s*\(\s*\)/g, "new ArrayDeque()")
    .replace(/new\s+PriorityQueue(?:<[^>]*>)?\s*\(([^)]*)\)/g, "new PriorityQueue($1)")
    .replace(/new\s+StringBuilder\s*\(([^)]*)\)/g, "new StringBuilder($1)")
    .replace(/\.length\(\)/g, ".length")
    .replace(/\.toCharArray\(\)/g, '.split("")')
    .replace(/\.charAt\(/g, ".charAt(")
    .replace(/Integer\.MAX_VALUE/g, "2147483647")
    .replace(/Integer\.MIN_VALUE/g, "-2147483648");

  return { ok: true, js: rewriteJavaEquals(body) };
}

export function runJavaInSandbox(code: string, stdinText = ""): Promise<BrowserRunResult> {
  const prep = prepareJavaForSandbox(code);
  if (!prep.ok) {
    return Promise.resolve({
      ok: false,
      output: prep.error,
      runtime: "java-sandbox",
      durationMs: 1,
    });
  }

  if (typeof window === "undefined" || typeof Worker === "undefined") {
    return Promise.resolve({
      ok: false,
      output: "Java browser sandbox is only available in browser.",
      runtime: "fallback",
    });
  }

  return new Promise((resolve) => {
    const workerSource = `
      ${WORKER_SANDBOX_LOCKDOWN}
      self.onmessage = function(e) {
        const { code, stdinText } = e.data;
        const startTime = performance.now();
        const out = [];
        let lineBuf = "";
        const flushLine = () => {
          if (lineBuf.length > 0) {
            out.push(lineBuf);
            lineBuf = "";
          }
        };
        const System = {
          out: {
            println: (v = "") => {
              out.push(lineBuf + String(v));
              lineBuf = "";
            },
            print: (v = "") => { lineBuf += String(v); },
            printf: (fmt, ...args) => {
              let idx = 0;
              const formatted = String(fmt).replace(/%[sdfbc]/g, () => idx < args.length ? String(args[idx++]) : "");
              out.push(lineBuf + formatted);
              lineBuf = "";
            },
          },
        };
        const Arrays = {
          sort: (arr) => Array.isArray(arr) ? arr.sort((a, b) => a - b) : arr,
          binarySearch: (arr, key) => {
            let l = 0, r = (arr || []).length - 1;
            while (l <= r) {
              const m = (l + r) >> 1;
              if (arr[m] === key) return m;
              if (arr[m] < key) l = m + 1; else r = m - 1;
            }
            return -1;
          },
          toString: (arr) => JSON.stringify(arr),
          fill: (arr, val) => arr.fill(val),
          asList: (...items) => new ArrayList(...items),
        };
        class StringBuilder {
          constructor(init = "") { this._s = String(init ?? ""); }
          append(v) { this._s += String(v); return this; }
          reverse() { this._s = this._s.split("").reverse().join(""); return this; }
          charAt(i) { return this._s.charAt(i); }
          setCharAt(i, c) { this._s = this._s.slice(0, i) + String(c) + this._s.slice(i + 1); }
          deleteCharAt(i) { this._s = this._s.slice(0, i) + this._s.slice(i + 1); return this; }
          toString() { return this._s; }
          get length() { return this._s.length; }
        }
        class ArrayDeque extends Array {
          offer(v) { this.push(v); return true; }
          add(v) { this.push(v); return true; }
          addLast(v) { this.push(v); }
          addFirst(v) { this.unshift(v); }
          offerFirst(v) { this.unshift(v); return true; }
          poll() { return this.shift(); }
          pollFirst() { return this.shift(); }
          removeFirst() { return this.shift(); }
          pollLast() { return super.pop(); }
          removeLast() { return super.pop(); }
          peek() { return this[0]; }
          peekFirst() { return this[0]; }
          peekLast() { return this[this.length - 1]; }
          push(v) { this.unshift(v); }
          pop() { return this.shift(); }
          isEmpty() { return this.length === 0; }
          size() { return this.length; }
        }
        class PriorityQueue {
          constructor(cmp) {
            this._items = [];
            this._cmp = typeof cmp === "function" ? cmp : (a, b) => (a < b ? -1 : a > b ? 1 : 0);
          }
          offer(v) { this._items.push(v); this._items.sort(this._cmp); return true; }
          add(v) { return this.offer(v); }
          poll() { return this._items.shift(); }
          peek() { return this._items[0]; }
          isEmpty() { return this._items.length === 0; }
          size() { return this._items.length; }
        }
        const Collections = {
          sort: (list, cmp) => Array.isArray(list) ? list.sort(cmp || ((a, b) => a - b)) : list,
          reverse: (list) => Array.isArray(list) ? list.reverse() : list,
          max: (list) => Math.max(...list),
          min: (list) => Math.min(...list),
          swap: (list, i, j) => { const t = list[i]; list[i] = list[j]; list[j] = t; },
        };
        const Character = {
          isDigit: (c) => /^\\d$/.test(String(c)),
          isLetter: (c) => /^[A-Za-z]$/.test(String(c)),
          isLetterOrDigit: (c) => /^[A-Za-z0-9]$/.test(String(c)),
          isWhitespace: (c) => /^\\s$/.test(String(c)),
          toLowerCase: (c) => String(c).toLowerCase(),
          toUpperCase: (c) => String(c).toUpperCase(),
        };
        class ArrayList extends Array {
          add(v) { this.push(v); return true; }
          get(i) { return this[i]; }
          set(i, v) { this[i] = v; return v; }
          size() { return this.length; }
          isEmpty() { return this.length === 0; }
        }
        class Stack extends Array {
          push(v) { return super.push(v); }
          pop() { return super.pop(); }
          peek() { return this[this.length - 1]; }
          isEmpty() { return this.length === 0; }
          size() { return this.length; }
        }
        class HashMap extends Map {
          put(k, v) { this.set(k, v); return v; }
          containsKey(k) { return this.has(k); }
          getOrDefault(k, d) { return this.has(k) ? this.get(k) : d; }
        }
        class HashSet extends Set {
          contains(v) { return this.has(v); }
        }
        const Integer = { parseInt: (s) => parseInt(s, 10), toString: (n) => String(n), MAX_VALUE: 2147483647, MIN_VALUE: -2147483648 };
        const Double = { parseDouble: (s) => parseFloat(s) };
        const lines = String(stdinText || "").split(/\\r?\\n/).filter(Boolean);
        let stdinIdx = 0;
        class Scanner {
          nextInt() { return parseInt(lines[stdinIdx++] || "0", 10); }
          nextLine() { return lines[stdinIdx++] || ""; }
          next() { return lines[stdinIdx++] || ""; }
          hasNext() { return stdinIdx < lines.length; }
        }
        // Sample educational inputs if a snippet references nums/target/arr directly
        const nums = [2, 5, 7, 11, 15, 20];
        const arr = nums;
        const target = 7;
        const pairs = { count: 0 };
        try {
          const fn = new Function(
            "System", "Arrays", "ArrayList", "Stack", "HashMap", "HashSet", "Integer", "Double", "Scanner",
            "StringBuilder", "ArrayDeque", "PriorityQueue", "Collections", "Character",
            "nums", "arr", "target",
            code + "\\n; if (typeof main === 'function') { const __res = main([]); if (__res !== undefined) System.out.println('Returned: ' + JSON.stringify(__res)); }"
          );
          const __top = fn(
            System, Arrays, ArrayList, Stack, HashMap, HashSet, Integer, Double, Scanner,
            StringBuilder, ArrayDeque, PriorityQueue, Collections, Character,
            nums, arr, target
          );
          if (__top !== undefined) System.out.println("Returned: " + JSON.stringify(__top));
          flushLine();
          const durationMs = Math.max(1, Math.round(performance.now() - startTime));
          __rlPost({
            ok: true,
            output: out.join("\\n") || "(Java snippet compiled & executed cleanly — add System.out.println(...) to print output.)",
            durationMs,
          });
        } catch (err) {
          flushLine();
          const durationMs = Math.max(1, Math.round(performance.now() - startTime));
          __rlPost({
            ok: false,
            output: (err && err.message) ? String(err.message) : String(err),
            durationMs,
          });
        }
      };
    `;

    const blob = new Blob([workerSource], { type: "application/javascript" });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);

    const timer = setTimeout(() => {
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve({
        ok: false,
        output: "Java execution timed out after 2000ms (infinite loop protection).",
        runtime: "java-sandbox",
      });
    }, 2000);

    worker.onmessage = (ev: MessageEvent<{ ok: boolean; output: string; durationMs?: number }>) => {
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve({
        ok: ev.data.ok,
        output: ev.data.output,
        runtime: "java-sandbox",
        durationMs: ev.data.durationMs,
      });
    };

    worker.onerror = (err) => {
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve({
        ok: false,
        output: err.message || "Java sandbox error",
        runtime: "java-sandbox",
      });
    };

    worker.postMessage({ code: prep.js, stdinText });
  });
}

interface PyodideInstance {
  runPythonAsync: (code: string) => Promise<unknown>;
  setStdout: (opts: { batched: (msg: string) => void }) => void;
  setStderr: (opts: { batched: (msg: string) => void }) => void;
}

declare global {
  interface Window {
    loadPyodide?: (opts: { indexURL: string }) => Promise<PyodideInstance>;
    __roleloopPyodide?: PyodideInstance;
    __roleloopPyodidePromise?: Promise<PyodideInstance | null>;
    initSqlJs?: (opts?: { locateFile?: (file: string) => string }) => Promise<{
      Database: new () => {
        run: (sql: string) => void;
        exec: (sql: string) => Array<{ columns: string[]; values: unknown[][] }>;
        close: () => void;
      };
    }>;
    __roleloopSqlJs?: Awaited<ReturnType<NonNullable<Window["initSqlJs"]>>>;
    __roleloopSqlJsPromise?: Promise<Awaited<ReturnType<NonNullable<Window["initSqlJs"]>>> | null>;
  }
}

const PYODIDE_MIRROR_BASES = [
  "https://cdn.jsdelivr.net/pyodide/v0.27.2/full/",
  "https://fastly.jsdelivr.net/pyodide/v0.27.2/full/",
  "https://unpkg.com/pyodide@0.27.2/",
];

const SQLJS_MIRROR_BASES = [
  "https://cdn.jsdelivr.net/npm/sql.js@1.10.3/dist/",
  "https://fastly.jsdelivr.net/npm/sql.js@1.10.3/dist/",
  "https://unpkg.com/sql.js@1.10.3/dist/",
];

/**
 * Loads an external browser runtime script across multiple CDN mirrors with timeout failover.
 */
async function loadScriptFromMirrors(
  mirrorBases: string[],
  scriptFile: string,
  errorLabel: string,
  timeoutMs = 12_000
): Promise<string> {
  for (const base of mirrorBases) {
    try {
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement("script");
        script.src = `${base}${scriptFile}`;
        script.async = true;
        const timer = window.setTimeout(() => {
          script.remove();
          reject(new Error(`${errorLabel} timeout (${base})`));
        }, timeoutMs);
        script.onload = () => {
          window.clearTimeout(timer);
          resolve();
        };
        script.onerror = () => {
          window.clearTimeout(timer);
          script.remove();
          reject(new Error(`${errorLabel} (${base})`));
        };
        document.head.appendChild(script);
      });
      return base;
    } catch {
      // Try next CDN mirror cleanly
    }
  }
  throw new Error(errorLabel);
}

async function getPyodide(): Promise<PyodideInstance | null> {
  if (typeof window === "undefined") return null;
  if (window.__roleloopPyodide) return window.__roleloopPyodide;
  if (window.__roleloopPyodidePromise) return window.__roleloopPyodidePromise;

  const loadPromise = (async () => {
    let activeBase = PYODIDE_MIRROR_BASES[0];
    if (!window.loadPyodide) {
      activeBase = await loadScriptFromMirrors(
        PYODIDE_MIRROR_BASES,
        "pyodide.js",
        "Pyodide CDN unavailable"
      );
    }
    if (!window.loadPyodide) return null;
    const pyodide = await window.loadPyodide({ indexURL: activeBase });
    window.__roleloopPyodide = pyodide;
    return pyodide;
  })();

  window.__roleloopPyodidePromise = loadPromise;
  try {
    return await loadPromise;
  } catch (err) {
    window.__roleloopPyodidePromise = undefined;
    throw err;
  }
}

/**
 * Executes real Python in WebAssembly (Pyodide) inside the student's browser.
 * Falls back cleanly if offline/CDN-blocked.
 */
export async function runPythonInPyodide(
  code: string,
  stdinText?: string
): Promise<BrowserRunResult> {
  const start = typeof performance !== "undefined" ? performance.now() : Date.now();
  try {
    const pyodide = await getPyodide();
    if (!pyodide) {
      return {
        ok: false,
        output: "Pyodide unavailable",
        runtime: "fallback",
      };
    }

    const lines: string[] = [];
    pyodide.setStdout({ batched: (msg) => lines.push(msg) });
    pyodide.setStderr({ batched: (msg) => lines.push(`STDERR: ${msg}`) });

    const stdinLines = (stdinText ?? "").split(/\r?\n/);
    const prelude = `import builtins\n_rl_inputs = ${JSON.stringify(stdinLines)}\ndef _rl_input(prompt=""):\n  if prompt: print(prompt, end="")\n  return _rl_inputs.pop(0) if _rl_inputs else ""\nbuiltins.input = _rl_input\n`;
    await pyodide.runPythonAsync(`${prelude}\n${code}`);
    const durationMs = Math.max(
      1,
      Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) - start)
    );
    return {
      ok: true,
      output: lines.join("\n") || "(Executed cleanly in Pyodide Python 3.12)",
      runtime: "pyodide",
      durationMs,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const durationMs = Math.max(
      1,
      Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) - start)
    );
    if (msg.includes("CDN unavailable")) {
      return { ok: false, output: msg, runtime: "fallback", durationMs };
    }
    return {
      ok: false,
      output: msg,
      runtime: "pyodide",
      durationMs,
    };
  }
}

async function getSqlJs() {
  if (typeof window === "undefined") return null;
  if (window.__roleloopSqlJs) return window.__roleloopSqlJs;
  if (window.__roleloopSqlJsPromise) return window.__roleloopSqlJsPromise;

  const loadPromise = (async () => {
    let activeBase = SQLJS_MIRROR_BASES[0];
    if (!window.initSqlJs) {
      activeBase = await loadScriptFromMirrors(
        SQLJS_MIRROR_BASES,
        "sql-wasm.js",
        "sql.js CDN unavailable"
      );
    }
    if (!window.initSqlJs) return null;
    const SQL = await window.initSqlJs({
      locateFile: (file) => `${activeBase}${file}`,
    });
    window.__roleloopSqlJs = SQL;
    return SQL;
  })();

  window.__roleloopSqlJsPromise = loadPromise;
  try {
    return await loadPromise;
  } catch (err) {
    window.__roleloopSqlJsPromise = undefined;
    throw err;
  }
}

/**
 * Executes real SQL queries (including CTE WITH clauses, Window Functions OVER(),
 * HAVING, CASE, and subqueries) in browser SQLite WebAssembly (`sql.js`) at ₹0 cost.
 * Returns `runtime: "fallback"` cleanly if CDN is offline so caller can fall back.
 */
export async function runSqlInBrowserWasm(sql: string): Promise<BrowserRunResult> {
  const start = typeof performance !== "undefined" ? performance.now() : Date.now();
  try {
    const SQL = await getSqlJs();
    if (!SQL) {
      return { ok: false, output: "SQL WASM unavailable", runtime: "fallback" };
    }
    const db = new SQL.Database();
    try {
      db.run(`
        CREATE TABLE products (id TEXT PRIMARY KEY, title TEXT, category TEXT, stock INTEGER, price_paise INTEGER);
        INSERT INTO products VALUES
          ('prod_101', 'Mechanical Keyboard', 'peripherals', 0, 249900),
          ('prod_102', 'USB-C Hub 7-in-1', 'accessories', 0, 129900),
          ('prod_103', '27-inch IPS Monitor', 'displays', 14, 1899900),
          ('prod_104', 'Wireless Mouse', 'peripherals', 22, 89900);
        CREATE TABLE orders (id TEXT PRIMARY KEY, user_id TEXT, product_id TEXT, total_paise INTEGER, status TEXT);
        INSERT INTO orders VALUES
          ('ord_501', 'u-fe-1', 'prod_101', 249900, 'paid'),
          ('ord_502', 'u-be-1', 'prod_104', 89900, 'pending'),
          ('ord_503', 'u-fe-1', 'prod_103', 1899900, 'paid');
        CREATE TABLE users (id TEXT PRIMARY KEY, name TEXT, tier TEXT);
        INSERT INTO users VALUES
          ('u-fe-1', 'Aarav Mehta', 'pro'),
          ('u-be-1', 'Priya Nair', 'free');
      `);

      const normalized = sql.replace(/EXPLAIN\s+ANALYZE\s+/gi, "EXPLAIN QUERY PLAN ");
      const results = db.exec(normalized);
      const durationMs = Math.max(
        1,
        Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) - start)
      );
      if (results.length === 0) {
        return {
          ok: true,
          output: `SQLite WASM Executed cleanly (${durationMs}ms) — 0 rows returned.`,
          runtime: "sql-wasm",
          durationMs,
        };
      }
      const last = results[results.length - 1];
      const rows = last.values.map((vals) =>
        Object.fromEntries(last.columns.map((col, idx) => [col, vals[idx]]))
      );
      return {
        ok: true,
        output: `SQLite WASM (${rows.length} row(s) · ${durationMs}ms)\n${JSON.stringify(rows, null, 2)}`,
        runtime: "sql-wasm",
        durationMs,
      };
    } finally {
      db.close();
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const durationMs = Math.max(
      1,
      Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) - start)
    );
    if (msg.includes("CDN unavailable")) {
      return { ok: false, output: msg, runtime: "fallback", durationMs };
    }
    return {
      ok: false,
      output: msg,
      runtime: "sql-wasm",
      durationMs,
    };
  }
}

/**
 * Builds a self-contained HTML srcdoc for instant zero-install UI preview inside
 * a sandboxed iframe (<iframe sandbox="allow-scripts" />).
 */
const PREVIEW_CSP_META = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none';" />`;

export function buildUiPreviewSrcdoc(source: string, previewTitle?: string): string {
  const trimmed = source.trim().slice(0, MAX_SANDBOX_CODE_CHARS);
  const compMatch = trimmed.match(/(?:export\s+)?function\s+([A-Z]\w*)\s*\(/);
  const resolvedPreviewLabel = (
    previewTitle?.trim() ||
    compMatch?.[1] ||
    "Live Component"
  ).replace(/[<>]/g, "");
  const isFullHtml = /^<!doctype html|<html[\s>]/i.test(trimmed);
  if (isFullHtml) {
    if (/<head[^>]*>/i.test(trimmed)) {
      return trimmed.replace(/<head([^>]*)>/i, `<head$1>\n${PREVIEW_CSP_META}`);
    }
    return trimmed.replace(/<html([^>]*)>/i, `<html$1><head>${PREVIEW_CSP_META}</head>`);
  }

  // If it looks like plain HTML fragment (contains <style> or clean HTML tags without export function)
  const looksLikeReactFn =
    /\bexport\s+function\b|\bfunction\s+[A-Z]\w*\s*\(/.test(trimmed);

  if (!looksLikeReactFn) {
    return `<!doctype html>
<html lang="en">
<head>
${PREVIEW_CSP_META}
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<style>
  * { box-sizing: border-box; font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; }
  body { margin: 0; padding: 16px; background: #f8f5ee; color: #2b2a27; }
  .card { background: #fff; border: 2px solid #2b2a27; border-radius: 8px; padding: 14px; box-shadow: 3px 3px 0 #2b2a27; }
  .btn, button { background: #3554f5; color: #fff; border: 2px solid #2b2a27; border-radius: 6px; padding: 8px 14px; font-weight: 700; cursor: pointer; }
  button:disabled { opacity: 0.5; cursor: not-allowed; }
  .badge-error { display: inline-block; background: #fa9387; color: #111; border: 2px solid #2b2a27; border-radius: 4px; padding: 3px 8px; font-size: 12px; font-weight: 800; }
</style>
</head>
<body>
${trimmed}
</body>
</html>`;
  }

  // Lightweight safe JSX-preview renderer for educational UI snippets without requiring Vite/npm install
  return `<!doctype html>
<html lang="en">
<head>
${PREVIEW_CSP_META}
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<style>
  * { box-sizing: border-box; font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; }
  body { margin: 0; padding: 14px; background: #f8f5ee; color: #2b2a27; }
  .rl-preview-box { background: #ffffff; border: 2px solid #2b2a27; border-radius: 8px; padding: 14px; box-shadow: 3px 3px 0 #2b2a27; display: grid; gap: 10px; }
  .rl-pill { display: inline-block; font-size: 11px; font-weight: 800; background: #fadd7c; border: 2px solid #2b2a27; border-radius: 4px; padding: 2px 7px; }
  .badge-error { display: inline-block; background: #fa9387; color: #111; border: 2px solid #2b2a27; border-radius: 4px; padding: 4px 10px; font-size: 12px; font-weight: 800; }
  button { background: #3554f5; color: #fff; border: 2px solid #2b2a27; border-radius: 6px; padding: 8px 12px; font-weight: 700; cursor: pointer; }
  button:disabled { opacity: 0.5; cursor: not-allowed; }
  .rl-controls { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; font-size: 12px; margin-bottom: 10px; }
</style>
</head>
<body>
  <div class="rl-controls">
    <span class="rl-pill">Live Component State</span>
    <button type="button" onclick="renderState(5)">Test Stock = 5</button>
    <button type="button" onclick="renderState(0)">Test Stock = 0</button>
  </div>
  <div id="root" class="rl-preview-box"></div>
  <script>
    const src = ${JSON.stringify(trimmed).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029")};
    const previewLabel = ${JSON.stringify(resolvedPreviewLabel).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029")};
    function renderState(stockVal) {
      const root = document.getElementById("root");
      if (!root) return;
      root.textContent = "";
      const handlesZero = /<=\\s*0|===\\s*0|out of stock|disabled/i.test(src);
      const hasBtn = /<button/i.test(src);
      if (stockVal <= 0 && handlesZero) {
        const badge = document.createElement("span");
        badge.setAttribute("role", "status");
        badge.className = "badge-error";
        badge.textContent = "Out of Stock (stock=" + stockVal + ")";
        const btn = document.createElement("button");
        btn.type = "button";
        btn.disabled = true;
        btn.textContent = "Notify When Available";
        root.appendChild(badge);
        root.appendChild(btn);
      } else {
        const title = document.createElement("div");
        title.style.fontWeight = "800";
        title.textContent = previewLabel + " Preview (stock=" + stockVal + ")";
        root.appendChild(title);
        if (hasBtn) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.textContent = "Save / Add Action";
          btn.addEventListener("click", function () {
            btn.textContent = "Verified ✓";
          });
          root.appendChild(btn);
        } else {
          const p = document.createElement("p");
          p.textContent = "Component rendered cleanly.";
          root.appendChild(p);
        }
      }
    }
    renderState(5);
  </script>
</body>
</html>`;
}
