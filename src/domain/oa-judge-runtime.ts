import { prepareJavaForSandbox } from "./browser-runner";
import { executeSandboxSql } from "./sql-sandbox";

export type OaLanguage = "js" | "python" | "sql" | "java";

export interface OaTestCase {
  label: string;
  argsJson: string;
  expectedJson: string;
  hidden: boolean;
}

export interface OaChallenge {
  id: string;
  title: string;
  lang: OaLanguage;
  difficulty: "Easy" | "Medium";
  pattern?: string;
  prompt: string;
  starterCode: string;
  referenceSolution: string;
  cases: OaTestCase[];
}

export type PublicOaChallenge = Omit<OaChallenge, "referenceSolution"> & {
  referenceSolution?: string;
};

export interface OaJudgeCaseLog {
  label: string;
  passed: boolean;
  inputSummary: string;
  expectedSummary: string;
  actualSummary: string;
  hidden: boolean;
}

export interface OaJudgeOutcome {
  found: boolean;
  passed: number;
  total: number;
  allPassed: boolean;
  firstFailure?: string;
  stdout?: string;
  caseLogs?: OaJudgeCaseLog[];
}

export function judgeSqlOaChallenge(
  challenge: PublicOaChallenge,
  studentSql: string
): OaJudgeOutcome {
  let passed = 0;
  let firstFailure: string | undefined;
  const caseLogs: OaJudgeCaseLog[] = [];

  for (const c of challenge.cases) {
    const setupStmts = JSON.parse(c.argsJson) as string[];
    const expectedRows = JSON.parse(c.expectedJson) as Array<Record<string, string | number>>;
    const res = executeSandboxSql(studentSql, setupStmts);
    const inputSummary = c.hidden
      ? "[hidden SQL dataset]"
      : `${setupStmts.length} setup SQL statement(s)`;
    const expectedSummary = c.hidden
      ? "Hidden expected result set"
      : JSON.stringify(expectedRows).slice(0, 90);
    if (!res.ok) {
      caseLogs.push({
        label: c.label,
        passed: false,
        hidden: c.hidden,
        inputSummary,
        expectedSummary,
        actualSummary: `SQL error: ${res.error ?? "execution failed"}`,
      });
      if (!firstFailure) {
        firstFailure = c.hidden
          ? `${c.label} failed (SQL error on hidden data)`
          : `${c.label}: ${res.error ?? "SQL error"}`;
      }
      continue;
    }
    const actualNorm = JSON.stringify(res.rows);
    const expectedNorm = JSON.stringify(expectedRows);
    if (actualNorm === expectedNorm) {
      passed++;
      caseLogs.push({
        label: c.label,
        passed: true,
        hidden: c.hidden,
        inputSummary,
        expectedSummary: c.hidden ? "Matched hidden rows" : expectedSummary,
        actualSummary: c.hidden ? "Matched hidden rows" : actualNorm.slice(0, 90),
      });
    } else {
      caseLogs.push({
        label: c.label,
        passed: false,
        hidden: c.hidden,
        inputSummary,
        expectedSummary,
        actualSummary: c.hidden ? "Hidden row mismatch" : actualNorm.slice(0, 90),
      });
      if (!firstFailure) {
        firstFailure = c.hidden
          ? `${c.label} failed (hidden dataset assertion mismatch)`
          : `${c.label} expected ${expectedNorm} got ${actualNorm}`;
      }
    }
  }

  return {
    found: true,
    passed,
    total: challenge.cases.length,
    allPassed: passed === challenge.cases.length,
    firstFailure,
    caseLogs,
  };
}

