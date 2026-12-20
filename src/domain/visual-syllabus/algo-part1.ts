import type { AlgoVisualLesson, VisualModule } from "./types";

export const ALGO_MODULES_1_TO_4: VisualModule<AlgoVisualLesson>[] = [
  {
    moduleNumber: 1,
    title: "01. Foundations",
    lessons: [
      {
        kind: "algo",
        id: "algo-big-o-notation",
        moduleNumber: 1,
        title: "Big-O Notation",
        visualMode: "complexity_bars",
        pythonRunnable: `import math

for n in [4, 16, 1000]:
    o_1 = 1
    o_log = int(math.log2(n))
    o_n = n
    o_n2 = n * n
    print(f"n={n:<4} -> O(1)={o_1}, O(log n)={o_log}, O(n)={o_n}, O(n^2)={o_n2}")`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Tiny Inputs (n = 4) Hide Bad Scaling",
            explanation:
              "When an array holds only 4 items, a nested O(n²) loop takes just 16 operations. At small sizes, slow and fast algorithms look identical.",
            notice: "Big-O measures how step counts grow as n scales, not raw milliseconds on tiny inputs.",
            readoutLabel: "Operations at n=4",
            readoutValue: "O(1): 1 | O(log n): 2 | O(n): 4 | O(n²): 16",
            javaCode: `int first = nums[0];              // O(1)
int pos = Arrays.binarySearch(nums, target); // O(log n)
int sum = 0;
for (int x : nums) sum += x;      // O(n)
for (int a : nums)
  for (int b : nums) pairs++;     // O(n^2)`,
            javaActiveLines: [1, 2, 4, 6],
            pythonCode: `first = nums[0]                   # O(1)
pos = bisect_left(nums, target)   # O(log n)
total = sum(nums)                 # O(n)
for a in nums:
    for b in nums:
        pairs += 1                # O(n^2)`,
            pythonActiveLines: [1, 2, 3, 6],
            bars: [
              { label: "O(1)", value: 1, unitLabel: "1 op", accent: "acid" },
              { label: "O(log n)", value: 2, unitLabel: "2 ops", accent: "cyan" },
              { label: "O(n)", value: 4, unitLabel: "4 ops", accent: "yellow" },
              { label: "O(n²)", value: 16, unitLabel: "16 ops", accent: "coral" },
            ],
          },
          {
            tag: "GROW",
            title: "4× More Data (n = 16) Multiplies Work Unevenly",
            explanation:
              "Multiplying n by 4 only adds 2 steps to O(log n), increases O(n) by 4×, and blows up O(n²) by 16× to 256 operations.",
            readoutLabel: "Operations at n=16",
            readoutValue: "O(1): 1 | O(log n): 4 | O(n): 16 | O(n²): 256",
            javaCode: `// Drop O(n^2) pair search using a HashMap -> O(n)
Map<Integer, Integer> seen = new HashMap<>();
for (int i = 0; i < nums.length; i++) {
  int need = target - nums[i];
  if (seen.containsKey(need)) return new int[]{seen.get(need), i};
  seen.put(nums[i], i);
}`,
            javaActiveLines: [2, 3, 5],
            pythonCode: `# Drop O(n^2) pair search using a dict -> O(n)
seen = {}
for i, val in enumerate(nums):
    need = target - val
    if need in seen:
        return [seen[need], i]
    seen[val] = i`,
            pythonActiveLines: [2, 3, 5],
            bars: [
              { label: "O(1)", value: 1, unitLabel: "1 op", accent: "acid" },
              { label: "O(log n)", value: 4, unitLabel: "4 ops", accent: "cyan" },
              { label: "O(n)", value: 16, unitLabel: "16 ops", accent: "yellow" },
              { label: "O(n²)", value: 256, unitLabel: "256 ops", accent: "coral" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Hidden O(n) Inside a Loop Creates O(n²)",
            explanation:
              "Calling list.contains() or array linear scan inside a for-loop looks like one loop visually, yet still performs n × n work and times out at n = 10⁵.",
            notice: "10⁸ basic ops ≈ 1 second. At n = 10⁵, aim for O(n log n) or O(n).",
            readoutLabel: "At n=1,000",
            readoutValue: "O(n log n): ~10k vs O(n²): 1,000,000",
            javaCode: `// TRAP: list.contains(x) is O(n) inside an O(n) loop!
for (int x : nums) {
  if (seenList.contains(target - x)) return true; // O(n^2)!
}
// FIX: use HashSet.contains() for O(1) average lookup`,
            javaActiveLines: [2, 3, 5],
            pythonCode: `# TRAP: ` + "`val in list`" + ` is O(n) inside an O(n) loop!
for x in nums:
    if (target - x) in seen_list:  # O(n^2)!
        return True
# FIX: use set for O(1) average lookup`,
            pythonActiveLines: [2, 3, 5],
            bars: [
              { label: "O(1)", value: 1, unitLabel: "1 op", accent: "acid" },
              { label: "O(log n)", value: 10, unitLabel: "10 ops", accent: "cyan" },
              { label: "O(n log n)", value: 100, unitLabel: "~10k ops", accent: "yellow" },
              { label: "O(n²)", value: 1000, unitLabel: "1M TLE!", accent: "coral" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-memory-and-pointers",
        moduleNumber: 1,
        title: "Memory & Pointers",
        visualMode: "linked_nodes",
        pythonRunnable: `a = [10, 20, 30]
b = a          # alias: points to same list in heap
b.append(40)
print("Shared alias -> a:", a, "b:", b, "same id:", id(a) == id(b))
c = a.copy()   # shallow copy: new heap object
c.append(99)
print("After copy  -> a:", a, "c:", c, "same id:", id(a) == id(c))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Stack Variables Hold References to Heap Objects",
            explanation:
              "A variable holding an object or list does not store the elements inside the variable slot. It stores a memory address pointing to the heap block.",
            readoutLabel: "Heap objects",
            readoutValue: "1 array at 0x104 referenced by a",
            javaCode: `int count = 5;              // primitive lives directly in stack frame
int[] a = new int[]{10, 20}; // reference points to heap array @0x104`,
            javaActiveLines: [1, 2],
            pythonCode: `count = 5        # name bound to int object
a = [10, 20]     # name a points to list object @0x104`,
            pythonActiveLines: [1, 2],
            nodes: [
              { id: "var_a", label: "var a", next: "0x104", badge: "stack", state: "active" },
              { id: "heap_1", label: "[10, 20]", next: "null", badge: "0x104", state: "match" },
            ],
          },
          {
            tag: "STEP",
            title: "Two Variables Sharing One Box (b = a Only Copies the Link)",
            explanation:
              "When you run b = a, Python and Java do NOT make a duplicate list. Both names point to the exact same box in memory, so editing b also changes a right away.",
            readoutLabel: "Shared address",
            readoutValue: "a -> 0x104 <- b (same list!)",
            javaCode: `int[] a = new int[]{10, 20};
int[] b = a;     // copies reference, NOT the array
b[0] = 99;       // mutates heap @0x104 -> a[0] is now 99`,
            javaActiveLines: [2, 3],
            pythonCode: `a = [10, 20]
b = a            # copies reference, NOT the list
b[0] = 99        # mutates @0x104 -> a[0] is now 99`,
            pythonActiveLines: [2, 3],
            nodes: [
              { id: "var_a", label: "var a", next: "0x104", badge: "alias", state: "active" },
              { id: "var_b", label: "var b", next: "0x104", badge: "alias", state: "active" },
              { id: "heap_1", label: "[99, 20]", next: "null", badge: "0x104", state: "match" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Rebinding vs Mutating in Functions",
            explanation:
              "Mutating a parameter's contents affects the caller because both share the pointer. Reassigning the parameter variable to a new object only updates the local reference.",
            notice: "Use .copy() / Arrays.copyOf() when you must isolate edits from callers.",
            readoutLabel: "After copy()",
            readoutValue: "a -> 0x104 | c -> 0x208 (isolated)",
            javaCode: `void resetWrong(int[] arr) {
  arr = new int[]{0, 0}; // only rebinds local copy of reference!
}
int[] c = Arrays.copyOf(a, a.length); // new heap @0x208`,
            javaActiveLines: [2, 4],
            pythonCode: `def reset_wrong(arr):
    arr = [0, 0]       # only rebinds local variable!

c = a.copy()           # new list @0x208`,
            pythonActiveLines: [2, 4],
            nodes: [
              { id: "var_a", label: "var a", next: "0x104", badge: "orig", state: "default" },
              { id: "heap_1", label: "[99, 20]", next: "null", badge: "0x104", state: "default" },
              { id: "var_c", label: "var c", next: "0x208", badge: "copy", state: "active" },
              { id: "heap_2", label: "[99, 20, 5]", next: "null", badge: "0x208", state: "match" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-recursion",
        moduleNumber: 1,
        title: "Recursion",
        visualMode: "stack_queue_heap",
        pythonRunnable: `def factorial(n: int) -> int:
    if n <= 1:
        print(f"Base case reached at n={n} -> return 1")
        return 1
    sub = factorial(n - 1)
    ans = n * sub
    print(f"Unwind factorial({n}) = {n} * {sub} = {ans}")
    return ans

print("Result:", factorial(4))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Every Recursive Call Pushes a Fresh Stack Frame",
            explanation:
              "When fact(3) calls fact(2), Java and Python pause fact(3) and push a new frame onto the call stack holding its own n.",
            readoutLabel: "Call stack depth",
            readoutValue: "3 active frames",
            javaCode: `int fact(int n) {
  if (n <= 1) return 1;     // base case
  return n * fact(n - 1);   // pushes frame (n - 1)
}`,
            javaActiveLines: [1, 3],
            pythonCode: `def fact(n: int) -> int:
    if n <= 1:
        return 1            # base case
    return n * fact(n - 1)  # pushes frame (n - 1)`,
            pythonActiveLines: [1, 4],
            nodes: [
              { id: "f3", label: "fact(3)", next: "waits", badge: "depth 1", state: "dim" },
              { id: "f2", label: "fact(2)", next: "waits", badge: "depth 2", state: "dim" },
              { id: "f1", label: "fact(1)", next: "top", badge: "BASE", state: "active" },
            ],
          },
          {
            tag: "STEP",
            title: "Stop Condition Rewinds and Finishes Each Waiting Call",
            explanation:
              "Once fact(1) hits the stop rule and returns 1, waiting calls finish in reverse order: fact(2) gets 2 * 1 = 2, then fact(3) gets 3 * 2 = 6.",
            readoutLabel: "Returned value",
            readoutValue: "fact(1)=1 -> fact(2)=2 -> fact(3)=6",
            javaCode: `// Stepping back out of each waiting call:
// fact(1) returns 1
// fact(2) computes 2 * 1 -> returns 2
// fact(3) computes 3 * 2 -> returns 6`,
            javaActiveLines: [2, 3, 4],
            pythonCode: `# Stepping back out of each waiting call:
# fact(1) returns 1
# fact(2) computes 2 * 1 -> returns 2
# fact(3) computes 3 * 2 -> returns 6`,
            pythonActiveLines: [2, 3, 4],
            nodes: [
              { id: "f3", label: "fact(3) = 6", next: "done", badge: "TOP", state: "match" },
              { id: "f2", label: "fact(2) = 2", next: "popped", badge: "done", state: "default" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Missing Base Case Causes StackOverflow",
            explanation:
              "Without a reachable stopping condition—or when depth exceeds ~1,000 in Python or ~10,000 in Java—the call stack runs out of memory and crashes.",
            notice: "Convert deep linear recursion (>1,000 steps) into an iterative loop.",
            readoutLabel: "Max stack risk",
            readoutValue: "Python default limit: 1,000 frames",
            javaCode: `int bad(int n) {
  return bad(n - 1); // StackOverflowError! No base case
}`,
            javaActiveLines: [2],
            pythonCode: `def bad(n: int) -> int:
    return bad(n - 1)  # RecursionError at ~1000 frames!`,
            pythonActiveLines: [2],
            nodes: [
              { id: "b1", label: "bad(n)", badge: "frame 1", state: "dim" },
              { id: "b2", label: "bad(n-1)", badge: "frame 2", state: "dim" },
              { id: "b3", label: "bad(-998)", badge: "OVERFLOW!", state: "active" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-divide-and-conquer",
        moduleNumber: 1,
        title: "Divide & Conquer",
        visualMode: "tree_graph",
        pythonRunnable: `def max_dc(nums: list[int], lo: int, hi: int) -> int:
    if lo == hi:
        return nums[lo]
    mid = (lo + hi) // 2
    left_max = max_dc(nums, lo, mid)
    right_max = max_dc(nums, mid + 1, hi)
    best = max(left_max, right_max)
    print(f"Combine [{lo}..{hi}] -> max({left_max}, {right_max}) = {best}")
    return best

arr = [3, 9, 2, 7]
print("Overall max:", max_dc(arr, 0, len(arr) - 1))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Split the Problem into Independent Halves",
            explanation:
              "Divide & Conquer breaks an input of size n into disjoint smaller subproblems (usually halves) until subproblems become trivial size-1 base cases.",
            readoutLabel: "Tree height",
            readoutValue: "log2(4) = 2 split levels",
            javaCode: `int maxDC(int[] a, int lo, int hi) {
  if (lo == hi) return a[lo];         // base case
  int mid = lo + (hi - lo) / 2;
  int left = maxDC(a, lo, mid);       // divide left
  int right = maxDC(a, mid + 1, hi);  // divide right
  return Math.max(left, right);       // combine
}`,
            javaActiveLines: [3, 4, 5],
            pythonCode: `def max_dc(a: list[int], lo: int, hi: int) -> int:
    if lo == hi:
        return a[lo]                  # base case
    mid = (lo + hi) // 2
    left = max_dc(a, lo, mid)         # divide left
    right = max_dc(a, mid + 1, hi)    # divide right
    return max(left, right)           # combine`,
            pythonActiveLines: [4, 5, 6],
            graphNodes: [
              { id: "[3,9,2,7]", x: 50, y: 18, dist: "root", state: "active" },
              { id: "[3,9]", x: 28, y: 50, dist: "L", state: "queued" },
              { id: "[2,7]", x: 72, y: 50, dist: "R", state: "queued" },
              { id: "3", x: 16, y: 82, state: "waiting" },
              { id: "9", x: 38, y: 82, state: "waiting" },
              { id: "2", x: 62, y: 82, state: "waiting" },
              { id: "7", x: 84, y: 82, state: "waiting" },
            ],
            graphEdges: [
              { from: "[3,9,2,7]", to: "[3,9]", active: true },
              { from: "[3,9,2,7]", to: "[2,7]", active: true },
              { from: "[3,9]", to: "3" },
              { from: "[3,9]", to: "9" },
              { from: "[2,7]", to: "2" },
              { from: "[2,7]", to: "7" },
            ],
          },
          {
            tag: "STEP",
            title: "Conquer Base Cases & Combine Answers Upward",
            explanation:
              "Leaves return immediately (3, 9, 2, 7). Each parent combines its children in O(1) or O(n) work: max(3,9)=9 and max(2,7)=7, then root returns 9.",
            readoutLabel: "Combine work",
            readoutValue: "9 vs 7 -> winner 9",
            javaCode: `// Left branch returns 9, right branch returns 7
return Math.max(left, right); // 9`,
            javaActiveLines: [2],
            pythonCode: `# Left branch returns 9, right branch returns 7
return max(left, right)       # 9`,
            pythonActiveLines: [2],
            graphNodes: [
              { id: "[3,9,2,7]", x: 50, y: 18, dist: "= 9", state: "active" },
              { id: "[3,9]", x: 28, y: 50, dist: "= 9", state: "visited" },
              { id: "[2,7]", x: 72, y: 50, dist: "= 7", state: "visited" },
              { id: "3", x: 16, y: 82, state: "visited" },
              { id: "9", x: 38, y: 82, state: "visited" },
              { id: "2", x: 62, y: 82, state: "visited" },
              { id: "7", x: 84, y: 82, state: "visited" },
            ],
            graphEdges: [
              { from: "[3,9,2,7]", to: "[3,9]", active: true },
              { from: "[3,9,2,7]", to: "[2,7]", active: true },
              { from: "[3,9]", to: "3", active: true },
              { from: "[3,9]", to: "9", active: true },
              { from: "[2,7]", to: "2", active: true },
              { from: "[2,7]", to: "7", active: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Overlapping Subproblems vs Disjoint Halves",
            explanation:
              "Divide & Conquer only stays fast when subproblems do not overlap—or when you avoid slicing arrays on every call (slicing copies O(n) bytes).",
            notice: "Pass (lo, hi) index bounds instead of creating array slices inside recursion.",
            readoutLabel: "Slice trap",
            readoutValue: "Passing indices saves O(n log n) copies",
            javaCode: `// FAST: pass index bounds (zero extra allocation)
maxDC(a, lo, mid);
// SLOW: Arrays.copyOfRange(a, lo, mid) allocates every call`,
            javaActiveLines: [2],
            pythonCode: `# FAST: pass index bounds (no slice copy)
max_dc(a, lo, mid)
# SLOW: max_dc(a[:mid]) copies half the list per level`,
            pythonActiveLines: [2],
            graphNodes: [
              { id: "[3,9,2,7]", x: 50, y: 20, dist: "0..3", state: "visited" },
              { id: "[3,9]", x: 30, y: 65, dist: "0..1", state: "active" },
              { id: "[2,7]", x: 70, y: 65, dist: "2..3", state: "active" },
            ],
            graphEdges: [
              { from: "[3,9,2,7]", to: "[3,9]", weight: "indices", active: true },
              { from: "[3,9,2,7]", to: "[2,7]", weight: "indices", active: true },
            ],
          },
        ],
      },
    ],
  },
  {
    moduleNumber: 2,
    title: "02. Arrays & Strings",
    lessons: [
      {
        kind: "algo",
        id: "algo-arrays",
        moduleNumber: 2,
        title: "Arrays",
        visualMode: "array_pointers",
        pythonRunnable: `nums = [12, 25, 38, 44, 57]
print("Index 3 O(1) read:", nums[3])
nums.insert(1, 99)   # shifts [25, 38, 44, 57] right
print("After insert at idx 1:", nums)`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Side-by-Side Memory Boxes Give Instant Index Lookup (O(1))",
            explanation:
              "Array items sit right next to each other like numbered lockers. Jumping straight to slot i is simple math (start + i * itemSize), so reading nums[3] takes 1 instant step even with 1 million items.",
            readoutLabel: "Lookup cost",
            readoutValue: "1 instant step via start + 3 * slotSize",
            javaCode: `int[] nums = {12, 25, 38, 44, 57};
int val = nums[3]; // 44 in O(1) time`,
            javaActiveLines: [1, 2],
            pythonCode: `nums = [12, 25, 38, 44, 57]
val = nums[3]  # 44 in O(1) time`,
            pythonActiveLines: [1, 2],
            windowBadge: "Side-by-side memory slots",
            cells: [
              { idx: 0, val: 12, state: "default" },
              { idx: 1, val: 25, state: "default" },
              { idx: 2, val: 38, state: "default" },
              { idx: 3, val: 44, pointer: "read", state: "match" },
              { idx: 4, val: 57, state: "default" },
            ],
          },
          {
            tag: "STEP",
            title: "Inserting in the Middle Shifts Every Item Behind It",
            explanation:
              "Because items must stay packed side by side with no empty gaps, squeezing 99 into index 1 forces items at positions 1, 2, 3 to scoot one seat right (O(n) work).",
            readoutLabel: "Elements shifted",
            readoutValue: "3 shifts right (fixed-size array drops 57; dynamic list shifts 4)",
            javaCode: `// Shift elements right from the back to open slot 1
for (int i = n - 1; i > 1; i--) {
  nums[i] = nums[i - 1];
}
nums[1] = 99;`,
            javaActiveLines: [2, 3, 5],
            pythonCode: `# list.insert(1, 99) shifts [25, 38, 44] right in O(n)
nums.insert(1, 99)`,
            pythonActiveLines: [2],
            windowBadge: "Shift right from idx 1 ->",
            cells: [
              { idx: 0, val: 12, state: "default" },
              { idx: 1, val: 99, pointer: "insert", state: "match" },
              { idx: 2, val: 25, pointer: "shift", state: "active" },
              { idx: 3, val: 38, pointer: "shift", state: "active" },
              { idx: 4, val: 44, pointer: "shift", state: "active" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Strings Are Immutable in Java & Python",
            explanation:
              "Appending inside a loop with s += char allocates a whole new string copy each time, turning O(n) text building into O(n²). Collect parts in a builder/list first.",
            notice: "Use StringBuilder (Java) or ''.join(parts) (Python) for O(n) string assembly.",
            readoutLabel: "String append loop",
            readoutValue: "O(n²) naive vs O(n) builder",
            javaCode: `StringBuilder sb = new StringBuilder();
for (char c : chars) sb.append(c); // O(1) amortized each
String out = sb.toString();`,
            javaActiveLines: [1, 2, 3],
            pythonCode: `parts = []
for c in chars:
    parts.append(c)     # O(1) amortized each
out = "".join(parts)    # single O(n) pass`,
            pythonActiveLines: [1, 3, 4],
            windowBadge: "Immutable copy trap avoided",
            cells: [
              { idx: 0, val: "a", state: "match" },
              { idx: 1, val: "b", state: "match" },
              { idx: 2, val: "c", state: "match" },
              { idx: 3, val: "d", pointer: "join", state: "active" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-dynamic-arrays",
        moduleNumber: 2,
        title: "Dynamic Arrays",
        visualMode: "array_pointers",
        pythonRunnable: `import sys

arr = []
prev_size = sys.getsizeof(arr)
for x in range(1, 10):
    arr.append(x)
    cur_size = sys.getsizeof(arr)
    if cur_size != prev_size:
        print(f"len={len(arr)}: buffer grew to {cur_size} bytes")
        prev_size = cur_size`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Reserve Extra Capacity So Append Usually Takes O(1)",
            explanation:
              "ArrayList (Java) and list (Python) allocate slightly more capacity than current length. Appending into spare capacity takes a single write.",
            readoutLabel: "Size / Capacity",
            readoutValue: "size=3, cap=4 (1 spare slot)",
            javaCode: `List<Integer> list = new ArrayList<>(4); // capacity 4
list.add(10);
list.add(20);
list.add(30); // fits into spare slot -> O(1)`,
            javaActiveLines: [1, 4],
            pythonCode: `arr = [10, 20, 30]
arr.append(40)  # writes into pre-allocated capacity`,
            pythonActiveLines: [1, 2],
            windowBadge: "cap = 4 | spare slot at idx 3",
            cells: [
              { idx: 0, val: 10, state: "default" },
              { idx: 1, val: 20, state: "default" },
              { idx: 2, val: 30, pointer: "size-1", state: "active" },
              { idx: 3, val: "_", pointer: "spare", state: "dim" },
            ],
          },
          {
            tag: "GROW",
            title: "When Full, Allocate 2× Buffer and Copy Once",
            explanation:
              "When capacity fills and you append one more item, the array allocates a bigger buffer (~1.5×–2×), copies existing items in O(n), and frees the old block.",
            readoutLabel: "Resize event",
            readoutValue: "cap 4 -> 8 (4 copies, then 4 free appends)",
            javaCode: `// Adding 5th element triggers resize:
// 1) new array of capacity ~6-8
// 2) copy old 4 elements -> O(n) spike
// 3) insert 50 at index 4
list.add(50);`,
            javaActiveLines: [3, 5],
            pythonCode: `# When capacity fills, CPython over-allocates new buffer:
arr.append(50)  # rare O(n) copy -> amortized O(1)`,
            pythonActiveLines: [2],
            windowBadge: "Resized cap=8 (amortized O(1))",
            cells: [
              { idx: 0, val: 10, state: "default" },
              { idx: 1, val: 20, state: "default" },
              { idx: 2, val: 30, state: "default" },
              { idx: 3, val: 40, state: "default" },
              { idx: 4, val: 50, pointer: "new", state: "match" },
              { idx: 5, val: "_", state: "dim" },
              { idx: 6, val: "_", state: "dim" },
              { idx: 7, val: "_", state: "dim" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Growing by Only +1 Seat Every Time Makes Adding Very Slow",
            explanation:
              "If a list only added 1 extra empty seat when full, adding n items would copy everything repeatedly (O(n²) slow work). Doubling space early keeps most adds instant (average O(1) speed).",
            readoutLabel: "Fast doubling vs slow +1",
            readoutValue: "Doubling copies items very rarely (~2 steps per add on average)",
            javaCode: `// Doubling capacity when full -> average add stays fast O(1)
// Adding +10 seats only each time -> slow O(n^2) total copying!`,
            javaActiveLines: [1, 2],
            pythonCode: `# Append at end: O(1) amortized
# pop(0) or insert(0, x) on dynamic array: STILL O(n)!`,
            pythonActiveLines: [1, 2],
            windowBadge: "Never use list.pop(0) in loops!",
            cells: [
              { idx: 0, val: 10, pointer: "pop(0)?", state: "active" },
              { idx: 1, val: 20, pointer: "<-", state: "dim" },
              { idx: 2, val: 30, pointer: "<-", state: "dim" },
              { idx: 3, val: 40, pointer: "<-", state: "dim" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-two-pointers",
        moduleNumber: 2,
        title: "Two Pointers",
        visualMode: "array_pointers",
        pythonRunnable: `def two_sum_sorted(nums: list[int], target: int) -> tuple[int, int] | None:
    l, r = 0, len(nums) - 1
    while l < r:
        s = nums[l] + nums[r]
        print(f"l={l} ({nums[l]}) + r={r} ({nums[r]}) = {s}")
        if s == target:
            return (l, r)
        if s < target:
            l += 1
        else:
            r -= 1
    return None

print("Match:", two_sum_sorted([1, 3, 4, 6, 8, 11], 10))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Opposite-End Pointers Exploit Sorted Order",
            explanation:
              "Place left at 0 and right at n - 1 on a sorted array [1, 3, 4, 6, 8, 11]. Looking for sum 10 starts with 1 + 11 = 12.",
            readoutLabel: "Current sum",
            readoutValue: "1 + 11 = 12 (too big vs 10)",
            javaCode: `int l = 0, r = nums.length - 1;
while (l < r) {
  int sum = nums[l] + nums[r];
  if (sum == target) return new int[]{l, r};
  if (sum < target) l++; else r--;
}`,
            javaActiveLines: [1, 3],
            pythonCode: `l, r = 0, len(nums) - 1
while l < r:
    total = nums[l] + nums[r]
    if total == target:
        return [l, r]
    if total < target: l += 1
    else: r -= 1`,
            pythonActiveLines: [1, 3],
            windowBadge: "sum=12 > 10 -> shrink R",
            cells: [
              { idx: 0, val: 1, pointer: "L", state: "active" },
              { idx: 1, val: 3, state: "default" },
              { idx: 2, val: 4, state: "default" },
              { idx: 3, val: 6, state: "default" },
              { idx: 4, val: 8, state: "default" },
              { idx: 5, val: 11, pointer: "R", state: "active" },
            ],
          },
          {
            tag: "NARROW",
            title: "Discard Impossible Pairs in One Step",
            explanation:
              "Since 1 + 11 > 10 and 1 is already the smallest element, 11 cannot pair with anything to make 10. Move r left to 8 (1 + 8 = 9 < 10), then move l right to 3 (3 + 8 = 11 > 10), move r to 6 (3 + 6 = 9 < 10), then move l right to 4 -> 4 + 6 = 10!",
            readoutLabel: "Matched pair",
            readoutValue: "nums[2]=4 + nums[3]=6 = 10",
            javaCode: `if (sum == target) return new int[]{l, r}; // [2, 3]
if (sum < target) l++;
else r--;`,
            javaActiveLines: [1],
            pythonCode: `if total == target:
    return [l, r]  # [2, 3]`,
            pythonActiveLines: [1, 2],
            windowBadge: "MATCH: 4 + 6 = 10",
            cells: [
              { idx: 0, val: 1, state: "dim" },
              { idx: 1, val: 3, state: "dim" },
              { idx: 2, val: 4, pointer: "L", state: "match" },
              { idx: 3, val: 6, pointer: "R", state: "match" },
              { idx: 4, val: 8, state: "dim" },
              { idx: 5, val: 11, state: "dim" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Using l <= r Pairs an Element With Itself",
            explanation:
              "If target is 8 and element 4 sits in the array, l <= r lets l and r land on the same index (4 + 4 = 8) when two distinct elements are required.",
            notice: "Use l < r for distinct pairs; also ensure the array is sorted before applying opposite pointers.",
            readoutLabel: "Loop invariant",
            readoutValue: "l < r guarantees two distinct indices",
            javaCode: `while (l < r) { // strictly less than so l != r!
  // safe distinct indices
}`,
            javaActiveLines: [1],
            pythonCode: `while l < r:  # strictly less than so l != r!
    pass`,
            pythonActiveLines: [1],
            windowBadge: "Guard: l < r (never l <= r)",
            cells: [
              { idx: 0, val: 2, state: "dim" },
              { idx: 1, val: 4, pointer: "L==R?", state: "active" },
              { idx: 2, val: 9, state: "dim" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-sliding-window",
        moduleNumber: 2,
        title: "Sliding Window",
        visualMode: "array_pointers",
        pythonRunnable: `def min_len_subarray(target: int, nums: list[int]) -> int:
    l, win_sum, best = 0, 0, len(nums) + 1
    for r, val in enumerate(nums):
        win_sum += val
        while win_sum >= target:
            best = min(best, r - l + 1)
            print(f"Valid [{l}..{r}] sum={win_sum}, len={r - l + 1}")
            win_sum -= nums[l]
            l += 1
    return 0 if best > len(nums) else best

print("Min length:", min_len_subarray(7, [2, 3, 1, 2, 4, 3]))`,
        steps: [
          {
            tag: "GROW",
            title: "Expand Right Until Window Meets the Constraint",
            explanation:
              "Start l = 0 and advance r rightwards, adding each element to winSum instead of recomputing sums from scratch. At r = 3, window [2, 3, 1, 2] hits sum 8 >= 7.",
            readoutLabel: "Window [0..3]",
            readoutValue: "sum = 8 >= 7, len = 4",
            javaCode: `int l = 0, sum = 0, best = Integer.MAX_VALUE;
for (int r = 0; r < nums.length; r++) {
  sum += nums[r];
  while (sum >= target) {
    best = Math.min(best, r - l + 1);
    sum -= nums[l++];
  }
}`,
            javaActiveLines: [2, 3, 4],
            pythonCode: `l, win_sum, best = 0, 0, float("inf")
for r, x in enumerate(nums):
    win_sum += x
    while win_sum >= target:
        best = min(best, r - l + 1)
        win_sum -= nums[l]
        l += 1`,
            pythonActiveLines: [2, 3, 4],
            windowBadge: "win [0..3] sum=8 len=4",
            cells: [
              { idx: 0, val: 2, pointer: "L", state: "active" },
              { idx: 1, val: 3, state: "active" },
              { idx: 2, val: 1, state: "active" },
              { idx: 3, val: 2, pointer: "R", state: "active" },
              { idx: 4, val: 4, state: "default" },
              { idx: 5, val: 3, state: "default" },
            ],
          },
          {
            tag: "NARROW",
            title: "Shrink Left While Constraint Still Holds",
            explanation:
              "Once valid, advance l to drop unneeded left items. Later at [4..5] = [4, 3], sum is 7 and length shrinks to 2—our minimum window.",
            readoutLabel: "Best window",
            readoutValue: "[4..5] = [4, 3], min len = 2",
            javaCode: `while (sum >= target) {
  best = Math.min(best, r - l + 1); // best = 2 at [4..5]
  sum -= nums[l++];
}`,
            javaActiveLines: [2, 3],
            pythonCode: `while win_sum >= target:
    best = min(best, r - l + 1)  # best = 2 at [4..5]
    win_sum -= nums[l]
    l += 1`,
            pythonActiveLines: [2, 3, 4],
            windowBadge: "BEST [4..5] sum=7 len=2",
            cells: [
              { idx: 0, val: 2, state: "dim" },
              { idx: 1, val: 3, state: "dim" },
              { idx: 2, val: 1, state: "dim" },
              { idx: 3, val: 2, state: "dim" },
              { idx: 4, val: 4, pointer: "L", state: "match" },
              { idx: 5, val: 3, pointer: "R", state: "match" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Negative Numbers Break Simple Sliding Window",
            explanation:
              "Shrinking from the left only works when removing an item always makes the window sum smaller. If the list contains negative numbers (like -5), use a Running Total + Map instead.",
            notice: "Each element enters and leaves the window at most once: total time stays fast O(n).",
            readoutLabel: "Requirement",
            readoutValue: "Needs non-negative numbers (>= 0; sum never grows on shrink)",
            javaCode: `// Works when nums[i] >= 0!
// If negatives exist (e.g. [4, -5, 8]), use Prefix Sum + HashMap`,
            javaActiveLines: [1, 2],
            pythonCode: `# Works when all nums[i] >= 0!
# If negatives exist, use prefix sum + dict instead`,
            pythonActiveLines: [1, 2],
            windowBadge: "Negative values break shrinking rule!",
            cells: [
              { idx: 0, val: 4, state: "active" },
              { idx: 1, val: -5, pointer: "neg!", state: "active" },
              { idx: 2, val: 8, state: "default" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-prefix-sums",
        moduleNumber: 2,
        title: "Prefix Sums",
        visualMode: "array_pointers",
        pythonRunnable: `nums = [3, 1, 4, 2, 5]
pref = [0]
for x in nums:
    pref.append(pref[-1] + x)
print("Prefix array:", pref)
l, r = 1, 3
print(f"Sum nums[{l}..{r}] = pref[{r+1}] - pref[{l}] = {pref[r+1] - pref[l]}")`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Precompute Running Totals Once in O(n)",
            explanation:
              "Store pref[i + 1] = sum of the first i + 1 numbers, starting with pref[0] = 0. Now every cumulative sum from index 0 sits ready.",
            readoutLabel: "Prefix array",
            readoutValue: "pref = [0, 3, 4, 8, 10, 15]",
            javaCode: `int[] pref = new int[nums.length + 1];
for (int i = 0; i < nums.length; i++) {
  pref[i + 1] = pref[i] + nums[i];
}`,
            javaActiveLines: [1, 3],
            pythonCode: `pref = [0] * (len(nums) + 1)
for i, x in enumerate(nums):
    pref[i + 1] = pref[i] + x`,
            pythonActiveLines: [1, 3],
            windowBadge: "pref[0] = 0 padding simplifies bounds",
            cells: [
              { idx: 0, val: 0, pointer: "pad", state: "dim" },
              { idx: 1, val: 3, state: "active" },
              { idx: 2, val: 4, state: "active" },
              { idx: 3, val: 8, state: "active" },
              { idx: 4, val: 10, state: "active" },
              { idx: 5, val: 15, state: "active" },
            ],
          },
          {
            tag: "FILL",
            title: "Answer Any Range Sum [L..R] in O(1) via Subtraction",
            explanation:
              "To sum indices 1..3 ([1, 4, 2]), take everything up to index 3 (pref[4] = 10) and subtract everything before index 1 (pref[1] = 3) -> 10 - 3 = 7.",
            readoutLabel: "Range [1..3]",
            readoutValue: "pref[4] - pref[1] = 10 - 3 = 7",
            javaCode: `int rangeSum(int[] pref, int l, int r) {
  return pref[r + 1] - pref[l]; // O(1)!
}`,
            javaActiveLines: [2],
            pythonCode: `def range_sum(pref: list[int], l: int, r: int) -> int:
    return pref[r + 1] - pref[l]  # O(1)!`,
            pythonActiveLines: [2],
            windowBadge: "sum[1..3] = pref[4] - pref[1] = 7",
            cells: [
              { idx: 0, val: 0, state: "dim" },
              { idx: 1, val: 3, pointer: "-pref[1]", state: "active" },
              { idx: 2, val: 4, state: "default" },
              { idx: 3, val: 8, state: "default" },
              { idx: 4, val: 10, pointer: "+pref[4]", state: "match" },
              { idx: 5, val: 15, state: "dim" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Forgetting the Leading 0 Causes Off-by-One Bugs",
            explanation:
              "If pref has length n without pref[0] = 0, querying l = 0 needs a special if (l == 0) branch. Length n + 1 keeps the formula uniform for all ranges.",
            notice: "Also watch for 32-bit int overflow in Java when summing large arrays—use long[].",
            readoutLabel: "Java safety",
            readoutValue: "Use long[] pref if sum > 2e9",
            javaCode: `// Safe for sums exceeding Integer.MAX_VALUE:
long[] pref = new long[nums.length + 1];`,
            javaActiveLines: [2],
            pythonCode: `# Python ints never overflow, still pad pref[0] = 0:
pref = [0]
for x in nums: pref.append(pref[-1] + x)`,
            pythonActiveLines: [2, 3],
            windowBadge: "Length n+1 removes l==0 edge case",
            cells: [
              { idx: 0, val: 0, pointer: "pref[0]", state: "match" },
              { idx: 1, val: 3, state: "default" },
              { idx: 2, val: 4, state: "default" },
              { idx: 3, val: 8, state: "default" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-maximum-subarray",
        moduleNumber: 2,
        title: "Maximum Subarray",
        visualMode: "array_pointers",
        pythonRunnable: `def max_subarray(nums: list[int]) -> int:
    curr = best = nums[0]
    for i, x in enumerate(nums[1:], start=1):
        curr = max(x, curr + x)
        best = max(best, curr)
        print(f"i={i} val={x:>2} -> curr={curr:>2}, best={best:>2}")
    return best

print("Max subarray sum:", max_subarray([-2, 1, -3, 4, -1, 2, 1, -5]))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Kadane's Rule: Drop Any Negative Prefix",
            explanation:
              "Walking left to right, if the running sum ending before index i is negative, extending it hurts you. Starting fresh at nums[i] beats dragging dead weight.",
            readoutLabel: "At index 1 (val=1)",
            readoutValue: "max(1, -2 + 1) = 1 -> restart!",
            javaCode: `int curr = nums[0], best = nums[0];
for (int i = 1; i < nums.length; i++) {
  curr = Math.max(nums[i], curr + nums[i]);
  best = Math.max(best, curr);
}`,
            javaActiveLines: [1, 3],
            pythonCode: `curr = best = nums[0]
for x in nums[1:]:
    curr = max(x, curr + x)
    best = max(best, curr)`,
            pythonActiveLines: [1, 3],
            windowBadge: "Drop -2 prefix, restart at 1",
            cells: [
              { idx: 0, val: -2, state: "dim" },
              { idx: 1, val: 1, pointer: "restart", state: "active" },
              { idx: 2, val: -3, state: "default" },
              { idx: 3, val: 4, state: "default" },
              { idx: 4, val: -1, state: "default" },
              { idx: 5, val: 2, state: "default" },
              { idx: 6, val: 1, state: "default" },
            ],
          },
          {
            tag: "GROW",
            title: "Extend While Running Sum Stays Positive",
            explanation:
              "From index 3 (val 4), curr grows through [4, -1, 2, 1]: 4 -> 3 -> 5 -> 6. Keeping the -1 dip pays off because +2 and +1 push best to 6.",
            readoutLabel: "Best subarray",
            readoutValue: "[4, -1, 2, 1] -> sum = 6",
            javaCode: `curr = Math.max(nums[i], curr + nums[i]); // 4 -> 3 -> 5 -> 6
best = Math.max(best, curr);              // best = 6`,
            javaActiveLines: [1, 2],
            pythonCode: `curr = max(x, curr + x)  # 4 -> 3 -> 5 -> 6
best = max(best, curr)   # best = 6`,
            pythonActiveLines: [1, 2],
            windowBadge: "BEST [3..6] sum = 6",
            cells: [
              { idx: 0, val: -2, state: "dim" },
              { idx: 1, val: 1, state: "dim" },
              { idx: 2, val: -3, state: "dim" },
              { idx: 3, val: 4, pointer: "start", state: "match" },
              { idx: 4, val: -1, state: "match" },
              { idx: 5, val: 2, state: "match" },
              { idx: 6, val: 1, pointer: "end", state: "match" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Initializing best = 0 Fails When All Numbers Are Negative",
            explanation:
              "For [-5, -2, -9], a non-empty subarray must pick at least one number (-2). Initializing best = 0 falsely returns 0 instead of -2.",
            notice: "Always initialize curr = best = nums[0] and start loop from index 1.",
            readoutLabel: "All-negative test",
            readoutValue: "[-5, -2, -9] -> must return -2",
            javaCode: `int curr = nums[0], best = nums[0]; // NOT 0!
for (int i = 1; i < nums.length; i++) {
  curr = Math.max(nums[i], curr + nums[i]);
  best = Math.max(best, curr);
}`,
            javaActiveLines: [1],
            pythonCode: `curr = best = nums[0]  # NOT 0!
for x in nums[1:]:
    curr = max(x, curr + x)
    best = max(best, curr)`,
            pythonActiveLines: [1],
            windowBadge: "Init with nums[0], never 0",
            cells: [
              { idx: 0, val: -5, state: "dim" },
              { idx: 1, val: -2, pointer: "best=-2", state: "match" },
              { idx: 2, val: -9, state: "dim" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-merge-intervals",
        moduleNumber: 2,
        title: "Merge Intervals",
        visualMode: "array_pointers",
        pythonRunnable: `def merge_intervals(intervals: list[list[int]]) -> list[list[int]]:
    intervals.sort(key=lambda iv: iv[0])
    merged = [intervals[0][:]]
    for s, e in intervals[1:]:
        if s <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], e)
        else:
            merged.append([s, e])
    return merged

print("Merged:", merge_intervals([[8, 10], [1, 3], [2, 6], [15, 18]]))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Sort Intervals by Start Time First",
            explanation:
              "Unsorted intervals can overlap anywhere. Sorting by start time in O(n log n) guarantees any interval that overlaps the last merged block sits right next to it.",
            readoutLabel: "Sorted order",
            readoutValue: "[1,3], [2,6], [8,10], [15,18]",
            javaCode: `Arrays.sort(intervals, (a, b) -> Integer.compare(a[0], b[0]));
List<int[]> merged = new ArrayList<>();
merged.add(intervals[0]);`,
            javaActiveLines: [1, 3],
            pythonCode: `intervals.sort(key=lambda iv: iv[0])
merged = [intervals[0][:]]`,
            pythonActiveLines: [1, 2],
            windowBadge: "Sorted by start time",
            cells: [
              { idx: 0, val: "[1,3]", pointer: "last", state: "active" },
              { idx: 1, val: "[2,6]", state: "default" },
              { idx: 2, val: "[8,10]", state: "default" },
              { idx: 3, val: "[15,18]", state: "default" },
            ],
          },
          {
            tag: "STEP",
            title: "Compare Next Start Against Current End",
            explanation:
              "Next interval [2, 6] has start 2 <= last end 3, so they overlap! Expand the end to max(3, 6) = 6 -> [1, 6]. Intervals [8, 10] and [15, 18] start after 6, so append them.",
            readoutLabel: "Merged output",
            readoutValue: "[1,6], [8,10], [15,18]",
            javaCode: `for (int[] iv : intervals) {
  int[] last = merged.get(merged.size() - 1);
  if (iv[0] <= last[1]) {
    last[1] = Math.max(last[1], iv[1]);
  } else {
    merged.add(iv);
  }
}`,
            javaActiveLines: [3, 4, 6],
            pythonCode: `for s, e in intervals[1:]:
    if s <= merged[-1][1]:
        merged[-1][1] = max(merged[-1][1], e)
    else:
        merged.append([s, e])`,
            pythonActiveLines: [2, 3, 5],
            windowBadge: "Overlap 2 <= 3 -> [1,6]",
            cells: [
              { idx: 0, val: "[1,6]", pointer: "merged", state: "match" },
              { idx: 1, val: "[8,10]", state: "active" },
              { idx: 2, val: "[15,18]", state: "active" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Overwriting End Without max() Shrinks Contained Intervals",
            explanation:
              "When [1, 10] meets [2, 4], blindly setting last[1] = cur[1] shrinks [1, 10] down to [1, 4]! Always take max(last[1], cur[1]).",
            readoutLabel: "Nested interval",
            readoutValue: "[1,10] + [2,4] -> must keep end = 10",
            javaCode: `// TRAP: last[1] = iv[1]; shrinks [1, 10] to [1, 4]!
// FIX:
last[1] = Math.max(last[1], iv[1]);`,
            javaActiveLines: [3],
            pythonCode: `# TRAP: merged[-1][1] = e shrinks [1, 10] to [1, 4]!
# FIX:
merged[-1][1] = max(merged[-1][1], e)`,
            pythonActiveLines: [3],
            windowBadge: "Use max(endA, endB) on nested intervals",
            cells: [
              { idx: 0, val: "[1,10]", pointer: "keep 10", state: "match" },
              { idx: 1, val: "[2,4]", pointer: "inside", state: "dim" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-pattern-matching",
        moduleNumber: 2,
        title: "Pattern Matching",
        visualMode: "array_pointers",
        pythonRunnable: `def find_pattern(text: str, pat: str) -> int:
    n, m = len(text), len(pat)
    for i in range(n - m + 1):
        j = 0
        while j < m and text[i + j] == pat[j]:
            j += 1
        if j == m:
            return i
    return -1

print("First match index:", find_pattern("aaababa", "abab"))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Slide Pattern Start Across Each Candidate Index",
            explanation:
              "Check if pattern 'aba' aligns starting at index i = 0 in text 'aaababa'. Characters match at i+0 ('a') and i+1 ('a' vs 'b' fails).",
            readoutLabel: "Checks at i=0",
            readoutValue: "Mismatch at j=1 ('a' != 'b')",
            javaCode: `for (int i = 0; i <= n - m; i++) {
  int j = 0;
  while (j < m && text.charAt(i + j) == pat.charAt(j)) j++;
  if (j == m) return i;
}`,
            javaActiveLines: [1, 3],
            pythonCode: `for i in range(len(text) - len(pat) + 1):
    j = 0
    while j < len(pat) and text[i + j] == pat[j]:
        j += 1
    if j == len(pat):
        return i`,
            pythonActiveLines: [1, 3, 4],
            windowBadge: "i=0 | j=1 mismatch",
            cells: [
              { idx: 0, val: "a", pointer: "i", state: "match" },
              { idx: 1, val: "a", pointer: "fail", state: "active" },
              { idx: 2, val: "a", state: "default" },
              { idx: 3, val: "b", state: "default" },
              { idx: 4, val: "a", state: "default" },
              { idx: 5, val: "b", state: "default" },
              { idx: 6, val: "a", state: "default" },
            ],
          },
          {
            tag: "STEP",
            title: "Full Match Found When Inner Pointer Hits m",
            explanation:
              "Advancing i to 2 checks 'a', 'b', 'a' -> j reaches 3 (length of 'aba'). Return start index 2 immediately.",
            readoutLabel: "Match index",
            readoutValue: "Found 'aba' at i = 2",
            javaCode: `if (j == m) return i; // returns 2`,
            javaActiveLines: [1],
            pythonCode: `if j == len(pat):
    return i  # returns 2`,
            pythonActiveLines: [1, 2],
            windowBadge: "MATCH at i=2..4 ('aba')",
            cells: [
              { idx: 0, val: "a", state: "dim" },
              { idx: 1, val: "a", state: "dim" },
              { idx: 2, val: "a", pointer: "i=2", state: "match" },
              { idx: 3, val: "b", state: "match" },
              { idx: 4, val: "a", pointer: "j=3", state: "match" },
              { idx: 5, val: "b", state: "default" },
              { idx: 6, val: "a", state: "default" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Repetitive Inputs Trigger O(n × m) Worst Case",
            explanation:
              "Searching 'aaaab' inside 'aaaaaaaaaac' compares m-1 characters before failing at every single index i, taking n × m comparisons. KMP fixes this.",
            notice: "Loop bound is i <= n - m (Java) or range(n - m + 1) (Python) to avoid index out of bounds.",
            readoutLabel: "Worst-case cost",
            readoutValue: "O(n * m) backtracking on repeated prefixes",
            javaCode: `// Worst case: text = "aaaaaaaaab", pat = "aaab"
// Backtracks j to 0 at every i -> O(n * m)`,
            javaActiveLines: [1, 2],
            pythonCode: `# Worst case: text = "aaaaaaaaab", pat = "aaab"
# Use KMP or Rolling Hash (Rabin-Karp) for O(n + m)`,
            pythonActiveLines: [1, 2],
            windowBadge: "Worst case O(n * m) on 'aaaa...'",
            cells: [
              { idx: 0, val: "a", state: "active" },
              { idx: 1, val: "a", state: "active" },
              { idx: 2, val: "a", state: "active" },
              { idx: 3, val: "a", pointer: "fail!", state: "dim" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-kmp-search",
        moduleNumber: 2,
        title: "KMP Search",
        visualMode: "array_pointers",
        pythonRunnable: `def build_lps(pat: str) -> list[int]:
    lps = [0] * len(pat)
    length = 0
    for i in range(1, len(pat)):
        while length > 0 and pat[i] != pat[length]:
            length = lps[length - 1]
        if pat[i] == pat[length]:
            length += 1
        lps[i] = length
    return lps

def kmp(text: str, pat: str) -> int:
    lps = build_lps(pat)
    print("LPS table:", lps)
    j = 0
    for i, ch in enumerate(text):
        while j > 0 and ch != pat[j]:
            j = lps[j - 1]
        if ch == pat[j]:
            j += 1
            if j == len(pat):
                return i - len(pat) + 1
    return -1

print("KMP match index:", kmp("abxabcabcaby", "abcaby"))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Build LPS Table: Longest Prefix That Is Also a Suffix",
            explanation:
              "Before touching the text, KMP precomputes lps[j] for pattern 'abcaby' = [0, 0, 0, 1, 2, 0]. lps[4] = 2 tells us 'ab' at index 3..4 already matches the start 'ab'!",
            readoutLabel: "LPS for 'abcaby'",
            readoutValue: "[0, 0, 0, 1, 2, 0]",
            javaCode: `int[] lps = new int[pat.length()];
for (int i = 1, len = 0; i < pat.length(); i++) {
  while (len > 0 && pat.charAt(i) != pat.charAt(len))
    len = lps[len - 1];
  if (pat.charAt(i) == pat.charAt(len)) len++;
  lps[i] = len;
}`,
            javaActiveLines: [1, 3, 4, 6],
            pythonCode: `lps = [0] * len(pat)
length = 0
for i in range(1, len(pat)):
    while length > 0 and pat[i] != pat[length]:
        length = lps[length - 1]
    if pat[i] == pat[length]:
        length += 1
    lps[i] = length`,
            pythonActiveLines: [1, 4, 5, 8],
            windowBadge: "LPS['abcaby'] = [0,0,0,1,2,0]",
            cells: [
              { idx: 0, val: "a(0)", state: "default" },
              { idx: 1, val: "b(0)", state: "default" },
              { idx: 2, val: "c(0)", state: "default" },
              { idx: 3, val: "a(1)", state: "active" },
              { idx: 4, val: "b(2)", pointer: "lps=2", state: "match" },
              { idx: 5, val: "y(0)", state: "default" },
            ],
          },
          {
            tag: "STEP",
            title: "Never Move Text Pointer Backward on Mismatch",
            explanation:
              "On mismatch at pat[5] ('y' vs 'c'), instead of resetting i back to the start, KMP jumps j = lps[4] = 2 and keeps i moving forward. Total time stays O(n + m).",
            readoutLabel: "Fallback jump",
            readoutValue: "j jumps 5 -> lps[4] = 2 (i stays!)",
            javaCode: `int j = 0;
for (int i = 0; i < text.length(); i++) {
  while (j > 0 && text.charAt(i) != pat.charAt(j)) j = lps[j - 1];
  if (text.charAt(i) == pat.charAt(j)) j++;
  if (j == pat.length()) return i - pat.length() + 1;
}`,
            javaActiveLines: [3, 4, 5],
            pythonCode: `j = 0
for i, ch in enumerate(text):
    while j > 0 and ch != pat[j]:
        j = lps[j - 1]
    if ch == pat[j]:
        j += 1
        if j == len(pat):
            return i - len(pat) + 1`,
            pythonActiveLines: [3, 4, 6, 8],
            windowBadge: "i=8 | j=5->2 via lps[4]",
            cells: [
              { idx: 0, val: "a", state: "dim" },
              { idx: 1, val: "b", state: "dim" },
              { idx: 2, val: "x", state: "dim" },
              { idx: 3, val: "a", state: "default" },
              { idx: 4, val: "b", state: "default" },
              { idx: 5, val: "c", state: "default" },
              { idx: 6, val: "a", pointer: "j=0", state: "match" },
              { idx: 7, val: "b", pointer: "j=1", state: "match" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Using `if` Instead of `while` Misses Nested Prefix Jumps",
            explanation:
              "A single fallback j = lps[j - 1] can still mismatch text[i]. You must use a while-loop so j keeps falling back until a character matches or j hits 0.",
            readoutLabel: "Complexity",
            readoutValue: "O(n + m) time | O(m) LPS space",
            javaCode: `// MUST be while, NOT if!
while (j > 0 && text.charAt(i) != pat.charAt(j)) {
  j = lps[j - 1];
}`,
            javaActiveLines: [2, 3],
            pythonCode: `# MUST be while, NOT if!
while j > 0 and ch != pat[j]:
    j = lps[j - 1]`,
            pythonActiveLines: [2, 3],
            windowBadge: "While loop chains LPS fallbacks",
            cells: [
              { idx: 0, val: "j=5", pointer: "miss", state: "active" },
              { idx: 1, val: "j=2", pointer: "miss", state: "active" },
              { idx: 2, val: "j=0", pointer: "safe", state: "match" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-2d-arrays",
        moduleNumber: 2,
        title: "2D Arrays",
        visualMode: "dp_matrix_bits",
        pythonRunnable: `grid = [
    [1, 2, 3],
    [4, 5, 6],
    [7, 8, 9],
]
rows, cols = len(grid), len(grid[0])
diag = [grid[i][i] for i in range(rows)]
print("Row 1:", grid[1])
print("Main diagonal:", diag)
print("Row-major flat:", [grid[r][c] for r in range(rows) for c in range(cols)])`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Rows First, Columns Second: grid[r][c]",
            explanation:
              "A 2D array is an array of row arrays. The first index selects row r (vertical) and the second selects column c (horizontal).",
            readoutLabel: "Cell lookup",
            readoutValue: "grid[1][2] = 6 (row 1, col 2)",
            javaCode: `int[][] grid = {
  {1, 2, 3},
  {4, 5, 6},
  {7, 8, 9}
};
int center = grid[1][2]; // 6`,
            javaActiveLines: [1, 6],
            pythonCode: `grid = [
    [1, 2, 3],
    [4, 5, 6],
    [7, 8, 9],
]
val = grid[1][2]  # 6`,
            pythonActiveLines: [1, 6],
            matrix: {
              rowLabels: ["r0", "r1", "r2"],
              colLabels: ["c0", "c1", "c2"],
              rows: [
                [{ val: 1, state: "filled" }, { val: 2, state: "filled" }, { val: 3, state: "filled" }],
                [{ val: 4, state: "filled" }, { val: 5, state: "filled" }, { val: 6, state: "best" }],
                [{ val: 7, state: "filled" }, { val: 8, state: "filled" }, { val: 9, state: "filled" }],
              ],
            },
          },
          {
            tag: "STEP",
            title: "Row-Major Scanning Is Cache-Friendly",
            explanation:
              "Looping r outer and c inner reads elements stored consecutively in each row array, keeping CPU cache lines hot and avoiding cache misses.",
            readoutLabel: "Scan order",
            readoutValue: "Row 0 -> Row 1 -> Row 2 (9 reads)",
            javaCode: `for (int r = 0; r < grid.length; r++) {
  for (int c = 0; c < grid[0].length; c++) {
    sum += grid[r][c];
  }
}`,
            javaActiveLines: [1, 2, 3],
            pythonCode: `for r in range(len(grid)):
    for c in range(len(grid[0])):
        total += grid[r][c]`,
            pythonActiveLines: [1, 2, 3],
            matrix: {
              rowLabels: ["r0", "r1", "r2"],
              colLabels: ["c0", "c1", "c2"],
              rows: [
                [{ val: 1, state: "best" }, { val: 2, state: "best" }, { val: 3, state: "best" }],
                [{ val: 4, state: "active" }, { val: 5, state: "active" }, { val: 6, state: "empty" }],
                [{ val: 7, state: "empty" }, { val: 8, state: "empty" }, { val: 9, state: "empty" }],
              ],
            },
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Python [[0] * cols] * rows Shares Every Row Reference!",
            explanation:
              "Multiplying a list of lists copies the same inner row pointer rows times. Modifying grid[0][1] silently mutates ALL rows!",
            notice: "Always use a list comprehension [[0] * cols for _ in range(rows)] in Python.",
            readoutLabel: "Python grid trap",
            readoutValue: "Shared row pointers mutate every row!",
            javaCode: `// Java safely creates distinct row arrays:
int[][] safe = new int[rows][cols];`,
            javaActiveLines: [2],
            pythonCode: `# TRAP: bad = [[0] * cols] * rows  (all rows share 1 list!)
# SAFE:
safe = [[0] * cols for _ in range(rows)]`,
            pythonActiveLines: [3],
            matrix: {
              rowLabels: ["r0", "r1", "r2"],
              colLabels: ["c0", "c1", "c2"],
              rows: [
                [{ val: 0, state: "filled" }, { val: 9, state: "active" }, { val: 0, state: "filled" }],
                [{ val: 0, state: "filled" }, { val: 9, state: "active" }, { val: 0, state: "filled" }],
                [{ val: 0, state: "filled" }, { val: 9, state: "active" }, { val: 0, state: "filled" }],
              ],
            },
          },
        ],
      },
    ],
  },
  {
    moduleNumber: 3,
    title: "03. Linked Lists",
    lessons: [
      {
        kind: "algo",
        id: "algo-singly-linked-lists",
        moduleNumber: 3,
        title: "Singly Linked Lists",
        visualMode: "linked_nodes",
        pythonRunnable: `class Node:
    def __init__(self, val: int, nxt: "Node | None" = None):
        self.val = val
        self.next = nxt

head = Node(10, Node(20, Node(30)))
new_head = Node(5, head)  # O(1) prepend
cur, out = new_head, []
while cur:
    out.append(str(cur.val))
    cur = cur.next
print(" -> ".join(out) + " -> None")`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Nodes Scatter in Heap, Connected by `next` Pointers",
            explanation:
              "Unlike arrays, linked list nodes need not sit next to each other. Each node holds a value plus a pointer to the next node—so reaching index k takes O(k) hops.",
            readoutLabel: "Access to 30",
            readoutValue: "2 pointer hops from head (3 nodes visited)",
            javaCode: `class Node {
  int val;
  Node next;
  Node(int v, Node n) { val = v; next = n; }
}`,
            javaActiveLines: [1, 2, 3],
            pythonCode: `class Node:
    def __init__(self, val: int, nxt=None):
        self.val = val
        self.next = nxt`,
            pythonActiveLines: [1, 3, 4],
            nodes: [
              { id: "n1", label: "10", next: "20", badge: "HEAD", state: "active" },
              { id: "n2", label: "20", next: "30", state: "default" },
              { id: "n3", label: "30", next: "null", badge: "TAIL", state: "default" },
            ],
          },
          {
            tag: "STEP",
            title: "Prepending at Head Takes Just Two Pointer Writes: O(1)",
            explanation:
              "Creating Node(5), pointing its next to the old head, and updating head = node inserts at the front with zero element shifting.",
            readoutLabel: "Prepend cost",
            readoutValue: "O(1) — no shifting needed",
            javaCode: `Node node = new Node(5, head);
head = node; // 5 -> 10 -> 20 -> 30`,
            javaActiveLines: [1, 2],
            pythonCode: `node = Node(5, head)
head = node  # 5 -> 10 -> 20 -> 30`,
            pythonActiveLines: [1, 2],
            nodes: [
              { id: "n0", label: "5", next: "10", badge: "HEAD", state: "match" },
              { id: "n1", label: "10", next: "20", state: "default" },
              { id: "n2", label: "20", next: "30", state: "default" },
              { id: "n3", label: "30", next: "null", state: "default" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Null Head & Dummy Sentinel Node",
            explanation:
              "Deleting or inserting before the head requires messy if (head == null) checks unless you attach a temporary dummy node whose dummy.next points to head.",
            readoutLabel: "Best practice",
            readoutValue: "dummy = Node(0, head) unifies all inserts",
            javaCode: `Node dummy = new Node(0, head);
// Modify freely, then return dummy.next;`,
            javaActiveLines: [1, 2],
            pythonCode: `dummy = Node(0, head)
# Uniformly delete/insert, then return dummy.next`,
            pythonActiveLines: [1, 2],
            nodes: [
              { id: "d", label: "dummy(0)", next: "5", badge: "SENTINEL", state: "active" },
              { id: "n0", label: "5", next: "10", badge: "head", state: "default" },
              { id: "n1", label: "10", next: "null", state: "default" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-doubly-linked-lists",
        moduleNumber: 3,
        title: "Doubly Linked Lists",
        visualMode: "linked_nodes",
        pythonRunnable: `class DNode:
    def __init__(self, val: int):
        self.val = val
        self.prev = None
        self.next = None

a, b, c = DNode(10), DNode(20), DNode(30)
a.next, b.prev, b.next, c.prev = b, a, c, b
# Delete node b in O(1) without searching for predecessor
b.prev.next = b.next
b.next.prev = b.prev
print("After O(1) unlink of 20:", a.val, "->", a.next.val, "| back:", c.prev.val)`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Both `prev` and `next` Pointers Allow Two-Way Motion",
            explanation:
              "Each node stores both next and prev pointers. Moving backward from tail or unlinking a middle node when you already hold its reference takes O(1).",
            readoutLabel: "Links per node",
            readoutValue: "prev <- [val] -> next",
            javaCode: `class DNode {
  int val;
  DNode prev, next;
  DNode(int v) { val = v; }
}`,
            javaActiveLines: [1, 3],
            pythonCode: `class DNode:
    def __init__(self, val: int):
        self.val = val
        self.prev = self.next = None`,
            pythonActiveLines: [1, 4],
            nodes: [
              { id: "a", label: "10", next: "20", badge: "prev=null", state: "default" },
              { id: "b", label: "20", next: "30", badge: "prev=10", state: "active" },
              { id: "c", label: "30", next: "null", badge: "prev=20", state: "default" },
            ],
          },
          {
            tag: "STEP",
            title: "Unlink Any Known Node in O(1)",
            explanation:
              "Given pointer b, splice it out by wiring b.prev.next = b.next and b.next.prev = b.prev. No traversal from head is needed!",
            readoutLabel: "Pointer writes",
            readoutValue: "2 rewiring writes -> O(1) delete",
            javaCode: `void remove(DNode node) {
  node.prev.next = node.next;
  node.next.prev = node.prev;
}`,
            javaActiveLines: [2, 3],
            pythonCode: `def remove(node: DNode) -> None:
    node.prev.next = node.next
    node.next.prev = node.prev`,
            pythonActiveLines: [2, 3],
            nodes: [
              { id: "a", label: "10", next: "30", badge: "prev=head", state: "match" },
              { id: "b", label: "20 (bypassed)", next: "—", badge: "unlinked", state: "dim" },
              { id: "c", label: "30", next: "tail", badge: "prev=10", state: "match" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Null Guards Needed Unless You Use Head & Tail Sentinels",
            explanation:
              "Unlinking the first or last node crashes with NullPointerException if node.prev or node.next is null. Dummy head and tail sentinels eliminate all boundary branches.",
            readoutLabel: "Sentinel pattern",
            readoutValue: "head <-> real nodes <-> tail",
            javaCode: `// Initialize empty list with sentinels:
head.next = tail;
tail.prev = head;`,
            javaActiveLines: [2, 3],
            pythonCode: `# Sentinel setup: head.next = tail; tail.prev = head
# Every real node is guaranteed non-null prev & next!`,
            pythonActiveLines: [1, 2],
            nodes: [
              { id: "h", label: "HEAD_DUMMY", next: "10", badge: "sentinel", state: "active" },
              { id: "a", label: "10", next: "30", badge: "real", state: "default" },
              { id: "c", label: "30", next: "TAIL", badge: "real", state: "default" },
              { id: "t", label: "TAIL_DUMMY", next: "null", badge: "sentinel", state: "active" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-fast-and-slow-pointers",
        moduleNumber: 3,
        title: "Fast & Slow Pointers",
        visualMode: "linked_nodes",
        pythonRunnable: `class Node:
    def __init__(self, val: int, nxt=None):
        self.val, self.next = val, nxt

n4 = Node(4)
n3 = Node(3, n4)
n2 = Node(2, n3)
n1 = Node(1, n2)
n4.next = n2  # cycle back to node 2

slow = fast = n1
while fast and fast.next:
    slow = slow.next
    fast = fast.next.next
    if slow is fast:
        print("Cycle detected! Met at node:", slow.val)
        break`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Two Speeds: Slow Moves 1 Step, Fast Moves 2 Steps",
            explanation:
              "Both slow and fast start at head. Because fast advances twice as fast, when fast hits the end of an acyclic list, slow lands right at the middle node!",
            readoutLabel: "Start state",
            readoutValue: "slow = 1, fast = 1",
            javaCode: `Node slow = head, fast = head;
while (fast != null && fast.next != null) {
  slow = slow.next;
  fast = fast.next.next;
  if (slow == fast) return true;
}`,
            javaActiveLines: [1, 2, 3, 4],
            pythonCode: `slow = fast = head
while fast and fast.next:
    slow = slow.next
    fast = fast.next.next
    if slow is fast:
        return True`,
            pythonActiveLines: [1, 2, 3, 4],
            nodes: [
              { id: "1", label: "1", next: "2", badge: "slow+fast", state: "active" },
              { id: "2", label: "2", next: "3", state: "default" },
              { id: "3", label: "3", next: "4", state: "default" },
              { id: "4", label: "4", next: "2 (cycle)", state: "default" },
            ],
          },
          {
            tag: "STEP",
            title: "Relative Speed of +1 Guarantees Fast Catches Slow Inside Any Cycle",
            explanation:
              "Once both pointers enter the cycle, the gap shrinks by 1 node each round, so fast can never jump past slow without landing on it. Here they collide at node 4.",
            readoutLabel: "Collision",
            readoutValue: "slow == fast at node 4 (O(1) space!)",
            javaCode: `if (slow == fast) return true; // met inside cycle!`,
            javaActiveLines: [1],
            pythonCode: `if slow is fast:
    return True  # met inside cycle!`,
            pythonActiveLines: [1, 2],
            nodes: [
              { id: "1", label: "1", next: "2", state: "dim" },
              { id: "2", label: "2", next: "3", state: "active" },
              { id: "3", label: "3", next: "4", state: "active" },
              { id: "4", label: "4", next: "2", badge: "MEET!", state: "match" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Check `fast != null && fast.next != null` & Use Identity Equality",
            explanation:
              "Checking only fast != null crashes on fast.next.next when fast sits on the last node. Also compare node identity (`==` in Java, `is` in Python), not node values!",
            readoutLabel: "Guard condition",
            readoutValue: "fast != null && fast.next != null",
            javaCode: `// TRAP: slow.val == fast.val gives false positives on duplicate values!
while (fast != null && fast.next != null) {
  slow = slow.next;
  fast = fast.next.next;
  if (slow == fast) return true; // reference equality!
}`,
            javaActiveLines: [2, 5],
            pythonCode: `# TRAP: ` + "`slow.val == fast.val`" + ` fails when two nodes share a value!
while fast and fast.next:
    slow = slow.next
    fast = fast.next.next
    if slow is fast:  # reference identity!
        return True`,
            pythonActiveLines: [2, 5],
            nodes: [
              { id: "1", label: "1", next: "2", state: "dim" },
              { id: "2", label: "2", next: "null", badge: "fast.next==null", state: "active" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-reversing-a-list",
        moduleNumber: 3,
        title: "Reversing a List",
        visualMode: "linked_nodes",
        pythonRunnable: `class Node:
    def __init__(self, val: int, nxt=None):
        self.val, self.next = val, nxt

head = Node(1, Node(2, Node(3)))
prev, curr = None, head
while curr:
    nxt = curr.next
    curr.next = prev
    prev = curr
    curr = nxt

vals = []
while prev:
    vals.append(str(prev.val))
    prev = prev.next
print("Reversed:", " -> ".join(vals))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Three Pointers: `prev`, `curr`, and Saved `nxt`",
            explanation:
              "Reversing `curr.next = prev` destroys the forward link to the rest of the list. Save `nxt = curr.next` first before flipping the arrow!",
            readoutLabel: "Initial pointers",
            readoutValue: "prev=null, curr=1, nxt=2",
            javaCode: `Node prev = null, curr = head;
while (curr != null) {
  Node nxt = curr.next; // save forward link!
  curr.next = prev;     // flip arrow
  prev = curr;
  curr = nxt;
}`,
            javaActiveLines: [1, 3],
            pythonCode: `prev, curr = None, head
while curr:
    nxt = curr.next   # save forward link!
    curr.next = prev  # flip arrow
    prev = curr
    curr = nxt`,
            pythonActiveLines: [1, 3],
            nodes: [
              { id: "p", label: "null", badge: "prev", state: "dim" },
              { id: "1", label: "1", next: "2", badge: "curr", state: "active" },
              { id: "2", label: "2", next: "3", badge: "nxt", state: "default" },
              { id: "3", label: "3", next: "null", state: "default" },
            ],
          },
          {
            tag: "STEP",
            title: "Flip Arrow, Slide `prev` and `curr` One Step Right",
            explanation:
              "After flipping 1 -> null and 2 -> 1, `prev` holds the growing reversed prefix `2 -> 1 -> null` while `curr` advances to node 3.",
            readoutLabel: "Mid-reversal",
            readoutValue: "prev=2->1 | curr=3",
            javaCode: `curr.next = prev; // 2 -> 1 -> null
prev = curr;      // prev = 2
curr = nxt;       // curr = 3`,
            javaActiveLines: [1, 2, 3],
            pythonCode: `curr.next = prev  # 2 -> 1 -> None
prev = curr       # prev = 2
curr = nxt        # curr = 3`,
            pythonActiveLines: [1, 2, 3],
            nodes: [
              { id: "2", label: "2", next: "1", badge: "prev", state: "match" },
              { id: "1", label: "1", next: "null", state: "match" },
              { id: "3", label: "3", next: "null", badge: "curr", state: "active" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Return `prev`, Not `head` or `curr`",
            explanation:
              "When the loop finishes, `curr` is null and the original `head` (node 1) is now the tail! `prev` points to the new head (node 3).",
            readoutLabel: "Final return",
            readoutValue: "return prev -> 3 -> 2 -> 1 -> null",
            javaCode: `// Loop ends when curr == null:
return prev; // new head is node 3, old head is now tail!`,
            javaActiveLines: [2],
            pythonCode: `# Loop ends when curr is None:
return prev  # new head is node 3, old head is now tail!`,
            pythonActiveLines: [2],
            nodes: [
              { id: "3", label: "3", next: "2", badge: "NEW HEAD", state: "match" },
              { id: "2", label: "2", next: "1", state: "match" },
              { id: "1", label: "1", next: "null", badge: "old head", state: "default" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-merging-sorted-lists",
        moduleNumber: 3,
        title: "Merging Sorted Lists",
        visualMode: "linked_nodes",
        pythonRunnable: `class Node:
    def __init__(self, val: int, nxt=None):
        self.val, self.next = val, nxt

def merge(l1: Node | None, l2: Node | None) -> Node | None:
    dummy = tail = Node(0)
    while l1 and l2:
        if l1.val <= l2.val:
            tail.next, l1 = l1, l1.next
        else:
            tail.next, l2 = l2, l2.next
        tail = tail.next
    tail.next = l1 or l2
    return dummy.next

res = merge(Node(1, Node(4)), Node(2, Node(3, Node(5))))
out = []
while res:
    out.append(str(res.val))
    res = res.next
print("Merged:", " -> ".join(out))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Anchor the Output Chain With a Dummy Tail",
            explanation:
              "Start a dummy node and a moving `tail` pointer. At each step, compare l1.val vs l2.val and attach the smaller existing node directly in O(1) space.",
            readoutLabel: "First pick",
            readoutValue: "1 <= 2 -> attach 1, advance l1",
            javaCode: `Node dummy = new Node(0), tail = dummy;
while (l1 != null && l2 != null) {
  if (l1.val <= l2.val) { tail.next = l1; l1 = l1.next; }
  else { tail.next = l2; l2 = l2.next; }
  tail = tail.next;
}`,
            javaActiveLines: [1, 3],
            pythonCode: `dummy = tail = Node(0)
while l1 and l2:
    if l1.val <= l2.val:
        tail.next, l1 = l1, l1.next
    else:
        tail.next, l2 = l2, l2.next
    tail = tail.next`,
            pythonActiveLines: [1, 3, 4],
            nodes: [
              { id: "d", label: "dummy", next: "1", badge: "start", state: "dim" },
              { id: "1", label: "1", next: "?", badge: "tail (l1)", state: "match" },
              { id: "2", label: "2", next: "3", badge: "l2", state: "active" },
              { id: "4", label: "4", next: "null", badge: "next l1", state: "default" },
            ],
          },
          {
            tag: "STEP",
            title: "Splice Remaining Tail in O(1) Once One List Exhausts",
            explanation:
              "After attaching 1 -> 2 -> 3 -> 4, l1 becomes null while l2 still has 5 -> null. One assignment `tail.next = l1 != null ? l1 : l2` links the entire remainder!",
            readoutLabel: "Remainder splice",
            readoutValue: "1 -> 2 -> 3 -> 4 -> 5",
            javaCode: `tail.next = (l1 != null) ? l1 : l2;
return dummy.next;`,
            javaActiveLines: [1, 2],
            pythonCode: `tail.next = l1 or l2
return dummy.next`,
            pythonActiveLines: [1, 2],
            nodes: [
              { id: "1", label: "1", next: "2", state: "match" },
              { id: "2", label: "2", next: "3", state: "match" },
              { id: "3", label: "3", next: "4", state: "match" },
              { id: "4", label: "4", next: "5", state: "match" },
              { id: "5", label: "5", next: "null", badge: "spliced", state: "active" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Don't Copy Values into New Nodes When Splice Is Free",
            explanation:
              "Allocating `new Node(l1.val)` wastes O(n + m) heap memory. Relinking existing nodes runs in O(n + m) time and O(1) extra space.",
            readoutLabel: "Extra space",
            readoutValue: "O(1) space via node relinking",
            javaCode: `// Reuse existing nodes (O(1) space):
tail.next = l1; // NOT new Node(l1.val)`,
            javaActiveLines: [2],
            pythonCode: `# Reuse existing nodes (O(1) space):
tail.next = l1  # NOT Node(l1.val)`,
            pythonActiveLines: [2],
            nodes: [
              { id: "1", label: "1", next: "2", badge: "reused", state: "match" },
              { id: "2", label: "2", next: "3", badge: "reused", state: "match" },
              { id: "5", label: "5", next: "null", badge: "reused", state: "match" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-lru-cache",
        moduleNumber: 3,
        title: "LRU Cache",
        visualMode: "linked_nodes",
        pythonRunnable: `from collections import OrderedDict

class LRUCache:
    def __init__(self, cap: int):
        self.cap = cap
        self.cache = OrderedDict()

    def get(self, k: int) -> int:
        if k not in self.cache:
            return -1
        self.cache.move_to_end(k)
        return self.cache[k]

    def put(self, k: int, v: int) -> None:
        if k in self.cache:
            self.cache.move_to_end(k)
        self.cache[k] = v
        if len(self.cache) > self.cap:
            evicted = self.cache.popitem(last=False)
            print("Evicted LRU:", evicted)

lru = LRUCache(2)
lru.put(1, 100); lru.put(2, 200)
print("get(1):", lru.get(1))
lru.put(3, 300)
print("Keys LRU -> MRU order:", list(lru.cache.keys()))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Combine HashMap (O(1) Lookup) + Doubly Linked List (O(1) Recency)",
            explanation:
              "A HashMap alone cannot tell which key was used longest ago. A Doubly Linked List alone takes O(n) to find a key. Pairing HashMap<key, Node> with a DLL gives O(1) get and put!",
            readoutLabel: "Capacity 2",
            readoutValue: "MRU: [2] -> LRU: [1]",
            javaCode: `Map<Integer, Node> map = new HashMap<>();
// Doubly linked list: head (MRU) <-> ... <-> tail (LRU)
int get(int key) {
  if (!map.containsKey(key)) return -1;
  Node node = map.get(key);
  moveToFront(node);
  return node.val;
}`,
            javaActiveLines: [1, 5, 6],
            pythonCode: `cache = {}  # key -> DLL Node (or OrderedDict)
def get(key: int) -> int:
    if key not in cache:
        return -1
    node = cache[key]
    move_to_front(node)
    return node.val`,
            pythonActiveLines: [1, 5, 6],
            nodes: [
              { id: "k2", label: "2:200", next: "k1", badge: "MRU", state: "active" },
              { id: "k1", label: "1:100", next: "null", badge: "LRU", state: "default" },
            ],
          },
          {
            tag: "STEP",
            title: "Touch Moves Key 1 to MRU; Inserting Key 3 Evicts Key 2",
            explanation:
              "Calling get(1) unlinks node 1 in O(1) and inserts it right after head (MRU). Now key 2 becomes LRU—so putting (3, 300) evicts key 2 from the tail!",
            readoutLabel: "Evicted key",
            readoutValue: "Key 2 evicted; active: [3, 1]",
            javaCode: `void put(int key, int val) {
  if (map.containsKey(key)) remove(map.get(key));
  Node node = new Node(key, val);
  insertFront(node); map.put(key, node);
  if (map.size() > cap) {
    Node lru = tail.prev;
    remove(lru); map.remove(lru.key);
  }
}`,
            javaActiveLines: [6, 7],
            pythonCode: `def put(key: int, val: int) -> None:
    if key in cache: remove(cache[key])
    node = Node(key, val)
    insert_front(node); cache[key] = node
    if len(cache) > cap:
        lru = tail.prev
        remove(lru); del cache[lru.key]`,
            pythonActiveLines: [6, 7],
            nodes: [
              { id: "k3", label: "3:300", next: "k1", badge: "MRU", state: "match" },
              { id: "k1", label: "1:100", next: "null", badge: "LRU", state: "active" },
              { id: "k2", label: "2:200 (evicted)", badge: "DROPPED", state: "dim" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Node Must Store `key` So Eviction Deletes From Map in O(1)",
            explanation:
              "When evicting tail.prev, you have the DLL node—not its map key. Store both `key` and `val` inside each DLL node so `map.remove(lru.key)` takes O(1).",
            readoutLabel: "Node payload",
            readoutValue: "Node(key, val) enables map.remove(lru.key)",
            javaCode: `class Node { int key, val; Node prev, next; }
// Deleting from map requires lru.key!
map.remove(lru.key);`,
            javaActiveLines: [1, 3],
            pythonCode: `class Node:
    def __init__(self, key: int, val: int):
        self.key, self.val = key, val`,
            pythonActiveLines: [3],
            nodes: [
              { id: "n3", label: "k=3, v=300", next: "k1", badge: "key stored!", state: "match" },
              { id: "n1", label: "k=1, v=100", next: "null", badge: "key stored!", state: "default" },
            ],
          },
        ],
      },
    ],
  },

  {
    moduleNumber: 4,
    title: "04. Stacks & Queues",
    lessons: [
      {
        kind: "algo",
        id: "algo-stacks",
        moduleNumber: 4,
        title: "Stacks",
        visualMode: "stack_queue_heap",
        pythonRunnable: `stack = []
for page in ["home", "orders", "invoice"]:
    stack.append(page)
print("Stack after pushes:", stack)
print("Back button pops:", stack.pop())
print("Current top:", stack[-1])`,
        steps: [
          {
            tag: "CONCEPT",
            title: "LIFO: Last In, First Out",
            explanation:
              "A stack works like a pile of browser pages or plates: pushing places an item on top, and popping removes the most recently pushed item—both in O(1).",
            readoutLabel: "Stack top",
            readoutValue: "TOP = 'invoice' (size 3)",
            javaCode: `Deque<String> stack = new ArrayDeque<>();
stack.push("home");
stack.push("orders");
stack.push("invoice"); // top is "invoice"`,
            javaActiveLines: [1, 4],
            pythonCode: `stack = []
stack.append("home")
stack.append("orders")
stack.append("invoice")  # top is "invoice"`,
            pythonActiveLines: [1, 4],
            nodes: [
              { id: "s1", label: "home", badge: "bottom", state: "default" },
              { id: "s2", label: "orders", state: "default" },
              { id: "s3", label: "invoice", badge: "TOP", state: "active" },
            ],
          },
          {
            tag: "STEP",
            title: "Pop & Peek Read Only the Top Element",
            explanation:
              "Calling pop() removes and returns 'invoice' in O(1), leaving 'orders' as the new top without touching earlier elements.",
            readoutLabel: "After pop()",
            readoutValue: "Popped 'invoice' -> TOP = 'orders'",
            javaCode: `String left = stack.pop();   // "invoice"
String cur = stack.peek();   // "orders"`,
            javaActiveLines: [1, 2],
            pythonCode: `left = stack.pop()   # "invoice"
cur = stack[-1]      # "orders"`,
            pythonActiveLines: [1, 2],
            nodes: [
              { id: "s1", label: "home", badge: "bottom", state: "default" },
              { id: "s2", label: "orders", badge: "TOP", state: "match" },
              { id: "s3", label: "invoice", badge: "POPPED", state: "dim" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Avoid Legacy `java.util.Stack` & Check Empty Before Pop",
            explanation:
              "In Java, legacy Stack<T> synchronizes every operation and extends Vector. Always use ArrayDeque<T> instead, and check isEmpty() before popping.",
            readoutLabel: "Empty pop trap",
            readoutValue: "Popping empty stack throws exception",
            javaCode: `// Prefer ArrayDeque over legacy Stack!
Deque<Integer> st = new ArrayDeque<>();
if (!st.isEmpty()) st.pop();`,
            javaActiveLines: [2, 3],
            pythonCode: `if stack:
    top = stack.pop()  # guarded against IndexError`,
            pythonActiveLines: [1, 2],
            nodes: [
              { id: "e", label: "<empty>", badge: "check isEmpty()", state: "active" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-balanced-brackets",
        moduleNumber: 4,
        title: "Balanced Brackets",
        visualMode: "stack_queue_heap",
        pythonRunnable: `def is_balanced(s: str) -> bool:
    pairs = {")": "(", "]": "[", "}": "{"}
    st = []
    for ch in s:
        if ch in "([{":
            st.append(ch)
        elif ch in pairs:
            if not st or st.pop() != pairs[ch]:
                return False
    return len(st) == 0

for sample in ["{[()]}", "{[(])}", "(("]:
    print(f"{sample:<8} -> {is_balanced(sample)}")`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Push Every Opening Bracket Onto the Stack",
            explanation:
              "Scanning '{[()]}', each opening symbol ('{', '[', '(') expects its partner later in reverse order—a perfect match for a LIFO stack.",
            readoutLabel: "On '('",
            readoutValue: "Stack = ['{', '[', '(']",
            javaCode: `Deque<Character> st = new ArrayDeque<>();
for (char ch : s.toCharArray()) {
  if (ch == '(' || ch == '[' || ch == '{') st.push(ch);
}`,
            javaActiveLines: [2, 3],
            pythonCode: `st = []
for ch in s:
    if ch in "([{":
        st.append(ch)`,
            pythonActiveLines: [3, 4],
            nodes: [
              { id: "b1", label: "{", state: "default" },
              { id: "b2", label: "[", state: "default" },
              { id: "b3", label: "(", badge: "TOP", state: "active" },
            ],
          },
          {
            tag: "STEP",
            title: "Each Closing Bracket Must Match the Current Top",
            explanation:
              "Seeing ')' pops '(' and verifies they pair up. Next ']' pops '[' and '}' pops '{'. When the loop ends, the stack is empty -> balanced!",
            readoutLabel: "Match check",
            readoutValue: "')' popped '(' -> stack empty at end",
            javaCode: `Map<Character, Character> pair = Map.of(')', '(', ']', '[', '}', '{');
if (st.isEmpty() || st.pop() != pair.get(ch)) return false;`,
            javaActiveLines: [2],
            pythonCode: `pairs = {")": "(", "]": "[", "}": "{"}
if not st or st.pop() != pairs[ch]:
    return False`,
            pythonActiveLines: [2, 3],
            nodes: [
              { id: "b1", label: "{ == }", badge: "matched", state: "match" },
              { id: "b2", label: "[ == ]", badge: "matched", state: "match" },
              { id: "b3", label: "( == )", badge: "matched", state: "match" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Unclosed Openers Like `( (` Leave a Non-Empty Stack",
            explanation:
              "If input is '((', the loop finishes without ever seeing a mismatch! Returning true blindly fails—you must return `st.isEmpty()`.",
            readoutLabel: "Final check",
            readoutValue: "Must verify stack.isEmpty() == true",
            javaCode: `return st.isEmpty(); // NOT return true!`,
            javaActiveLines: [1],
            pythonCode: `return len(st) == 0  # NOT return True!`,
            pythonActiveLines: [1],
            nodes: [
              { id: "u1", label: "(", state: "dim" },
              { id: "u2", label: "(", badge: "UNCLOSED!", state: "active" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-queues",
        moduleNumber: 4,
        title: "Queues",
        visualMode: "stack_queue_heap",
        pythonRunnable: `from collections import deque

q = deque(["job1", "job2", "job3"])
print("Serve front:", q.popleft())
q.append("job4")
print("Remaining queue:", list(q))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "FIFO: First In, First Out",
            explanation:
              "A queue serves items in arrival order: new items enqueue at the REAR and exit from the FRONT. Essential for BFS and print/task job queues.",
            readoutLabel: "Queue state",
            readoutValue: "FRONT = job1 | REAR = job3",
            javaCode: `Queue<String> q = new ArrayDeque<>();
q.offer("job1");
q.offer("job2");
q.offer("job3");`,
            javaActiveLines: [1, 2, 4],
            pythonCode: `from collections import deque
q = deque(["job1", "job2", "job3"])`,
            pythonActiveLines: [1, 2],
            nodes: [
              { id: "q1", label: "job1", badge: "FRONT", state: "active" },
              { id: "q2", label: "job2", state: "default" },
              { id: "q3", label: "job3", badge: "REAR", state: "default" },
            ],
          },
          {
            tag: "STEP",
            title: "Dequeue Front & Enqueue Rear Both Run in O(1)",
            explanation:
              "Calling poll() / popleft() removes 'job1' in O(1) without shifting 'job2' or 'job3', and adding 'job4' appends directly at the rear.",
            readoutLabel: "Served item",
            readoutValue: "Popped job1 -> FRONT=job2, REAR=job4",
            javaCode: `String served = q.poll(); // "job1" in O(1)
q.offer("job4");          // enqueue at rear`,
            javaActiveLines: [1, 2],
            pythonCode: `served = q.popleft()  # "job1" in O(1)
q.append("job4")      # enqueue at rear`,
            pythonActiveLines: [1, 2],
            nodes: [
              { id: "q1", label: "job1", badge: "SERVED", state: "dim" },
              { id: "q2", label: "job2", badge: "FRONT", state: "match" },
              { id: "q3", label: "job3", state: "default" },
              { id: "q4", label: "job4", badge: "REAR", state: "active" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Using Python `list.pop(0)` Makes Dequeue O(n)!",
            explanation:
              "A plain Python list shifts every remaining item when you call pop(0), turning an O(n) BFS into O(n²). Always use `collections.deque` (`popleft()`).",
            readoutLabel: "Performance trap",
            readoutValue: "deque.popleft() = O(1) vs list.pop(0) = O(n)",
            javaCode: `// Prefer ArrayDeque over LinkedList for lower memory overhead:
Queue<Integer> q = new ArrayDeque<>();`,
            javaActiveLines: [2],
            pythonCode: `# TRAP: q.pop(0) on list is O(n)!
# FIX:
q = deque(); q.popleft()  # O(1)`,
            pythonActiveLines: [3],
            nodes: [
              { id: "dq", label: "deque.popleft()", badge: "O(1)", state: "match" },
              { id: "lst", label: "list.pop(0)", badge: "O(n) SLOW!", state: "dim" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-circular-buffer",
        moduleNumber: 4,
        title: "Circular Buffer",
        visualMode: "stack_queue_heap",
        pythonRunnable: `class CircularQueue:
    def __init__(self, cap: int):
        self.buf = [None] * cap
        self.head = self.size = 0
        self.cap = cap

    def enqueue(self, val: int) -> bool:
        if self.size == self.cap:
            return False
        tail = (self.head + self.size) % self.cap
        self.buf[tail] = val
        self.size += 1
        return True

    def dequeue(self):
        if self.size == 0:
            return None
        val = self.buf[self.head]
        self.head = (self.head + 1) % self.cap
        self.size -= 1
        return val

cq = CircularQueue(3)
cq.enqueue(10); cq.enqueue(20); cq.enqueue(30)
print("Dequeue:", cq.dequeue(), "| enqueue 40:", cq.enqueue(40), "| buf:", cq.buf)`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Wrap Array Indices Around With Modulo `% capacity`",
            explanation:
              "A circular ring buffer fixes a fixed-size array so freeing front slots lets new writes wrap back to index 0 without ever allocating or shifting memory.",
            readoutLabel: "Capacity 4",
            readoutValue: "head=0, size=3 -> tail=(0+3)%4=3",
            javaCode: `int[] buf = new int[cap];
int head = 0, size = 0;
boolean enqueue(int x) {
  if (size == cap) return false;
  buf[(head + size) % cap] = x;
  size++; return true;
}`,
            javaActiveLines: [4, 5],
            pythonCode: `tail = (self.head + self.size) % self.cap
self.buf[tail] = val
self.size += 1`,
            pythonActiveLines: [1, 2],
            nodes: [
              { id: "c0", label: "idx0: 10", badge: "HEAD", state: "active" },
              { id: "c1", label: "idx1: 20", state: "default" },
              { id: "c2", label: "idx2: 30", state: "default" },
              { id: "c3", label: "idx3: _", badge: "NEXT TAIL", state: "dim" },
            ],
          },
          {
            tag: "STEP",
            title: "Dequeue Frees Slot 0; Next Enqueue Wraps to Slot 0",
            explanation:
              "After dequeuing index 0 (head advances to 1) and filling index 3, adding 50 computes (1 + 3) % 4 = 0, cleanly reusing index 0!",
            readoutLabel: "Wrap write",
            readoutValue: "head=1, tail=(1+3)%4 = 0 -> writes 50",
            javaCode: `int dequeue() {
  int val = buf[head];
  head = (head + 1) % cap;
  size--; return val;
}`,
            javaActiveLines: [2, 3],
            pythonCode: `val = self.buf[self.head]
self.head = (self.head + 1) % self.cap
self.size -= 1`,
            pythonActiveLines: [2, 3],
            nodes: [
              { id: "c0", label: "idx0: 50", badge: "WRAPPED TAIL", state: "match" },
              { id: "c1", label: "idx1: 20", badge: "HEAD", state: "active" },
              { id: "c2", label: "idx2: 30", state: "default" },
              { id: "c3", label: "idx3: 40", state: "default" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Track `size` Explicitly So Full & Empty Never Ambiguate",
            explanation:
              "If you only track head and tail pointers, `head == tail` happens both when the buffer is completely empty AND when it is completely full. Tracking `size` avoids all ambiguity.",
            readoutLabel: "Full vs Empty",
            readoutValue: "size == 0 (empty) | size == cap (full)",
            javaCode: `boolean isEmpty() { return size == 0; }
boolean isFull()  { return size == cap; }`,
            javaActiveLines: [1, 2],
            pythonCode: `def is_empty(self): return self.size == 0
def is_full(self):  return self.size == self.cap`,
            pythonActiveLines: [1, 2],
            nodes: [
              { id: "s", label: "size == cap", badge: "FULL", state: "active" },
              { id: "e", label: "size == 0", badge: "EMPTY", state: "default" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-deques",
        moduleNumber: 4,
        title: "Deques",
        visualMode: "stack_queue_heap",
        pythonRunnable: `from collections import deque

dq = deque([20, 30])
dq.appendleft(10)
dq.append(40)
print("Both ends pushed:", list(dq))
print("Popped left:", dq.popleft(), "| Popped right:", dq.pop())
print("Remaining:", list(dq))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Double-Ended Queue Supports O(1) Push & Pop on Both Ends",
            explanation:
              "A deque combines stack and queue capabilities: insert or remove at either LEFT (front) or RIGHT (back) in O(1) time.",
            readoutLabel: "Deque contents",
            readoutValue: "[10, 20, 30, 40]",
            javaCode: `Deque<Integer> dq = new ArrayDeque<>();
dq.addFirst(10); // push left
dq.addLast(40);  // push right`,
            javaActiveLines: [1, 2, 3],
            pythonCode: `from collections import deque
dq = deque([20, 30])
dq.appendleft(10)  # push left
dq.append(40)      # push right`,
            pythonActiveLines: [2, 3, 4],
            nodes: [
              { id: "d1", label: "10", badge: "LEFT", state: "match" },
              { id: "d2", label: "20", state: "default" },
              { id: "d3", label: "30", state: "default" },
              { id: "d4", label: "40", badge: "RIGHT", state: "active" },
            ],
          },
          {
            tag: "STEP",
            title: "Palindrome Check or 0-1 BFS Uses Both Ends Naturally",
            explanation:
              "Each popleft()/pop() step is O(1); full check is O(n) time (O(n) space if copied into a deque). In 0-1 BFS, 0-weight edges push to front while 1-weight edges push to back.",
            readoutLabel: "After popping ends",
            readoutValue: "10 == 40? -> middle [20, 30] remains",
            javaCode: `int left = dq.pollFirst();
int right = dq.pollLast();`,
            javaActiveLines: [1, 2],
            pythonCode: `left = dq.popleft()
right = dq.pop()`,
            pythonActiveLines: [1, 2],
            nodes: [
              { id: "d1", label: "10 (popped)", badge: "LEFT OUT", state: "dim" },
              { id: "d2", label: "20", badge: "LEFT", state: "active" },
              { id: "d3", label: "30", badge: "RIGHT", state: "active" },
              { id: "d4", label: "40 (popped)", badge: "RIGHT OUT", state: "dim" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Deque Random Access `dq[k]` Is O(n), Not O(1)",
            explanation:
              "Python's deque is implemented as a doubly-linked list of fixed blocks, and Java's ArrayDeque doesn't even expose `.get(i)`. Use deque only for end operations.",
            readoutLabel: "Access rule",
            readoutValue: "Ends: O(1) | Middle index lookup: O(n) / unsupported",
            javaCode: `// ArrayDeque forbids null elements and random .get(i)!
dq.peekFirst(); // O(1)
dq.peekLast();  // O(1)`,
            javaActiveLines: [1, 2, 3],
            pythonCode: `# Ends are O(1), middle indexing dq[len(dq)//2] is O(n)!
front, back = dq[0], dq[-1]  # O(1)`,
            pythonActiveLines: [2],
            nodes: [
              { id: "ends", label: "dq[0] / dq[-1]", badge: "O(1)", state: "match" },
              { id: "mid", label: "dq[k]", badge: "O(n) avoid", state: "dim" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-monotonic-stack",
        moduleNumber: 4,
        title: "Ordered Stack (Monotonic Stack)",
        visualMode: "stack_queue_heap",
        pythonRunnable: `def next_greater(nums: list[int]) -> list[int]:
    ans = [-1] * len(nums)
    st = []  # stores indices with decreasing values
    for i, x in enumerate(nums):
        while st and nums[st[-1]] < x:
            idx = st.pop()
            ans[idx] = x
        st.append(i)
    return ans

print("Next greater:", next_greater([2, 1, 5, 3, 6]))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Keep Stack Values Non-Increasing Waiting for a Larger Element",
            explanation:
              "For 'Next Greater Element' on [2, 1, 5, 3, 6], push indices 0 (val 2) and 1 (val 1). Neither has seen a taller element yet.",
            readoutLabel: "Waiting stack",
            readoutValue: "indices [0(val=2), 1(val=1)]",
            javaCode: `Deque<Integer> st = new ArrayDeque<>();
for (int i = 0; i < nums.length; i++) {
  while (!st.isEmpty() && nums[st.peek()] < nums[i]) {
    ans[st.pop()] = nums[i];
  }
  st.push(i);
}`,
            javaActiveLines: [1, 6],
            pythonCode: `st = []
for i, x in enumerate(nums):
    while st and nums[st[-1]] < x:
        ans[st.pop()] = x
    st.append(i)`,
            pythonActiveLines: [1, 5],
            nodes: [
              { id: "m0", label: "idx0: val=2", state: "default" },
              { id: "m1", label: "idx1: val=1", badge: "TOP", state: "active" },
            ],
          },
          {
            tag: "STEP",
            title: "When 5 Arrives, Pop Everything Smaller and Record 5 as Their Answer",
            explanation:
              "At i = 2 (val = 5), 5 > 1 pops idx 1 (ans[1] = 5), then 5 > 2 pops idx 0 (ans[0] = 5). Each index is pushed once and popped at most once -> O(n) total!",
            readoutLabel: "Answers filled",
            readoutValue: "ans[1]=5, ans[0]=5 | push idx2(5)",
            javaCode: `while (!st.isEmpty() && nums[st.peek()] < nums[i]) {
  ans[st.pop()] = nums[i]; // resolves 1 and 2 with 5!
}
st.push(i);`,
            javaActiveLines: [1, 2],
            pythonCode: `while st and nums[st[-1]] < x:
    ans[st.pop()] = x  # resolves 1 and 2 with 5!
st.append(i)`,
            pythonActiveLines: [1, 2],
            nodes: [
              { id: "m0", label: "idx0: 2 -> ans=5", badge: "POPPED", state: "dim" },
              { id: "m1", label: "idx1: 1 -> ans=5", badge: "POPPED", state: "dim" },
              { id: "m2", label: "idx2: val=5", badge: "TOP", state: "match" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Store Indexes (Not Just Values) When Distance Matters",
            explanation:
              "Problems like Daily Temperatures ask 'how many days until warmer?' Storing index positions inside the ordered stack gives you BOTH the temperature nums[i] and the gap (i - prevIdx).",
            readoutLabel: "Stack payload",
            readoutValue: "Store index i -> gives nums[i] AND distance",
            javaCode: `// Store index i, NOT nums[i]!
int prevIdx = st.pop();
daysToWait[prevIdx] = i - prevIdx;`,
            javaActiveLines: [2, 3],
            pythonCode: `# Store index i, NOT x!
prev_idx = st.pop()
wait[prev_idx] = i - prev_idx`,
            pythonActiveLines: [2, 3],
            nodes: [
              { id: "idx", label: "index i=2", badge: "gives val & span", state: "match" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-monotonic-queue",
        moduleNumber: 4,
        title: "Sliding Max Queue (Monotonic Queue)",
        visualMode: "stack_queue_heap",
        pythonRunnable: `from collections import deque

def sliding_max(nums: list[int], k: int) -> list[int]:
    dq, out = deque(), []
    for i, x in enumerate(nums):
        if dq and dq[0] <= i - k:
            dq.popleft()
        while dq and nums[dq[-1]] <= x:
            dq.pop()
        dq.append(i)
        if i >= k - 1:
            out.append(nums[dq[0]])
    return out

print("Sliding window max (k=3):", sliding_max([1, 3, -1, -3, 5, 3, 6], 3))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Keep Decreasing Candidates in a Deque for O(n) Sliding Window Max",
            explanation:
              "Why keep a smaller older number if a newer larger number just entered the window? Drop smaller values from the back so dq[0] always holds the window maximum.",
            readoutLabel: "Window [1, 3, -1]",
            readoutValue: "dq = [idx1(3), idx2(-1)] -> max = 3",
            javaCode: `Deque<Integer> dq = new ArrayDeque<>();
for (int i = 0; i < nums.length; i++) {
  if (!dq.isEmpty() && dq.peekFirst() <= i - k) dq.pollFirst();
  while (!dq.isEmpty() && nums[dq.peekLast()] <= nums[i]) dq.pollLast();
  dq.offerLast(i);
}`,
            javaActiveLines: [3, 4, 5],
            pythonCode: `dq = deque()
for i, x in enumerate(nums):
    if dq and dq[0] <= i - k:
        dq.popleft()
    while dq and nums[dq[-1]] <= x:
        dq.pop()
    dq.append(i)`,
            pythonActiveLines: [3, 5, 7],
            nodes: [
              { id: "w1", label: "idx1: 3", badge: "MAX (FRONT)", state: "match" },
              { id: "w2", label: "idx2: -1", badge: "BACKUP", state: "default" },
            ],
          },
          {
            tag: "STEP",
            title: "Evict Out-of-Window Front & Wipe Smaller Elements From Back",
            explanation:
              "When index 4 (val = 5) enters window [2, 3, 4], expired front indices `<= i - k` leave from front, and `-1, -3` pop from back. Now `dq[0] = idx4(5)`!",
            readoutLabel: "New window max",
            readoutValue: "5 wipes back -> dq = [idx4(5)]",
            javaCode: `if (i >= k - 1) ans[i - k + 1] = nums[dq.peekFirst()];`,
            javaActiveLines: [1],
            pythonCode: `if i >= k - 1:
    out.append(nums[dq[0]])`,
            pythonActiveLines: [1, 2],
            nodes: [
              { id: "w1", label: "idx1: 3 (expired)", badge: "POP FRONT", state: "dim" },
              { id: "w4", label: "idx4: 5", badge: "MAX (FRONT)", state: "match" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Two Different Pops Serve Two Different Roles",
            explanation:
              "Always evict stale indices from the FRONT (`popleft()` when `dq[0] <= i - k`) and evict dominated values from the BACK (`pop()` while `nums[dq[-1]] <= x`). Mixing them breaks the window!",
            readoutLabel: "Invariant",
            readoutValue: "Front = oldest max | Back = newest",
            javaCode: `// Front: check index expiry <= i - k
// Back:  pop smaller values nums[dq.peekLast()] <= nums[i]`,
            javaActiveLines: [1, 2],
            pythonCode: `# Front: popleft() when dq[0] <= i - k
# Back:  pop() while nums[dq[-1]] <= x`,
            pythonActiveLines: [1, 2],
            nodes: [
              { id: "f", label: "FRONT <= i-k", badge: "popleft()", state: "active" },
              { id: "b", label: "BACK <= nums[i]", badge: "pop()", state: "active" },
            ],
          },
        ],
      },
    ],
  },
];
