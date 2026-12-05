import type { RichLessonSeed } from "./academy-types";

export const DSA_PHASES: RichLessonSeed[][] = [
  // Phase 1: Big-O Time/Space & Array Fundamentals
  [
    {
      name: "Big-O Complexity Tradeoffs",
      analogy:
        "Big-O measures how work grows as data scales from 10 items to 10,000,000 items: O(1) grabs a locker by number; O(n) checks every locker once; O(n^2) compares every student against every other student.",
      mistake:
        "Nesting `.includes()` or a second `for` loop inside an existing loop on 10,000 student rows—turning 10ms into 100,000,000 steps (Timeout!).",
      code: `const seen = new Set([101, 102, 103]);\nconsole.log("O(1) hash lookup:", seen.has(102));`,
      out: "O(1) hash lookup: true",
      realUse:
        "keeping RoleLoop batch checks and API lookups under 5ms even with 5,000+ student accounts",
      kw: ["new set", ".has("],
      blueprint: [
        "1. Naive Baseline | O(n^2) Nested Scan | Works for n=100, times out at n=50,000",
        "2. Bottleneck ID | Inner Linear Loop | Re-scanning array inside outer loop",
        "3. Data Structure Swap | Set / Map Index | Trades O(n) extra memory for O(1) lookup",
        "4. Production Bound | O(n) Single Pass | Guarantees predictable P99 API latency",
      ],
      bugCode: `function hasDup(arr) {\n  for (let i = 0; i < arr.length; i++) {\n    if (arr.slice(i + 1).includes(arr[i])) return true;\n  }\n  return false;\n}\nconsole.log(hasDup([1, 2, 3, 2]));`,
      bugQ: "Why does this `hasDup` implementation fail Time Limit Exceeded on 100,000 items?",
      bugFix: "`.slice` + `.includes` inside the `for` loop makes it O(n^2) instead of using a `Set` for O(n)",
      bugWrongs: [
        "`arr.slice()` modifies the input array in place",
        "JavaScript `Set` lookup is slower than scanning an array",
      ],
      bugWhy:
        "Both `slice()` and `includes()` scan linearly inside each loop step, causing ~5 billion steps for 100k items. Using a `Set` finishes in 100k steps.",
      flashQ: "Why do interviewers reject O(n^2) solutions even when they pass sample tests?",
      flashA:
        "Sample inputs are small (n=5). On production workloads or OA hidden tests (n=10^5), O(n^2) blows past the 1–2 second CPU timeout while O(n) stays instant.",
    },
    {
      name: "Static vs Dynamic Arrays",
      analogy:
        "An Array is a row of numbered mailboxes sitting side by side in memory. Reading `arr[4]` is instant O(1), while inserting at index 0 (`unshift`) forces every neighbor mailbox to shift right.",
      mistake:
        "Calling `arr.shift()` inside a BFS loop on big queues—causing O(n) array re-indexing every dequeue instead of tracking a `head` pointer index.",
      code: `const q = ["task1", "task2", "task3"];\nlet head = 0;\nconsole.log("Dequeue O(1):", q[head++], "| Remaining:", q.length - head);`,
      out: "Dequeue O(1): task1 | Remaining: 2",
      realUse:
        "implementing zero-overhead FIFO task buffers and message streams without GC pressure",
      kw: ["head++", "length"],
      blueprint: [
        "1. Contiguous Buffer | Indexed Memory | Jump straight to item i in O(1)",
        "2. Append End | .push(x) | Amortized O(1) growth at tail",
        "3. Read Index Cursor | head++ Pointer | Avoids O(n) element shifts on dequeue",
        "4. Memory Hygiene | Bounded Ring/Slice | Prevents unbounded heap expansion",
      ],
      bugCode: `const items = [10, 20, 30];\nwhile (items.length) {\n  const x = items.shift();\n  console.log(x);\n}`,
      bugQ: "What hidden complexity trap occurs if `items` holds 200,000 elements cleanly?",
      bugFix: "`items.shift()` shifts every remaining element left, degrading the loop to O(n^2)",
      bugWrongs: [
        "`items.shift()` skips odd indices",
        "`while (items.length)` creates an infinite loop",
      ],
      bugWhy:
        "Removing index 0 shifts n-1 items on every step. Advancing a `head` index or reversing once to use `.pop()` keeps traversal strictly O(n).",
      flashQ: "When is accessing an array O(1) vs O(n)?",
      flashA:
        "Reading or updating by known index `arr[i]` and `.push()`/`.pop()` at the end are O(1). Searching by value or inserting/removing at index 0 is O(n).",
    },
    {
      name: "Prefix Sums & Range Queries",
      analogy:
        "Imagine keeping a running odometer total at every kilometer marker: to find distance between km 12 and km 47, subtract `odometer[47] - odometer[12]` in O(1) instead of re-measuring every step.",
      mistake:
        "Off-by-one bug when calculating inclusive `[L, R]` range sum: `prefix[R] - prefix[L]` drops `nums[L]` unless you prepend a `0` at `prefix[0]`.",
      code: `const nums = [10, 20, 30, 40];\nconst pre = [0];\nfor (const x of nums) pre.push(pre[pre.length - 1] + x);\nconsole.log("Sum [1..3]:", pre[4] - pre[1]);`,
      out: "Sum [1..3]: 90",
      realUse:
        "computing daily cohort analytics and rolling revenue totals across date windows in O(1)",
      kw: ["pre", "push"],
      blueprint: [
        "1. Input Series | Daily Metrics | Raw array of length n",
        "2. One-Time Pass | Prefix Array [0, ...] | Stores cumulative totals up to index i",
        "3. Range Formula | pre[R+1] - pre[L] | Subtracts prefix cleanly without looping",
        "4. Result | O(1) Range Answer | Answers thousands of dashboard queries instantly",
      ],
      bugCode: `const nums = [5, 10, 15];\nconst pre = [5, 15, 30];\nconsole.log("Inclusive [0..2]:", pre[2] - pre[0]);`,
      bugQ: "Why does `pre[2] - pre[0]` print `25` instead of `30` (`5 + 10 + 15`)?",
      bugFix: "No leading `0` sentinel in `pre`, so subtracting `pre[0]` accidentally removes `nums[0]`",
      bugWrongs: [
        "Prefix sums only work on negative integers",
        "`pre[2]` stops before the last element",
      ],
      bugWhy:
        "Adding `pre = [0, ...]` aligns `pre[i]` cleanly as sum of first `i` elements, so `[L..R]` inclusive is always `pre[R + 1] - pre[L]`.",
      flashQ: "When does a Prefix Sum array outperform looping `[L..R]`?",
      flashA:
        "Whenever you receive multiple range-sum or subarray-sum-equals-K queries on static numbers: O(n) precompute + O(1) per query beats O(q * n).",
    },
    {
      name: "In-Place Array Partitioning",
      analogy:
        "Sorting laundry into 'ready' on the left and 'broken' on the right by using a write cursor: every valid item swaps to the front without buying a second laundry basket.",
      mistake:
        "Using `.splice()` inside a forward `for` loop, which shifts indices and skips the next element when two bad elements sit adjacent.",
      code: `const arr = [0, 3, 0, 5, 7];\nlet w = 0;\nfor (let r = 0; r < arr.length; r++) {\n  if (arr[r] !== 0) { [arr[w], arr[r]] = [arr[r], arr[w]]; w++; }\n}\nconsole.log(JSON.stringify(arr));`,
      out: "[3,5,7,0,0]",
      realUse:
        "compacting active vs expired queue records or deduplicating sorted streams in O(1) extra memory",
      kw: ["let w = 0", "arr[w]"],
      blueprint: [
        "1. Dual Index Cursors | Read r + Write w | Track scan position vs packed valid tail",
        "2. Keep Predicate | arr[r] matches | Decides whether element stays in front half",
        "3. Constant Swap | [arr[w], arr[r]] | Reorders in-place without allocating new array",
        "4. Compacted Output | O(n) Time / O(1) Space | Exact partition ready for downstream use",
      ],
      bugCode: `const nums = [0, 0, 1, 2];\nfor (let i = 0; i < nums.length; i++) {\n  if (nums[i] === 0) nums.splice(i, 1);\n}\nconsole.log(JSON.stringify(nums));`,
      bugQ: "Why does one `0` survive in `[0, 1, 2]` with this splice loop?",
      bugFix: "Removing index 0 shifts index 1 into slot 0, then `i++` skips checking it",
      bugWrongs: [
        "`splice(i, 1)` deletes from the end of the array",
        "`0 === 0` evaluates false after first mutation",
      ],
      bugWhy:
        "Forward splice shifts remaining elements backward. A read/write two-pointer partition visits every item cleanly in O(n) time.",
      flashQ: "What is the space advantage of in-place two-pointer partitioning?",
      flashA:
        "It uses O(1) auxiliary space compared to O(n) `filter()` copies, critical for memory-constrained streams and OA interviews.",
    },
  ],

  // Phase 2: Hashing, Sets & Lookup Tables
  [
    {
      name: "HashMap O(1) Lookup (Two Sum)",
      analogy:
        "Instead of asking everyone in a crowded hall who has your matching ticket half, write your ticket half in a ledger (`Map`) so each newcomer checks in O(1) if their partner already arrived.",
      mistake:
        "Inserting all indices first or reusing the exact same index `i === j` when checking `target - nums[i]`.",
      code: `function twoSum(nums, target) {\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    const need = target - nums[i];\n    if (seen.has(need)) return [seen.get(need), i];\n    seen.set(nums[i], i);\n  }\n  return [];\n}\nconsole.log(JSON.stringify(twoSum([2, 7, 11], 9)));`,
      out: "[0,1]",
      realUse:
        "reconciling invoice payment pairs and cross-referencing IDs without O(n^2) nested database joins",
      kw: ["new map", "seen.has"],
      blueprint: [
        "1. Input Stream | nums[i] + target | Compute needed complement = target - nums[i]",
        "2. Hash Check | seen.has(need) | Average O(1) lookup against past items",
        "3. Index Guard | Check Before Store | Guarantees same index is never paired twice",
        "4. Store & Return | [seen.get(need), i] | Single O(n) pass solution",
      ],
      bugCode: `function pair(nums, t) {\n  const map = new Map(nums.map((v, i) => [v, i]));\n  for (let i = 0; i < nums.length; i++) {\n    if (map.has(t - nums[i])) return [i, map.get(t - nums[i])];\n  }\n}\nconsole.log(JSON.stringify(pair([3, 2, 4], 6)));`,
      bugQ: "Why does `pair([3, 2, 4], 6)` return `[0, 0]` (broken!) instead of `[1, 2]`?",
      bugFix: "It forgets `map.get(t - nums[i]) !== i`, pairing element `3` at index 0 with itself",
      bugWrongs: [
        "`new Map` rejects integer values as keys",
        "`target - nums[i]` overflows 32-bit JS numbers",
      ],
      bugWhy:
        "Pre-populating the map lets `i` match itself when `nums[i] * 2 === target`. Checking while inserting or verifying `j !== i` prevents self-pairing.",
      flashQ: "Why check `seen.has(need)` *before* calling `seen.set(nums[i], i)`?",
      flashA:
        "It handles duplicates like `[3, 3], target = 6` cleanly without ever matching an element with its own index.",
    },
    {
      name: "Frequency Counters & Anagrams",
      analogy:
        "Counting letter tiles in two Scrabble racks: if `'silent'` and `'listen'` have the exact same letter counts, you don't need to sort them—count occurrences in one pass!",
      mistake:
        "Using `counts[ch] + 1` on a fresh key without `?? 0`, producing `NaN` silently in JavaScript.",
      code: `function isAnagram(a, b) {\n  if (a.length !== b.length) return false;\n  const freq = {};\n  for (const ch of a) freq[ch] = (freq[ch] ?? 0) + 1;\n  for (const ch of b) {\n    if (!freq[ch]) return false;\n    freq[ch]--;\n  }\n  return true;\n}\nconsole.log(isAnagram("listen", "silent"));`,
      out: "true",
      realUse:
        "ranking top error codes in Sentry and counting student attempt frequencies per sprint",
      kw: ["freq", "?? 0"],
      blueprint: [
        "1. Length Gate | O(1) Fast Fail | Reject unequal strings immediately",
        "2. Tally Map | (freq[ch] ?? 0) + 1 | Accumulate frequency per symbol in O(n)",
        "3. Decrement Pass | Guard `!freq[ch]` | Detects mismatches or extra characters early",
        "4. Result | O(n) Time vs O(n log n) | Faster than sorting both strings",
      ],
      bugCode: `const counts = {};\nfor (const ch of "aab") counts[ch] = counts[ch] + 1;\nconsole.log(JSON.stringify(counts));`,
      bugQ: "What wrong output does `counts` produce here in JavaScript?",
      bugFix: "`{ a: NaN, b: NaN }` because `undefined + 1 === NaN` without `?? 0`",
      bugWrongs: [
        "Strings are not iterable with `for...of`",
        "`const counts` cannot have properties added",
      ],
      bugWhy:
        "Reading a missing key yields `undefined`, and `undefined + 1` is `NaN`. Use `(counts[ch] ?? 0) + 1` or `Map`.",
      flashQ: "Compare HashMap counting O(n) vs sorting O(n log n) for anagrams.",
      flashA:
        "HashMap/fixed-26 counting runs in O(n) time and O(1) space for fixed ASCII alphabets, avoiding O(n log n) sort overhead.",
    },
    {
      name: "Deduplication Sets & Order",
      analogy:
        "A `Set` remembers every badge ID scanned at a college gate and rejects repeats cleanly, while JavaScript `Set` / array push preserves exact arrival order.",
      mistake:
        "Converting an unordered hash set in C++/old tools without tracking order when the API spec guarantees first-seen sequence.",
      code: `const logs = ["req-1", "req-2", "req-1", "req-3"];\nconsole.log(JSON.stringify([...new Set(logs)]));`,
      out: '["req-1","req-2","req-3"]',
      realUse:
        "deduplicating retried Stripe/GitHub webhook IDs and user mastery lists safely",
      kw: ["new set", "logs"],
      blueprint: [
        "1. Noisy Stream | Repeated Events | Duplicate IDs arrive from webhook retries",
        "2. Insertion-Order Set | new Set(items) | Hashes each ID and drops duplicates in O(1)",
        "3. Deterministic Array | [...set] | Emits clean unique order for UI & DB",
        "4. Idempotency Guarantee | Zero Double-Writes | Safe even when clients retry requests",
      ],
      bugCode: `const ids = [1, 2, 2, 3];\nconst unique = {};\nfor (const id of ids) unique[id] = true;\nconsole.log(Object.keys(unique));`,
      bugQ: "What subtle type bug happens when collecting numeric IDs as plain `{}` object keys?",
      bugFix: "Object keys coerce numbers into strings (`['1','2','3']`), breaking strict number comparisons",
      bugWrongs: [
        "`Object.keys` reverses numerical order",
        "Plain objects allow duplicate keys",
      ],
      bugWhy:
        "Plain JS object keys coerce to strings and behave weirdly for `__proto__`. Always use `Set` or `Map` for arbitrary IDs.",
      flashQ: "Why prefer `Set` / `Map` over `{}` for arbitrary user keys?",
      flashA:
        "`Set`/`Map` preserve key types (`number` stays `number`), avoid prototype-pollution key collisions, and give O(1) `.size`.",
    },
    {
      name: "Grouping & Inverted Indexes",
      analogy:
        "An index at the back of a textbook maps every keyword directly to page numbers (`word -> [pages]`), letting search engines find matches in milliseconds instead of reading every page.",
      mistake:
        "Overwriting `groups[key] = [item]` instead of appending when the key already exists.",
      code: `const words = ["eat", "tea", "tan", "ate"];\nconst groups = new Map();\nfor (const w of words) {\n  const sig = w.split("").sort().join("");\n  if (!groups.has(sig)) groups.set(sig, []);\n  groups.get(sig).push(w);\n}\nconsole.log(JSON.stringify([...groups.values()]));`,
      out: '[["eat","tea","ate"],["tan"]]',
      realUse:
        "grouping Sprint stories by status, building search inverted indexes, and clustering batch logs",
      kw: ["groups.has", "push("],
      blueprint: [
        "1. Canonical Key | Normalized Signature | Sort word or lowercase token as bucket key",
        "2. Bucket Init | !map.has(k) -> [] | Lazily creates empty array container once",
        "3. Bucket Push | map.get(k).push(item) | Appends item to matching O(1) group",
        "4. Grouped Output | [...map.values()] | Fast categorization ready for API response",
      ],
      bugCode: `const buckets = new Map();\nfor (const item of [{ role: "FE", id: 1 }, { role: "FE", id: 2 }]) {\n  buckets.set(item.role, [item.id]);\n}\nconsole.log(buckets.get("FE"));`,
      bugQ: "Why does `buckets.get('FE')` only contain `[2]` instead of `[1, 2]`?",
      bugFix: "`buckets.set(item.role, [item.id])` overwrites the previous array on every iteration",
      bugWrongs: [
        "`Map` keys cannot store array values",
        "`for...of` stops after the last duplicate key",
      ],
      bugWhy:
        "Always check `if (!map.has(k)) map.set(k, []); map.get(k).push(...)` when grouping multiple records per key.",
      flashQ: "How does an Inverted Index relate to Grouping Anagrams?",
      flashA:
        "Both compute a canonical key (`keyword` or `sorted chars`) and map it to a list of matching document/item IDs for O(1) group retrieval.",
    },
  ],

  // Phase 3: Two Pointers & Sliding Window
  [
    {
      name: "Opposite Two Pointers",
      analogy:
        "Standing at opposite ends of a sorted lineup of heights: if the combined total is too small, step the left person inward (bigger value); if too big, step the right person inward.",
      mistake:
        "Applying opposite two pointers on an UNSORTED array without sorting first—skipping valid answers permanently.",
      code: `function sortedPair(arr, target) {\n  let l = 0, r = arr.length - 1;\n  while (l < r) {\n    const sum = arr[l] + arr[r];\n    if (sum === target) return [l, r];\n    if (sum < target) l++; else r--;\n  }\n  return [];\n}\nconsole.log(JSON.stringify(sortedPair([1, 4, 6, 9], 10)));`,
      out: "[0,3]",
      realUse:
        "checking palindromes, merging sorted feeds, and optimizing container pairs in O(1) space",
      kw: ["l < r", "r--"],
      blueprint: [
        "1. Ordered Prerequisite | Sorted Input | Guarantee monotonic increase left-to-right",
        "2. Boundary Cursors | l = 0, r = n - 1 | Start at extremes for full range search",
        "3. Directional Prune | sum < target ? l++ : r-- | Safely eliminates impossible pairs",
        "4. Converged Answer | O(n) Time / O(1) Space | Zero extra hash table memory used",
      ],
      bugCode: `function twoSorted(a, target) {\n  let l = 0, r = a.length - 1;\n  while (l <= r) {\n    if (a[l] + a[r] === target) return [l, r];\n    l++; r--;\n  }\n}\nconsole.log(JSON.stringify(twoSorted([1, 2, 4, 8], 9)));`,
      bugQ: "Why are there two bugs (`while (l <= r)` and moving both `l++; r--;`) in this loop?",
      bugFix: "`l <= r` lets an element pair with itself, and advancing both pointers skips `[0, 3]` / asymmetric matches",
      bugWrongs: [
        "Sorted arrays must always be traversed from center outward",
        "`r` starts at `a.length` instead of `a.length - 1`",
      ],
      bugWhy:
        "Only advance the pointer whose move brings the sum closer to `target`, and keep loop guard strictly `l < r`.",
      flashQ: "When pick Two Pointers over a HashMap for Two Sum?",
      flashA:
        "When the array is already sorted: Two Pointers uses O(1) space instead of O(n) map memory.",
    },
    {
      name: "Fast & Slow Pointers",
      analogy:
        "Two runners on a circular track: if there's a loop, the faster runner (2 steps/sec) MUST eventually lap and meet the slower runner (1 step/sec); if it's a straight road, the fast runner hits the finish line first.",
      mistake:
        "Reading `fast.next.next` without checking `fast && fast.next` first, throwing `Cannot read properties of null`.",
      code: `const nums = [1, 1, 2, 2, 3];\nlet slow = 0;\nfor (let fast = 1; fast < nums.length; fast++) {\n  if (nums[fast] !== nums[slow]) nums[++slow] = nums[fast];\n}\nconsole.log(JSON.stringify(nums.slice(0, slow + 1)));`,
      out: "[1,2,3]",
      realUse:
        "detecting cycles in state/workflow graphs and removing duplicate sorted telemetry points in-place",
      kw: ["slow", "fast"],
      blueprint: [
        "1. Unequal Speeds | slow (+1) vs fast (+k) | Creates gap/relative motion over linear scan",
        "2. Null Guard | fast && fast.next | Prevents crash when reaching end of non-loop",
        "3. State Compression | Dedup / Cycle Proof | Identifies intersection or overwrites repeats",
        "4. Linear Finish | O(n) Time / O(1) Space | Zero Set allocation required",
      ],
      bugCode: `const nums = [1, 1, 2];\nlet slow = 0;\nfor (let fast = 0; fast < nums.length; fast++) {\n  if (nums[fast] !== nums[slow]) nums[slow++] = nums[fast];\n}\nconsole.log(nums.slice(0, slow + 1));`,
      bugQ: "Why does `nums[slow++]` corrupt the first unique element `[1]` into `[2, 2]`?",
      bugFix: "Post-increment overwrites `nums[0]` instead of pre-increment `nums[++slow]` keeping index 0 intact",
      bugWrongs: [
        "`fast` must start at `nums.length - 1`",
        "`slice(0, slow + 1)` mutates `nums`",
      ],
      bugWhy:
        "Because `slow` points to the *last accepted* unique item, you must advance `slow` (`++slow`) *before* writing the new distinct value.",
      flashQ: "Why must Fast (2x) and Slow (1x) eventually meet inside a cycle?",
      flashA:
        "Each step closes their distance inside the cycle by exactly `2 - 1 = 1` node, so they cannot jump past each other without landing on the exact same node.",
    },
    {
      name: "Fixed Sliding Window",
      analogy:
        "A train window of width K sliding across a row of houses: as it moves right by 1 house, subtract the house leaving on the left and add the new house entering on the right in O(1).",
      mistake:
        "Re-summing all K items inside every position instead of reusing the prior window total.",
      code: `function maxWindowSum(arr, k) {\n  let sum = 0;\n  for (let i = 0; i < k; i++) sum += arr[i];\n  let best = sum;\n  for (let i = k; i < arr.length; i++) {\n    sum += arr[i] - arr[i - k];\n    best = Math.max(best, sum);\n  }\n  return best;\n}\nconsole.log(maxWindowSum([2, 1, 5, 1, 3, 2], 3));`,
      out: "9",
      realUse:
        "calculating peak 5-minute error bursts or rolling moving averages on production metrics",
      kw: ["arr[i] - arr[i - k]", "math.max"],
      blueprint: [
        "1. Prime Window | Sum first k elements | Computes initial window baseline once",
        "2. Slide Forward | +arr[i] - arr[i - k] | Adds entering item and evicts outgoing item",
        "3. Track Optimum | Math.max(best, sum) | Updates max/min throughput in O(1)",
        "4. Linear Complexity | O(n) Single Pass | Eliminates k multiplier on big arrays",
      ],
      bugCode: `const arr = [-5, -2, -9];\nlet sum = arr[0] + arr[1];\nlet best = 0;\nconsole.log("Max initialized wrong:", Math.max(best, sum));`,
      bugQ: "Why does `best = 0` return the wrong maximum `0` on negative arrays?",
      bugFix: "Initializing `best = 0` fails when every window sum is negative; initialize `best = sum` (the first window)",
      bugWrongs: [
        "`Math.max` ignores negative numbers",
        "Array indices must be shifted right",
      ],
      bugWhy:
        "Always seed `best = firstWindowSum` (or `-Infinity`) rather than `0` so all-negative datasets work cleanly.",
      flashQ: "When does Fixed Sliding Window apply?",
      flashA:
        "Whenever the problem fixes a contiguous length `k` (subarray size k, fixed k-second rate bucket) and asks for min/max/average over every window.",
    },
    {
      name: "Variable Sliding Window (Rate Limiter)",
      analogy:
        "An expanding rubber band (`left` to `right`): stretch `right` forward to grab more characters/requests; whenever a rule breaks (duplicate seen or rate limit exceeded), shrink `left` until valid again.",
      mistake:
        "Using `if` instead of `while` when shrinking `left`, leaving the window invalid across multiple invalid elements.",
      code: `function allowedRequests(ts, limit, win) {\n  let left = 0, ok = 0;\n  const q = [];\n  for (const t of ts) {\n    while (left < q.length && q[left] <= t - win) left++;\n    if (q.length - left < limit) { q.push(t); ok++; }\n  }\n  return ok;\n}\nconsole.log(allowedRequests([1, 1, 2, 12], 2, 10));`,
      out: "3",
      realUse:
        "powering RoleLoop Campus-NAT shared-IP sliding window rate limiting and longest-unique-substring scanners",
      kw: ["while", "left++"],
      blueprint: [
        "1. Expand Right | right++ / Push New | Include next incoming element or timestamp",
        "2. Check Invariant | Window Invalid? | E.g., expired timestamps or duplicate seen",
        "3. Shrink Left | while (invalid) left++ | Restores constraint monotonically in O(n) total",
        "4. Measure Best | right - left + 1 | Captures valid window count cleanly",
      ],
      bugCode: `function minSub(arr, target) {\n  let left = 0, sum = 0, best = Infinity;\n  for (let r = 0; r < arr.length; r++) {\n    sum += arr[r];\n    if (sum >= target) { best = Math.min(best, r - left + 1); sum -= arr[left++]; }\n  }\n  return best;\n}\nconsole.log(minSub([1, 1, 1, 100], 50));`,
      bugQ: "Why does `if (sum >= target)` return `4` instead of the true shortest length `1`?",
      bugFix: "Using `if` shrinks `left` only once instead of `while (sum >= target)` tightening down to `[100]`",
      bugWrongs: [
        "`Infinity` breaks `Math.min`",
        "`r - left + 1` adds an off-by-one element",
      ],
      bugWhy:
        "When a single big value satisfies the target multiple times over, only a `while` loop shrinks `left` completely down to optimal size.",
      flashQ: "Why is Variable Sliding Window still O(n) even with an inner `while` loop?",
      flashA:
        "Both `left` and `right` only move forward at most `n` steps total across the whole run (`<= 2n` operations), so amortized cost is O(n).",
    },
  ],

  // Phase 4: Stacks, Monotonic Stacks & Queues
  [
    {
      name: "Balanced Brackets Stack Parser",
      analogy:
        "A stack of plates: every opening bracket `(` `{` `[` goes onto the top of the stack; every closing bracket `)` `}` `]` must match the exact top plate removed (`pop`).",
      mistake:
        "Returning `true` when the loop finishes without checking `stack.length === 0`—accepting unclosed strings like `'((('`!",
      code: `function validBrackets(s) {\n  const pair = { ")": "(", "}": "{", "]": "[" };\n  const st = [];\n  for (const ch of s) {\n    if ("({[".includes(ch)) st.push(ch);\n    else if (st.pop() !== pair[ch]) return false;\n  }\n  return st.length === 0;\n}\nconsole.log(validBrackets("({[]})"), validBrackets("((("));`,
      out: "true false",
      realUse:
        "validating JSON payloads, IDE bracket syntax highlighting, and HTML tag nesting",
      kw: ["st.pop()", "st.length === 0"],
      blueprint: [
        "1. Tokenize Stream | Character Scan | Read opening vs closing delimiters left-to-right",
        "2. Open Push | st.push(ch) | Remember most recent unclosed opener at top",
        "3. Close Match | st.pop() === pair[ch] | Verify LIFO innermost match immediately",
        "4. Empty Stack Proof | st.length === 0 | Reject lingering unclosed opening tokens",
      ],
      bugCode: `function check(s) {\n  let open = 0;\n  for (const c of s) open += c === "(" ? 1 : -1;\n  return open === 0;\n}\nconsole.log(check(")("));`,
      bugQ: "Why does counter-based checking wrongly return `true` for `')('`?",
      bugFix: "A plain integer counter doesn't guard against closing before opening (`open < 0`) or mixed bracket types",
      bugWrongs: [
        "`+=` skips the second character",
        "Only strings longer than 4 brackets need validation",
      ],
      bugWhy:
        "A stack (or guard `if (open < 0) return false`) tracks LIFO order, catching `')('` and `'([)]'` immediately.",
      flashQ: "Why does an API JSON parser use a Stack under the hood?",
      flashA:
        "Nested objects `{}` and arrays `[]` follow strict Last-In-First-Out opening/closing rules that a Stack enforces cleanly.",
    },
    {
      name: "Min-Stack & Undo History",
      analogy:
        "A delivery truck carrying boxes plus a sticky note on each box recording the lightest box loaded *so far*: even if you unload the top box, the note underneath still tells you the current minimum in O(1).",
      mistake:
        "Scanning the whole stack with `Math.min(...stack)` on `.getMin()`, violating O(1) requirements.",
      code: `class MinStack {\n  constructor() { this.st = []; this.mins = []; }\n  push(x) { this.st.push(x); this.mins.push(this.mins.length ? Math.min(x, this.mins[this.mins.length - 1]) : x); }\n  pop() { this.mins.pop(); return this.st.pop(); }\n  getMin() { return this.mins[this.mins.length - 1]; }\n}\nconst ms = new MinStack(); ms.push(5); ms.push(2); ms.push(8); ms.pop();\nconsole.log("Current Min:", ms.getMin());`,
      out: "Current Min: 2",
      realUse:
        "implementing instant Undo/Redo snapshots in text editors and constant-time SLA threshold tracking",
      kw: ["this.mins", "getmin"],
      blueprint: [
        "1. Dual Stack State | Values + Running Mins | Mirror stack height with current min at depth",
        "2. Push Sync | min(x, prevMin) | Captures new running floor on every insertion",
        "3. Pop Sync | Pop Both Stacks | Automatically reverts min when top leaves",
        "4. Query API | mins[top] in O(1) | Zero rescanning regardless of stack depth",
      ],
      bugCode: `const st = [5, 2];\nlet minVal = 2;\nst.pop();\nconsole.log("Stale min after pop:", minVal);`,
      bugQ: "Why does keeping only a single variable `let minVal` fail on `pop()`?",
      bugFix: "Once `2` is popped off the stack, a single scalar forgets the earlier minimum (`5`)",
      bugWrongs: [
        "`st.pop()` clears the entire array",
        "`minVal` only tracks positive numbers",
      ],
      bugWhy:
        "Recording the running minimum alongside every stack frame (a parallel min stack) makes `getMin()` O(1) across arbitrarily deep pops.",
      flashQ: "How do you maintain O(1) `getMin()` without extra O(n) sorting?",
      flashA:
        "Push `[val, Math.min(val, currentMin)]` pairs or keep a synchronized auxiliary `mins` stack so popping restores the prior minimum automatically.",
    },
    {
      name: "FIFO Queue & Webhook Buffer",
      analogy:
        "A movie-ticket counter line (`FIFO`): whoever arrives first gets served first, ensuring urgent payment webhooks don't wait out of order.",
      mistake:
        "Confusing Stack (LIFO) with Queue (FIFO) during breadth-first crawls—causing deep branches to starve shallow nearby paths.",
      code: `const queue = [];\nlet head = 0;\nfunction enqueue(ev) { queue.push(ev); }\nfunction dequeue() { return head < queue.length ? queue[head++] : null; }\nenqueue("webhook_1"); enqueue("webhook_2");\nconsole.log("First served:", dequeue(), "| Next:", dequeue());`,
      out: "First served: webhook_1 | Next: webhook_2",
      realUse:
        "buffering background email/webhook retries and BFS level-by-level traversal",
      kw: ["enqueue", "dequeue"],
      blueprint: [
        "1. Arrival Tail | queue.push(item) | Appends jobs in chronological order O(1)",
        "2. Service Cursor | head Index Pointer | Reads oldest waiting job in O(1)",
        "3. FIFO Guarantee | Fair Ordering | Prevents starvation under burst traffic",
        "4. Compaction Step | Trim Consumed Prefix | Keeps queue memory bounded cleanly",
      ],
      bugCode: `const q = ["a", "b", "c"];\nconsole.log("Wrong LIFO:", q.pop());`,
      bugQ: "Why is calling `.pop()` on an array wrong for implementing a FIFO Queue?",
      bugFix: "`.pop()` removes `'c'` (the newest item = Stack LIFO) instead of `'a'` (oldest = Queue FIFO)",
      bugWrongs: [
        "`.pop()` modifies strings into numbers",
        "Queues always sort items alphabetically",
      ],
      bugWhy:
        "FIFO serves from the front (`head++`), while `.pop()` removes from the tail (LIFO stack behavior).",
      flashQ: "Why use a `head` pointer instead of `Array.shift()` in interview JS?",
      flashA:
        "`Array.shift()` takes O(n) per dequeue and causes O(n^2) BFS runtimes on large graphs; incrementing a `head` index stays O(1).",
    },
    {
      name: "Monotonic Stack (Next Greater)",
      analogy:
        "People standing in line looking right: a tall person arriving blocks everyone shorter in front of them from needing to keep waiting—pop those shorter waiting items immediately.",
      mistake:
        "Pushing values instead of *indices* onto the stack, making it impossible to write answers back to the original positions.",
      code: `function nextGreater(nums) {\n  const res = Array(nums.length).fill(-1);\n  const st = [];\n  for (let i = 0; i < nums.length; i++) {\n    while (st.length && nums[st[st.length - 1]] < nums[i]) {\n      res[st.pop()] = nums[i];\n    }\n    st.push(i);\n  }\n  return res;\n}\nconsole.log(JSON.stringify(nextGreater([2, 1, 5, 3])));`,
      out: "[5,5,-1,-1]",
      realUse:
        "calculating stock-span recovery days, histogram max areas, and latency spike durations in O(n)",
      kw: ["res[st.pop()]", "st.push(i)"],
      blueprint: [
        "1. Store Indices | Stack st = [i...] | Keeps track of unresolved prior positions",
        "2. Strictly Ordered Invariant | Top <= Current? | Pops unresolved items once bigger element hits",
        "3. Resolve Backwards | res[st.pop()] = nums[i] | Records first greater neighbor in O(1)",
        "4. Push Current | Wait For Future | Every index enters and leaves stack at most once -> O(n)",
      ],
      bugCode: `function nextG(nums) {\n  const st = [];\n  for (const v of nums) {\n    while (st.length && st[st.length - 1] < v) st.pop();\n    st.push(v);\n  }\n  return st;\n}\nconsole.log(JSON.stringify(nextG([2, 1, 5])));`,
      bugQ: "Why does `nextG` fail to produce the `[5, 5, -1]` answer array?",
      bugFix: "It returns leftover stack values instead of storing *indices* to populate a result array at popped positions",
      bugWrongs: [
        "`while` must run `st.shift()`",
        "`nums` must be sorted descending first",
      ],
      bugWhy:
        "Always store indices `i` in a monotonic stack so when `nums[i]` pops a waiting index `idx`, you assign `res[idx] = nums[i]` directly.",
      flashQ: "Prove why Next Greater Element with a Monotonic Stack runs in O(n), not O(n^2).",
      flashA:
        "Each element is pushed once and popped at most once across the entire array scan, totaling <= 2n operations.",
    },
  ],

  // Phase 5: Binary Search & Divide/Conquer
  [
    {
      name: "Classic Binary Search Boundary",
      analogy:
        "Opening a dictionary right in the middle: if your word comes later, throw away the entire left half in one blink—halving 1,000,000 items down to 20 guesses!",
      mistake:
        "Writing `mid = (l + r) / 2` in strongly typed languages (causing floating-point indices in JS or 32-bit int overflow in Java/C++).",
      code: `function binarySearch(arr, target) {\n  let l = 0, r = arr.length - 1;\n  while (l <= r) {\n    const mid = l + Math.floor((r - l) / 2);\n    if (arr[mid] === target) return mid;\n    if (arr[mid] < target) l = mid + 1; else r = mid - 1;\n  }\n  return -1;\n}\nconsole.log("Found index:", binarySearch([2, 5, 8, 12, 19], 12));`,
      out: "Found index: 3",
      realUse:
        "searching ordered time-series logs and bisecting breaking commits (`git bisect`) in O(log n)",
      kw: ["math.floor", "mid + 1"],
      blueprint: [
        "1. Sorted Range | [l, r] Inclusive | Search space halves after every probe",
        "2. Overflow-Safe Mid | l + floor((r - l)/2) | Never overflows 32-bit ints or floats",
        "3. Shrink Window | l = mid + 1 / r = mid - 1 | Avoids infinite loop around mid",
        "4. Result | O(log n) Probes | ~20 checks for 1,000,000 records",
      ],
      bugCode: `function bsWrong(arr, t) {\n  let l = 0, r = arr.length - 1;\n  while (l <= r) {\n    const mid = Math.floor((l + r) / 2);\n    if (arr[mid] === t) return mid;\n    if (arr[mid] < t) l = mid; else r = mid;\n  }\n  return -1;\n}\nconsole.log(bsWrong([1, 5], 5));`,
      bugQ: "Why does `bsWrong([1, 5], 5)` hang forever in an infinite loop?",
      bugFix: "Setting `l = mid` instead of `l = mid + 1` leaves `[l=0, r=1]` stuck at `mid = 0` forever",
      bugWrongs: [
        "`arr.length - 1` skips the last item",
        "Binary search requires odd-length arrays",
      ],
      bugWhy:
        "Because `arr[mid]` was already checked unequal, always exclude `mid` (`l = mid + 1`, `r = mid - 1`) in standard exact lookup.",
      flashQ: "Why write `l + Math.floor((r - l) / 2)` instead of `(l + r) >> 1` or `(l + r) / 2`?",
      flashA:
        "`Math.floor` guarantees an integer index in JS, and `l + ((r - l) / 2)` prevents integer overflow when `l + r` exceeds `2^31 - 1` in Java/C++.",
    },
    {
      name: "Lower / Upper Bound Lookup",
      analogy:
        "Searching an exam schedule for the *first* slot at or after 10:00 AM—even if duplicates exist, keep saving the match and pushing the right pointer left to find the earliest occurrence.",
      mistake:
        "Returning the first `mid` where `arr[mid] === target`, which might be in the middle of duplicate `[2, 2, 2, 2]` records.",
      code: `function firstPos(arr, target) {\n  let l = 0, r = arr.length - 1, ans = -1;\n  while (l <= r) {\n    const mid = l + Math.floor((r - l) / 2);\n    if (arr[mid] >= target) { if (arr[mid] === target) ans = mid; r = mid - 1; }\n    else l = mid + 1;\n  }\n  return ans;\n}\nconsole.log("First index of 5:", firstPos([1, 5, 5, 5, 9], 5));`,
      out: "First index of 5: 1",
      realUse:
        "finding the earliest timestamp inside a Postgres B-Tree log range query",
      kw: ["ans = mid", "r = mid - 1"],
      blueprint: [
        "1. Candidate Record | ans = -1 Default | Stores earliest matching position seen so far",
        "2. Leftward Push | arr[mid] >= target -> r = mid-1 | Continues checking left half after hit",
        "3. Exact Check | arr[mid] === target | Distinguishes exact hit from pure upper bound",
        "4. Result | Lower-Bound Index | Deterministic O(log n) start boundary",
      ],
      bugCode: `function firstBad(arr, t) {\n  let l = 0, r = arr.length - 1;\n  while (l <= r) {\n    const m = (l + r) >> 1;\n    if (arr[m] === t) return m;\n    if (arr[m] < t) l = m + 1; else r = m - 1;\n  }\n  return -1;\n}\nconsole.log(firstBad([1, 5, 5, 5, 9], 5));`,
      bugQ: "Why does `firstBad([1, 5, 5, 5, 9], 5)` return `2` instead of `1`?",
      bugFix: "It returns immediately at the middle hit `m = 2` instead of recording `ans` and searching left (`r = m - 1`)",
      bugWrongs: [
        "Bitshift `>> 1` rounds up instead of down",
        "Sorted arrays cannot hold duplicate numbers",
      ],
      bugWhy:
        "Finding the leftmost boundary requires saving `ans = m` and still narrowing `r = m - 1` until `l > r`.",
      flashQ: "How do you count total occurrences of `target` in a sorted array in O(log n)?",
      flashA:
        "Compute `lastPos(target) - firstPos(target) + 1` using two binary searches—no linear scan required!",
    },
    {
      name: "Search in Rotated Array",
      analogy:
        "Splitting a shifted clock face `[4,5,6,7,0,1,2]` in half: at least ONE of the two halves MUST still be cleanly sorted—check if your target falls inside that sorted half to discard the other half safely.",
      mistake:
        "Checking `arr[l] <= arr[mid]` without `<=`, failing when the array has only 2 items (`[3, 1]`, `l === mid`).",
      code: `function searchRotated(nums, target) {\n  let l = 0, r = nums.length - 1;\n  while (l <= r) {\n    const m = l + Math.floor((r - l) / 2);\n    if (nums[m] === target) return m;\n    if (nums[l] <= nums[m]) {\n      if (nums[l] <= target && target < nums[m]) r = m - 1; else l = m + 1;\n    } else {\n      if (nums[m] < target && target <= nums[r]) l = m + 1; else r = m - 1;\n    }\n  }\n  return -1;\n}\nconsole.log("Index of 0:", searchRotated([4, 5, 6, 7, 0, 1, 2], 0));`,
      out: "Index of 0: 4",
      realUse:
        "querying rotated ring-buffer log shards without full re-sorting",
      kw: ["nums[l] <= nums[m]", "searchrotated"],
      blueprint: [
        "1. Split Pivot | mid Index | One side of rotated array is always sorted",
        "2. Sorted Half Check | nums[l] <= nums[m] | Determines which half has clean order",
        "3. Range Inclusion | target in [sorted bounds] | Decides left vs right jump reliably",
        "4. O(log n) Match | Found or -1 | Handles circular rotation shifts in log time",
      ],
      bugCode: `function rot(nums, t) {\n  let l = 0, r = nums.length - 1;\n  while (l <= r) {\n    const m = Math.floor((l + r) / 2);\n    if (nums[m] === t) return m;\n    if (nums[l] < nums[m]) { if (t >= nums[l] && t < nums[m]) r = m - 1; else l = m + 1; }\n    else { l = m + 1; }\n  }\n  return -1;\n}\nconsole.log(rot([3, 1], 1));`,
      bugQ: "Why does `nums[l] < nums[m]` (strict `<` instead of `<=`) fail edge cases on 2 elements?",
      bugFix: "When `l === m` (`[3, 1]`, target `1`), `3 < 3` is false, pushing into wrong branch if bounds aren't checked",
      bugWrongs: [
        "Rotated arrays cannot be length 2",
        "Target must always be greater than `nums[0]`",
      ],
      bugWhy:
        "When `[l, r]` narrows down to 2 items, `m === l`! Using `<=` treats `[l..m]` cleanly as sorted single element and evaluates `[m+1..r]` accurately.",
      flashQ: "What invariant guarantees `searchRotated` works in O(log n) with distinct values?",
      flashA:
        "For any pivot `mid`, at least one of `[l..mid]` or `[mid..r]` is strictly monotonically sorted and can be range-tested in O(1).",
    },
    {
      name: "Binary Search on Answer",
      analogy:
        "Instead of searching an index inside an array, binary-search the *speed or capacity* (`1..maxSpeed`): 'Can workers ship all parcels within D days at speed S?' If yes, record S and try slower speeds.",
      mistake:
        "Setting initial upper bound `r` too low (like `Math.max(...weights)` instead of `sum(weights)` when `days === 1`).",
      code: `function minCapacity(weights, days) {\n  let l = Math.max(...weights), r = weights.reduce((a, b) => a + b, 0), ans = r;\n  const canShip = (cap) => {\n    let d = 1, cur = 0;\n    for (const w of weights) { if (cur + w > cap) { d++; cur = 0; } cur += w; }\n    return d <= days;\n  };\n  while (l <= r) {\n    const m = l + Math.floor((r - l) / 2);\n    if (canShip(m)) { ans = m; r = m - 1; } else l = m + 1;\n  }\n  return ans;\n}\nconsole.log("Min ship capacity:", minCapacity([1, 2, 3, 4, 5], 2));`,
      out: "Min ship capacity: 9",
      realUse:
        "right-sizing cloud worker batch concurrency or delivery truck capacities under SLA deadlines",
      kw: ["canship", "r = m - 1"],
      blueprint: [
        "1. Feasible Bounds | [max(item), sum(items)] | Exact min/max domain of valid capacities",
        "2. Greedy Checker | canShip(mid) -> bool | O(n) simulation verifies if capacity mid suffices",
        "3. Monotonic Search | true -> try smaller (r=m-1) | Binary searches answer space in O(log(sum))",
        "4. Optimal Capacity | O(n log(sum)) | Standard FAANG / product-company OA pattern",
      ],
      bugCode: `function badCap(weights, days) {\n  let l = 1, r = Math.max(...weights);\n  console.log("Upper bound too small for days=1:", r);\n}`,
      bugQ: "Why do BOTH bounds fail when `l = 1` and `r = Math.max(...weights)`?",
      bugFix: "No package fits if `cap < max(weights)`, and when `days = 1`, total needed capacity is `sum(weights)`",
      bugWrongs: [
        "`Math.max(...weights)` fails on empty-free numeric arrays",
        "Binary search cannot work with helper functions",
      ],
      bugWhy:
        "Define search bounds strictly from reality: lower bound = largest single unbreakable unit (`max`), upper bound = everything at once (`sum`).",
      flashQ: "How do you spot a 'Binary Search on Answer' interview question?",
      flashA:
        "When the prompt asks for 'minimum possible maximum capacity/speed' or 'maximum possible minimum distance' and checking feasibility for a candidate X is an easy greedy pass.",
    },
  ],

  // Phase 6: Recursion & Backtracking
  [
    {
      name: "Recursion Call Stack & Base Case",
      analogy:
        "Russian nesting dolls: every recursive call opens a smaller doll (`f(n - 1)`) until hitting the solid smallest core (`if (n <= 1) return 1`), then closes back up cleanly.",
      mistake:
        "Omitting the base case or stepping the wrong direction (`f(n + 1)`), blowing up the stack with `Maximum call stack size exceeded`.",
      code: `function factorial(n) {\n  if (n <= 1) return 1;\n  return n * factorial(n - 1);\n}\nconsole.log("5! =", factorial(5));`,
      out: "5! = 120",
      realUse:
        "traversing nested directory trees, deep JSON schema checks, and recursive comment threads",
      kw: ["if (n <= 1)", "factorial("],
      blueprint: [
        "1. Base Condition | Smallest Valid Input | Terminates recursion before stack overflow",
        "2. Subproblem Step | Shrink Input (n - 1) | Moves strictly closer to base case",
        "3. Stack Frames | Call & Unwind | Pushes local state per depth and combines return",
        "4. Result | Composed Return Value | Clean structural decomposition for trees",
      ],
      bugCode: `function countDown(n) {\n  console.log(n);\n  return countDown(n - 1);\n}\n// Would crash with RangeError if called!`,
      bugQ: "What happens at runtime if you invoke `countDown(5)` without a base case?",
      bugFix: "It recurses into negatives (`0, -1, -2...`) until throwing `RangeError: Maximum call stack size exceeded`",
      bugWrongs: [
        "JavaScript stops recursion automatically at 0",
        "`console.log` stops negative iterations",
      ],
      bugWhy:
        "Every recursion MUST check its termination boundary (`if (n <= 0) return;`) as line 1 before making a recursive call.",
      flashQ: "How much memory does a recursion of depth `d` consume even with no arrays allocated?",
      flashA:
        "O(d) stack frame space in the call stack—which is why linear recursions at depth 100,000 must be converted to iterative loops.",
    },
    {
      name: "Subsets & Decision Trees",
      analogy:
        "Ordering pizza toppings: for every topping (`Pick` vs `Skip`), branch into two choices down the line—recording the chosen tray when you reach the end.",
      mistake:
        "Pushing `res.push(cur)` instead of a snapshot copy `res.push([...cur])`, leaving every saved result mutated empty at the end!",
      code: `function subsets(nums) {\n  const res = [];\n  function dfs(i, cur) {\n    if (i === nums.length) { res.push([...cur]); return; }\n    cur.push(nums[i]); dfs(i + 1, cur); cur.pop();\n    dfs(i + 1, cur);\n  }\n  dfs(0, []);\n  return res;\n}\nconsole.log("Count:", subsets([1, 2, 3]).length);`,
      out: "Count: 8",
      realUse:
        "generating feature-flag rollout combinations and multi-filter configuration matrices",
      kw: ["[...cur]", "cur.pop()"],
      blueprint: [
        "1. Binary Branch | Include vs Exclude | Explores all 2^n subsets systematically",
        "2. Shared Path Buffer | cur.push -> recurse | Avoids allocating intermediate arrays per step",
        "3. Snapshot Copy | res.push([...cur]) | Clones current combination safely at leaf",
        "4. Undo Mutation | cur.pop() Backtrack | Restores exact state before sibling branch",
      ],
      bugCode: `const res = [], cur = [1];\nres.push(cur);\ncur.pop();\nconsole.log("Mutated snapshot:", JSON.stringify(res));`,
      bugQ: "Why does `res` become `[[]]` instead of `[[1]]` after `cur.pop()`?",
      bugFix: "Pushing `cur` stores a reference to the shared array; mutating `cur` later erases saved results too",
      bugWrongs: [
        "`cur.pop()` clears all arrays in memory",
        "`res.push` clones arrays only for length > 1",
      ],
      bugWhy:
        "Always push a shallow copy `[...cur]` (`cur.slice()`) whenever capturing an answer inside backtracking.",
      flashQ: "Why is `2^n` manageable at n <= 20 but impossible at n = 50?",
      flashA:
        "`2^20` is ~1 million operations (~5ms), whereas `2^50` is > 1 quadrillion (`10^15`) — exponential backtracking signals n <= 20 constraints in OAs.",
    },
    {
      name: "Permutations & State Choices",
      analogy:
        "Arranging 3 VIP speakers into 3 seats: once a speaker takes Seat 1 (`used[i] = true`), only the remaining unused speakers can try Seat 2—then free the seat when backtracking.",
      mistake:
        "Forgetting to reset `used[i] = false` after the recursive call returns.",
      code: `function permute(nums) {\n  const res = [], used = Array(nums.length).fill(false);\n  function dfs(cur) {\n    if (cur.length === nums.length) { res.push([...cur]); return; }\n    for (let i = 0; i < nums.length; i++) {\n      if (used[i]) continue;\n      used[i] = true; cur.push(nums[i]);\n      dfs(cur);\n      cur.pop(); used[i] = false;\n    }\n  }\n  dfs([]);\n  return res;\n}\nconsole.log("3! =", permute([1, 2, 3]).length);`,
      out: "3! = 6",
      realUse:
        "enumerating small delivery route orderings and test-case execution permutations",
      kw: ["used[i] = true", "used[i] = false"],
      blueprint: [
        "1. Choice Loop | All Unused Indices | Checks `used[i]` availability mask",
        "2. Apply State | used[i]=true + push | Marks item chosen along current path",
        "3. Recurse Depth | cur.length === n | Collects complete permutation copy",
        "4. Undo State | pop + used[i]=false | Restores choice cleanly for next iteration",
      ],
      bugCode: `function badPerm(nums) {\n  let calls = 0;\n  const used = [false, false];\n  function dfs(d) { if (d === 2) { calls++; return; } for (let i = 0; i < 2; i++) { if (!used[i]) { used[i] = true; dfs(d + 1); } } }\n  dfs(0); return calls;\n}\nconsole.log(badPerm([1, 2]));`,
      bugQ: "Why does `badPerm([1, 2])` only generate `1` permutation instead of `2`?",
      bugFix: "It forgets `used[i] = false` after `dfs(d + 1)` returns, locking elements permanently used",
      bugWrongs: [
        "`d === 2` returns too early",
        "Permutations require `i` starting at `d`",
      ],
      bugWhy:
        "Backtracking is Choose -> Explore -> Unchoose. Missing the 'Unchoose' (`used[i] = false`) leaves all items locked after the first leaf.",
      flashQ: "What is the time complexity of generating all permutations of length `n`?",
      flashA:
        "O(n * n!) because there are `n!` permutations and copying each finished array of length `n` costs O(n).",
    },
    {
      name: "Grid DFS Flood-Fill Search",
      analogy:
        "Pouring paint onto one connected '1' tile on a 2D pixel grid: mark visited tiles immediately (`grid[r][c] = '0'`) and spread Up, Down, Left, Right to count islands without revisiting pixels.",
      mistake:
        "Checking out-of-bounds *after* reading `grid[r][c]`, or forgetting to mark visited before recursing (infinite ping-pong loop!).",
      code: `function countIslands(grid) {\n  let islands = 0;\n  function fill(r, c) {\n    if (r < 0 || c < 0 || r >= grid.length || c >= grid[0].length || grid[r][c] !== 1) return;\n    grid[r][c] = 0;\n    fill(r + 1, c); fill(r - 1, c); fill(r, c + 1); fill(r, c - 1);\n  }\n  for (let r = 0; r < grid.length; r++) for (let c = 0; c < grid[0].length; c++) {\n    if (grid[r][c] === 1) { islands++; fill(r, c); }\n  }\n  return islands;\n}\nconsole.log("Islands:", countIslands([[1,1,0],[0,1,0],[0,0,1]]));`,
      out: "Islands: 2",
      realUse:
        "detecting connected clusters on heatmaps, network outage zones, and campus zone graphs",
      kw: ["grid[r][c] = 0", "fill("],
      blueprint: [
        "1. Matrix Scan | Each Row & Col | Triggers flood-fill whenever fresh '1' land hits",
        "2. Bounds First | r, c in [0..H/W) | Safely rejects out-of-grid coordinates first",
        "3. Sink / Visit | grid[r][c] = 0 | Marks cell visited immediately to avoid cycles",
        "4. 4-Way Spread | N/S/E/W Neighbors | Merges entire connected cluster in O(R * C)",
      ],
      bugCode: `function unsafeFill(g, r, c) {\n  if (g[r][c] !== 1 || r < 0) return;\n}`,
      bugQ: "Why does `if (g[r][c] !== 1 || r < 0)` crash when `r === -1`?",
      bugFix: "It indexes `g[-1][c]` *before* checking `r < 0`, throwing TypeError on undefined row",
      bugWrongs: [
        "`!==` only works on strings",
        "Columns `c` must always be checked after reading rows",
      ],
      bugWhy:
        "Always check ALL matrix bounds (`r < 0 || c < 0 || r >= H || c >= W`) BEFORE indexing `g[r][c]`.",
      flashQ: "Why is Number of Islands O(R * C) instead of exponential?",
      flashA:
        "Because every grid cell is marked visited (`0`) once and never re-entered, each cell's 4 neighbors are checked at most once.",
    },
  ],

  // Phase 7: Linked Lists & In-Memory Caches
  [
    {
      name: "Reverse Singly Linked List",
      analogy:
        "Reversing a chain of train cars: before detaching Car B's link from Car C to point backward to Car A, save `next = cur.next` in your pocket so you don't lose the rest of the train!",
      mistake:
        "Overwriting `cur.next = prev` without first saving `const next = cur.next`.",
      code: `function reverseList(head) {\n  let prev = null, cur = head;\n  while (cur) { const nxt = cur.next; cur.next = prev; prev = cur; cur = nxt; }\n  return prev;\n}\nconst n = { v: 1, next: { v: 2, next: { v: 3, next: null } } };\nconst rev = reverseList(n);\nconsole.log(rev.v, "->", rev.next.v, "->", rev.next.next.v);`,
      out: "3 -> 2 -> 1",
      realUse:
        "reversing linked navigation breadcrumbs and undo command chains in O(1) memory",
      kw: ["nxt = cur.next", "cur.next = prev"],
      blueprint: [
        "1. Save Next | nxt = cur.next | Preserves forward chain before flipping link",
        "2. Reverse Link | cur.next = prev | Points current node backward cleanly",
        "3. Advance Pair | prev = cur; cur = nxt | Shifts both cursors one step ahead",
        "4. New Head | Return prev | Returns tail node cleanly in O(n) / O(1) space",
      ],
      bugCode: `function brokenRev(head) {\n  let prev = null, cur = head;\n  while (cur) { cur.next = prev; prev = cur; cur = cur.next; }\n  return prev;\n}`,
      bugQ: "Why does `brokenRev` drop the entire tail after node 1?",
      bugFix: "`cur.next = prev` wipes out the link to node 2 before `cur = cur.next` reads it, stopping at `null`",
      bugWrongs: [
        "Linked lists cannot be traversed with `while (cur)`",
        "`prev` must start at `head`",
      ],
      bugWhy:
        "Three-pointer swap (`nxt = cur.next; cur.next = prev; prev = cur; cur = nxt;`) preserves the remaining chain before mutating links.",
      flashQ: "Why return `prev` instead of `cur` after `while (cur)` exits?",
      flashA:
        "When `while (cur)` ends, `cur` is `null` past the end, while `prev` points to the exact last non-null node (the new head).",
    },
    {
      name: "Merge Two Sorted Streams",
      analogy:
        "Zipping two sorted stacks of test papers into one sorted binder: use a blank `dummy` cover page at the start so you never write special `if (head === null)` cases for the first item.",
      mistake:
        "Forgetting to attach whichever non-empty list tail remains after the `while (a && b)` loop finishes.",
      code: `function merge(a, b) {\n  const dummy = { v: 0, next: null };\n  let tail = dummy;\n  while (a && b) {\n    if (a.v <= b.v) { tail.next = a; a = a.next; } else { tail.next = b; b = b.next; }\n    tail = tail.next;\n  }\n  tail.next = a ?? b;\n  return dummy.next;\n}\nconst r = merge({ v: 1, next: { v: 4, next: null } }, { v: 2, next: null });\nconsole.log(r.v, r.next.v, r.next.next.v);`,
      out: "1 2 4",
      realUse:
        "merging sorted log shards across microservices and external merge-sort chunks",
      kw: ["dummy", "tail.next = a ?? b"],
      blueprint: [
        "1. Dummy Anchor | Sentinel Node | Eliminates null-head edge conditions",
        "2. Compare Heads | a.v <= b.v | Attaches smaller node to `tail.next`",
        "3. Advance Tail | tail = tail.next | Keeps appending linearly in O(n + m)",
        "4. Attach Remainder | tail.next = a ?? b | Connects leftover already-sorted chain in O(1)",
      ],
      bugCode: `function mergeLeak(a, b) {\n  const d = { v: 0, next: null }; let t = d;\n  while (a && b) { if (a.v <= b.v) { t.next = a; a = a.next; } else { t.next = b; b = b.next; } t = t.next; }\n  return d.next;\n}`,
      bugQ: "What happens if list `a` is `[1]` and list `b` is `[2, 5, 9]` in `mergeLeak`?",
      bugFix: "`[2, 5, 9]` is dropped completely because `t.next = a ?? b` was omitted after the loop",
      bugWrongs: [
        "`while (a && b)` loops forever when one list ends",
        "`d.next` is always `null`",
      ],
      bugWhy:
        "Once one stream finishes, the entire remaining tail of the other stream is already sorted—link it in O(1) with `t.next = a ?? b`.",
      flashQ: "Why use a `dummy` sentinel node on linked-list builders?",
      flashA:
        "It avoids fragile `if (!head)` branching on node #1 and guarantees `dummy.next` always points to the clean real head.",
    },
    {
      name: "LRU Cache (O(1) Get & Evict)",
      analogy:
        "A small desk shelf holding only 2 books: whenever you read a book, place it at the front (`most recently used`). When a 3rd book arrives and shelf is full, evict whichever sits untouched at the very back!",
      mistake:
        "Forgetting to update recency on `.get(key)` reads (evicting hot keys instead of stale ones!).",
      code: `class LRUCache {\n  constructor(cap) { this.cap = cap; this.m = new Map(); }\n  get(k) {\n    if (!this.m.has(k)) return -1;\n    const v = this.m.get(k); this.m.delete(k); this.m.set(k, v); return v;\n  }\n  put(k, v) {\n    if (this.m.has(k)) this.m.delete(k);\n    this.m.set(k, v);\n    if (this.m.size > this.cap) this.m.delete(this.m.keys().next().value);\n  }\n}\nconst c = new LRUCache(2); c.put("a", 1); c.put("b", 2); c.get("a"); c.put("c", 3);\nconsole.log("Has b?", c.get("b"), "| Has a?", c.get("a"));`,
      out: "Has b? -1 | Has a? 1",
      realUse:
        "caching hot product/user sessions inside Redis or Node API servers with bounded RAM",
      kw: ["this.m.delete(k)", "this.m.keys().next()"],
      blueprint: [
        "1. Ordered Map / List | O(1) Access + Order | Pairs hash lookup with recency ordering",
        "2. Promote on Read | delete(k) + set(k, v) | Refreshes key to newest position on `.get()`",
        "3. Upsert Guard | delete if exists | Prevents duplicate entries shrinking effective cap",
        "4. Head Eviction | size > cap -> drop first | Evicts oldest untouched key in O(1)",
      ],
      bugCode: `// Updating value in Map WITHOUT delete + re-insert keeps OLD insertion position!\nconst m = new Map([["a", 1], ["b", 2]]);\nm.set("a", 99);\nconsole.log("Oldest key is STILL:", m.keys().next().value);`,
      bugQ: "Why does `m.set('a', 99)` break LRU eviction order in JS `Map` (or LinkedHashMap)?",
      bugFix: "In-place update doesn't move `'a'` to most-recent; you MUST `delete('a')` before `set('a', 99)`",
      bugWrongs: [
        "`Map` drops keys automatically after `.set`",
        "`keys().next()` returns the newest key",
      ],
      bugWhy:
        "JS `Map` preserves *first* insertion order on overwrite. Deleting then setting moves the key cleanly to the tail in O(1).",
      flashQ: "In systems interviews, what two structures build an LRU Cache from scratch?",
      flashA:
        "A HashMap (`key -> node` for O(1) lookup) paired with a Doubly Linked List (`head <-> tail` for O(1) unlink and move-to-front).",
    },
    {
      name: "Midpoint Split & Cycle Detection",
      analogy:
        "Sending one walker (1 step) and one sprinter (2 steps) across a bridge: the instant the sprinter reaches the far side, the walker stands right in the exact center!",
      mistake:
        "Splitting without severing `slow.next = null`, causing infinite recursion during linked-list Merge Sort.",
      code: `function findMiddle(head) {\n  let slow = head, fast = head;\n  while (fast && fast.next) { slow = slow.next; fast = fast.next.next; }\n  return slow.v;\n}\nconst list = { v: 10, next: { v: 20, next: { v: 30, next: null } } };\nconsole.log("Middle value:", findMiddle(list));`,
      out: "Middle value: 20",
      realUse:
        "bisecting linked structures for O(n log n) Merge Sort and verifying DAG acyclicity",
      kw: ["fast && fast.next", "fast.next.next"],
      blueprint: [
        "1. Sync Start | slow = fast = head | Both cursors begin together",
        "2. 2:1 Ratio | slow=+1, fast=+2 | Halves step position deterministically",
        "3. Bounds Safe Guard | fast && fast.next | Handles both odd and even list lengths cleanly",
        "4. Center Node | Return slow | Gives split pivot for divide-and-conquer",
      ],
      bugCode: `function badMid(h) {\n  let s = h, f = h;\n  while (f.next.next) { s = s.next; f = f.next.next; }\n  return s.v;\n}`,
      bugQ: "Why does `while (f.next.next)` crash on 2-node even-length lists?",
      bugFix: "If `f` reaches `null` or the final node has `next === null`, reading `f.next.next` throws TypeError",
      bugWrongs: [
        "Even-length lists don't have middle elements",
        "`s.next` moves two positions at once",
      ],
      bugWhy:
        "Always guard `while (fast && fast.next)` before dereferencing `fast.next.next`.",
      flashQ: "Why does Merge Sort outperform QuickSort on Linked Lists?",
      flashA:
        "Linked lists don't support O(1) random array indexing for QuickSort pivots, whereas Merge Sort merges pointers in O(n log n) with O(1) extra node links.",
    },
  ],

  // Phase 8: Trees, BSTs & Breadth-First Search
  [
    {
      name: "Binary Tree Traversals (DFS)",
      analogy:
        "Visiting a family tree: Preorder greets Parent -> Left -> Right; Inorder prints Left -> Parent -> Right (which sorts any BST!); Postorder visits children first before deleting/summing at Parent.",
      mistake:
        "Assuming Preorder prints a Binary Search Tree sorted—only **Inorder (`Left -> Node -> Right`)** gives sorted ascending output!",
      code: `function inorder(node, out = []) {\n  if (!node) return out;\n  inorder(node.l, out); out.push(node.v); inorder(node.r, out);\n  return out;\n}\nconst bst = { v: 5, l: { v: 2 }, r: { v: 8 } };\nconsole.log(JSON.stringify(inorder(bst)));`,
      out: "[2,5,8]",
      realUse:
        "evaluating AST syntax trees, computing folder sizes (Postorder), and cloning tree snapshots (Preorder)",
      kw: ["inorder(", "out.push(node.v)"],
      blueprint: [
        "1. Null Base Case | if (!node) return | Stops cleanly at childless leaves",
        "2. Left Subtree | Visit node.l | Processes smaller keys first",
        "3. Root Visit | Capture node.v | Timing determines Pre / In / Post order",
        "4. Right Subtree | Visit node.r | Completes O(n) single tree walk",
      ],
      bugCode: `function pre(node, out = []) {\n  if (!node) return out;\n  out.push(node.v); pre(node.l, out); pre(node.r, out);\n  return out;\n}\nconsole.log("Not sorted for BST:", JSON.stringify(pre({ v: 5, l: { v: 2 }, r: { v: 8 } })));`,
      bugQ: "Why does `pre` print `[5, 2, 8]` instead of sorted `[2, 5, 8]` on a BST?",
      bugFix: "Preorder pushes `node.v` *before* visiting left child (`node.l`); Inorder sorts a BST",
      bugWrongs: [
        "Recursive traversals reverse arrays automatically",
        "BST root must be the smallest element",
      ],
      bugWhy:
        "Remember: Preorder = Copy/Serialize; Inorder = Sorted BST values; Postorder = Compute Bottom-Up (height, folder bytes, free memory).",
      flashQ: "Which traversal frees a binary tree or sums sub-folder disk usage safely?",
      flashA:
        "Postorder (`Left -> Right -> Root`), because both children must be computed or released before processing the parent.",
    },
    {
      name: "Level-Order Tree BFS",
      analogy:
        "Printing an org chart floor by floor: put CEO in a queue, snapshot `const levelSize = q.length`, then serve ONLY those `levelSize` managers while enqueuing their direct reports for the next floor.",
      mistake:
        "Reading `q.length` inside the `for` loop condition (`for (let i = 0; i < q.length; i++)`)—mixing tomorrow's children into today's level!",
      code: `function levelOrder(root) {\n  if (!root) return [];\n  const res = [], q = [root]; let head = 0;\n  while (head < q.length) {\n    const size = q.length - head, row = [];\n    for (let i = 0; i < size; i++) {\n      const n = q[head++]; row.push(n.v);\n      if (n.l) q.push(n.l); if (n.r) q.push(n.r);\n    }\n    res.push(row);\n  }\n  return res;\n}\nconsole.log(JSON.stringify(levelOrder({ v: 1, l: { v: 2 }, r: { v: 3 } })));`,
      out: "[[1],[2,3]]",
      realUse:
        "rendering UI component hierarchies, org charts, and shortest-depth searches",
      kw: ["const size =", "q.push("],
      blueprint: [
        "1. Seed Queue | q = [root] | Places depth-0 entry node cleanly",
        "2. Freeze Level Count | size = q.length - head | Captures exact breadth of current layer",
        "3. Pop & Enqueue Kids | Push n.l, n.r | Prepares depth+1 level without mixing",
        "4. Layered Output | res.push(row) | Visits every tree node once in O(n)",
      ],
      bugCode: `const q = [{ v: 1, l: { v: 2 } }];\nfor (let i = 0; i < q.length; i++) {\n  if (q[i].l) q.push(q[i].l);\n}\nconsole.log("Flattened, lost depth levels!");`,
      bugQ: "Why can't you separate tree depth levels cleanly if you loop `i < q.length` without saving `size`?",
      bugFix: "`q.push(...)` grows `q.length` dynamically during the loop, merging all levels together",
      bugWrongs: [
        "Trees cannot have missing right children",
        "`q[i]` copies child references by value",
      ],
      bugWhy:
        "Snapshotting `size = q.length - head` at the top of the `while` loop cleanly isolates one depth layer per iteration.",
      flashQ: "When choose BFS over DFS on a tree?",
      flashA:
        "Pick BFS for level-by-level grouping, right-side views, or finding minimum depth cleanly without exploring ultra-deep unrelated branches.",
    },
    {
      name: "Validate Binary Search Tree",
      analogy:
        "A true BST keeps every single descendant on the left strictly smaller than ALL ancestors above it—so checking only immediate children (`left < root < right`) misses sneaky violations deep down!",
      mistake:
        "Validating only `node.l.v < node.v < node.r.v`, accepting invalid `[5, left=1, right=(4 with left=3, right=6)]` where `3 < 5` lives inside the right branch!",
      code: `function isValidBST(n, min = -Infinity, max = Infinity) {\n  if (!n) return true;\n  if (n.v <= min || n.v >= max) return false;\n  return isValidBST(n.l, min, n.v) && isValidBST(n.r, n.v, max);\n}\nconsole.log("Valid:", isValidBST({ v: 5, l: { v: 2 }, r: { v: 7, l: { v: 6 } } }));`,
      out: "Valid: true",
      realUse:
        "verifying B-Tree database page integrity and interval index invariants",
      kw: ["min", "isvalidbst("],
      blueprint: [
        "1. Inherited Range | (min, max) Bounds | Pass valid window down every branch",
        "2. Strict Violation Check | n.v <= min || n.v >= max | Rejects duplicates or ancestor breaches",
        "3. Narrow Children | Left(..., n.v) / Right(n.v, ...) | Tightens allowed range on descent",
        "4. Result | O(n) Time / O(h) Stack | 100% catches deep subtree violations",
      ],
      bugCode: `function naiveBst(n) {\n  if (!n) return true;\n  if (n.l && n.l.v >= n.v) return false;\n  if (n.r && n.r.v <= n.v) return false;\n  return naiveBst(n.l) && naiveBst(n.r);\n}\nconsole.log("False positive:", naiveBst({ v: 5, r: { v: 8, l: { v: 2 } } }));`,
      bugQ: "Why does `naiveBst` falsely return `true` even though `2 < 5` sits inside `5`'s right subtree?",
      bugFix: "Comparing only immediate children forgets ancestor limits (`min = 5` on `5`'s right subtree)",
      bugWrongs: [
        "`naiveBst` fails because node `5` has no `l` property",
        "Right children should be smaller than root",
      ],
      bugWhy:
        "Passing `(min, max)` bounds downward—or verifying Inorder traversal strictly increases—guarantees every ancestor invariant holds.",
      flashQ: "What are the two textbook ways to validate a BST in O(n) time?",
      flashA:
        "1) Pass `(min, max)` bounds down recursion; 2) Run an Inorder traversal and assert `cur > prev` at every step.",
    },
    {
      name: "Lowest Common Ancestor",
      analogy:
        "Two employees tracing upward to find their closest shared manager: if you split into Left and Right branches and BOTH come back holding `p` and `q`, YOU are their Lowest Common Ancestor!",
      mistake:
        "Searching from root without returning early when `node === p || node === q`.",
      code: `function lca(n, p, q) {\n  if (!n || n.v === p || n.v === q) return n;\n  const left = lca(n.l, p, q), right = lca(n.r, p, q);\n  return left && right ? n : (left ?? right);\n}\nconst tree = { v: 3, l: { v: 5, l: { v: 6 }, r: { v: 2 } }, r: { v: 1 } };\nconsole.log("LCA(6, 1):", lca(tree, 6, 1)?.v);`,
      out: "LCA(6, 1): 3",
      realUse:
        "computing `git merge-base` common ancestor commits and DOM event delegation targets",
      kw: ["left && right", "lca("],
      blueprint: [
        "1. Hit Target | node in {p, q} | Bubbles matched node up without scanning deeper",
        "2. Dual Explore | lca(left) & lca(right) | Checks if p and q live in separate subtrees",
        "3. Split Point | left && right -> node | Both branches returned a target -> current node is LCA",
        "4. Single Bubble | left ?? right | Propagates ancestor hit cleanly upward in O(n)",
      ],
      bugCode: `function lcaBstOnly(n, p, q) {\n  // Assuming p < n.v < q ONLY works on sorted BSTs, fails on general binary trees!\n  return p < n.v && q > n.v ? n : null;\n}`,
      bugQ: "Why can you skip exploring both subtrees in a BST, whereas general binary trees require `lca(left)` and `lca(right)`?",
      bugFix: "In a BST, key comparisons tell you which side holds `p` and `q` in O(h); unsorted binary trees require bottom-up search O(n)",
      bugWrongs: [
        "Binary trees only allow finding ancestors for leaf nodes",
        "`git` commits always form balanced BSTs",
      ],
      bugWhy:
        "Exploit sorted BST order (`p < n.v && q < n.v -> go left`) for O(h) when sorted, and bottom-up DFS for arbitrary trees.",
      flashQ: "What does `lca(root, p, q)` return if `p` is itself an ancestor of `q`?",
      flashA:
        "Returning early at `n === p` finds `p`, and the opposite branch returns `null`, so `left ?? right` bubbles up `p` as the exact LCA!",
    },
  ],

  // Phase 9: Heaps, Priority Queues & Graphs
  [
    {
      name: "Top-K Frequent & Priority Queue",
      analogy:
        "Picking the top 3 highest scores in a 100,000-student exam: sort only by bucket frequency in O(n) or maintain a tiny 3-slot Min-Heap so you never sort all 100,000 papers.",
      mistake:
        "Using `Array.sort()` with default string compare (`[10, 2].sort()` -> `[10, 2]`!), sorting numbers alphabetically unless you supply `(a, b) => b - a`.",
      code: `function topK(nums, k) {\n  const freq = new Map();\n  for (const x of nums) freq.set(x, (freq.get(x) ?? 0) + 1);\n  return [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, k).map((e) => e[0]);\n}\nconsole.log(JSON.stringify(topK([1, 1, 1, 2, 2, 3], 2)));`,
      out: "[1,2]",
      realUse:
        "powering trending Sentry exceptions, top leaderboard scorers, and scheduled job priority queues",
      kw: ["b[1] - a[1]", "slice(0, k)"],
      blueprint: [
        "1. Count Pass | Frequency Map O(n) | Collapses raw stream down to unique entries u",
        "2. Top-K Select | Min-Heap Size k / Bucket | Keeps only top k rather than full O(u log u) sort",
        "3. Comparator Guard | Numeric (b - a) | Avoids JS lexicographic string-sort traps",
        "4. Ranked Slice | Output Top K | Fast API leaderboard payload",
      ],
      bugCode: `const scores = [5, 100, 20];\nconsole.log("Lexicographic JS sort bug:", JSON.stringify(scores.sort()));`,
      bugQ: "Why does `[5, 100, 20].sort()` output `[100, 20, 5]` in JavaScript?",
      bugFix: "Default `.sort()` converts elements to UTF-16 strings (`'100' < '20' < '5'`); always pass `(a, b) => a - b`",
      bugWrongs: [
        "JavaScript `sort()` reverses arrays by default",
        "`Map` entries drop duplicates automatically",
      ],
      bugWhy:
        "Never trust `.sort()` without an explicit numeric comparator `(a, b) => a - b`.",
      flashQ: "Why is Bucket Sort O(n) able to beat O(n log k) Heaps for Top-K Frequent?",
      flashA:
        "Since frequency can never exceed `n`, placing items into `buckets[count]` of length `n+1` and scanning backward yields O(n) time!",
    },
    {
      name: "Adjacency List Graph Modeling",
      analogy:
        "An adjacency list is like every airport listing ONLY direct flights leaving from that airport (`BOM -> [DEL, BLR]`), avoiding a huge empty 1000x1000 table full of zeros.",
      mistake:
        "Building an adjacency matrix O(V^2) on sparse city/social graphs with 100,000 nodes (10 billion cells -> Out Of Memory!).",
      code: `const edges = [["A", "B"], ["A", "C"], ["B", "D"]];\nconst adj = {};\nfor (const [u, v] of edges) {\n  (adj[u] ??= []).push(v);\n  (adj[v] ??= []).push(u);\n}\nconsole.log("Neighbors of A:", JSON.stringify(adj["A"]));`,
      out: 'Neighbors of A: ["B","C"]',
      realUse:
        "modeling microservice dependencies, college student friend graphs, and social follow edges",
      kw: ["adj[u]", "push("],
      blueprint: [
        "1. Edge List Input | [u, v] Connections | Raw pairs from database relations",
        "2. Lazy Bucket Map | adj[u] ??= [] | Allocates memory strictly for existing edges O(V + E)",
        "3. Direction Choice | Both Ways vs One Way | Add reverse edge only for undirected connections",
        "4. Traverse Ready | Neighbor Iteration | Feeds DFS / BFS in O(V + E)",
      ],
      bugCode: `const directed = [["A", "B"]];\nconst adj = {};\nfor (const [u, v] of directed) { (adj[u] ??= []).push(v); }\nconsole.log("Crash reading sink node B neighbors:", adj["B"].length);`,
      bugQ: "Why does `adj['B'].length` throw a TypeError on directed edges?",
      bugFix: "Node `'B'` had zero outgoing edges so `adj['B']` is `undefined`; initialize every node or use `(adj[node] ?? [])`",
      bugWrongs: [
        "`nullish assignment ??=` throws on arrays",
        "Graphs always contain self-loops",
      ],
      bugWhy:
        "Always seed all vertices `0..n-1` beforehand (or use optional lookup `adj[node] ?? []`) so isolated/sink vertices never throw.",
      flashQ: "Compare Adjacency List O(V + E) vs Adjacency Matrix O(V^2) space.",
      flashA:
        "Adjacency Lists win on sparse real-world graphs (social networks, road maps, dependency graphs) while Matrices only help check dense edges in O(1).",
    },
    {
      name: "Shortest Unweighted Path (BFS)",
      analogy:
        "Ripples from a stone dropped in water: every ring spreads 1 hop further (`dist + 1`), so the very FIRST ripple reaching your destination is mathematically guaranteed to be the shortest path!",
      mistake:
        "Marking `visited.add(neighbor)` when *popping* from the queue instead of right when *enqueuing*, queueing the same node 500 times!",
      code: `function shortestHop(adj, start, end) {\n  const q = [[start, 0]], seen = new Set([start]);\n  let head = 0;\n  while (head < q.length) {\n    const [node, d] = q[head++];\n    if (node === end) return d;\n    for (const nxt of adj[node] ?? []) if (!seen.has(nxt)) { seen.add(nxt); q.push([nxt, d + 1]); }\n  }\n  return -1;\n}\nconsole.log("Min hops:", shortestHop({ A: ["B", "C"], B: ["D"], C: ["D"] }, "A", "D"));`,
      out: "Min hops: 2",
      realUse:
        "computing LinkedIn 2nd-degree connections, maze escapes, and word-ladder shortest hops",
      kw: ["seen.add(", "d + 1"],
      blueprint: [
        "1. Mark & Enqueue | seen.add(start) + q.push | Prevent duplicate queuing immediately",
        "2. FIFO Pop | [node, dist] = q[head++] | Guarantees monotonic minimum distance",
        "3. Early Return | node === end -> dist | First arrival IS shortest unweighted path",
        "4. Edge Sweep | Unseen Neighbors (d+1) | Completes in O(V + E)",
      ],
      bugCode: `// Marking visited AFTER popping causes exponential re-queuing on diamond grids!\nconst q = ["A"], seen = new Set();\nwhile (q.length) { const x = q.shift(); seen.add(x); /* too late! */ }`,
      bugQ: "Why is marking `seen.add(nxt)` right before `q.push` essential in Graph BFS?",
      bugFix: "If two siblings share a neighbor, waiting until pop queues that same shared node twice (ballooning exponentially on grids)",
      bugWrongs: [
        "`Set` throws errors if you add items inside loops",
        "DFS is always faster than BFS for shortest path",
      ],
      bugWhy:
        "Mark every node visited at the exact moment it enters the queue (`seen.add(nxt); q.push(...)`).",
      flashQ: "Why can't unweighted Graph BFS handle weighted edges (e.g. different road km costs)?",
      flashA:
        "A 3-hop path costing 1+1+1=3 can be cheaper than a 1-hop road costing 50; weighted shortest paths require Dijkstra's Priority Queue.",
    },
    {
      name: "Topological Sort (Build Order)",
      analogy:
        "Cooking steps with prerequisites (`Boil Water -> Brew Tea -> Pour`): count how many ingredients each step waits for (`inDegree`). Any step with `0` waiting prerequisites runs right now and unlocks its dependents!",
      mistake:
        "Returning `order` when `order.length < numNodes`, failing to detect a circular dependency cycle (`A needs B, B needs A`).",
      code: `function buildOrder(n, deps) {\n  const adj = Array.from({ length: n }, () => []), ind = Array(n).fill(0);\n  for (const [pre, next] of deps) { adj[pre].push(next); ind[next]++; }\n  const q = []; for (let i = 0; i < n; i++) if (ind[i] === 0) q.push(i);\n  const order = []; let head = 0;\n  while (head < q.length) {\n    const u = q[head++]; order.push(u);\n    for (const v of adj[u]) if (--ind[v] === 0) q.push(v);\n  }\n  return order.length === n ? order : [];\n}\nconsole.log(JSON.stringify(buildOrder(3, [[0, 1], [1, 2]])));`,
      out: "[0,1,2]",
      realUse:
        "scheduling Webpack/Next.js module builds, Airflow DAG pipelines, and college course prerequisites",
      kw: ["ind[next]++", "--ind[v] === 0"],
      blueprint: [
        "1. Degree Table | inDegree[v]++ | Counts waiting prerequisites per task node",
        "2. Seed Ready Queue | ind[i] === 0 | Enqueues tasks ready with zero blockers",
        "3. Kahn Unlock | --ind[v] === 0 -> push | Emits node and frees downstream tasks in O(V+E)",
        "4. Cycle Gate | order.length === n | Empty output flags circular deadlocks safely",
      ],
      bugCode: `function topoCheck(n, deps) {\n  // Missing cycle validation: if 0<->1 depend on each other, neither ever hits inDegree 0!\n  return deps.length === 0 ? [0] : [];\n}`,
      bugQ: "How does Kahn's Algorithm catch circular dependency cycles in O(V + E)?",
      bugFix: "If a cycle exists, nodes in the cycle never hit `inDegree === 0`, so `order.length < n` at the end",
      bugWrongs: [
        "Circular dependencies cause negative `inDegree` counts",
        "Queues throw exceptions automatically on graph cycles",
      ],
      bugWhy:
        "Always check `order.length === totalNodes` before returning—any leftover nodes prove a cycle exists.",
      flashQ: "Name two algorithms used for Topological Sort in production.",
      flashA:
        "Kahn's BFS (`inDegree === 0` queue, great for build schedulers + cycle checks) and Postorder 3-color DFS (`visiting` / `visited`).",
    },
  ],

  // Phase 10: Greedy & Dynamic Programming
  [
    {
      name: "Greedy Interval Scheduling",
      analogy:
        "Booking maximum meetings in one conference room: sort meetings by whichever **ends earliest** (`end` ascending)—picking the earliest finisher leaves maximum daylight for everything after!",
      mistake:
        "Sorting intervals by *start time* or *shortest duration*, missing cases where an early short meeting overlaps two non-overlapping meetings.",
      code: `function maxMeetings(ivs) {\n  ivs.sort((a, b) => a[1] - b[1]);\n  let kept = 0, lastEnd = -Infinity;\n  for (const [s, e] of ivs) if (s >= lastEnd) { kept++; lastEnd = e; }\n  return kept;\n}\nconsole.log("Max non-overlapping:", maxMeetings([[1, 4], [2, 3], [3, 5]]));`,
      out: "Max non-overlapping: 2",
      realUse:
        "merging calendar blocks, assigning interview slots cleanly, and job CPU scheduling",
      kw: ["a[1] - b[1]", "s >= lastend"],
      blueprint: [
        "1. Greedy Criterion | Sort by End a[1] - b[1] | Prioritizes freeing room earliest",
        "2. Track Boundary | lastEnd Pointer | Holds end time of latest accepted event",
        "3. Overlap Guard | s >= lastEnd | Accepts adjacent or later non-conflicting slots",
        "4. O(n log n) Fit | Exact Optimal Schedule | Standard interval interview workhorse",
      ],
      bugCode: `const ivs = [[1, 10], [2, 3], [4, 5]];\nivs.sort((a, b) => a[0] - b[0]);\nconsole.log("Sorting by start picks [1,10] blocking [2,3] & [4,5]!");`,
      bugQ: "Why does sorting by start time `a[0]` pick ONLY 1 interval (`[1, 10]`) instead of 2 (`[2, 3], [4, 5]`)?",
      bugFix: "Sorting by start can choose a long early blocker (`[1, 10]`); sorting by earliest *end* (`a[1]`) guarantees optimal remaining time",
      bugWrongs: [
        "`[1, 10]` overlaps only if `s > lastEnd`",
        "Intervals cannot share boundary times like `3`",
      ],
      bugWhy:
        "For maximizing count of compatible intervals, sort by **end time**. For *merging* intervals (`[[1,3],[2,6]]`), sort by **start time**.",
      flashQ: "When sort intervals by Start vs by End?",
      flashA:
        "Sort by Start to merge overlapping blocks or count concurrent rooms; sort by End to maximize non-overlapping intervals kept.",
    },
    {
      name: "1D DP (Climbing Stairs)",
      analogy:
        "Ways to step onto Stair N: you can only land there from Stair `N-1` or Stair `N-2`, so `ways[N] = ways[N-1] + ways[N-2]`. Save yesterday's two numbers instead of recalculating from stair 0!",
      mistake:
        "Plain recursive `climb(n-1) + climb(n-2)` without caching—recomputing the same stairs `2^n` times!",
      code: `function climbStairs(n) {\n  if (n <= 2) return n;\n  let a = 1, b = 2;\n  for (let i = 3; i <= n; i++) { [a, b] = [b, a + b]; }\n  return b;\n}\nconsole.log("Ways for n=5:", climbStairs(5));`,
      out: "Ways for n=5: 8",
      realUse:
        "solving state-transition recurrence DP problems (House Robber, Decode Ways, Fibonacci) in O(1) space",
      kw: ["[a, b] =", "climbstairs("],
      blueprint: [
        "1. Define State | dp[i] Meaning | Ways (or cost) to arrive exactly at index i",
        "2. Transition Rule | dp[i] = dp[i-1] + dp[i-2] | Combines smaller solved subproblems",
        "3. Seed Base Cases | dp[1]=1, dp[2]=2 | Anchors bottom-up recurrence cleanly",
        "4. Rolling Variables | O(n) Time / O(1) Space | Drops full array into 2 scalar registers",
      ],
      bugCode: `function fibSlow(n) {\n  return n <= 1 ? n : fibSlow(n - 1) + fibSlow(n - 2);\n}`,
      bugQ: "Why does `fibSlow(45)` freeze browsers while bottom-up DP finishes in < 1ms?",
      bugFix: "Exponential O(2^n) repeats over 1 billion redundant branches without memoization or bottom-up `dp`",
      bugWrongs: [
        "`fibSlow(45)` overflows integer limits",
        "Ternary operators disable compiler speed",
      ],
      bugWhy:
        "Caching each state once collapses overlapping subtrees from O(2^n) down to O(n).",
      flashQ: "What are the 3 required steps of any Dynamic Programming solution?",
      flashA:
        "1) Clear meaning of `dp[i]` state; 2) Base case initialization; 3) Transition formula combining already-computed states.",
    },
    {
      name: "Coin Change Bottom-Up DP",
      analogy:
        "Making exact change for `11` using coins `[1, 2, 5]`: test every coin `c`, check `dp[amt - c] + 1`, and keep the smallest stack of coins—never assuming Greedy largest-coin first always wins!",
      mistake:
        "Assuming Greedy largest-coin (`[1, 3, 4]` for target `6` picks `4 + 1 + 1 = 3 coins`) beats DP (`3 + 3 = 2 coins`!).",
      code: `function minCoins(coins, amt) {\n  const dp = Array(amt + 1).fill(Infinity);\n  dp[0] = 0;\n  for (let a = 1; a <= amt; a++) {\n    for (const c of coins) if (a - c >= 0) dp[a] = Math.min(dp[a], dp[a - c] + 1);\n  }\n  return dp[amt] === Infinity ? -1 : dp[amt];\n}\nconsole.log("Min coins for 6 ([1,3,4]):", minCoins([1, 3, 4], 6));`,
      out: "Min coins for 6 ([1,3,4]): 2",
      realUse:
        "optimizing shipping carton packing, minimal API pagination chunking, and resource allocation",
      kw: ["fill(infinity)", "dp[a - c] + 1"],
      blueprint: [
        "1. Initialize DP Table | dp = [0, Inf, ...] | Marks unreachable amounts cleanly",
        "2. Build Sub-Amounts | a = 1..amount | Solves smaller targets strictly before larger ones",
        "3. Try All Choices | c in coins -> dp[a-c]+1 | Beats flawed Greedy assumptions",
        "4. Sentinel Check | === Infinity ? -1 | Distinguishes impossible targets accurately",
      ],
      bugCode: `function greedyWrong(coins, amt) {\n  coins.sort((a, b) => b - a); let used = 0;\n  for (const c of coins) { while (amt >= c) { amt -= c; used++; } }\n  return used;\n}\nconsole.log("Greedy wrong on [1,3,4], 6:", greedyWrong([1, 3, 4], 6));`,
      bugQ: "Why does Greedy largest-first take `3` coins for `[1, 3, 4]` targeting `6` instead of optimal `2`?",
      bugFix: "Taking `4` greedily forces `1 + 1` (3 coins), missing `[3, 3]` (2 coins); only DP evaluates all prior amounts",
      bugWrongs: [
        "Sorting descending drops coin `3`",
        "`while` runs one step too far",
      ],
      bugWhy:
        "Greedy only works on canonical coin systems; arbitrary coins require bottom-up DP (`O(amount * coins.length)`).",
      flashQ: "Why fill the `dp` array with `Infinity` (or `amount + 1`) instead of `-1`?",
      flashA:
        "Because `Math.min(dp[a], dp[a - c] + 1)` cleanly ignores `Infinity` candidates without needing awkward `if (dp[a - c] !== -1)` guards everywhere.",
    },
    {
      name: "OA Exam Checklist & Dry-Run Method",
      analogy:
        "Just like pilots run a pre-flight checklist before takeoff, every Round-1 coding test candidate spends 2 minutes verifying constraints (`n <= 10^5` -> no O(n^2)!), edge cases (`[]`, negatives, `0`), and dry-running on paper BEFORE coding.",
      mistake:
        "Jumping straight into typing code before checking `n` bounds—writing clean code that hits Time Limit Exceeded on hidden test cases #8–#15.",
      code: `function safeRangeCheck(nums) {\n  if (!Array.isArray(nums) || nums.length === 0) return 0;\n  let best = nums[0], cur = nums[0];\n  for (let i = 1; i < nums.length; i++) {\n    cur = Math.max(nums[i], cur + nums[i]);\n    best = Math.max(best, cur);\n  }\n  return best;\n}\nconsole.log("Kadane negatives safe:", safeRangeCheck([-3, -1, -7]));`,
      out: "Kadane negatives safe: -1",
      realUse:
        "passing RoleLoop / HackerRank / company Round-1 coding interviews with 100% hidden test-case accuracy",
      kw: ["nums.length === 0", "best = nums[0]"],
      blueprint: [
        "1. Read Bounds | n <= 100 vs 10^5 | Selects target time complexity (O(n) vs O(n^2))",
        "2. Pattern Map | Sorted/Pairs/Graph/Opt | Picks BinarySearch / Window / Hash / BFS / DP",
        "3. Empty & Negative Guards | [], [x], All < 0 | Prevents hidden edge-case assertion failures",
        "4. Step Dry-Run | Hand Trace Example | Catches off-by-one bugs before hitting Submit",
      ],
      bugCode: `// Checking Kadane without initializing to nums[0] returns 0 on [-3, -1, -7]!\nlet best = 0, cur = 0;\nfor (const x of [-3, -1, -7]) { cur = Math.max(0, cur + x); best = Math.max(best, cur); }\nconsole.log("Wrong 0:", best);`,
      bugQ: "What constraint edge case breaks `best = 0` in Maximum Subarray (Kadane's Algorithm)?",
      bugFix: "All-negative arrays where empty subarray is disallowed must seed `cur = nums[0]; best = nums[0]`",
      bugWrongs: [
        "Kadane only works on positive integers",
        "`for...of` skips negative elements",
      ],
      bugWhy:
        "Checking constraints first (`non-empty`, `negatives allowed`, `n <= 10^5`) catches 80% of hidden OA test failures before writing a line.",
      flashQ: "What Big-O budget applies when an OA specifies `n <= 100,000` (`10^5`)?",
      flashA:
        "Target **O(n)** or **O(n log n)** (~`10^5` to `1.7e6` ops); avoid any nested **O(n^2)** (`10^10` ops) solution which will Time Limit Exceed.",
    },
  ],
];
