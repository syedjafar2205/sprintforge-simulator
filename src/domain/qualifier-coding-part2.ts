import type { QualifierCompanyTag, QualifierQuestion } from "./qualifier-types";

const cq = (
  id: string,
  mockNumber: number,
  topic: string,
  companyTag: QualifierCompanyTag,
  difficulty: "Medium" | "Hard",
  prompt: string,
  options: [string, string, string, string],
  answerIndex: 0 | 1 | 2 | 3,
  explanation: string,
  codeSnippet?: string
): QualifierQuestion => ({
  id,
  mockNumber,
  section: "coding",
  topic,
  companyTag,
  difficulty,
  prompt,
  ...(codeSnippet ? { codeSnippet } : {}),
  options,
  answerIndex,
  explanation,
});

export const QUALIFIER_CODING_PART2: QualifierQuestion[] = [
  // ================= MOCK 6: Core Campus OA & GENC NEXT QUALIFIER (15 CODING / CS) =================
  cq(
    "q-code-m6-01",
    6,
    "SQL Left Join",
    "Core Campus OA",
    "Medium",
    "Table `Students` has 5 rows (2 have no orders) and `Orders` has 4 matching rows for 3 students. How many rows does `SELECT * FROM Students LEFT JOIN Orders ON Students.id = Orders.student_id;` return?",
    ["4", "5", "6", "7"],
    2,
    "LEFT JOIN keeps all 4 matched rows for those 3 students PLUS the 2 unmatched students (with NULL order columns) = 6 rows."
  ),
  cq(
    "q-code-m6-02",
    6,
    "Java Final Keyword",
    "Core Campus OA",
    "Medium",
    "In Java, what does declaring a class as `final` prevent?",
    [
      "Instantiating objects with `new`",
      "Inheriting/subclassing that class (`extends`)",
      "Defining static methods inside it",
      "Implementing interfaces"
    ],
    1,
    "A `final` class (like `java.lang.String`) cannot be extended/subclassed; a `final` method cannot be overridden."
  ),
  cq(
    "q-code-m6-03",
    6,
    "Recursion Base Case",
    "Core Campus OA",
    "Medium",
    "What does `mystery(4)` return?",
    ["6", "10", "16", "24"],
    1,
    "Sum from 4 down to 1: 4 + 3 + 2 + 1 + 0 = 10.",
    `int mystery(int n) {\n  if (n <= 0) return 0;\n  return n + mystery(n - 1);\n}`
  ),
  cq(
    "q-code-m6-04",
    6,
    "Python Tuples vs Lists",
    "Core Campus OA",
    "Medium",
    "What happens when you run this Python code?",
    ["(1, 2, 3)", "(1, 99, 3)", "TypeError (tuple is immutable)", "[1, 99, 3]"],
    2,
    "Tuples are immutable in Python, so item assignment `t[1] = 99` raises a `TypeError`.",
    `t = (1, 2, 3)\nt[1] = 99\nprint(t)`
  ),
  cq(
    "q-code-m6-05",
    6,
    "Tree Height vs Nodes",
    "Core Campus OA",
    "Hard",
    "If you run QuickSort on an array of n elements that is ALREADY sorted in descending order and always pick the FIRST element as pivot, what is the worst-case time complexity?",
    ["O(n)", "O(n log n)", "O(n^2)", "O(log n)"],
    2,
    "Unbalanced partitions of sizes 0 and n-1 on every step degrade QuickSort to O(n^2); randomized or median-of-3 pivot prevents this."
  ),
  cq(
    "q-code-m6-06",
    6,
    "Circular Queue Math",
    "Core Campus OA",
    "Medium",
    "In a circular queue backed by an array of fixed capacity `N` with `front` and `rear` indices, how do you advance `rear` cleanly on enqueue?",
    [
      "rear = rear + 1",
      "rear = (rear + 1) % N",
      "rear = (rear - 1) % N",
      "rear = N - 1"
    ],
    1,
    "`(rear + 1) % N` wraps `rear` cleanly back to index 0 after reaching index N - 1."
  ),
  cq(
    "q-code-m6-07",
    6,
    "DBMS Concurrency",
    "Core Campus OA",
    "Hard",
    "In e-commerce checkout, stock is 1 and two requests both check `stock > 0` before decrementing `stock` to `-1`. Which single SQL update prevents overselling atomically?",
    [
      "UPDATE products SET stock = stock - 1 WHERE id = $1;",
      "UPDATE products SET stock = stock - 1 WHERE id = $1 AND stock >= 1;",
      "SELECT * FROM products WHERE id = $1; UPDATE products SET stock = 0;",
      "DELETE FROM products WHERE stock = 0;"
    ],
    1,
    "Putting `AND stock >= 1` in the `UPDATE` predicate locks and checks the row atomically inside the DB engine, updating 0 rows if sold out."
  ),
  cq(
    "q-code-m6-08",
    6,
    "Graph Representations",
    "Core Campus OA",
    "Medium",
    "Which graph representation uses O(V + E) memory and is preferred for SPARSE graphs (e.g. road maps or social networks)?",
    ["Adjacency Matrix", "Adjacency List", "Incidence Matrix", "2D Bitset"],
    1,
    "An Adjacency Matrix always uses O(V^2) space regardless of edge count; Adjacency List uses O(V + E)."
  ),
  cq(
    "q-code-m6-09",
    6,
    "HTTPS & TLS",
    "Core Campus OA",
    "Medium",
    "Why does HTTPS perform an asymmetric (RSA/ECDHE) handshake initially and then switch to symmetric (AES) encryption for data transfer?",
    [
      "Asymmetric encryption cannot encrypt text",
      "Symmetric AES is much faster for bulk payload encryption once keys are safely exchanged",
      "Browsers forbid symmetric encryption",
      "TLS only works on port 80"
    ],
    1,
    "Asymmetric crypto solves secure key exchange without shared secrets, and symmetric AES encrypts the actual HTTP traffic at high speed."
  ),
  cq(
    "q-code-m6-10",
    6,
    "C Switch Fallthrough",
    "Core Campus OA",
    "Medium",
    "What does this C switch snippet print?",
    ["Two", "TwoThree", "OneTwoThree", "Three"],
    1,
    "Notice there is NO `break;` after `case 2:`! Control matches `case 2`, prints `Two`, and falls through into `case 3` printing `Three`.",
    `int x = 2;\nswitch(x) {\n  case 1: printf("One"); break;\n  case 2: printf("Two");\n  case 3: printf("Three"); break;\n}`
  ),
  cq(
    "q-code-m6-11",
    6,
    "Trie Data Structure",
    "Core Campus OA",
    "Medium",
    "Which data structure is best suited for fast prefix autocomplete (`search('role...')`) across 100,000 dictionary words?",
    ["Stack", "Trie (Prefix Tree)", "Doubly Linked List", "Max-Heap"],
    1,
    "A Trie traverses only L characters (word/prefix length) independent of dictionary size N."
  ),
  cq(
    "q-code-m6-12",
    6,
    "REST vs Idempotency",
    "Core Campus OA",
    "Hard",
    "Which HTTP methods are defined as IDEMPOTENT (repeating the exact same request multiple times produces the same server state)?",
    [
      "POST and CONNECT only",
      "GET, PUT, and DELETE",
      "POST and PATCH",
      "All HTTP methods except GET"
    ],
    1,
    "GET reads state, PUT overwrites target resource state, and DELETE ensures deletion; POST typically creates new entries on each call."
  ),
  cq(
    "q-code-m6-13",
    6,
    "Infix to Postfix",
    "Core Campus OA",
    "Medium",
    "Convert the infix expression `A + B * C` into postfix notation.",
    ["A B + C *", "A B C * +", "+ A * B C", "A * B + C"],
    1,
    "`*` has higher precedence than `+`, so `B * C` groups first -> `B C *`, then `A + (B C *)` -> `A B C * +`."
  ),
  cq(
    "q-code-m6-14",
    6,
    "OS Synchronization",
    "Core Campus OA",
    "Medium",
    "What is the key difference between a Binary Mutex and a Counting Semaphore?",
    [
      "A Mutex allows up to K concurrent threads; a Semaphore allows only 1",
      "A Mutex enforces ownership (same thread locks and unlocks) for mutual exclusion; a Counting Semaphore tracks N available resource permits",
      "Semaphores work only on Windows",
      "Mutexes never block threads"
    ],
    1,
    "Mutex protects a single critical section with ownership; a Counting Semaphore signals/controls access to N identical resource slots."
  ),
  cq(
    "q-code-m6-15",
    6,
    "String Algorithms",
    "Core Campus OA",
    "Medium",
    "How do you check whether two strings `s` and `t` of length n are Anagrams in O(n) time and O(1) space (for ASCII lowercase letters)?",
    [
      "Compare their lengths only",
      "Sort both strings in O(n log n)",
      "Use a fixed 26-element frequency array: increment for s, decrement for t, verify all counts equal 0",
      "Check if `s[0] == t[0]`"
    ],
    2,
    "A fixed 26-int frequency table counts letter balances in single linear O(n) time using constant O(1) memory."
  ),

  // ================= MOCK 7: Digital Engineering PSEUDO-CODE & TECH QUALIFIER (15 CODING / CS) =================
  cq(
    "q-code-m7-01",
    7,
    "Digital Engineering Bitwise Loop",
    "Digital Engineering",
    "Hard",
    "What is printed by the following Digital Engineering-style pseudo-code?",
    ["4", "6", "7", "9"],
    1,
    "c = 1: p ^ q = 3 ^ 5 = 6, so q = 6 + 1 = 7. c = 2: p ^ q = 3 ^ 7 = 4, so q = 4 + 2 = 6. Prints 6.",
    `Integer p = 3, q = 5\nFor each c from 1 to 2\n  q = (p ^ q) + c\nEnd For\nPrint q`
  ),
  cq(
    "q-code-m7-02",
    7,
    "Digital Engineering Pseudo-Code Trace",
    "Digital Engineering",
    "Hard",
    "Trace the pseudo-code below. What does `Print a + b` output?",
    ["14", "17", "19", "22"],
    1,
    "Initially a=4, b=5. Condition `(b - a) < 3` -> `5 - 4 = 1 < 3` (True): `a = a + 3` (7), `b = b + 5` (10). Print `7 + 10 = 17`.",
    `Integer a = 4, b = 5\nIf ((b - a) < 3)\n  a = a + 3\n  b = b + 5\nElse\n  a = a + 1\nEnd If\nPrint a + b`
  ),
  cq(
    "q-code-m7-03",
    7,
    "C Recursion Output",
    "Digital Engineering",
    "Medium",
    "What does `f(3)` print?",
    ["3 2 1", "1 2 3", "3 2 1 0", "1 2 3 0"],
    1,
    "Because `f(n - 1)` runs BEFORE `printf`, the stack unwinds bottom-up and prints `1 2 3`.",
    `void f(int n) {\n  if (n == 0) return;\n  f(n - 1);\n  printf("%d ", n);\n}`
  ),
  cq(
    "q-code-m7-04",
    7,
    "OOPS Method Overloading",
    "Digital Engineering",
    "Medium",
    "Which factor CANNOT be the ONLY difference between two overloaded methods in Java or C++?",
    [
      "Number of parameters",
      "Data types of parameters",
      "Order of parameter types",
      "Return type alone"
    ],
    3,
    "Overloading depends solely on method name + parameter signature; changing ONLY return type causes a compile error."
  ),
  cq(
    "q-code-m7-05",
    7,
    "C Macros Pitfall",
    "Digital Engineering",
    "Hard",
    "In C, if `#define SQ(x) x * x` is defined WITHOUT parentheses, what does `SQ(2 + 3)` evaluate to?",
    ["25", "11", "13", "Compile error"],
    1,
    "Text substitution expands `SQ(2 + 3)` literally to `2 + 3 * 2 + 3` = `2 + 6 + 3 = 11`!"
  ),
  cq(
    "q-code-m7-06",
    7,
    "HashMap & Sets",
    "Digital Engineering",
    "Medium",
    "Given an unsorted integer array of size N, what is the fastest expected time complexity to detect if ANY duplicate exists?",
    ["O(N^2)", "O(N log N)", "O(N)", "O(log N)"],
    2,
    "Insert elements into a HashSet; checking membership & adding each element takes average O(1), totaling O(N) time."
  ),
  cq(
    "q-code-m7-07",
    7,
    "SQL String Pattern",
    "Digital Engineering",
    "Medium",
    "Which SQL `WHERE` condition matches all student names starting with 'A' and ending with 'a' (case-sensitive SQL)?",
    [
      "WHERE name LIKE 'A*a'",
      "WHERE name LIKE 'A%a'",
      "WHERE name = 'A_a'",
      "WHERE name CONTAINS 'Aa'"
    ],
    1,
    "In SQL `LIKE`, `%` matches zero or more characters and `_` matches exactly one character."
  ),
  cq(
    "q-code-m7-08",
    7,
    "Merge Sort Complexity",
    "Digital Engineering",
    "Medium",
    "What are the worst-case time and auxiliary space complexities of Merge Sort on arrays?",
    ["O(n log n) time, O(1) space", "O(n log n) time, O(n) space", "O(n^2) time, O(n) space", "O(n) time, O(n) space"],
    1,
    "Merge Sort splits logarithmically (log n levels) and merges linearly (n), taking O(n log n) time and O(n) temporary array space."
  ),
  cq(
    "q-code-m7-09",
    7,
    "AVL Rotations",
    "Digital Engineering",
    "Hard",
    "In an AVL binary search tree, what is the allowed range of the balance factor (`height(left) - height(right)`) at every node?",
    ["{0} only", "{-1, 0, +1}", "{-2, -1, 0, +1, +2}", "Any non-negative integer"],
    1,
    "If any node's balance factor hits -2 or +2 after insertion/deletion, single or double rotations rebalance it back to {-1, 0, +1}."
  ),
  cq(
    "q-code-m7-10",
    7,
    "Computer Networks Ports",
    "Digital Engineering",
    "Medium",
    "What are the standard default TCP ports for HTTP and HTTPS respectively?",
    ["21 and 22", "80 and 443", "53 and 8080", "3306 and 5432"],
    1,
    "HTTP defaults to port 80; encrypted HTTPS defaults to port 443 (SSH=22, PostgreSQL=5432, MySQL=3306)."
  ),
  cq(
    "q-code-m7-11",
    7,
    "Python Mutability",
    "Digital Engineering",
    "Medium",
    "Which built-in Python type is IMMUTABLE (safe to use as a dictionary key)?",
    ["list", "set", "dict", "tuple (containing only immutables)"],
    3,
    "Tuples of immutable items (like strings/ints) are hashable and immutable, whereas lists, dicts, and sets are mutable."
  ),
  cq(
    "q-code-m7-12",
    7,
    "DBMS Isolation Levels",
    "Digital Engineering",
    "Hard",
    "What anomaly occurs when Transaction A reads a row modified by Transaction B BEFORE Transaction B rolls back?",
    ["Phantom Read", "Dirty Read", "Lost Update", "Deadlock"],
    1,
    "Reading uncommitted data from another running transaction that later aborts is a Dirty Read (prevented at READ COMMITTED+)."
  ),
  cq(
    "q-code-m7-13",
    7,
    "Greedy vs DP",
    "Digital Engineering",
    "Medium",
    "Why does the Greedy 'always pick largest coin' strategy FAIL for arbitrary coin systems like `{1, 3, 4}` with target `6`?",
    [
      "Greedy picks 4+1+1 (3 coins), while optimal DP picks 3+3 (2 coins)",
      "Greedy takes O(2^n) time",
      "Dynamic programming cannot handle coin change",
      "Coins must be sorted descending for DP"
    ],
    0,
    "Arbitrary coin sets lack the greedy-choice property; DP evaluates subproblems to guarantee minimum coin count (2 coins: 3+3)."
  ),
  cq(
    "q-code-m7-14",
    7,
    "Memory Stack vs Heap",
    "Digital Engineering",
    "Medium",
    "In Java/C++, where are dynamically allocated objects (`new Order(...)`) stored vs local primitive references?",
    [
      "Both objects and stack frames live in CPU L1 cache only",
      "Objects live on the Heap; local variables and method call frames live on the Stack",
      "Local variables live on disk; objects live on the Stack",
      "Objects live in ROM"
    ],
    1,
    "The Heap holds dynamically created objects/instances shared across calls; the Stack stores per-call local variables & frames."
  ),
  cq(
    "q-code-m7-15",
    7,
    "Two-Pointer Partition",
    "Digital Engineering",
    "Medium",
    "What is the optimal approach to 'Move Zeroes' in-place (`[0, 1, 0, 3, 12] -> [1, 3, 12, 0, 0]`) preserving relative order?",
    [
      "Sort the array in descending order",
      "Keep a `writeIdx` pointer; write every non-zero in order and fill remaining indices with 0 in O(n) time, O(1) space",
      "Allocate a new queue of size n",
      "Delete zero indices repeatedly shifting elements (O(n^2))"
    ],
    1,
    "A single write pointer scans left-to-right in O(n) time and zero extra memory."
  ),

  // ================= MOCK 8: Product Craft & PRODUCT LOGIC QUALIFIER (15 CODING / CS) =================
  cq(
    "q-code-m8-01",
    8,
    "Product Craft Pattern & Loop",
    "Product Craft",
    "Hard",
    "What does this C loop print?",
    ["10", "15", "20", "25"],
    2,
    "Loop runs for i = 0, 1, 2, 3, 4. Inside: sum += i*2 => 0 + 2 + 4 + 6 + 8 = 20.",
    `int sum = 0;\nfor (int i = 0; i < 5; i++) {\n  sum += i * 2;\n}\nprintf("%d", sum);`
  ),
  cq(
    "q-code-m8-02",
    8,
    "Run-Length Encoding",
    "Product Craft",
    "Medium",
    "In Product Craft's classic string compression task, what is the Run-Length Encoded output of `aaabbcdddd`?",
    ["a3b2c1d4", "a3b2cd4", "3a2b1c4d", "abcd"],
    0,
    "Consecutive character runs count (`a`x3, `b`x2, `c`x1, `d`x4) produce `a3b2c1d4` in O(n) single pass."
  ),
  cq(
    "q-code-m8-03",
    8,
    "C String Pointer",
    "Product Craft",
    "Hard",
    "What is printed by `printf(\"%s\", str + 4)` when `char str[] = \"ZohoCorp\";`?",
    ["ZohoCorp", "Corp", "ohoCorp", "o"],
    1,
    "`str + 4` advances the char pointer past indices 0..3 (`Z`, `o`, `h`, `o`) to index 4 (`C`), printing `Corp`."
  ),
  cq(
    "q-code-m8-04",
    8,
    "Topological Sort",
    "Product Craft",
    "Hard",
    "For which type of graph is Topological Sort ONLY valid?",
    [
      "Undirected cyclic graph",
      "Directed Acyclic Graph (DAG)",
      "Complete undirected graph",
      "Any graph with negative cycles"
    ],
    1,
    "A valid linear ordering where `u -> v` puts `u` before `v` is impossible if a directed cycle exists; only DAGs have topological orderings."
  ),
  cq(
    "q-code-m8-05",
    8,
    "Dynamic Programming (LIS)",
    "Product Craft",
    "Hard",
    "What is the length of the Longest Increasing Subsequence (strictly increasing) of `[10, 9, 2, 5, 3, 7, 101, 18]`?",
    ["3", "4", "5", "6"],
    1,
    "One valid LIS is `[2, 3, 7, 101]` (or `[2, 3, 7, 18]`), having length 4."
  ),
  cq(
    "q-code-m8-06",
    8,
    "Matrix Rotation",
    "Product Craft",
    "Medium",
    "How can an N x N square matrix be rotated 90 degrees CLOCKWISE in-place in O(N^2) time and O(1) space?",
    [
      "Reverse every column, then compute matrix inverse",
      "Transpose across main diagonal (`swap(m[i][j], m[j][i])`), then reverse each row",
      "Sort every row descending",
      "Negate all values below the diagonal"
    ],
    1,
    "Transpose swaps `(i, j) -> (j, i)`, and reversing each row moves columns to `(j, N-1-i)`, giving an exact 90-degree clockwise turn."
  ),
  cq(
    "q-code-m8-07",
    8,
    "SQL Self Join",
    "Product Craft",
    "Hard",
    "Table `Emp(id, name, manager_id, salary)` stores both employees and managers. How do you find employees earning MORE than their manager?",
    [
      "SELECT e.name FROM Emp e WHERE e.salary > manager_id;",
      "SELECT e.name FROM Emp e JOIN Emp m ON e.manager_id = m.id WHERE e.salary > m.salary;",
      "SELECT MAX(salary) FROM Emp GROUP BY manager_id;",
      "SELECT name FROM Emp WHERE manager_id IS NULL;"
    ],
    1,
    "A self-join pairs each employee row `e` with their manager row `m` via `e.manager_id = m.id`, then compares `e.salary > m.salary`."
  ),
  cq(
    "q-code-m8-08",
    8,
    "Java Pass-by-Value",
    "Product Craft",
    "Hard",
    "Does Java pass object parameters by reference or pass-by-value?",
    [
      "Pass-by-value for primitives, pass-by-reference (rebinds caller's pointer) for objects",
      "Strictly pass-by-value everywhere (object references themselves are copied by value)",
      "Pass-by-reference for all types",
      "Pass-by-value only for Strings"
    ],
    1,
    "Reassigning `param = new Foo()` inside a method never changes the caller's variable, proving Java always passes references by value."
  ),
  cq(
    "q-code-m8-09",
    8,
    "Disjoint Set (Union-Find)",
    "Product Craft",
    "Hard",
    "What is the primary use case of the Union-Find (Disjoint Set Union) data structure with Path Compression?",
    [
      "Sorting strings lexicographically",
      "Checking dynamic connectivity and Kruskal's MST cycle detection in nearly O(1) amortized time",
      "Implementing LRU Cache eviction",
      "Evaluating postfix expressions"
    ],
    1,
    "DSU merges sets (`union`) and checks same component (`find`) in near-constant inverse Ackermann time O(alpha(N))."
  ),
  cq(
    "q-code-m8-10",
    8,
    "LRU Cache Design",
    "Product Craft",
    "Hard",
    "Which two data structures combine to build an O(1) `get()` and O(1) `put()` LRU (Least Recently Used) Cache?",
    [
      "Stack + Binary Search Tree",
      "HashMap (key -> node) + Doubly Linked List (recency order)",
      "Array + Min-Heap",
      "Queue + Trie"
    ],
    1,
    "HashMap gives O(1) node lookup, and Doubly Linked List supports O(1) node removal/move-to-front and tail eviction."
  ),
  cq(
    "q-code-m8-11",
    8,
    "Binary Tree Diameter",
    "Product Craft",
    "Hard",
    "Where can the Diameter (longest path between ANY two nodes) of a binary tree pass?",
    [
      "It MUST always pass through the root node",
      "Only through leaf nodes",
      "Either through the root OR entirely inside one left/right subtree",
      "Only along the rightmost spine"
    ],
    2,
    "Computing `leftHeight + rightHeight` at EVERY node bottom-up captures diameters lying inside deep subtrees that bypass the root."
  ),
  cq(
    "q-code-m8-12",
    8,
    "C Memory Allocation",
    "Product Craft",
    "Medium",
    "How does `calloc(5, sizeof(int))` differ from `malloc(5 * sizeof(int))` in C?",
    [
      "`malloc` zero-initializes memory; `calloc` leaves garbage",
      "`calloc` zero-initializes all allocated bytes; `malloc` leaves uninitialized garbage memory",
      "`calloc` allocates on the Stack",
      "There is zero difference"
    ],
    1,
    "`calloc` initializes every byte of the allocated heap block to zero, whereas `malloc` returns uninitialized bytes."
  ),
  cq(
    "q-code-m8-13",
    8,
    "Dijkstra Limit",
    "Product Craft",
    "Medium",
    "Why can Dijkstra's shortest-path algorithm produce WRONG results on graphs containing NEGATIVE edge weights?",
    [
      "It assumes finalized shortest distances cannot be reduced later by a negative edge path",
      "Priority queues cannot hold negative numbers",
      "Graphs with negative weights have no vertices",
      "Dijkstra runs in O(V^3)"
    ],
    0,
    "Dijkstra greedily locks the closest unvisited vertex; negative weights later on could create an even shorter path (use Bellman-Ford instead)."
  ),
  cq(
    "q-code-m8-14",
    8,
    "SQL Indexing Principle",
    "Product Craft",
    "Medium",
    "For query `WHERE tenant_id = 42 AND status = 'paid' ORDER BY created_at DESC`, which composite index column order matches cleanly?",
    ["(created_at DESC, status, tenant_id)", "(status, created_at DESC)", "(tenant_id, status, created_at DESC)", "(id, created_at)"],
    2,
    "Place equality filter columns (`tenant_id, status`) as leading prefix of the composite B-Tree index, followed by range/sort column (`created_at DESC`)."
  ),
  cq(
    "q-code-m8-15",
    8,
    "Python Shallow vs Deep Copy",
    "Product Craft",
    "Medium",
    "If `a = [[1, 2], [3, 4]]` and `b = a.copy()` (shallow copy), what happens after `b[0][0] = 99`?",
    [
      "`a[0][0]` stays 1",
      "`a[0][0]` ALSO becomes 99 because inner nested lists are still shared references",
      "Python raises CopyError",
      "Only `a[1][1]` changes"
    ],
    1,
    "`list.copy()` duplicates only the outer list; nested inner lists remain shared unless `copy.deepcopy(a)` is used."
  ),

  // ================= MOCK 9: FULL-LENGTH CAMPUS MEGA MOCK #1 (15 CODING / CS) =================
  cq(
    "q-code-m9-01",
    9,
    "Missing Number XOR",
    "All-MNC Placement",
    "Medium",
    "An array of size `n` contains distinct numbers taken from `0..n` with one missing. XORing all indices `0..n` and all array values yields the missing number in:",
    ["O(n log n) time, O(1) space", "O(n) time, O(n) space", "O(n) time, O(1) space", "O(1) time, O(1) space"],
    2,
    "Because `x ^ x = 0` and `x ^ 0 = x`, XOR cancels all paired values in one linear O(n) pass using O(1) space without integer overflow."
  ),
  cq(
    "q-code-m9-02",
    9,
    "Next Greater Element",
    "All-MNC Placement",
    "Hard",
    "Which data structure solves 'Next Greater Element' for all N array items in O(N) time?",
    ["Min-Heap", "Monotonic Decreasing Stack", "Binary Search Tree", "BFS Queue"],
    1,
    "Pop smaller waiting elements from the monotonic stack whenever a larger element arrives; each index pushes/pops at most once -> O(N)."
  ),
  cq(
    "q-code-m9-03",
    9,
    "Python Scope LEGB",
    "All-MNC Placement",
    "Medium",
    "What does this Python code print?",
    ["10", "20", "UnboundLocalError", "None"],
    0,
    "Inside `f()`, assigning `x = 20` creates a local variable `x` scoped to `f()`, leaving the outer global `x` untouched. The final `print(x)` outputs `10`.",
    `x = 10\ndef f():\n  x = 20\nf()\nprint(x)`
  ),
  cq(
    "q-code-m9-04",
    9,
    "Java Checked vs Unchecked",
    "All-MNC Placement",
    "Medium",
    "Which Java exception is UNCHECKED (a subclass of `RuntimeException`, not required in `throws` declarations)?",
    ["IOException", "SQLException", "NullPointerException", "ClassNotFoundException"],
    2,
    "`NullPointerException`, `ArithmeticException`, and `ArrayIndexOutOfBoundsException` extend `RuntimeException` (unchecked)."
  ),
  cq(
    "q-code-m9-05",
    9,
    "SQL Window vs Group",
    "All-MNC Placement",
    "Hard",
    "What is the core difference between `GROUP BY` and Window Functions (`OVER (PARTITION BY ...)` ) in PostgreSQL?",
    [
      "`GROUP BY` collapses rows into one summary row per group; Window Functions preserve all detail rows while computing group metrics",
      "Window Functions delete NULL rows",
      "`GROUP BY` cannot compute `SUM()`",
      "Window Functions run only without `FROM`"
    ],
    0,
    "Window functions let each individual row keep its columns alongside partition aggregates like `SUM(amount) OVER (PARTITION BY dept)`."
  ),
  cq(
    "q-code-m9-06",
    9,
    "Binary Search on Answer",
    "All-MNC Placement",
    "Hard",
    "Problems like 'Allocate Minimum Pages' or 'Koko Eating Bananas' use Binary Search on the Answer Space. When is this valid?",
    [
      "Whenever the input array is unsorted only",
      "Whenever the feasibility predicate `canFinish(mid)` is monotonic (false, false, ..., true, true)",
      "Only when N <= 10",
      "Whenever answers are floating point strings"
    ],
    1,
    "Monotonic feasibility allows halving the candidate answer range `[low..high]` in O(log(range) * checkTime)."
  ),
  cq(
    "q-code-m9-07",
    9,
    "Sliding Window Max",
    "All-MNC Placement",
    "Hard",
    "How can you find the maximum of every contiguous subarray of size `k` in O(N) total time?",
    ["Nested loops of O(N*k)", "Monotonic Deque storing candidate indices in decreasing value order", "Sort each window", "Single integer variable"],
    1,
    "Pop indices outside the window from front and smaller values from back of a Deque; front always holds the window maximum in O(N) total."
  ),
  cq(
    "q-code-m9-08",
    9,
    "DBMS Foreign Key Actions",
    "All-MNC Placement",
    "Medium",
    "What does `ON DELETE CASCADE` on a child table's Foreign Key do when a parent row is deleted?",
    [
      "Prevents deleting the parent row",
      "Automatically deletes all referencing child rows cleanly",
      "Sets the child table's Primary Key to NULL",
      "Drops the database schema"
    ],
    1,
    "`ON DELETE CASCADE` propagates deletion to dependent child rows, while `ON DELETE RESTRICT` blocks deleting referenced parents."
  ),
  cq(
    "q-code-m9-09",
    9,
    "Virtual Memory & Paging",
    "All-MNC Placement",
    "Medium",
    "What is the role of the TLB (Translation Lookaside Buffer) in CPU memory access?",
    [
      "Storing permanent database rows on SSD",
      "A fast hardware cache storing recent Virtual-to-Physical page table translations",
      "Sorting network packets",
      "Compressing CPU instructions"
    ],
    1,
    "The TLB caches page-table entries inside the MMU so virtual address lookups avoid extra RAM reads on every instruction."
  ),
  cq(
    "q-code-m9-10",
    9,
    "CAP Theorem",
    "All-MNC Placement",
    "Hard",
    "According to Brewer's CAP Theorem, during a Network Partition (`P`), a distributed data store must choose between:",
    [
      "Concurrency and Authentication",
      "Consistency (every read returns latest write) OR Availability (every node responds even if potentially stale)",
      "CPU and Power",
      "Compression and Caching"
    ],
    1,
    "Since network partitions cannot be avoided completely, distributed systems trade off strict Consistency (CP) vs high Availability (AP) during splits."
  ),
  cq(
    "q-code-m9-11",
    9,
    "Subsets Backtracking",
    "All-MNC Placement",
    "Medium",
    "How many total subsets (including the empty set) does a set of `N` distinct elements have?",
    ["N^2", "2 * N", "2^N", "N!"],
    2,
    "Each element independently has 2 choices (include or exclude), yielding `2^N` subsets."
  ),
  cq(
    "q-code-m9-12",
    9,
    "CORS Security",
    "All-MNC Placement",
    "Medium",
    "What problem does CORS (`Access-Control-Allow-Origin`) control in web browsers?",
    [
      "Encrypting SQL passwords in disk storage",
      "Controlling which external web origins may read API responses from your server inside browser JS",
      "Allocating server heap memory",
      "Compressing PNG images"
    ],
    1,
    "Browsers enforce the Same-Origin Policy by default; CORS headers explicitly whitelist trusted cross-origin callers."
  ),
  cq(
    "q-code-m9-13",
    9,
    "C Array sizeof",
    "All-MNC Placement",
    "Medium",
    "What prints when this C array declaration & `sizeof` runs (assuming 4-byte `int`)?",
    ["4", "5", "20", "1"],
    2,
    "An array of 5 ints occupies `5 * 4 = 20` bytes cleanly.",
    `int arr[5] = {1, 2};\nprintf("%zu", sizeof(arr));`
  ),
  cq(
    "q-code-m9-14",
    9,
    "Valid Parentheses",
    "All-MNC Placement",
    "Medium",
    "After scanning the bracket string `\"([{}])\"` using a Stack, when is the string considered valid?",
    [
      "Whenever opening and closing counts match",
      "When every closer matches the exact top opener AND the stack is completely empty at the end",
      "When length is even only",
      "When stack still holds 1 opener"
    ],
    1,
    "Counting alone fails on `\"([)]\"`; Stack ensures LIFO nesting match and zero leftover unclosed brackets."
  ),
  cq(
    "q-code-m9-15",
    9,
    "Unit Testing & Mocks",
    "All-MNC Placement",
    "Medium",
    "When testing your backend order service, why do engineers use a deterministic test double / mock for external payment webhooks?",
    [
      "So tests run deterministically offline without charging real money or depending on third-party uptime",
      "Because unit tests cannot call functions",
      "To increase test suite runtime",
      "To skip checking assertions"
    ],
    0,
    "Mocking external gateways makes tests fast, isolated, repeatable, and safe in CI pipelines."
  ),

  // ================= MOCK 10: FULL-LENGTH FINAL PLACEMENT QUALIFIER #2 (15 CODING / CS) =================
  cq(
    "q-code-m10-01",
    10,
    "Two Sum HashMap",
    "All-MNC Placement",
    "Medium",
    "How does the optimal Two Sum algorithm find two indices summing to `target` in a single pass?",
    [
      "Sort first, lose original indices",
      "Store `value -> index` in a HashMap; for each `x`, check if `target - x` already exists in the map in O(1)",
      "Compare every pair in O(n^2)",
      "Use DFS recursion"
    ],
    1,
    "Looking up `need = target - nums[i]` in a HashMap solves Two Sum in O(n) time and O(n) space."
  ),
  cq(
    "q-code-m10-02",
    10,
    "Merge Intervals",
    "All-MNC Placement",
    "Medium",
    "What is the mandatory FIRST step before linearly merging overlapping intervals `[[1,3], [8,10], [2,6]]`?",
    [
      "Put intervals into a Min-Heap by length",
      "Sort all intervals by their `start` time ascending",
      "Reverse the list",
      "Compute GCD of endpoints"
    ],
    1,
    "Sorting by `start` ensures any overlapping intervals become adjacent, allowing a single O(n) merge sweep (O(n log n) total)."
  ),
  cq(
    "q-code-m10-03",
    10,
    "Java StringBuilder vs String",
    "All-MNC Placement",
    "Medium",
    "Why is building a 10,000-character string inside a loop with `StringBuilder.append()` much faster than `str += ch` in Java?",
    [
      "Because `String` is immutable — `+=` allocates and copies a brand new character array every iteration (O(n^2) total)",
      "`StringBuilder` stores strings on disk",
      "`String` is not thread-safe",
      "`String` cannot hold ASCII text"
    ],
    0,
    "`StringBuilder` mutates an expandable internal buffer in amortized O(1) per append (O(n) total)."
  ),
  cq(
    "q-code-m10-04",
    10,
    "Python Generator Memory",
    "All-MNC Placement",
    "Medium",
    "What does `(x * 2 for x in range(1000000))` create in Python vs `[x * 2 for x in range(1000000)]`?",
    [
      "A lazy Generator yielding items one-by-one in O(1) memory instead of materializing a 1M-element list in RAM",
      "A Tuple of 1M items",
      "A SyntaxError",
      "A HashSet"
    ],
    0,
    "Generator expressions evaluate lazily on demand, avoiding huge upfront memory allocations."
  ),
  cq(
    "q-code-m10-05",
    10,
    "SQL Exists vs In",
    "All-MNC Placement",
    "Hard",
    "Why can `WHERE id NOT IN (SELECT user_id FROM Blocked)` return ZERO rows unexpectedly if even ONE row in `Blocked` has `user_id IS NULL`?",
    [
      "`NOT IN` compares using `!= NULL` which evaluates to UNKNOWN (never TRUE) under three-valued SQL logic; `NOT EXISTS` handles NULLs safely",
      "SQL forbids subqueries inside WHERE",
      "`NOT IN` always reverses sort order",
      "`Blocked` needs a JSON column"
    ],
    0,
    "`x != NULL` yields `UNKNOWN`, collapsing the entire `AND` chain; prefer `NOT EXISTS` or filter `WHERE user_id IS NOT NULL`."
  ),
  cq(
    "q-code-m10-06",
    10,
    "Binary Tree Level Order",
    "All-MNC Placement",
    "Medium",
    "Which container visits a binary tree level-by-level (Breadth-First / Zigzag traversal)?",
    ["Recursion Call Stack", "FIFO Queue (or Deque)", "PriorityQueue", "Union-Find"],
    1,
    "Pushing root into a FIFO Queue and popping `levelSize` nodes per level traverses depth by depth in O(n)."
  ),
  cq(
    "q-code-m10-07",
    10,
    "Coin Change (Min Coins)",
    "All-MNC Placement",
    "Hard",
    "In Bottom-Up Coin Change DP (`dp[amt] = min coins to make amt`), what is `dp[0]` initialized to, and what is `dp[1..amount]` initialized to?",
    [
      "`dp[0] = 1`, `dp[1..amount] = 0`",
      "`dp[0] = 0`, `dp[1..amount] = amount + 1` (infinity sentinel)",
      "All entries initialized to `-1`",
      "`dp[0] = -1`, others `0`"
    ],
    1,
    "0 coins are needed for amount 0, and unreached amounts start at `amount + 1` (larger than any valid coin count) so `Math.min` updates cleanly."
  ),
  cq(
    "q-code-m10-08",
    10,
    "Bitwise Single Number",
    "All-MNC Placement",
    "Medium",
    "Every element in an array appears TWICE except one unique element. What prints when we XOR all elements in `[4, 1, 2, 1, 2]`?",
    ["0", "1", "2", "4"],
    3,
    "`1 ^ 1 = 0` and `2 ^ 2 = 0`, leaving `4 ^ 0 ^ 0 = 4`."
  ),
  cq(
    "q-code-m10-09",
    10,
    "OOPS Dependency Injection",
    "All-MNC Placement",
    "Medium",
    "What design principle does passing `PaymentGateway` interface into `CheckoutService` constructor follow instead of hardcoding `new RazorpayGateway()` inside?",
    [
      "Tight Coupling",
      "Dependency Inversion / Injection (loose coupling & easy testability)",
      "Singleton Anti-Pattern",
      "Recursion"
    ],
    1,
    "Depending on abstractions and injecting dependencies decouples business logic from concrete implementations and simplifies unit tests."
  ),
  cq(
    "q-code-m10-10",
    10,
    "C Struct Padding",
    "All-MNC Placement",
    "Hard",
    "On a typical 64-bit / 4-byte-aligned architecture where `char` is 1 byte and `int` is 4 bytes, what is the likely `sizeof(struct S)` for `struct S { char a; int b; char c; };`?",
    ["6 bytes", "8 bytes", "12 bytes", "16 bytes"],
    2,
    "`a` (1B) + 3B padding + `b` (4B) + `c` (1B) + 3B trailing alignment padding = 12 bytes (reordering `int b; char a; char c;` shrinks it to 8B)."
  ),
  cq(
    "q-code-m10-11",
    10,
    "OS Context Switching",
    "All-MNC Placement",
    "Medium",
    "Why is a Context Switch between two THREADS of the same process significantly faster than between two separate PROCESSES?",
    [
      "Threads do not use the CPU",
      "Threads share the same virtual address space / page tables, avoiding full MMU/TLB address-space flushes",
      "Processes have no stack",
      "Threads skip saving CPU registers"
    ],
    1,
    "Switching processes must swap memory address mappings (page directory/TLB), whereas peer threads share the same memory map."
  ),
  cq(
    "q-code-m10-12",
    10,
    "Rate Limiting Algorithms",
    "All-MNC Placement",
    "Hard",
    "Which Rate Limiting algorithm allows short legitimate traffic bursts while enforcing an average steady refill rate per IP/user?",
    ["Token Bucket", "Round Robin", "Binary Search", "Depth-First Search"],
    0,
    "Token Bucket fills tokens at rate R up to burst capacity B, smoothly tolerating small bursts while capping sustained overload."
  ),
  cq(
    "q-code-m10-13",
    10,
    "SQL Upsert",
    "All-MNC Placement",
    "Medium",
    "In PostgreSQL, which syntax atomically inserts a new row or updates the existing row on Primary/Unique Key collision without race conditions?",
    [
      "INSERT OR CRASH",
      "INSERT INTO ... ON CONFLICT (id) DO UPDATE SET ...",
      "SELECT THEN INSERT",
      "UPDATE IF EXISTS ELSE DROP"
    ],
    1,
    "PostgreSQL's `ON CONFLICT ... DO UPDATE` provides atomic Upsert behavior safe under concurrent requests."
  ),
  cq(
    "q-code-m10-14",
    10,
    "JavaScript Event Loop",
    "All-MNC Placement",
    "Hard",
    "What order does this async/await JavaScript snippet log to the console?",
    ["1, 4, 2, 3", "1, 2, 3, 4", "1, 2, 4, 3", "2, 1, 4, 3"],
    2,
    "Synchronous code before the first `await` executes immediately (`1`, then `2`), pausing `run()` until the microtask resolves. Synchronous `4` runs next, and the resumed continuation logs `3` (`1, 2, 4, 3`).",
    `async function run() {\n  console.log("2");\n  await Promise.resolve();\n  console.log("3");\n}\nconsole.log("1");\nrun();\nconsole.log("4");`
  ),
  cq(
    "q-code-m10-15",
    10,
    "HTTP Authentication",
    "All-MNC Placement",
    "Medium",
    "Why should session cookies for student logins ALWAYS be set with `HttpOnly`, `SameSite=Lax`, and HMAC/AES signature verification?",
    [
      "So browser JavaScript (`document.cookie`) cannot steal them via XSS, cross-site POSTs are blocked against CSRF, and users cannot forge session IDs",
      "So cookies appear inside URL query strings",
      "To bypass HTTPS certificates",
      "To let CSS style the cookie"
    ],
    0,
    "`HttpOnly` blocks JS cookie theft (XSS), `SameSite` defends against CSRF, and cryptographic signatures prevent tampering (role/plan elevation)."
  ),
];
