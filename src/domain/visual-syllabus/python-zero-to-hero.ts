import type { AlgoVisualLesson, VisualModule } from "./types";

function pLesson(
  id: string,
  moduleNumber: number,
  title: string,
  visualMode: AlgoVisualLesson["visualMode"],
  steps: AlgoVisualLesson["steps"],
  pythonRunnable: string
): AlgoVisualLesson {
  return {
    kind: "algo",
    id,
    moduleNumber,
    title,
    visualMode,
    pythonRunnable,
    steps,
  };
}

export const PYTHON_FOUNDATION_MODULES: VisualModule<AlgoVisualLesson>[] = [
  {
    moduleNumber: 1,
    title: "01. Python Basics (Zero to Hero)",
    lessons: [
      pLesson(
        "py-01-variables-fstrings",
        1,
        "What is Python? First Program & Variables",
        "hash_buckets",
        [
          {
            tag: "CONCEPT",
            title: "1. What Is Python? Clean Code With Zero Boilerplate",
            explanation:
              "Python is a beginner-friendly, interpreted language powering AI, data science, and web backends. You don't write type declarations or semicolons—just pick a clear variable name like `price = 249` or `city = 'Bengaluru'` and run it line by line.",
            notice: "Python reads like plain English and detects each variable's type automatically at runtime.",
            readoutLabel: "Python Labels",
            readoutValue: "name = 'Priya' | solved = 5 | active = True",
            javaCode: `String name = "Priya";
int solved = 5;`,
            javaActiveLines: [1, 2],
            pythonCode: `name = "Priya"
solved = 5
rating = 4.9
active = True
print(f"{name} solved {solved} labs (rating {rating})")`,
            pythonActiveLines: [1, 2, 5],
            buckets: [
              { key: "name (str)", val: '"Priya"', highlight: true },
              { key: "solved (int)", val: "5" },
              { key: "rating (float)", val: "4.9" },
              { key: "active (bool)", val: "True" },
            ],
          },
          {
            tag: "FILL",
            title: "2. Format Readable Text Easily with `f\"...\"`",
            explanation:
              "Put an `f` right before the quotes and drop any variable inside `{curly braces}`. It reads cleanly and never fails when mixing text with numbers.",
            readoutLabel: "Formatted Output",
            readoutValue: 'f"Total: ₹{price * qty}" -> "Total: ₹998"',
            javaCode: `System.out.println("Total: ₹" + (499 * 2));`,
            javaActiveLines: [1],
            pythonCode: `item = "Mouse"
price = 499
qty = 2
print(f"{qty}x {item} = ₹{price * qty}")`,
            pythonActiveLines: [4],
            buckets: [
              { key: "item", val: '"Mouse"' },
              { key: "f-string output", val: '"2x Mouse = ₹998" ✓', highlight: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "3. Indentation (4 Spaces) Shows What Lives Inside a Block",
            explanation:
              "Python uses indentation spaces instead of `{ }` braces. Every line inside an `if` check or loop must line up cleanly with the exact same spacing.",
            readoutLabel: "Spacing Rule",
            readoutValue: "Consistent 4-space indent -> Clean execution",
            javaCode: `if (5 > 2) { System.out.println("Yes"); }`,
            javaActiveLines: [1],
            pythonCode: `ready = True
if ready:
    print("Inside the block (4 spaces)")
print("Always runs (0 spaces)")`,
            pythonActiveLines: [2, 3],
            buckets: [
              { key: "4 spaces inside if", val: "Runs only when True", highlight: true },
              { key: "0 spaces outside", val: "Runs every time" },
            ],
          },
        ],
        `name = "Priya"\nprint(f"{name} solved 5 labs cleanly!")`
      ),
      pLesson(
        "py-02-conditions-loops",
        1,
        "Decisions (if/elif) & Loops (for/while)",
        "array_pointers",
        [
          {
            tag: "CONCEPT",
            title: "1. Clear Decisions with `if / elif / else`",
            explanation:
              "Python writes `else if` as `elif` and uses plain English words `and`, `or`, `not`—making business rules read just like normal sentences.",
            readoutLabel: "Plain English Logic",
            readoutValue: "if total >= 500 and in_stock -> Ship Now",
            javaCode: `if (total >= 500 && inStock) System.out.println("Ship");`,
            javaActiveLines: [1],
            pythonCode: `total = 650
in_stock = True
if total >= 500 and in_stock:
    print("Free express delivery unlocked!")
elif in_stock:
    print("Standard ₹50 shipping")
else:
    print("Currently out of stock")`,
            pythonActiveLines: [3, 4],
            nodes: [
              { id: "chk", label: "total>=500?", state: "active", badge: "CHECK" },
              { id: "stk", label: "and in_stock?", state: "active" },
              { id: "ok", label: "Free Ship ✓", state: "match", badge: "TRUE" },
            ],
          },
          {
            tag: "GROW",
            title: "2. Walk Lists Cleanly with `for item in items`",
            explanation:
              "Python's `for` loop steps straight over every item in a list—or pair it with `enumerate(items)` whenever you want both position `idx` and value together.",
            readoutLabel: "Stepping With Index",
            readoutValue: "enumerate(['SQL', 'Py']) -> (0,'SQL'), (1,'Py')",
            javaCode: `for (int i = 0; i < arr.length; i++) {}`,
            javaActiveLines: [1],
            pythonCode: `tracks = ["SQL", "Python", "Java"]
for idx, title in enumerate(tracks, start=1):
    print(f"Step {idx}: {title}")`,
            pythonActiveLines: [2, 3],
            cells: [
              { idx: 0, val: "SQL", state: "match" },
              { idx: 1, val: "Python", state: "active", pointer: "idx=2" },
              { idx: 2, val: "Java", state: "default" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "3. Watch `range(start, stop)`—Stop Is Never Included",
            explanation:
              "`range(1, 5)` counts `1, 2, 3, 4` and stops right BEFORE `5`. Keeping that half-open rule in mind prevents off-by-one surprises everywhere.",
            readoutLabel: "Range Bounds",
            readoutValue: "list(range(1, 5)) == [1, 2, 3, 4]",
            javaCode: `for (int i = 1; i < 5; i++) {}`,
            javaActiveLines: [1],
            pythonCode: `print(list(range(1, 5)))  # [1, 2, 3, 4]`,
            pythonActiveLines: [1],
            cells: [
              { idx: 1, val: 1, state: "match" },
              { idx: 2, val: 2, state: "match" },
              { idx: 3, val: 3, state: "match" },
              { idx: 4, val: 4, state: "match" },
              { idx: 5, val: 5, state: "dim", pointer: "stop" },
            ],
          },
        ],
        `for idx, t in enumerate(["SQL", "Python"], 1):\n    print(idx, t)`
      ),
    ],
  },
  {
    moduleNumber: 2,
    title: "02. Lists, Dicts & Comprehensions",
    lessons: [
      pLesson(
        "py-03-lists-slicing",
        2,
        "Lists, Indexing & Slicing (`items[1:4]`)",
        "array_pointers",
        [
          {
            tag: "CONCEPT",
            title: "1. Grab Any Portion with `[start : stop]` Slicing",
            explanation:
              "Lists hold ordered items you can grow (`.append()`) or slice cleanly without writing any manual loops. Negative index `-1` reads right from the end!",
            readoutLabel: "Slice Window",
            readoutValue: "nums[1:3] = [20, 30] | nums[-1] = 40",
            javaCode: `Arrays.copyOfRange(nums, 1, 3);`,
            javaActiveLines: [1],
            pythonCode: `nums = [10, 20, 30, 40]
middle = nums[1:3]   # [20, 30]
last = nums[-1]      # 40
print("middle:", middle, "last:", last)`,
            pythonActiveLines: [2, 3, 4],
            cells: [
              { idx: 0, val: 10, state: "dim" },
              { idx: 1, val: 20, state: "match", pointer: "1:" },
              { idx: 2, val: 30, state: "match" },
              { idx: 3, val: 40, state: "active", pointer: "-1" },
            ],
          },
          {
            tag: "FILL",
            title: "2. Transform or Filter Lists in One Clean Line",
            explanation:
              "List comprehensions let you transform every element (`[x * 2 for x in nums if x > 10]`) clearly in a single readable expression.",
            readoutLabel: "Comprehension",
            readoutValue: "[p for p in prices if p > 0] skips zero items",
            javaCode: `list.stream().filter(x -> x > 0).toList();`,
            javaActiveLines: [1],
            pythonCode: `prices = [249, 0, 799, 180]
in_stock = [p for p in prices if p > 0]
print("In stock:", in_stock)`,
            pythonActiveLines: [2, 3],
            bars: [
              { label: "Raw (4)", value: 4, unitLabel: "4 items", accent: "yellow" },
              { label: "Filtered (3)", value: 3, unitLabel: "3 active ✓", accent: "acid" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "3. Copy Lists Before Editing Inside Functions",
            explanation:
              "`b = a` only makes a second sticky label on the SAME list. Change `b` and `a` changes too! Use `b = a.copy()` whenever you want a fresh independent copy.",
            readoutLabel: "Safe Copy",
            readoutValue: "b = a.copy() avoids mutating original a",
            javaCode: `List<Integer> copy = new ArrayList<>(orig);`,
            javaActiveLines: [1],
            pythonCode: `a = [1, 2]
b = a.copy()
b.append(3)
print("a:", a, "b:", b)`,
            pythonActiveLines: [2, 3, 4],
            buckets: [
              { key: "a (kept clean)", val: "[1, 2]", highlight: true },
              { key: "b = a.copy()", val: "[1, 2, 3]", highlight: true },
            ],
          },
        ],
        `nums = [10, 20, 30, 40]\nprint("slice:", nums[1:3], "last:", nums[-1])`
      ),
      pLesson(
        "py-04-dicts-sets",
        2,
        "Dictionaries & Sets (Fast Lookups)",
        "hash_buckets",
        [
          {
            tag: "CONCEPT",
            title: "1. Dictionaries Map Keys Directly to Values",
            explanation:
              "A Python `dict` stores key-value pairs (like a user ID -> full name). Even with 1 million users, looking up one key finishes almost instantly.",
            readoutLabel: "Instant Dict Access",
            readoutValue: 'user.get("role", "guest") never crashes',
            javaCode: `map.getOrDefault("role", "guest");`,
            javaActiveLines: [1],
            pythonCode: `user = {"name": "Aarav", "role": "backend"}
print(user["name"], user.get("city", "Remote"))`,
            pythonActiveLines: [1, 2],
            buckets: [
              { key: '"name"', val: '"Aarav"', highlight: true },
              { key: '"role"', val: '"backend"', highlight: true },
              { key: '.get("city", "Remote")', val: 'Safe default ✓' },
            ],
          },
          {
            tag: "FILL",
            title: "2. Count Frequencies cleanly with `.get(k, 0) + 1`",
            explanation:
              "Counting words, tags, or error codes in log files takes just two lines in Python—each seen word bumps its bucket counter immediately.",
            readoutLabel: "Word Counter",
            readoutValue: 'counts = {"bug": 2, "fix": 1}',
            javaCode: `counts.put(w, counts.getOrDefault(w, 0) + 1);`,
            javaActiveLines: [1],
            pythonCode: `events = ["bug", "fix", "bug"]
counts = {}
for ev in events:
    counts[ev] = counts.get(ev, 0) + 1
print(counts)`,
            pythonActiveLines: [3, 4],
            buckets: [
              { key: '"bug"', val: "count = 2", highlight: true },
              { key: '"fix"', val: "count = 1" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "3. Sets Automatically Remove Duplicate Values",
            explanation:
              "Wrap any list in `set(items)` to drop duplicates immediately and get fast `x in seen` membership checks (`O(1)`).",
            readoutLabel: "Unique Values",
            readoutValue: "set([1, 2, 2, 3]) -> {1, 2, 3}",
            javaCode: `Set<Integer> seen = new HashSet<>(list);`,
            javaActiveLines: [1],
            pythonCode: `tags = ["sql", "python", "sql"]
unique_tags = sorted(set(tags))
print(unique_tags)`,
            pythonActiveLines: [2, 3],
            buckets: [
              { key: "Input list", val: '["sql", "python", "sql"]' },
              { key: "Sorted unique list", val: '["python", "sql"] ✓', highlight: true },
            ],
          },
        ],
        `events = ["bug", "fix", "bug"]\nc = {}\nfor e in events: c[e] = c.get(e, 0) + 1\nprint(c)`
      ),
    ],
  },
  {
    moduleNumber: 3,
    title: "03. Clean Functions, OOP & Errors",
    lessons: [
      pLesson(
        "py-05-functions-errors",
        3,
        "Functions, Defaults & `try / except`",
        "linked_nodes",
        [
          {
            tag: "CONCEPT",
            title: "1. Write Functions Once, Reuse Them Everywhere",
            explanation:
              "Define inputs cleanly inside `def calc_total(price, tax_pct=18):`—optional parameters get helpful default values whenever the caller omits them.",
            readoutLabel: "Default Parameters",
            readoutValue: "calc_total(100) uses tax_pct=18 -> 118.0",
            javaCode: `static double calcTotal(double p, double taxPct) { return p * (1 + taxPct / 100.0); }`,
            javaActiveLines: [1],
            pythonCode: `def calc_total(price, tax_pct=18):
    return round(price * (1 + tax_pct / 100), 2)

print("Standard tax:", calc_total(100))
print("Zero tax:", calc_total(100, tax_pct=0))`,
            pythonActiveLines: [1, 2, 4],
            nodes: [
              { id: "in", label: "price=100", state: "active" },
              { id: "def", label: "tax_pct=18 (default)", state: "active" },
              { id: "ret", label: "118.0 ✓", state: "match", badge: "RETURN" },
            ],
          },
          {
            tag: "FILL",
            title: "2. Catch Failures Safely with `try / except`",
            explanation:
              "Instead of letting invalid user text crash your whole program, `try / except ValueError` handles the problem cleanly and returns helpful feedback.",
            readoutLabel: "Safe Parse",
            readoutValue: 'int("abc") caught cleanly -> friendly fallback',
            javaCode: `try { Integer.parseInt("abc"); } catch (Exception e) {}`,
            javaActiveLines: [1],
            pythonCode: `def parse_qty(raw):
    try:
        return max(1, int(raw))
    except ValueError:
        return 1  # friendly default

print(parse_qty("4"), parse_qty("bad-text"))`,
            pythonActiveLines: [2, 4, 5],
            buckets: [
              { key: 'parse_qty("4")', val: "4 ✓", highlight: true },
              { key: 'parse_qty("bad-text")', val: "Caught -> 1 ✓", highlight: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "3. Never Use `[]` or `{}` as a Default Parameter!",
            explanation:
              "In Python, `def add(item, cart=[]):` reuses the SAME default list across every call! Use `cart=None` and create `if cart is None: cart = []` inside.",
            notice: "Classic Python interview & production bug—always default mutable args to None.",
            readoutLabel: "Safe Pattern",
            readoutValue: "def add(item, cart=None): cart = [] if None",
            javaCode: `// Pass new List per call cleanly`,
            javaActiveLines: [1],
            pythonCode: `def add_item(item, cart=None):
    if cart is None:
        cart = []
    cart.append(item)
    return cart

print(add_item("Book"), add_item("Pen"))`,
            pythonActiveLines: [1, 2, 3],
            buckets: [
              { key: "Call 1: add_item('Book')", val: "['Book']", highlight: true },
              { key: "Call 2: add_item('Pen')", val: "['Pen'] (fresh list ✓)", highlight: true },
            ],
          },
        ],
        `def parse_qty(raw):\n    try: return max(1, int(raw))\n    except ValueError: return 1\nprint(parse_qty("4"), parse_qty("oops"))`
      ),
      pLesson(
        "py-06-classes-decorators-json",
        3,
        "Classes (`__init__`), Decorators & JSON APIs",
        "hash_buckets",
        [
          {
            tag: "CONCEPT",
            title: "1. Classes Bundle Data + Actions Together",
            explanation:
              "`__init__` sets up each new object cleanly with `self`. Every method you attach inside the class automatically sees that object's own data.",
            readoutLabel: "OOP Blueprint",
            readoutValue: "Wallet(500).spend(200) -> balance = 300",
            javaCode: `// Java equivalent class Wallet`,
            javaActiveLines: [1],
            pythonCode: `class Wallet:
    def __init__(self, balance):
        self.balance = balance
    def spend(self, amount):
        if amount <= self.balance:
            self.balance -= amount
        return self.balance

w = Wallet(500)
print("Left:", w.spend(200))`,
            pythonActiveLines: [2, 4, 9],
            buckets: [
              { key: "w = Wallet(500)", val: "Initial balance: 500" },
              { key: "w.spend(200)", val: "Balance: 300 ✓", highlight: true },
            ],
          },
          {
            tag: "FILL",
            title: "2. Convert Between Python Dicts & API JSON Easily",
            explanation:
              "Every web API speaks JSON text. `json.dumps()` turns Python dicts into text ready to send over HTTP, while `json.loads()` turns incoming text back into dicts.",
            readoutLabel: "JSON Conversion",
            readoutValue: 'json.loads(\'{"ok":true}\')["ok"] == True',
            javaCode: `// JSON string <-> object`,
            javaActiveLines: [1],
            pythonCode: `import json
payload = {"orderId": 101, "paid": True}
raw_json = json.dumps(payload)
parsed = json.loads(raw_json)
print("JSON:", raw_json, "| paid:", parsed["paid"])`,
            pythonActiveLines: [3, 4, 5],
            buckets: [
              { key: "json.dumps(dict)", val: "Dict -> JSON string", highlight: true },
              { key: "json.loads(str)", val: "JSON string -> Dict", highlight: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "3. Save Memory on Huge Files Using Generators (`yield`)",
            explanation:
              "Loading 1 million log lines into one giant list eats RAM fast. A generator with `yield` creates one line at a time lazily so memory stays tiny (`O(1)`).",
            readoutLabel: "RAM Usage",
            readoutValue: "List of 1M rows (~80 MB) vs Generator (~200 bytes)",
            javaCode: `// Stream lines lazily`,
            javaActiveLines: [1],
            pythonCode: `def count_up(n):
    for i in range(1, n + 1):
        yield i

for num in count_up(4):
    print("Yielded:", num)`,
            pythonActiveLines: [3, 5],
            bars: [
              { label: "Full List RAM", value: 100, unitLabel: "High RAM", accent: "coral" },
              { label: "Generator yield", value: 8, unitLabel: "Tiny RAM ✓", accent: "acid" },
            ],
          },
        ],
        `import json\np = {"ok": True, "score": 98}\nprint(json.dumps(p))`
      ),
    ],
  },
  {
    moduleNumber: 4,
    title: "04. Modules, Lambdas & Practical Automation",
    lessons: [
      pLesson(
        "py-07-lambda-sorted-map",
        4,
        "Lambdas & Custom Sorting (`sorted(..., key=)`)",
        "complexity_bars",
        [
          {
            tag: "CONCEPT",
            title: "1. Small One-Line Functions with `lambda`",
            explanation:
              "When sorting students by score or filtering prices once, you don't need a multi-line `def`. A short `lambda x: x['score']` tells Python which field to sort by cleanly.",
            readoutLabel: "Sort Rule",
            readoutValue: "key=lambda u: u['score'] sorts highest cleanly",
            javaCode: `students.sort((a, b) -> b.score - a.score);`,
            javaActiveLines: [1],
            pythonCode: `scores = [("Aarav", 88), ("Meera", 96), ("Kabir", 79)]
ranked = sorted(scores, key=lambda pair: pair[1], reverse=True)
print("Top student:", ranked[0])`,
            pythonActiveLines: [2, 3],
            bars: [
              { label: "Meera", value: 96, unitLabel: "96 (#1) ✓", accent: "acid" },
              { label: "Aarav", value: 88, unitLabel: "88 (#2)", accent: "cyan" },
              { label: "Kabir", value: 79, unitLabel: "79 (#3)", accent: "yellow" },
            ],
          },
          {
            tag: "FILL",
            title: "2. Combine Multiple Rules cleanly with Tuple Keys",
            explanation:
              "Tie-breaking is effortless: pass `( -score, name )` so Python ranks highest score first, and breaks ties alphabetically A-to-Z automatically.",
            readoutLabel: "Tie-Breaker",
            readoutValue: "sorted(..., key=lambda p: (-p[1], p[0]))",
            javaCode: `// multi-field comparator`,
            javaActiveLines: [1],
            pythonCode: `rows = [("Zoya", 90), ("Aarav", 90)]
print(sorted(rows, key=lambda r: (-r[1], r[0])))`,
            pythonActiveLines: [2],
            buckets: [
              { key: "Rank #1", val: "Aarav (90 · A comes before Z)", highlight: true },
              { key: "Rank #2", val: "Zoya (90)" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "3. Keep Multi-Step Logic in Real `def` Functions",
            explanation:
              "`lambda` works great for short 1-expression rules. If your logic needs loops or comments, write a normal named `def` function so teammates can read it easily.",
            readoutLabel: "Readability",
            readoutValue: "Short expression = lambda | Complex rule = def",
            javaCode: `// Write named helper methods for multi-step checks`,
            javaActiveLines: [1],
            pythonCode: `def badge_for(score):
    return "Gold" if score >= 90 else "Standard"
print(badge_for(92))`,
            pythonActiveLines: [1, 2],
            buckets: [
              { key: "Simple sort key", val: "lambda r: r['price'] ✓", highlight: true },
              { key: "Business rule", val: "Named def function ✓", highlight: true },
            ],
          },
        ],
        `scores = [("Aarav", 88), ("Meera", 96)]\nprint(sorted(scores, key=lambda s: -s[1]))`
      ),
      pLesson(
        "py-08-async-files-basics",
        4,
        "Working Safely with Files & `with` Blocks",
        "linked_nodes",
        [
          {
            tag: "CONCEPT",
            title: "1. The `with` Block Closes Files Automatically",
            explanation:
              "Whenever you open a file or database handle, wrapping it in `with` ensures Python shuts the door safely when done—even if an error pops up midway.",
            readoutLabel: "Auto Cleanup",
            readoutValue: "with open(...) closes file automatically",
            javaCode: `try (BufferedReader r = ...) {}`,
            javaActiveLines: [1],
            pythonCode: `import io
buf = io.StringIO("line1\\nline2")
with buf as f:
    for line in f:
        print("Read:", line.strip())`,
            pythonActiveLines: [3, 4, 5],
            nodes: [
              { id: "open", label: "with open()", state: "active" },
              { id: "read", label: "read lines", state: "active" },
              { id: "close", label: "auto closed ✓", state: "match", badge: "SAFE" },
            ],
          },
          {
            tag: "FILL",
            title: "2. Clean Configs with Dictionaries & Env Fallbacks",
            explanation:
              "Never hardcode passwords inside `.py` scripts. Read settings from `os.environ.get('PORT', '3000')` cleanly.",
            readoutLabel: "Safe Config",
            readoutValue: "os.environ.get('PORT', '3000')",
            javaCode: `System.getenv("PORT");`,
            javaActiveLines: [1],
            pythonCode: `import os
port = int(os.environ.get("PORT", "3000"))
print("App port:", port)`,
            pythonActiveLines: [2, 3],
            buckets: [
              { key: "Hardcoded secret", val: "Risky in Git!" },
              { key: "os.environ.get()", val: "Clean & secure ✓", highlight: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "3. Never Forget `strip()` on File Lines",
            explanation:
              "Every line read from a text file keeps a hidden newline `\\n` at the end. Always call `.strip()` before comparing strings from files or CSVs.",
            readoutLabel: "Clean Line",
            readoutValue: '"hello\\n".strip() == "hello"',
            javaCode: `line.trim()`,
            javaActiveLines: [1],
            pythonCode: `raw = "pass123\\n"
print("Exact match:", raw.strip() == "pass123")`,
            pythonActiveLines: [2],
            buckets: [
              { key: '"pass123\\n" == "pass123"', val: "False!" },
              { key: '"pass123\\n".strip()', val: "True ✓", highlight: true },
            ],
          },
        ],
        `import io\nwith io.StringIO("a\\nb") as f:\n    print([x.strip() for x in f])`
      ),
    ],
  },
  {
    moduleNumber: 5,
    title: "05. Modern Python: Decorators, Generators, Async & Pytest",
    lessons: [
      pLesson(
        "py-13-decorators-wrappers",
        5,
        "Decorators (@timing / @require_auth)",
        "hash_buckets",
        [
          {
            tag: "CONCEPT",
            title: "1. A Decorator Wraps Any Function Cleanly Without Duplicating Code",
            explanation: "Adding `@require_login` or `@log_time` above 20 endpoints wraps shared auth or timing behavior cleanly around each function with zero copy-paste.",
            readoutLabel: "Reusable Wrapper",
            readoutValue: "@decorator runs before & after target fn()",
            javaCode: `@Authenticated\npublic Response getOrders() { ... }`,
            javaActiveLines: [1],
            pythonCode: `def log_step(fn):\n    def wrapper(*args):\n        print("Start:", fn.__name__)\n        return fn(*args)\n    return wrapper`,
            pythonActiveLines: [1, 2, 3, 4],
            nodes: [
              { id: "wr", label: "@log_step", state: "active" },
              { id: "fn", label: "run_task()", state: "match" },
              { id: "out", label: "Logs + Result ✓", state: "match" },
            ],
          },
          {
            tag: "STEP",
            title: "2. Use `@functools.wraps(fn)` So Debug Names Stay Intact",
            explanation: "Wrapping a function changes its `__name__` unless you add `@wraps(fn)`. Keeping original names preserves clear logs and FastAPI doc routes.",
            readoutLabel: "Metadata Safe",
            readoutValue: "@wraps(fn) preserves original __name__",
            javaCode: `// Keeps original method metadata`,
            javaActiveLines: [1],
            pythonCode: `from functools import wraps\ndef timed(fn):\n    @wraps(fn)\n    def inner(*a, **kw): return fn(*a, **kw)\n    return inner`,
            pythonActiveLines: [1, 3],
            buckets: [
              { key: "Without @wraps", val: "Name shows 'wrapper'" },
              { key: "With @wraps(fn)", val: "Original name kept ✓", highlight: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "3. Watch Out: Never Forget `return fn(*args, **kwargs)` Inside Wrapper!",
            explanation: "Returning nothing inside your wrapper causes the wrapped function to silently return `None` everywhere.",
            readoutLabel: "Return Guard",
            readoutValue: "Always return fn(...) result cleanly",
            javaCode: `return fn.apply(args);`,
            javaActiveLines: [1],
            pythonCode: `res = fn(*args, **kwargs)\nreturn res  # Never forget return!`,
            pythonActiveLines: [2],
            buckets: [
              { key: "Missing return", val: "Silently gives None!" },
              { key: "return res", val: "Passes output through ✓", highlight: true },
            ],
          },
        ],
        `def log_step(fn):\n    def wrapper(*a):\n        print("Running", fn.__name__)\n        return fn(*a)\n    return wrapper\n@log_step\ndef add(a, b): return a + b\nprint(add(2, 3))`
      ),
      pLesson(
        "py-14-generators-yield",
        5,
        "Generators (yield) & Streaming Memory",
        "array_pointers",
        [
          {
            tag: "CONCEPT",
            title: "1. `yield` Pauses and Produces One Item At a Time in O(1) Memory",
            explanation: "Building a list of 1,000,000 rows eats hundreds of MBs of RAM. Writing `yield row` pauses after each row—streaming 1M records using tiny constant memory!",
            readoutLabel: "RAM Saved",
            readoutValue: "List [1M items] vs yield -> 99.9% less RAM ✓",
            javaCode: `Stream<Row> rows = repo.streamAll();`,
            javaActiveLines: [1],
            pythonCode: `def stream_ids(n):\n    for i in range(1, n + 1):\n        yield i`,
            pythonActiveLines: [2, 3],
            cells: [
              { idx: 0, val: "yield 1 -> sent ✓", state: "match" },
              { idx: 1, val: "paused... ready for 2", state: "active" },
            ],
          },
          {
            tag: "STEP",
            title: "2. Write Compact Generator Expressions `(x * 2 for x in data)`",
            explanation: "Replacing square `[...]` with parentheses `(...)` inside `sum(...)` streams items one-by-one directly without creating an intermediate list!",
            readoutLabel: "Zero Extra List",
            readoutValue: "sum(x for x in big_file) uses O(1) memory",
            javaCode: `int total = items.stream().mapToInt(x -> x).sum();`,
            javaActiveLines: [1],
            pythonCode: `total = sum(x * 2 for x in range(1000))`,
            pythonActiveLines: [1],
            nodes: [
              { id: "g", label: "(x*2 for x)", state: "active" },
              { id: "s", label: "sum() accumulates", state: "match" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "3. Watch Out: Generators Can Only Be Looped Through ONCE!",
            explanation: "Once a generator finishes yielding all items, looping over it a second time gives zero items cleanly. Convert small needed sets with `list(gen)` only when reusing.",
            readoutLabel: "Single Pass",
            readoutValue: "First loop consumes generator completely",
            javaCode: `// Streams & Generators are single-use pipelines`,
            javaActiveLines: [1],
            pythonCode: `g = (x for x in [10, 20])\nfirst_pass = list(g)  # [10, 20]\nsecond_pass = list(g) # [] exhausted!`,
            pythonActiveLines: [2, 3],
            buckets: [
              { key: "Pass #1", val: "[10, 20]" },
              { key: "Pass #2", val: "[] (Exhausted!)", highlight: true },
            ],
          },
        ],
        `gen = (x * 10 for x in range(1, 4))\nprint(list(gen))`
      ),
      pLesson(
        "py-15-asyncio-concurrent",
        5,
        "Async / Await & Concurrent Tasks",
        "hash_buckets",
        [
          {
            tag: "CONCEPT",
            title: "1. `async def` + `await` Frees the Worker While Waiting for APIs/DB",
            explanation: "While waiting 200ms on a database query or API call, regular synchronous code sits idle doing nothing. `await` lets the event loop serve hundreds of other requests cleanly!",
            readoutLabel: "Concurrency",
            readoutValue: "1 Python worker handles 500 concurrent waits",
            javaCode: `CompletableFuture.supplyAsync(() -> callApi());`,
            javaActiveLines: [1],
            pythonCode: `async def load_dashboard(user_id: str):\n    profile, tasks = await asyncio.gather(\n        fetch_profile(user_id), fetch_tasks(user_id)\n    )\n    return {"profile": profile, "tasks": tasks}`,
            pythonActiveLines: [2, 3, 4],
            nodes: [
              { id: "a", label: "await fetch_profile", state: "active" },
              { id: "b", label: "await fetch_tasks", state: "active" },
              { id: "c", label: "Done Together ✓", state: "match" },
            ],
          },
          {
            tag: "STEP",
            title: "2. Always Wrap External Network Calls With `asyncio.wait_for(timeout=5)`",
            explanation: "Never wait forever if an upstream webhook hangs. Adding an explicit timeout prevents stuck async tasks from consuming server memory.",
            readoutLabel: "Timeout Safety",
            readoutValue: "timeout=5.0 stops hung external APIs",
            javaCode: `future.orTimeout(5, TimeUnit.SECONDS);`,
            javaActiveLines: [1],
            pythonCode: `data = await asyncio.wait_for(call_partner_api(), timeout=5.0)`,
            pythonActiveLines: [1],
            buckets: [
              { key: "No timeout", val: "Hangs indefinitely!" },
              { key: "timeout=5.0", val: "Fails fast + retries ✓", highlight: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "3. Watch Out: Never Call Blocking `time.sleep()` Inside `async def`!",
            explanation: "Calling blocking `time.sleep(2)` freezes the ENTIRE async event loop for ALL users! Always use non-blocking `await asyncio.sleep(2)` inside async handlers.",
            readoutLabel: "Non-Blocking",
            readoutValue: "Use await asyncio.sleep(), never time.sleep()",
            javaCode: `// Avoid blocking Thread.sleep inside non-blocking event loops`,
            javaActiveLines: [1],
            pythonCode: `# BAD:  time.sleep(2)         -> freezes everyone!\n# GOOD: await asyncio.sleep(2) -> yields cleanly ✓`,
            pythonActiveLines: [2],
            buckets: [
              { key: "time.sleep(2)", val: "Blocks all users!" },
              { key: "await asyncio.sleep(2)", val: "Concurrent safe ✓", highlight: true },
            ],
          },
        ],
        `import asyncio\nasync def run():\n    return await asyncio.sleep(0, result="Async Ready ✓")\nprint("Pattern OK: use await asyncio.gather for I/O")`
      ),
      pLesson(
        "py-16-venv-pytest-checks",
        5,
        "Virtual Environments (.venv) & Pytest",
        "hash_buckets",
        [
          {
            tag: "CONCEPT",
            title: "1. Isolate Project Packages Inside `.venv` + `requirements.txt`",
            explanation: "Installing libraries globally breaks Project A when Project B upgrades a package! `.venv` keeps each project's dependencies isolated and reproducible.",
            readoutLabel: "Isolation",
            readoutValue: "python -m venv .venv isolates dependencies",
            javaCode: `// pom.xml / build.gradle pins exact project jars`,
            javaActiveLines: [1],
            pythonCode: `python -m venv .venv\nsource .venv/bin/activate\npip install -r requirements.txt`,
            pythonActiveLines: [1, 2, 3],
            nodes: [
              { id: "v", label: ".venv Isolated", state: "match" },
              { id: "p", label: "requirements.txt", state: "active" },
              { id: "ok", label: "Same Versions Always ✓", state: "match" },
            ],
          },
          {
            tag: "STEP",
            title: "2. Write Clean `pytest` Assertions Checking Valid & Error Inputs",
            explanation: "In `pytest`, write plain `assert` statements with no boilerplate class needed—test both valid outputs and `pytest.raises(ValueError)` cleanly.",
            readoutLabel: "Simple Assertions",
            readoutValue: "pytest runs all test_*.py automatically",
            javaCode: `assertThrows(IllegalArgumentException.class, () -> parseQty(-1));`,
            javaActiveLines: [1],
            pythonCode: `def test_rejects_negative_qty():\n    with pytest.raises(ValueError):\n        validate_qty(-1)`,
            pythonActiveLines: [1, 2, 3],
            buckets: [
              { key: "validate_qty(2)", val: "Returns 2 ✓" },
              { key: "validate_qty(-1)", val: "Raises ValueError ✓", highlight: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "3. Watch Out: Never Commit `.venv/` Folder to Git!",
            explanation: "`.venv/` contains thousands of OS-specific installed binaries! Always put `.venv/` in `.gitignore` and commit only `requirements.txt` or `pyproject.toml`.",
            readoutLabel: "Git Hygiene",
            readoutValue: "Commit requirements.txt, ignore .venv/",
            javaCode: `// Ignore target/ & build/, commit pom.xml`,
            javaActiveLines: [1],
            pythonCode: `# .gitignore\n.venv/\n__pycache__/`,
            pythonActiveLines: [2, 3],
            buckets: [
              { key: "Push .venv/", val: "500MB OS errors!" },
              { key: "Push requirements.txt", val: "Tiny & portable ✓", highlight: true },
            ],
          },
        ],
        `def validate_qty(q):\n    if q <= 0: raise ValueError("qty must be positive")\n    return q\nassert validate_qty(2) == 2\nprint("All pytest assertions passed ✓")`
      ),
    ],
  },
];

