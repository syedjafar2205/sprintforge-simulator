export type OaLanguage = "js" | "python";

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
  prompt: string;
  starterCode: string;
  cases: OaTestCase[];
}

export interface OaJudgeOutcome {
  found: boolean;
  passed: number;
  total: number;
  allPassed: boolean;
  firstFailure?: string;
}

export const OA_CHALLENGES: OaChallenge[] = [
  {
    id: "oa-two-sum-js",
    title: "1. Two-Sum Order Pairs (JS)",
    lang: "js",
    difficulty: "Easy",
    prompt:
      "Implement solve(nums, target) returning sorted 0-based indices [i, j] (i < j) whose values sum to target, or [] if none.",
    starterCode: `function solve(nums, target) {\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    const need = target - nums[i];\n    if (seen.has(need)) return [seen.get(need), i];\n    seen.set(nums[i], i);\n  }\n  return [];\n}`,
    cases: [
      { label: "Sample 1", argsJson: "[[2, 7, 11, 15], 9]", expectedJson: "[0, 1]", hidden: false },
      { label: "Sample 2", argsJson: "[[3, 2, 4], 6]", expectedJson: "[1, 2]", hidden: false },
      { label: "Hidden 1 (Negatives)", argsJson: "[[-5, 1, 9, 12], 4]", expectedJson: "[0, 2]", hidden: true },
      { label: "Hidden 2 (Duplicates)", argsJson: "[[3, 3], 6]", expectedJson: "[0, 1]", hidden: true },
    ],
  },
  {
    id: "oa-valid-brackets-js",
    title: "2. Balanced API Brackets (JS)",
    lang: "js",
    difficulty: "Easy",
    prompt:
      "Implement solve(s) returning true if (), {}, [] brackets are properly closed and nested, else false.",
    starterCode: `function solve(s) {\n  const pairs = { ")": "(", "}": "{", "]": "[" };\n  const stack = [];\n  for (const ch of s) {\n    if (ch === "(" || ch === "{" || ch === "[") stack.push(ch);\n    else if (pairs[ch] && stack.pop() !== pairs[ch]) return false;\n  }\n  return stack.length === 0;\n}`,
    cases: [
      { label: "Sample 1", argsJson: '["({[]})"]', expectedJson: "true", hidden: false },
      { label: "Sample 2", argsJson: '["([)]"]', expectedJson: "false", hidden: false },
      { label: "Hidden 1 (Unclosed)", argsJson: '["((("]', expectedJson: "false", hidden: true },
      { label: "Hidden 2 (Empty)", argsJson: '[""]', expectedJson: "true", hidden: true },
    ],
  },
  {
    id: "oa-rate-window-js",
    title: "3. Campus NAT Rate Window (JS)",
    lang: "js",
    difficulty: "Medium",
    prompt:
      "Given sorted timestamps (seconds), limit, and windowSec, implement solve(timestamps, limit, windowSec) returning how many requests succeed without exceeding limit inside [t - windowSec + 1, t].",
    starterCode: `function solve(timestamps, limit, windowSec) {\n  const q = [];\n  let ok = 0;\n  for (const t of timestamps) {\n    while (q.length && q[0] <= t - windowSec) q.shift();\n    if (q.length < limit) { q.push(t); ok++; }\n  }\n  return ok;\n}`,
    cases: [
      { label: "Sample 1", argsJson: "[[1, 1, 2, 12], 2, 10]", expectedJson: "3", hidden: false },
      { label: "Sample 2", argsJson: "[[0, 0, 0], 1, 5]", expectedJson: "1", hidden: false },
      { label: "Hidden 1 (Boundary)", argsJson: "[[1, 5, 11, 15], 2, 10]", expectedJson: "4", hidden: true },
      { label: "Hidden 2 (Zero limit)", argsJson: "[[1, 2, 3], 0, 5]", expectedJson: "0", hidden: true },
    ],
  },
  {
    id: "oa-dedup-sorted-py",
    title: "4. Deduplicate Log IDs (Python)",
    lang: "python",
    difficulty: "Easy",
    prompt:
      "Implement solve(items) in Python returning a new list with duplicate log IDs removed while preserving first-seen order.",
    starterCode: `def solve(items):\n    seen = set()\n    out = []\n    for x in items:\n        if x not in seen:\n            seen.add(x)\n            out.append(x)\n    return out`,
    cases: [
      { label: "Sample 1", argsJson: '["a", "b", "a", "c"]', expectedJson: '["a", "b", "c"]', hidden: false },
      { label: "Sample 2", argsJson: "[1, 1, 2, 1]", expectedJson: "[1, 2]", hidden: false },
      { label: "Hidden 1 (Empty)", argsJson: "[[]]", expectedJson: "[]", hidden: true },
      { label: "Hidden 2 (All Unique)", argsJson: "[10, 20, 30]", expectedJson: "[10, 20, 30]", hidden: true },
    ],
  },
  {
    id: "oa-invoice-paise-py",
    title: "5. Safe Paise Invoice Total (Python)",
    lang: "python",
    difficulty: "Medium",
    prompt:
      "Implement solve(items, coupon_pct) where items is list of [price_paise, qty]. Return integer total paise after floor coupon_pct% discount, or -1 if any item has qty <= 0 or price_paise <= 0 or coupon_pct < 0 or coupon_pct > 90.",
    starterCode: `def solve(items, coupon_pct):\n    if coupon_pct < 0 or coupon_pct > 90:\n        return -1\n    subtotal = 0\n    for price, qty in items:\n        if price <= 0 or qty <= 0:\n            return -1\n        subtotal += price * qty\n    return subtotal - (subtotal * coupon_pct // 100)`,
    cases: [
      { label: "Sample 1", argsJson: "[[[500, 2], [1000, 1]], 10]", expectedJson: "1800", hidden: false },
      { label: "Sample 2", argsJson: "[[[500, 0]], 10]", expectedJson: "-1", hidden: false },
      { label: "Hidden 1 (Coupon > 90)", argsJson: "[[[1000, 1]], 95]", expectedJson: "-1", hidden: true },
      { label: "Hidden 2 (Neg price)", argsJson: "[[[-200, 2]], 0]", expectedJson: "-1", hidden: true },
    ],
  },
  {
    id: "oa-anagram-py",
    title: "6. Service Signature Anagram (Python)",
    lang: "python",
    difficulty: "Easy",
    prompt:
      "Implement solve(a, b) returning True if strings a and b are anagrams ignoring spaces and ASCII letter casing.",
    starterCode: `def solve(a, b):\n    norm_a = sorted(a.replace(" ", "").lower())\n    norm_b = sorted(b.replace(" ", "").lower())\n    return norm_a == norm_b`,
    cases: [
      { label: "Sample 1", argsJson: '["Listen", "Silent"]', expectedJson: "true", hidden: false },
      { label: "Sample 2", argsJson: '["Dormitory", "Dirty room"]', expectedJson: "true", hidden: false },
      { label: "Hidden 1 (Mismatch)", argsJson: '["RoleLoop", "LoopRolex"]', expectedJson: "false", hidden: true },
      { label: "Hidden 2 (Different counts)", argsJson: '["aabb", "ababx"]', expectedJson: "false", hidden: true },
    ],
  },
];

