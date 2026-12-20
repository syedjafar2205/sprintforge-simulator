import type { AlgoVisualLesson, VisualModule } from "./types";

export const ALGO_MODULES_5_TO_8: VisualModule<AlgoVisualLesson>[] = [
  {
    moduleNumber: 5,
    title: "05. Hashing",
    lessons: [
      {
        kind: "algo",
        id: "algo-hash-tables",
        moduleNumber: 5,
        title: "Hash Tables",
        visualMode: "hash_buckets",
        pythonRunnable: `CAP = 5
buckets = [[] for _ in range(CAP)]
for k, v in [("alice", 92), ("bob", 85), ("cara", 97)]:
    slot = sum(ord(c) for c in k) % CAP
    buckets[slot].append((k, v))
    print(f"put({k!r}) -> slot {slot}")
print("Table:", buckets)`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Turn Any Key Into an Array Index via `hash(key) % capacity`",
            explanation:
              "Arrays give O(1) lookup by integer index. A hash table maps arbitrary strings or objects into integer indices `[0..cap-1]` using a deterministic hash function.",
            readoutLabel: "Bucket slot",
            readoutValue: "sum(ord(c) for c in 'alice') % 5 = 0 (hash() varies per run)",
            javaCode: `int idx = Math.floorMod(key.hashCode(), capacity);
buckets[idx] = value;`,
            javaActiveLines: [1, 2],
            pythonCode: `slot = sum(ord(c) for c in key) % capacity  # built-in hash() is randomized per run
buckets[slot] = (key, value)`,
            pythonActiveLines: [1, 2],
            buckets: [
              { key: "slot 0", val: "alice -> 92", highlight: true },
              { key: "slot 1", val: "empty" },
              { key: "slot 2", val: "empty" },
              { key: "slot 3", val: "empty" },
              { key: "slot 4", val: "empty" },
            ],
          },
          {
            tag: "FILL",
            title: "Direct Slot Jump Gives O(1) Average Read & Write",
            explanation:
              "When looking up 'bob' or 'cara', compute the exact same hash % capacity and jump straight to that bucket without scanning other keys.",
            readoutLabel: "Lookups",
            readoutValue: "1 hash + 1 array read = O(1) avg",
            javaCode: `// HashMap<String, Integer> lookup:
Integer score = map.get("cara"); // computes hash once -> slot 2 (with bob)`,
            javaActiveLines: [2],
            pythonCode: `score = scores.get("cara")  # computes hash once -> O(1)`,
            pythonActiveLines: [1],
            buckets: [
              { key: "slot 0", val: "alice -> 92" },
              { key: "slot 1", val: "empty" },
              { key: "slot 2", val: "bob -> 85, cara -> 97", highlight: true },
              { key: "slot 3", val: "empty" },
              { key: "slot 4", val: "empty" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Mutable Objects Cannot Safely Be Hash Keys",
            explanation:
              "If a key's fields mutate after insertion, its hashCode changes and future lookups check the wrong slot! Python bans `list` and `dict` as keys (`TypeError: unhashable type`).",
            notice: "In Java, overriding equals() ALWAYS requires overriding hashCode() consistently.",
            readoutLabel: "Key contract",
            readoutValue: "Equal keys MUST produce identical hashCode",
            javaCode: `// Use immutable keys (String, Integer, record):
record Point(int x, int y) {} // auto-generates consistent equals + hashCode!`,
            javaActiveLines: [2],
            pythonCode: `# TRAP: d[[1, 2]] = "ok" raises TypeError!
# FIX: use immutable tuple:
d[(1, 2)] = "ok"`,
            pythonActiveLines: [3],
            buckets: [
              { key: "tuple (1,2)", val: "'ok' (hashable!)", highlight: true },
              { key: "list [1,2]", val: "TypeError: unhashable" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-collision-handling",
        moduleNumber: 5,
        title: "Collision Handling",
        visualMode: "hash_buckets",
        pythonRunnable: `CAP = 4
chain_table = [[] for _ in range(CAP)]
for k in [4, 8, 12]:  # all hash to slot 0 mod 4!
    chain_table[k % CAP].append(k)
print("Separate chaining slot 0:", chain_table[0])`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Two Keys Landing in the Same Bucket Create a Collision",
            explanation:
              "By the pigeonhole principle, mapping huge key spaces into m buckets guarantees collisions (e.g. keys 4 and 8 both give `k % 4 == 0`).",
            readoutLabel: "Collision slot",
            readoutValue: "4 % 4 == 0 and 8 % 4 == 0",
            javaCode: `int s1 = 4 % 4; // 0
int s2 = 8 % 4; // 0 -> collision!`,
            javaActiveLines: [1, 2],
            pythonCode: `s1 = 4 % 4  # 0
s2 = 8 % 4  # 0 -> collision!`,
            pythonActiveLines: [1, 2],
            buckets: [
              { key: "slot 0", val: "4  <-- 8 collides!", highlight: true },
              { key: "slot 1", val: "empty" },
              { key: "slot 2", val: "empty" },
              { key: "slot 3", val: "empty" },
            ],
          },
          {
            tag: "STEP",
            title: "Separate Chaining vs Open Addressing",
            explanation:
              "Separate chaining (Java HashMap) stores a linked list/tree inside slot 0: `[4 -> 8]`. Open addressing probes another slot (simple linear probing checks `(slot + step) % cap`; Python dict uses perturbed probing).",
            readoutLabel: "Bucket layout",
            readoutValue: "Chaining: slot 0 -> [4, 8, 12]",
            javaCode: `// Java HashMap uses chaining (linked list -> Red-Black tree at >= 8 nodes AND table capacity >= 64; otherwise resizes):
buckets[slot].add(new Entry(key, val));`,
            javaActiveLines: [2],
            pythonCode: `# Simple linear probing (Python dict uses perturbed probing):
while table[slot] is not None and table[slot][0] != key:
    slot = (slot + 1) % cap`,
            pythonActiveLines: [2, 3],
            buckets: [
              { key: "slot 0", val: "[4 -> 8 -> 12] (chaining)", highlight: true },
              { key: "slot 1", val: "8 (if linear probing)" },
              { key: "slot 2", val: "12 (if linear probing)" },
              { key: "slot 3", val: "empty" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Deleting in Open Addressing Needs Tombstones, Not `null`",
            explanation:
              "If key 8 probed past slot 0 into slot 1, and you later delete key 4 by writing `null` in slot 0, searching for 8 stops early at slot 0 and falsely reports missing!",
            readoutLabel: "Delete rule",
            readoutValue: "Write TOMBSTONE marker instead of None",
            javaCode: `// Open addressing delete:
table[slot] = TOMBSTONE; // keeps probe chain intact!`,
            javaActiveLines: [2],
            pythonCode: `# Open addressing delete:
table[slot] = TOMBSTONE  # keeps probe chain for downstream keys!`,
            pythonActiveLines: [2],
            buckets: [
              { key: "slot 0", val: "<TOMBSTONE>", highlight: true },
              { key: "slot 1", val: "8 (still reachable!)" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-resizing-and-rehashing",
        moduleNumber: 5,
        title: "Resizing & Rehashing",
        visualMode: "hash_buckets",
        pythonRunnable: `keys = [5, 7, 11, 13]
old_cap = 4
print("Before rehash (cap=4):", {k: k % old_cap for k in keys})
new_cap = 8
print("After rehash  (cap=8):", {k: k % new_cap for k in keys})`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Load Factor `n / capacity` Measures Table Crowding",
            explanation:
              "As keys fill up buckets, collision chains grow and lookups slow from O(1) toward O(n). Standard maps monitor `loadFactor = size / capacity` (Java default: 0.75).",
            readoutLabel: "Load factor",
            readoutValue: "3 / 4 = 0.75 -> threshold reached!",
            javaCode: `double load = (double) size / capacity;
if (load >= 0.75) rehash(capacity * 2);`,
            javaActiveLines: [1, 2],
            pythonCode: `load = size / capacity
if load >= 0.75:
    rehash(capacity * 2)`,
            pythonActiveLines: [1, 2, 3],
            buckets: [
              { key: "slot 0", val: "empty" },
              { key: "slot 1", val: "5 (5%4)" },
              { key: "slot 2", val: "empty" },
              { key: "slot 3", val: "7 -> 11 -> 15", highlight: true },
            ],
          },
          {
            tag: "GROW",
            title: "Double Capacity & Recompute `hash % newCap` for Every Key",
            explanation:
              "Doubling capacity from 4 to 8 is NOT just copying slots—`7 % 8 = 7` while `11 % 8 = 3` and `15 % 8 = 7`, splitting old chains across the new table!",
            readoutLabel: "After rehash",
            readoutValue: "cap 4 -> 8 | 11 stays slot 3, 7 moves to 7",
            javaCode: `List<Entry>[] next = new List[capacity * 2];
for (int i = 0; i < next.length; i++) next[i] = new ArrayList<>();
for (Entry e : allEntries) {
  int newSlot = Math.floorMod(e.key.hashCode(), next.length);
  next[newSlot].add(e);
}`,
            javaActiveLines: [1, 2, 4, 5],
            pythonCode: `new_table = [[] for _ in range(capacity * 2)]
for k, v in old_items:
    new_table[hash(k) % len(new_table)].append((k, v))`,
            pythonActiveLines: [1, 3],
            buckets: [
              { key: "slot 3 (cap=8)", val: "11 (11%8=3)", highlight: true },
              { key: "slot 5 (cap=8)", val: "5 (5%8=5)", highlight: true },
              { key: "slot 7 (cap=8)", val: "7 -> 15", highlight: true },
              { key: "load factor", val: "4 / 8 = 0.50 (healthy)" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Set Initial Capacity When You Know `n` Up Front",
            explanation:
              "Each rehash pauses to copy O(n) keys. When loading 100k records, pre-sizing `new HashMap<>(140_000)` avoids ~15 repeated resize pauses.",
            readoutLabel: "Pre-sizing formula",
            readoutValue: "initCap = expectedSize / 0.75 + 1",
            javaCode: `// Avoids multiple resize spikes when size is known:
Map<String, Integer> m = new HashMap<>((int)(n / 0.75) + 1);`,
            javaActiveLines: [2],
            pythonCode: `# Rehash is O(n) once per doubling -> O(1) amortized put
# Never add or delete keys in a dict while iterating over it!`,
            pythonActiveLines: [1, 2],
            buckets: [
              { key: "amortized put", val: "O(1)" },
              { key: "single rehash spike", val: "O(n)", highlight: true },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-sets-and-maps",
        moduleNumber: 5,
        title: "Sets & Maps",
        visualMode: "hash_buckets",
        pythonRunnable: `words = ["api", "db", "api", "cache", "db", "api"]
counts = {}
for w in words:
    counts[w] = counts.get(w, 0) + 1
print("Frequency map:", counts)
print("Unique set:", sorted(set(words)))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Sets Store Unique Membership; Maps Pair Keys With Values",
            explanation:
              "Use a HashSet when you only care 'have I seen x before?' in O(1). Use a HashMap when each unique key needs attached metadata like counts, indices, or groups.",
            readoutLabel: "Unique count",
            readoutValue: "3 distinct words from 6 inputs",
            javaCode: `Set<String> seen = new HashSet<>();
Map<String, Integer> freq = new HashMap<>();
for (String w : words) {
  seen.add(w);
  freq.merge(w, 1, Integer::sum);
}`,
            javaActiveLines: [1, 2, 5],
            pythonCode: `seen = set()
freq = {}
for w in words:
    seen.add(w)
    freq[w] = freq.get(w, 0) + 1`,
            pythonActiveLines: [1, 2, 5],
            buckets: [
              { key: "api", val: "count = 3", highlight: true },
              { key: "db", val: "count = 2" },
              { key: "cache", val: "count = 1" },
            ],
          },
          {
            tag: "FILL",
            title: "Group Anagrams or Two-Sum in One Fast Pass",
            explanation:
              "Remembering 'number seen -> index' turns slow nested loops into one scan. Sorting each word's letters (`'eat' -> 'aet'`) puts matching anagrams into the same group instantly.",
            readoutLabel: "Lookup speedup",
            readoutValue: "O(n²) scan -> O(n) single pass",
            javaCode: `Map<String, List<String>> groups = new HashMap<>();
for (String s : strs) {
  char[] ch = s.toCharArray(); Arrays.sort(ch);
  groups.computeIfAbsent(new String(ch), k -> new ArrayList<>()).add(s);
}`,
            javaActiveLines: [1, 4],
            pythonCode: `from collections import defaultdict
groups = defaultdict(list)
for s in strs:
    groups["".join(sorted(s))].append(s)`,
            pythonActiveLines: [2, 4],
            buckets: [
              { key: "'aet'", val: "['eat', 'tea', 'ate']", highlight: true },
              { key: "'ant'", val: "['tan', 'nat']" },
              { key: "'abt'", val: "['bat']" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Iteration Order & Missing-Key Defaults",
            explanation:
              "Java HashMap makes NO order guarantee (use LinkedHashMap or TreeMap if sorted/insertion order is needed). Python dict preserves insertion order since 3.7. Always guard missing keys with `getOrDefault` / `.get(k, 0)`.",
            readoutLabel: "Safe defaults",
            readoutValue: "Java: HashMap unordered | Python: dict preserves insert order",
            javaCode: `int c = freq.getOrDefault(word, 0); // avoids NullPointerException!`,
            javaActiveLines: [1],
            pythonCode: `c = freq.get(word, 0)  # avoids KeyError!`,
            pythonActiveLines: [1],
            buckets: [
              { key: "HashSet / set", val: "Unordered O(1)" },
              { key: "TreeMap", val: "Sorted O(log n)", highlight: true },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-bloom-filters",
        moduleNumber: 5,
        title: "Bloom Filters",
        visualMode: "hash_buckets",
        pythonRunnable: `bits = [0] * 10
def hashes(s: str) -> tuple[int, int]:
    h1 = sum(ord(c) for c in s) % 10
    h2 = sum((i + 1) * ord(c) for i, c in enumerate(s)) % 10
    return h1, h2

for item in ["alice", "bob"]:
    for b in hashes(item):
        bits[b] = 1

print("Bit array:", bits)
for q in ["alice", "bob", "eve"]:
    h1, h2 = hashes(q)
    print(f"maybe_contains({q!r}) = {bits[h1] == 1 and bits[h2] == 1}")`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Compact Bit Array + k Independent Hash Functions",
            explanation:
              "Instead of storing full strings in RAM, a Bloom filter flips k bit positions per inserted item inside a tiny bit array. Adding 'alice' sets bits 2 and 7 to 1.",
            readoutLabel: "Bits flipped",
            readoutValue: "h1('alice')=2, h2('alice')=7 -> bit[2]=1, bit[7]=1",
            javaCode: `BitSet bits = new BitSet(m);
void add(String key) {
  bits.set(h1(key) % m);
  bits.set(h2(key) % m);
}`,
            javaActiveLines: [1, 3, 4],
            pythonCode: `bits = [0] * m
def add(key: str) -> None:
    bits[h1(key) % m] = 1
    bits[h2(key) % m] = 1`,
            pythonActiveLines: [1, 3, 4],
            buckets: [
              { key: "bits 0..1", val: "0, 0" },
              { key: "bit 2", val: "1 (alice)", highlight: true },
              { key: "bits 3..6", val: "0, 1 (bob), 0, 0" },
              { key: "bit 7", val: "1 (alice)", highlight: true },
            ],
          },
          {
            tag: "STEP",
            title: "Definite NO vs Probabilistic MAYBE",
            explanation:
              "If ANY of an item's k bits is 0, it is 100% definitely NOT in the set—zero false negatives! If all k bits are 1, it MAY be present (or other items set those bits).",
            readoutLabel: "Query guarantees",
            readoutValue: "Any 0 bit -> 100% NO | All 1s -> MAYBE",
            javaCode: `boolean mightContain(String key) {
  return bits.get(h1(key) % m) && bits.get(h2(key) % m);
}`,
            javaActiveLines: [2],
            pythonCode: `def might_contain(key: str) -> bool:
    return bits[h1(key) % m] == 1 and bits[h2(key) % m] == 1`,
            pythonActiveLines: [2],
            buckets: [
              { key: "query 'carl'", val: "h1->1, h2->0 => DEFINITELY NO", highlight: true },
              { key: "query 'alice'", val: "h1->1, h2->1 => PROBABLY YES" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Standard Bloom Filters Cannot Delete Elements!",
            explanation:
              "Clearing bit 2 when deleting 'alice' could accidentally clear a bit shared by 'bob', creating false negatives. Also, saturating bits near 100% drives false positives up.",
            notice: "Used by Cassandra/RocksDB to skip disk reads for keys that don't exist.",
            readoutLabel: "Deletion rule",
            readoutValue: "Cannot clear bits; use Counting Bloom Filter if deletes needed",
            javaCode: `// TRAP: bits.clear(h1("alice") % m) corrupts overlapping keys!
// Use Counting Bloom Filter (counters instead of 1-bit flags) to delete`,
            javaActiveLines: [1, 2],
            pythonCode: `# Standard Bloom filter supports add() + query(), NOT delete()!
# Size m and hash count k control false positive rate`,
            pythonActiveLines: [1, 2],
            buckets: [
              { key: "bit 2 shared by", val: "alice AND dave -> cannot clear!", highlight: true },
              { key: "false negative", val: "0% (never happens without delete)" },
            ],
          },
        ],
      },
    ],
  },
  {
    moduleNumber: 6,
    title: "06. Trees",
    lessons: [
      {
        kind: "algo",
        id: "algo-binary-trees",
        moduleNumber: 6,
        title: "Binary Trees",
        visualMode: "tree_graph",
        pythonRunnable: `class TreeNode:
    def __init__(self, val: int, left=None, right=None):
        self.val, self.left, self.right = val, left, right

def height(root: TreeNode | None) -> int:
    if not root:
        return 0
    return 1 + max(height(root.left), height(root.right))

tree = TreeNode(1, TreeNode(2, TreeNode(4)), TreeNode(3))
print("Tree height:", height(tree))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Each Node Links to at Most Two Children: `left` & `right`",
            explanation:
              "A binary tree starts at a single root node and branches downward. Nodes with zero children are leaves; depth counts hops from the root.",
            readoutLabel: "Tree shape",
            readoutValue: "Root 1 -> children 2, 3 | leaf 4",
            javaCode: `class TreeNode {
  int val;
  TreeNode left, right;
  TreeNode(int v) { val = v; }
}`,
            javaActiveLines: [1, 2, 3],
            pythonCode: `class TreeNode:
    def __init__(self, val: int, left=None, right=None):
        self.val, self.left, self.right = val, left, right`,
            pythonActiveLines: [1, 3],
            graphNodes: [
              { id: "1", x: 50, y: 18, dist: "root", state: "active" },
              { id: "2", x: 30, y: 50, dist: "d=1", state: "queued" },
              { id: "3", x: 70, y: 50, dist: "leaf", state: "waiting" },
              { id: "4", x: 18, y: 82, dist: "leaf", state: "waiting" },
            ],
            graphEdges: [
              { from: "1", to: "2", active: true },
              { from: "1", to: "3" },
              { from: "2", to: "4" },
            ],
          },
          {
            tag: "STEP",
            title: "Compute Tree Height Recursively From Leaves Up",
            explanation:
              "An empty subtree has height 0. Each node computes `1 + max(height(left), height(right))`—returning 1 for leaf 4, 2 for node 2, and 3 at root 1.",
            readoutLabel: "Height(root)",
            readoutValue: "1 + max(2, 1) = 3",
            javaCode: `int height(TreeNode root) {
  if (root == null) return 0;
  return 1 + Math.max(height(root.left), height(root.right));
}`,
            javaActiveLines: [2, 3],
            pythonCode: `def height(root: TreeNode | None) -> int:
    if not root:
        return 0
    return 1 + max(height(root.left), height(root.right))`,
            pythonActiveLines: [2, 4],
            graphNodes: [
              { id: "1", x: 50, y: 18, dist: "h=3", state: "active" },
              { id: "2", x: 30, y: 50, dist: "h=2", state: "visited" },
              { id: "3", x: 70, y: 50, dist: "h=1", state: "visited" },
              { id: "4", x: 18, y: 82, dist: "h=1", state: "visited" },
            ],
            graphEdges: [
              { from: "1", to: "2", active: true },
              { from: "1", to: "3", active: true },
              { from: "2", to: "4", active: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Skewed Trees Degrade O(log n) Height to O(n)",
            explanation:
              "A balanced tree of n nodes has height O(log n), keeping traversals shallow. A degenerate chain where every node has only a right child acts like a linked list of height n.",
            readoutLabel: "Skewed risk",
            readoutValue: "Balanced h = log2(n) | Skewed h = n",
            javaCode: `// Always handle null root before accessing root.left / root.right:
if (root == null) return 0;`,
            javaActiveLines: [2],
            pythonCode: `# Guard None before reading .left / .right:
if root is None:
    return 0`,
            pythonActiveLines: [2, 3],
            graphNodes: [
              { id: "1", x: 25, y: 18, dist: "h=4", state: "active" },
              { id: "2", x: 45, y: 40, dist: "h=3", state: "queued" },
              { id: "3", x: 65, y: 62, dist: "h=2", state: "waiting" },
              { id: "4", x: 82, y: 82, dist: "h=1", state: "waiting" },
            ],
            graphEdges: [
              { from: "1", to: "2", active: true },
              { from: "2", to: "3", active: true },
              { from: "3", to: "4", active: true },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-tree-traversals",
        moduleNumber: 6,
        title: "Tree Traversals",
        visualMode: "tree_graph",
        pythonRunnable: `from collections import deque

class N:
    def __init__(self, v, l=None, r=None):
        self.v, self.l, self.r = v, l, r

root = N(1, N(2, N(4), N(5)), N(3))
def preorder(n): return [] if not n else [n.v] + preorder(n.l) + preorder(n.r)
def inorder(n):  return [] if not n else inorder(n.l) + [n.v] + inorder(n.r)
def bfs(n):
    q, out = deque([n]), []
    while q:
        cur = q.popleft(); out.append(cur.v)
        if cur.l: q.append(cur.l)
        if cur.r: q.append(cur.r)
    return out

print("Preorder :", preorder(root))
print("Inorder  :", inorder(root))
print("Level BFS:", bfs(root))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Preorder, Inorder & Postorder Visit Subtrees in 3 Fixed Orders",
            explanation:
              "All three are Depth-First Search (DFS). Preorder logs Node -> Left -> Right (good for serializing). Inorder logs Left -> Node -> Right (sorted order on BSTs!). Postorder logs Left -> Right -> Node (deletions/heights).",
            readoutLabel: "DFS orders",
            readoutValue: "Pre: [1,2,4,5,3] | In: [4,2,5,1,3]",
            javaCode: `void inorder(TreeNode n, List<Integer> out) {
  if (n == null) return;
  inorder(n.left, out);   // Left
  out.add(n.val);         // Node
  inorder(n.right, out);  // Right
}`,
            javaActiveLines: [3, 4, 5],
            pythonCode: `def inorder(n, out):
    if not n:
        return
    inorder(n.left, out)   # Left
    out.append(n.val)      # Node
    inorder(n.right, out)  # Right`,
            pythonActiveLines: [4, 5, 6],
            graphNodes: [
              { id: "1", x: 50, y: 18, dist: "#4", state: "queued" },
              { id: "2", x: 28, y: 50, dist: "#2", state: "visited" },
              { id: "3", x: 72, y: 50, dist: "#5", state: "waiting" },
              { id: "4", x: 16, y: 82, dist: "#1", state: "visited" },
              { id: "5", x: 40, y: 82, dist: "#3", state: "active" },
            ],
            graphEdges: [
              { from: "1", to: "2", active: true },
              { from: "1", to: "3" },
              { from: "2", to: "4", active: true },
              { from: "2", to: "5", active: true },
            ],
          },
          {
            tag: "STEP",
            title: "Level-Order (BFS) Processes Row by Row Using a Queue",
            explanation:
              "Snapshotting `size = q.size()` at the start of each while-loop groups nodes into exact depth levels: Level 0 `[1]`, Level 1 `[2, 3]`, Level 2 `[4, 5]`.",
            readoutLabel: "Level order",
            readoutValue: "[1] -> [2, 3] -> [4, 5]",
            javaCode: `Queue<TreeNode> q = new ArrayDeque<>();
q.offer(root);
while (!q.isEmpty()) {
  int sz = q.size(); // freeze current level width!
  for (int i = 0; i < sz; i++) {
    TreeNode cur = q.poll();
    if (cur.left != null) q.offer(cur.left);
    if (cur.right != null) q.offer(cur.right);
  }
}`,
            javaActiveLines: [4, 5, 6],
            pythonCode: `q = deque([root])
while q:
    for _ in range(len(q)):  # freeze level width!
        cur = q.popleft()
        if cur.left: q.append(cur.left)
        if cur.right: q.append(cur.right)`,
            pythonActiveLines: [3, 4, 5, 6],
            graphNodes: [
              { id: "1", x: 50, y: 18, dist: "L0", state: "visited" },
              { id: "2", x: 28, y: 50, dist: "L1", state: "visited" },
              { id: "3", x: 72, y: 50, dist: "L1", state: "visited" },
              { id: "4", x: 16, y: 82, dist: "L2", state: "active" },
              { id: "5", x: 40, y: 82, dist: "L2", state: "queued" },
            ],
            graphEdges: [
              { from: "1", to: "2", active: true },
              { from: "1", to: "3", active: true },
              { from: "2", to: "4" },
              { from: "2", to: "5" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Capture `len(q)` Before Enqueuing Children in BFS",
            explanation:
              "If you loop `while q` without snapping `sz = len(q)` before adding children, level boundaries blur together and you can't compute level averages or right-side views.",
            readoutLabel: "Space note",
            readoutValue: "DFS space = O(height) | BFS space = O(max width)",
            javaCode: `// Capture size BEFORE pushing children:
int levelSize = q.size();
for (int i = 0; i < levelSize; i++) { /* ... */ }`,
            javaActiveLines: [2, 3],
            pythonCode: `# Capture len(q) BEFORE appending children:
for _ in range(len(q)):
    cur = q.popleft()`,
            pythonActiveLines: [2, 3],
            graphNodes: [
              { id: "1", x: 50, y: 18, dist: "w=1", state: "visited" },
              { id: "2", x: 28, y: 50, dist: "w=2", state: "active" },
              { id: "3", x: 72, y: 50, dist: "w=2", state: "active" },
            ],
            graphEdges: [
              { from: "1", to: "2", active: true },
              { from: "1", to: "3", active: true },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-lowest-common-ancestor",
        moduleNumber: 6,
        title: "Lowest Common Ancestor",
        visualMode: "tree_graph",
        pythonRunnable: `class N:
    def __init__(self, v, l=None, r=None):
        self.v, self.l, self.r = v, l, r

def lca(root, p, q):
    if not root or root.v in (p, q):
        return root
    left = lca(root.l, p, q)
    right = lca(root.r, p, q)
    if left and right:
        return root
    return left or right

root = N(3, N(5, N(6), N(2)), N(1))
print("LCA(6, 2) =", lca(root, 6, 2).v)
print("LCA(6, 1) =", lca(root, 6, 1).v)`,
        steps: [
          {
            tag: "CONCEPT",
            title: "LCA Is the Deepest Node Having Both `p` and `q` in Its Subtrees",
            explanation:
              "Ask every node recursively: 'Do you see p or q below you?' If a node matches p or q itself, return itself immediately upward.",
            readoutLabel: "Targets",
            readoutValue: "Find LCA of p=6 and q=2",
            javaCode: `TreeNode lca(TreeNode root, TreeNode p, TreeNode q) {
  if (root == null || root == p || root == q) return root;
  TreeNode L = lca(root.left, p, q);
  TreeNode R = lca(root.right, p, q);
  if (L != null && R != null) return root;
  return L != null ? L : R;
}`,
            javaActiveLines: [2, 3, 4],
            pythonCode: `def lca(root, p, q):
    if not root or root is p or root is q:
        return root
    L = lca(root.left, p, q)
    R = lca(root.right, p, q)`,
            pythonActiveLines: [2, 3, 4, 5],
            graphNodes: [
              { id: "3", x: 50, y: 18, state: "waiting" },
              { id: "5", x: 30, y: 50, state: "queued" },
              { id: "1", x: 72, y: 50, state: "waiting" },
              { id: "6", x: 16, y: 82, dist: "p", state: "active" },
              { id: "2", x: 44, y: 82, dist: "q", state: "active" },
            ],
            graphEdges: [
              { from: "3", to: "5" },
              { from: "3", to: "1" },
              { from: "5", to: "6", active: true },
              { from: "5", to: "2", active: true },
            ],
          },
          {
            tag: "STEP",
            title: "First Node Where Both `L` and `R` Return Non-Null Is the LCA",
            explanation:
              "Node 5 receives `6` from its left child and `2` from its right child. Because both sides returned non-null, node 5 knows it is the split point and returns itself upward!",
            readoutLabel: "Split point",
            readoutValue: "Node 5 gets L=6, R=2 -> LCA = 5",
            javaCode: `if (L != null && R != null) return root; // node 5!
return L != null ? L : R;`,
            javaActiveLines: [1],
            pythonCode: `if L and R:
    return root  # node 5!
return L or R`,
            pythonActiveLines: [1, 2],
            graphNodes: [
              { id: "3", x: 50, y: 18, dist: "gets 5", state: "waiting" },
              { id: "5", x: 30, y: 50, dist: "LCA!", state: "active" },
              { id: "1", x: 72, y: 50, dist: "null", state: "waiting" },
              { id: "6", x: 16, y: 82, dist: "ret 6", state: "visited" },
              { id: "2", x: 44, y: 82, dist: "ret 2", state: "visited" },
            ],
            graphEdges: [
              { from: "3", to: "5", active: true },
              { from: "3", to: "1" },
              { from: "5", to: "6", active: true },
              { from: "5", to: "2", active: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: What If One Target Is an Ancestor of the Other?",
            explanation:
              "If `p = 5` and `q = 2`, returning early at `root == p` returns 5 without scanning below. That's valid ONLY when you know both p and q exist in the tree; otherwise verify existence first.",
            readoutLabel: "Existence assumption",
            readoutValue: "Early return assumes p and q both exist in tree",
            javaCode: `// Safe when p and q are guaranteed in tree:
if (root == null || root == p || root == q) return root;`,
            javaActiveLines: [2],
            pythonCode: `# If p or q might be missing, also return found flags!
if not root or root is p or root is q:
    return root`,
            pythonActiveLines: [2, 3],
            graphNodes: [
              { id: "5", x: 40, y: 30, dist: "p (ancestor)", state: "active" },
              { id: "2", x: 60, y: 72, dist: "q (child)", state: "visited" },
            ],
            graphEdges: [
              { from: "5", to: "2", active: true },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-binary-search-trees",
        moduleNumber: 6,
        title: "Binary Search Trees",
        visualMode: "tree_graph",
        pythonRunnable: `class BSTNode:
    def __init__(self, val: int, l=None, r=None):
        self.val, self.left, self.right = val, l, r

def search(node: BSTNode | None, target: int) -> bool:
    while node:
        if target == node.val:
            return True
        node = node.left if target < node.val else node.right
    return False

bst = BSTNode(8, BSTNode(3, BSTNode(1), BSTNode(6)), BSTNode(10, None, BSTNode(14)))
print("Find 6:", search(bst, 6), "| Find 7:", search(bst, 7))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Binary Search Tree Rule: Smaller Left < Node < Larger Right",
            explanation:
              "Every number to the left is smaller than the current node, and every number to the right is bigger—so each guess skips half the remaining tree right away.",
            readoutLabel: "Search target=6",
            readoutValue: "At root 8: 6 < 8 -> branch left",
            javaCode: `TreeNode search(TreeNode cur, int target) {
  while (cur != null && cur.val != target) {
    cur = target < cur.val ? cur.left : cur.right;
  }
  return cur;
}`,
            javaActiveLines: [2, 3],
            pythonCode: `def search(cur, target: int):
    while cur and cur.val != target:
        cur = cur.left if target < cur.val else cur.right
    return cur`,
            pythonActiveLines: [2, 3],
            graphNodes: [
              { id: "8", x: 50, y: 18, dist: "6 < 8", state: "visited" },
              { id: "3", x: 28, y: 50, dist: "next", state: "active" },
              { id: "10", x: 72, y: 50, dist: "pruned", state: "waiting" },
              { id: "1", x: 16, y: 82, state: "waiting" },
              { id: "6", x: 40, y: 82, dist: "target", state: "queued" },
            ],
            graphEdges: [
              { from: "8", to: "3", active: true },
              { from: "8", to: "10" },
              { from: "3", to: "1" },
              { from: "3", to: "6" },
            ],
          },
          {
            tag: "NARROW",
            title: "Step Down One Comparison per Level: O(h)",
            explanation:
              "At node 3, 6 > 3 so branch right and hit 6 directly—only 3 comparisons instead of scanning all nodes!",
            readoutLabel: "Found in 3 hops",
            readoutValue: "8 -> 3 -> 6 (MATCH)",
            javaCode: `if (target < cur.val) cur = cur.left;
else cur = cur.right; // 6 > 3 -> goes right to 6!`,
            javaActiveLines: [2],
            pythonCode: `cur = cur.left if target < cur.val else cur.right  # lands on 6!`,
            pythonActiveLines: [1],
            graphNodes: [
              { id: "8", x: 50, y: 18, state: "visited" },
              { id: "3", x: 28, y: 50, dist: "6 > 3", state: "visited" },
              { id: "10", x: 72, y: 50, state: "waiting" },
              { id: "1", x: 16, y: 82, state: "waiting" },
              { id: "6", x: 40, y: 82, dist: "FOUND!", state: "active" },
            ],
            graphEdges: [
              { from: "8", to: "3", active: true },
              { from: "8", to: "10" },
              { from: "3", to: "1" },
              { from: "3", to: "6", active: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Checking Only Direct Children Misses BST Violations!",
            explanation:
              "A tree where node 8 -> left 3 -> right 12 satisfies local `left < node` at 3, yet 12 > 8 violates the BST rule globally! Validate using `(low, high)` ancestor bounds.",
            notice: "An in-order traversal of a valid BST always produces strictly ascending values.",
            readoutLabel: "Validation rule",
            readoutValue: "Pass (low, high) range down every recursive call",
            javaCode: `boolean valid(TreeNode n, long lo, long hi) {
  if (n == null) return true;
  if (n.val <= lo || n.val >= hi) return false;
  return valid(n.left, lo, n.val) && valid(n.right, n.val, hi);
}`,
            javaActiveLines: [3, 4],
            pythonCode: `def valid(n, lo=float("-inf"), hi=float("inf")) -> bool:
    if not n:
        return True
    if not (lo < n.val < hi):
        return False
    return valid(n.left, lo, n.val) and valid(n.right, n.val, hi)`,
            pythonActiveLines: [4, 6],
            graphNodes: [
              { id: "8", x: 50, y: 18, dist: "(-inf, inf)", state: "visited" },
              { id: "3", x: 30, y: 50, dist: "(-inf, 8)", state: "visited" },
              { id: "12!", x: 46, y: 82, dist: "12 >= 8!", state: "active" },
            ],
            graphEdges: [
              { from: "8", to: "3", active: true },
              { from: "3", to: "12!", weight: "INVALID", active: true },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-bst-deletion",
        moduleNumber: 6,
        title: "BST Deletion",
        visualMode: "tree_graph",
        pythonRunnable: `class N:
    def __init__(self, v, l=None, r=None):
        self.v, self.l, self.r = v, l, r

def delete(root, key):
    if not root:
        return None
    if key < root.v:
        root.l = delete(root.l, key)
    elif key > root.v:
        root.r = delete(root.r, key)
    else:
        if not root.l: return root.r
        if not root.r: return root.l
        succ = root.r
        while succ.l: succ = succ.l
        root.v = succ.v
        root.r = delete(root.r, succ.v)
    return root

t = N(5, N(3, N(2), N(4)), N(8, N(6), N(9)))
t = delete(t, 5)
print("New root after deleting 5:", t.v, "right child:", t.r.v)`,
        steps: [
          {
            tag: "CONCEPT",
            title: "0 or 1 Child Is Easy: Simply Splice Out the Node",
            explanation:
              "Deleting a leaf returns `null`. Deleting a node with one child returns that single child directly to its parent.",
            readoutLabel: "Cases 1 & 2",
            readoutValue: "0 or 1 child -> direct pointer bypass",
            javaCode: `if (root.left == null) return root.right;
if (root.right == null) return root.left;`,
            javaActiveLines: [1, 2],
            pythonCode: `if not root.left: return root.right
if not root.right: return root.left`,
            pythonActiveLines: [1, 2],
            graphNodes: [
              { id: "5", x: 50, y: 18, state: "visited" },
              { id: "3", x: 28, y: 50, state: "active" },
              { id: "8", x: 72, y: 50, state: "waiting" },
              { id: "2", x: 16, y: 82, dist: "leaf", state: "queued" },
              { id: "4", x: 40, y: 82, dist: "leaf", state: "waiting" },
            ],
            graphEdges: [
              { from: "5", to: "3", active: true },
              { from: "5", to: "8" },
              { from: "3", to: "2" },
              { from: "3", to: "4" },
            ],
          },
          {
            tag: "STEP",
            title: "2 Children: Replace Value With In-Order Successor",
            explanation:
              "To delete root 5 (which has both left and right subtrees), find the smallest node in its right subtree (`6`, leftmost of right). Copy `6` into root, then delete leaf `6` from the right subtree!",
            readoutLabel: "Successor swap",
            readoutValue: "Replace 5 with min(right)=6, then remove 6",
            javaCode: `TreeNode succ = root.right;
while (succ.left != null) succ = succ.left;
root.val = succ.val;
root.right = deleteNode(root.right, succ.val);`,
            javaActiveLines: [1, 2, 3, 4],
            pythonCode: `succ = root.right
while succ.left:
    succ = succ.left
root.val = succ.val
root.right = delete_node(root.right, succ.val)`,
            pythonActiveLines: [1, 2, 4, 5],
            graphNodes: [
              { id: "6 (was 5)", x: 50, y: 18, dist: "new root", state: "active" },
              { id: "3", x: 28, y: 50, state: "visited" },
              { id: "8", x: 72, y: 50, state: "visited" },
              { id: "6 (del)", x: 60, y: 82, dist: "removed", state: "waiting" },
              { id: "9", x: 84, y: 82, state: "visited" },
            ],
            graphEdges: [
              { from: "6 (was 5)", to: "3", active: true },
              { from: "6 (was 5)", to: "8", active: true },
              { from: "8", to: "9", active: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Always Reassign `root.left = delete(...)`",
            explanation:
              "Recursive deletion returns the updated subtree root. Forgetting to assign `root.left = delete(root.left, key)` leaves dangling pointers to the deleted node!",
            readoutLabel: "Reassignment",
            readoutValue: "Must capture return value on parent child link",
            javaCode: `if (key < root.val) root.left = deleteNode(root.left, key);
else if (key > root.val) root.right = deleteNode(root.right, key);`,
            javaActiveLines: [1, 2],
            pythonCode: `if key < root.val: root.left = delete_node(root.left, key)
elif key > root.val: root.right = delete_node(root.right, key)`,
            pythonActiveLines: [1, 2],
            graphNodes: [
              { id: "6", x: 50, y: 20, dist: "root.right =", state: "active" },
              { id: "8", x: 70, y: 65, dist: "returned", state: "visited" },
            ],
            graphEdges: [
              { from: "6", to: "8", active: true },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-balanced-trees",
        moduleNumber: 6,
        title: "Balanced Trees",
        visualMode: "tree_graph",
        pythonRunnable: `def rotate_right(y: dict) -> dict:
    x = y["left"]
    t2 = x["right"]
    x["right"] = y
    y["left"] = t2
    return x

unbalanced = {"val": 30, "left": {"val": 20, "left": {"val": 10, "left": None, "right": None}, "right": None}, "right": None}
balanced = rotate_right(unbalanced)
print("New root:", balanced["val"], "left:", balanced["left"]["val"], "right:", balanced["right"]["val"])`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Sorted Inserts Unbalance Plain BSTs Into O(n) Chains",
            explanation:
              "Inserting 30, 20, 10 in descending order builds a left-leaning line with balance factor +2 at node 30. Search degrades toward O(n).",
            readoutLabel: "Balance factor",
            readoutValue: "bf(30) = height(L) - height(R) = 2 - 0 = +2",
            javaCode: `int bf = height(node.left) - height(node.right);
// AVL triggers rotation whenever |bf| > 1`,
            javaActiveLines: [1, 2],
            pythonCode: `bf = height(node.left) - height(node.right)
# AVL triggers rotation whenever abs(bf) > 1`,
            pythonActiveLines: [1, 2],
            graphNodes: [
              { id: "30", x: 70, y: 18, dist: "bf=+2!", state: "active" },
              { id: "20", x: 48, y: 50, dist: "bf=+1", state: "queued" },
              { id: "10", x: 26, y: 82, dist: "bf=0", state: "waiting" },
            ],
            graphEdges: [
              { from: "30", to: "20", active: true },
              { from: "20", to: "10", active: true },
            ],
          },
          {
            tag: "STEP",
            title: "Right Rotation Restores O(log n) Height in O(1) Pointers",
            explanation:
              "Rotate right around 30: middle node 20 lifts to become the new root, 10 stays on the left, and 30 drops down as 20's right child—preserving BST ordering `[10, 20, 30]`!",
            readoutLabel: "After rotation",
            readoutValue: "Root 20 (bf=0) -> L=10, R=30 (height 2!)",
            javaCode: `TreeNode rotateRight(TreeNode y) {
  TreeNode x = y.left;
  TreeNode T2 = x.right;
  x.right = y;
  y.left = T2;
  return x;
}`,
            javaActiveLines: [2, 4, 5, 6],
            pythonCode: `def rotate_right(y):
    x = y.left
    T2 = x.right
    x.right = y
    y.left = T2
    return x`,
            pythonActiveLines: [2, 4, 5, 6],
            graphNodes: [
              { id: "20", x: 50, y: 20, dist: "bf=0", state: "active" },
              { id: "10", x: 26, y: 65, dist: "L", state: "visited" },
              { id: "30", x: 74, y: 65, dist: "R", state: "visited" },
            ],
            graphEdges: [
              { from: "20", to: "10", active: true },
              { from: "20", to: "30", active: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Left-Right Zigzag Needs Two Rotations, Not One",
            explanation:
              "When inserting 30 -> 10 -> 20 (a Left-Right elbow), a single right rotation leaves a zigzag. First rotate LEFT on child 10, then rotate RIGHT on root 30!",
            notice: "Java's TreeMap uses Red-Black trees (looser balance, faster writes than strict AVL).",
            readoutLabel: "4 rotation cases",
            readoutValue: "LL (R), RR (L), LR (L+R), RL (R+L)",
            javaCode: `// LR case: rotateLeft(node.left) first, then rotateRight(node)
if (bf > 1 && key > node.left.val) {
  node.left = rotateLeft(node.left);
  return rotateRight(node);
}`,
            javaActiveLines: [2, 3, 4],
            pythonCode: `# LR case: rotate left child first, then rotate root right:
if bf > 1 and key > node.left.val:
    node.left = rotate_left(node.left)
    return rotate_right(node)`,
            pythonActiveLines: [2, 3, 4],
            graphNodes: [
              { id: "30", x: 65, y: 18, dist: "bf=+2", state: "active" },
              { id: "10", x: 30, y: 50, dist: "rot L", state: "queued" },
              { id: "20", x: 50, y: 82, dist: "zigzag", state: "waiting" },
            ],
            graphEdges: [
              { from: "30", to: "10", active: true },
              { from: "10", to: "20", active: true },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-tries",
        moduleNumber: 6,
        title: "Tries",
        visualMode: "tree_graph",
        pythonRunnable: `class TrieNode:
    def __init__(self):
        self.children = {}
        self.is_end = False

root = TrieNode()
for word in ["cat", "car", "dog"]:
    cur = root
    for ch in word:
        cur = cur.children.setdefault(ch, TrieNode())
    cur.is_end = True

def starts_with(prefix: str) -> bool:
    cur = root
    for ch in prefix:
        if ch not in cur.children:
            return False
        cur = cur.children[ch]
    return True

print("startsWith('ca'):", starts_with("ca"), "| startsWith('do'):", starts_with("do"), "| startsWith('z'):", starts_with("z"))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Share Common Prefixes Character-by-Character",
            explanation:
              "A Trie (prefix tree) stores words by branching one character per edge. Both 'cat' and 'car' share the `root -> c -> a` path, making autocomplete prefix lookups O(L) where L is prefix length!",
            readoutLabel: "Shared prefix",
            readoutValue: "'c' -> 'a' shared by 'cat' and 'car'",
            javaCode: `class TrieNode {
  TrieNode[] next = new TrieNode[26];
  boolean isEnd = false;
}`,
            javaActiveLines: [1, 2, 3],
            pythonCode: `class TrieNode:
    def __init__(self):
        self.children = {}
        self.is_end = False`,
            pythonActiveLines: [1, 3, 4],
            graphNodes: [
              { id: "root", x: 50, y: 18, state: "visited" },
              { id: "c", x: 32, y: 44, state: "visited" },
              { id: "a", x: 32, y: 66, dist: "prefix", state: "active" },
              { id: "t*", x: 18, y: 84, dist: "end", state: "queued" },
              { id: "r*", x: 46, y: 84, dist: "end", state: "queued" },
              { id: "d", x: 72, y: 44, state: "waiting" },
            ],
            graphEdges: [
              { from: "root", to: "c", active: true },
              { from: "c", to: "a", active: true },
              { from: "a", to: "t*" },
              { from: "a", to: "r*" },
              { from: "root", to: "d" },
            ],
          },
          {
            tag: "STEP",
            title: "Insert & Prefix Search Both Walk `O(word.length)` Edges",
            explanation:
              "To search prefix 'ca', walk `root -> c -> a`. Two steps—completely independent of whether the dictionary has 10 words or 10 million words!",
            readoutLabel: "Search('ca')",
            readoutValue: "2 edge hops -> true (O(L) time)",
            javaCode: `TrieNode cur = root;
for (char ch : prefix.toCharArray()) {
  if (cur.next[ch - 'a'] == null) return false;
  cur = cur.next[ch - 'a'];
}
return true;`,
            javaActiveLines: [2, 3, 4, 6],
            pythonCode: `cur = root
for ch in prefix:
    if ch not in cur.children:
        return False
    cur = cur.children[ch]
return True`,
            pythonActiveLines: [2, 3, 5, 6],
            graphNodes: [
              { id: "root", x: 50, y: 18, state: "visited" },
              { id: "c", x: 32, y: 44, state: "visited" },
              { id: "a", x: 32, y: 66, dist: "MATCH", state: "active" },
              { id: "t*", x: 18, y: 84, dist: "word", state: "queued" },
              { id: "r*", x: 46, y: 84, dist: "word", state: "queued" },
            ],
            graphEdges: [
              { from: "root", to: "c", active: true },
              { from: "c", to: "a", active: true },
              { from: "a", to: "t*" },
              { from: "a", to: "r*" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: `search('ca')` Needs `isEnd == true`, Not Just Path Existence",
            explanation:
              "If 'cat' is inserted, the nodes `c -> a` exist, so `startsWith('ca')` is true—yet `search('ca')` must return false unless 'ca' itself was marked `isEnd = true`!",
            readoutLabel: "Word vs prefix",
            readoutValue: "search() checks cur.isEnd | startsWith() returns true",
            javaCode: `boolean search(String word) {
  TrieNode node = walk(word);
  return node != null && node.isEnd; // NOT just node != null!
}`,
            javaActiveLines: [3],
            pythonCode: `def search(word: str) -> bool:
    node = walk(word)
    return node is not None and node.is_end  # NOT just node!`,
            pythonActiveLines: [3],
            graphNodes: [
              { id: "c", x: 35, y: 25, state: "visited" },
              { id: "a", x: 50, y: 55, dist: "isEnd=false!", state: "active" },
              { id: "t*", x: 65, y: 82, dist: "isEnd=true", state: "queued" },
            ],
            graphEdges: [
              { from: "c", to: "a", active: true },
              { from: "a", to: "t*" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-segment-trees",
        moduleNumber: 6,
        title: "Segment Trees",
        visualMode: "tree_graph",
        pythonRunnable: `arr = [2, 5, 1, 4]
n = len(arr)
tree = [0] * (4 * n)

def build(node, l, r):
    if l == r:
        tree[node] = arr[l]
        return
    mid = (l + r) // 2
    build(2 * node, l, mid)
    build(2 * node + 1, mid + 1, r)
    tree[node] = tree[2 * node] + tree[2 * node + 1]

def query(node, l, r, ql, qr):
    if qr < l or r < ql: return 0
    if ql <= l and r <= qr: return tree[node]
    mid = (l + r) // 2
    return query(2 * node, l, mid, ql, qr) + query(2 * node + 1, mid + 1, r, ql, qr)

build(1, 0, n - 1)
print("Sum [1..3]:", query(1, 0, n - 1, 1, 3))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "When Arrays Mutate AND Need Range Queries, Segment Trees Shine",
            explanation:
              "Prefix sums give O(1) range sums, but updating one element forces O(n) rebuild. A segment tree caches interval sums in a binary tree so BOTH point updates and range queries run in O(log n)!",
            readoutLabel: "Array [2, 5, 1, 4]",
            readoutValue: "Root [0..3]=12 | L[0..1]=7 | R[2..3]=5",
            javaCode: `void build(int node, int l, int r) {
  if (l == r) { tree[node] = arr[l]; return; }
  int mid = (l + r) / 2;
  build(2 * node, l, mid);
  build(2 * node + 1, mid + 1, r);
  tree[node] = tree[2 * node] + tree[2 * node + 1];
}`,
            javaActiveLines: [1, 4, 5, 6],
            pythonCode: `def build(node, l, r):
    if l == r:
        tree[node] = arr[l]; return
    mid = (l + r) // 2
    build(2 * node, l, mid)
    build(2 * node + 1, mid + 1, r)
    tree[node] = tree[2 * node] + tree[2 * node + 1]`,
            pythonActiveLines: [4, 5, 6, 7],
            graphNodes: [
              { id: "[0..3]=12", x: 50, y: 18, state: "visited" },
              { id: "[0..1]=7", x: 28, y: 50, state: "visited" },
              { id: "[2..3]=5", x: 72, y: 50, state: "visited" },
              { id: "0:2", x: 16, y: 82, state: "waiting" },
              { id: "1:5", x: 38, y: 82, state: "waiting" },
              { id: "2:1", x: 62, y: 82, state: "waiting" },
              { id: "3:4", x: 84, y: 82, state: "waiting" },
            ],
            graphEdges: [
              { from: "[0..3]=12", to: "[0..1]=7", active: true },
              { from: "[0..3]=12", to: "[2..3]=5", active: true },
              { from: "[0..1]=7", to: "0:2" },
              { from: "[0..1]=7", to: "1:5" },
              { from: "[2..3]=5", to: "2:1" },
              { from: "[2..3]=5", to: "3:4" },
            ],
          },
          {
            tag: "STEP",
            title: "Query [1..3] Combines Disjoint Covered Intervals",
            explanation:
              "For query [1..3], node `[2..3]` is completely inside `[1..3]` so it returns `5` immediately without descending! Left side picks leaf `1:5`. Result: `5 + 5 = 10`.",
            readoutLabel: "Query [1..3]",
            readoutValue: "leaf[1]=5 + range[2..3]=5 -> 10",
            javaCode: `int query(int node, int l, int r, int ql, int qr) {
  if (qr < l || r < ql) return 0;         // disjoint
  if (ql <= l && r <= qr) return tree[node]; // total overlap!
  int mid = (l + r) / 2;
  return query(2 * node, l, mid, ql, qr)
       + query(2 * node + 1, mid + 1, r, ql, qr);
}`,
            javaActiveLines: [2, 3, 5, 6],
            pythonCode: `def query(node, l, r, ql, qr):
    if qr < l or r < ql: return 0
    if ql <= l and r <= qr: return tree[node]
    mid = (l + r) // 2
    return query(2 * node, l, mid, ql, qr) + query(2 * node + 1, mid + 1, r, ql, qr)`,
            pythonActiveLines: [2, 3, 5],
            graphNodes: [
              { id: "[0..3]=12", x: 50, y: 18, state: "visited" },
              { id: "[0..1]=7", x: 28, y: 50, state: "queued" },
              { id: "[2..3]=5", x: 72, y: 50, dist: "HIT!", state: "active" },
              { id: "0:2", x: 16, y: 82, dist: "out", state: "waiting" },
              { id: "1:5", x: 38, y: 82, dist: "HIT!", state: "active" },
              { id: "2:1", x: 62, y: 82, state: "waiting" },
              { id: "3:4", x: 84, y: 82, state: "waiting" },
            ],
            graphEdges: [
              { from: "[0..3]=12", to: "[0..1]=7", active: true },
              { from: "[0..3]=12", to: "[2..3]=5", active: true },
              { from: "[0..1]=7", to: "0:2" },
              { from: "[0..1]=7", to: "1:5", active: true },
              { from: "[2..3]=5", to: "2:1" },
              { from: "[2..3]=5", to: "3:4" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Allocate `4 * n` Array Size for Heap-Indexed Trees",
            explanation:
              "When n is not a power of 2, the deepest level still leaves index gaps up to ~4n. Allocating only `2 * n` throws ArrayIndexOutOfBoundsException on non-power-of-two n!",
            readoutLabel: "Array sizing",
            readoutValue: "Use 4 * n slots for 1-based tree array",
            javaCode: `int[] tree = new int[4 * n]; // safe upper bound for all n!`,
            javaActiveLines: [1],
            pythonCode: `tree = [0] * (4 * n)  # safe upper bound for all n!`,
            pythonActiveLines: [1],
            graphNodes: [
              { id: "node 1", x: 50, y: 25, dist: "4*n array", state: "active" },
              { id: "2*node", x: 30, y: 70, dist: "left", state: "visited" },
              { id: "2*node+1", x: 70, y: 70, dist: "right", state: "visited" },
            ],
            graphEdges: [
              { from: "node 1", to: "2*node", active: true },
              { from: "node 1", to: "2*node+1", active: true },
            ],
          },
        ],
      },
    ],
  },
  {
    moduleNumber: 7,
    title: "07. Heaps",
    lessons: [
      {
        kind: "algo",
        id: "algo-binary-heaps",
        moduleNumber: 7,
        title: "Binary Heaps",
        visualMode: "stack_queue_heap",
        pythonRunnable: `import heapq

heap = []
for x in [10, 4, 7, 2]:
    heapq.heappush(heap, x)
    print(f"push {x} -> heap array: {heap}, min={heap[0]}")
print("heappop() min:", heapq.heappop(heap), "| remaining:", heap)`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Complete Binary Tree Stored Flat in an Array",
            explanation:
              "A min-heap keeps the smallest value at index 0 (`root`), and every parent `arr[i]` is `<=` its two children at `2*i + 1` and `2*i + 2`. No node pointers needed!",
            readoutLabel: "Parent/Child math",
            readoutValue: "left = 2i+1, right = 2i+2, parent = (i-1)//2",
            javaCode: `// Parent at i, children at 2*i + 1 and 2*i + 2
int parent(int i) { return (i - 1) / 2; }
int left(int i)   { return 2 * i + 1; }
int right(int i)  { return 2 * i + 2; }`,
            javaActiveLines: [2, 3, 4],
            pythonCode: `# Parent at i, children at 2*i + 1 and 2*i + 2
parent = lambda i: (i - 1) // 2
left   = lambda i: 2 * i + 1
right  = lambda i: 2 * i + 2`,
            pythonActiveLines: [2, 3, 4],
            nodes: [
              { id: "h0", label: "idx0: 2", badge: "MIN ROOT", state: "match" },
              { id: "h1", label: "idx1: 4", badge: "L of 0", state: "default" },
              { id: "h2", label: "idx2: 7", badge: "R of 0", state: "default" },
              { id: "h3", label: "idx3: 10", badge: "L of 1", state: "default" },
            ],
          },
          {
            tag: "STEP",
            title: "Sift Up on Push, Sift Down on Pop — Both O(log n)",
            explanation:
              "Pushing appends at the bottom end and swaps upward (`siftUp`) while smaller than parent. Popping swaps the last item into root `[0]` and sinks it downward (`siftDown`) past the smaller child.",
            readoutLabel: "Insert 1",
            readoutValue: "idx4(1) sifts up: 4 -> 2 -> new MIN ROOT = 1",
            javaCode: `void siftUp(int i) {
  while (i > 0 && heap[i] < heap[(i - 1) / 2]) {
    swap(i, (i - 1) / 2);
    i = (i - 1) / 2;
  }
}`,
            javaActiveLines: [2, 3, 4],
            pythonCode: `def sift_up(heap: list[int], i: int) -> None:
    while i > 0 and heap[i] < heap[(i - 1) // 2]:
        p = (i - 1) // 2
        heap[i], heap[p] = heap[p], heap[i]
        i = p`,
            pythonActiveLines: [2, 4, 5],
            nodes: [
              { id: "h0", label: "idx0: 1", badge: "NEW MIN!", state: "match" },
              { id: "h1", label: "idx1: 2", badge: "swapped down", state: "active" },
              { id: "h2", label: "idx2: 7", state: "default" },
              { id: "h3", label: "idx3: 10", state: "default" },
              { id: "h4", label: "idx4: 4", state: "default" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: A Heap Is NOT Sorted—Only `heap[0]` Is Guaranteed Min",
            explanation:
              "Reading `heap[1]` or `heap[-1]` does NOT give the second-smallest or largest item! `heap` only guarantees parent <= children, not sibling order.",
            notice: "In Python, `heapq` only implements a min-heap; negate values (`-x`) to simulate a max-heap.",
            readoutLabel: "Max-heap in Python",
            readoutValue: "Push (-x) into heapq, negate on pop",
            javaCode: `// Java defaults to min-heap; pass Comparator.reverseOrder() for max-heap:
PriorityQueue<Integer> maxHeap = new PriorityQueue<>(Comparator.reverseOrder());`,
            javaActiveLines: [2],
            pythonCode: `# Python heapq has no max-heap flag -> negate numbers:
heapq.heappush(max_heap, -val)
largest = -heapq.heappop(max_heap)`,
            pythonActiveLines: [2, 3],
            nodes: [
              { id: "h0", label: "idx0: 1", badge: "ONLY GUARANTEED MIN", state: "match" },
              { id: "h1", label: "idx1: 5", badge: "sibling order arbitrary", state: "dim" },
              { id: "h2", label: "idx2: 3", badge: "3 < 5 is valid!", state: "active" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-building-a-heap",
        moduleNumber: 7,
        title: "Building a Heap",
        visualMode: "stack_queue_heap",
        pythonRunnable: `import heapq

nums = [9, 5, 6, 2, 3, 8]
heapq.heapify(nums)  # Floyd's O(n) in-place algorithm
print("Heapified in O(n):", nums)
print("Sorted extraction:", [heapq.heappop(nums) for _ in range(len(nums))])`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Pushing n Items One by One Takes O(n log n); Floyd's Heapify Takes O(n)!",
            explanation:
              "Half the nodes in a binary heap are leaves that already satisfy the heap rule with height 0. Starting from the last non-leaf `(n // 2 - 1)` down to `0` and sifting down runs in linear O(n) time!",
            readoutLabel: "Start index",
            readoutValue: "n=6 -> leaves [3..5] skipped, start at idx 2",
            javaCode: `void buildHeap(int[] a) {
  for (int i = a.length / 2 - 1; i >= 0; i--) {
    siftDown(a, a.length, i);
  }
}`,
            javaActiveLines: [2, 3],
            pythonCode: `def build_heap(a: list[int]) -> None:
    for i in range(len(a) // 2 - 1, -1, -1):
        sift_down(a, len(a), i)`,
            pythonActiveLines: [2, 3],
            nodes: [
              { id: "0", label: "idx0: 9", badge: "todo", state: "default" },
              { id: "1", label: "idx1: 5", badge: "todo", state: "default" },
              { id: "2", label: "idx2: 6", badge: "START SIFT", state: "active" },
              { id: "3", label: "idx3: 2", badge: "leaf (ok)", state: "dim" },
              { id: "4", label: "idx4: 3", badge: "leaf (ok)", state: "dim" },
              { id: "5", label: "idx5: 8", badge: "leaf (ok)", state: "dim" },
            ],
          },
          {
            tag: "STEP",
            title: "Sift Down Bottom-Up So Most Nodes Travel Only 0–1 Levels",
            explanation:
              "Sifting down idx 2 (`6 <= 8`, stays), then idx 1 (`5 > 2`, swaps with `2`), then idx 0 (`9` sinks past `2` and `3`). Final heap array: `[2, 3, 6, 5, 9, 8]`!",
            readoutLabel: "Total work",
            readoutValue: "O(n) linear heapify",
            javaCode: `// Java PriorityQueue(Collection) uses Floyd's O(n) heapify:
PriorityQueue<Integer> pq = new PriorityQueue<>(Arrays.asList(9, 5, 6, 2, 3, 8));`,
            javaActiveLines: [2],
            pythonCode: `import heapq
heapq.heapify(nums)  # modifies list in-place in O(n)`,
            pythonActiveLines: [2],
            nodes: [
              { id: "0", label: "idx0: 2", badge: "MIN ROOT", state: "match" },
              { id: "1", label: "idx1: 3", state: "match" },
              { id: "2", label: "idx2: 6", state: "default" },
              { id: "3", label: "idx3: 5", state: "default" },
              { id: "4", label: "idx4: 9", state: "default" },
              { id: "5", label: "idx5: 8", state: "default" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Looping `new PriorityQueue<>()` + `.add()` Wastes log n Factor",
            explanation:
              "Inserting elements one by one into an empty heap does `siftUp` on the deep leaf levels where most nodes live (`n/2` nodes travel `log n`), costing O(n log n) instead of O(n).",
            readoutLabel: "Build complexity",
            readoutValue: "heapify(arr): O(n) vs n * push(): O(n log n)",
            javaCode: `// O(n): pass collection directly into constructor!
PriorityQueue<Integer> fast = new PriorityQueue<>(list);`,
            javaActiveLines: [2],
            pythonCode: `# O(n): use heapq.heapify(list) instead of looping heappush!
heapq.heapify(nums)`,
            pythonActiveLines: [2],
            nodes: [
              { id: "fast", label: "heapify() bottom-up", badge: "O(n)", state: "match" },
              { id: "slow", label: "n x heappush()", badge: "O(n log n)", state: "dim" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-priority-queues",
        moduleNumber: 7,
        title: "Priority Queues",
        visualMode: "stack_queue_heap",
        pythonRunnable: `import heapq

tasks = []
heapq.heappush(tasks, (2, 0, "email-digest"))
heapq.heappush(tasks, (1, 1, "payment-webhook"))
heapq.heappush(tasks, (1, 2, "auth-refresh"))
while tasks:
    prio, seq, name = heapq.heappop(tasks)
    print(f"Run prio={prio} seq={seq}: {name}")`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Always Dequeue the Highest-Priority Item Regardless of Arrival",
            explanation:
              "Unlike a FIFO queue, a Priority Queue serves by priority score first—e.g. urgent payment webhook (prio 1) jumps ahead of email digest (prio 2) in O(log n).",
            readoutLabel: "Next to run",
            readoutValue: "(1, 'payment-webhook') beats (2, 'email')",
            javaCode: `record Task(int prio, String name) {}
PriorityQueue<Task> pq = new PriorityQueue<>(
  Comparator.comparingInt(Task::prio)
);
pq.offer(new Task(2, "email-digest"));
pq.offer(new Task(1, "payment-webhook"));`,
            javaActiveLines: [2, 3, 6],
            pythonCode: `import heapq
pq = []
heapq.heappush(pq, (2, "email-digest"))
heapq.heappush(pq, (1, "payment-webhook"))`,
            pythonActiveLines: [3, 4],
            nodes: [
              { id: "t1", label: "p=1: payment-webhook", badge: "TOP PRIO", state: "match" },
              { id: "t2", label: "p=2: email-digest", badge: "waiting", state: "default" },
            ],
          },
          {
            tag: "STEP",
            title: "Break Equal-Priority Ties Using an Increasing Ticket Number",
            explanation:
              "When two jobs both have priority 1, pushing `(prio, ticketNumber, job)` runs whoever arrived first—and prevents Python from crashing when comparing objects.",
            readoutLabel: "Tuple key",
            readoutValue: "(prio, seq, obj) prevents comparison crash",
            javaCode: `Comparator<Task> cmp = Comparator.comparingInt(Task::prio)
  .thenComparingInt(Task::seq);`,
            javaActiveLines: [1, 2],
            pythonCode: `seq += 1
heapq.heappush(pq, (prio, seq, task_obj))`,
            pythonActiveLines: [1, 2],
            nodes: [
              { id: "t1", label: "(1, #1) payment", badge: "RUNS 1ST", state: "match" },
              { id: "t3", label: "(1, #2) auth-refresh", badge: "RUNS 2ND", state: "active" },
              { id: "t2", label: "(2, #0) email", badge: "RUNS 3RD", state: "default" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Python `TypeError` When Tuples Tie on First Element!",
            explanation:
              "In Python, `(1, nodeA) < (1, nodeB)` compares `nodeA < nodeB` when priorities match! If `node` is a custom class or dict, Python throws `TypeError: '<' not supported`.",
            readoutLabel: "Tuple safety",
            readoutValue: "Always place a unique counter `seq` before custom objects",
            javaCode: `// In Java, subtraction comparator (a, b) -> a - b can overflow!
// Always use Integer.compare(a, b) instead!`,
            javaActiveLines: [2],
            pythonCode: `# TRAP: heappush(pq, (dist, node_obj)) crashes on equal dist!
# FIX:
heappush(pq, (dist, next(counter), node_obj))`,
            pythonActiveLines: [3],
            nodes: [
              { id: "ok", label: "(dist, seq, obj)", badge: "SAFE TIE-BREAK", state: "match" },
              { id: "bad", label: "(dist, obj)", badge: "TypeError on tie!", state: "dim" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-top-k-problems",
        moduleNumber: 7,
        title: "Top-K Problems",
        visualMode: "stack_queue_heap",
        pythonRunnable: `import heapq

def top_k_largest(nums: list[int], k: int) -> list[int]:
    min_heap = []
    for x in nums:
        heapq.heappush(min_heap, x)
        if len(min_heap) > k:
            dropped = heapq.heappop(min_heap)
            print(f"Evict smallest {dropped}, keep {min_heap}")
    return sorted(min_heap, reverse=True)

print("Top 3 largest:", top_k_largest([5, 1, 9, 3, 12, 7], 3))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Keep a Min-Heap of Size K to Find the K Largest Elements!",
            explanation:
              "Counter-intuitive trick: to find the TOP K LARGEST numbers, maintain a MIN-heap of size K! Why? Because the heap root is the gatekeeper—the smallest of the top K.",
            readoutLabel: "Heap capacity K=3",
            readoutValue: "After [5, 1, 9] -> min-heap root = 1",
            javaCode: `PriorityQueue<Integer> minHeap = new PriorityQueue<>();
for (int x : nums) {
  minHeap.offer(x);
  if (minHeap.size() > k) minHeap.poll();
}`,
            javaActiveLines: [1, 3, 4],
            pythonCode: `min_heap = []
for x in nums:
    heapq.heappush(min_heap, x)
    if len(min_heap) > k:
        heapq.heappop(min_heap)`,
            pythonActiveLines: [3, 4, 5],
            nodes: [
              { id: "k0", label: "root: 1", badge: "GATEKEEPER", state: "active" },
              { id: "k1", label: "5", state: "default" },
              { id: "k2", label: "9", state: "default" },
            ],
          },
          {
            tag: "STEP",
            title: "Whenever Heap Exceeds K, Evict the Weakest Member in O(log K)",
            explanation:
              "When 3, 12, 7 arrive, pushing then popping keeps size capped at K = 3. Total runtime is O(n log K) and space is only O(K)—even on an infinite data stream!",
            readoutLabel: "Final top-3 heap",
            readoutValue: "Min-heap holds [7, 9, 12] -> Kth largest = 7",
            javaCode: `return minHeap.peek(); // root is the K-th largest element!`,
            javaActiveLines: [1],
            pythonCode: `return min_heap[0]  # root is the K-th largest element!`,
            pythonActiveLines: [1],
            nodes: [
              { id: "k0", label: "root: 7", badge: "3rd LARGEST", state: "match" },
              { id: "k1", label: "9", state: "match" },
              { id: "k2", label: "12", state: "match" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Reverse the Rule—Use Max-Heap for K Smallest",
            explanation:
              "Using a max-heap for Top-K Largest holds ALL n elements in memory (O(n log n)). Flip the polarity: Min-Heap(size K) for K Largest, Max-Heap(size K) for K Smallest.",
            readoutLabel: "Polarity rule",
            readoutValue: "K Largest -> Min-Heap | K Smallest -> Max-Heap",
            javaCode: `// K Largest  -> new PriorityQueue<>() (min-heap, poll smallest)
// K Smallest -> new PriorityQueue<>(Comparator.reverseOrder())`,
            javaActiveLines: [1, 2],
            pythonCode: `# K Largest  -> push x, heappop drops smallest
# K Smallest -> push -x, heappop drops largest`,
            pythonActiveLines: [1, 2],
            nodes: [
              { id: "lg", label: "K Largest -> MinHeap(K)", badge: "O(n log K)", state: "match" },
              { id: "sm", label: "K Smallest -> MaxHeap(K)", badge: "O(n log K)", state: "active" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-median-of-a-stream",
        moduleNumber: 7,
        title: "Median of a Stream",
        visualMode: "stack_queue_heap",
        pythonRunnable: `import heapq

class MedianFinder:
    def __init__(self):
        self.lo = []  # max-heap (negated) for smaller half
        self.hi = []  # min-heap for larger half

    def add(self, num: int) -> None:
        heapq.heappush(self.lo, -num)
        heapq.heappush(self.hi, -heapq.heappop(self.lo))
        if len(self.hi) > len(self.lo):
            heapq.heappush(self.lo, -heapq.heappop(self.hi))

    def median(self) -> float:
        if len(self.lo) > len(self.hi):
            return float(-self.lo[0])
        return (-self.lo[0] + self.hi[0]) / 2.0

mf = MedianFinder()
for v in [5, 15, 1, 3]:
    mf.add(v)
    print(f"added {v:>2} -> median = {mf.median()}")`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Split the Stream Into Two Balanced Heaps Facing Each Other",
            explanation:
              "Keep a Max-Heap `lo` for the smaller half and a Min-Heap `hi` for the larger half. The median always sits right at the boundary: `lo.top()` and `hi.top()`!",
            readoutLabel: "After [5, 15, 1, 3]",
            readoutValue: "lo(max)=[3, 1] | hi(min)=[5, 15]",
            javaCode: `PriorityQueue<Integer> lo = new PriorityQueue<>(Comparator.reverseOrder());
PriorityQueue<Integer> hi = new PriorityQueue<>();`,
            javaActiveLines: [1, 2],
            pythonCode: `lo = []  # max-heap via negated ints
hi = []  # min-heap`,
            pythonActiveLines: [1, 2],
            nodes: [
              { id: "lo1", label: "lo max: 3", badge: "LEFT MAX", state: "match" },
              { id: "lo2", label: "1", state: "default" },
              { id: "hi1", label: "hi min: 5", badge: "RIGHT MIN", state: "match" },
              { id: "hi2", label: "15", state: "default" },
            ],
          },
          {
            tag: "STEP",
            title: "Route Through `lo` Then `hi`, and Rebalance Size Difference <= 1",
            explanation:
              "Always push new number to `lo`, move `lo`'s max over to `hi`, and if `len(hi) > len(lo)`, move `hi`'s min back to `lo`. Every insert takes O(log n) and keeps `lo` >= `hi` by at most 1.",
            readoutLabel: "Median readout",
            readoutValue: "(3 + 5) / 2 = 4.0 in O(1)",
            javaCode: `void addNum(int num) {
  lo.offer(num);
  hi.offer(lo.poll());
  if (hi.size() > lo.size()) lo.offer(hi.poll());
}
double findMedian() {
  return lo.size() > hi.size() ? lo.peek() : (lo.peek() + hi.peek()) / 2.0;
}`,
            javaActiveLines: [2, 3, 4, 7],
            pythonCode: `heapq.heappush(lo, -num)
heapq.heappush(hi, -heapq.heappop(lo))
if len(hi) > len(lo):
    heapq.heappush(lo, -heapq.heappop(hi))`,
            pythonActiveLines: [1, 2, 3, 4],
            nodes: [
              { id: "lo", label: "lo top = 3", badge: "size=2", state: "match" },
              { id: "mid", label: "median = 4.0", badge: "(3+5)/2", state: "active" },
              { id: "hi", label: "hi top = 5", badge: "size=2", state: "match" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Integer Division `(a + b) / 2` Drops `.5` in Java",
            explanation:
              "When total count is even, `(3 + 4) / 2` evaluates to `3` in Java int math! Always divide by `2.0` (and guard overflow with `((long) lo.peek() + hi.peek()) / 2.0`).",
            readoutLabel: "Float division",
            readoutValue: "Divide by 2.0 -> 3.5 instead of 3",
            javaCode: `// Use 2.0, NOT 2!
return ((long) lo.peek() + hi.peek()) / 2.0;`,
            javaActiveLines: [2],
            pythonCode: `# In Python 3, single / always produces float:
return (-lo[0] + hi[0]) / 2.0`,
            pythonActiveLines: [2],
            nodes: [
              { id: "f", label: "(3 + 4) / 2.0 = 3.5", badge: "EXACT", state: "match" },
              { id: "i", label: "(3 + 4) / 2 = 3", badge: "TRUNCATED!", state: "dim" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-heap-sort",
        moduleNumber: 7,
        title: "Heap Sort",
        visualMode: "stack_queue_heap",
        pythonRunnable: `def sift_down(a: list[int], n: int, i: int) -> None:
    while True:
        best = i
        l, r = 2 * i + 1, 2 * i + 2
        if l < n and a[l] > a[best]: best = l
        if r < n and a[r] > a[best]: best = r
        if best == i: break
        a[i], a[best] = a[best], a[i]
        i = best

def heap_sort(a: list[int]) -> list[int]:
    n = len(a)
    for i in range(n // 2 - 1, -1, -1):
        sift_down(a, n, i)
    for end in range(n - 1, 0, -1):
        a[0], a[end] = a[end], a[0]
        sift_down(a, end, 0)
    return a

print("Heap sorted:", heap_sort([4, 10, 3, 5, 1]))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Build a Max-Heap In-Place, Then Swap Root to the Back",
            explanation:
              "To sort ascending in O(1) extra space, build a MAX-heap so the largest item sits at index 0. Swap `a[0]` with the last unsorted index `end`, then shrink heap size by 1.",
            readoutLabel: "Phase 1: Max-Heap",
            readoutValue: "[10, 5, 3, 4, 1] -> max 10 at root",
            javaCode: `for (int i = n / 2 - 1; i >= 0; i--) siftDown(a, n, i);
for (int end = n - 1; end > 0; end--) {
  swap(a, 0, end);     // move max to sorted tail!
  siftDown(a, end, 0); // restore max-heap on [0..end-1]
}`,
            javaActiveLines: [1, 3, 4],
            pythonCode: `for i in range(n // 2 - 1, -1, -1):
    sift_down(a, n, i)
for end in range(n - 1, 0, -1):
    a[0], a[end] = a[end], a[0]
    sift_down(a, end, 0)`,
            pythonActiveLines: [1, 4, 5],
            nodes: [
              { id: "0", label: "idx0: 10", badge: "MAX ROOT", state: "active" },
              { id: "1", label: "idx1: 5", state: "default" },
              { id: "2", label: "idx2: 3", state: "default" },
              { id: "3", label: "idx3: 4", state: "default" },
              { id: "4", label: "idx4: 1", badge: "swap target", state: "active" },
            ],
          },
          {
            tag: "STEP",
            title: "Sorted Suffix Grows Leftward From the End",
            explanation:
              "After swapping 10 to index 4 and sifting down `[0..3]`, 5 moves to root, then swaps to index 3, etc. Guaranteed O(n log n) worst-case with O(1) auxiliary memory!",
            readoutLabel: "Sorted tail",
            readoutValue: "Heap [4, 1, 3] | Sorted tail [5, 10]",
            javaCode: `swap(a, 0, end);     // lock largest at index end
siftDown(a, end, 0); // sift only within [0..end-1]`,
            javaActiveLines: [1, 2],
            pythonCode: `a[0], a[end] = a[end], a[0]  # lock largest at index end
sift_down(a, end, 0)         # sift only within [0..end-1]`,
            pythonActiveLines: [1, 2],
            nodes: [
              { id: "0", label: "idx0: 4", badge: "HEAP", state: "active" },
              { id: "1", label: "idx1: 1", badge: "HEAP", state: "default" },
              { id: "2", label: "idx2: 3", badge: "HEAP", state: "default" },
              { id: "3", label: "idx3: 5", badge: "LOCKED", state: "match" },
              { id: "4", label: "idx4: 10", badge: "LOCKED", state: "match" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Heap Sort Is NOT Stable and Has Poor Cache Locality",
            explanation:
              "Long-range swaps between index 0 and index `end` disrupt equal-key order (unstable) and jump across memory lines—making QuickSort/TimSort faster in practice despite O(n log n) worst-case.",
            readoutLabel: "Tradeoff",
            readoutValue: "O(n log n) worst-case, O(1) space, UNSTABLE",
            javaCode: `// Pass current heap size \`end\` to siftDown, NOT \`a.length\`!
siftDown(a, end, 0); // otherwise you pull sorted elements back into heap!`,
            javaActiveLines: [2],
            pythonCode: `# Pass current heap size \`end\` to sift_down, NOT \`len(a)\`!
sift_down(a, end, 0)`,
            pythonActiveLines: [2],
            nodes: [
              { id: "bound", label: "heap limit = end", badge: "DO NOT READ >= end", state: "active" },
            ],
          },
        ],
      },
    ],
  },
  {
    moduleNumber: 8,
    title: "08. Graphs",
    lessons: [
      {
        kind: "algo",
        id: "algo-graph-representation",
        moduleNumber: 8,
        title: "Graph Representation",
        visualMode: "tree_graph",
        pythonRunnable: `edges = [("A", "B", 4), ("A", "C", 2), ("B", "C", 5)]
adj = {"A": [], "B": [], "C": []}
for u, v, w in edges:
    adj[u].append((v, w))
    adj[v].append((u, w))  # omit for directed graph
for node, nbrs in adj.items():
    print(f"{node} -> {nbrs}")`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Adjacency List Stores Only Existing Edges: O(V + E) Space",
            explanation:
              "Most real graphs (roads, social networks, call graphs) are sparse. Mapping each vertex `u` to a list of `(neighbor, weight)` tuples takes O(V + E) space and iterates neighbors fast.",
            readoutLabel: "Space cost",
            readoutValue: "Adj List: O(V + E) | Matrix: O(V²)",
            javaCode: `List<List<int[]>> adj = new ArrayList<>();
for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
for (int[] e : edges) {
  adj.get(e[0]).add(new int[]{e[1], e[2]});
}`,
            javaActiveLines: [1, 3, 4],
            pythonCode: `from collections import defaultdict
adj = defaultdict(list)
for u, v, w in edges:
    adj[u].append((v, w))`,
            pythonActiveLines: [2, 3, 4],
            graphNodes: [
              { id: "A", x: 25, y: 25, dist: "->B,C", state: "active" },
              { id: "B", x: 75, y: 25, dist: "->A,C", state: "queued" },
              { id: "C", x: 50, y: 78, dist: "->A,B", state: "waiting" },
            ],
            graphEdges: [
              { from: "A", to: "B", weight: "4", active: true },
              { from: "A", to: "C", weight: "2", active: true },
              { from: "B", to: "C", weight: "5" },
            ],
          },
          {
            tag: "STEP",
            title: "Adjacency Matrix Gives O(1) Edge Check at O(V²) Memory",
            explanation:
              "When the graph is small and dense (`V <= 500`) or runs Floyd–Warshall, a 2D `mat[u][v]` matrix checks whether edge `(u, v)` exists in a single lookup.",
            readoutLabel: "Edge lookup",
            readoutValue: "Matrix: O(1) check | List: O(deg(u)) check",
            javaCode: `int[][] mat = new int[n][n];
mat[u][v] = weight;
// Directed edge u -> v only; undirected sets both mat[u][v] and mat[v][u]`,
            javaActiveLines: [1, 2],
            pythonCode: `mat = [[0] * n for _ in range(n)]
mat[u][v] = weight  # O(1) check: if mat[u][v]:`,
            pythonActiveLines: [1, 2],
            graphNodes: [
              { id: "A", x: 25, y: 25, state: "visited" },
              { id: "B", x: 75, y: 25, state: "visited" },
              { id: "C", x: 50, y: 78, state: "visited" },
            ],
            graphEdges: [
              { from: "A", to: "B", weight: "mat[0][1]=4", active: true },
              { from: "A", to: "C", weight: "mat[0][2]=2", active: true },
              { from: "B", to: "C", weight: "mat[1][2]=5", active: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Undirected Graphs Need BOTH Directions `u->v` & `v->u`",
            explanation:
              "Forgetting `adj[v].append(u)` turns an undirected road into a one-way street! Also initialize all `V` vertices even if some nodes have degree 0.",
            readoutLabel: "Directed vs Undirected",
            readoutValue: "Add reverse edge ONLY for undirected graphs",
            javaCode: `adj.get(u).add(v);
adj.get(v).add(u); // REQUIRED for undirected graphs!`,
            javaActiveLines: [1, 2],
            pythonCode: `adj[u].append(v)
adj[v].append(u)  # REQUIRED for undirected graphs!`,
            pythonActiveLines: [1, 2],
            graphNodes: [
              { id: "u", x: 25, y: 50, state: "active" },
              { id: "v", x: 75, y: 50, state: "active" },
              { id: "iso", x: 50, y: 20, dist: "deg=0", state: "waiting" },
            ],
            graphEdges: [
              { from: "u", to: "v", weight: "<->", active: true },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-breadth-first-search",
        moduleNumber: 8,
        title: "Breadth-First Search",
        visualMode: "tree_graph",
        pythonRunnable: `from collections import deque

graph = {"S": ["A", "B"], "A": ["C"], "B": ["C", "D"], "C": [], "D": []}
dist = {"S": 0}
q = deque(["S"])
while q:
    u = q.popleft()
    for v in graph[u]:
        if v not in dist:
            dist[v] = dist[u] + 1
            q.append(v)
print("Shortest unweighted hops from S:", dist)`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Explore Concentric Distance Rings Using a FIFO Queue",
            explanation:
              "BFS radiates outward layer by layer from source S: distance 0 (`S`), then all distance 1 neighbors (`A, B`), before touching any distance 2 node (`C, D`).",
            readoutLabel: "Wavefront",
            readoutValue: "Queue = [A(1), B(1)] after popping S(0)",
            javaCode: `Queue<Integer> q = new ArrayDeque<>();
boolean[] seen = new boolean[n];
q.offer(start); seen[start] = true;
while (!q.isEmpty()) {
  int u = q.poll();
  for (int v : adj.get(u)) if (!seen[v]) { seen[v] = true; q.offer(v); }
}`,
            javaActiveLines: [3, 5, 6],
            pythonCode: `q = deque([start])
seen = {start}
while q:
    u = q.popleft()
    for v in adj[u]:
        if v not in seen:
            seen.add(v); q.append(v)`,
            pythonActiveLines: [1, 4, 6, 7],
            graphNodes: [
              { id: "S", x: 20, y: 50, dist: "d=0", state: "visited" },
              { id: "A", x: 48, y: 24, dist: "d=1", state: "queued" },
              { id: "B", x: 48, y: 76, dist: "d=1", state: "queued" },
              { id: "C", x: 80, y: 35, dist: "?", state: "waiting" },
              { id: "D", x: 80, y: 76, dist: "?", state: "waiting" },
            ],
            graphEdges: [
              { from: "S", to: "A", active: true },
              { from: "S", to: "B", active: true },
              { from: "A", to: "C" },
              { from: "B", to: "C" },
              { from: "B", to: "D" },
            ],
          },
          {
            tag: "STEP",
            title: "First Arrival Guarantees Shortest Unweighted Path!",
            explanation:
              "Popping A(1) queues C(2). When B(1) later inspects C, C is already seen at distance 2—so BFS never revisits C and finds all shortest hop counts in O(V + E).",
            readoutLabel: "Distances",
            readoutValue: "S:0, A:1, B:1, C:2, D:2",
            javaCode: `dist[v] = dist[u] + 1;
q.offer(v);`,
            javaActiveLines: [1, 2],
            pythonCode: `dist[v] = dist[u] + 1
q.append(v)`,
            pythonActiveLines: [1, 2],
            graphNodes: [
              { id: "S", x: 20, y: 50, dist: "d=0", state: "visited" },
              { id: "A", x: 48, y: 24, dist: "d=1", state: "visited" },
              { id: "B", x: 48, y: 76, dist: "d=1", state: "visited" },
              { id: "C", x: 80, y: 35, dist: "d=2", state: "active" },
              { id: "D", x: 80, y: 76, dist: "d=2", state: "active" },
            ],
            graphEdges: [
              { from: "S", to: "A", active: true },
              { from: "S", to: "B", active: true },
              { from: "A", to: "C", active: true },
              { from: "B", to: "D", active: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Mark `visited` When ENQUEUING, Not When Popping!",
            explanation:
              "If you wait until `q.popleft()` to mark `seen[v] = true`, both A and B enqueue C into the queue! On grids this blows up queue size exponentially and causes TLE.",
            readoutLabel: "Duplicate guard",
            readoutValue: "seen.add(v) right before q.append(v)",
            javaCode: `// CORRECT: mark seen BEFORE pushing to queue:
if (!seen[v]) {
  seen[v] = true; // right here!
  q.offer(v);
}`,
            javaActiveLines: [3, 4],
            pythonCode: `# CORRECT: mark seen BEFORE appending to deque:
if v not in seen:
    seen.add(v)   # right here!
    q.append(v)`,
            pythonActiveLines: [3, 4],
            graphNodes: [
              { id: "A", x: 35, y: 28, state: "visited" },
              { id: "B", x: 35, y: 72, state: "visited" },
              { id: "C", x: 75, y: 50, dist: "seen early!", state: "active" },
            ],
            graphEdges: [
              { from: "A", to: "C", weight: "1st enqueue", active: true },
              { from: "B", to: "C", weight: "skip!" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-depth-first-search",
        moduleNumber: 8,
        title: "Depth-First Search",
        visualMode: "tree_graph",
        pythonRunnable: `graph = {"A": ["B", "C"], "B": ["D"], "C": ["D"], "D": []}
seen, order = set(), []

def dfs(u: str) -> None:
    seen.add(u)
    order.append(u)
    for v in graph[u]:
        if v not in seen:
            dfs(v)

dfs("A")
print("DFS visit order:", order)`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Plunge Deep Along One Branch Until Hitting a Dead End",
            explanation:
              "DFS commits to the first unvisited neighbor (`A -> B -> D`) before backtracking to explore `C`. Uses recursion (call stack) or an explicit stack.",
            readoutLabel: "Current path",
            readoutValue: "A -> B -> D (depth 3)",
            javaCode: `void dfs(int u, boolean[] seen) {
  seen[u] = true;
  for (int v : adj.get(u)) {
    if (!seen[v]) dfs(v, seen);
  }
}`,
            javaActiveLines: [2, 3, 4],
            pythonCode: `def dfs(u: str) -> None:
    seen.add(u)
    for v in adj[u]:
        if v not in seen:
            dfs(v)`,
            pythonActiveLines: [2, 4, 5],
            graphNodes: [
              { id: "A", x: 20, y: 50, dist: "#1", state: "visited" },
              { id: "B", x: 50, y: 24, dist: "#2", state: "visited" },
              { id: "C", x: 50, y: 76, state: "waiting" },
              { id: "D", x: 80, y: 50, dist: "#3", state: "active" },
            ],
            graphEdges: [
              { from: "A", to: "B", active: true },
              { from: "A", to: "C" },
              { from: "B", to: "D", active: true },
              { from: "C", to: "D" },
            ],
          },
          {
            tag: "STEP",
            title: "Backtrack When All Neighbors Are Visited",
            explanation:
              "D has no unvisited neighbors, so DFS unwinds to B (done), back to A, then descends into C. C sees D is already in `seen` and skips it—visit order `[A, B, D, C]`.",
            readoutLabel: "Visit order",
            readoutValue: "[A, B, D, C] in O(V + E)",
            javaCode: `// After D and B return, A visits C:
// C checks !seen[D] -> false, returns!`,
            javaActiveLines: [1, 2],
            pythonCode: `# After D and B return, A visits C:
# C sees D in seen -> skips D and finishes!`,
            pythonActiveLines: [1, 2],
            graphNodes: [
              { id: "A", x: 20, y: 50, dist: "#1", state: "visited" },
              { id: "B", x: 50, y: 24, dist: "#2", state: "visited" },
              { id: "C", x: 50, y: 76, dist: "#4", state: "active" },
              { id: "D", x: 80, y: 50, dist: "#3", state: "visited" },
            ],
            graphEdges: [
              { from: "A", to: "B", active: true },
              { from: "A", to: "C", active: true },
              { from: "B", to: "D", active: true },
              { from: "C", to: "D" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Python Recursion Limit Crashes on Long Chains (>1,000 Nodes)",
            explanation:
              "On a graph chain of 10,000 vertices, recursive DFS throws `RecursionError` in Python or `StackOverflowError` in Java. Use an explicit iterative stack for large graphs!",
            readoutLabel: "Safe iterative DFS",
            readoutValue: "Explicit stack handles 10⁵+ deep chains",
            javaCode: `Deque<Integer> st = new ArrayDeque<>();
st.push(start);
while (!st.isEmpty()) {
  int u = st.pop();
  if (seen[u]) continue;
  seen[u] = true;
  for (int v : adj.get(u)) st.push(v);
}`,
            javaActiveLines: [4, 5, 6],
            pythonCode: `st = [start]
while st:
    u = st.pop()
    if u in seen: continue
    seen.add(u)
    st.extend(adj[u])`,
            pythonActiveLines: [3, 4, 5],
            graphNodes: [
              { id: "start", x: 20, y: 50, dist: "stack[0]", state: "visited" },
              { id: "...", x: 50, y: 50, dist: "10,000+", state: "active" },
              { id: "end", x: 80, y: 50, dist: "no overflow", state: "queued" },
            ],
            graphEdges: [
              { from: "start", to: "...", active: true },
              { from: "...", to: "end", active: true },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-connected-components",
        moduleNumber: 8,
        title: "Connected Components",
        visualMode: "tree_graph",
        pythonRunnable: `n = 5
adj = {0: [1], 1: [0, 2], 2: [1], 3: [4], 4: [3]}
seen, comps = set(), 0

def dfs(u: int) -> None:
    seen.add(u)
    for v in adj[u]:
        if v not in seen:
            dfs(v)

for node in range(n):
    if node not in seen:
        comps += 1
        dfs(node)
print("Connected components:", comps)`,
        steps: [
          {
            tag: "CONCEPT",
            title: "One DFS/BFS From Node 0 Finds Only Its Own Island",
            explanation:
              "Disconnected graphs split into separate components (islands). Launching DFS from node 0 discovers `{0, 1, 2}` and leaves `{3, 4}` completely untouched.",
            readoutLabel: "Component #1",
            readoutValue: "{0, 1, 2} discovered",
            javaCode: `int count = 0;
for (int i = 0; i < n; i++) {
  if (!seen[i]) {
    count++;
    dfs(i, seen);
  }
}`,
            javaActiveLines: [2, 3, 4, 5],
            pythonCode: `count = 0
for node in range(n):
    if node not in seen:
        count += 1
        dfs(node)`,
            pythonActiveLines: [2, 3, 4, 5],
            graphNodes: [
              { id: "0", x: 20, y: 30, dist: "C1", state: "visited" },
              { id: "1", x: 40, y: 50, dist: "C1", state: "visited" },
              { id: "2", x: 20, y: 72, dist: "C1", state: "visited" },
              { id: "3", x: 75, y: 32, dist: "unseen", state: "waiting" },
              { id: "4", x: 75, y: 72, dist: "unseen", state: "waiting" },
            ],
            graphEdges: [
              { from: "0", to: "1", active: true },
              { from: "1", to: "2", active: true },
              { from: "3", to: "4" },
            ],
          },
          {
            tag: "STEP",
            title: "Outer Loop Over `0..n-1` Sweeps Remaining Components",
            explanation:
              "Continuing the loop hits unseen node 3, increments `count = 2`, and visits `{3, 4}`. Number of DFS launches equals total connected components!",
            readoutLabel: "Total components",
            readoutValue: "2 components: {0,1,2} & {3,4}",
            javaCode: `// Outer loop skips seen nodes 1, 2 and starts component #2 at node 3
if (!seen[3]) { count++; dfs(3, seen); }`,
            javaActiveLines: [2],
            pythonCode: `# Outer loop skips seen 1, 2 and launches DFS at node 3:
count += 1; dfs(3)`,
            pythonActiveLines: [2],
            graphNodes: [
              { id: "0", x: 20, y: 30, dist: "C1", state: "visited" },
              { id: "1", x: 40, y: 50, dist: "C1", state: "visited" },
              { id: "2", x: 20, y: 72, dist: "C1", state: "visited" },
              { id: "3", x: 75, y: 32, dist: "C2", state: "active" },
              { id: "4", x: 75, y: 72, dist: "C2", state: "active" },
            ],
            graphEdges: [
              { from: "0", to: "1", active: true },
              { from: "1", to: "2", active: true },
              { from: "3", to: "4", active: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Starting Only From Node 0 Misses Disconnected Subgraphs",
            explanation:
              "A common bug runs `dfs(0)` without the outer `for i in range(n)` loop, missing isolated vertices or secondary islands completely.",
            readoutLabel: "Grid trick",
            readoutValue: "Works identically for 'Number of Islands' on 2D grids",
            javaCode: `// Always iterate EVERY vertex 0..n-1:
for (int v = 0; v < n; v++) if (!seen[v]) { components++; dfs(v); }`,
            javaActiveLines: [2],
            pythonCode: `# Always iterate EVERY vertex 0..n-1:
for v in range(n):
    if v not in seen: components += 1; dfs(v)`,
            pythonActiveLines: [2, 3],
            graphNodes: [
              { id: "0", x: 25, y: 50, dist: "C1", state: "visited" },
              { id: "5 (iso)", x: 75, y: 50, dist: "C2!", state: "active" },
            ],
            graphEdges: [
              { from: "0", to: "0" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-cycle-detection",
        moduleNumber: 8,
        title: "Cycle Detection",
        visualMode: "tree_graph",
        pythonRunnable: `adj = {0: [1], 1: [2], 2: [0]}
state = {}  # 0=unvisited, 1=visiting, 2=done

def has_cycle(u: int) -> bool:
    state[u] = 1
    for v in adj[u]:
        if state.get(v, 0) == 1:
            return True
        if state.get(v, 0) == 0 and has_cycle(v):
            return True
    state[u] = 2
    return False

print("Directed cycle exists:", any(has_cycle(x) for x in adj if state.get(x, 0) == 0))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "3-Color DFS Distinguishes Back-Edges From Safe Cross-Edges",
            explanation:
              "In a directed graph, seeing an already-visited node isn't always a cycle (`A -> B -> D` and `A -> C -> D` is a valid diamond!). Track 3 states: UNVISITED (0), VISITING (1, currently on recursion path), and DONE (2).",
            readoutLabel: "Path colors",
            readoutValue: "0 -> 1 -> 2 all currently VISITING (state=1)",
            javaCode: `int[] state = new int[n]; // 0=unseen, 1=visiting, 2=done
boolean hasCycle(int u) {
  state[u] = 1;
  for (int v : adj.get(u)) {
    if (state[v] == 1) return true; // back-edge!
    if (state[v] == 0 && hasCycle(v)) return true;
  }
  state[u] = 2;
  return false;
}`,
            javaActiveLines: [1, 3, 5],
            pythonCode: `state = [0] * n  # 0=unseen, 1=visiting, 2=done
def has_cycle(u: int) -> bool:
    state[u] = 1
    for v in adj[u]:
        if state[v] == 1: return True
        if state[v] == 0 and has_cycle(v): return True
    state[u] = 2
    return False`,
            pythonActiveLines: [1, 3, 5],
            graphNodes: [
              { id: "0", x: 25, y: 50, dist: "s=1", state: "active" },
              { id: "1", x: 55, y: 22, dist: "s=1", state: "active" },
              { id: "2", x: 75, y: 72, dist: "s=1", state: "active" },
            ],
            graphEdges: [
              { from: "0", to: "1", active: true },
              { from: "1", to: "2", active: true },
              { from: "2", to: "0", weight: "back-edge!", active: true },
            ],
          },
          {
            tag: "STEP",
            title: "Hitting a Node With `state == 1` Proves a Directed Cycle",
            explanation:
              "Edge `2 -> 0` reaches vertex `0`, whose state is still `1` (ancestor on the active call stack!). That back-edge immediately proves a cycle `0 -> 1 -> 2 -> 0`.",
            readoutLabel: "Cycle verdict",
            readoutValue: "state[0] == 1 -> CYCLE FOUND!",
            javaCode: `if (state[v] == 1) return true; // ancestor still on stack!`,
            javaActiveLines: [1],
            pythonCode: `if state[v] == 1:
    return True  # ancestor still on stack!`,
            pythonActiveLines: [1, 2],
            graphNodes: [
              { id: "0", x: 25, y: 50, dist: "HIT s=1!", state: "active" },
              { id: "1", x: 55, y: 22, dist: "s=1", state: "queued" },
              { id: "2", x: 75, y: 72, dist: "s=1", state: "queued" },
            ],
            graphEdges: [
              { from: "0", to: "1", active: true },
              { from: "1", to: "2", active: true },
              { from: "2", to: "0", weight: "CYCLE!", active: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Undirected vs Directed Cycle Rules Differ!",
            explanation:
              "In an UNDIRECTED graph, `0 -- 1` lets 1 see its immediate parent `0` again—that's NOT a cycle! Ignore the direct edge back to `parent` (`if (v == parent) continue;`). In a DIRECTED graph, use 3-color states.",
            readoutLabel: "Rule split",
            readoutValue: "Undirected: skip parent | Directed: 3-color states",
            javaCode: `// Undirected cycle check:
for (int v : adj.get(u)) {
  if (v == parent) continue; // ignore immediate back edge!
  if (seen[v] || hasCycleUndir(v, u)) return true;
}`,
            javaActiveLines: [3, 4],
            pythonCode: `# Undirected cycle check:
for v in adj[u]:
    if v == parent: continue
    if v in seen or has_cycle_undir(v, u): return True`,
            pythonActiveLines: [3, 4],
            graphNodes: [
              { id: "0", x: 30, y: 50, dist: "parent", state: "visited" },
              { id: "1", x: 70, y: 50, dist: "skip 0", state: "active" },
            ],
            graphEdges: [
              { from: "0", to: "1", weight: "undirected", active: true },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-topological-sort",
        moduleNumber: 8,
        title: "Topological Sort",
        visualMode: "tree_graph",
        pythonRunnable: `from collections import deque

# Course prerequisites: u -> v means take u before v
n = 4
edges = [(0, 1), (0, 2), (1, 3), (2, 3)]
adj = [[] for _ in range(n)]
indeg = [0] * n
for u, v in edges:
    adj[u].append(v)
    indeg[v] += 1

q = deque([i for i in range(n) if indeg[i] == 0])
order = []
while q:
    u = q.popleft()
    order.append(u)
    for v in adj[u]:
        indeg[v] -= 1
        if indeg[v] == 0:
            q.append(v)
print("Topological order:", order)`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Kahn's Algorithm: Start From Tasks With 0 Prerequisites (`indegree == 0`)",
            explanation:
              "In a Directed Acyclic Graph (DAG) of dependencies, compute each node's `indegree` (incoming prerequisite count). Enqueue all nodes with `indegree == 0`.",
            readoutLabel: "Initial indegrees",
            readoutValue: "0:0, 1:1, 2:1, 3:2 -> queue=[0]",
            javaCode: `int[] indeg = new int[n];
for (int[] e : edges) { adj.get(e[0]).add(e[1]); indeg[e[1]]++; }
Queue<Integer> q = new ArrayDeque<>();
for (int i = 0; i < n; i++) if (indeg[i] == 0) q.offer(i);`,
            javaActiveLines: [2, 4],
            pythonCode: `indeg = [0] * n
for u, v in edges:
    adj[u].append(v); indeg[v] += 1
q = deque([i for i in range(n) if indeg[i] == 0])`,
            pythonActiveLines: [3, 4],
            graphNodes: [
              { id: "0", x: 20, y: 50, dist: "in=0", state: "active" },
              { id: "1", x: 50, y: 24, dist: "in=1", state: "waiting" },
              { id: "2", x: 50, y: 76, dist: "in=1", state: "waiting" },
              { id: "3", x: 80, y: 50, dist: "in=2", state: "waiting" },
            ],
            graphEdges: [
              { from: "0", to: "1", active: true },
              { from: "0", to: "2", active: true },
              { from: "1", to: "3" },
              { from: "2", to: "3" },
            ],
          },
          {
            tag: "STEP",
            title: "Peel Off Finished Nodes and Decrement Neighbors' Indegrees",
            explanation:
              "Popping `0` outputs `0` and drops `indeg[1]` and `indeg[2]` to 0, queuing both. Once `1` and `2` finish, `indeg[3]` reaches 0 -> final valid order `[0, 1, 2, 3]`!",
            readoutLabel: "Output order",
            readoutValue: "[0, 1, 2, 3]",
            javaCode: `while (!q.isEmpty()) {
  int u = q.poll();
  order.add(u);
  for (int v : adj.get(u)) if (--indeg[v] == 0) q.offer(v);
}`,
            javaActiveLines: [2, 3, 4],
            pythonCode: `while q:
    u = q.popleft()
    order.append(u)
    for v in adj[u]:
        indeg[v] -= 1
        if indeg[v] == 0: q.append(v)`,
            pythonActiveLines: [2, 3, 5, 6],
            graphNodes: [
              { id: "0", x: 20, y: 50, dist: "#1", state: "visited" },
              { id: "1", x: 50, y: 24, dist: "#2", state: "visited" },
              { id: "2", x: 50, y: 76, dist: "#3", state: "visited" },
              { id: "3", x: 80, y: 50, dist: "#4 (in=0)", state: "active" },
            ],
            graphEdges: [
              { from: "0", to: "1", active: true },
              { from: "0", to: "2", active: true },
              { from: "1", to: "3", active: true },
              { from: "2", to: "3", active: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: `order.size() < n` Means a Dependency Cycle Blocked Completion!",
            explanation:
              "If courses depend on each other in a cycle, none of those cyclic nodes ever reach `indegree == 0`—so Kahn's queue empties early. Always check `order.size() == n`!",
            readoutLabel: "Cycle detection bonus",
            readoutValue: "len(order) != n => cycle exists (impossible!)",
            javaCode: `if (order.size() != n) return new int[0]; // cycle detected!`,
            javaActiveLines: [1],
            pythonCode: `return order if len(order) == n else []  # cycle detected!`,
            pythonActiveLines: [1],
            graphNodes: [
              { id: "A", x: 35, y: 50, dist: "in=1 stuck", state: "active" },
              { id: "B", x: 65, y: 50, dist: "in=1 stuck", state: "active" },
            ],
            graphEdges: [
              { from: "A", to: "B", active: true },
              { from: "B", to: "A", active: true },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-strongly-connected-components",
        moduleNumber: 8,
        title: "Strongly Connected Components",
        visualMode: "tree_graph",
        pythonRunnable: `n = 5
adj = {0: [2, 3], 1: [0], 2: [1], 3: [4], 4: []}
rev = {i: [] for i in range(n)}
for u, nbrs in adj.items():
    for v in nbrs:
        rev[v].append(u)

seen, order = set(), []
def dfs1(u):
    seen.add(u)
    for v in adj[u]:
        if v not in seen: dfs1(v)
    order.append(u)

for i in range(n):
    if i not in seen: dfs1(i)

seen.clear(); sccs = []
def dfs2(u, comp):
    seen.add(u); comp.append(u)
    for v in rev[u]:
        if v not in seen: dfs2(v, comp)

for u in reversed(order):
    if u not in seen:
        comp = []
        dfs2(u, comp)
        sccs.append(comp)
print("SCCs:", sccs)`,
        steps: [
          {
            tag: "CONCEPT",
            title: "An SCC Is a Maximal Subgraph Where Every Node Can Reach Every Other",
            explanation:
              "In a directed graph, cycles like `0 -> 2 -> 1 -> 0` form one Strongly Connected Component. One-way edges out (`0 -> 3 -> 4`) cannot return, so `3` and `4` stay separate SCCs.",
            readoutLabel: "SCC count",
            readoutValue: "{0, 1, 2}, {3}, {4} -> 3 SCCs",
            javaCode: `// Kosaraju's 2-pass algorithm:
// Pass 1: DFS on G to push nodes by finish time onto stack
// Pass 2: DFS on reversed graph G^T popping from stack`,
            javaActiveLines: [1, 2, 3],
            pythonCode: `# Kosaraju's 2-pass algorithm:
# Pass 1: DFS on G, append node to order on finish
# Pass 2: DFS on reversed graph G^T in reverse(order)`,
            pythonActiveLines: [1, 2, 3],
            graphNodes: [
              { id: "0", x: 25, y: 26, dist: "SCC1", state: "active" },
              { id: "2", x: 14, y: 74, dist: "SCC1", state: "active" },
              { id: "1", x: 42, y: 74, dist: "SCC1", state: "active" },
              { id: "3", x: 64, y: 45, dist: "SCC2", state: "queued" },
              { id: "4", x: 86, y: 45, dist: "SCC3", state: "waiting" },
            ],
            graphEdges: [
              { from: "0", to: "2", active: true },
              { from: "2", to: "1", active: true },
              { from: "1", to: "0", active: true },
              { from: "0", to: "3" },
              { from: "3", to: "4" },
            ],
          },
          {
            tag: "STEP",
            title: "Pass 2 on Reversed Edges Traps Each Component Inside Itself",
            explanation:
              "Reversing all edges turns exit bridges (`0 -> 3`) backward (`3 -> 0`), preventing DFS from leaking out of `{0, 1, 2}` while preserving internal cycles!",
            readoutLabel: "Pass 2 DFS",
            readoutValue: "Reversed DFS from sink-side order isolates SCCs",
            javaCode: `void dfsRev(int u, List<Integer> comp) {
  seen[u] = true; comp.add(u);
  for (int v : revAdj.get(u)) if (!seen[v]) dfsRev(v, comp);
}`,
            javaActiveLines: [2, 3],
            pythonCode: `for u in reversed(order):
    if u not in seen:
        comp = []
        dfs2(u, comp)  # explores reversed graph rev[u]`,
            pythonActiveLines: [1, 4],
            graphNodes: [
              { id: "0", x: 25, y: 26, dist: "SCC1", state: "visited" },
              { id: "2", x: 14, y: 74, dist: "SCC1", state: "visited" },
              { id: "1", x: 42, y: 74, dist: "SCC1", state: "visited" },
              { id: "3", x: 64, y: 45, dist: "SCC2", state: "visited" },
              { id: "4", x: 86, y: 45, dist: "SCC3", state: "active" },
            ],
            graphEdges: [
              { from: "2", to: "0", weight: "rev", active: true },
              { from: "1", to: "2", weight: "rev", active: true },
              { from: "0", to: "1", weight: "rev", active: true },
              { from: "3", to: "0", weight: "rev" },
              { from: "4", to: "3", weight: "rev" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Skipping Graph Reversal Leaks Into Downstream Components",
            explanation:
              "Running Pass 2 on the forward graph instead of `revAdj` crosses `0 -> 3 -> 4` and merges separate SCCs together. Always traverse the transposed graph in Pass 2!",
            readoutLabel: "Complexity",
            readoutValue: "O(V + E) time for both Kosaraju & Tarjan",
            javaCode: `// Must traverse revAdj in Pass 2 (NOT original adj)!
for (int u : finishStack) if (!seen[u]) dfsRev(u, comp);`,
            javaActiveLines: [2],
            pythonCode: `# Must traverse reversed graph \`rev\` in Pass 2!
# Tarjan's algorithm finds SCCs in 1 pass using low-link arrays`,
            pythonActiveLines: [1, 2],
            graphNodes: [
              { id: "SCC1", x: 26, y: 50, dist: "{0,1,2}", state: "visited" },
              { id: "SCC2", x: 56, y: 50, dist: "{3}", state: "active" },
              { id: "SCC3", x: 84, y: 50, dist: "{4}", state: "queued" },
            ],
            graphEdges: [
              { from: "SCC1", to: "SCC2", weight: "DAG", active: true },
              { from: "SCC2", to: "SCC3", weight: "DAG", active: true },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-shortest-paths",
        moduleNumber: 8,
        title: "Shortest Paths",
        visualMode: "tree_graph",
        pythonRunnable: `import heapq

adj = {
    "S": [("A", 4), ("B", 1)],
    "B": [("A", 2), ("C", 5)],
    "A": [("C", 1)],
    "C": [],
}
dist = {k: float("inf") for k in adj}
dist["S"] = 0
pq = [(0, "S")]
while pq:
    d, u = heapq.heappop(pq)
    if d > dist[u]:
        continue
    for v, w in adj[u]:
        if d + w < dist[v]:
            dist[v] = d + w
            heapq.heappush(pq, (dist[v], v))
print("Dijkstra shortest distances from S:", dist)`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Dijkstra's Algorithm Greedily Locks the Closest Unsettled Node",
            explanation:
              "When edge weights are non-negative (`w >= 0`), the node at the top of the min-heap has the minimum possible distance from source S—no detour through farther nodes can ever beat it.",
            readoutLabel: "Initial relax from S",
            readoutValue: "B: 1 (heap top) | A: 4 | C: inf",
            javaCode: `PriorityQueue<int[]> pq = new PriorityQueue<>(Comparator.comparingInt(a -> a[0]));
Arrays.fill(dist, Integer.MAX_VALUE);
dist[src] = 0; pq.offer(new int[]{0, src});`,
            javaActiveLines: [1, 3],
            pythonCode: `dist = {u: float("inf") for u in adj}
dist[src] = 0
pq = [(0, src)]`,
            pythonActiveLines: [1, 2, 3],
            graphNodes: [
              { id: "S", x: 18, y: 50, dist: "0", state: "visited" },
              { id: "B", x: 46, y: 76, dist: "1", state: "active" },
              { id: "A", x: 46, y: 24, dist: "4", state: "queued" },
              { id: "C", x: 82, y: 50, dist: "inf", state: "waiting" },
            ],
            graphEdges: [
              { from: "S", to: "B", weight: "1", active: true },
              { from: "S", to: "A", weight: "4", active: true },
              { from: "B", to: "A", weight: "2" },
              { from: "B", to: "C", weight: "5" },
              { from: "A", to: "C", weight: "1" },
            ],
          },
          {
            tag: "STEP",
            title: "Edge Relaxation Shrinks Distance Estimates via Shorter Detours",
            explanation:
              "Popping B (dist 1) relaxes edge `B -> A` (cost 2): `1 + 2 = 3 < 4`, updating A to `3`! Next popping A (dist 3) relaxes `A -> C`: `3 + 1 = 4 < 6`, finding shortest path `S -> B -> A -> C = 4`.",
            readoutLabel: "Relaxed paths",
            readoutValue: "S:0, B:1, A:3, C:4",
            javaCode: `while (!pq.isEmpty()) {
  int[] top = pq.poll();
  int d = top[0], u = top[1];
  if (d > dist[u]) continue; // skip stale heap entry!
  for (int[] e : adj.get(u)) {
    if (d + e[1] < dist[e[0]]) {
      dist[e[0]] = d + e[1];
      pq.offer(new int[]{dist[e[0]], e[0]});
    }
  }
}`,
            javaActiveLines: [4, 6, 7, 8],
            pythonCode: `while pq:
    d, u = heapq.heappop(pq)
    if d > dist[u]: continue
    for v, w in adj[u]:
        if d + w < dist[v]:
            dist[v] = d + w
            heapq.heappush(pq, (dist[v], v))`,
            pythonActiveLines: [3, 5, 6, 7],
            graphNodes: [
              { id: "S", x: 18, y: 50, dist: "0", state: "visited" },
              { id: "B", x: 46, y: 76, dist: "1", state: "visited" },
              { id: "A", x: 46, y: 24, dist: "3", state: "visited" },
              { id: "C", x: 82, y: 50, dist: "4!", state: "active" },
            ],
            graphEdges: [
              { from: "S", to: "B", weight: "1", active: true },
              { from: "S", to: "A", weight: "4" },
              { from: "B", to: "A", weight: "2", active: true },
              { from: "B", to: "C", weight: "5" },
              { from: "A", to: "C", weight: "1", active: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Negative Weights Break Dijkstra & Skip Stale Heap Entries!",
            explanation:
              "Two classic bugs: (1) Dijkstra fails on negative edges because a popped node could still shrink later—use Bellman–Ford instead; (2) Without `if (d > dist[u]) continue;`, outdated entries re-expand neighbors needlessly.",
            readoutLabel: "Runtime & guard",
            readoutValue: "O((V + E) log V) when weights >= 0",
            javaCode: `if (d > dist[u]) continue; // lazy deletion check!
// Negative edge weights? Use Bellman-Ford instead of Dijkstra!`,
            javaActiveLines: [1],
            pythonCode: `if d > dist[u]: continue  # discard stale entry!
# Negative edge weights? Switch to Bellman-Ford!`,
            pythonActiveLines: [1],
            graphNodes: [
              { id: "S", x: 20, y: 50, dist: "0", state: "visited" },
              { id: "X", x: 52, y: 25, dist: "2 (locked?)", state: "active" },
              { id: "Y", x: 52, y: 75, dist: "5", state: "queued" },
            ],
            graphEdges: [
              { from: "S", to: "X", weight: "2", active: true },
              { from: "S", to: "Y", weight: "5" },
              { from: "Y", to: "X", weight: "-4!", active: true },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-bellman-ford",
        moduleNumber: 8,
        title: "Bellman–Ford",
        visualMode: "tree_graph",
        pythonRunnable: `n = 4
edges = [(0, 1, 4), (0, 2, 5), (2, 1, -3), (1, 3, 2)]
dist = [float("inf")] * n
dist[0] = 0
for _ in range(n - 1):
    for u, v, w in edges:
        if dist[u] != float("inf") and dist[u] + w < dist[v]:
            dist[v] = dist[u] + w
print("Bellman-Ford distances:", dist)`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Relax ALL Edges `V - 1` Times to Handle Negative Weights",
            explanation:
              "Any simple shortest path has at most `V - 1` edges. Sweeping over every edge `V - 1` rounds propagates shortest distances one hop per round—even across negative edges like `2 -> 1 (-3)`!",
            readoutLabel: "After round 1",
            readoutValue: "dist[1] drops from 4 to 2 via 0->2->1!",
            javaCode: `int[] dist = new int[n];
Arrays.fill(dist, INF); dist[src] = 0;
for (int i = 0; i < n - 1; i++) {
  for (int[] e : edges) {
    if (dist[e[0]] < INF && dist[e[0]] + e[2] < dist[e[1]])
      dist[e[1]] = dist[e[0]] + e[2];
  }
}`,
            javaActiveLines: [3, 5, 6],
            pythonCode: `dist = [float("inf")] * n
dist[src] = 0
for _ in range(n - 1):
    for u, v, w in edges:
        if dist[u] != float("inf") and dist[u] + w < dist[v]:
            dist[v] = dist[u] + w`,
            pythonActiveLines: [3, 5, 6],
            graphNodes: [
              { id: "0", x: 18, y: 50, dist: "0", state: "visited" },
              { id: "2", x: 46, y: 76, dist: "5", state: "visited" },
              { id: "1", x: 46, y: 24, dist: "2!", state: "active" },
              { id: "3", x: 82, y: 50, dist: "4", state: "queued" },
            ],
            graphEdges: [
              { from: "0", to: "1", weight: "4" },
              { from: "0", to: "2", weight: "5", active: true },
              { from: "2", to: "1", weight: "-3", active: true },
              { from: "1", to: "3", weight: "2", active: true },
            ],
          },
          {
            tag: "STEP",
            title: "One Extra N-th Pass Detects Negative-Weight Cycles!",
            explanation:
              "If a graph has NO negative cycle, all distances settle within `V - 1` passes. Running one more pass and seeing ANY distance still drop proves a negative cycle exists!",
            readoutLabel: "Cycle probe",
            readoutValue: "Round V still relaxes -> Negative Cycle!",
            javaCode: `for (int[] e : edges) {
  if (dist[e[0]] < INF && dist[e[0]] + e[2] < dist[e[1]])
    return true; // negative cycle found!
}`,
            javaActiveLines: [2, 3],
            pythonCode: `for u, v, w in edges:
    if dist[u] != float("inf") and dist[u] + w < dist[v]:
        print("Negative cycle detected!")`,
            pythonActiveLines: [2, 3],
            graphNodes: [
              { id: "A", x: 30, y: 50, dist: "keeps", state: "active" },
              { id: "B", x: 70, y: 50, dist: "shrinking!", state: "active" },
            ],
            graphEdges: [
              { from: "A", to: "B", weight: "2", active: true },
              { from: "B", to: "A", weight: "-5", active: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Guard `dist[u] != INF` So Unreachable `INF + (-3)` Never Triggers",
            explanation:
              "In Java, `Integer.MAX_VALUE + (-3)` is smaller than `Integer.MAX_VALUE`, falsely relaxing an unreachable vertex! Always check `dist[u] != INF` first (or use a safe `INF = 1_000_000_000`).",
            readoutLabel: "Complexity",
            readoutValue: "O(V * E) time | Guard dist[u] != INF",
            javaCode: `final int INF = 1_000_000_000; // safe from overflow
if (dist[u] != INF && dist[u] + w < dist[v]) { /* relax */ }`,
            javaActiveLines: [1, 2],
            pythonCode: `if dist[u] != float("inf") and dist[u] + w < dist[v]:
    dist[v] = dist[u] + w`,
            pythonActiveLines: [1],
            graphNodes: [
              { id: "src", x: 25, y: 50, dist: "0", state: "visited" },
              { id: "unreach", x: 75, y: 50, dist: "INF (skip!)", state: "waiting" },
            ],
            graphEdges: [
              { from: "unreach", to: "src", weight: "-3" },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-floyd-warshall",
        moduleNumber: 8,
        title: "Floyd–Warshall",
        visualMode: "tree_graph",
        pythonRunnable: `INF = 10**9
dist = [
    [0,   3, INF, 7],
    [8,   0,   2, INF],
    [5, INF,   0, 1],
    [2, INF, INF, 0],
]
n = len(dist)
for k in range(n):
    for i in range(n):
        for j in range(n):
            if dist[i][k] < INF and dist[k][j] < INF:
                dist[i][j] = min(dist[i][j], dist[i][k] + dist[k][j])
for r in dist:
    print(r)`,
        steps: [
          {
            tag: "CONCEPT",
            title: "All-Pairs Shortest Paths Using Intermediate Waypoints `k`",
            explanation:
              "Instead of running Dijkstra from every node, Floyd–Warshall tests whether routing `i -> k -> j` beats the currently known direct route `i -> j` across all triples `(k, i, j)`.",
            readoutLabel: "Triple loop",
            readoutValue: "dist[i][j] = min(dist[i][j], dist[i][k] + dist[k][j])",
            javaCode: `for (int k = 0; k < n; k++) {
  for (int i = 0; i < n; i++) {
    for (int j = 0; j < n; j++) {
      if (dist[i][k] < INF && dist[k][j] < INF) {
        dist[i][j] = Math.min(dist[i][j], dist[i][k] + dist[k][j]);
      }
    }
  }
}`,
            javaActiveLines: [1, 4, 5],
            pythonCode: `for k in range(n):
    for i in range(n):
        for j in range(n):
            if dist[i][k] < INF and dist[k][j] < INF:
                dist[i][j] = min(dist[i][j], dist[i][k] + dist[k][j])`,
            pythonActiveLines: [1, 4, 5],
            graphNodes: [
              { id: "0", x: 22, y: 25, dist: "i", state: "visited" },
              { id: "1", x: 50, y: 76, dist: "k (via)", state: "active" },
              { id: "2", x: 78, y: 25, dist: "j", state: "queued" },
              { id: "3", x: 50, y: 20, dist: "alt", state: "waiting" },
            ],
            graphEdges: [
              { from: "0", to: "1", weight: "3", active: true },
              { from: "1", to: "2", weight: "2", active: true },
              { from: "0", to: "2", weight: "inf -> 5" },
              { from: "2", to: "3", weight: "1" },
            ],
          },
          {
            tag: "STEP",
            title: "Expanding Allowed Intermediates `k = 0..n-1` Converges Every Pair",
            explanation:
              "After `k = 1`, `dist[0][2]` drops from `INF` to `dist[0][1] + dist[1][2] = 3 + 2 = 5`. After `k = 2`, `dist[0][3]` shrinks from `7` to `5 + 1 = 6`!",
            readoutLabel: "Converged path 0->3",
            readoutValue: "Direct 7 beaten by 0->1->2->3 = 6",
            javaCode: `// Via k=1: dist[0][2] becomes 5
// Via k=2: dist[0][3] becomes min(7, 5 + 1) = 6`,
            javaActiveLines: [1, 2],
            pythonCode: `# Via k=1: dist[0][2] becomes 5
# Via k=2: dist[0][3] becomes min(7, 5 + 1) = 6`,
            pythonActiveLines: [1, 2],
            graphNodes: [
              { id: "0", x: 20, y: 50, dist: "src", state: "visited" },
              { id: "1", x: 42, y: 74, dist: "3", state: "visited" },
              { id: "2", x: 64, y: 28, dist: "5", state: "visited" },
              { id: "3", x: 84, y: 50, dist: "6!", state: "active" },
            ],
            graphEdges: [
              { from: "0", to: "1", weight: "3", active: true },
              { from: "1", to: "2", weight: "2", active: true },
              { from: "2", to: "3", weight: "1", active: true },
              { from: "0", to: "3", weight: "7 (old)" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: `k` MUST Be the Outermost Loop!",
            explanation:
              "Putting `i` and `j` outside `k` evaluates partial paths before shorter multi-hop prefixes through `k` have been computed, returning wrong answers! Also best for `V <= 400` because runtime is O(V³).",
            readoutLabel: "Loop order & limit",
            readoutValue: "k OUTERMOST always | O(V³) suits V <= 400",
            javaCode: `// TRAP: for (i) for (j) for (k) is WRONG!
// Diagonal dist[i][i] < 0 at the end means negative cycle!`,
            javaActiveLines: [1, 2],
            pythonCode: `# TRAP: putting k inside i, j breaks optimal substructure!
# Bonus check: any dist[i][i] < 0 means a negative cycle!`,
            pythonActiveLines: [1, 2],
            graphNodes: [
              { id: "k outer", x: 50, y: 30, dist: "CORRECT O(V^3)", state: "active" },
              { id: "k inner", x: 50, y: 74, dist: "WRONG PATHS!", state: "waiting" },
            ],
            graphEdges: [
              { from: "k outer", to: "k inner", weight: "order matters", active: true },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-union-find",
        moduleNumber: 8,
        title: "Union-Find",
        visualMode: "tree_graph",
        pythonRunnable: `class DSU:
    def __init__(self, n: int):
        self.p = list(range(n))
        self.rank = [0] * n

    def find(self, x: int) -> int:
        if self.p[x] != x:
            self.p[x] = self.find(self.p[x])  # path compression
        return self.p[x]

    def union(self, a: int, b: int) -> bool:
        ra, rb = self.find(a), self.find(b)
        if ra == rb:
            return False
        if self.rank[ra] < self.rank[rb]:
            ra, rb = rb, ra
        self.p[rb] = ra
        if self.rank[ra] == self.rank[rb]:
            self.rank[ra] += 1
        return True

dsu = DSU(5)
print("union(0,1):", dsu.union(0, 1), "| union(1,2):", dsu.union(1, 2))
print("same(0,2):", dsu.find(0) == dsu.find(2), "| union(0,2):", dsu.union(0, 2))`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Disjoint Sets Track Connected Groups via Parent Pointers",
            explanation:
              "Every node starts as its own parent (`parent[i] = i`). Two nodes belong to the same group if and only if walking up parent pointers lands on the same root representative.",
            readoutLabel: "Initial sets",
            readoutValue: "{0, 1, 2} share root 0 | {3, 4} separate",
            javaCode: `int[] parent = new int[n], rank = new int[n];
for (int i = 0; i < n; i++) parent[i] = i;
int find(int x) {
  return parent[x] == x ? x : (parent[x] = find(parent[x]));
}`,
            javaActiveLines: [2, 4],
            pythonCode: `parent = list(range(n))
def find(x: int) -> int:
    if parent[x] != x:
        parent[x] = find(parent[x])  # path compression!
    return parent[x]`,
            pythonActiveLines: [3, 4],
            graphNodes: [
              { id: "0", x: 30, y: 24, dist: "root", state: "active" },
              { id: "1", x: 20, y: 55, state: "visited" },
              { id: "2", x: 20, y: 82, state: "queued" },
              { id: "3", x: 75, y: 35, dist: "root", state: "waiting" },
              { id: "4", x: 75, y: 75, dist: "root", state: "waiting" },
            ],
            graphEdges: [
              { from: "1", to: "0", active: true },
              { from: "2", to: "1", active: true },
            ],
          },
          {
            tag: "STEP",
            title: "Path Compression + Union by Rank Flatten Trees to O(α(n)) ≈ O(1)",
            explanation:
              "Calling `find(2)` rewires `2 -> 0` directly along the return path! Meanwhile `union` attaches the shorter tree under the taller root so chains stay nearly flat.",
            readoutLabel: "After find(2)",
            readoutValue: "parent[2] = 0 directly (amortized ~O(1))",
            javaCode: `boolean union(int a, int b) {
  int ra = find(a), rb = find(b);
  if (ra == rb) return false; // already connected!
  if (rank[ra] < rank[rb]) { int t = ra; ra = rb; rb = t; }
  parent[rb] = ra;
  if (rank[ra] == rank[rb]) rank[ra]++;
  return true;
}`,
            javaActiveLines: [3, 4, 5],
            pythonCode: `def union(a: int, b: int) -> bool:
    ra, rb = find(a), find(b)
    if ra == rb: return False
    if rank[ra] < rank[rb]: ra, rb = rb, ra
    parent[rb] = ra
    if rank[ra] == rank[rb]: rank[ra] += 1
    return True`,
            pythonActiveLines: [3, 4, 5],
            graphNodes: [
              { id: "0", x: 50, y: 24, dist: "root", state: "visited" },
              { id: "1", x: 22, y: 74, dist: "p=0", state: "visited" },
              { id: "2", x: 50, y: 74, dist: "p=0!", state: "active" },
              { id: "3", x: 78, y: 74, dist: "p=0", state: "visited" },
            ],
            graphEdges: [
              { from: "1", to: "0", active: true },
              { from: "2", to: "0", weight: "compressed", active: true },
              { from: "3", to: "0", active: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Union-Find Checks Undirected Connectivity Only, Not Directed Cycles",
            explanation:
              "Union-Find merges undirected groups symmetrically (`find(a) == find(b)`). It CANNOT detect cycles in directed graphs where `0 -> 2` and `1 -> 2` share a target without forming a directed cycle.",
            readoutLabel: "Scope guard",
            readoutValue: "Always compare find(a) == find(b), never parent[a] == parent[b]",
            javaCode: `// TRAP: parent[a] == parent[b] is stale until find() runs!
boolean connected = (find(a) == find(b));`,
            javaActiveLines: [2],
            pythonCode: `# TRAP: parent[a] == parent[b] skips path walk!
connected = (find(a) == find(b))`,
            pythonActiveLines: [2],
            graphNodes: [
              { id: "find(a)", x: 30, y: 50, dist: "root check", state: "active" },
              { id: "find(b)", x: 70, y: 50, dist: "root check", state: "active" },
            ],
            graphEdges: [
              { from: "find(a)", to: "find(b)", weight: "==", active: true },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-minimum-spanning-trees",
        moduleNumber: 8,
        title: "Minimum Spanning Trees",
        visualMode: "tree_graph",
        pythonRunnable: `n = 4
edges = [(1, 0, 1), (4, 0, 2), (2, 1, 2), (5, 1, 3), (3, 2, 3)]
edges.sort()
p = list(range(n))
def find(x):
    while p[x] != x:
        p[x] = p[p[x]]; x = p[x]
    return x

mst, cost = [], 0
for w, u, v in edges:
    ru, rv = find(u), find(v)
    if ru != rv:
        p[rv] = ru
        mst.append((u, v, w))
        cost += w
print("Kruskal MST edges:", mst, "| total cost:", cost)`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Kruskal's Algorithm: Sort Edges Cheapest-First, Reject Cycles",
            explanation:
              "A Minimum Spanning Tree (MST) connects all V vertices with exact `V - 1` edges at minimum total weight. Kruskal sorts edges ascending by weight and adds each edge that doesn't create a cycle.",
            readoutLabel: "Sorted edges",
            readoutValue: "(0-1:1), (1-2:2), (2-3:3), (0-2:4), (1-3:5)",
            javaCode: `Arrays.sort(edges, Comparator.comparingInt(e -> e[2]));
for (int[] e : edges) {
  if (dsu.union(e[0], e[1])) {
    totalWeight += e[2];
    edgesPicked++;
  }
}`,
            javaActiveLines: [1, 3, 4],
            pythonCode: `edges.sort(key=lambda e: e[2])
for u, v, w in edges:
    if dsu.union(u, v):
        total_weight += w
        picked += 1`,
            pythonActiveLines: [1, 3, 4],
            graphNodes: [
              { id: "0", x: 25, y: 26, state: "visited" },
              { id: "1", x: 75, y: 26, state: "visited" },
              { id: "2", x: 25, y: 74, state: "queued" },
              { id: "3", x: 75, y: 74, state: "waiting" },
            ],
            graphEdges: [
              { from: "0", to: "1", weight: "1", active: true },
              { from: "1", to: "2", weight: "2", active: true },
              { from: "2", to: "3", weight: "3" },
              { from: "0", to: "2", weight: "4" },
              { from: "1", to: "3", weight: "5" },
            ],
          },
          {
            tag: "STEP",
            title: "Union-Find Skips `(0-2:4)` Because 0 and 2 Already Connect!",
            explanation:
              "After picking `(0-1:1)`, `(1-2:2)`, and `(2-3:3)`, all 4 vertices are in one set (`V - 1 = 3` edges picked, total cost `6`). Later edge `(0-2:4)` finds `find(0) == find(2)` and skips!",
            readoutLabel: "Final MST cost",
            readoutValue: "1 + 2 + 3 = 6 (3 edges for 4 nodes)",
            javaCode: `if (edgesPicked == n - 1) break; // early exit when MST complete!`,
            javaActiveLines: [1],
            pythonCode: `if len(mst) == n - 1:
    break  # early exit once V - 1 edges picked!`,
            pythonActiveLines: [1, 2],
            graphNodes: [
              { id: "0", x: 25, y: 26, state: "visited" },
              { id: "1", x: 75, y: 26, state: "visited" },
              { id: "2", x: 25, y: 74, state: "visited" },
              { id: "3", x: 75, y: 74, state: "active" },
            ],
            graphEdges: [
              { from: "0", to: "1", weight: "1", active: true },
              { from: "1", to: "2", weight: "2", active: true },
              { from: "2", to: "3", weight: "3", active: true },
              { from: "0", to: "2", weight: "4 (skip)" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Check `edgesPicked == n - 1` When Graph Might Be Disconnected",
            explanation:
              "If the graph has multiple islands, Kruskal finishes with fewer than `V - 1` edges (forming a Minimum Spanning Forest instead of a single spanning tree). Always check count before reporting a connected MST.",
            readoutLabel: "Complexity",
            readoutValue: "O(E log E) dominated by edge sorting",
            javaCode: `return edgesPicked == n - 1 ? totalWeight : -1;`,
            javaActiveLines: [1],
            pythonCode: `return total_weight if picked == n - 1 else -1`,
            pythonActiveLines: [1],
            graphNodes: [
              { id: "0", x: 25, y: 50, state: "visited" },
              { id: "1", x: 50, y: 50, state: "visited" },
              { id: "2 (iso)", x: 82, y: 50, dist: "unreachable!", state: "active" },
            ],
            graphEdges: [
              { from: "0", to: "1", weight: "1", active: true },
            ],
          },
        ],
      },
      {
        kind: "algo",
        id: "algo-prims-algorithm",
        moduleNumber: 8,
        title: "Prim's Algorithm",
        visualMode: "tree_graph",
        pythonRunnable: `import heapq

adj = {
    0: [(1, 1), (2, 4)],
    1: [(0, 1), (2, 2), (3, 5)],
    2: [(0, 4), (1, 2), (3, 3)],
    3: [(1, 5), (2, 3)],
}
seen, pq, mst_cost = set(), [(0, 0)], 0
while pq and len(seen) < len(adj):
    w, u = heapq.heappop(pq)
    if u in seen:
        continue
    seen.add(u)
    mst_cost += w
    for v, ew in adj[u]:
        if v not in seen:
            heapq.heappush(pq, (ew, v))
print("Prim's MST total weight:", mst_cost)`,
        steps: [
          {
            tag: "CONCEPT",
            title: "Grow One Tree Outward Using a Min-Heap of Frontier Edges",
            explanation:
              "Unlike Kruskal (which sorts all edges globally), Prim starts from vertex `0` and always pulls the cheapest edge crossing from the `seen` tree out to an unseen vertex.",
            readoutLabel: "Start at 0",
            readoutValue: "Frontier heap: [(1, node 1), (4, node 2)]",
            javaCode: `PriorityQueue<int[]> pq = new PriorityQueue<>(Comparator.comparingInt(a -> a[0]));
pq.offer(new int[]{0, 0}); // {edgeWeight, node}
while (!pq.isEmpty() && visitedCount < n) {
  int[] top = pq.poll();
  if (seen[top[1]]) continue;
  seen[top[1]] = true; total += top[0];
}`,
            javaActiveLines: [2, 4, 5, 6],
            pythonCode: `pq = [(0, 0)]  # (edge_weight, node)
while pq and len(seen) < n:
    w, u = heapq.heappop(pq)
    if u in seen: continue
    seen.add(u); total += w`,
            pythonActiveLines: [1, 3, 4, 5],
            graphNodes: [
              { id: "0", x: 25, y: 26, dist: "in MST", state: "visited" },
              { id: "1", x: 75, y: 26, dist: "w=1!", state: "active" },
              { id: "2", x: 25, y: 74, dist: "w=4", state: "queued" },
              { id: "3", x: 75, y: 74, state: "waiting" },
            ],
            graphEdges: [
              { from: "0", to: "1", weight: "1", active: true },
              { from: "0", to: "2", weight: "4" },
              { from: "1", to: "2", weight: "2" },
              { from: "2", to: "3", weight: "3" },
            ],
          },
          {
            tag: "STEP",
            title: "Absorb Closest Frontier Node & Push Its Outgoing Edges",
            explanation:
              "Adding node 1 (`+1`) pushes `(2, node 2)` and `(5, node 3)` into the heap. Next pop grabs `(2, node 2)` instead of stale `(4, node 2)`, then `(3, node 3)` -> total `6`!",
            readoutLabel: "Tree growth",
            readoutValue: "0 -> 1 (+1) -> 2 (+2) -> 3 (+3) = 6",
            javaCode: `for (int[] e : adj.get(u)) {
  if (!seen[e[0]]) pq.offer(new int[]{e[1], e[0]});
}`,
            javaActiveLines: [1, 2],
            pythonCode: `for v, ew in adj[u]:
    if v not in seen:
        heapq.heappush(pq, (ew, v))`,
            pythonActiveLines: [1, 2, 3],
            graphNodes: [
              { id: "0", x: 25, y: 26, dist: "in MST", state: "visited" },
              { id: "1", x: 75, y: 26, dist: "+1", state: "visited" },
              { id: "2", x: 25, y: 74, dist: "+2", state: "visited" },
              { id: "3", x: 75, y: 74, dist: "+3", state: "active" },
            ],
            graphEdges: [
              { from: "0", to: "1", weight: "1", active: true },
              { from: "1", to: "2", weight: "2", active: true },
              { from: "2", to: "3", weight: "3", active: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "Watch Out: Prim's Heap Stores EDGE Weight `ew`, Not Path Distance `d + ew`!",
            explanation:
              "Prim's looks almost identical to Dijkstra, except Dijkstra minimizes cumulative `dist[u] + ew` from source, whereas Prim minimizes single-edge `ew` connecting to ANY node already in the MST!",
            readoutLabel: "Prim vs Dijkstra",
            readoutValue: "Prim pushes (ew, v) | Dijkstra pushes (dist[u]+ew, v)",
            javaCode: `// Prim's pushes single edge weight:
pq.offer(new int[]{edgeWeight, neighbor}); // NOT dist[u] + edgeWeight!`,
            javaActiveLines: [2],
            pythonCode: `# Prim's pushes single edge weight ew, NOT dist[u] + ew!
heapq.heappush(pq, (ew, v))`,
            pythonActiveLines: [2],
            graphNodes: [
              { id: "MST", x: 30, y: 50, dist: "tree set", state: "visited" },
              { id: "v", x: 72, y: 50, dist: "min(ew)", state: "active" },
            ],
            graphEdges: [
              { from: "MST", to: "v", weight: "ew only!", active: true },
            ],
          },
        ],
      },
    ],
  },
];

