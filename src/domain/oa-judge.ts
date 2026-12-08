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

export const OA_CHALLENGES: OaChallenge[] = [
  {
    id: "oa-two-sum-js",
    title: "1. Two-Sum Order Pairs (JS)",
    lang: "js",
    difficulty: "Easy",
    prompt:
      "Implement solve(nums, target) returning sorted 0-based indices [i, j] (i < j) whose values sum to target, or [] if none.",
    starterCode: `function solve(nums, target) {\n  // TODO: return sorted [i, j] with i < j where nums[i] + nums[j] === target\n  return null;\n}`,
    referenceSolution: `function solve(nums, target) {\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    const need = target - nums[i];\n    if (seen.has(need)) return [seen.get(need), i];\n    seen.set(nums[i], i);\n  }\n  return [];\n}`,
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
    starterCode: `function solve(s) {\n  // TODO: return true if brackets (), {}, [] are valid and balanced\n  return null;\n}`,
    referenceSolution: `function solve(s) {\n  const pairs = { ")": "(", "}": "{", "]": "[" };\n  const stack = [];\n  for (const ch of s) {\n    if (ch === "(" || ch === "{" || ch === "[") stack.push(ch);\n    else if (pairs[ch] && stack.pop() !== pairs[ch]) return false;\n  }\n  return stack.length === 0;\n}`,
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
    starterCode: `function solve(timestamps, limit, windowSec) {\n  // TODO: count requests allowed in sliding window [t - windowSec + 1, t]\n  return -1;\n}`,
    referenceSolution: `function solve(timestamps, limit, windowSec) {\n  const q = [];\n  let ok = 0;\n  for (const t of timestamps) {\n    while (q.length && q[0] <= t - windowSec) q.shift();\n    if (q.length < limit) { q.push(t); ok++; }\n  }\n  return ok;\n}`,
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
    starterCode: `def solve(items):\n    # TODO: deduplicate items keeping first-seen order\n    return None`,
    referenceSolution: `def solve(items):\n    seen = set()\n    out = []\n    for x in items:\n        if x not in seen:\n            seen.add(x)\n            out.append(x)\n    return out`,
    cases: [
      { label: "Sample 1", argsJson: '[["a", "b", "a", "c"]]', expectedJson: '["a", "b", "c"]', hidden: false },
      { label: "Sample 2", argsJson: "[[1, 1, 2, 1]]", expectedJson: "[1, 2]", hidden: false },
      { label: "Hidden 1 (Empty)", argsJson: "[[]]", expectedJson: "[]", hidden: true },
      { label: "Hidden 2 (All Unique)", argsJson: "[[10, 20, 30]]", expectedJson: "[10, 20, 30]", hidden: true },
    ],
  },
  {
    id: "oa-invoice-paise-py",
    title: "5. Safe Paise Invoice Total (Python)",
    lang: "python",
    difficulty: "Medium",
    prompt:
      "Implement solve(items, coupon_pct) where items is list of [price_paise, qty]. Return integer total paise after floor coupon_pct% discount, or -1 if any item has qty <= 0 or price_paise <= 0 or coupon_pct < 0 or coupon_pct > 90.",
    starterCode: `def solve(items, coupon_pct):\n    # TODO: compute integer total paise after discount or return -1 on invalid inputs\n    return None`,
    referenceSolution: `def solve(items, coupon_pct):\n    if coupon_pct < 0 or coupon_pct > 90:\n        return -1\n    subtotal = 0\n    for price, qty in items:\n        if price <= 0 or qty <= 0:\n            return -1\n        subtotal += price * qty\n    return subtotal - (subtotal * coupon_pct // 100)`,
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
    starterCode: `def solve(a, b):\n    # TODO: check if strings a and b are anagrams ignoring spaces & casing\n    return None`,
    referenceSolution: `def solve(a, b):\n    norm_a = sorted(a.replace(" ", "").lower())\n    norm_b = sorted(b.replace(" ", "").lower())\n    return norm_a == norm_b`,
    cases: [
      { label: "Sample 1", argsJson: '["Listen", "Silent"]', expectedJson: "true", hidden: false },
      { label: "Sample 2", argsJson: '["Dormitory", "Dirty room"]', expectedJson: "true", hidden: false },
      { label: "Hidden 1 (Mismatch)", argsJson: '["RoleLoop", "LoopRolex"]', expectedJson: "false", hidden: true },
      { label: "Hidden 2 (Different counts)", argsJson: '["aabb", "ababx"]', expectedJson: "false", hidden: true },
    ],
  },
  {
    id: "oa-prefix-range-js",
    title: "7. Prefix Range Revenue Sum (JS)",
    lang: "js",
    difficulty: "Easy",
    pattern: "Prefix Sums",
    prompt:
      "Implement solve(nums, left, right) returning inclusive sum nums[left..right]. Assume valid 0 <= left <= right < nums.length.",
    starterCode: `function solve(nums, left, right) {\n  // TODO: return inclusive sum nums[left..right]\n  return null;\n}`,
    referenceSolution: `function solve(nums, left, right) {\n  const pre = [0];\n  for (const x of nums) pre.push(pre[pre.length - 1] + x);\n  return pre[right + 1] - pre[left];\n}`,
    cases: [
      { label: "Sample 1", argsJson: "[[10, 20, 30, 40], 1, 3]", expectedJson: "90", hidden: false },
      { label: "Sample 2", argsJson: "[[5, 10, 15], 0, 2]", expectedJson: "30", hidden: false },
      { label: "Hidden 1 (Single elem)", argsJson: "[[-4, 9, 2], 1, 1]", expectedJson: "9", hidden: true },
      { label: "Hidden 2 (All negative)", argsJson: "[[-2, -5, -1], 0, 1]", expectedJson: "-7", hidden: true },
    ],
  },
  {
    id: "oa-move-zeroes-js",
    title: "8. Move Idle Zeroes Right (JS)",
    lang: "js",
    difficulty: "Easy",
    pattern: "Two Pointers",
    prompt:
      "Implement solve(nums) returning array with all zeroes shifted to the end while keeping non-zero order.",
    starterCode: `function solve(nums) {\n  // TODO: return new array with zeroes shifted right while keeping order\n  return null;\n}`,
    referenceSolution: `function solve(nums) {\n  const arr = [...nums];\n  let w = 0;\n  for (let r = 0; r < arr.length; r++) {\n    if (arr[r] !== 0) { [arr[w], arr[r]] = [arr[r], arr[w]]; w++; }\n  }\n  return arr;\n}`,
    cases: [
      { label: "Sample 1", argsJson: "[[0, 1, 0, 3, 12]]", expectedJson: "[1, 3, 12, 0, 0]", hidden: false },
      { label: "Sample 2", argsJson: "[[0]]", expectedJson: "[0]", hidden: false },
      { label: "Hidden 1 (All zero)", argsJson: "[[0, 0, 2]]", expectedJson: "[2, 0, 0]", hidden: true },
      { label: "Hidden 2 (No zeroes)", argsJson: "[[4, 5]]", expectedJson: "[4, 5]", hidden: true },
    ],
  },
  {
    id: "oa-max-window-js",
    title: "9. Peak K-Window Requests (JS)",
    lang: "js",
    difficulty: "Easy",
    pattern: "Sliding Window",
    prompt:
      "Implement solve(arr, k) returning maximum sum among all contiguous subarrays of fixed size k.",
    starterCode: `function solve(arr, k) {\n  // TODO: return max sum of any contiguous window of length k\n  return null;\n}`,
    referenceSolution: `function solve(arr, k) {\n  let sum = 0;\n  for (let i = 0; i < k; i++) sum += arr[i];\n  let best = sum;\n  for (let i = k; i < arr.length; i++) {\n    sum += arr[i] - arr[i - k];\n    best = Math.max(best, sum);\n  }\n  return best;\n}`,
    cases: [
      { label: "Sample 1", argsJson: "[[2, 1, 5, 1, 3, 2], 3]", expectedJson: "9", hidden: false },
      { label: "Sample 2", argsJson: "[[-5, -2, -9], 2]", expectedJson: "-7", hidden: false },
      { label: "Hidden 1 (k=1)", argsJson: "[[4, 9, 2], 1]", expectedJson: "9", hidden: true },
      { label: "Hidden 2 (k=len)", argsJson: "[[1, 2, 3], 3]", expectedJson: "6", hidden: true },
    ],
  },
  {
    id: "oa-longest-unique-js",
    title: "10. Longest Unique Token Stretch (JS)",
    lang: "js",
    difficulty: "Medium",
    pattern: "Sliding Window",
    prompt:
      "Implement solve(s) returning length of longest substring without repeating characters.",
    starterCode: `function solve(s) {\n  // TODO: return max length of substring without duplicate characters\n  return -1;\n}`,
    referenceSolution: `function solve(s) {\n  let left = 0, best = 0;\n  const seen = new Map();\n  for (let r = 0; r < s.length; r++) {\n    if (seen.has(s[r]) && seen.get(s[r]) >= left) left = seen.get(s[r]) + 1;\n    seen.set(s[r], r);\n    best = Math.max(best, r - left + 1);\n  }\n  return best;\n}`,
    cases: [
      { label: "Sample 1", argsJson: '["abcabcbb"]', expectedJson: "3", hidden: false },
      { label: "Sample 2", argsJson: '["bbbbb"]', expectedJson: "1", hidden: false },
      { label: "Hidden 1 (Empty)", argsJson: '[""]', expectedJson: "0", hidden: true },
      { label: "Hidden 2 (Overlap jump)", argsJson: '["abba"]', expectedJson: "2", hidden: true },
    ],
  },
  {
    id: "oa-next-greater-js",
    title: "11. Next Spike Monotonic Stack (JS)",
    lang: "js",
    difficulty: "Medium",
    pattern: "Monotonic Stack",
    prompt:
      "Given nums, implement solve(nums) returning array where res[i] is the next strictly greater element to the right, or -1 if none.",
    starterCode: `function solve(nums) {\n  // TODO: return array of next strictly greater element to the right, or -1\n  return null;\n}`,
    referenceSolution: `function solve(nums) {\n  const res = Array(nums.length).fill(-1);\n  const st = [];\n  for (let i = 0; i < nums.length; i++) {\n    while (st.length && nums[st[st.length - 1]] < nums[i]) res[st.pop()] = nums[i];\n    st.push(i);\n  }\n  return res;\n}`,
    cases: [
      { label: "Sample 1", argsJson: "[[2, 1, 5, 3]]", expectedJson: "[5, 5, -1, -1]", hidden: false },
      { label: "Sample 2", argsJson: "[[4, 3, 2, 1]]", expectedJson: "[-1, -1, -1, -1]", hidden: false },
      { label: "Hidden 1 (Sorted asc)", argsJson: "[[1, 2, 3]]", expectedJson: "[2, 3, -1]", hidden: true },
      { label: "Hidden 2 (Duplicates)", argsJson: "[[2, 2, 5]]", expectedJson: "[5, 5, -1]", hidden: true },
    ],
  },
  {
    id: "oa-binary-search-js",
    title: "12. First Commit Occurrence Bound (JS)",
    lang: "js",
    difficulty: "Easy",
    pattern: "Binary Search",
    prompt:
      "Implement solve(arr, target) returning leftmost 0-based index of target in sorted arr, or -1 if absent.",
    starterCode: `function solve(arr, target) {\n  // TODO: binary search leftmost index of target in sorted arr, else -1\n  return null;\n}`,
    referenceSolution: `function solve(arr, target) {\n  let l = 0, r = arr.length - 1, ans = -1;\n  while (l <= r) {\n    const m = l + Math.floor((r - l) / 2);\n    if (arr[m] >= target) { if (arr[m] === target) ans = m; r = m - 1; }\n    else l = m + 1;\n  }\n  return ans;\n}`,
    cases: [
      { label: "Sample 1", argsJson: "[[1, 5, 5, 5, 9], 5]", expectedJson: "1", hidden: false },
      { label: "Sample 2", argsJson: "[[1, 2, 3], 4]", expectedJson: "-1", hidden: false },
      { label: "Hidden 1 (Empty)", argsJson: "[[], 1]", expectedJson: "-1", hidden: true },
      { label: "Hidden 2 (At index 0)", argsJson: "[[2, 2, 4], 2]", expectedJson: "0", hidden: true },
    ],
  },
  {
    id: "oa-rotated-search-js",
    title: "13. Rotated Shard Lookup (JS)",
    lang: "js",
    difficulty: "Medium",
    pattern: "Binary Search",
    prompt:
      "Implement solve(nums, target) searching rotated distinct sorted array nums in O(log n), returning index or -1.",
    starterCode: `function solve(nums, target) {\n  // TODO: search rotated distinct sorted array in O(log n), else -1\n  return -1;\n}`,
    referenceSolution: `function solve(nums, target) {\n  let l = 0, r = nums.length - 1;\n  while (l <= r) {\n    const m = l + Math.floor((r - l) / 2);\n    if (nums[m] === target) return m;\n    if (nums[l] <= nums[m]) {\n      if (nums[l] <= target && target < nums[m]) r = m - 1; else l = m + 1;\n    } else {\n      if (nums[m] < target && target <= nums[r]) l = m + 1; else r = m - 1;\n    }\n  }\n  return -1;\n}`,
    cases: [
      { label: "Sample 1", argsJson: "[[4, 5, 6, 7, 0, 1, 2], 0]", expectedJson: "4", hidden: false },
      { label: "Sample 2", argsJson: "[[3, 1], 1]", expectedJson: "1", hidden: false },
      { label: "Hidden 1 (Missing)", argsJson: "[[4, 5, 6, 7, 0, 1, 2], 3]", expectedJson: "-1", hidden: true },
      { label: "Hidden 2 (Unrotated)", argsJson: "[[1, 2, 3], 2]", expectedJson: "1", hidden: true },
    ],
  },
  {
    id: "oa-ship-capacity-js",
    title: "14. Min Daily Worker Capacity (JS)",
    lang: "js",
    difficulty: "Medium",
    pattern: "Binary Search on Answer",
    prompt:
      "Implement solve(weights, days) returning minimum single-batch capacity to ship weights in order within `days`.",
    starterCode: `function solve(weights, days) {\n  // TODO: binary search minimum capacity to ship weights within days\n  return -1;\n}`,
    referenceSolution: `function solve(weights, days) {\n  let l = Math.max(...weights), r = weights.reduce((a, b) => a + b, 0), ans = r;\n  const ok = (cap) => {\n    let d = 1, cur = 0;\n    for (const w of weights) { if (cur + w > cap) { d++; cur = 0; } cur += w; }\n    return d <= days;\n  };\n  while (l <= r) {\n    const m = l + Math.floor((r - l) / 2);\n    if (ok(m)) { ans = m; r = m - 1; } else l = m + 1;\n  }\n  return ans;\n}`,
    cases: [
      { label: "Sample 1", argsJson: "[[1, 2, 3, 4, 5], 2]", expectedJson: "9", hidden: false },
      { label: "Sample 2", argsJson: "[[3, 2, 2, 4, 1, 4], 3]", expectedJson: "6", hidden: false },
      { label: "Hidden 1 (1 day)", argsJson: "[[5, 5, 5], 1]", expectedJson: "15", hidden: true },
      { label: "Hidden 2 (n days)", argsJson: "[[10, 2, 3], 3]", expectedJson: "10", hidden: true },
    ],
  },
  {
    id: "oa-count-islands-js",
    title: "15. Cluster Islands Flood Fill (JS)",
    lang: "js",
    difficulty: "Medium",
    pattern: "DFS / Matrices",
    prompt:
      "Implement solve(grid) counting connected 4-directional components of 1s in 2D grid of 0s and 1s.",
    starterCode: `function solve(grid) {\n  // TODO: count connected 4-directional islands of 1s\n  return -1;\n}`,
    referenceSolution: `function solve(grid) {\n  if (!grid.length) return 0;\n  const g = grid.map((r) => [...r]);\n  let res = 0;\n  const dfs = (r, c) => {\n    if (r < 0 || c < 0 || r >= g.length || c >= g[0].length || g[r][c] !== 1) return;\n    g[r][c] = 0;\n    dfs(r + 1, c); dfs(r - 1, c); dfs(r, c + 1); dfs(r, c - 1);\n  };\n  for (let r = 0; r < g.length; r++) for (let c = 0; c < g[0].length; c++) {\n    if (g[r][c] === 1) { res++; dfs(r, c); }\n  }\n  return res;\n}`,
    cases: [
      { label: "Sample 1", argsJson: "[[[1,1,0],[0,1,0],[0,0,1]]]", expectedJson: "2", hidden: false },
      { label: "Sample 2", argsJson: "[[[0,0],[0,0]]]", expectedJson: "0", hidden: false },
      { label: "Hidden 1 (All 1s)", argsJson: "[[[1,1],[1,1]]]", expectedJson: "1", hidden: true },
      { label: "Hidden 2 (Diagonal)", argsJson: "[[[1,0],[0,1]]]", expectedJson: "2", hidden: true },
    ],
  },
  {
    id: "oa-merge-intervals-js",
    title: "16. Merge Busy Time Windows (JS)",
    lang: "js",
    difficulty: "Medium",
    pattern: "Greedy & Intervals",
    prompt:
      "Implement solve(intervals) returning sorted merged overlapping [start, end] intervals.",
    starterCode: `function solve(intervals) {\n  // TODO: merge overlapping intervals and return sorted result\n  return null;\n}`,
    referenceSolution: `function solve(intervals) {\n  if (intervals.length <= 1) return intervals;\n  const arr = [...intervals].sort((a, b) => a[0] - b[0]);\n  const out = [[...arr[0]]];\n  for (let i = 1; i < arr.length; i++) {\n    const last = out[out.length - 1];\n    if (arr[i][0] <= last[1]) last[1] = Math.max(last[1], arr[i][1]);\n    else out.push([...arr[i]]);\n  }\n  return out;\n}`,
    cases: [
      { label: "Sample 1", argsJson: "[[[1,3],[2,6],[8,10]]]", expectedJson: "[[1,6],[8,10]]", hidden: false },
      { label: "Sample 2", argsJson: "[[[1,4],[4,5]]]", expectedJson: "[[1,5]]", hidden: false },
      { label: "Hidden 1 (Unsorted)", argsJson: "[[[5,7],[1,3],[2,6]]]", expectedJson: "[[1,7]]", hidden: true },
      { label: "Hidden 2 (Single)", argsJson: "[[[2,9]]]", expectedJson: "[[2,9]]", hidden: true },
    ],
  },
  {
    id: "oa-topo-sort-js",
    title: "17. CI/CD Build Cycle Check (JS)",
    lang: "js",
    difficulty: "Medium",
    pattern: "Graphs / Topological Sort",
    prompt:
      "Given n tasks and [pre, next] dependency pairs, implement solve(n, deps) returning true if ALL n tasks can finish cleanly (no cycles).",
    starterCode: `function solve(n, deps) {\n  // TODO: return true if all n tasks can be topologically ordered without cycles\n  return null;\n}`,
    referenceSolution: `function solve(n, deps) {\n  const adj = Array.from({ length: n }, () => []), ind = Array(n).fill(0);\n  for (const [u, v] of deps) { adj[u].push(v); ind[v]++; }\n  const q = []; for (let i = 0; i < n; i++) if (ind[i] === 0) q.push(i);\n  let head = 0, done = 0;\n  while (head < q.length) {\n    const u = q[head++]; done++;\n    for (const v of adj[u]) if (--ind[v] === 0) q.push(v);\n  }\n  return done === n;\n}`,
    cases: [
      { label: "Sample 1", argsJson: "[3, [[0,1],[1,2]]]", expectedJson: "true", hidden: false },
      { label: "Sample 2", argsJson: "[2, [[0,1],[1,0]]]", expectedJson: "false", hidden: false },
      { label: "Hidden 1 (Independent)", argsJson: "[4, []]", expectedJson: "true", hidden: true },
      { label: "Hidden 2 (3-cycle)", argsJson: "[4, [[0,1],[1,2],[2,0]]]", expectedJson: "false", hidden: true },
    ],
  },
  {
    id: "oa-climb-stairs-js",
    title: "18. Staircase Paths DP (JS)",
    lang: "js",
    difficulty: "Easy",
    pattern: "Dynamic Programming",
    prompt:
      "Implement solve(n) returning count of distinct ways to climb n stairs taking 1 or 2 steps at a time.",
    starterCode: `function solve(n) {\n  // TODO: return distinct ways to climb n stairs taking 1 or 2 steps\n  return -1;\n}`,
    referenceSolution: `function solve(n) {\n  if (n <= 2) return n;\n  let a = 1, b = 2;\n  for (let i = 3; i <= n; i++) [a, b] = [b, a + b];\n  return b;\n}`,
    cases: [
      { label: "Sample 1", argsJson: "[2]", expectedJson: "2", hidden: false },
      { label: "Sample 2", argsJson: "[5]", expectedJson: "8", hidden: false },
      { label: "Hidden 1 (n=1)", argsJson: "[1]", expectedJson: "1", hidden: true },
      { label: "Hidden 2 (n=10)", argsJson: "[10]", expectedJson: "89", hidden: true },
    ],
  },
  {
    id: "oa-coin-change-js",
    title: "19. Coin Change Optimal DP (JS)",
    lang: "js",
    difficulty: "Medium",
    pattern: "Dynamic Programming",
    prompt:
      "Implement solve(coins, amount) returning fewest coins needed to total amount, or -1 if impossible.",
    starterCode: `function solve(coins, amount) {\n  // TODO: return minimum coins to make amount, or -1 if impossible\n  return -2;\n}`,
    referenceSolution: `function solve(coins, amount) {\n  const dp = Array(amount + 1).fill(Infinity);\n  dp[0] = 0;\n  for (let a = 1; a <= amount; a++) {\n    for (const c of coins) if (a - c >= 0) dp[a] = Math.min(dp[a], dp[a - c] + 1);\n  }\n  return dp[amount] === Infinity ? -1 : dp[amount];\n}`,
    cases: [
      { label: "Sample 1", argsJson: "[[1, 3, 4], 6]", expectedJson: "2", hidden: false },
      { label: "Sample 2", argsJson: "[[2], 3]", expectedJson: "-1", hidden: false },
      { label: "Hidden 1 (0 amount)", argsJson: "[[1, 5], 0]", expectedJson: "0", hidden: true },
      { label: "Hidden 2 (Std coins)", argsJson: "[[1, 2, 5], 11]", expectedJson: "3", hidden: true },
    ],
  },
  {
    id: "oa-kadane-subarray-js",
    title: "20. Max Continuous Gain (Kadane, JS)",
    lang: "js",
    difficulty: "Medium",
    pattern: "Greedy / DP",
    prompt:
      "Implement solve(nums) returning maximum sum of a non-empty contiguous subarray (handles all-negative inputs cleanly).",
    starterCode: `function solve(nums) {\n  // TODO: return maximum non-empty contiguous subarray sum\n  return null;\n}`,
    referenceSolution: `function solve(nums) {\n  let cur = nums[0], best = nums[0];\n  for (let i = 1; i < nums.length; i++) {\n    cur = Math.max(nums[i], cur + nums[i]);\n    best = Math.max(best, cur);\n  }\n  return best;\n}`,
    cases: [
      { label: "Sample 1", argsJson: "[[-2,1,-3,4,-1,2,1,-5,4]]", expectedJson: "6", hidden: false },
      { label: "Sample 2", argsJson: "[[-3, -1, -7]]", expectedJson: "-1", hidden: false },
      { label: "Hidden 1 (Single elem)", argsJson: "[[-9]]", expectedJson: "-9", hidden: true },
      { label: "Hidden 2 (All positive)", argsJson: "[[2, 3, 4]]", expectedJson: "9", hidden: true },
    ],
  },
  {
    id: "oa-subsets-count-py",
    title: "21. Feature Flag Combinations (Python)",
    lang: "python",
    difficulty: "Medium",
    pattern: "Backtracking",
    prompt:
      "Implement solve(nums) in Python returning the total integer count of distinct subsets of nums (the power set size 2^len(nums)).",
    starterCode: `def solve(nums):\n    # TODO: return total integer count of distinct subsets of nums\n    return -1`,
    referenceSolution: `def solve(nums):\n    res = [[]]\n    for x in nums:\n        res += [r + [x] for r in res]\n    return len(res)`,
    cases: [
      { label: "Sample 1", argsJson: "[[1, 2, 3]]", expectedJson: "8", hidden: false },
      { label: "Sample 2", argsJson: "[[]]", expectedJson: "1", hidden: false },
      { label: "Hidden 1 (n=4)", argsJson: "[[1, 2, 3, 4]]", expectedJson: "16", hidden: true },
      { label: "Hidden 2 (n=1)", argsJson: "[[9]]", expectedJson: "2", hidden: true },
    ],
  },
  {
    id: "oa-top-k-py",
    title: "22. Top-K Frequent Logs (Python)",
    lang: "python",
    difficulty: "Medium",
    pattern: "Hashing / Heap",
    prompt:
      "Implement solve(nums, k) returning sorted list of the k most frequent elements in nums.",
    starterCode: `def solve(nums, k):\n    # TODO: return sorted list of the k most frequent numbers\n    return None`,
    referenceSolution: `def solve(nums, k):\n    freq = {}\n    for x in nums:\n        freq[x] = freq.get(x, 0) + 1\n    top = sorted(freq.keys(), key=lambda x: (-freq[x], x))[:k]\n    return sorted(top)`,
    cases: [
      { label: "Sample 1", argsJson: "[[1, 1, 1, 2, 2, 3], 2]", expectedJson: "[1, 2]", hidden: false },
      { label: "Sample 2", argsJson: "[[5], 1]", expectedJson: "[5]", hidden: false },
      { label: "Hidden 1 (Tie break)", argsJson: "[[4, 4, 2, 2, 9], 2]", expectedJson: "[2, 4]", hidden: true },
      { label: "Hidden 2 (Negatives)", argsJson: "[[-1, -1, 3, 3, 3], 1]", expectedJson: "[3]", hidden: true },
    ],
  },
  {
    id: "oa-shortest-bfs-py",
    title: "23. Shortest Hop Graph BFS (Python)",
    lang: "python",
    difficulty: "Medium",
    pattern: "Graphs / BFS",
    prompt:
      "Implement solve(edges, start, end) on unweighted undirected edges returning minimum hop count from start to end, or -1 if unreachable.",
    starterCode: `def solve(edges, start, end):\n    # TODO: BFS shortest hop count from start to end, else -1\n    return -2`,
    referenceSolution: `from collections import deque\ndef solve(edges, start, end):\n    if start == end: return 0\n    adj = {}\n    for u, v in edges:\n        adj.setdefault(u, []).append(v)\n        adj.setdefault(v, []).append(u)\n    q = deque([(start, 0)])\n    seen = {start}\n    while q:\n        node, d = q.popleft()\n        for nxt in adj.get(node, []):\n            if nxt == end: return d + 1\n            if nxt not in seen:\n                seen.add(nxt); q.append((nxt, d + 1))\n    return -1`,
    cases: [
      { label: "Sample 1", argsJson: '[[["A","B"],["A","C"],["B","D"],["C","D"]], "A", "D"]', expectedJson: "2", hidden: false },
      { label: "Sample 2", argsJson: '[[["A","B"]], "A", "Z"]', expectedJson: "-1", hidden: false },
      { label: "Hidden 1 (Same node)", argsJson: '[[["A","B"]], "A", "A"]', expectedJson: "0", hidden: true },
      { label: "Hidden 2 (Chain)", argsJson: '[[["1","2"],["2","3"],["3","4"]], "1", "4"]', expectedJson: "3", hidden: true },
    ],
  },
  {
    id: "oa-lru-sim-py",
    title: "24. LRU Eviction Sequence (Python)",
    lang: "python",
    difficulty: "Medium",
    pattern: "Design / OrderedDict",
    prompt:
      "Implement solve(cap, ops) processing [['put', k, v], ['get', k]] and returning list of results for every 'get' (-1 on miss).",
    starterCode: `def solve(cap, ops):\n    # TODO: simulate LRU cache operations [['put', k, v], ['get', k]] and return 'get' outputs\n    return None`,
    referenceSolution: `from collections import OrderedDict\ndef solve(cap, ops):\n    c = OrderedDict()\n    out = []\n    for op in ops:\n        if op[0] == "put":\n            k, v = op[1], op[2]\n            if k in c: c.move_to_end(k)\n            c[k] = v\n            if len(c) > cap: c.popitem(last=False)\n        else:\n            k = op[1]\n            if k not in c: out.append(-1)\n            else:\n                c.move_to_end(k); out.append(c[k])\n    return out`,
    cases: [
      { label: "Sample 1", argsJson: '[2, [["put",1,1],["put",2,2],["get",1],["put",3,3],["get",2],["get",1]]]', expectedJson: "[1, -1, 1]", hidden: false },
      { label: "Sample 2", argsJson: '[1, [["put",1,9],["put",2,5],["get",1],["get",2]]]', expectedJson: "[-1, 5]", hidden: false },
      { label: "Hidden 1 (Update refresh)", argsJson: '[2, [["put",1,1],["put",2,2],["put",1,10],["put",3,3],["get",1],["get",2]]]', expectedJson: "[10, -1]", hidden: true },
      { label: "Hidden 2 (Miss get)", argsJson: '[2, [["get",99]]]', expectedJson: "[-1]", hidden: true },
    ],
  },
  {
    id: "oa-sql-low-stock",
    title: "25. Out-of-Stock Inventory Filter (SQL)",
    lang: "sql",
    difficulty: "Easy",
    pattern: "SQL Filtering & Sort",
    prompt:
      "Write a SELECT query on `products` returning `id, title` for items with `stock = 0`, ordered by `id ASC`.",
    starterCode: `-- Write your SELECT query on products below:\nSELECT id, title FROM products LIMIT 1;`,
    referenceSolution: `SELECT id, title FROM products WHERE stock = 0 ORDER BY id ASC;`,
    cases: [
      {
        label: "Sample 1 (Seeded Catalog)",
        argsJson: "[]",
        expectedJson: JSON.stringify([
          { id: "prod_101", title: "Mechanical Keyboard" },
          { id: "prod_102", title: "USB-C Hub 7-in-1" },
        ]),
        hidden: false,
      },
      {
        label: "Hidden 1 (After Restock)",
        argsJson: JSON.stringify(["UPDATE products SET stock = 5 WHERE id = 'prod_101'"]),
        expectedJson: JSON.stringify([{ id: "prod_102", title: "USB-C Hub 7-in-1" }]),
        hidden: true,
      },
      {
        label: "Hidden 2 (New Zero-Stock Item)",
        argsJson: JSON.stringify([
          "INSERT INTO products (id, title, category, stock, price_paise) VALUES ('prod_105', 'Laptop Stand', 'accessories', 0, 149900)",
        ]),
        expectedJson: JSON.stringify([
          { id: "prod_101", title: "Mechanical Keyboard" },
          { id: "prod_102", title: "USB-C Hub 7-in-1" },
          { id: "prod_105", title: "Laptop Stand" },
        ]),
        hidden: true,
      },
    ],
  },
  {
    id: "oa-sql-paid-orders",
    title: "26. Highest Paid Orders Join (SQL)",
    lang: "sql",
    difficulty: "Medium",
    pattern: "INNER JOIN + ORDER BY",
    prompt:
      "Join `orders o` and `products p` (`o.product_id = p.id`) where `o.status = 'paid'`, returning `o.id, p.title, o.total_paise` ordered by `o.total_paise DESC`.",
    starterCode: `-- Join orders and products for paid orders:\nSELECT id, total_paise FROM orders LIMIT 1;`,
    referenceSolution: `SELECT o.id, p.title, o.total_paise FROM orders o INNER JOIN products p ON o.product_id = p.id WHERE o.status = 'paid' ORDER BY o.total_paise DESC;`,
    cases: [
      {
        label: "Sample 1 (Paid Join)",
        argsJson: "[]",
        expectedJson: JSON.stringify([
          { id: "ord_503", title: "27-inch IPS Monitor", total_paise: 1899900 },
          { id: "ord_501", title: "Mechanical Keyboard", total_paise: 249900 },
        ]),
        hidden: false,
      },
      {
        label: "Hidden 1 (New Paid + Ignored Pending)",
        argsJson: JSON.stringify([
          "INSERT INTO orders (id, user_id, product_id, total_paise, status) VALUES ('ord_504', 'u-be-1', 'prod_104', 2500000, 'paid')",
          "INSERT INTO orders (id, user_id, product_id, total_paise, status) VALUES ('ord_505', 'u-be-1', 'prod_104', 9900000, 'pending')",
        ]),
        expectedJson: JSON.stringify([
          { id: "ord_504", title: "Wireless Mouse", total_paise: 2500000 },
          { id: "ord_503", title: "27-inch IPS Monitor", total_paise: 1899900 },
          { id: "ord_501", title: "Mechanical Keyboard", total_paise: 249900 },
        ]),
        hidden: true,
      },
    ],
  },
  {
    id: "oa-sql-revenue-cat",
    title: "27. Category Revenue Aggregation (SQL)",
    lang: "sql",
    difficulty: "Medium",
    pattern: "JOIN + GROUP BY + SUM",
    prompt:
      "Join `orders o` and `products p` (`o.product_id = p.id`) returning `p.category, SUM(o.total_paise) AS revenue_paise` grouped by `p.category` and ordered by `revenue_paise DESC`.",
    starterCode: `-- Compute category revenue:\nSELECT category FROM products LIMIT 1;`,
    referenceSolution: `SELECT p.category, SUM(o.total_paise) AS revenue_paise FROM orders o INNER JOIN products p ON o.product_id = p.id GROUP BY p.category ORDER BY revenue_paise DESC;`,
    cases: [
      {
        label: "Sample 1 (Category Totals)",
        argsJson: "[]",
        expectedJson: JSON.stringify([
          { category: "displays", revenue_paise: 1899900 },
          { category: "peripherals", revenue_paise: 339800 },
        ]),
        hidden: false,
      },
      {
        label: "Hidden 1 (With Accessory Order)",
        argsJson: JSON.stringify([
          "INSERT INTO orders (id, user_id, product_id, total_paise, status) VALUES ('ord_504', 'u-be-1', 'prod_102', 500000, 'paid')",
        ]),
        expectedJson: JSON.stringify([
          { category: "displays", revenue_paise: 1899900 },
          { category: "accessories", revenue_paise: 500000 },
          { category: "peripherals", revenue_paise: 339800 },
        ]),
        hidden: true,
      },
    ],
  },
  {
    id: "oa-sql-user-spend",
    title: "28. Customer Total Spend Leaderboard (SQL)",
    lang: "sql",
    difficulty: "Medium",
    pattern: "GROUP BY + COUNT + SUM",
    prompt:
      "Query `orders` returning `user_id, COUNT(*) AS order_count, SUM(total_paise) AS total_spent` grouped by `user_id` ordered by `total_spent DESC`.",
    starterCode: `-- Aggregate spend per user_id:\nSELECT user_id FROM orders LIMIT 1;`,
    referenceSolution: `SELECT user_id, COUNT(*) AS order_count, SUM(total_paise) AS total_spent FROM orders GROUP BY user_id ORDER BY total_spent DESC;`,
    cases: [
      {
        label: "Sample 1 (Leaderboard)",
        argsJson: "[]",
        expectedJson: JSON.stringify([
          { user_id: "u-fe-1", order_count: 2, total_spent: 2149800 },
          { user_id: "u-be-1", order_count: 1, total_spent: 89900 },
        ]),
        hidden: false,
      },
      {
        label: "Hidden 1 (New Top Buyer)",
        argsJson: JSON.stringify([
          "INSERT INTO orders (id, user_id, product_id, total_paise, status) VALUES ('ord_504', 'u-qa-1', 'prod_103', 3000000, 'paid')",
        ]),
        expectedJson: JSON.stringify([
          { user_id: "u-qa-1", order_count: 1, total_spent: 3000000 },
          { user_id: "u-fe-1", order_count: 2, total_spent: 2149800 },
          { user_id: "u-be-1", order_count: 1, total_spent: 89900 },
        ]),
        hidden: true,
      },
    ],
  },
  {
    id: "oa-sql-top-price",
    title: "29. Top-2 Highest Priced Products (SQL)",
    lang: "sql",
    difficulty: "Easy",
    pattern: "ORDER BY + LIMIT",
    prompt:
      "Query `products` returning `id, title, price_paise` ordered by `price_paise DESC LIMIT 2`.",
    starterCode: `-- Return top 2 most expensive products:\nSELECT id, title, price_paise FROM products LIMIT 1;`,
    referenceSolution: `SELECT id, title, price_paise FROM products ORDER BY price_paise DESC LIMIT 2;`,
    cases: [
      {
        label: "Sample 1 (Top 2)",
        argsJson: "[]",
        expectedJson: JSON.stringify([
          { id: "prod_103", title: "27-inch IPS Monitor", price_paise: 1899900 },
          { id: "prod_101", title: "Mechanical Keyboard", price_paise: 249900 },
        ]),
        hidden: false,
      },
      {
        label: "Hidden 1 (New Flagship Item)",
        argsJson: JSON.stringify([
          "INSERT INTO products (id, title, category, stock, price_paise) VALUES ('prod_999', 'Workstation Dock', 'accessories', 4, 2499900)",
        ]),
        expectedJson: JSON.stringify([
          { id: "prod_999", title: "Workstation Dock", price_paise: 2499900 },
          { id: "prod_103", title: "27-inch IPS Monitor", price_paise: 1899900 },
        ]),
        hidden: true,
      },
    ],
  },
  {
    id: "oa-sql-unpurchased",
    title: "30. Never-Ordered Catalog Audit (SQL)",
    lang: "sql",
    difficulty: "Medium",
    pattern: "LEFT JOIN Unmatched Rows",
    prompt:
      "Use `LEFT JOIN` from `products p` to `orders o` (`p.id = o.product_id`) with `WHERE o.id IS NULL` returning `p.id, p.title` ordered by `p.id ASC`.",
    starterCode: `-- Find products with zero orders:\nSELECT id, title FROM products LIMIT 1;`,
    referenceSolution: `SELECT p.id, p.title FROM products p LEFT JOIN orders o ON p.id = o.product_id WHERE o.id IS NULL ORDER BY p.id ASC;`,
    cases: [
      {
        label: "Sample 1 (Never Ordered)",
        argsJson: "[]",
        expectedJson: JSON.stringify([{ id: "prod_102", title: "USB-C Hub 7-in-1" }]),
        hidden: false,
      },
      {
        label: "Hidden 1 (Additional Unpurchased Item)",
        argsJson: JSON.stringify([
          "INSERT INTO products (id, title, category, stock, price_paise) VALUES ('prod_105', 'Laptop Stand', 'accessories', 9, 149900)",
        ]),
        expectedJson: JSON.stringify([
          { id: "prod_102", title: "USB-C Hub 7-in-1" },
          { id: "prod_105", title: "Laptop Stand" },
        ]),
        hidden: true,
      },
    ],
  },
  {
    id: "oa-two-sum-java",
    title: "31. Two-Sum Order Pairs (Java)",
    lang: "java",
    difficulty: "Easy",
    pattern: "HashMap",
    prompt:
      "Write public static int[] solve(int[] nums, int target) in Java returning sorted indices {i, j} (i < j) adding up to target, or new int[]{} if none.",
    starterCode: `public class Solution {\n  public static int[] solve(int[] nums, int target) {\n    // TODO: return new int[]{i, j} where nums[i] + nums[j] == target\n    return new int[]{};\n  }\n}`,
    referenceSolution: `public class Solution {\n  public static int[] solve(int[] nums, int target) {\n    HashMap<Integer, Integer> seen = new HashMap<>();\n    for (int i = 0; i < nums.length; i++) {\n      int need = target - nums[i];\n      if (seen.containsKey(need)) return new int[]{ seen.get(need), i };\n      seen.put(nums[i], i);\n    }\n    return new int[]{};\n  }\n}`,
    cases: [
      { label: "Sample 1", argsJson: "[[2, 7, 11, 15], 9]", expectedJson: "[0, 1]", hidden: false },
      { label: "Sample 2", argsJson: "[[3, 2, 4], 6]", expectedJson: "[1, 2]", hidden: false },
      { label: "Hidden 1 (Negatives)", argsJson: "[[-5, 1, 9, 12], 4]", expectedJson: "[0, 2]", hidden: true },
      { label: "Hidden 2 (None)", argsJson: "[[1, 2, 3], 10]", expectedJson: "[]", hidden: true },
    ],
  },
  {
    id: "oa-valid-brackets-java",
    title: "32. Balanced API Brackets (Java)",
    lang: "java",
    difficulty: "Easy",
    pattern: "Stack",
    prompt:
      "Write public static boolean solve(String s) in Java returning true if (), {}, [] brackets match in proper order.",
    starterCode: `public class Solution {\n  public static boolean solve(String s) {\n    // TODO: check balanced brackets using Stack\n    return false;\n  }\n}`,
    referenceSolution: `public class Solution {\n  public static boolean solve(String s) {\n    Stack<String> st = new Stack<>();\n    for (int i = 0; i < s.length(); i++) {\n      String ch = s.substring(i, i + 1);\n      if (ch.equals("(") || ch.equals("{") || ch.equals("[")) {\n        st.push(ch);\n      } else {\n        if (st.isEmpty()) return false;\n        String top = st.pop();\n        if (ch.equals(")") && !top.equals("(")) return false;\n        if (ch.equals("}") && !top.equals("{")) return false;\n        if (ch.equals("]") && !top.equals("[")) return false;\n      }\n    }\n    return st.isEmpty();\n  }\n}`,
    cases: [
      { label: "Sample 1", argsJson: '["({[]})"]', expectedJson: "true", hidden: false },
      { label: "Sample 2", argsJson: '["([)]"]', expectedJson: "false", hidden: false },
      { label: "Hidden 1 (Empty)", argsJson: '[""]', expectedJson: "true", hidden: true },
      { label: "Hidden 2 (Leading Close)", argsJson: '[")]"]', expectedJson: "false", hidden: true },
    ],
  },
  {
    id: "oa-max-stock-java",
    title: "33. Peak Profit Trade (Java)",
    lang: "java",
    difficulty: "Easy",
    pattern: "One Pass",
    prompt:
      "Write public static int solve(int[] prices) in Java returning max profit from buying once and selling later (0 if prices only fall).",
    starterCode: `public class Solution {\n  public static int solve(int[] prices) {\n    // TODO: return best single buy-then-sell profit\n    return -1;\n  }\n}`,
    referenceSolution: `public class Solution {\n  public static int solve(int[] prices) {\n    int minPrice = Integer.MAX_VALUE;\n    int best = 0;\n    for (int p : prices) {\n      if (p < minPrice) minPrice = p;\n      if (p - minPrice > best) best = p - minPrice;\n    }\n    return best;\n  }\n}`,
    cases: [
      { label: "Sample 1", argsJson: "[[7, 1, 5, 3, 6, 4]]", expectedJson: "5", hidden: false },
      { label: "Sample 2", argsJson: "[[7, 6, 4, 3, 1]]", expectedJson: "0", hidden: false },
      { label: "Hidden 1 (Single)", argsJson: "[[10]]", expectedJson: "0", hidden: true },
      { label: "Hidden 2 (Gain End)", argsJson: "[[2, 1, 9]]", expectedJson: "8", hidden: true },
    ],
  },
  {
    id: "oa-contains-dup-java",
    title: "34. Duplicate Request Guard (Java)",
    lang: "java",
    difficulty: "Easy",
    pattern: "HashSet",
    prompt:
      "Write public static boolean solve(int[] ids) in Java returning true if any order ID appears more than once.",
    starterCode: `public class Solution {\n  public static boolean solve(int[] ids) {\n    // TODO: return true if any duplicate exists\n    return false;\n  }\n}`,
    referenceSolution: `public class Solution {\n  public static boolean solve(int[] ids) {\n    HashSet<Integer> seen = new HashSet<>();\n    for (int id : ids) {\n      if (seen.contains(id)) return true;\n      seen.add(id);\n    }\n    return false;\n  }\n}`,
    cases: [
      { label: "Sample 1", argsJson: "[[101, 202, 101]]", expectedJson: "true", hidden: false },
      { label: "Sample 2", argsJson: "[[101, 202, 303]]", expectedJson: "false", hidden: false },
      { label: "Hidden 1 (Empty)", argsJson: "[[]]", expectedJson: "false", hidden: true },
      { label: "Hidden 2 (Negatives)", argsJson: "[[-1, -1]]", expectedJson: "true", hidden: true },
    ],
  },
  {
    id: "oa-binary-search-java",
    title: "35. Binary Search Order ID (Java)",
    lang: "java",
    difficulty: "Easy",
    pattern: "Binary Search",
    prompt:
      "Write public static int solve(int[] nums, int target) in sorted ascending array nums returning index of target or -1.",
    starterCode: `public class Solution {\n  public static int solve(int[] nums, int target) {\n    // TODO: O(log n) binary search\n    return -2;\n  }\n}`,
    referenceSolution: `public class Solution {\n  public static int solve(int[] nums, int target) {\n    int l = 0;\n    int r = nums.length - 1;\n    while (l <= r) {\n      int m = (l + r) >> 1;\n      if (nums[m] == target) return m;\n      if (nums[m] < target) l = m + 1;\n      else r = m - 1;\n    }\n    return -1;\n  }\n}`,
    cases: [
      { label: "Sample 1", argsJson: "[[-1, 0, 3, 5, 9, 12], 9]", expectedJson: "4", hidden: false },
      { label: "Sample 2", argsJson: "[[-1, 0, 3, 5, 9, 12], 2]", expectedJson: "-1", hidden: false },
      { label: "Hidden 1 (First)", argsJson: "[[5, 10, 15], 5]", expectedJson: "0", hidden: true },
      { label: "Hidden 2 (Empty)", argsJson: "[[], 7]", expectedJson: "-1", hidden: true },
    ],
  },
  {
    id: "oa-kadane-java",
    title: "36. Peak Sprint Revenue Window (Java)",
    lang: "java",
    difficulty: "Medium",
    pattern: "Kadane DP",
    prompt:
      "Write public static int solve(int[] nums) in Java returning the maximum sum of any contiguous non-empty subarray.",
    starterCode: `public class Solution {\n  public static int solve(int[] nums) {\n    // TODO: return max contiguous subarray sum\n    return 0;\n  }\n}`,
    referenceSolution: `public class Solution {\n  public static int solve(int[] nums) {\n    int best = nums[0];\n    int cur = nums[0];\n    for (int i = 1; i < nums.length; i++) {\n      cur = Math.max(nums[i], cur + nums[i]);\n      best = Math.max(best, cur);\n    }\n    return best;\n  }\n}`,
    cases: [
      { label: "Sample 1", argsJson: "[[-2, 1, -3, 4, -1, 2, 1, -5, 4]]", expectedJson: "6", hidden: false },
      { label: "Sample 2", argsJson: "[[5, 4, -1, 7, 8]]", expectedJson: "23", hidden: false },
      { label: "Hidden 1 (All Neg)", argsJson: "[[-8, -3, -6]]", expectedJson: "-3", hidden: true },
      { label: "Hidden 2 (Single)", argsJson: "[[42]]", expectedJson: "42", hidden: true },
    ],
  },
  {
    id: "oa-missing-num-java",
    title: "37. Missing Ticket ID (Java)",
    lang: "java",
    difficulty: "Easy",
    pattern: "Math XOR/Sum",
    prompt:
      "Given n distinct ticket numbers taken from 0..n, return the single missing number in O(n) time.",
    starterCode: `public class Solution {\n  public static int solve(int[] nums) {\n    // TODO: find missing number in 0..n\n    return -1;\n  }\n}`,
    referenceSolution: `public class Solution {\n  public static int solve(int[] nums) {\n    int n = nums.length;\n    int expected = (n * (n + 1)) / 2;\n    int sum = 0;\n    for (int x : nums) sum += x;\n    return expected - sum;\n  }\n}`,
    cases: [
      { label: "Sample 1", argsJson: "[[3, 0, 1]]", expectedJson: "2", hidden: false },
      { label: "Sample 2", argsJson: "[[0, 1]]", expectedJson: "2", hidden: false },
      { label: "Hidden 1 (Missing 0)", argsJson: "[[1, 2, 3]]", expectedJson: "0", hidden: true },
      { label: "Hidden 2 (Single 0)", argsJson: "[[0]]", expectedJson: "1", hidden: true },
    ],
  },
  {
    id: "oa-palindrome-java",
    title: "38. Clean Palindrome String (Java)",
    lang: "java",
    difficulty: "Easy",
    pattern: "Two Pointers",
    prompt:
      "Write public static boolean solve(String s) in Java returning true if s reads the same forward and backward (case-insensitive).",
    starterCode: `public class Solution {\n  public static boolean solve(String s) {\n    // TODO: two-pointer palindrome check ignoring case\n    return false;\n  }\n}`,
    referenceSolution: `public class Solution {\n  public static boolean solve(String s) {\n    String clean = s.toLowerCase();\n    int l = 0;\n    int r = clean.length() - 1;\n    while (l < r) {\n      if (clean.charAt(l) != clean.charAt(r)) return false;\n      l++;\n      r--;\n    }\n    return true;\n  }\n}`,
    cases: [
      { label: "Sample 1", argsJson: '["RaceCar"]', expectedJson: "true", hidden: false },
      { label: "Sample 2", argsJson: '["RoleLoop"]', expectedJson: "false", hidden: false },
      { label: "Hidden 1 (Empty)", argsJson: '[""]', expectedJson: "true", hidden: true },
      { label: "Hidden 2 (One Char)", argsJson: '["a"]', expectedJson: "true", hidden: true },
    ],
  },
  {
    id: "oa-majority-java",
    title: "39. Majority Error Code (Java)",
    lang: "java",
    difficulty: "Easy",
    pattern: "Voting",
    prompt:
      "Write public static int solve(int[] codes) returning the status code appearing strictly more than n/2 times.",
    starterCode: `public class Solution {\n  public static int solve(int[] codes) {\n    // TODO: Boyer-Moore / HashMap majority element\n    return -1;\n  }\n}`,
    referenceSolution: `public class Solution {\n  public static int solve(int[] codes) {\n    int candidate = 0;\n    int count = 0;\n    for (int c : codes) {\n      if (count == 0) candidate = c;\n      count += (c == candidate ? 1 : -1);\n    }\n    return candidate;\n  }\n}`,
    cases: [
      { label: "Sample 1", argsJson: "[[500, 200, 500]]", expectedJson: "500", hidden: false },
      { label: "Sample 2", argsJson: "[[2, 2, 1, 1, 1, 2, 2]]", expectedJson: "2", hidden: false },
      { label: "Hidden 1 (Single)", argsJson: "[[404]]", expectedJson: "404", hidden: true },
      { label: "Hidden 2 (End)", argsJson: "[[1, 9, 9]]", expectedJson: "9", hidden: true },
    ],
  },
  {
    id: "oa-max-window-java",
    title: "40. Fixed Window Peak Traffic (Java)",
    lang: "java",
    difficulty: "Medium",
    pattern: "Sliding Window",
    prompt:
      "Given per-minute traffic counts nums and window size k, return the maximum sum across any k consecutive minutes (0 if nums.length < k).",
    starterCode: `public class Solution {\n  public static int solve(int[] nums, int k) {\n    // TODO: fixed sliding window max sum of size k\n    return -1;\n  }\n}`,
    referenceSolution: `public class Solution {\n  public static int solve(int[] nums, int k) {\n    if (k <= 0 || nums.length < k) return 0;\n    int sum = 0;\n    for (int i = 0; i < k; i++) sum += nums[i];\n    int best = sum;\n    for (int i = k; i < nums.length; i++) {\n      sum += nums[i] - nums[i - k];\n      if (sum > best) best = sum;\n    }\n    return best;\n  }\n}`,
    cases: [
      { label: "Sample 1", argsJson: "[[2, 1, 5, 1, 3, 2], 3]", expectedJson: "9", hidden: false },
      { label: "Sample 2", argsJson: "[[4, 2, 1, 7], 2]", expectedJson: "8", hidden: false },
      { label: "Hidden 1 (Short)", argsJson: "[[5, 2], 4]", expectedJson: "0", hidden: true },
      { label: "Hidden 2 (Exact k)", argsJson: "[[3, 4, 5], 3]", expectedJson: "12", hidden: true },
    ],
  },
];