function wrapNestedListArgIfNeeded(challengeId: string, argsJson: string): string {
  // Challenge 4 passes a single list as its argument
  if (challengeId === "oa-dedup-sorted-py") {
    if (argsJson === "[[]]") return "[[]]";
    return `[${argsJson}]`;
  }
  return argsJson;
}

export function buildOaJudgeScript(
  challenge: OaChallenge,
  studentCode: string
): string {
  const casesPayload = JSON.stringify(
    challenge.cases.map((c) => ({
      label: c.label,
      args: JSON.parse(wrapNestedListArgIfNeeded(challenge.id, c.argsJson)) as unknown[],
      expected: JSON.parse(c.expectedJson) as unknown,
      hidden: c.hidden,
    }))
  );

  if (challenge.lang === "js") {
    return `${studentCode}

;(function() {
  const __cases = ${casesPayload};
  let __passed = 0;
  let __firstFailure = "";
  for (let i = 0; i < __cases.length; i++) {
    const c = __cases[i];
    try {
      const actual = solve(...c.args);
      const ok = JSON.stringify(actual) === JSON.stringify(c.expected);
      if (ok) {
        __passed++;
      } else if (!__firstFailure) {
        __firstFailure = c.hidden
          ? c.label + " failed (hidden test assertion mismatch)"
          : c.label + " expected " + JSON.stringify(c.expected) + " got " + JSON.stringify(actual);
      }
    } catch (err) {
      if (!__firstFailure) {
        __firstFailure = c.label + " threw " + (err && err.message ? err.message : String(err));
      }
    }
  }
  console.log("__OA_RESULT__:" + JSON.stringify({
    passed: __passed,
    total: __cases.length,
    allPassed: __passed === __cases.length,
    firstFailure: __firstFailure || undefined
  }));
})();`;
  }

  return `${studentCode}

import json as __oa_json
__oa_cases = __oa_json.loads(${JSON.stringify(casesPayload)})
__oa_passed = 0
__oa_first_failure = ""
for __c in __oa_cases:
    try:
        __actual = solve(*__c["args"])
        if __actual == __c["expected"]:
            __oa_passed += 1
        elif not __oa_first_failure:
            if __c["hidden"]:
                __oa_first_failure = f'{__c["label"]} failed (hidden test assertion mismatch)'
            else:
                __oa_first_failure = f'{__c["label"]} expected {__c["expected"]} got {__actual}'
    except Exception as __e:
        if not __oa_first_failure:
            __oa_first_failure = f'{__c["label"]} raised {__e}'
print("__OA_RESULT__:" + __oa_json.dumps({
    "passed": __oa_passed,
    "total": len(__oa_cases),
    "allPassed": __oa_passed == len(__oa_cases),
    "firstFailure": __oa_first_failure or None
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
        };
        const passed = Number(parsed.passed ?? 0);
        const total = Number(parsed.total ?? 0);
        return {
          found: true,
          passed,
          total,
          allPassed: Boolean(parsed.allPassed),
          firstFailure: parsed.firstFailure ?? undefined,
        };
      } catch {
        // Ignore malformed marker line
      }
    }
  }
  return { found: false, passed: 0, total: 0, allPassed: false };
}