function buildJsJudgeLoop(casesPayload: string, missingSolveMsg: string): string {
  return `  const __cases = ${casesPayload};
  const __truncate = (val) => {
    try {
      if (val === undefined) return "undefined";
      const s = typeof val === "string" ? val : JSON.stringify(val);
      if (s === undefined) return "undefined";
      return s.length > 90 ? s.slice(0, 87) + "..." : s;
    } catch {
      return String(val);
    }
  };
  let __passed = 0;
  let __firstFailure = "";
  const __caseLogs = [];
  for (let i = 0; i < __cases.length; i++) {
    const c = __cases[i];
    const inputSummary = c.hidden ? "[hidden edge-case input]" : __truncate(c.args);
    const expectedSummary = c.hidden ? "Hidden expected output" : __truncate(c.expected);
    try {
      const fn = typeof solve === "function" ? solve : null;
      if (!fn) throw new Error(${JSON.stringify(missingSolveMsg)});
      const actual = fn(...c.args);
      const ok = JSON.stringify(actual) === JSON.stringify(c.expected);
      if (ok) {
        __passed++;
        __caseLogs.push({
          label: c.label,
          passed: true,
          hidden: Boolean(c.hidden),
          inputSummary,
          expectedSummary: c.hidden ? "Matched hidden check" : expectedSummary,
          actualSummary: c.hidden ? "Matched hidden check" : __truncate(actual)
        });
      } else {
        __caseLogs.push({
          label: c.label,
          passed: false,
          hidden: Boolean(c.hidden),
          inputSummary,
          expectedSummary,
          actualSummary: c.hidden ? "Hidden assertion mismatch" : __truncate(actual)
        });
        if (!__firstFailure) {
          __firstFailure = c.hidden
            ? c.label + " failed (hidden test assertion mismatch)"
            : c.label + " expected " + JSON.stringify(c.expected) + " got " + JSON.stringify(actual);
        }
      }
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      __caseLogs.push({
        label: c.label,
        passed: false,
        hidden: Boolean(c.hidden),
        inputSummary,
        expectedSummary,
        actualSummary: "Error: " + msg
      });
      if (!__firstFailure) {
        __firstFailure = c.label + " threw " + msg;
      }
    }
  }
  console.log("__OA_RESULT__:" + JSON.stringify({
    passed: __passed,
    total: __cases.length,
    allPassed: __passed === __cases.length,
    firstFailure: __firstFailure || undefined,
    caseLogs: __caseLogs
  }));`;
}

