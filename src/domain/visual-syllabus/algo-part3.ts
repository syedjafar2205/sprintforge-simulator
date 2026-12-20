import type { AlgoVisualLesson, VisualModule } from "./types";

export const ALGO_MODULES_9_TO_14: VisualModule<AlgoVisualLesson>[] = [
  {
    moduleNumber: 9,
    title: "09. Sorting & Searching",
    lessons: [
      {
        kind: "algo",
        id: "algo-binary-search",
        moduleNumber: 9,
        title: "Binary Search",
        visualMode: "array_pointers",
        pythonRunnable: `def binary_search(nums: list[int], target: int) -> int:
    lo, hi = 0, len(nums) - 1
    while lo <= hi:
        mid = lo + (hi - lo) // 2
        if nums[mid] == target:
            return mid
        if nums[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1

arr = [2, 5, 8, 12, 16, 23, 38]
print("Index of 23:", binary_search(arr, 23))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Check the Middle Element and Discard Half the Array Each Step",
            explanation:
              "On sorted array [2, 5, 8, 12, 16, 23, 38], searching for 23 starts at `mid = 3` (`nums[3] = 12`). Since `12 < 23`, indices `[0..3]` cannot hold 23.",
            readoutLabel: "Step 1 probe",
            readoutValue: "lo=0, hi=6 -> mid=3 (12 < 23)",
            javaCode: `int lo = 0, hi = nums.length - 1;
while (lo <= hi) {
  int mid = lo + (hi - lo) / 2;
  if (nums[mid] == target) return mid;
  if (nums[mid] < target) lo = mid + 1;
  else hi = mid - 1;
}`,
            javaActiveLines: [1, 3, 5],
            pythonCode: `lo, hi = 0, len(nums) - 1
while lo <= hi:
    mid = lo + (hi - lo) // 2
    if nums[mid] == target: return mid
    if nums[mid] < target: lo = mid + 1
    else: hi = mid - 1`,
            pythonActiveLines: [1, 3, 5],
            windowBadge: "Range [0..6] | mid=3 (12 < 23)",
            cells: [
              { idx: 0, val: 2, pointer: "lo", state: "default" },
              { idx: 1, val: 5, state: "default" },
              { idx: 2, val: 8, state: "default" },
              { idx: 3, val: 12, pointer: "mid", state: "active" },
              { idx: 4, val: 16, state: "default" },
              { idx: 5, val: 23, state: "default" },
              { idx: 6, val: 38, pointer: "hi", state: "default" },
            ],
          },
          {
            tag: "NARROW",
            title: "Advance `lo = mid + 1` and Land Directly on Target 23",
            explanation:
              "Now `lo = 4, hi = 6`, so `mid = 5` (`nums[5] = 23 == target`). Found in just 2 checks instead of 6!",
            readoutLabel: "Match found",
            readoutValue: "lo=4, hi=6 -> mid=5 (23 == 23!)",
            javaCode: `if (nums[mid] == target) return mid; // returns 5`,
            javaActiveLines: [1],
            pythonCode: `if nums[mid] == target:
    return mid  # returns 5`,
            pythonActiveLines: [1, 2],
            windowBadge: "FOUND at idx 5 in 2 steps!",
            cells: [
              { idx: 0, val: 2, state: "dim" },
              { idx: 1, val: 5, state: "dim" },
              { idx: 2, val: 8, state: "dim" },
              { idx: 3, val: 12, state: "dim" },
              { idx: 4, val: 16, pointer: "lo", state: "default" },
              { idx: 5, val: 23, pointer: "mid!", state: "match" },
              { idx: 6, val: 38, pointer: "hi", state: "default" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: `(lo + hi) / 2` Overflows in Java & `lo < hi` Misses Single Elements",
            explanation:
              "In Java, `lo + hi` overflows 32-bit `int` when both exceed 1 billion! Always write `lo + (hi - lo) / 2`, and use `while (lo <= hi)` with `mid + 1` / `mid - 1`.",
            readoutLabel: "Safe formula",
            readoutValue: "mid = lo + (hi - lo) / 2 | loop lo <= hi",
            javaCode: `// SAFE against int overflow:
int mid = lo + (hi - lo) / 2;
// Loop condition: while (lo <= hi) when updating lo = mid + 1, hi = mid - 1`,
            javaActiveLines: [2],
            pythonCode: `# Must step past mid (+1 / -1) so [x] never loops forever:
while lo <= hi:
    mid = lo + (hi - lo) // 2`,
            pythonActiveLines: [2, 3],
            windowBadge: "Avoid (lo + hi)/2 overflow & infinite loops",
            cells: [
              { idx: 0, val: 23, pointer: "lo=hi=mid", state: "match" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-binary-search-on-the-answer",
        moduleNumber: 9,
        title: "Binary Search on the Answer",
        visualMode: "array_pointers",
        pythonRunnable: `def can_ship(weights: list[int], days: int, cap: int) -> bool:
    used, cur = 1, 0
    for w in weights:
        if cur + w > cap:
            used += 1
            cur = 0
        cur += w
    return used <= days

def min_capacity(weights: list[int], days: int) -> int:
    lo, hi = max(weights), sum(weights)
    while lo < hi:
        mid = (lo + hi) // 2
        if can_ship(weights, days, mid):
            hi = mid
        else:
            lo = mid + 1
    return lo

print("Min ship capacity in 3 days:", min_capacity([3, 2, 2, 4, 1, 4], 3))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Binary Search Over the Answer Range [No, No, Yes, Yes]",
            explanation:
              "Need the smallest truck size that finishes in 3 days? If size 10 works, then 11, 12, 13 all work too! Use binary search between min and max possible weights to find the very first 'Yes'.",
            readoutLabel: "Candidate range",
            readoutValue: "lo=4, hi=16 -> test mid=10 -> feasible!",
            javaCode: `int lo = maxWeight, hi = totalWeight;
while (lo < hi) {
  int mid = lo + (hi - lo) / 2;
  if (canShip(weights, days, mid)) hi = mid;
  else lo = mid + 1;
}
return lo;`,
            javaActiveLines: [2, 4, 5],
            pythonCode: `lo, hi = max(weights), sum(weights)
while lo < hi:
    mid = (lo + hi) // 2
    if can_ship(weights, days, mid):
        hi = mid
    else:
        lo = mid + 1`,
            pythonActiveLines: [2, 4, 5],
            windowBadge: "First True in [F, F, T, T, T]",
            cells: [
              { idx: 4, val: "4:F", pointer: "lo", state: "dim" },
              { idx: 5, val: "5:F", state: "dim" },
              { idx: 6, val: "6:T", state: "active" },
              { idx: 7, val: "7:T", state: "active" },
              { idx: 10, val: "10:T", pointer: "mid=10", state: "match" },
              { idx: 16, val: "16:T", pointer: "hi", state: "default" },
            ],
          },
          {
            tag: "NARROW",
            title: "Keep `hi = mid` on `True` Because `mid` Might Be the Minimum!",
            explanation:
              "Unlike target lookup, when `canShip(6)` is true we CANNOT throw `6` away—so set `hi = mid` (not `mid - 1`), and converge when `lo == hi == 6`.",
            readoutLabel: "Converged answer",
            readoutValue: "lo == hi == 6 (minimum feasible capacity)",
            javaCode: `if (canShip(weights, days, mid)) {
  hi = mid; // keep mid as valid candidate!
} else {
  lo = mid + 1; // mid failed, must go strictly higher
}`,
            javaActiveLines: [2, 4],
            pythonCode: `if can_ship(weights, days, mid):
    hi = mid      # keep mid!
else:
    lo = mid + 1  # discard mid!`,
            pythonActiveLines: [2, 4],
            windowBadge: "Converged lo == hi == 6!",
            cells: [
              { idx: 4, val: "4:F", state: "dim" },
              { idx: 5, val: "5:F", state: "dim" },
              { idx: 6, val: "6:T", pointer: "lo=hi", state: "match" },
              { idx: 7, val: "7:T", state: "dim" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Lower Bound `lo` Must Be `max(weights)`, Not `0`",
            explanation:
              "A ship with capacity smaller than the heaviest single package can never load it! Also, with `lo < hi` and `hi = mid`, always floor `mid = (lo + hi) // 2` (when searching LAST true, ceil `mid = (lo + hi + 1) // 2`).",
            readoutLabel: "Mid rounding",
            readoutValue: "hi=mid -> floor mid | lo=mid -> ceil (lo+hi+1)//2",
            javaCode: `// First True template: lo < hi, floor mid, hi = mid, lo = mid + 1
// Last True template:  lo < hi, ceil lo + (hi - lo + 1) / 2, lo = mid, hi = mid - 1`,
            javaActiveLines: [1, 2],
            pythonCode: `# First True: mid = (lo + hi) // 2, hi = mid, lo = mid + 1
# Last True:  mid = (lo + hi + 1) // 2, lo = mid, hi = mid - 1`,
            pythonActiveLines: [1, 2],
            windowBadge: "Match mid rounding to hi=mid vs lo=mid",
            cells: [
              { idx: 0, val: "First T", pointer: "floor", state: "match" },
              { idx: 1, val: "Last T", pointer: "ceil+1", state: "active" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-simple-sorts",
        moduleNumber: 9,
        title: "Simple Sorts",
        visualMode: "array_pointers",
        pythonRunnable: `def insertion_sort(nums: list[int]) -> list[int]:
    a = nums[:]
    for i in range(1, len(a)):
        key = a[i]
        j = i - 1
        while j >= 0 and a[j] > key:
            a[j + 1] = a[j]
            j -= 1
        a[j + 1] = key
    return a

print("Insertion sorted:", insertion_sort([5, 2, 4, 6, 1, 3]))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Insertion Sort Inserts Each New Card Into a Sorted Left Prefix",
            explanation:
              "Like sorting playing cards in your hand: elements `[0..i-1]` are already sorted. Take `key = nums[i]`, shift larger sorted items right, and drop `key` into place.",
            readoutLabel: "Insert key=2",
            readoutValue: "Sorted [5] -> shift 5 right -> [2, 5]",
            javaCode: `for (int i = 1; i < a.length; i++) {
  int key = a[i], j = i - 1;
  while (j >= 0 && a[j] > key) {
    a[j + 1] = a[j];
    j--;
  }
  a[j + 1] = key;
}`,
            javaActiveLines: [2, 3, 4, 7],
            pythonCode: `for i in range(1, len(a)):
    key, j = a[i], i - 1
    while j >= 0 and a[j] > key:
        a[j + 1] = a[j]
        j -= 1
    a[j + 1] = key`,
            pythonActiveLines: [2, 3, 4, 6],
            windowBadge: "Sorted prefix [2, 4, 5] | key=1",
            cells: [
              { idx: 0, val: 2, state: "match" },
              { idx: 1, val: 4, state: "match" },
              { idx: 2, val: 5, state: "match" },
              { idx: 3, val: 6, state: "default" },
              { idx: 4, val: 1, pointer: "key", state: "active" },
              { idx: 5, val: 3, state: "default" },
            ],
          },
          {
            tag: "STEP",
            title: "Nearly-Sorted Arrays Finish in Linear O(n) Time!",
            explanation:
              "Selection sort always scans O(n²), and Bubble sort wastes swaps. Insertion sort breaks out of its inner `while` immediately on nearly-sorted inputs, making it super fast on small/nearly-sorted subarrays (used inside Java & Python TimSort!).",
            readoutLabel: "Sorted result",
            readoutValue: "[1, 2, 3, 4, 5, 6]",
            javaCode: `// Nearly sorted: inner while runs ~0-1 times -> O(n)!
// Random/reversed: O(n^2) shifts`,
            javaActiveLines: [1, 2],
            pythonCode: `# Nearly sorted: inner while exits immediately -> O(n)!
# Timsort uses Insertion Sort for runs <= 32-64 items`,
            pythonActiveLines: [1, 2],
            windowBadge: "Sorted [1, 2, 3, 4, 5, 6]!",
            cells: [
              { idx: 0, val: 1, state: "match" },
              { idx: 1, val: 2, state: "match" },
              { idx: 2, val: 3, state: "match" },
              { idx: 3, val: 4, state: "match" },
              { idx: 4, val: 5, state: "match" },
              { idx: 5, val: 6, state: "match" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Reverse-Sorted Arrays Trigger O(n²) Worst Case & Strict `>` Keeps Stability",
            explanation:
              "Using `a[j] >= key` shifts equal elements unnecessarily and breaks stability! Keep `a[j] > key` so equal items preserve original order.",
            readoutLabel: "Stability guard",
            readoutValue: "Use strict > (not >=) to preserve equal-key order",
            javaCode: `while (j >= 0 && a[j] > key) { // strict > preserves stability!
  a[j + 1] = a[j]; j--;
}`,
            javaActiveLines: [1],
            pythonCode: `while j >= 0 and a[j] > key:  # strict > preserves stability!
    a[j + 1] = a[j]; j -= 1`,
            pythonActiveLines: [1],
            windowBadge: "Strict > maintains stability",
            cells: [
              { idx: 0, val: "3a", state: "match" },
              { idx: 1, val: "3b", pointer: "stays after 3a", state: "match" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-merge-sort",
        moduleNumber: 9,
        title: "Merge Sort",
        visualMode: "array_pointers",
        pythonRunnable: `def merge_sort(nums: list[int]) -> list[int]:
    if len(nums) <= 1:
        return nums
    mid = len(nums) // 2
    left = merge_sort(nums[:mid])
    right = merge_sort(nums[mid:])
    res, i, j = [], 0, 0
    while i < len(left) and j < len(right):
        if left[i] <= right[j]:
            res.append(left[i]); i += 1
        else:
            res.append(right[j]); j += 1
    return res + left[i:] + right[j:]

print("Merge sorted:", merge_sort([38, 27, 43, 3, 9, 82, 10]))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Split Recursively to Size-1 Sorted Runs",
            explanation:
              "Every single-element array is already sorted! Merge Sort splits the array in half `log2(n)` times until reaching trivial size-1 pieces.",
            readoutLabel: "Recursion depth",
            readoutValue: "log2(n) split levels",
            javaCode: `void sort(int[] a, int lo, int hi) {
  if (lo >= hi) return;
  int mid = lo + (hi - lo) / 2;
  sort(a, lo, mid);
  sort(a, mid + 1, hi);
  merge(a, lo, mid, hi);
}`,
            javaActiveLines: [2, 3, 4, 5],
            pythonCode: `def merge_sort(nums: list[int]) -> list[int]:
    if len(nums) <= 1: return nums
    mid = len(nums) // 2
    left = merge_sort(nums[:mid])
    right = merge_sort(nums[mid:])`,
            pythonActiveLines: [2, 3, 4, 5],
            windowBadge: "Split halves: [3, 38] | [9, 27]",
            cells: [
              { idx: 0, val: 3, pointer: "L0", state: "active" },
              { idx: 1, val: 38, state: "active" },
              { idx: 2, val: 9, pointer: "R0", state: "default" },
              { idx: 3, val: 27, state: "default" },
            ],
          },
          {
            tag: "STEP",
            title: "Two-Pointer Merge Combines Sorted Halves in O(n)",
            explanation:
              "Compare front of Left (`3`) vs front of Right (`9`) -> pick `3`. Next `38` vs `9` -> pick `9`. Next `38` vs `27` -> pick `27`, then append `38`. Guaranteed O(n log n) always!",
            readoutLabel: "Merged output",
            readoutValue: "[3, 9, 27, 38] in O(n) merge pass",
            javaCode: `// Two pointers i (left half) and j (right half):
if (tmp[i] <= tmp[j]) a[k++] = tmp[i++];
else a[k++] = tmp[j++];`,
            javaActiveLines: [2, 3],
            pythonCode: `if left[i] <= right[j]:
    res.append(left[i]); i += 1
else:
    res.append(right[j]); j += 1`,
            pythonActiveLines: [1, 2, 4],
            windowBadge: "Merged [3, 9, 27, 38] (stable!)",
            cells: [
              { idx: 0, val: 3, state: "match" },
              { idx: 1, val: 9, state: "match" },
              { idx: 2, val: 27, state: "match" },
              { idx: 3, val: 38, state: "match" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Needs O(n) Auxiliary Buffer & Use `<=` for Stability",
            explanation:
              "Merge Sort is NOT in-place—it uses O(n) temporary space. Also write `left[i] <= right[j]` (not `<`) so equal keys from the left half always go first, keeping the sort stable!",
            readoutLabel: "Tradeoff",
            readoutValue: "Guaranteed O(n log n), Stable, O(n) extra RAM",
            javaCode: `if (tmp[i] <= tmp[j]) a[k++] = tmp[i++]; // <= keeps stability!`,
            javaActiveLines: [1],
            pythonCode: `if left[i] <= right[j]:  # <= picks left first on ties (stable!)
    res.append(left[i]); i += 1`,
            pythonActiveLines: [1],
            windowBadge: "<= preserves equal-key order",
            cells: [
              { idx: 0, val: "5a", pointer: "L<=R", state: "match" },
              { idx: 1, val: "5b", pointer: "after 5a", state: "active" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-quick-sort",
        moduleNumber: 9,
        title: "Quick Sort",
        visualMode: "array_pointers",
        pythonRunnable: `import random

def quick_sort(a: list[int], lo: int, hi: int) -> None:
    if lo >= hi:
        return
    p_idx = random.randint(lo, hi)
    a[p_idx], a[hi] = a[hi], a[p_idx]
    pivot, i = a[hi], lo
    for j in range(lo, hi):
        if a[j] < pivot:
            a[i], a[j] = a[j], a[i]
            i += 1
    a[i], a[hi] = a[hi], a[i]
    quick_sort(a, lo, i - 1)
    quick_sort(a, i + 1, hi)

arr = [10, 7, 8, 9, 1, 5]
quick_sort(arr, 0, len(arr) - 1)
print("Quick sorted:", arr)`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Pick a Pivot & Partition: Smaller Left, Larger Right",
            explanation:
              "Using pivot `5` at the end of `[10, 7, 8, 9, 1, 5]`, swap any element `< 5` to the left boundary `i`. Only `1` is smaller, so `1` moves to index 0.",
            readoutLabel: "Partition pivot=5",
            readoutValue: "Items < 5 placed at [0..i-1]",
            javaCode: `int pivot = a[hi], i = lo;
for (int j = lo; j < hi; j++) {
  if (a[j] < pivot) { swap(a, i, j); i++; }
}
swap(a, i, hi);
return i;`,
            javaActiveLines: [1, 3, 5],
            pythonCode: `pivot, i = a[hi], lo
for j in range(lo, hi):
    if a[j] < pivot:
        a[i], a[j] = a[j], a[i]
        i += 1
a[i], a[hi] = a[hi], a[i]`,
            pythonActiveLines: [1, 3, 4, 6],
            windowBadge: "Pivot=5 | swap <5 left of i",
            cells: [
              { idx: 0, val: 1, pointer: "<5", state: "match" },
              { idx: 1, val: 7, pointer: "i", state: "active" },
              { idx: 2, val: 8, state: "default" },
              { idx: 3, val: 9, state: "default" },
              { idx: 4, val: 10, state: "default" },
              { idx: 5, val: 5, pointer: "pivot", state: "active" },
            ],
          },
          {
            tag: "STEP",
            title: "Drop Pivot Into Its Final Sorted Index & Recurse In-Place",
            explanation:
              "Swapping `a[i]` with `a[hi]` locks `5` at index 1 forever! Everything left of index 1 is `< 5` and everything right is `>= 5`. Average time: O(n log n), extra stack space: O(log n).",
            readoutLabel: "Pivot locked",
            readoutValue: "5 locked at idx 1 -> [1] | 5 | [8, 9, 10, 7]",
            javaCode: `int p = partition(a, lo, hi);
quickSort(a, lo, p - 1);
quickSort(a, p + 1, hi);`,
            javaActiveLines: [1, 2, 3],
            pythonCode: `quick_sort(a, lo, p - 1)
quick_sort(a, p + 1, hi)`,
            pythonActiveLines: [1, 2],
            windowBadge: "Pivot 5 locked at final idx 1",
            cells: [
              { idx: 0, val: 1, state: "default" },
              { idx: 1, val: 5, pointer: "LOCKED", state: "match" },
              { idx: 2, val: 8, state: "active" },
              { idx: 3, val: 9, state: "active" },
              { idx: 4, val: 10, state: "active" },
              { idx: 5, val: 7, state: "active" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Already-Sorted Arrays + Last-Element Pivot = O(n²) Disaster!",
            explanation:
              "Picking `a[hi]` on an already-sorted array partitions 0 elements left and `n - 1` right on every call—degrading to O(n²) time and stack overflow! Always randomize pivot (or use 3-way partition for duplicates).",
            readoutLabel: "Pivot protection",
            readoutValue: "Random pivot + 3-way partition -> O(n log n) expected on ALL inputs (2-way Lomuto degrades to O(n²) on duplicates)",
            javaCode: `// Pick random pivot before Lomuto partition:
int r = lo + rand.nextInt(hi - lo + 1);
swap(a, r, hi);`,
            javaActiveLines: [2, 3],
            pythonCode: `# Randomize pivot to prevent O(n^2) on sorted inputs:
p = random.randint(lo, hi)
a[p], a[hi] = a[hi], a[p]`,
            pythonActiveLines: [2, 3],
            windowBadge: "Randomize pivot (or 3-way for duplicates)",
            cells: [
              { idx: 0, val: 1, state: "dim" },
              { idx: 1, val: 2, state: "dim" },
              { idx: 2, val: 3, pointer: "rand pivot", state: "match" },
              { idx: 3, val: 4, state: "dim" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-quickselect",
        moduleNumber: 9,
        title: "Quickselect",
        visualMode: "array_pointers",
        pythonRunnable: `import random

def quickselect(a: list[int], k_idx: int) -> int:
    lo, hi = 0, len(a) - 1
    while lo <= hi:
        p = random.randint(lo, hi)
        a[p], a[hi] = a[hi], a[p]
        pivot, i = a[hi], lo  # Use 3-way (Dutch National Flag) partition for duplicate-heavy inputs
        for j in range(lo, hi):
            if a[j] < pivot:
                a[i], a[j] = a[j], a[i]
                i += 1
        a[i], a[hi] = a[hi], a[i]
        if i == k_idx:
            return a[i]
        if i < k_idx:
            lo = i + 1
        else:
            hi = i - 1
    return -1

print("2nd smallest (idx 1):", quickselect([7, 10, 4, 3, 20, 15], 1))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Partition Like Quick Sort, Then Discard the Side Without Index `k`",
            explanation:
              "To find the K-th smallest element without sorting everything, partition around a pivot. If pivot lands at index `p`, we only ever recurse into ONE side—averaging `n + n/2 + n/4 + ... = O(n)`!",
            readoutLabel: "Target idx k=1",
            readoutValue: "Pivot 7 lands at p=2 -> 2 > 1 -> drop [2..5]!",
            javaCode: `while (lo <= hi) {
  int p = partition(a, lo, hi);
  if (p == k) return a[p];
  if (p < k) lo = p + 1; else hi = p - 1;
}`,
            javaActiveLines: [2, 3, 4],
            pythonCode: `while lo <= hi:
    p = partition(a, lo, hi)
    if p == k: return a[p]
    if p < k: lo = p + 1
    else: hi = p - 1`,
            pythonActiveLines: [2, 3, 4, 5],
            windowBadge: "p=2 > k=1 -> search ONLY [0..1]!",
            cells: [
              { idx: 0, val: 4, pointer: "lo", state: "active" },
              { idx: 1, val: 3, pointer: "hi", state: "active" },
              { idx: 2, val: 7, pointer: "p=2", state: "dim" },
              { idx: 3, val: 10, state: "dim" },
              { idx: 4, val: 20, state: "dim" },
              { idx: 5, val: 15, state: "dim" },
            ],
          },
          {
            tag: "NARROW",
            title: "Land Directly on Index `k` in O(n) Average Time",
            explanation:
              "Partitioning `[4, 3]` places pivot `4` at index 1 (`p == k == 1`). Return `4` immediately without touching the rest of the array!",
            readoutLabel: "Answer found",
            readoutValue: "p == k == 1 -> return 4 (2nd smallest)",
            javaCode: `if (p == k) return a[p]; // returns 4 in O(n) expected time!`,
            javaActiveLines: [1],
            pythonCode: `if p == k:
    return a[p]  # returns 4 in O(n) expected time!`,
            pythonActiveLines: [1, 2],
            windowBadge: "MATCH p == k == 1 -> val = 4",
            cells: [
              { idx: 0, val: 3, state: "default" },
              { idx: 1, val: 4, pointer: "p==k", state: "match" },
              { idx: 2, val: 7, state: "dim" },
              { idx: 3, val: 10, state: "dim" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Convert `k`-th LARGEST to `n - k` Index & Randomize Pivot",
            explanation:
              "Problems often ask for the K-th LARGEST (1-based) rather than K-th smallest (0-based): pass target index `n - k`. A random pivot fixes sorted inputs, while 3-way (Dutch National Flag) partitioning is required for duplicate-heavy inputs to avoid O(n²).",
            readoutLabel: "Index conversion",
            readoutValue: "k-th largest (1-based) == index (n - k)",
            javaCode: `int targetIdx = nums.length - k; // 1st largest -> n - 1`,
            javaActiveLines: [1],
            pythonCode: `target_idx = len(nums) - k  # 1st largest -> n - 1`,
            pythonActiveLines: [1],
            windowBadge: "k-th largest = index (n - k)",
            cells: [
              { idx: 0, val: 3, state: "dim" },
              { idx: 1, val: 4, state: "dim" },
              { idx: 2, val: 7, state: "dim" },
              { idx: 3, val: 10, pointer: "n-2", state: "match" },
              { idx: 4, val: 20, pointer: "n-1 (1st)", state: "active" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-counting-and-radix-sort",
        moduleNumber: 9,
        title: "Counting & Radix Sort",
        visualMode: "array_pointers",
        pythonRunnable: `def counting_sort(nums: list[int], max_val: int) -> list[int]:
    counts = [0] * (max_val + 1)
    for x in nums:
        counts[x] += 1
    out = []
    for val, freq in enumerate(counts):
        out.extend([val] * freq)
    return out

print("Counting sorted:", counting_sort([4, 2, 2, 0, 3, 1, 2], 4))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Skip Comparisons Completely by Counting Value Frequencies",
            explanation:
              "When integers fall in a small range `0..k` (ages, exam scores, bytes), tally occurrences in `count[x]` instead of comparing pairs. Counting Sort runs in O(n + k) linear time!",
            readoutLabel: "Frequency buckets",
            readoutValue: "0:1, 1:1, 2:3, 3:1, 4:1",
            javaCode: `int[] counts = new int[k + 1];
for (int x : nums) counts[x]++;`,
            javaActiveLines: [1, 2],
            pythonCode: `counts = [0] * (k + 1)
for x in nums:
    counts[x] += 1`,
            pythonActiveLines: [1, 3],
            windowBadge: "Bucket counts for values 0..4",
            cells: [
              { idx: 0, val: "cnt=1", pointer: "val 0", state: "active" },
              { idx: 1, val: "cnt=1", pointer: "val 1", state: "active" },
              { idx: 2, val: "cnt=3", pointer: "val 2", state: "match" },
              { idx: 3, val: "cnt=1", pointer: "val 3", state: "active" },
              { idx: 4, val: "cnt=1", pointer: "val 4", state: "active" },
            ],
          },
          {
            tag: "FILL",
            title: "Radix Sort Scales to Huge Integers Digit-by-Digit (LSD -> MSD)",
            explanation:
              "If keys are 32-bit integers (`k` huge!), run stable Counting Sort one base-10 or base-256 digit at a time from least-significant digit to most-significant: O(d × (n + b))!",
            readoutLabel: "Radix pass",
            readoutValue: "Sort by 1s digit, then 10s, then 100s",
            javaCode: `for (long exp = 1; maxVal / exp > 0; exp *= 10) {
  stableCountingSortByDigit(nums, exp);
}`,
            javaActiveLines: [1, 2],
            pythonCode: `exp = 1
while max_val // exp > 0:
    stable_counting_sort_digit(nums, exp)
    exp *= 10`,
            pythonActiveLines: [2, 3],
            windowBadge: "Sorted [0, 1, 2, 2, 2, 3, 4]",
            cells: [
              { idx: 0, val: 0, state: "match" },
              { idx: 1, val: 1, state: "match" },
              { idx: 2, val: 2, state: "match" },
              { idx: 3, val: 2, state: "match" },
              { idx: 4, val: 2, state: "match" },
              { idx: 5, val: 3, state: "match" },
              { idx: 6, val: 4, state: "match" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Radix Sort Breaks Unless Each Digit Pass Is STABLE!",
            explanation:
              "When sorting `[21, 29]` on the tens digit (`2` vs `2`), stability preserves `21` before `29` from the ones-digit pass. Also, plain Counting Sort crashes on negative keys unless shifted by `-minVal`.",
            readoutLabel: "Stability & offset",
            readoutValue: "Walk backward from n-1..0 using prefix counts for stability",
            javaCode: `// Shift negatives by -minVal, and build prefix sums + iterate backward for stability!
for (int i = n - 1; i >= 0; i--) out[--pref[digit(a[i])]] = a[i];`,
            javaActiveLines: [2],
            pythonCode: `# Shift negatives with (x - min_val), and use stable prefix placement for Radix Sort`,
            pythonActiveLines: [1],
            windowBadge: "Iterate backward for stable digit pass",
            cells: [
              { idx: 0, val: 21, pointer: "kept 1st", state: "match" },
              { idx: 1, val: 29, pointer: "kept 2nd", state: "match" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-stability-and-the-sorting-limit",
        moduleNumber: 9,
        title: "Stability & the Sorting Limit",
        visualMode: "complexity_bars",
        pythonRunnable: `import math

for n in [16, 256, 4096]:
    n2 = n * n
    nlogn = int(n * math.log2(n))
    linear = n
    print(f"n={n:<4} -> O(n)={linear:<5} | O(n log n)={nlogn:<6} | O(n^2)={n2}")

rows = [("Ada", 90), ("Bob", 90), ("Cal", 80)]
rows.sort(key=lambda r: r[1], reverse=True)
print("Stable Timsort preserves Ada before Bob:", rows)`,
        steps: [
          {
            tag: "CONCEPT",
            title: "No Comparison-Based Sort Can Beat `Ω(n log n)`",
            explanation:
              "There are `n!` possible input permutations. Each yes/no comparison splits possibilities at most in half, so the decision tree depth must be `>= log2(n!) = Ω(n log n)`!",
            readoutLabel: "Information limit",
            readoutValue: "log2(n!) ≈ n log2(n) minimum comparisons",
            javaCode: `// Decision tree lower bound:
// n! permutations need >= ceil(log2(n!)) comparisons = Omega(n log n)
Arrays.sort(objs); // TimSort: stable O(n log n)`,
            javaActiveLines: [2, 3],
            pythonCode: `# Decision tree lower bound:
# Every comparison sort needs >= Omega(n log n) comparisons!
items.sort(key=lambda x: x.score)  # Timsort: stable O(n log n)`,
            pythonActiveLines: [2, 3],
            bars: [
              { label: "O(n) Radix", value: 16, unitLabel: "16 ops", accent: "acid" },
              { label: "Ω(n log n) Limit", value: 64, unitLabel: "64 ops", accent: "cyan" },
              { label: "O(n²) Simple", value: 256, unitLabel: "256 ops", accent: "coral" },
            ],
          },
          {
            tag: "GROW",
            title: "Stability Preserves Original Relative Order on Ties",
            explanation:
              "Sort students by name, then stably sort by score: ties stay alphabetically sorted! Java `Arrays.sort(Object[])` and Python `sorted()` use TimSort (stable). Java `Arrays.sort(int[])` uses Dual-Pivot QuickSort (unstable, primitive ints).",
            readoutLabel: "At n = 4,096",
            readoutValue: "n log n = 49k ops vs n² = 16.7M ops",
            javaCode: `// Multi-key sort works via stability:
students.sort(Comparator.comparing(Student::name));
students.sort(Comparator.comparingInt(Student::score)); // ties stay by name!`,
            javaActiveLines: [2, 3],
            pythonCode: `# Multi-key sort via Timsort stability (least significant key first):
students.sort(key=lambda s: s.name)
students.sort(key=lambda s: s.score)  # ties stay alphabetical!`,
            pythonActiveLines: [2, 3],
            bars: [
              { label: "O(n) Radix", value: 4, unitLabel: "4k ops", accent: "acid" },
              { label: "O(n log n) Timsort", value: 49, unitLabel: "49k ops", accent: "yellow" },
              { label: "O(n²) Bubble", value: 1677, unitLabel: "16.7M!", accent: "coral" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Breaking Ties With QuickSort Scrambles Prior Order",
            explanation:
              "If you need multi-column sorting (sort by score desc, then name asc) and pick an unstable sort like HeapSort/QuickSort, equal scores scramble the name order. Either use a stable sort or put both keys in a tuple comparator.",
            readoutLabel: "Tuple key fix",
            readoutValue: "key=lambda s: (-s.score, s.name) works everywhere",
            javaCode: `students.sort(
  Comparator.comparingInt(Student::score).reversed()
    .thenComparing(Student::name)
);`,
            javaActiveLines: [2, 3],
            pythonCode: `students.sort(key=lambda s: (-s.score, s.name))`,
            pythonActiveLines: [1],
            bars: [
              { label: "Merge/TimSort", value: 49, unitLabel: "Stable ✓", accent: "acid" },
              { label: "QuickSort", value: 49, unitLabel: "Unstable ✗", accent: "yellow" },
              { label: "HeapSort", value: 49, unitLabel: "Unstable ✗", accent: "coral" },
            ],
          },
        ],
      },
    ],
  },
  {
    moduleNumber: 10,
    title: "10. Greedy Algorithms",
    lessons: [
      {
        kind: "algo",
        id: "algo-interval-scheduling",
        moduleNumber: 10,
        title: "Interval Scheduling",
        visualMode: "array_pointers",
        pythonRunnable: `def max_meetings(intervals: list[tuple[int, int]]) -> list[tuple[int, int]]:
    intervals.sort(key=lambda iv: iv[1])  # earliest END time!
    chosen, last_end = [], float("-inf")
    for s, e in intervals:
        if s >= last_end:
            chosen.append((s, e))
            last_end = e
    return chosen

print("Max non-overlapping:", max_meetings([(1, 10), (2, 4), (3, 6), (5, 8)]))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Sort by EARLIEST Finish Time to Free the Room Fastest",
            explanation:
              "Suppose meetings are `[1, 10]`, `[2, 4]`, `[3, 6]`, `[5, 8]`. Sorting by finish time puts `[2, 4]` first—leaving the rest of the timeline wide open for later meetings!",
            readoutLabel: "Sorted by end",
            readoutValue: "[2,4], [3,6], [5,8], [1,10]",
            javaCode: `Arrays.sort(iv, Comparator.comparingInt(a -> a[1]));
int count = 0, lastEnd = Integer.MIN_VALUE;
for (int[] m : iv) {
  if (m[0] >= lastEnd) { count++; lastEnd = m[1]; }
}`,
            javaActiveLines: [1, 4],
            pythonCode: `intervals.sort(key=lambda iv: iv[1])
chosen, last_end = [], float("-inf")
for s, e in intervals:
    if s >= last_end:
        chosen.append((s, e)); last_end = e`,
            pythonActiveLines: [1, 4, 5],
            windowBadge: "Sorted by END: pick [2,4] first",
            cells: [
              { idx: 0, val: "[2,4]", pointer: "PICK!", state: "match" },
              { idx: 1, val: "[3,6]", state: "default" },
              { idx: 2, val: "[5,8]", state: "default" },
              { idx: 3, val: "[1,10]", state: "dim" },
            ],
          },
          {
            tag: "STEP",
            title: "Skip Conflicting `[3, 6]`, Then Pick `[5, 8]`",
            explanation:
              "`[3, 6]` starts at 3 < 4 (conflicts with `[2, 4]`), so skip it. `[5, 8]` starts at 5 >= 4, so pick it! Result: 2 meetings `[2, 4]` and `[5, 8]`.",
            readoutLabel: "Selected count",
            readoutValue: "2 non-overlapping meetings: [2,4], [5,8]",
            javaCode: `if (m[0] >= lastEnd) {
  count++;
  lastEnd = m[1]; // updates lastEnd: 4 -> 8
}`,
            javaActiveLines: [1, 3],
            pythonCode: `if s >= last_end:
    chosen.append((s, e))
    last_end = e`,
            pythonActiveLines: [1, 3],
            windowBadge: "Picked [2,4] & [5,8] (count=2)",
            cells: [
              { idx: 0, val: "[2,4]", pointer: "picked", state: "match" },
              { idx: 1, val: "[3,6]", pointer: "skip", state: "dim" },
              { idx: 2, val: "[5,8]", pointer: "picked", state: "match" },
              { idx: 3, val: "[1,10]", pointer: "skip", state: "dim" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Sorting by Earliest Start or Shortest Length Fails!",
            explanation:
              "Sorting by earliest start picks `[1, 10]` and blocks everything else! Sorting by shortest duration picks `[3, 5]` (length 2) if `[1, 4]` (length 3) and `[4, 8]` (length 4) existed—blocking 2 meetings for 1. Only earliest FINISH time is provably optimal.",
            readoutLabel: "Greedy proof",
            readoutValue: "Sort by END time for max count (not start/length!)",
            javaCode: `// TRAP: sorting by a[0] (start) picks [1, 10] and gets count = 1!
Arrays.sort(iv, Comparator.comparingInt(a -> a[1])); // sort by END!`,
            javaActiveLines: [2],
            pythonCode: `# TRAP: sorting by start picks [1, 10] (only 1 meeting!)
intervals.sort(key=lambda iv: iv[1])  # sort by END!`,
            pythonActiveLines: [2],
            windowBadge: "NEVER sort by start or duration!",
            cells: [
              { idx: 0, val: "[1,10]", pointer: "start trap!", state: "active" },
              { idx: 1, val: "[2,4]", pointer: "optimal 1", state: "match" },
              { idx: 2, val: "[5,8]", pointer: "optimal 2", state: "match" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-huffman-coding",
        moduleNumber: 10,
        title: "Huffman Coding",
        visualMode: "tree_graph",
        pythonRunnable: `import heapq

freqs = [("a", 5), ("b", 9), ("c", 12), ("d", 45)]
heap = [[f, [ch, ""]] for ch, f in freqs]
heapq.heapify(heap)
while len(heap) > 1:
    lo = heapq.heappop(heap)
    hi = heapq.heappop(heap)
    for pair in lo[1:]: pair[1] = "0" + pair[1]
    for pair in hi[1:]: pair[1] = "1" + pair[1]
    heapq.heappush(heap, [lo[0] + hi[0]] + lo[1:] + hi[1:])
print("Huffman codes:", sorted(heap[0][1:]))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Repeatedly Merge the Two Lowest-Frequency Symbols in a Min-Heap",
            explanation:
              "Give frequent letters short bit codes and rare letters longer bit codes—with NO code being a prefix of another. Start by popping the two smallest (`a:5` and `b:9`) to form subtree `14`.",
            readoutLabel: "First merge",
            readoutValue: "a(5) + b(9) -> internal node 14",
            javaCode: `while (pq.size() > 1) {
  Node a = pq.poll(), b = pq.poll();
  pq.offer(new Node(a.freq + b.freq, a, b));
}`,
            javaActiveLines: [1, 2, 3],
            pythonCode: `while len(pq) > 1:
    f1, left = heapq.heappop(pq)
    f2, right = heapq.heappop(pq)
    heapq.heappush(pq, (f1 + f2, Node(left, right)))`,
            pythonActiveLines: [1, 2, 3, 4],
            graphNodes: [
              { id: "14", x: 35, y: 45, dist: "5+9", state: "active" },
              { id: "a:5", x: 20, y: 80, dist: "0", state: "visited" },
              { id: "b:9", x: 50, y: 80, dist: "1", state: "visited" },
              { id: "c:12", x: 75, y: 45, state: "queued" },
              { id: "d:45", x: 85, y: 20, state: "waiting" },
            ],
            graphEdges: [
              { from: "14", to: "a:5", weight: "0", active: true },
              { from: "14", to: "b:9", weight: "1", active: true },
            ],
          },
          {
            tag: "STEP",
            title: "Build Prefix-Free Codes From Root-to-Leaf Edge Bits",
            explanation:
              "Next merge `c(12)` + `14` -> `26`, then `26` + `d(45)` -> root `71`. High-frequency `d` gets 1-bit code `1`, while rare `a` gets `010`—minimizing total bits!",
            readoutLabel: "Bit codes",
            readoutValue: "d='1' (1 bit) | c='00' | a='010' | b='011'",
            javaCode: `void assignCodes(Node n, String code, Map<Character, String> out) {
  if (n.isLeaf()) { out.put(n.ch, code); return; }
  assignCodes(n.left, code + "0", out);
  assignCodes(n.right, code + "1", out);
}`,
            javaActiveLines: [2, 3, 4],
            pythonCode: `def codes(node, path=""):
    if node.ch is not None: return {node.ch: path or "0"}
    return {**codes(node.left, path + "0"), **codes(node.right, path + "1")}`,
            pythonActiveLines: [2, 3],
            graphNodes: [
              { id: "71", x: 52, y: 18, state: "visited" },
              { id: "26", x: 32, y: 46, state: "visited" },
              { id: "d:45", x: 78, y: 46, dist: "1", state: "active" },
              { id: "c:12", x: 16, y: 80, dist: "00", state: "visited" },
              { id: "14", x: 46, y: 74, state: "visited" },
              { id: "a:5", x: 36, y: 85, dist: "010", state: "queued" },
              { id: "b:9", x: 58, y: 85, dist: "011", state: "queued" },
            ],
            graphEdges: [
              { from: "71", to: "26", weight: "0", active: true },
              { from: "71", to: "d:45", weight: "1", active: true },
              { from: "26", to: "c:12", weight: "0", active: true },
              { from: "26", to: "14", weight: "1", active: true },
              { from: "14", to: "a:5", weight: "0" },
              { from: "14", to: "b:9", weight: "1" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Single-Character Input Needs Code `'0'`, Not Empty `\"\"`",
            explanation:
              "If the input string only contains `'aaaa'`, the loop `while len(pq) > 1` runs 0 times and root has empty path `\"\"`. Assign `\"0\"` explicitly for 1-symbol inputs!",
            readoutLabel: "Edge case",
            readoutValue: "1 unique char -> assign bit '0' (not empty string)",
            javaCode: `if (root.isLeaf()) out.put(root.ch, "0");`,
            javaActiveLines: [1],
            pythonCode: `if len(freqs) == 1: return {freqs[0][0]: "0"}`,
            pythonActiveLines: [1],
            graphNodes: [
              { id: "a:5", x: 50, y: 45, dist: "code='0'", state: "active" },
              { id: "root", x: 50, y: 20, dist: "1-symbol", state: "visited" },
            ],
            graphEdges: [
              { from: "root", to: "a:5", weight: "0", active: true },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-when-greedy-fails",
        moduleNumber: 10,
        title: "When Greedy Fails",
        visualMode: "array_pointers",
        pythonRunnable: `coins = [1, 3, 4]
target = 6
# Greedy picks largest coin <= rem: 4 + 1 + 1 = 3 coins
rem, greedy = target, []
for c in sorted(coins, reverse=True):
    while rem >= c:
        rem -= c; greedy.append(c)

# DP finds true minimum: 3 + 3 = 2 coins
dp = [float("inf")] * (target + 1); dp[0] = 0
for a in range(1, target + 1):
    for c in coins:
        if a >= c: dp[a] = min(dp[a], dp[a - c] + 1)

print("Greedy coins (suboptimal):", greedy, "-> count:", len(greedy))
print("DP minimum coins:", dp[target])`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Greedy Choices Can Trap You in Local Optima",
            explanation:
              "With coins `[1, 3, 4]` and target `6`, Greedy grabs the biggest coin `4` first, leaving `2`, which forces `1 + 1` -> **3 coins** `[4, 1, 1]`.",
            readoutLabel: "Greedy pick",
            readoutValue: "4 + 1 + 1 = 6 (3 coins — SUBOPTIMAL!)",
            javaCode: `// Greedy fails on coins = {1, 3, 4}, amount = 6:
// Picks 4 first -> forced to take 1 + 1 -> 3 coins instead of 2!`,
            javaActiveLines: [1, 2],
            pythonCode: `# Greedy fails on coins = [1, 3, 4], amount = 6:
# Picks 4 first -> forced into 1 + 1 -> 3 coins!`,
            pythonActiveLines: [1, 2],
            windowBadge: "Greedy: 4 + 1 + 1 (3 coins)",
            cells: [
              { idx: 0, val: 4, pointer: "1st pick", state: "active" },
              { idx: 1, val: 1, pointer: "forced", state: "dim" },
              { idx: 2, val: 1, pointer: "forced", state: "dim" },
            ],
          },
          {
            tag: "STEP",
            title: "Optimal Solution Skips 4 and Uses `3 + 3 = 6` (2 Coins)",
            explanation:
              "When taking a greedy step prevents a better combination later (no greedy-choice property), you MUST explore alternatives via Dynamic Programming or Backtracking.",
            readoutLabel: "Optimal DP",
            readoutValue: "3 + 3 = 6 (2 coins!)",
            javaCode: `// DP tries every coin and remembers best subproblem:
dp[a] = Math.min(dp[a], dp[a - coin] + 1); // dp[6] = dp[3] + 1 = 2`,
            javaActiveLines: [2],
            pythonCode: `# DP tries every coin and picks global minimum:
dp[a] = min(dp[a], dp[a - c] + 1)  # dp[6] = dp[3] + 1 = 2`,
            pythonActiveLines: [2],
            windowBadge: "DP optimal: 3 + 3 (2 coins!)",
            cells: [
              { idx: 0, val: 3, pointer: "opt 1", state: "match" },
              { idx: 1, val: 3, pointer: "opt 2", state: "match" },
              { idx: 2, val: 4, pointer: "trap", state: "dim" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Test Small Counterexamples Before Trusting Greedy!",
            explanation:
              "Greedy also fails on **0/1 Knapsack** (highest value/weight ratio item might leave wasted bag space!) and **Shortest Path with negative weights**. Always try breaking your greedy rule on 3 small numbers.",
            readoutLabel: "3 classic greedy traps",
            readoutValue: "Weird Coin Sets [1,3,4], 0/1 Knapsack, Shortest Tour",
            javaCode: `// Before coding greedy, test counterexamples:
// 1) Coin change [1, 3, 4], target = 6
// 2) 0/1 Knapsack: cap=50, items (60,10), (100,20), (120,30) -> DP needed!`,
            javaActiveLines: [2, 3],
            pythonCode: `# Greedy works for Fractional Knapsack, fails for 0/1 Knapsack!
# Switch to DP whenever choices cannot be undone or split.`,
            pythonActiveLines: [1, 2],
            windowBadge: "Test counterexamples before coding greedy",
            cells: [
              { idx: 0, val: "Coin[1,3,4]", pointer: "DP", state: "active" },
              { idx: 1, val: "0/1 Knapsack", pointer: "DP", state: "active" },
              { idx: 2, val: "Fractional", pointer: "Greedy ✓", state: "match" },
            ],
          },
        ],
      },
    ],
  },
  {
    moduleNumber: 11,
    title: "11. Backtracking",
    lessons: [
      {
        kind: "algo",
        id: "algo-subsets",
        moduleNumber: 11,
        title: "Subsets",
        visualMode: "tree_graph",
        pythonRunnable: `def subsets(nums: list[int]) -> list[list[int]]:
    res, path = [], []
    def dfs(i: int) -> None:
        if i == len(nums):
            res.append(path[:])
            return
        path.append(nums[i])   # include
        dfs(i + 1)
        path.pop()             # backtrack!
        dfs(i + 1)             # exclude
    dfs(0)
    return res

print("All subsets of [1, 2]:", subsets([1, 2]))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Binary Decision Tree: Include vs Exclude Each Element",
            explanation:
              "Every element offers 2 branches: include `nums[i]` in `path` or skip it—yielding `2^n` leaf subsets (`[], [1], [2], [1,2]` for `[1, 2]`).",
            readoutLabel: "Decision tree",
            readoutValue: "2 choices per element -> 2^2 = 4 subsets",
            javaCode: `void dfs(int i, int[] nums, List<Integer> path, List<List<Integer>> res) {
  if (i == nums.length) { res.add(new ArrayList<>(path)); return; }
  path.add(nums[i]);   // choose
  dfs(i + 1, nums, path, res);
  path.remove(path.size() - 1); // undo!
  dfs(i + 1, nums, path, res);
}`,
            javaActiveLines: [2, 3, 5],
            pythonCode: `def dfs(i: int) -> None:
    if i == len(nums):
        res.append(path[:]); return
    path.append(nums[i])
    dfs(i + 1)
    path.pop()
    dfs(i + 1)`,
            pythonActiveLines: [2, 4, 6],
            graphNodes: [
              { id: "[]", x: 50, y: 18, state: "visited" },
              { id: "[1]", x: 28, y: 50, dist: "+1", state: "active" },
              { id: "[]_skip1", x: 72, y: 50, dist: "skip 1", state: "queued" },
              { id: "[1,2]", x: 16, y: 82, state: "visited" },
              { id: "[1]_end", x: 38, y: 82, state: "waiting" },
              { id: "[2]", x: 62, y: 82, state: "waiting" },
              { id: "[]_end", x: 84, y: 82, state: "waiting" },
            ],
            graphEdges: [
              { from: "[]", to: "[1]", weight: "yes", active: true },
              { from: "[]", to: "[]_skip1", weight: "no" },
              { from: "[1]", to: "[1,2]", weight: "yes", active: true },
              { from: "[1]", to: "[1]_end", weight: "no" },
              { from: "[]_skip1", to: "[2]", weight: "yes" },
              { from: "[]_skip1", to: "[]_end", weight: "no" },
            ],
          },
          {
            tag: "STEP",
            title: "Choose -> Explore -> Undo (`path.pop()`)",
            explanation:
              "After exploring `[1, 2]`, `path.pop()` restores `path` back to `[1]` so the exclude-2 branch yields `[1]`. Reusing one `path` list keeps memory clean.",
            readoutLabel: "Leaves collected",
            readoutValue: "[1, 2], [1], [2], []",
            javaCode: `path.add(nums[i]);
dfs(i + 1, nums, path, res);
path.remove(path.size() - 1); // restore state!`,
            javaActiveLines: [1, 3],
            pythonCode: `path.append(nums[i])
dfs(i + 1)
path.pop()  # restore state!`,
            pythonActiveLines: [1, 3],
            graphNodes: [
              { id: "[]", x: 50, y: 18, state: "visited" },
              { id: "[1]", x: 28, y: 50, state: "visited" },
              { id: "[]_skip", x: 72, y: 50, state: "visited" },
              { id: "[1,2]", x: 16, y: 82, dist: "leaf", state: "active" },
              { id: "[1]_end", x: 38, y: 82, dist: "leaf", state: "active" },
              { id: "[2]", x: 62, y: 82, dist: "leaf", state: "active" },
              { id: "[]_end", x: 84, y: 82, dist: "leaf", state: "active" },
            ],
            graphEdges: [
              { from: "[]", to: "[1]", active: true },
              { from: "[]", to: "[]_skip", active: true },
              { from: "[1]", to: "[1,2]", active: true },
              { from: "[1]", to: "[1]_end", active: true },
              { from: "[]_skip", to: "[2]", active: true },
              { from: "[]_skip", to: "[]_end", active: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: `res.add(path)` Without Copying Appends Empty References!",
            explanation:
              "Because `path` is mutated and eventually popped back to `[]`, pushing `res.append(path)` stores references to that single list—so every entry in `res` becomes `[]` at the end!",
            readoutLabel: "Snapshot rule",
            readoutValue: "ALWAYS copy: new ArrayList<>(path) / path[:]",
            javaCode: `res.add(new ArrayList<>(path)); // MUST copy!`,
            javaActiveLines: [1],
            pythonCode: `res.append(path[:])  # MUST copy! (path.copy() also works)`,
            pythonActiveLines: [1],
            graphNodes: [
              { id: "path[:]", x: 30, y: 50, dist: "safe snapshot", state: "active" },
              { id: "path", x: 70, y: 50, dist: "becomes []!", state: "waiting" },
            ],
            graphEdges: [
              { from: "path[:]", to: "path", weight: "copy vs alias", active: true },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-permutations",
        moduleNumber: 11,
        title: "Permutations",
        visualMode: "tree_graph",
        pythonRunnable: `def permute(nums: list[int]) -> list[list[int]]:
    res, path, used = [], [], [False] * len(nums)
    def dfs() -> None:
        if len(path) == len(nums):
            res.append(path[:]); return
        for i in range(len(nums)):
            if used[i]: continue
            used[i] = True; path.append(nums[i])
            dfs()
            path.pop(); used[i] = False
    dfs()
    return res

print("Permutations of [1, 2, 3]:", permute([1, 2, 3]))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Track `used[]` Flags to Pick Any Unused Element Next",
            explanation:
              "Unlike subsets (which move forward by index `i`), permutations can pick `[2, 1]` as well as `[1, 2]`. Track `used[i]` so each slot tries all remaining unused items (`n!` leaves).",
            readoutLabel: "Branching factor",
            readoutValue: "n=3 -> 3 x 2 x 1 = 6 permutations",
            javaCode: `for (int i = 0; i < nums.length; i++) {
  if (used[i]) continue;
  used[i] = true; path.add(nums[i]);
  dfs(nums, used, path, res);
  path.remove(path.size() - 1); used[i] = false;
}`,
            javaActiveLines: [2, 3, 5],
            pythonCode: `for i in range(len(nums)):
    if used[i]: continue
    used[i] = True; path.append(nums[i])
    dfs()
    path.pop(); used[i] = False`,
            pythonActiveLines: [2, 3, 5],
            graphNodes: [
              { id: "[]", x: 50, y: 18, state: "visited" },
              { id: "[1]", x: 20, y: 50, state: "active" },
              { id: "[2]", x: 50, y: 50, state: "queued" },
              { id: "[3]", x: 80, y: 50, state: "waiting" },
              { id: "[1,2,3]", x: 14, y: 82, state: "visited" },
              { id: "[1,3,2]", x: 32, y: 82, state: "waiting" },
            ],
            graphEdges: [
              { from: "[]", to: "[1]", active: true },
              { from: "[]", to: "[2]" },
              { from: "[]", to: "[3]" },
              { from: "[1]", to: "[1,2,3]", active: true },
              { from: "[1]", to: "[1,3,2]" },
            ],
          },
          {
            tag: "STEP",
            title: "Backtrack Both `path.pop()` AND `used[i] = false`",
            explanation:
              "When returning from `[1, 2, 3]`, clear `used[2] = false` and `used[1] = false` so `3` can take position 1 and generate `[1, 3, 2]` next.",
            readoutLabel: "All 6 outputs",
            readoutValue: "[1,2,3], [1,3,2], [2,1,3], [2,3,1], [3,1,2], [3,2,1]",
            javaCode: `if (path.size() == nums.length) {
  res.add(new ArrayList<>(path));
  return;
}`,
            javaActiveLines: [1, 2],
            pythonCode: `if len(path) == len(nums):
    res.append(path[:])
    return`,
            pythonActiveLines: [1, 2],
            graphNodes: [
              { id: "[]", x: 50, y: 18, state: "visited" },
              { id: "[1]", x: 22, y: 50, state: "visited" },
              { id: "[2]", x: 50, y: 50, state: "visited" },
              { id: "[3]", x: 78, y: 50, state: "visited" },
              { id: "[1,2,3]", x: 16, y: 82, state: "active" },
              { id: "[1,3,2]", x: 38, y: 82, state: "active" },
            ],
            graphEdges: [
              { from: "[]", to: "[1]", active: true },
              { from: "[]", to: "[2]", active: true },
              { from: "[]", to: "[3]", active: true },
              { from: "[1]", to: "[1,2,3]", active: true },
              { from: "[1]", to: "[1,3,2]", active: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Duplicate Elements Need Sort + Skip Condition to Avoid Duplicate Outputs",
            explanation:
              "For `[1, 1, 2]`, sorting first and adding `if (i > 0 && nums[i] == nums[i-1] && !used[i-1]) continue;` ensures identical values are only chosen left-to-right.",
            readoutLabel: "Unique permutations",
            readoutValue: "Sort + skip if nums[i]==nums[i-1] and not used[i-1]",
            javaCode: `Arrays.sort(nums);
// inside loop:
if (i > 0 && nums[i] == nums[i - 1] && !used[i - 1]) continue;`,
            javaActiveLines: [1, 3],
            pythonCode: `nums.sort()
# inside loop:
if i > 0 and nums[i] == nums[i - 1] and not used[i - 1]: continue`,
            pythonActiveLines: [1, 3],
            graphNodes: [
              { id: "[1a]", x: 35, y: 45, dist: "allowed", state: "active" },
              { id: "[1b]", x: 65, y: 45, dist: "pruned!", state: "waiting" },
            ],
            graphEdges: [
              { from: "[1a]", to: "[1b]", weight: "dedup", active: true },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-n-queens",
        moduleNumber: 11,
        title: "N-Queens",
        visualMode: "tree_graph",
        pythonRunnable: `def solve_n_queens(n: int) -> int:
    cols, diag1, diag2 = set(), set(), set()
    solutions = 0
    def backtrack(r: int) -> None:
        nonlocal solutions
        if r == n:
            solutions += 1; return
        for c in range(n):
            if c in cols or (r - c) in diag1 or (r + c) in diag2:
                continue
            cols.add(c); diag1.add(r - c); diag2.add(r + c)
            backtrack(r + 1)
            cols.remove(c); diag1.remove(r - c); diag2.remove(r + c)
    backtrack(0)
    return solutions

print("4-Queens solutions:", solve_n_queens(4))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Place One Queen per Row & Prune Columns + Both Diagonals in O(1)",
            explanation:
              "Every cell on the same `\\` diagonal shares `r - c`, and every cell on the same `/` diagonal shares `r + c`! Checking 3 hash sets rejects invalid placements instantly before recursing.",
            readoutLabel: "Row-by-row tree",
            readoutValue: "O(1) attack check via cols, (r-c), (r+c)",
            javaCode: `if (cols.contains(c) || d1.contains(r - c) || d2.contains(r + c))
  continue; // prune attacked square!
cols.add(c); d1.add(r - c); d2.add(r + c);
backtrack(r + 1);
cols.remove(c); d1.remove(r - c); d2.remove(r + c);`,
            javaActiveLines: [1, 3, 5],
            pythonCode: `if c in cols or (r - c) in d1 or (r + c) in d2:
    continue
cols.add(c); d1.add(r - c); d2.add(r + c)
backtrack(r + 1)
cols.remove(c); d1.remove(r - c); d2.remove(r + c)`,
            pythonActiveLines: [1, 3, 5],
            graphNodes: [
              { id: "r0:c0", x: 30, y: 20, dist: "fail later", state: "visited" },
              { id: "r0:c1", x: 70, y: 20, dist: "valid!", state: "active" },
              { id: "r1:c3", x: 70, y: 50, dist: "valid!", state: "active" },
              { id: "r2:c0", x: 70, y: 80, dist: "valid!", state: "queued" },
              { id: "r1:c2", x: 30, y: 50, dist: "dead end", state: "waiting" },
            ],
            graphEdges: [
              { from: "r0:c0", to: "r1:c2" },
              { from: "r0:c1", to: "r1:c3", active: true },
              { from: "r1:c3", to: "r2:c0", active: true },
            ],
          },
          {
            tag: "STEP",
            title: "Pruning Cuts `4⁴ = 256` Combinations Down to Just 2 Solutions",
            explanation:
              "Placing `(r=0, c=1) -> (1, 3) -> (2, 0) -> (3, 2)` reaches `r == 4` and records solution #1, while `c=0` branches fail by row 2 and backtrack early!",
            readoutLabel: "4-Queens result",
            readoutValue: "Cols [1, 3, 0, 2] and [2, 0, 3, 1] -> 2 solutions",
            javaCode: `if (r == n) {
  solutions.add(buildBoard(queens));
  return;
}`,
            javaActiveLines: [1, 2],
            pythonCode: `if r == n:
    solutions += 1
    return`,
            pythonActiveLines: [1, 2],
            graphNodes: [
              { id: "Q(0,1)", x: 50, y: 18, state: "visited" },
              { id: "Q(1,3)", x: 50, y: 40, state: "visited" },
              { id: "Q(2,0)", x: 50, y: 62, state: "visited" },
              { id: "Q(3,2)", x: 50, y: 84, dist: "SOLVED!", state: "active" },
            ],
            graphEdges: [
              { from: "Q(0,1)", to: "Q(1,3)", active: true },
              { from: "Q(1,3)", to: "Q(2,0)", active: true },
              { from: "Q(2,0)", to: "Q(3,2)", active: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Forgetting to Remove Both Diagonals on Backtrack",
            explanation:
              "Leaving stale `r - c` or `r + c` entries in the diagonal sets after backtracking poisons future sibling branches and drops valid solutions.",
            readoutLabel: "Clean undo",
            readoutValue: "Undo ALL 3 sets: cols, diag1, diag2",
            javaCode: `// Must undo every mutation made before recursive call:
cols.remove(c); d1.remove(r - c); d2.remove(r + c);`,
            javaActiveLines: [2],
            pythonCode: `# Undo ALL 3 sets identically to how they were added:
cols.remove(c); d1.remove(r - c); d2.remove(r + c)`,
            pythonActiveLines: [2],
            graphNodes: [
              { id: "add 3", x: 30, y: 50, state: "visited" },
              { id: "remove 3", x: 70, y: 50, dist: "mirror undo", state: "active" },
            ],
            graphEdges: [
              { from: "add 3", to: "remove 3", active: true },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-solving-a-maze",
        moduleNumber: 11,
        title: "Solving a Maze",
        visualMode: "tree_graph",
        pythonRunnable: `maze = [
    [0, 1, 0, 0],
    [0, 0, 0, 1],
    [1, 1, 0, 0],
]
R, C = len(maze), len(maze[0])
path, seen = [], set()

def solve(r: int, c: int) -> bool:
    if not (0 <= r < R and 0 <= c < C) or maze[r][c] == 1 or (r, c) in seen:
        return False
    seen.add((r, c))
    path.append((r, c))
    if (r, c) == (R - 1, C - 1):
        return True
    for dr, dc in [(1, 0), (0, 1), (-1, 0), (0, -1)]:
        if solve(r + dr, c + dc):
            return True
    path.pop()  # dead end -> backtrack!
    return False

print("Found path:", solve(0, 0), "->", path)`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Try 4 Directions `(D, R, U, L)` & Mark Visited to Prevent Loops",
            explanation:
              "Treat open maze cells as graph nodes connected to 4 neighbors. Mark `(r, c)` visited upon entering so backtracking doesn't walk in circles forever.",
            readoutLabel: "Start (0,0)",
            readoutValue: "Walk (0,0) -> (1,0) -> (1,1) -> (1,2)",
            javaCode: `boolean dfs(int r, int c) {
  if (r < 0 || c < 0 || r >= R || c >= C || grid[r][c] == 1) return false;
  grid[r][c] = 1; // mark visited (or use seen[][])
  path.add(new int[]{r, c});
  if (r == R - 1 && c == C - 1) return true;
  for (int[] d : DIRS) if (dfs(r + d[0], c + d[1])) return true;
  path.remove(path.size() - 1);
  return false;
}`,
            javaActiveLines: [2, 3, 6],
            pythonCode: `if not (0 <= r < R and 0 <= c < C) or maze[r][c] == 1 or (r, c) in seen:
    return False
seen.add((r, c)); path.append((r, c))
if (r, c) == (R - 1, C - 1): return True
for dr, dc in [(1,0), (0,1), (-1,0), (0,-1)]:
    if solve(r + dr, c + dc): return True`,
            pythonActiveLines: [1, 3, 5, 6],
            graphNodes: [
              { id: "(0,0)", x: 18, y: 22, state: "visited" },
              { id: "(1,0)", x: 18, y: 52, state: "visited" },
              { id: "(1,1)", x: 45, y: 52, state: "visited" },
              { id: "(1,2)", x: 70, y: 52, state: "active" },
              { id: "(0,2)", x: 70, y: 22, dist: "dead end", state: "waiting" },
              { id: "(2,3)", x: 86, y: 82, dist: "EXIT", state: "queued" },
            ],
            graphEdges: [
              { from: "(0,0)", to: "(1,0)", active: true },
              { from: "(1,0)", to: "(1,1)", active: true },
              { from: "(1,1)", to: "(1,2)", active: true },
              { from: "(1,2)", to: "(0,2)" },
              { from: "(1,2)", to: "(2,3)" },
            ],
          },
          {
            tag: "STEP",
            title: "Dead Ends Pop Off `path`, Leaving Only the True Escape Route",
            explanation:
              "If `(0, 2)` hits a wall, `solve` returns false and `path.pop()` removes `(0, 2)`. Exploring down to `(2, 2) -> (2, 3)` returns true and preserves the clean exit path!",
            readoutLabel: "Winning route",
            readoutValue: "(0,0)->(1,0)->(1,1)->(1,2)->(2,2)->(2,3)",
            javaCode: `if (dfs(r + d[0], c + d[1])) return true;
// If all 4 directions fail, undo path step:
path.remove(path.size() - 1);`,
            javaActiveLines: [1, 3],
            pythonCode: `if solve(r + dr, c + dc): return True
path.pop()  # dead end -> backtrack!`,
            pythonActiveLines: [1, 2],
            graphNodes: [
              { id: "(0,0)", x: 16, y: 22, state: "visited" },
              { id: "(1,0)", x: 16, y: 52, state: "visited" },
              { id: "(1,1)", x: 42, y: 52, state: "visited" },
              { id: "(1,2)", x: 64, y: 52, state: "visited" },
              { id: "(2,2)", x: 64, y: 82, state: "visited" },
              { id: "(2,3)", x: 86, y: 82, dist: "GOAL!", state: "active" },
            ],
            graphEdges: [
              { from: "(0,0)", to: "(1,0)", active: true },
              { from: "(1,0)", to: "(1,1)", active: true },
              { from: "(1,1)", to: "(1,2)", active: true },
              { from: "(1,2)", to: "(2,2)", active: true },
              { from: "(2,2)", to: "(2,3)", active: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Finding ANY Path Uses Backtracking; Finding SHORTEST Path Needs BFS!",
            explanation:
              "DFS backtracking returns the FIRST valid path it stumbles on, which can wind around the maze. Also, if counting ALL possible paths (like Word Search), you MUST unmark `seen` on backtrack—unlike single-path exit search.",
            readoutLabel: "Unmark rule",
            readoutValue: "1 exit path: keep seen | All paths / Word Search: unmark seen!",
            javaCode: `// Word Search / All paths MUST restore cell after exploring:
char saved = board[r][c];
board[r][c] = '#'; // mark
// ... recurse ...
board[r][c] = saved; // unmark so other paths can cross here!`,
            javaActiveLines: [3, 5],
            pythonCode: `# Word Search / All paths MUST unmark after exploring!
seen.add((r, c))
# ... recurse ...
seen.remove((r, c))  # other paths might pass through (r, c)!`,
            pythonActiveLines: [2, 4],
            graphNodes: [
              { id: "DFS", x: 30, y: 50, dist: "Any path", state: "visited" },
              { id: "BFS", x: 70, y: 50, dist: "Shortest path!", state: "active" },
            ],
            graphEdges: [
              { from: "DFS", to: "BFS", weight: "shortest?", active: true },
            ],
          },
        ],
      },
    ],
  },
  {
    moduleNumber: 12,
    title: "12. Dynamic Programming",
    lessons: [
      {
        kind: "algo",
        id: "algo-memoization",
        moduleNumber: 12,
        title: "Memoization",
        visualMode: "dp_matrix_bits",
        pythonRunnable: `memo = {}
def fib(n: int) -> int:
    if n <= 1:
        return n
    if n not in memo:
        memo[n] = fib(n - 1) + fib(n - 2)
        print(f"Computed & cached fib({n}) = {memo[n]}")
    return memo[n]

print("fib(6):", fib(6), "| cache:", memo)`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Cache Overlapping Recursive Subproblems Top-Down",
            explanation:
              "Plain `fib(n)` calls `fib(3)` and `fib(2)` exponentially many times (`O(2^n)`). Storing `memo[n]` computes each state once, slashing time from `O(2^n)` to `O(n)`!",
            readoutLabel: "Cache lookup",
            readoutValue: "memo[2]=1, memo[3]=2 computed once",
            javaCode: `int fib(int n, int[] memo) {
  if (n <= 1) return n;
  if (memo[n] != -1) return memo[n];
  return memo[n] = fib(n - 1, memo) + fib(n - 2, memo);
}`,
            javaActiveLines: [3, 4],
            pythonCode: `from functools import lru_cache
@lru_cache(maxsize=None)
def fib(n: int) -> int:
    if n <= 1: return n
    return fib(n - 1) + fib(n - 2)`,
            pythonActiveLines: [2, 5],
            matrix: {
              rowLabels: ["memo[n]"],
              colLabels: ["0", "1", "2", "3", "4", "5"],
              rows: [
                [
                  { val: 0, state: "filled" },
                  { val: 1, state: "filled" },
                  { val: 1, state: "best" },
                  { val: 2, state: "active" },
                  { val: "?", state: "empty" },
                  { val: "?", state: "empty" },
                ],
              ],
            },
          },
          {
            tag: "FILL",
            title: "Every Cache Hit Returns in O(1) Instead of Re-branching",
            explanation:
              "When `fib(5)` asks for `fib(3)` after `fib(4)` already solved it, `memo[3]` returns `2` immediately! All 6 states fill left-to-right on demand.",
            readoutLabel: "Filled memo",
            readoutValue: "memo = [0, 1, 1, 2, 3, 5] -> fib(5)=5",
            javaCode: `if (memo[n] != -1) return memo[n]; // O(1) cache hit!`,
            javaActiveLines: [1],
            pythonCode: `if n in memo: return memo[n]  # O(1) cache hit!`,
            pythonActiveLines: [1],
            matrix: {
              rowLabels: ["memo[n]"],
              colLabels: ["0", "1", "2", "3", "4", "5"],
              rows: [
                [
                  { val: 0, state: "filled" },
                  { val: 1, state: "filled" },
                  { val: 1, state: "filled" },
                  { val: 2, state: "filled" },
                  { val: 3, state: "filled" },
                  { val: 5, state: "best" },
                ],
              ],
            },
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Sentinel `-1` vs Valid `0` Answer & Deep Recursion Stack",
            explanation:
              "If a DP subproblem can legitimately evaluate to `0`, initializing `int[] memo = new int[n]` (defaults to `0`) triggers endless recomputation! Fill with `-1` (`Arrays.fill(memo, -1)`), and watch recursion depth when `n > 1000`.",
            readoutLabel: "Sentinel fix",
            readoutValue: "Arrays.fill(memo, -1) instead of default 0",
            javaCode: `Arrays.fill(memo, -1); // distinct from valid 0 result!`,
            javaActiveLines: [1],
            pythonCode: `# Clear @lru_cache between test cases if inputs change,
# or pass explicit dict memo = {} per call!`,
            pythonActiveLines: [1, 2],
            matrix: {
              rowLabels: ["init"],
              colLabels: ["0", "1", "2", "3"],
              rows: [
                [
                  { val: -1, state: "active" },
                  { val: -1, state: "active" },
                  { val: -1, state: "active" },
                  { val: -1, state: "active" },
                ],
              ],
            },
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-tabulation",
        moduleNumber: 12,
        title: "Tabulation",
        visualMode: "dp_matrix_bits",
        pythonRunnable: `def climb_stairs(n: int) -> int:
    if n <= 2:
        return n
    prev2, prev1 = 1, 2
    for step in range(3, n + 1):
        prev2, prev1 = prev1, prev1 + prev2
    return prev1

print("Ways to climb 6 stairs:", climb_stairs(6))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Build the DP Table Bottom-Up Iteratively From Base Cases",
            explanation:
              "Instead of recursing top-down with a call stack, Tabulation initializes `dp[0] = 1, dp[1] = 1` (ways to climb stairs) and fills `dp[2], dp[3], ..., dp[n]` in dependency order.",
            readoutLabel: "Base cases",
            readoutValue: "dp[0]=1, dp[1]=1 -> ready to step forward",
            javaCode: `int[] dp = new int[n + 1];
dp[0] = 1; dp[1] = 1;
for (int i = 2; i <= n; i++) {
  dp[i] = dp[i - 1] + dp[i - 2];
}`,
            javaActiveLines: [1, 2, 4],
            pythonCode: `dp = [0] * (n + 1)
dp[0], dp[1] = 1, 1
for i in range(2, n + 1):
    dp[i] = dp[i - 1] + dp[i - 2]`,
            pythonActiveLines: [1, 2, 4],
            matrix: {
              rowLabels: ["dp[i]"],
              colLabels: ["0", "1", "2", "3", "4", "5"],
              rows: [
                [
                  { val: 1, state: "best" },
                  { val: 1, state: "best" },
                  { val: 2, state: "active" },
                  { val: 0, state: "empty" },
                  { val: 0, state: "empty" },
                  { val: 0, state: "empty" },
                ],
              ],
            },
          },
          {
            tag: "FILL",
            title: "Rolling Variables Compress `O(n)` Table Space Down to `O(1)`!",
            explanation:
              "Because `dp[i]` only depends on the previous two slots (`dp[i-1]` and `dp[i-2]`), replace the whole array with two rolling ints `prev2, prev1`—no array allocation, zero stack overflow risk!",
            readoutLabel: "Space optimization",
            readoutValue: "dp[5] = 8 ways in O(n) time, O(1) space",
            javaCode: `int prev2 = 1, prev1 = 1;
for (int i = 2; i <= n; i++) {
  int cur = prev1 + prev2;
  prev2 = prev1; prev1 = cur;
}
return prev1;`,
            javaActiveLines: [3, 4],
            pythonCode: `prev2, prev1 = 1, 1
for _ in range(2, n + 1):
    prev2, prev1 = prev1, prev1 + prev2`,
            pythonActiveLines: [2, 3],
            matrix: {
              rowLabels: ["dp[i]"],
              colLabels: ["0", "1", "2", "3", "4", "5"],
              rows: [
                [
                  { val: 1, state: "filled" },
                  { val: 1, state: "filled" },
                  { val: 2, state: "filled" },
                  { val: 3, state: "filled" },
                  { val: 5, state: "filled" },
                  { val: 8, state: "best" },
                ],
              ],
            },
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Guard `n == 0` or `n == 1` Before Indexing `dp[1]`",
            explanation:
              "Allocating `new int[n + 1]` and setting `dp[1] = 1` crashes with ArrayIndexOutOfBounds if `n == 0`! Check base constraints before accessing `dp[1]`.",
            readoutLabel: "Bounds guard",
            readoutValue: "if (n <= 1) return 1 before dp[1] write",
            javaCode: `if (n <= 1) return 1; // avoids OOB if only dp[0] allocated!`,
            javaActiveLines: [1],
            pythonCode: `if n <= 1: return 1`,
            pythonActiveLines: [1],
            matrix: {
              rowLabels: ["n=0"],
              colLabels: ["dp[0]"],
              rows: [
                [{ val: 1, state: "best" }],
              ],
            },
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-grid-paths",
        moduleNumber: 12,
        title: "Grid Paths",
        visualMode: "dp_matrix_bits",
        pythonRunnable: `def unique_paths(rows: int, cols: int) -> int:
    dp = [[1] * cols for _ in range(rows)]
    for r in range(1, rows):
        for c in range(1, cols):
            dp[r][c] = dp[r - 1][c] + dp[r][c - 1]
    return dp[-1][-1]

print("3x4 unique grid paths:", unique_paths(3, 4))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "First Row & First Column Each Have Only 1 Straight Path",
            explanation:
              "Moving only Right or Down, every cell along row 0 can only be reached by walking right (`1` way), and every cell in column 0 only by walking down (`1` way).",
            readoutLabel: "Base borders",
            readoutValue: "Row 0 = [1, 1, 1, 1] | Col 0 = [1, 1, 1]",
            javaCode: `int[][] dp = new int[R][C];
for (int r = 0; r < R; r++) dp[r][0] = 1;
for (int c = 0; c < C; c++) dp[0][c] = 1;`,
            javaActiveLines: [2, 3],
            pythonCode: `dp = [[1] * C for _ in range(R)]`,
            pythonActiveLines: [1],
            matrix: {
              rowLabels: ["r0", "r1", "r2"],
              colLabels: ["c0", "c1", "c2", "c3"],
              rows: [
                [{ val: 1, state: "best" }, { val: 1, state: "best" }, { val: 1, state: "best" }, { val: 1, state: "best" }],
                [{ val: 1, state: "best" }, { val: 0, state: "empty" }, { val: 0, state: "empty" }, { val: 0, state: "empty" }],
                [{ val: 1, state: "best" }, { val: 0, state: "empty" }, { val: 0, state: "empty" }, { val: 0, state: "empty" }],
              ],
            },
          },
          {
            tag: "FILL",
            title: "Each Cell Sums Its Top Neighbor + Left Neighbor",
            explanation:
              "To land at `(r, c)`, you must step from `(r-1, c)` above OR `(r, c-1)` left: `dp[r][c] = dp[r-1][c] + dp[r][c-1]`. Bottom-right `(2, 3)` accumulates `10` paths!",
            readoutLabel: "Total paths (3x4)",
            readoutValue: "dp[2][3] = 4 + 6 = 10 unique paths",
            javaCode: `for (int r = 1; r < R; r++) {
  for (int c = 1; c < C; c++) {
    dp[r][c] = dp[r - 1][c] + dp[r][c - 1];
  }
}
return dp[R - 1][C - 1];`,
            javaActiveLines: [3, 6],
            pythonCode: `for r in range(1, R):
    for c in range(1, C):
        dp[r][c] = dp[r - 1][c] + dp[r][c - 1]
return dp[-1][-1]`,
            pythonActiveLines: [3, 4],
            matrix: {
              rowLabels: ["r0", "r1", "r2"],
              colLabels: ["c0", "c1", "c2", "c3"],
              rows: [
                [{ val: 1, state: "filled" }, { val: 1, state: "filled" }, { val: 1, state: "filled" }, { val: 1, state: "filled" }],
                [{ val: 1, state: "filled" }, { val: 2, state: "filled" }, { val: 3, state: "filled" }, { val: 4, state: "active" }],
                [{ val: 1, state: "filled" }, { val: 3, state: "filled" }, { val: 6, state: "active" }, { val: 10, state: "best" }],
              ],
            },
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Obstacles Along Row 0 or Col 0 Block Everything Behind Them!",
            explanation:
              "When a grid has blocked cells (`obstacle[r][c] == 1`), prefilling row 0 with `1` is WRONG! Any cell after an obstacle in row 0 becomes `0` too (`dp[r][c] = 0`).",
            readoutLabel: "Obstacle rule",
            readoutValue: "If grid[0][1]==1 -> grid[0][2..C-1] also become 0!",
            javaCode: `if (grid[r][c] == 1) dp[r][c] = 0;
else if (r == 0 && c == 0) dp[r][c] = 1;
else dp[r][c] = (r > 0 ? dp[r-1][c] : 0) + (c > 0 ? dp[r][c-1] : 0);`,
            javaActiveLines: [1, 2, 3],
            pythonCode: `if grid[r][c] == 1: dp[r][c] = 0  # blocks downstream cells too!`,
            pythonActiveLines: [1],
            matrix: {
              rowLabels: ["r0", "r1"],
              colLabels: ["c0", "c1(X)", "c2"],
              rows: [
                [{ val: 1, state: "filled" }, { val: "X", state: "active" }, { val: 0, state: "empty" }],
                [{ val: 1, state: "filled" }, { val: 1, state: "filled" }, { val: 1, state: "best" }],
              ],
            },
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-knapsack",
        moduleNumber: 12,
        title: "Knapsack",
        visualMode: "dp_matrix_bits",
        pythonRunnable: `weights = [1, 3, 4]
values  = [15, 20, 30]
cap = 4
dp = [0] * (cap + 1)
for w, v in zip(weights, values):
    for c in range(cap, w - 1, -1):  # backward for 0/1!
        dp[c] = max(dp[c], dp[c - w] + v)
print("Max 0/1 knapsack value (cap=4):", dp[cap])`,
        steps: [
          {
            tag: "CONCEPT",
            title: "For Each Item: Skip It vs Take It (Plus Remaining Capacity)",
            explanation:
              "Given items `(w=1, v=15)`, `(w=3, v=20)`, `(w=4, v=30)` and bag capacity `4`: for every item `i` and capacity `c`, compare skipping (`dp[i-1][c]`) vs taking (`v + dp[i-1][c - w]`).",
            readoutLabel: "After item 1 (w=1,v=15)",
            readoutValue: "Every capacity >= 1 holds value 15",
            javaCode: `int[][] dp = new int[n + 1][cap + 1];
for (int i = 1; i <= n; i++) {
  for (int c = 0; c <= cap; c++) {
    dp[i][c] = dp[i - 1][c];
    if (c >= w[i - 1])
      dp[i][c] = Math.max(dp[i][c], dp[i - 1][c - w[i - 1]] + v[i - 1]);
  }
}`,
            javaActiveLines: [4, 5, 6],
            pythonCode: `dp = [[0] * (cap + 1) for _ in range(n + 1)]
for i in range(1, n + 1):
    w, v = weights[i - 1], values[i - 1]
    for c in range(cap + 1):
        dp[i][c] = dp[i - 1][c]
        if c >= w:
            dp[i][c] = max(dp[i][c], dp[i - 1][c - w] + v)`,
            pythonActiveLines: [5, 6, 7],
            matrix: {
              rowLabels: ["none", "w1:15", "w3:20", "w4:30"],
              colLabels: ["c0", "c1", "c2", "c3", "c4"],
              rows: [
                [{ val: 0, state: "filled" }, { val: 0, state: "filled" }, { val: 0, state: "filled" }, { val: 0, state: "filled" }, { val: 0, state: "filled" }],
                [{ val: 0, state: "filled" }, { val: 15, state: "active" }, { val: 15, state: "active" }, { val: 15, state: "active" }, { val: 15, state: "active" }],
                [{ val: 0, state: "empty" }, { val: 0, state: "empty" }, { val: 0, state: "empty" }, { val: 0, state: "empty" }, { val: 0, state: "empty" }],
                [{ val: 0, state: "empty" }, { val: 0, state: "empty" }, { val: 0, state: "empty" }, { val: 0, state: "empty" }, { val: 0, state: "empty" }],
              ],
            },
          },
          {
            tag: "FILL",
            title: "Combined `(w=1, v=15) + (w=3, v=20) = 35` Beats Single `(w=4, v=30)`!",
            explanation:
              "At row `w3:20` and `c=4`, taking `w=3` leaves `c=1` (`dp[1][1]=15`) -> `20 + 15 = 35`! Row `w4:30` keeps `max(35, 30) = 35`.",
            readoutLabel: "Optimal knapsack",
            readoutValue: "dp[3][4] = 35 (items w=1 and w=3)",
            javaCode: `// Item (w=3, v=20) + previous dp[c-3]=15 -> 35 beats item (w=4, v=30)!`,
            javaActiveLines: [1],
            pythonCode: `# 1D compressed form: loop c BACKWARD so each item used at most once:
for w, v in zip(weights, values):
    for c in range(cap, w - 1, -1):
        dp[c] = max(dp[c], dp[c - w] + v)`,
            pythonActiveLines: [3, 4],
            matrix: {
              rowLabels: ["none", "w1:15", "w3:20", "w4:30"],
              colLabels: ["c0", "c1", "c2", "c3", "c4"],
              rows: [
                [{ val: 0, state: "filled" }, { val: 0, state: "filled" }, { val: 0, state: "filled" }, { val: 0, state: "filled" }, { val: 0, state: "filled" }],
                [{ val: 0, state: "filled" }, { val: 15, state: "filled" }, { val: 15, state: "filled" }, { val: 15, state: "filled" }, { val: 15, state: "filled" }],
                [{ val: 0, state: "filled" }, { val: 15, state: "filled" }, { val: 15, state: "filled" }, { val: 20, state: "filled" }, { val: 35, state: "best" }],
                [{ val: 0, state: "filled" }, { val: 15, state: "filled" }, { val: 15, state: "filled" }, { val: 20, state: "filled" }, { val: 35, state: "best" }],
              ],
            },
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: 1D Space Compression Must Iterate Capacity BACKWARD for 0/1!",
            explanation:
              "In a 1D `dp[c]` array, looping `c` forward (`w..cap`) lets the current item read an already-updated `dp[c - w]`—reusing the SAME item multiple times (turning 0/1 into Unbounded Knapsack!).",
            readoutLabel: "Loop direction",
            readoutValue: "0/1 Knapsack: c backward | Unbounded: c forward",
            javaCode: `// 0/1 Knapsack (each item ONCE): iterate c BACKWARD!
for (int c = cap; c >= w; c--) dp[c] = Math.max(dp[c], dp[c - w] + v);`,
            javaActiveLines: [2],
            pythonCode: `# 0/1 (at most 1 copy): range(cap, w - 1, -1)
# Unbounded (unlimited copies): range(w, cap + 1)`,
            pythonActiveLines: [1, 2],
            matrix: {
              rowLabels: ["0/1 (<-)", "Unb (->)"],
              colLabels: ["c1", "c2", "c3", "c4"],
              rows: [
                [{ val: 15, state: "filled" }, { val: 15, state: "filled" }, { val: 20, state: "filled" }, { val: 35, state: "best" }],
                [{ val: 15, state: "active" }, { val: 30, state: "active" }, { val: 45, state: "active" }, { val: 60, state: "active" }],
              ],
            },
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-coin-change",
        moduleNumber: 12,
        title: "Coin Change",
        visualMode: "dp_matrix_bits",
        pythonRunnable: `def coin_change(coins: list[int], amount: int) -> int:
    INF = amount + 1
    dp = [INF] * (amount + 1)
    dp[0] = 0
    for a in range(1, amount + 1):
        for c in coins:
            if a >= c:
                dp[a] = min(dp[a], dp[a - c] + 1)
    return -1 if dp[amount] == INF else dp[amount]

print("Min coins for 6 with [1,3,4]:", coin_change([1, 3, 4], 6))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Build Minimum Coins for Every Amount `0..amount`",
            explanation:
              "For `[1, 3, 4]` targeting `6`, set `dp[0] = 0` and all other slots to `INF` (`amount + 1`). Each amount `a` tests `min(dp[a - c] + 1)` across all coins `c <= a`.",
            readoutLabel: "Fill dp[0..3]",
            readoutValue: "dp[0]=0, dp[1]=1, dp[2]=2, dp[3]=1 (one 3-coin!)",
            javaCode: `int[] dp = new int[amount + 1];
Arrays.fill(dp, amount + 1);
dp[0] = 0;
for (int a = 1; a <= amount; a++) {
  for (int c : coins) if (a >= c) dp[a] = Math.min(dp[a], dp[a - c] + 1);
}`,
            javaActiveLines: [2, 3, 5],
            pythonCode: `dp = [amount + 1] * (amount + 1)
dp[0] = 0
for a in range(1, amount + 1):
    for c in coins:
        if a >= c:
            dp[a] = min(dp[a], dp[a - c] + 1)`,
            pythonActiveLines: [1, 2, 6],
            matrix: {
              rowLabels: ["min coins"],
              colLabels: ["0", "1", "2", "3", "4", "5", "6"],
              rows: [
                [
                  { val: 0, state: "filled" },
                  { val: 1, state: "filled" },
                  { val: 2, state: "filled" },
                  { val: 1, state: "best" },
                  { val: 7, state: "empty" },
                  { val: 7, state: "empty" },
                  { val: 7, state: "empty" },
                ],
              ],
            },
          },
          {
            tag: "FILL",
            title: "At Amount `6`, `dp[6 - 3] + 1 = 2` Beats `dp[6 - 4] + 1 = 3`!",
            explanation:
              "Testing coin 4 checks `dp[2] + 1 = 3`. Testing coin 3 checks `dp[3] + 1 = 2`! Unlike Greedy, DP guarantees the true global minimum of `2` coins.",
            readoutLabel: "Result dp[6]",
            readoutValue: "dp[6] = 2 coins (3 + 3)",
            javaCode: `return dp[amount] > amount ? -1 : dp[amount]; // 2`,
            javaActiveLines: [1],
            pythonCode: `return -1 if dp[amount] > amount else dp[amount]  # 2`,
            pythonActiveLines: [1],
            matrix: {
              rowLabels: ["min coins"],
              colLabels: ["0", "1", "2", "3", "4", "5", "6"],
              rows: [
                [
                  { val: 0, state: "filled" },
                  { val: 1, state: "filled" },
                  { val: 2, state: "filled" },
                  { val: 1, state: "filled" },
                  { val: 1, state: "filled" },
                  { val: 2, state: "filled" },
                  { val: 2, state: "best" },
                ],
              ],
            },
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Counting Combinations vs Permutations Swaps the Loop Order!",
            explanation:
              "For *minimum coins*, loop order doesn't matter. For *number of ways*: `for coin in coins` OUTER counts unique combinations (`1+2` == `2+1`), whereas `for amount` OUTER counts ordered permutations (`1+2` != `2+1`)!",
            readoutLabel: "Loop order rule",
            readoutValue: "Combinations: coins outer | Permutations: amount outer",
            javaCode: `// Avoid Integer.MAX_VALUE + 1 overflow -> use amount + 1 as INF!
int INF = amount + 1;`,
            javaActiveLines: [2],
            pythonCode: `# Unique combinations (Coin Change II): put \`for c in coins:\` OUTER!
for c in coins:
    for a in range(c, amount + 1): ways[a] += ways[a - c]`,
            pythonActiveLines: [2, 3],
            matrix: {
              rowLabels: ["ways([1,2])"],
              colLabels: ["a=0", "a=1", "a=2", "a=3"],
              rows: [
                [
                  { val: 1, state: "filled" },
                  { val: 1, state: "filled" },
                  { val: 2, state: "filled" },
                  { val: 2, state: "best" },
                ],
              ],
            },
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-longest-increasing-subsequence",
        moduleNumber: 12,
        title: "Longest Increasing Subsequence",
        visualMode: "dp_matrix_bits",
        pythonRunnable: `import bisect

def lis_nlogn(nums: list[int]) -> int:
    tails = []
    for x in nums:
        idx = bisect.bisect_left(tails, x)
        if idx == len(tails):
            tails.append(x)
        else:
            tails[idx] = x
    return len(tails)

arr = [10, 9, 2, 5, 3, 7, 101]
print("LIS length:", lis_nlogn(arr))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "O(n²) DP: Best Subsequence Ending at Index `i`",
            explanation:
              "Subsequences may skip elements (preserving left-to-right order). Let `dp[i]` be the longest strictly increasing subsequence ending AT `nums[i]`, scanning earlier `j < i` where `nums[j] < nums[i]`.",
            readoutLabel: "DP on [10, 9, 2, 5, 3, 7]",
            readoutValue: "dp = [1, 1, 1, 2, 2, 3]",
            javaCode: `int[] dp = new int[n];
Arrays.fill(dp, 1);
for (int i = 0; i < n; i++) {
  for (int j = 0; j < i; j++) {
    if (nums[j] < nums[i]) dp[i] = Math.max(dp[i], dp[j] + 1);
  }
}`,
            javaActiveLines: [3, 4, 5],
            pythonCode: `dp = [1] * len(nums)
for i in range(len(nums)):
    for j in range(i):
        if nums[j] < nums[i]:
            dp[i] = max(dp[i], dp[j] + 1)`,
            pythonActiveLines: [2, 4, 5],
            matrix: {
              rowLabels: ["nums", "dp[i]"],
              colLabels: ["10", "9", "2", "5", "3", "7"],
              rows: [
                [{ val: 10, state: "filled" }, { val: 9, state: "filled" }, { val: 2, state: "filled" }, { val: 5, state: "filled" }, { val: 3, state: "filled" }, { val: 7, state: "active" }],
                [{ val: 1, state: "filled" }, { val: 1, state: "filled" }, { val: 1, state: "filled" }, { val: 2, state: "filled" }, { val: 2, state: "filled" }, { val: 3, state: "best" }],
              ],
            },
          },
          {
            tag: "FILL",
            title: "Patience Sorting + Binary Search Speeds LIS to O(n log n)!",
            explanation:
              "Maintain `tails[k]` = smallest possible tail of an increasing subsequence of length `k + 1`. When `3` arrives after `[2, 5]`, binary search replaces `5` with `3` -> `[2, 3]`, opening room for `7`!",
            readoutLabel: "Patience tails",
            readoutValue: "[2, 3, 7, 101] -> length = 4",
            javaCode: `List<Integer> tails = new ArrayList<>();
for (int x : nums) {
  int pos = Collections.binarySearch(tails, x);
  if (pos < 0) pos = -(pos + 1);
  if (pos == tails.size()) tails.add(x);
  else tails.set(pos, x);
}`,
            javaActiveLines: [3, 5, 6],
            pythonCode: `tails = []
for x in nums:
    idx = bisect_left(tails, x)
    if idx == len(tails): tails.append(x)
    else: tails[idx] = x`,
            pythonActiveLines: [3, 4, 5],
            matrix: {
              rowLabels: ["tails"],
              colLabels: ["len1", "len2", "len3", "len4"],
              rows: [
                [
                  { val: 2, state: "filled" },
                  { val: 3, state: "filled" },
                  { val: 7, state: "filled" },
                  { val: 101, state: "best" },
                ],
              ],
            },
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: `tails` Gives Length Only — Not Always the Actual Elements!",
            explanation:
              "Replacing `5` with `3` or `[10, 2]` can leave `[2, 5]` overwritten so `tails` is NOT always a valid subsequence in order (just its exact length!). Also use `bisect_left` for strictly increasing (`<`), `bisect_right` for non-decreasing (`<=`).",
            readoutLabel: "Strict vs <= ",
            readoutValue: "bisect_left (strict <) | bisect_right (<=)",
            javaCode: `// Answer for O(n^2) DP is max(dp), NOT dp[n - 1]!
int best = 0; for (int v : dp) best = Math.max(best, v);`,
            javaActiveLines: [2],
            pythonCode: `# For O(n^2) DP, return max(dp), NOT dp[-1]!
# For n log n, bisect_left enforces strictly increasing.`,
            pythonActiveLines: [1, 2],
            matrix: {
              rowLabels: ["check"],
              colLabels: ["max(dp)", "dp[-1]"],
              rows: [
                [{ val: "CORRECT", state: "best" }, { val: "BUG!", state: "empty" }],
              ],
            },
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-sequences",
        moduleNumber: 12,
        title: "Sequences",
        visualMode: "dp_matrix_bits",
        pythonRunnable: `def lcs(a: str, b: str) -> int:
    m, n = len(a), len(b)
    dp = [[0] * (n + 1) for _ in range(m + 1)]
    for i in range(1, m + 1):
        for j in range(1, n + 1):
            if a[i - 1] == b[j - 1]:
                dp[i][j] = 1 + dp[i - 1][j - 1]
            else:
                dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])
    return dp[m][n]

print("LCS('abcde', 'ace'):", lcs("abcde", "ace"))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Longest Common Subsequence (LCS) Compares Two Strings on a 2D Grid",
            explanation:
              "Put string `a` (`'abc'`) along rows and `b` (`'ac'`) along columns, padded with an empty `''` row/col of 0s. `dp[i][j]` is the LCS of `a[:i]` and `b[:j]`.",
            readoutLabel: "Grid setup",
            readoutValue: "Empty prefix row & col initialized to 0",
            javaCode: `int[][] dp = new int[m + 1][n + 1];
for (int i = 1; i <= m; i++) {
  for (int j = 1; j <= n; j++) {
    if (a.charAt(i - 1) == b.charAt(j - 1))
      dp[i][j] = 1 + dp[i - 1][j - 1];
    else
      dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
  }
}`,
            javaActiveLines: [1, 4, 5],
            pythonCode: `dp = [[0] * (n + 1) for _ in range(m + 1)]
for i in range(1, m + 1):
    for j in range(1, n + 1):
        if a[i - 1] == b[j - 1]:
            dp[i][j] = 1 + dp[i - 1][j - 1]
        else:
            dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])`,
            pythonActiveLines: [1, 4, 5],
            matrix: {
              rowLabels: ["''", "a", "b", "c"],
              colLabels: ["''", "a", "c"],
              rows: [
                [{ val: 0, state: "filled" }, { val: 0, state: "filled" }, { val: 0, state: "filled" }],
                [{ val: 0, state: "filled" }, { val: 1, state: "best" }, { val: 1, state: "filled" }],
                [{ val: 0, state: "empty" }, { val: 0, state: "empty" }, { val: 0, state: "empty" }],
                [{ val: 0, state: "empty" }, { val: 0, state: "empty" }, { val: 0, state: "empty" }],
              ],
            },
          },
          {
            tag: "FILL",
            title: "Match Takes Diagonal `+1`; Mismatch Takes `max(Top, Left)`",
            explanation:
              "When `a[i-1] == b[j-1]` (`'a'=='a'` and `'c'=='c'`), add 1 to diagonal `dp[i-1][j-1]`. Otherwise drop one character from either string: `max(dp[i-1][j], dp[i][j-1])` -> LCS('abc', 'ac') = 2!",
            readoutLabel: "Final LCS",
            readoutValue: "dp[3][2] = 2 ('ac')",
            javaCode: `return dp[m][n]; // LCS("abc", "ac") = 2`,
            javaActiveLines: [1],
            pythonCode: `return dp[m][n]  # LCS("abc", "ac") = 2`,
            pythonActiveLines: [1],
            matrix: {
              rowLabels: ["''", "a", "b", "c"],
              colLabels: ["''", "a", "c"],
              rows: [
                [{ val: 0, state: "filled" }, { val: 0, state: "filled" }, { val: 0, state: "filled" }],
                [{ val: 0, state: "filled" }, { val: 1, state: "filled" }, { val: 1, state: "filled" }],
                [{ val: 0, state: "filled" }, { val: 1, state: "filled" }, { val: 1, state: "filled" }],
                [{ val: 0, state: "filled" }, { val: 1, state: "filled" }, { val: 2, state: "best" }],
              ],
            },
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Subsequence Allows Gaps, Substring Must Stay Connected!",
            explanation:
              "If a question asks for Longest Common SUBSTRING (unbroken side-by-side letters!), any mismatch MUST reset `dp[i][j] = 0`, and your final answer is the highest number anywhere in the grid.",
            readoutLabel: "Subseq vs Substr",
            readoutValue: "Subsequence mismatch: max(up, left) | Substring: reset 0",
            javaCode: `// Longest Common SUBSTRING (contiguous) mismatch resets to 0:
if (a.charAt(i-1) == b.charAt(j-1)) dp[i][j] = 1 + dp[i-1][j-1];
else dp[i][j] = 0;`,
            javaActiveLines: [3],
            pythonCode: `# Longest Common SUBSTRING resets to 0 on mismatch!
dp[i][j] = 1 + dp[i - 1][j - 1] if a[i - 1] == b[j - 1] else 0`,
            pythonActiveLines: [2],
            matrix: {
              rowLabels: ["Subseq", "Substr"],
              colLabels: ["match", "mismatch", "answer"],
              rows: [
                [{ val: "1+diag", state: "filled" }, { val: "max(U,L)", state: "active" }, { val: "dp[m][n]", state: "best" }],
                [{ val: "1+diag", state: "filled" }, { val: "0", state: "active" }, { val: "max cell", state: "best" }],
              ],
            },
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-edit-distance",
        moduleNumber: 12,
        title: "Edit Distance",
        visualMode: "dp_matrix_bits",
        pythonRunnable: `def min_edit(w1: str, w2: str) -> int:
    m, n = len(w1), len(w2)
    dp = [[0] * (n + 1) for _ in range(m + 1)]
    for i in range(m + 1): dp[i][0] = i
    for j in range(n + 1): dp[0][j] = j
    for i in range(1, m + 1):
        for j in range(1, n + 1):
            if w1[i - 1] == w2[j - 1]:
                dp[i][j] = dp[i - 1][j - 1]
            else:
                dp[i][j] = 1 + min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1])
    return dp[m][n]

print("Edit distance 'cat' -> 'cut':", min_edit("cat", "cut"))
print("Edit distance 'horse' -> 'ros':", min_edit("horse", "ros"))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Base Cases: Converting to/from Empty String Costs `i` or `j` Edits",
            explanation:
              "To convert `'cat'` to `''`, delete all 3 chars (`dp[i][0] = i`). To convert `''` to `'cut'`, insert all 3 chars (`dp[0][j] = j`).",
            readoutLabel: "Base borders",
            readoutValue: "Row 0 = [0,1,2,3] | Col 0 = [0,1,2,3]",
            javaCode: `int[][] dp = new int[m + 1][n + 1];
for (int i = 0; i <= m; i++) dp[i][0] = i;
for (int j = 0; j <= n; j++) dp[0][j] = j;`,
            javaActiveLines: [2, 3],
            pythonCode: `dp = [[0] * (n + 1) for _ in range(m + 1)]
for i in range(m + 1): dp[i][0] = i
for j in range(n + 1): dp[0][j] = j`,
            pythonActiveLines: [2, 3],
            matrix: {
              rowLabels: ["''", "c", "a", "t"],
              colLabels: ["''", "c", "u", "t"],
              rows: [
                [{ val: 0, state: "best" }, { val: 1, state: "best" }, { val: 2, state: "best" }, { val: 3, state: "best" }],
                [{ val: 1, state: "best" }, { val: 0, state: "empty" }, { val: 0, state: "empty" }, { val: 0, state: "empty" }],
                [{ val: 2, state: "best" }, { val: 0, state: "empty" }, { val: 0, state: "empty" }, { val: 0, state: "empty" }],
                [{ val: 3, state: "best" }, { val: 0, state: "empty" }, { val: 0, state: "empty" }, { val: 0, state: "empty" }],
              ],
            },
          },
          {
            tag: "FILL",
            title: "3 Transitions Map to 3 Neighbor Cells: Delete, Insert, Replace",
            explanation:
              "Equal letters cost `0` (`dp[i-1][j-1]`). Mismatch takes `1 + min(dp[i-1][j] Delete, dp[i][j-1] Insert, dp[i-1][j-1] Replace)`. Converting `'cat'` -> `'cut'` replaces `'a'` -> `'u'` for total `1` edit!",
            readoutLabel: "Edit distance",
            readoutValue: "dp[3][3] = 1 edit ('a' -> 'u')",
            javaCode: `if (w1.charAt(i - 1) == w2.charAt(j - 1)) {
  dp[i][j] = dp[i - 1][j - 1]; // free match!
} else {
  dp[i][j] = 1 + Math.min(dp[i - 1][j],
                 Math.min(dp[i][j - 1], dp[i - 1][j - 1]));
}`,
            javaActiveLines: [2, 4, 5],
            pythonCode: `if w1[i - 1] == w2[j - 1]:
    dp[i][j] = dp[i - 1][j - 1]
else:
    dp[i][j] = 1 + min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1])`,
            pythonActiveLines: [2, 4],
            matrix: {
              rowLabels: ["''", "c", "a", "t"],
              colLabels: ["''", "c", "u", "t"],
              rows: [
                [{ val: 0, state: "filled" }, { val: 1, state: "filled" }, { val: 2, state: "filled" }, { val: 3, state: "filled" }],
                [{ val: 1, state: "filled" }, { val: 0, state: "filled" }, { val: 1, state: "filled" }, { val: 2, state: "filled" }],
                [{ val: 2, state: "filled" }, { val: 1, state: "filled" }, { val: 1, state: "active" }, { val: 2, state: "filled" }],
                [{ val: 3, state: "filled" }, { val: 2, state: "filled" }, { val: 2, state: "filled" }, { val: 1, state: "best" }],
              ],
            },
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Forgetting Row 0 / Col 0 Initialization Leaves Zeros Inside Table!",
            explanation:
              "In LCS row 0 and col 0 are `0`, so people forget that in Edit Distance row 0 is `[0, 1, 2, ...]` and col 0 is `[0, 1, 2, ...]`! Leaving them `0` makes `dp` think inserting/deleting characters is free.",
            readoutLabel: "Cost borders",
            readoutValue: "dp[i][0]=i, dp[0][j]=j (NOT zeros like LCS!)",
            javaCode: `// Must initialize border costs to i and j, NOT 0!
for (int i = 0; i <= m; i++) dp[i][0] = i;
for (int j = 0; j <= n; j++) dp[0][j] = j;`,
            javaActiveLines: [2, 3],
            pythonCode: `# Remember: empty-prefix conversions cost i deletes / j inserts!
for i in range(m + 1): dp[i][0] = i
for j in range(n + 1): dp[0][j] = j`,
            pythonActiveLines: [2, 3],
            matrix: {
              rowLabels: ["border"],
              colLabels: ["dp[i][0]", "dp[0][j]"],
              rows: [
                [{ val: "i", state: "best" }, { val: "j", state: "best" }],
              ],
            },
          },
        ],
      },
    ],
  },
  {
    moduleNumber: 13,
    title: "13. Bit Manipulation",
    lessons: [
      {
        kind: "algo",
        id: "algo-bits-and-masks",
        moduleNumber: 13,
        title: "Bits & Masks",
        visualMode: "dp_matrix_bits",
        pythonRunnable: `mask = 0b0101  # flags 0 and 2 active
print(f"Start mask: {mask:04b}")
mask |= (1 << 1)   # set bit 1
print(f"Set bit 1 : {mask:04b}")
print("Bit 2 on? :", bool(mask & (1 << 2)))
mask &= ~(1 << 0)  # clear bit 0
print(f"Clr bit 0 : {mask:04b}")`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Use `(1 << k)` as a Single-Bit Probe or Flag",
            explanation:
              "Shifting `1` left by `k` puts a single `1` at bit position `k` (`1 << 2 == 0b0100`). Checking `(x & (1 << k)) != 0` tests if bit `k` is set in 1 CPU cycle!",
            readoutLabel: "Test bit 2 of 0101",
            readoutValue: "0101 & 0100 = 0100 (non-zero -> TRUE)",
            javaCode: `int mask = 0b0101;
boolean isSet = (mask & (1 << 2)) != 0; // true`,
            javaActiveLines: [1, 2],
            pythonCode: `mask = 0b0101
is_set = (mask & (1 << 2)) != 0  # True`,
            pythonActiveLines: [1, 2],
            bits: {
              label: "Check Bit 2",
              bitRowA: "0 1 0 1  (mask=5)",
              bitRowB: "0 1 0 0  (1<<2)",
              resultRow: "0 1 0 0  (!= 0 -> ON)",
              opLabel: "BITWISE AND (&)",
            },
          },
          {
            tag: "FILL",
            title: "Set with `|=`, Toggle with `^=`, Clear with `&= ~(...)`",
            explanation:
              "Bitwise OR `mask |= (1 << 1)` turns bit 1 ON. Bitwise XOR `mask ^= (1 << k)` flips bit `k`. AND with inverted mask `mask &= ~(1 << 0)` clears bit 0!",
            readoutLabel: "Set bit 1",
            readoutValue: "0101 | 0010 = 0111",
            javaCode: `mask |= (1 << 1);   // set bit 1 -> 0111
mask &= ~(1 << 0);  // clear bit 0 -> 0110
mask ^= (1 << 3);   // toggle bit 3 -> 1110`,
            javaActiveLines: [1, 2, 3],
            pythonCode: `mask |= (1 << 1)    # set bit 1 -> 0111
mask &= ~(1 << 0)   # clear bit 0 -> 0110
mask ^= (1 << 3)    # toggle bit 3 -> 1110`,
            pythonActiveLines: [1, 2, 3],
            bits: {
              label: "Set Bit 1",
              bitRowA: "0 1 0 1  (mask)",
              bitRowB: "0 0 1 0  (1<<1)",
              resultRow: "0 1 1 1  (new mask)",
              opLabel: "BITWISE OR (|)",
            },
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Java Operator Precedence & Signed `>>` vs Unsigned `>>>`",
            explanation:
              "In Java/C/C++/JS, `==` binds tighter than `&`, so `x & 1 == 0` parses as `x & (1 == 0)` (in Python `&` binds tighter than `==`). Always wrap `(x & mask) != 0`. In Java use `>>>` for logical unsigned right shift.",
            readoutLabel: "Precedence rule",
            readoutValue: "Wrap (x & mask) in parentheses ALWAYS!",
            javaCode: `// TRAP: if (x & 1 == 0) fails to compile in Java!
if ((x & 1) == 0) { /* even */ }
int unsignedShift = x >>> 1; // shifts in 0 at sign bit!`,
            javaActiveLines: [2, 3],
            pythonCode: `# In Python, & binds tighter than == (unlike Java/C/C++/JS); still parenthesize for clarity!
is_even = (x & 1) == 0`,
            pythonActiveLines: [2],
            bits: {
              label: "Always Parenthesize",
              bitRowA: "1 0 1 0  (x=10)",
              bitRowB: "0 0 0 1  (mask=1)",
              resultRow: "0 0 0 0  ((x & 1) == 0)",
              opLabel: "EVEN CHECK",
            },
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-bit-tricks",
        moduleNumber: 13,
        title: "Bit Tricks",
        visualMode: "dp_matrix_bits",
        pythonRunnable: `nums = [4, 1, 2, 1, 2]
unique = 0
for x in nums:
    unique ^= x
print("Single unique via XOR:", unique)

n = 0b101100
popcount = 0
while n:
    n &= (n - 1)  # Brian Kernighan clears lowest set bit!
    popcount += 1
print("Set bits in 0b101100:", popcount)`,
        steps: [
          {
            tag: "CONCEPT",
            title: "XOR Cancels Paired Numbers: `a ^ a = 0` and `a ^ 0 = a`",
            explanation:
              "XOR is associative and commutative. XORing `[4, 1, 2, 1, 2]` cancels `1 ^ 1 = 0` and `2 ^ 2 = 0`, leaving `4 ^ 0 = 4` in O(n) time and O(1) space!",
            readoutLabel: "XOR cancellation",
            readoutValue: "4 ^ (1^1) ^ (2^2) = 4",
            javaCode: `int ans = 0;
for (int x : nums) ans ^= x; // duplicates cancel to 0!
return ans;`,
            javaActiveLines: [2],
            pythonCode: `ans = 0
for x in nums:
    ans ^= x  # duplicates cancel to 0!`,
            pythonActiveLines: [3],
            bits: {
              label: "XOR Self-Cancel",
              bitRowA: "0 1 0 1  (5)",
              bitRowB: "0 1 0 1  (5)",
              resultRow: "0 0 0 0  (5 ^ 5 = 0)",
              opLabel: "XOR (^)",
            },
          },
          {
            tag: "STEP",
            title: "Brian Kernighan's `n & (n - 1)` Drops the Lowest Set `1` Bit",
            explanation:
              "Subtracting 1 flips the lowest `1` to `0` and trailing zeros to `1`. ANDing `n & (n - 1)` wipes ONLY that lowest `1` bit—counting set bits in O(popcount) steps and checking powers of 2 in O(1) (`n > 0 && (n & (n - 1)) == 0`)!",
            readoutLabel: "Power-of-2 check",
            readoutValue: "8 & 7 = 1000 & 0111 = 0000 -> Power of 2!",
            javaCode: `boolean isPow2 = n > 0 && (n & (n - 1)) == 0;
int lowestBit = n & -n; // isolates lowest set bit!`,
            javaActiveLines: [1, 2],
            pythonCode: `is_pow2 = n > 0 and (n & (n - 1)) == 0
lowest_bit = n & -n  # isolates lowest set bit!`,
            pythonActiveLines: [1, 2],
            bits: {
              label: "Clear Lowest 1-Bit",
              bitRowA: "1 0 0 0  (n=8)",
              bitRowB: "0 1 1 1  (n-1=7)",
              resultRow: "0 0 0 0  (power of 2!)",
              opLabel: "n & (n - 1)",
            },
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: `0 & (0 - 1)` Equals `0`, So Guard `n > 0` for Power-of-2!",
            explanation:
              "Zero satisfies `(0 & -1) == 0` even though `0` is NOT a power of two! Also, in Java `1 << 31` wraps negative (use `1L << k` for bit shifts >= 31).",
            readoutLabel: "Zero guard",
            readoutValue: "n > 0 REQUIRED before (n & (n - 1)) == 0",
            javaCode: `// TRAP: n = 0 passes (n & (n - 1)) == 0 without n > 0!
boolean valid = n > 0 && (n & (n - 1)) == 0;`,
            javaActiveLines: [2],
            pythonCode: `# TRAP: n = 0 passes (n & (n - 1)) == 0 unless guarded!
valid = n > 0 and (n & (n - 1)) == 0`,
            pythonActiveLines: [2],
            bits: {
              label: "Guard n = 0",
              bitRowA: "0 0 0 0  (n=0)",
              bitRowB: "1 1 1 1  (n-1)",
              resultRow: "0 0 0 0  (FALSE unless n>0!)",
              opLabel: "EDGE CASE",
            },
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-bitsets",
        moduleNumber: 13,
        title: "Bitsets",
        visualMode: "dp_matrix_bits",
        pythonRunnable: `perms_alice = 0b0101  # READ(0) + EXEC(2)
perms_bob   = 0b0011  # READ(0) + WRITE(1)
print(f"Both can do (AND): {perms_alice & perms_bob:04b}")
print(f"Either can  (OR) : {perms_alice | perms_bob:04b}")

# Enumerate all subsets of 3 elements with bitmask 0..7
items = ["a", "b", "c"]
subsets = [[items[i] for i in range(3) if mask & (1 << i)] for mask in range(1 << 3)]
print("Bitmask subsets:", subsets)`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Represent Whole Sets as Compact Integers for O(1) Set Operations",
            explanation:
              "If elements fit into `n <= 64` bits (or `BitSet` / big Python `int`), a single integer stores a subset. Set intersection (`A & B`), union (`A | B`), and difference (`A & ~B`) run in ONE CPU word instruction!",
            readoutLabel: "Set intersection",
            readoutValue: "0101 & 0011 = 0001 (64x denser than HashSet)",
            javaCode: `BitSet a = new BitSet(), b = new BitSet();
a.set(0); a.set(2);
b.set(0); b.set(1);
a.and(b); // intersection: {0}`,
            javaActiveLines: [2, 3, 4],
            pythonCode: `set_a = (1 << 0) | (1 << 2)  # {0, 2} = 0b0101
set_b = (1 << 0) | (1 << 1)  # {0, 1} = 0b0011
both  = set_a & set_b        # {0}    = 0b0001`,
            pythonActiveLines: [1, 2, 3],
            bits: {
              label: "Bitset Intersection",
              bitRowA: "0 1 0 1  ({0, 2})",
              bitRowB: "0 0 1 1  ({0, 1})",
              resultRow: "0 0 0 1  ({0})",
              opLabel: "A & B",
            },
          },
          {
            tag: "FILL",
            title: "Bitmask Loops Generate All `2^n` Subsets Without Recursion",
            explanation:
              "Every integer `mask` from `0` to `(1 << n) - 1` maps uniquely to one subset—bit `i` ON means item `i` is included! Also powers `O(n*W/64)` subset-sum DP via bit shifts `dp |= dp << w`.",
            readoutLabel: "Subset-sum bitset",
            readoutValue: "dp |= (dp << w) updates all sums in 1 shift!",
            javaCode: `for (int mask = 0; mask < (1 << n); mask++) {
  for (int i = 0; i < n; i++) {
    if ((mask & (1 << i)) != 0) subset.add(items[i]);
  }
}`,
            javaActiveLines: [1, 3],
            pythonCode: `# Subset-sum existence in 3 lines using Python arbitrary-precision int!
dp = 1  # sum 0 reachable
for w in weights:
    dp |= (dp << w)
can_make_target = bool(dp & (1 << target))`,
            pythonActiveLines: [2, 4, 5],
            bits: {
              label: "dp |= (dp << 3)",
              bitRowA: "0 0 0 0 1 0 0 1  (sums {0,3})",
              bitRowB: "0 1 0 0 1 0 0 0  (shifted +3)",
              resultRow: "0 1 0 0 1 0 0 1  (sums {0,3,6})",
              opLabel: "SUBSET DP SHIFT",
            },
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Java `int` Stops at 31 Bits, `long` at 63 Bits!",
            explanation:
              "Java `int` has 31 non-negative value bits (32 bits total) and `long` has 63 non-negative value bits (64 bits total). `1 << 31` is negative (`Integer.MIN_VALUE`) and `1 << 32` wraps back to `1`! Use `1L << k` up to 62 bits, and `java.util.BitSet` for larger sets. Python ints grow arbitrarily wide automatically.",
            readoutLabel: "Width limits",
            readoutValue: "Java int: 31 non-negative value bits (32 bits total) | long: 63 non-negative value bits (64 bits total) | BitSet / Python int: unbounded",
            javaCode: `// TRAP: 1 << 35 wraps to 1 << 3 in Java!
long mask = 1L << 35; // MUST write 1L!`,
            javaActiveLines: [2],
            pythonCode: `# Python ints never overflow, still mask explicitly if simulating 32-bit:
u32 = val & 0xFFFFFFFF`,
            pythonActiveLines: [2],
            bits: {
              label: "Java 32-bit Wrap Trap",
              bitRowA: "1L << 35 (64-bit long)",
              bitRowB: "1  << 35 (wraps mod 32!)",
              resultRow: "Always use 1L or BitSet!",
              opLabel: "WIDTH GUARD",
            },
          },
        ],
      },
    ],
  },
  {
    moduleNumber: 14,
    title: "14. Hard Problems",
    lessons: [
      {
        kind: "algo",
        id: "algo-p-vs-np",
        moduleNumber: 14,
        title: "P vs NP",
        visualMode: "complexity_bars",
        pythonRunnable: `from collections import Counter

def verify_subset_sum(nums: list[int], target: int, cert: list[int]) -> bool:
    # Verifying a certificate (including multiplicity) takes O(n) -> in NP!
    need, have = Counter(cert), Counter(nums)
    return sum(cert) == target and all(have[x] >= c for x, c in need.items())

nums = [3, 34, 4, 12, 5, 2]
cert = [4, 5]
print("Verify certificate [4, 5] == 9 in O(n):", verify_subset_sum(nums, 9, cert))
print(f"Checking 2^{len(nums)}={2**len(nums)} brute-force combos vs 2^50={2**50:,}")`,
        steps: [
          {
            tag: "CONCEPT",
            title: "P = Fast to Solve; NP = Fast to Verify a Given Answer",
            explanation:
              "Class **P** problems (sorting, shortest path) solve in polynomial time `O(n^k)`. Class **NP** problems (3-SAT, Traveling Salesman, Subset Sum) can verify any proposed solution certificate in polynomial time—even if finding one takes exponential search!",
            readoutLabel: "At n = 10",
            readoutValue: "Verify O(n)=10 ops | Brute-force 2^10 = 1,024 ops",
            javaCode: `// Checking a proposed Subset Sum certificate (with multiplicity) is O(n) -> NP!
boolean verify(int[] nums, int target, int[] cert) {
  Map<Integer, Integer> have = new HashMap<>();
  for (int x : nums) have.merge(x, 1, Integer::sum);
  long sum = 0;
  for (int x : cert) {
    int rem = have.getOrDefault(x, 0);
    if (rem == 0) return false;
    have.put(x, rem - 1);
    sum += x;
  }
  return sum == target; // polynomial check!
}`,
            javaActiveLines: [2, 7, 8, 12],
            pythonCode: `from collections import Counter
# Verifying a certificate (with multiplicity) takes O(n) -> NP!
def verify(nums: list[int], target: int, cert: list[int]) -> bool:
    need, have = Counter(cert), Counter(nums)
    return sum(cert) == target and all(have[x] >= c for x, c in need.items())`,
            pythonActiveLines: [3, 4, 5],
            bars: [
              { label: "Verify O(n)", value: 10, unitLabel: "10 ops", accent: "acid" },
              { label: "Solve P O(n²)", value: 100, unitLabel: "100 ops", accent: "cyan" },
              { label: "NP Brute O(2ⁿ)", value: 1024, unitLabel: "1,024 ops", accent: "coral" },
            ],
          },
          {
            tag: "GROW",
            title: "Exponential `2^n` Hits an Impassable Wall Around `n = 50`",
            explanation:
              "Every NP-Complete problem (SAT, TSP, Clique, Graph Coloring) reduces to every other in polynomial time. At just `n = 50`, `O(n²)` takes 2,500 ops while `O(2^n)` hits `1.12 × 10^15` ops—centuries of CPU time!",
            readoutLabel: "At n = 50",
            readoutValue: "O(n²)=2,500 ops vs 2^50 = 1,125,899,906,842,624!",
            javaCode: `// Practical strategies when facing NP-Complete problems:
// 1) Small n <= 20: Backtracking / Bitmask DP O(2^n * n)
// 2) Small weights/targets: Pseudo-polynomial DP O(n * W)
// 3) Large n: Approximation algorithms or heuristics (2-approx, greedy, SAT solver)`,
            javaActiveLines: [2, 3, 4],
            pythonCode: `# Practical strategies for NP-Complete problems:
# 1) n <= 20: Bitmask DP / Branch & Bound
# 2) Bounded integers: Pseudo-polynomial DP O(n * W)
# 3) Large n: Proven approximation ratio or ILP/SAT solver`,
            pythonActiveLines: [2, 3, 4],
            bars: [
              { label: "Verify O(n)", value: 1, unitLabel: "50 ops", accent: "acid" },
              { label: "Poly O(n²)", value: 25, unitLabel: "2,500 ops", accent: "yellow" },
              { label: "NP Brute 2⁵⁰", value: 1000, unitLabel: "10¹⁵ Impossible!", accent: "coral" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Subset Sum / Knapsack DP O(n × W) Is Pseudo-Polynomial, Not P!",
            explanation:
              "Running DP in `O(n × target)` looks polynomial in `target`'s magnitude—yet `target` takes only `log2(target)` bits to write! If `target = 10^12`, `O(n × target)` is still exponential in the bit-length of the input.",
            notice: "Spot NP-hardness early in interviews so you pick pruning, bitmask DP (n <= 20), or approximation instead of hunting a non-existent O(n²) algorithm.",
            readoutLabel: "Pseudo-polynomial trap",
            readoutValue: "O(n * W) scales linearly in W (exponential in input bits!)",
            javaCode: `// O(n * W) works when W <= 10^5, NOT when W = 10^9!
// When n <= 40 and W = 10^9 -> meet-in-the-middle O(2^(n/2))!`,
            javaActiveLines: [1, 2],
            pythonCode: `# O(n * W) fails when W = 10**9!
# If n <= 40 with huge weights -> Meet-in-the-Middle O(2**(n/2))!`,
            pythonActiveLines: [1, 2],
            bars: [
              { label: "Small W (DP)", value: 50, unitLabel: "O(n*W) fast", accent: "acid" },
              { label: "MITM (n<=40)", value: 200, unitLabel: "O(2^(n/2))", accent: "yellow" },
              { label: "Huge W DP", value: 1000, unitLabel: "10⁹ TLE!", accent: "coral" },
            ],
          },
        ],
      },
    ],
  },
];