export function judgeSqlOaChallenge(
  challenge: OaChallenge,
  studentSql: string
): OaJudgeOutcome {
  if (!studentSql.trim() || !/^\s*(SELECT|EXPLAIN)/i.test(studentSql.trim())) {
    return {
      found: true,
      passed: 0,
      total: challenge.cases.length,
      allPassed: false,
      firstFailure: "SQL OA answers must execute a valid SELECT query.",
      caseLogs: [],
    };
  }
  let passed = 0;
  let firstFailure: string | undefined;
  const caseLogs: OaJudgeCaseLog[] = [];

  for (const c of challenge.cases) {
    const setupStmts = JSON.parse(c.argsJson) as string[];
    const expectedRows = JSON.parse(c.expectedJson) as Array<Record<string, string | number>>;
    const res = executeSandboxSql(studentSql, setupStmts);
    const inputSummary = c.hidden ? "[hidden SQL dataset]" : `${setupStmts.length} setup SQL statement(s)`;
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
      const s = typeof val === "string" ? val : JSON.stringify(val);
      return s && s.length > 90 ? s.slice(0, 87) + "..." : (s || "undefined");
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

export function buildOaJudgeScript(
  challenge: OaChallenge,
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
    return `
;(function() {
  const Arrays = {
    sort: (arr) => Array.isArray(arr) ? arr.sort((a, b) => a - b) : arr,
    toString: (arr) => JSON.stringify(arr),
    fill: (arr, val) => arr.fill(val)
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
  const StringHelper = String;
  ${prep.js}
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
  return { found: false, passed: 0, total: 0, allPassed: false, stdout: rawOutput.trim() || undefined };
}