function rewriteJavaSizeCalls(js: string): string {
  let out = "";
  let i = 0;
  let quote: string | null = null;
  while (i < js.length) {
    const ch = js[i];
    if (quote) {
      out += ch;
      if (ch === "\\" && i + 1 < js.length) {
        out += js[i + 1];
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
      i++;
      continue;
    }
    if (ch === "/" && js[i + 1] === "/") {
      const end = js.indexOf("\n", i);
      if (end === -1) {
        out += js.slice(i);
        break;
      }
      out += js.slice(i, end);
      i = end;
      continue;
    }
    if (ch === "/" && js[i + 1] === "*") {
      const end = js.indexOf("*/", i + 2);
      if (end === -1) {
        out += js.slice(i);
        break;
      }
      out += js.slice(i, end + 2);
      i = end + 2;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      out += ch;
      i++;
      continue;
    }
    if (ch === ".") {
      const match = js.slice(i).match(/^\.size\s*\(\s*\)/);
      if (match) {
        out += ".__size()";
        i += match[0].length;
        continue;
      }
    }
    out += ch;
    i++;
  }
  return out;
}

export function buildOaJudgeScript(
  challenge: PublicOaChallenge,
  studentCode: string
): string {
  const casesPayload = JSON.stringify(
    challenge.cases.map((c) => ({
      label: c.label,
      args: JSON.parse(c.argsJson) as unknown[],
      expected: JSON.parse(c.expectedJson) as unknown,
      hidden: c.hidden,
    }))
  );

  if (challenge.lang === "java") {
    const prep = prepareJavaForSandbox(studentCode);
    if (!prep.ok) {
      return `console.log("__OA_RESULT__:" + JSON.stringify({ passed: 0, total: ${challenge.cases.length}, allPassed: false, firstFailure: ${JSON.stringify(prep.error)} }));`;
    }
    const javaJs = rewriteJavaSizeCalls(prep.js);
    return `
;(function() {
  const Arrays = {
    sort: (arr) => Array.isArray(arr) ? arr.sort((a, b) => (typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b)))) : arr,
    toString: (arr) => JSON.stringify(arr),
    fill: (arr, val) => arr.fill(val),
    asList: (...items) => new ArrayList(...items)
  };
  const __defaultCmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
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
    offer(v) { super.push(v); return true; }
    offerLast(v) { super.push(v); return true; }
    add(v) { super.push(v); return true; }
    addLast(v) { super.push(v); }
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
    __size() { return this.length; }
  }
  class PriorityQueue {
    constructor(cmp) {
      this._items = [];
      this._cmp = typeof cmp === "function" ? cmp : __defaultCmp;
    }
    offer(v) { this._items.push(v); this._items.sort(this._cmp); return true; }
    add(v) { return this.offer(v); }
    poll() { return this._items.shift(); }
    peek() { return this._items[0]; }
    isEmpty() { return this._items.length === 0; }
    size() { return this._items.length; }
    __size() { return this._items.length; }
  }
  const Collections = {
    sort: (list, cmp) => Array.isArray(list) ? list.sort(typeof cmp === "function" ? cmp : __defaultCmp) : list,
    reverseOrder: () => (a, b) => (typeof a === "number" && typeof b === "number" ? b - a : String(b).localeCompare(String(a))),
    reverse: (list) => Array.isArray(list) ? list.reverse() : list,
    max: (list) => Math.max(...list),
    min: (list) => Math.min(...list),
    swap: (list, i, j) => { const t = list[i]; list[i] = list[j]; list[j] = t; }
  };
  const Character = {
    isDigit: (c) => /^\\d$/.test(String(c)),
    isLetter: (c) => /^[A-Za-z]$/.test(String(c)),
    isLetterOrDigit: (c) => /^[A-Za-z0-9]$/.test(String(c)),
    isWhitespace: (c) => /^\\s$/.test(String(c)),
    toLowerCase: (c) => String(c).toLowerCase(),
    toUpperCase: (c) => String(c).toUpperCase()
  };
  class ArrayList extends Array {
    add(v) { this.push(v); return true; }
    get(i) { return this[i]; }
    set(i, v) { this[i] = v; return v; }
    size() { return this.length; }
    __size() { return this.length; }
    isEmpty() { return this.length === 0; }
  }
  class Stack extends Array {
    push(v) { return super.push(v); }
    pop() { return super.pop(); }
    peek() { return this[this.length - 1]; }
    isEmpty() { return this.length === 0; }
    size() { return this.length; }
    __size() { return this.length; }
  }
  class HashMap extends Map {
    put(k, v) { const prev = this.has(k) ? this.get(k) : null; this.set(k, v); return prev; }
    containsKey(k) { return this.has(k); }
    getOrDefault(k, d) { return this.has(k) ? this.get(k) : d; }
    remove(k) { const prev = this.has(k) ? this.get(k) : null; this.delete(k); return prev; }
    __size() { return this.size; }
  }
  class HashSet extends Set {
    add(v) { const had = this.has(v); super.add(v); return !had; }
    contains(v) { return this.has(v); }
    remove(v) { return this.delete(v); }
    __size() { return this.size; }
  }
  const Integer = { parseInt: (s) => parseInt(s, 10), toString: (n) => String(n), MAX_VALUE: 2147483647, MIN_VALUE: -2147483648 };
  const Double = { parseDouble: (s) => parseFloat(s) };
  const StringHelper = String;
  ${javaJs}
${buildJsJudgeLoop(casesPayload, "Write a static solve(...) method inside class Solution.")}
})();`;
  }

  if (challenge.lang === "js") {
    return `${studentCode}

;(function() {
${buildJsJudgeLoop(casesPayload, "Define a solve(...) function.")}
})();`;
  }

  return `${studentCode}

import json as __oa_json
def __oa_fmt(val):
    try:
        s = repr(val) if not isinstance(val, (list, dict, int, float, bool, type(None), str)) else __oa_json.dumps(val)
    except Exception:
        s = str(val)
    return s[:87] + "..." if len(s) > 90 else s

__oa_cases = __oa_json.loads(${JSON.stringify(casesPayload)})
__oa_passed = 0
__oa_first_failure = ""
__oa_logs = []
for __c in __oa_cases:
    __is_hidden = bool(__c.get("hidden"))
    __in_sum = "[hidden edge-case input]" if __is_hidden else __oa_fmt(__c["args"])
    __exp_sum = "Hidden expected output" if __is_hidden else __oa_fmt(__c["expected"])
    try:
        __actual = solve(*__c["args"])
        __ok = (not (isinstance(__actual, bool) ^ isinstance(__c["expected"], bool))) and __actual == __c["expected"]
        if __ok:
            __oa_passed += 1
            __oa_logs.append({
                "label": __c["label"],
                "passed": True,
                "hidden": __is_hidden,
                "inputSummary": __in_sum,
                "expectedSummary": "Matched hidden check" if __is_hidden else __exp_sum,
                "actualSummary": "Matched hidden check" if __is_hidden else __oa_fmt(__actual),
            })
        else:
            __oa_logs.append({
                "label": __c["label"],
                "passed": False,
                "hidden": __is_hidden,
                "inputSummary": __in_sum,
                "expectedSummary": __exp_sum,
                "actualSummary": "Hidden assertion mismatch" if __is_hidden else __oa_fmt(__actual),
            })
            if not __oa_first_failure:
                if __is_hidden:
                    __oa_first_failure = f'{__c["label"]} failed (hidden test assertion mismatch)'
                else:
                    __oa_first_failure = f'{__c["label"]} expected {__c["expected"]} got {__actual}'
    except Exception as __e:
        __oa_logs.append({
            "label": __c["label"],
            "passed": False,
            "hidden": __is_hidden,
            "inputSummary": __in_sum,
            "expectedSummary": __exp_sum,
            "actualSummary": f"Error: {__e}",
        })
        if not __oa_first_failure:
            __oa_first_failure = f'{__c["label"]} raised {__e}'
print("__OA_RESULT__:" + __oa_json.dumps({
    "passed": __oa_passed,
    "total": len(__oa_cases),
    "allPassed": __oa_passed == len(__oa_cases),
    "firstFailure": __oa_first_failure or None,
    "caseLogs": __oa_logs,
}))`;
}

export function parseOaJudgeOutput(rawOutput: string): OaJudgeOutcome {
  const marker = "__OA_RESULT__:";
  const lines = rawOutput.split("\n");
  for (let i = lines.length - 1; i >= 0; i--) {
    const idx = lines[i].indexOf(marker);
    if (idx !== -1) {
      try {
        const parsed = JSON.parse(lines[i].slice(idx + marker.length)) as {
          passed?: number;
          total?: number;
          allPassed?: boolean;
          firstFailure?: string | null;
          caseLogs?: OaJudgeCaseLog[];
        };
        const stdoutLines = lines
          .map((line, lineIdx) => (lineIdx === i ? line.slice(0, idx) : line))
          .map((line) => line.trimEnd())
          .filter((line) => line.length > 0);
        const passed = Number(parsed.passed ?? 0);
        const total = Number(parsed.total ?? 0);
        return {
          found: true,
          passed,
          total,
          allPassed: Boolean(parsed.allPassed),
          firstFailure: parsed.firstFailure ?? undefined,
          stdout: stdoutLines.join("\n"),
          caseLogs: Array.isArray(parsed.caseLogs) ? parsed.caseLogs : undefined,
        };
      } catch {
        // Ignore malformed marker line
      }
    }
  }
  return {
    found: false,
    passed: 0,
    total: 0,
    allPassed: false,
    stdout: rawOutput.trim() || undefined,
  };
}
