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

export const QUALIFIER_CODING_PART1: QualifierQuestion[] = [
  // ================= MOCK 1: ALL-MNC FOUNDATION QUALIFIER (15 CODING / CS) =================
  cq(
    "q-code-m1-01",
    1,
    "JS Async Event Loop",
    "Consulting Tech",
    "Medium",
    "What is the exact console output order when this modern JavaScript snippet executes?",
    ["A, C, B", "A, B, C", "B, C, A", "A, B, C (random)"],
    0,
    "Synchronous code (`A`) runs first. Then the microtask queue (`Promise.then` -> `C`) drains completely BEFORE the macrotask queue (`setTimeout(..., 0)` -> `B`).",
    `console.log("A");\nsetTimeout(() => console.log("B"), 0);\nPromise.resolve().then(() => console.log("C"));`
  ),
  cq(
    "q-code-m1-02",
    1,
    "Recursion Trace",
    "Consulting Tech",
    "Hard",
    "What value does Fun(8, 9) return?",
    ["17", "64", "72", "81"],
    2,
    "Fun(8, 9) swaps to Fun(9, 8). Then it returns 9 + Fun(9, 7) + ... + Fun(9, 0), adding 9 exactly 8 times: 9 * 8 = 72.",
    `Function Fun(Integer a, Integer b)\n  If (a < b)\n    Return Fun(b, a)\n  Else if (b != 0)\n    Return (a + Fun(a, b - 1))\n  Else\n    Return 0`
  ),
  cq(
    "q-code-m1-03",
    1,
    "Java Output",
    "National Campus OA",
    "Medium",
    "What does this Java snippet print?",
    ["10", "11", "12", "13"],
    2,
    "`x++` evaluates to 5 (then x becomes 6). `++x` increments x to 7 and evaluates to 7. Thus 5 + 7 = 12.",
    `int x = 5;\nSystem.out.println(x++ + ++x);`
  ),
  cq(
    "q-code-m1-04",
    1,
    "Python Reference Trap",
    "Enterprise IT",
    "Medium",
    "What is printed by the following Python code?",
    ["[1, 2]", "[1, 2, 3]", "[1, 2, 3, 3]", "Error"],
    1,
    "b = a creates an alias to the same list object in memory, not a copy. Appending 3 via b mutates the list referenced by a too.",
    `a = [1, 2]\nb = a\nb.append(3)\nprint(a)`
  ),
  cq(
    "q-code-m1-05",
    1,
    "DSA Complexity",
    "National Campus OA",
    "Medium",
    "What is the worst-case time complexity of searching for a key in a balanced Binary Search Tree (such as an AVL or Red-Black tree) with n nodes?",
    ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
    1,
    "A balanced BST keeps height O(log n), so every search eliminates roughly half the remaining nodes per comparison."
  ),
  cq(
    "q-code-m1-06",
    1,
    "SQL Second Highest",
    "Core Campus OA",
    "Medium",
    "Which SQL query reliably returns the SECOND highest distinct salary from table Employee(id, salary)?",
    [
      "SELECT MAX(salary) FROM Employee LIMIT 2;",
      "SELECT MAX(salary) FROM Employee WHERE salary < (SELECT MAX(salary) FROM Employee);",
      "SELECT MIN(salary) FROM Employee WHERE ROWNUM <= 2;",
      "SELECT salary FROM Employee GROUP BY salary HAVING COUNT(*) = 2;"
    ],
    1,
    "Filtering WHERE salary < (SELECT MAX(salary) ...) excludes the highest value, so MAX() of what remains is the true second highest salary."
  ),
  cq(
    "q-code-m1-07",
    1,
    "SQL DDL vs DML",
    "Graduate Tech OA",
    "Medium",
    "Which statement accurately differentiates DELETE from TRUNCATE in SQL?",
    [
      "DELETE cannot use a WHERE clause; TRUNCATE can",
      "TRUNCATE is logged row-by-row and fires row triggers; DELETE does not",
      "DELETE is DML and supports WHERE + rollback; TRUNCATE is DDL and removes all rows quickly",
      "TRUNCATE drops the table schema permanently"
    ],
    2,
    "DELETE removes selected rows with WHERE and transaction logs; TRUNCATE removes all rows cleanly at DDL level, leaving schema intact."
  ),
  cq(
    "q-code-m1-08",
    1,
    "OOPS Polymorphism",
    "Enterprise IT",
    "Medium",
    "How is runtime (dynamic) polymorphism achieved in Java and C++?",
    [
      "Method overloading",
      "Constructor overloading",
      "Method overriding via parent reference / virtual dispatch",
      "Static utility methods"
    ],
    2,
    "Method overloading is resolved at compile time; method overriding is bound dynamically to the runtime object type."
  ),
  cq(
    "q-code-m1-09",
    1,
    "OOPS Concepts",
    "National Campus OA",
    "Medium",
    "Which OOP principle focuses on wrapping internal data fields and methods together inside a single class with controlled visibility (private/getters)?",
    ["Inheritance", "Encapsulation", "Abstraction", "Overloading"],
    1,
    "Encapsulation bundles state and behavior inside one unit and hides raw fields behind controlled accessors."
  ),
  cq(
    "q-code-m1-10",
    1,
    "SQL Window Ranking",
    "Digital Engineering",
    "Medium",
    "Salaries in a department are `[90000, 90000, 80000]`. What rank sequence does `DENSE_RANK() OVER (ORDER BY salary DESC)` produce?",
    ["1, 2, 3", "1, 1, 3", "1, 1, 2", "2, 2, 1"],
    2,
    "`ROW_NUMBER()` gives `1, 2, 3`; `RANK()` leaves a gap (`1, 1, 3`); `DENSE_RANK()` assigns ties equal rank without skipping (`1, 1, 2`), making it standard for N-th highest salary queries.",
    `SELECT salary, DENSE_RANK() OVER (ORDER BY salary DESC) AS rnk\nFROM Employees;`
  ),
  cq(
    "q-code-m1-11",
    1,
    "Data Structures",
    "Consulting Tech",
    "Medium",
    "Which traversal of a Binary Search Tree always produces the keys in sorted ascending order?",
    ["Preorder", "Inorder", "Postorder", "Level-order (BFS)"],
    1,
    "Inorder visits Left -> Root -> Right, visiting every smaller key before the node and larger keys after it."
  ),
  cq(
    "q-code-m1-12",
    1,
    "Operating Systems",
    "Graduate Tech OA",
    "Hard",
    "Which of the following is NOT one of the 4 Coffman conditions required for a deadlock to occur?",
    ["Mutual Exclusion", "Hold and Wait", "Circular Wait", "Preemptive Scheduling"],
    3,
    "The 4 Coffman conditions are Mutual Exclusion, Hold and Wait, No Preemption, and Circular Wait. Preemption actually prevents deadlock."
  ),
  cq(
    "q-code-m1-13",
    1,
    "Computer Networks",
    "Core Campus OA",
    "Medium",
    "Which HTTP status code should a REST API return when the client sends an invalid negative quantity (e.g., qty = -2)?",
    ["200 OK", "400 Bad Request", "404 Not Found", "500 Internal Server Error"],
    1,
    "400 Bad Request indicates client input validation failed; 500 should be reserved for unexpected server crashes."
  ),
  cq(
    "q-code-m1-14",
    1,
    "Binary Search",
    "Product Craft",
    "Hard",
    "Why is `mid = low + (high - low) / 2` preferred over `mid = (low + high) / 2` in C++/Java Binary Search?",
    [
      "It runs in O(1) instead of O(log n)",
      "It avoids signed 32-bit integer overflow when low + high > INT_MAX",
      "It works on unsorted arrays",
      "It handles duplicate elements automatically"
    ],
    1,
    "When low and high are large positive indices (> 10^9), low + high can overflow 32-bit int into a negative number."
  ),
  cq(
    "q-code-m1-15",
    1,
    "Stack & Queue",
    "Enterprise IT",
    "Medium",
    "Which data structure is used internally by an operating system/VM to track active function calls and local variables during recursion?",
    ["Min-Heap", "Call Stack (LIFO)", "Circular Queue (FIFO)", "Adjacency Matrix"],
    1,
    "Each recursive invocation pushes a stack frame and returns in Last-In First-Out (LIFO) order."
  ),

  // ================= MOCK 2: National Campus OA PATTERN QUALIFIER (15 CODING / CS) =================
  cq(
    "q-code-m2-01",
    2,
    "REST Rate Limit & Idempotency",
    "National Campus OA",
    "Medium",
    "A client exceeds your API's 60 requests/minute quota. Which HTTP status code and header is the modern industry standard response?",
    [
      "500 Internal Server Error + Cache-Control",
      "429 Too Many Requests + Retry-After",
      "404 Not Found + Content-Length",
      "301 Moved Permanently + Location"
    ],
    1,
    "HTTP `429 Too Many Requests` paired with `Retry-After` informs callers cleanly how many seconds to wait instead of failing with ambiguous 500 errors."
  ),
  cq(
    "q-code-m2-02",
    2,
    "Short-Circuit Logic",
    "National Campus OA",
    "Hard",
    "What will be printed by the following C code?",
    ["a=0 b=11", "a=0 b=10", "a=1 b=11", "a=1 b=10"],
    1,
    "In `a && ++b`, `a` is 0 (false), so C short-circuits and NEVER evaluates `++b`. Thus `b` remains 10.",
    `int a = 0, b = 10;\nif (a && ++b) { a = 1; }\nprintf("a=%d b=%d", a, b);`
  ),
  cq(
    "q-code-m2-03",
    2,
    "Java Strings",
    "National Campus OA",
    "Medium",
    "What does this Java program print?",
    ["true true", "true false", "false true", "false false"],
    1,
    "String literals share the String Pool (`s1 == s2` is true), whereas `new String()` allocates a fresh heap object (`s1 == s3` is false).",
    `String s1 = "Campus OA";\nString s2 = "Campus OA";\nString s3 = new String("Campus OA");\nSystem.out.println((s1 == s2) + " " + (s1 == s3));`
  ),
  cq(
    "q-code-m2-04",
    2,
    "Python Slicing",
    "National Campus OA",
    "Medium",
    "What is the output of this Python snippet?",
    ["[3, 4]", "[3, 4, 5]", "[4, 5]", "[2, 3, 4]"],
    0,
    "Negative index -3 starts at element 3 (index 2), and -1 stops before the last element 5, yielding [3, 4].",
    `nums = [1, 2, 3, 4, 5]\nprint(nums[-3:-1])`
  ),
  cq(
    "q-code-m2-05",
    2,
    "Sorting Stability",
    "National Campus OA",
    "Hard",
    "Which pair of sorting algorithms are BOTH stable in their standard implementations?",
    [
      "Quick Sort and Heap Sort",
      "Merge Sort and Insertion Sort",
      "Selection Sort and Heap Sort",
      "Quick Sort and Selection Sort"
    ],
    1,
    "Merge Sort and Insertion Sort preserve the relative order of equal keys; standard Quick Sort and Heap Sort do not."
  ),
  cq(
    "q-code-m2-06",
    2,
    "Array Algorithms",
    "National Campus OA",
    "Medium",
    "What is the optimal time complexity of Kadane's algorithm to find the Maximum Subarray Sum of an integer array of size n?",
    ["O(n^2)", "O(n log n)", "O(n)", "O(log n)"],
    2,
    "Kadane's algorithm tracks the best subarray ending at index i in one linear O(n) pass with O(1) extra space."
  ),
  cq(
    "q-code-m2-07",
    2,
    "SQL Grouping",
    "National Campus OA",
    "Medium",
    "Which SQL clause filters groups AFTER `GROUP BY` aggregation has been computed?",
    ["WHERE", "HAVING", "ORDER BY", "DISTINCT"],
    1,
    "WHERE filters raw rows before grouping; HAVING filters aggregated groups (e.g. `HAVING COUNT(*) > 3`)."
  ),
  cq(
    "q-code-m2-08",
    2,
    "DBMS ACID",
    "National Campus OA",
    "Medium",
    "During a UPI bank transfer, debiting Account A succeeds but crediting Account B crashes mid-way. Which ACID property ensures the debit rolls back completely?",
    ["Atomicity", "Consistency", "Isolation", "Durability"],
    0,
    "Atomicity guarantees 'all or nothing': either every statement in the transaction commits or the entire transaction rolls back."
  ),
  cq(
    "q-code-m2-09",
    2,
    "Graph Traversal",
    "National Campus OA",
    "Medium",
    "Which algorithm guarantees finding the shortest path (fewest edges) in an UNWEIGHTED connected graph?",
    ["Depth-First Search (DFS)", "Breadth-First Search (BFS)", "Topological Sort", "Kruskal's Algorithm"],
    1,
    "BFS explores vertices layer by layer in order of distance from the source, reaching every node via minimum edges first."
  ),
  cq(
    "q-code-m2-10",
    2,
    "Bit Manipulation",
    "National Campus OA",
    "Medium",
    "For any positive integer n > 0, what does the condition `(n & (n - 1)) == 0` test?",
    [
      "Whether n is even",
      "Whether n is a prime number",
      "Whether n is an exact power of 2",
      "Whether n is divisible by 4"
    ],
    2,
    "A power of 2 has a single 1 bit (e.g., 1000). Subtracting 1 flips it and lower bits (0111), so their bitwise AND is 0."
  ),
  cq(
    "q-code-m2-11",
    2,
    "OS Memory Management",
    "National Campus OA",
    "Hard",
    "What is 'Thrashing' in an operating system?",
    [
      "CPU overheating due to tight while loops",
      "Spending more time swapping pages between RAM and disk than executing instructions",
      "Running out of disk partitions",
      "Deadlocking two network sockets"
    ],
    1,
    "When working sets exceed physical RAM, constant page faults keep the OS busy paging instead of doing useful work."
  ),
  cq(
    "q-code-m2-12",
    2,
    "Java Collections",
    "National Campus OA",
    "Hard",
    "What happens when you store custom `Student` objects as keys in a Java `HashMap` after overriding `equals()` WITHOUT overriding `hashCode()`?",
    [
      "Compile-time error",
      "Two logically equal Student objects may hash to different buckets and `get()` returns null",
      "The HashMap automatically sorts the objects",
      "Runtime ClassCastException"
    ],
    1,
    "Equal objects must return equal hashCodes; otherwise lookups fail to inspect the bucket where the matching key lives."
  ),
  cq(
    "q-code-m2-13",
    2,
    "SQL Joins",
    "National Campus OA",
    "Medium",
    "Table A has 4 rows and Table B has 5 rows. What is the maximum number of rows a `CROSS JOIN` (`A CROSS JOIN B`) returns?",
    ["5", "9", "20", "Depends on foreign keys"],
    2,
    "CROSS JOIN computes the Cartesian product: 4 * 5 = 20 rows."
  ),
  cq(
    "q-code-m2-14",
    2,
    "Networking",
    "National Campus OA",
    "Medium",
    "Which protocol translates a domain name like `www.roleloop.in` into its IP address?",
    ["ARP", "DNS", "ICMP", "DHCP"],
    1,
    "DNS (Domain Name System) resolves human-readable hostnames to IPv4/IPv6 addresses."
  ),
  cq(
    "q-code-m2-15",
    2,
    "Loop Complexity",
    "National Campus OA",
    "Medium",
    "What is the time complexity of the loop `for (int i = 1; i < n; i *= 2)`?",
    ["O(1)", "O(log n)", "O(sqrt(n))", "O(n)"],
    1,
    "Doubling `i` on every iteration takes log2(n) steps to reach n, giving O(log n) complexity."
  ),

  // ================= MOCK 3: Enterprise IT & INFYTQ PATTERN QUALIFIER (15 CODING / CS) =================
  cq(
    "q-code-m3-01",
    3,
    "Python Scope & Default Args",
    "Enterprise IT",
    "Hard",
    "What does this Python snippet print?",
    ["[1] [2]", "[1, 2] [1, 2]", "[2] [2]", "TypeError"],
    1,
    "Default mutable arguments (`arr=[]`) are created ONCE when `def add()` runs, so subsequent calls reuse the same list. Python evaluates both `add(1)` and `add(2)` before calling `print()`, so both returned references point to the same mutated list object `[1, 2]`.",
    `def add(x, arr=[]):\n  arr.append(x)\n  return arr\n\nprint(add(1), add(2))`
  ),
  cq(
    "q-code-m3-02",
    3,
    "Java Inheritance",
    "Enterprise IT",
    "Medium",
    "What is printed when this Java code runs?",
    ["Parent", "Child", "Parent Child", "Compilation Error"],
    1,
    "Runtime method dispatch calls the overridden `show()` method of the actual object (`new Child()`).",
    `class Parent { void show() { System.out.println("Parent"); } }\nclass Child extends Parent { void show() { System.out.println("Child"); } }\nParent p = new Child();\np.show();`
  ),
  cq(
    "q-code-m3-03",
    3,
    "Database Normalization",
    "Enterprise IT",
    "Medium",
    "A table is in 2NF and has NO transitive dependencies (non-key attributes depend ONLY on the candidate key). Which normal form is satisfied?",
    ["1NF only", "3NF", "4NF", "Unnormalized"],
    1,
    "3NF requires 2NF plus elimination of all transitive dependencies between non-prime attributes."
  ),
  cq(
    "q-code-m3-04",
    3,
    "Dynamic Programming",
    "Enterprise IT",
    "Hard",
    "You solve 0/1 Knapsack with N items and capacity W using a 2D DP table. What are the time and space complexities?",
    ["O(N + W) time, O(1) space", "O(N * W) time, O(N * W) space", "O(2^N) time, O(W) space", "O(N log W) time, O(N) space"],
    1,
    "The classic 2D table has dimensions (N+1) x (W+1), computing each state in O(1), yielding O(N * W) time and space."
  ),
  cq(
    "q-code-m3-05",
    3,
    "Linked List Cycle",
    "Enterprise IT",
    "Medium",
    "Floyd's Cycle Detection (Tortoise and Hare) detects a cycle in a singly linked list using:",
    [
      "O(n) time and O(n) hash-set space",
      "O(n) time and O(1) extra space",
      "O(n^2) time and O(1) space",
      "O(log n) time and O(log n) space"
    ],
    1,
    "Moving fast pointer by 2 and slow pointer by 1 guarantees they meet in O(n) steps using only two pointers (O(1) space)."
  ),
  cq(
    "q-code-m3-06",
    3,
    "SQL NULL Trap",
    "Enterprise IT",
    "Hard",
    "Table `Orders` has 5 rows where 2 rows have `coupon = NULL` and 3 have `coupon = 'SAVE10'`. How many rows does `SELECT COUNT(coupon) FROM Orders;` return?",
    ["0", "2", "3", "5"],
    2,
    "`COUNT(*)` counts all 5 rows, whereas `COUNT(column)` ignores NULL values and returns 3."
  ),
  cq(
    "q-code-m3-07",
    3,
    "Recursion Complexity",
    "Enterprise IT",
    "Medium",
    "What is the time complexity of naive recursive Fibonacci `fib(n) = fib(n-1) + fib(n-2)` without memoization?",
    ["O(n)", "O(n log n)", "O(2^n)", "O(n^2)"],
    2,
    "Each call branches into two overlapping subproblems, forming an exponential recursion tree of roughly O(2^n) calls."
  ),
  cq(
    "q-code-m3-08",
    3,
    "Java Interfaces",
    "Enterprise IT",
    "Medium",
    "Which statement about `abstract class` vs `interface` in Java 8+ is TRUE?",
    [
      "A class can extend multiple abstract classes simultaneously",
      "An interface can only hold private constructors",
      "A class can implement multiple interfaces, while extending at most one class",
      "Abstract classes cannot have concrete implemented methods"
    ],
    2,
    "Java supports single class inheritance (`extends` one class) and multiple interface implementation (`implements A, B`)."
  ),
  cq(
    "q-code-m3-09",
    3,
    "Heap Operations",
    "Enterprise IT",
    "Hard",
    "What is the time complexity to find the Kth largest element in an unsorted array of N numbers using a Min-Heap of size K?",
    ["O(N log K)", "O(N * K)", "O(K log N)", "O(N^2)"],
    0,
    "Maintain a Min-Heap of size K: each of the N pushes/pops takes O(log K), totaling O(N log K) time."
  ),
  cq(
    "q-code-m3-10",
    3,
    "Sliding Window",
    "Enterprise IT",
    "Medium",
    "Which algorithmic technique finds the longest substring without repeating characters in O(n) time?",
    [
      "Two Pointers / Variable Sliding Window with a HashMap",
      "3-nested brute force loops",
      "Dijkstra's Shortest Path",
      "Bubble Sort"
    ],
    0,
    "Expand the right pointer while moving the left pointer past any repeated character seen in a map/set in O(n) total moves."
  ),
  cq(
    "q-code-m3-11",
    3,
    "OS Processes vs Threads",
    "Enterprise IT",
    "Medium",
    "Which memory segment is SHARED among threads belonging to the SAME process?",
    [
      "CPU Registers",
      "Thread Call Stack",
      "Heap Memory & Global Variables",
      "Program Counter (PC)"
    ],
    2,
    "Threads share the process's Heap, Code, and Global data, while each thread maintains its own Stack, Registers, and PC."
  ),
  cq(
    "q-code-m3-12",
    3,
    "C Array & Pointer Arithmetic",
    "Enterprise IT",
    "Hard",
    "What does this C code output?",
    ["10", "20", "30", "40"],
    2,
    "`p` starts at index 0 (`10`). `p + 2` advances by `2 * sizeof(int)` to index 2, so `*(p + 2)` is `30`.",
    `int arr[] = {10, 20, 30, 40};\nint *p = arr;\nprintf("%d", *(p + 2));`
  ),
  cq(
    "q-code-m3-13",
    3,
    "TCP vs UDP",
    "Enterprise IT",
    "Medium",
    "Why is UDP preferred over TCP for live video conferencing and online multiplayer games?",
    [
      "UDP guarantees 100% packet delivery in order",
      "UDP avoids connection handshake & retransmission delays, keeping latency low",
      "UDP encrypts traffic automatically",
      "UDP uses 6-way handshakes"
    ],
    1,
    "Live streams prefer dropping a stale frame rather than stalling the entire stream waiting on TCP retransmissions."
  ),
  cq(
    "q-code-m3-14",
    3,
    "SQL Window Function",
    "Enterprise IT",
    "Hard",
    "Suppose salaries are [90, 90, 80]. What ranks do `DENSE_RANK() OVER (ORDER BY salary DESC)` assign?",
    ["1, 2, 3", "1, 1, 2", "1, 1, 3", "2, 2, 3"],
    1,
    "`RANK()` produces 1, 1, 3 (leaving a gap), whereas `DENSE_RANK()` produces consecutive ranks 1, 1, 2."
  ),
  cq(
    "q-code-m3-15",
    3,
    "Exception Handling",
    "Enterprise IT",
    "Medium",
    "What does this Java `try-catch-finally` snippet print?",
    ["Try", "Try Finally", "Try Catch Finally", "Compilation Error"],
    1,
    "When `try` returns normally without throwing, `catch` is skipped and `finally` still executes before the method returns.",
    `try { System.out.print("Try "); return; }\ncatch (Exception e) { System.out.print("Catch "); }\nfinally { System.out.print("Finally"); }`
  ),

  // ================= MOCK 4: Graduate Tech OA PATTERN QUALIFIER (15 CODING / CS) =================
  cq(
    "q-code-m4-01",
    4,
    "Bitwise XOR Swap",
    "Graduate Tech OA",
    "Medium",
    "What are `x` and `y` after this pseudo-code finishes?",
    ["x=7, y=12", "x=12, y=7", "x=0, y=5", "x=19, y=12"],
    1,
    "Standard XOR swap without a temporary variable swaps `x` (7) and `y` (12) -> x=12, y=7.",
    `x = 7; y = 12;\nx = x ^ y;\ny = x ^ y;\nx = x ^ y;`
  ),
  cq(
    "q-code-m4-02",
    4,
    "C Loop Trap",
    "Graduate Tech OA",
    "Hard",
    "What does this C code print?",
    ["0 1 2 3 4", "0 1 2 3", "5", "Infinite loop"],
    2,
    "The semicolon `;` immediately after `for (...)` makes the loop body empty! `i` reaches 5, loop ends, and `printf` prints 5 once.",
    `int i;\nfor (i = 0; i < 5; i++);\nprintf("%d", i);`
  ),
  cq(
    "q-code-m4-03",
    4,
    "Postfix Evaluation",
    "Graduate Tech OA",
    "Medium",
    "Evaluate the postfix (Reverse Polish) expression: `5 3 + 2 * 4 -`",
    ["8", "12", "14", "16"],
    1,
    "Push 5, 3 -> `+` gives 8. Push 2 -> `*` gives 16. Push 4 -> `-` gives 16 - 4 = 12."
  ),
  cq(
    "q-code-m4-04",
    4,
    "Java Integer Cache",
    "Graduate Tech OA",
    "Hard",
    "What is the output of comparing boxed `Integer` objects in Java?",
    ["true true", "true false", "false true", "false false"],
    1,
    "Java caches boxed `Integer` values in [-128, 127], so `a == b` (100) is true, while `c == d` (200) compares two distinct objects -> false.",
    `Integer a = 100, b = 100;\nInteger c = 200, d = 200;\nSystem.out.println((a == b) + " " + (c == d));`
  ),
  cq(
    "q-code-m4-05",
    4,
    "Python List Comprehension",
    "Graduate Tech OA",
    "Medium",
    "What does this Python line output?",
    ["[1, 3, 5]", "[0, 4, 16]", "[1, 9, 25]", "[4, 16]"],
    2,
    "It filters odd numbers in range(6) (i.e. 1, 3, 5) and squares each: [1, 9, 25].",
    `print([x * x for x in range(6) if x % 2 == 1])`
  ),
  cq(
    "q-code-m4-06",
    4,
    "Sorting Pass",
    "Graduate Tech OA",
    "Medium",
    "How does Selection Sort behave in the best case (when the input array is ALREADY sorted)?",
    ["O(n)", "O(n log n)", "O(n^2)", "O(log n)"],
    2,
    "Standard Selection Sort still scans the entire unsorted suffix for the minimum on every pass, so best/worst/average are all O(n^2)."
  ),
  cq(
    "q-code-m4-07",
    4,
    "SQL Execution Order",
    "Graduate Tech OA",
    "Hard",
    "In what logical order does a SQL engine execute query clauses?",
    [
      "SELECT -> FROM -> WHERE -> GROUP BY -> ORDER BY",
      "FROM -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY",
      "WHERE -> FROM -> SELECT -> GROUP BY -> HAVING",
      "FROM -> SELECT -> WHERE -> ORDER BY -> GROUP BY"
    ],
    1,
    "SQL resolves source tables (FROM), filters rows (WHERE), groups (GROUP BY/HAVING), projects columns (SELECT), then sorts (ORDER BY)."
  ),
  cq(
    "q-code-m4-08",
    4,
    "DBMS Keys",
    "Graduate Tech OA",
    "Medium",
    "What is the defining rule of a Foreign Key in a relational database?",
    [
      "It must always be NULL",
      "It references a Primary/Unique Key in another table to enforce referential integrity",
      "It encrypts the row automatically",
      "A table can have at most one Foreign Key"
    ],
    1,
    "A Foreign Key enforces referential integrity by ensuring its non-null values exist in the referenced parent table's candidate key."
  ),
  cq(
    "q-code-m4-09",
    4,
    "OOPS Constructor Rules",
    "Graduate Tech OA",
    "Medium",
    "Which statement about Constructors in Java/C++ is TRUE?",
    [
      "Constructors must explicitly return `void`",
      "Constructors share the exact class name and cannot be declared `abstract` in Java",
      "A class cannot have more than one constructor",
      "Subclasses automatically inherit private constructors directly"
    ],
    1,
    "Constructors have no return type (not even `void`), share the class name, can be overloaded, and cannot be `abstract`."
  ),
  cq(
    "q-code-m4-10",
    4,
    "Hashing Collisions",
    "Graduate Tech OA",
    "Medium",
    "What is Separate Chaining in Hash Tables?",
    [
      "Resizing the array after every insertion",
      "Storing colliding keys in a linked list / bucket at the same hash index",
      "Probing linearly to index + 1",
      "Sorting keys before hashing"
    ],
    1,
    "Separate chaining attaches a bucket list (or tree for large buckets in Java 8+) at each hash slot to hold colliding entries."
  ),
  cq(
    "q-code-m4-11",
    4,
    "OS CPU Scheduling",
    "Graduate Tech OA",
    "Medium",
    "Which scheduling algorithm gives every ready process a fixed time slice (quantum) in circular order, ideal for time-sharing systems?",
    [
      "First-Come First-Served (FCFS)",
      "Shortest Job First (SJF)",
      "Round Robin (RR)",
      "Priority Non-Preemptive"
    ],
    2,
    "Round Robin prevents starvation and guarantees bounded response times by rotating a fixed quantum across ready processes."
  ),
  cq(
    "q-code-m4-12",
    4,
    "Binary Trees",
    "Graduate Tech OA",
    "Medium",
    "What is the maximum number of nodes in a binary tree of height `h` (where a single root node has height 1)?",
    ["2^h - 1", "2^(h-1)", "2h", "2^(h+1)"],
    0,
    "Levels 1..h hold 1 + 2 + 4 + ... + 2^(h-1) = 2^h - 1 total nodes."
  ),
  cq(
    "q-code-m4-13",
    4,
    "Networking Layers",
    "Graduate Tech OA",
    "Medium",
    "At which OSI model layer do IP routers forward packets between networks?",
    ["Layer 2 (Data Link)", "Layer 3 (Network)", "Layer 4 (Transport)", "Layer 7 (Application)"],
    1,
    "Switches operate at Layer 2 (MAC addresses); Routers inspect IP headers and route packets at Layer 3 (Network)."
  ),
  cq(
    "q-code-m4-14",
    4,
    "Space Complexity",
    "Graduate Tech OA",
    "Medium",
    "If you reverse an array of size n using two pointers (`left++`, `right--`) swapping elements in-place, what is the auxiliary space complexity?",
    ["O(1)", "O(log n)", "O(n)", "O(n^2)"],
    0,
    "Swapping elements inside the original array uses only fixed index variables and one temp variable: O(1) auxiliary space."
  ),
  cq(
    "q-code-m4-15",
    4,
    "Security Basics",
    "Graduate Tech OA",
    "Medium",
    "How do parameterized SQL queries (Prepared Statements) stop SQL Injection?",
    [
      "By compressing the network packet",
      "By sending SQL syntax and user data separately so user input is never parsed as SQL commands",
      "By hiding database column names in CSS",
      "By replacing `SELECT` with `FIND`"
    ],
    1,
    "Prepared statements bind input strictly as literal values, preventing quotes like `' OR '1'='1` from altering query structure."
  ),

  // ================= MOCK 5: Consulting Tech COGNITIVE & TECH QUALIFIER (15 CODING / CS) =================
  cq(
    "q-code-m5-01",
    5,
    "Consulting Tech Pseudo-Code",
    "Consulting Tech",
    "Medium",
    "What is the output of this pseudo-code?",
    ["1", "2", "0", "3"],
    0,
    "With explicit parentheses, `((1 ^ 1) & 1)` evaluates to `0 & 1 = 0` on both sides (without them, `+` binds tighter than `&` in C/Java/JS/Python). So `a = 0 + 0 = 0`, and `p = 0 + 1 = 1`.",
    `Integer a, p\na = ((1 ^ 1) & 1) + ((1 ^ 1) & 1)\np = a + 1\nPrint p`
  ),
  cq(
    "q-code-m5-02",
    5,
    "Consulting Tech Loop & Modulo",
    "Consulting Tech",
    "Medium",
    "How many times does the loop print `Hi`?",
    ["3", "4", "5", "6"],
    0,
    "The loop runs for n = 1..6 and prints `Hi` when n is even (n = 2, 4, 6) -> 3 times.",
    `Integer n = 1\nWhile (n <= 6)\n  If (n % 2 == 0)\n    Print "Hi"\n  End If\n  n = n + 1\nEnd While`
  ),
  cq(
    "q-code-m5-03",
    5,
    "Pure OOP Knowledge",
    "Consulting Tech",
    "Medium",
    "Which of these is considered a pure object-oriented language because even integers and booleans are true objects (no primitive types)?",
    ["C++", "Java", "Smalltalk", "C"],
    2,
    "Smalltalk treats everything—including numbers, booleans, and classes—as objects, unlike C++ or Java which have primitives."
  ),
  cq(
    "q-code-m5-04",
    5,
    "Two Pointers Pattern",
    "Consulting Tech",
    "Medium",
    "What is the best time complexity to check if a sorted array of N integers contains two numbers summing to target T?",
    ["O(N^2)", "O(N log N)", "O(N)", "O(log N)"],
    2,
    "With a sorted array, Two Pointers (`left=0`, `right=N-1`) adjust inward in a single O(N) scan with O(1) space."
  ),
  cq(
    "q-code-m5-05",
    5,
    "Python Dictionaries",
    "Consulting Tech",
    "Medium",
    "What is printed by this Python code?",
    ["0", "1", "KeyError", "None"],
    1,
    "`counts.get('b', 0)` safely returns 0 when 'b' is missing instead of raising KeyError, then `+ 1` prints 1.",
    `counts = {'a': 3}\nprint(counts.get('b', 0) + 1)`
  ),
  cq(
    "q-code-m5-06",
    5,
    "Queue & Stack",
    "Consulting Tech",
    "Hard",
    "What is the minimum number of stacks needed to implement a FIFO Queue with amortized O(1) enqueue & dequeue?",
    ["1", "2", "3", "4"],
    1,
    "Use an `inStack` for push and lazily pour into `outStack` when `outStack` is empty; each element moves at most once (amortized O(1))."
  ),
  cq(
    "q-code-m5-07",
    5,
    "SQL Self Join / Duplicates",
    "Consulting Tech",
    "Hard",
    "Which SQL query finds all duplicate emails in table `Users(id, email)`?",
    [
      "SELECT DISTINCT email FROM Users;",
      "SELECT email FROM Users GROUP BY email HAVING COUNT(email) > 1;",
      "SELECT email FROM Users WHERE COUNT(email) > 1;",
      "SELECT email FROM Users ORDER BY email;"
    ],
    1,
    "GROUP BY email collapses identical addresses and HAVING COUNT(email) > 1 filters only duplicates."
  ),
  cq(
    "q-code-m5-08",
    5,
    "HTTP Status & Rate Limit",
    "Consulting Tech",
    "Medium",
    "If a student is NOT logged in (`401`) vs logged in as a free user hitting a Pro-only endpoint (`402`/`403`), which status means 'Authenticated, but lacks permission'?",
    ["400", "401", "403", "404"],
    2,
    "401 Unauthorized means unauthenticated (who are you?); 403 Forbidden means identity is known but permission is denied."
  ),
  cq(
    "q-code-m5-09",
    5,
    "JavaScript Coercion",
    "Consulting Tech",
    "Medium",
    "What does `console.log(1 + '2' + 3)` print in JavaScript?",
    ["6", "123", "33", "NaN"],
    1,
    "Evaluated left to right: `1 + '2'` coerces to string `'12'`, and `'12' + 3` becomes `'123'`."
  ),
  cq(
    "q-code-m5-10",
    5,
    "DBMS Indexes",
    "Consulting Tech",
    "Medium",
    "What is the main trade-off of adding 6 extra B-Tree indexes onto a heavily written `Orders` table?",
    [
      "SELECT queries slow down",
      "INSERT / UPDATE / DELETE writes slow down and storage increases because every index must stay updated",
      "Foreign keys stop working",
      "Primary keys are deleted"
    ],
    1,
    "Indexes speed up SELECT lookups, but every INSERT/UPDATE/DELETE has to update all index B-Trees as well."
  ),
  cq(
    "q-code-m5-11",
    5,
    "Bitwise Check",
    "Consulting Tech",
    "Medium",
    "In binary/integer arithmetic, what is the decimal value of `(12 | 5) ^ 3`?",
    ["10", "12", "13", "14"],
    3,
    "12 is 1100 and 5 is 0101 -> `12 | 5` = 1101 (13). Then `13 ^ 3` = `1101 ^ 0011` = 1110 = 14.",
    `Integer x = (12 | 5) ^ 3`
  ),
  cq(
    "q-code-m5-12",
    5,
    "Cloud & Load Balancing",
    "Consulting Tech",
    "Medium",
    "Why must web API servers be 'stateless' (storing sessions in Redis/DB or signed cookies instead of local server RAM) behind a Load Balancer?",
    [
      "Because HTTPS forbids server RAM",
      "So any server instance can handle any user's next request seamlessly during scaling or server restarts",
      "To increase DNS lookup time",
      "So SQL tables do not need Primary Keys"
    ],
    1,
    "If Server A stores login state in RAM, a request routed to Server B fails; externalizing state makes horizontal scaling safe."
  ),
  cq(
    "q-code-m5-13",
    5,
    "Git Collaboration",
    "Consulting Tech",
    "Medium",
    "Which Git command fetches remote commits and replays your local feature commits cleanly on top of the latest `main`?",
    ["git reset --hard", "git pull --rebase origin main", "git stash drop", "git tag -f"],
    1,
    "`git pull --rebase` fetches upstream updates and replays your local commits linearly without extra merge commits."
  ),
  cq(
    "q-code-m5-14",
    5,
    "Recursion Depth",
    "Consulting Tech",
    "Medium",
    "What error occurs if a recursive function lacks a reachable base case?",
    ["NullPointerException", "StackOverflowError / RecursionError", "DivideByZero", "SyntaxError"],
    1,
    "Infinite stack frames exhaust the fixed call stack memory limit, crashing with StackOverflowError (Java/C++) or RecursionError (Python)."
  ),
  cq(
    "q-code-m5-15",
    5,
    "Testing Pyramid",
    "Consulting Tech",
    "Medium",
    "Which automated test checks how a single pure function (like `calculateDiscount(price, coupon)`) behaves across valid and boundary inputs in milliseconds?",
    ["End-to-End Browser Test", "Unit Test", "Manual Exploratory Test", "Load / Stress Test"],
    1,
    "Unit tests isolate individual functions or modules with fast, deterministic assertions."
  ),
];
