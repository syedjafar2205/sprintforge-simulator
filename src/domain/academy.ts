export type AcademyTrackId = "java" | "python" | "sql" | "js_react" | "ml" | "llm";

export interface AcademyTopic {
  id: string;
  title: string;
  kidAnalogy: string;
  visualSteps: Array<{ box: string; note: string }>;
  simpleExample: { title: string; code: string; output: string };
  realWorldExample: { title: string; code: string; output: string };
  whereUsedInRealProjects: string[];
  starterCode: string;
  expectedOutput: string;
  checkKeywords: string[];
}

export interface AcademyTrack {
  id: AcademyTrackId;
  name: string;
  tagline: string;
  color: "orange" | "blue" | "mint" | "lavender" | "yellow" | "pink";
  topics: AcademyTopic[];
}

export const ACADEMY_TRACKS: AcademyTrack[] = [
  {
    id: "java",
    name: "Java (Zero → Hero)",
    tagline: "Start from 'What is Java?' to Spring Boot APIs — zero installation needed.",
    color: "orange",
    topics: [
      {
        id: "java-1",
        title: "1. What is Java & Variables",
        kidAnalogy:
          "Think of a Variable like a labeled lunchbox: `String name` holds text, `int price` holds whole numbers, and `boolean inStock` holds true/false.",
        visualSteps: [
          { box: "int price = 499;", note: "Box labeled 'price'" },
          { box: "String item = \"Bag\";", note: "Box labeled 'item'" },
          { box: "System.out.println()", note: "Prints on screen" },
        ],
        simpleExample: {
          title: "Simple Example: Storing & Printing",
          code: `String student = "Aarav";\nint score = 95;\nSystem.out.println(student + " scored " + score);`,
          output: "Aarav scored 95",
        },
        realWorldExample: {
          title: "Real Company Example: Product Price & Stock",
          code: `String productName = "Mechanical Keyboard";\nint stock = 0;\nboolean canBuy = stock > 0;\nSystem.out.println(productName + " available? " + canBuy);`,
          output: "Mechanical Keyboard available? false",
        },
        whereUsedInRealProjects: [
          "In ShopFast Commerce (Project 1), you use `int stock` and `boolean canBuy` to disable the Add-to-Cart button when stock is 0.",
          "In FinTrack UPI Wallet (Project 2), you store money in `int amountPaise` so ₹10.50 is stored safely as `1050`.",
        ],
        starterCode: `String product = "Laptop";\nint price = 45000;\nSystem.out.println(product + " costs " + price);`,
        expectedOutput: "Laptop costs 45000",
        checkKeywords: ["string", "int", "system.out.println"],
      },
      {
        id: "java-2",
        title: "2. If / Else & Loops",
        kidAnalogy:
          "If/Else is like a traffic signal: IF light is green, go; ELSE stop! A Loop is like checking every student's attendance one by one.",
        visualSteps: [
          { box: "if (stock == 0)", note: "Check condition" },
          { box: "Show 'Out of Stock'", note: "True branch" },
          { box: "else Show 'Buy Now'", note: "False branch" },
        ],
        simpleExample: {
          title: "Simple Example: Pass / Fail Check",
          code: `int marks = 72;\nif (marks >= 40) {\n  System.out.println("PASS");\n} else {\n  System.out.println("TRY AGAIN");\n}`,
          output: "PASS",
        },
        realWorldExample: {
          title: "Real Company Example: Coupon Expiry Guard",
          code: `boolean isExpired = true;\nif (isExpired) {\n  System.out.println("HTTP 400: Coupon expired");\n} else {\n  System.out.println("HTTP 200: Discount applied");\n}`,
          output: "HTTP 400: Coupon expired",
        },
        whereUsedInRealProjects: [
          "Used in Checkout APIs to reject expired coupons before charging the customer.",
          "Used in Loops to calculate the total price of all items in a shopping cart.",
        ],
        starterCode: `int stock = 0;\nif (stock == 0) {\n  System.out.println("Out of Stock");\n}`,
        expectedOutput: "Out of Stock",
        checkKeywords: ["if", "system.out.println"],
      },
      {
        id: "java-3",
        title: "3. OOP: Classes & Objects",
        kidAnalogy:
          "A Class is like a cookie cutter (blueprint); Objects are the actual cookies you bake from it!",
        visualSteps: [
          { box: "class Product", note: "Blueprint (id, price)" },
          { box: "new Product()", note: "Creates real object" },
          { box: "p.getPrice()", note: "Reads object data" },
        ],
        simpleExample: {
          title: "Simple Example: Dog Blueprint",
          code: `class Dog {\n  String name;\n  void bark() { System.out.println(name + " says Woof!"); }\n}`,
          output: "Bruno says Woof!",
        },
        realWorldExample: {
          title: "Real Company Example: Order Model",
          code: `class Order {\n  String id;\n  int totalPaise;\n  boolean isPaid() { return totalPaise > 0; }\n}`,
          output: "Order.isPaid() -> true",
        },
        whereUsedInRealProjects: [
          "Every entity in ShopFast (`User`, `Product`, `Order`, `Coupon`) is modeled as a Java Class.",
        ],
        starterCode: `class User {\n  String name = "Priya";\n  void greet() { System.out.println("Hi " + name); }\n}`,
        expectedOutput: "Hi Priya",
        checkKeywords: ["class", "system.out.println"],
      },
      {
        id: "java-4",
        title: "4. HashMap & Collections",
        kidAnalogy:
          "A List is a line of people. A HashMap is a phonebook: give it a name (key) and it finds the phone number (value) instantly!",
        visualSteps: [
          { box: "map.put(\"SAVE20\", 20)", note: "Store Key -> Value" },
          { box: "map.get(\"SAVE20\")", note: "O(1) instant lookup" },
          { box: "Returns 20", note: "No slow loop!" },
        ],
        simpleExample: {
          title: "Simple Example: Student Marks Lookup",
          code: `HashMap<String, Integer> scores = new HashMap<>();\nscores.put("Ananya", 98);\nSystem.out.println(scores.get("Ananya"));`,
          output: "98",
        },
        realWorldExample: {
          title: "Real Company Example: Fast Product Cache",
          code: `HashMap<String, Integer> stockMap = new HashMap<>();\nstockMap.put("PROD-101", 0);\nSystem.out.println("Stock: " + stockMap.getOrDefault("PROD-101", 0));`,
          output: "Stock: 0",
        },
        whereUsedInRealProjects: [
          "Used in caching & fast lookups so finding 1 product among 100,000 items takes 1ms instead of looping.",
        ],
        starterCode: `HashMap<String, Integer> map = new HashMap<>();\nmap.put("SAVE20", 20);\nSystem.out.println(map.get("SAVE20"));`,
        expectedOutput: "20",
        checkKeywords: ["hashmap", "put", "get"],
      },
      {
        id: "java-5",
        title: "5. Spring Boot REST APIs & Exceptions",
        kidAnalogy:
          "A REST Controller is like a restaurant waiter: it takes your order (HTTP request), checks if it's valid, asks the kitchen (Service), and brings back your food (JSON)!",
        visualSteps: [
          { box: "POST /api/orders", note: "Client sends JSON" },
          { box: "@RestController", note: "Checks valid input" },
          { box: "201 Created / 400 Error", note: "Safe JSON reply" },
        ],
        simpleExample: {
          title: "Simple Example: Hello API",
          code: `@GetMapping("/hello")\npublic String hello() {\n  return "Welcome to SprintForge!";\n}`,
          output: "HTTP 200: Welcome to SprintForge!",
        },
        realWorldExample: {
          title: "Real Company Example: Safe Checkout Guard",
          code: `@PostMapping("/api/checkout")\npublic ResponseEntity<?> pay(@RequestBody PayReq req) {\n  if (req.amount <= 0) return ResponseEntity.badRequest().body("Invalid amount");\n  return ResponseEntity.ok("Paid!");\n}`,
          output: "HTTP 400: Invalid amount",
        },
        whereUsedInRealProjects: [
          "Powers every Backend Developer ticket in SprintForge—validating inputs, returning 200/400/404, and preventing crashes.",
        ],
        starterCode: `if (amount <= 0) {\n  throw new IllegalArgumentException("Invalid amount");\n}`,
        expectedOutput: "HTTP 400: Invalid amount",
        checkKeywords: ["if", "throw", "illegalargumentexception"],
      },
    ],
  },
  {
    id: "python",
    name: "Python (Zero → Hero)",
    tagline: "Clean, readable Python from basics to FastAPI & AI scripts.",
    color: "blue",
    topics: [
      {
        id: "py-1",
        title: "1. Variables, Lists & Dictionaries",
        kidAnalogy:
          "Python reads almost like English! A Dictionary `{ 'key': value }` is just a labeled bag of info.",
        visualSteps: [
          { box: "user = {\"name\": \"Riya\"}", note: "Dictionary" },
          { box: "print(user[\"name\"])", note: "Reads value" },
          { box: "Riya", note: "Instant output" },
        ],
        simpleExample: {
          title: "Simple Example: Greeting",
          code: `name = "Priya"\nprint(f"Hello {name}!")`,
          output: "Hello Priya!",
        },
        realWorldExample: {
          title: "Real Company Example: API JSON Payload",
          code: `order = {"id": "ORD-1", "amount_paise": 49900, "paid": True}\nprint(f"Order {order['id']} paid: {order['paid']}")`,
          output: "Order ORD-1 paid: True",
        },
        whereUsedInRealProjects: [
          "Used in Python FastAPI backends, Automation scripts, and AI/LLM JSON responses.",
        ],
        starterCode: `order = {"id": "ORD-1", "stock": 0}\nprint("Stock:", order["stock"])`,
        expectedOutput: "Stock: 0",
        checkKeywords: ["print", "="],
      },
      {
        id: "py-2",
        title: "2. Functions & Error Handling",
        kidAnalogy:
          "A Function is a blender: put fruit in (parameters), get juice out (`return`). `raise ValueError` stops bad ingredients!",
        visualSteps: [
          { box: "def calc(price):", note: "Input parameter" },
          { box: "if price <= 0: raise", note: "Guard bad input" },
          { box: "return total", note: "Clean result" },
        ],
        simpleExample: {
          title: "Simple Example: Add Two Numbers",
          code: `def add(a, b):\n    return a + b\nprint(add(5, 3))`,
          output: "8",
        },
        realWorldExample: {
          title: "Real Company Example: Safe Discount Math",
          code: `def apply_discount(price_paise: int, pct: int) -> int:\n    if price_paise <= 0: raise ValueError("Price must be positive")\n    return price_paise - (price_paise * pct // 100)`,
          output: "apply_discount(10000, 20) -> 8000",
        },
        whereUsedInRealProjects: [
          "Prevents ₹0 or negative-price bugs in E-Commerce and FinTech backends.",
        ],
        starterCode: `def check_stock(qty):\n    if qty <= 0:\n        raise ValueError("Out of stock")\n    return "Available"`,
        expectedOutput: "ValueError: Out of stock (when qty=0)",
        checkKeywords: ["def ", "if ", "raise"],
      },
    ],
  },
  {
    id: "sql",
    name: "DB & SQL (Zero → Hero)",
    tagline: "Run real SQL queries right here — tables, joins, and fast indexes.",
    color: "mint",
    topics: [
      {
        id: "sql-1",
        title: "1. What is a Table & SELECT",
        kidAnalogy:
          "A Database Table is just an Excel sheet with strict column names! `SELECT` picks which columns you want to see.",
        visualSteps: [
          { box: "SELECT title, stock", note: "Pick columns" },
          { box: "FROM products", note: "Pick table" },
          { box: "WHERE stock = 0", note: "Filter rows" },
        ],
        simpleExample: {
          title: "Simple Example: List All Products",
          code: `SELECT id, title, stock FROM products LIMIT 5;`,
          output: "prod_101 | Mechanical Keyboard | 0",
        },
        realWorldExample: {
          title: "Real Company Example: Find Out-of-Stock Items",
          code: `SELECT id, title, price_paise FROM products WHERE stock = 0;`,
          output: "2 out-of-stock rows returned in 1.8ms",
        },
        whereUsedInRealProjects: [
          "Used in Admin Inventory Alerts (Project 7) and Catalog APIs (Project 1).",
        ],
        starterCode: `SELECT id, title, stock FROM products WHERE stock = 0 LIMIT 5;`,
        expectedOutput: "Runs live against PostgreSQL Sandbox!",
        checkKeywords: ["select", "from"],
      },
      {
        id: "sql-2",
        title: "2. Indexes (Make Slow Queries 100x Faster)",
        kidAnalogy:
          "Without an Index, finding a chapter in a 1,000-page book means reading page 1 to 1,000. An Index at the front jumps straight to page 412!",
        visualSteps: [
          { box: "Without Index", note: "Seq Scan (412ms)" },
          { box: "CREATE INDEX ...", note: "Builds B-Tree" },
          { box: "With Index", note: "Index Scan (1.6ms)" },
        ],
        simpleExample: {
          title: "Simple Example: Create an Index",
          code: `CREATE INDEX idx_prod_stock ON products(stock);`,
          output: "INDEX products(stock) CREATED",
        },
        realWorldExample: {
          title: "Real Company Example: Fix 4.8s Slow Order Query",
          code: `CREATE INDEX idx_orders_user ON orders(user_id);\nSELECT id, total_paise FROM orders WHERE user_id = 'u-fe-1';`,
          output: "Index Scan (1.6 ms)",
        },
        whereUsedInRealProjects: [
          "Solves the P0 Slow Query Monitor incident in Data Engineer & Backend sprints.",
        ],
        starterCode: `CREATE INDEX idx_prod_stock ON products(stock);\nSELECT id, title FROM products WHERE stock = 0;`,
        expectedOutput: "Index Scan using idx_prod_stock (1.6 ms)",
        checkKeywords: ["create index", "select"],
      },
    ],
  },
  {
    id: "js_react",
    name: "JavaScript & React",
    tagline: "Build interactive UIs, loading states, and bug-free buttons.",
    color: "lavender",
    topics: [
      {
        id: "js-1",
        title: "1. State & Preventing Double Clicks",
        kidAnalogy:
          "`useState` is your component's short-term memory. Setting `loading = true` disables the Pay button so impatient taps don't charge twice!",
        visualSteps: [
          { box: "User clicks Pay", note: "setLoading(true)" },
          { box: "Button disabled", note: "Blocks 2nd click" },
          { box: "API finishes", note: "setLoading(false)" },
        ],
        simpleExample: {
          title: "Simple Example: Click Counter",
          code: `const [count, setCount] = useState(0);\n<button onClick={() => setCount(count + 1)}>{count}</button>`,
          output: "Count updates on click",
        },
        realWorldExample: {
          title: "Real Company Example: Safe Checkout Button",
          code: `<button disabled={loading || stock === 0} onClick={handlePay}>\n  {loading ? "Processing..." : "Pay Now"}\n</button>`,
          output: "Prevents duplicate POST /api/pay calls",
        },
        whereUsedInRealProjects: [
          "Fixes QA Bug #109 (Double-click on Pay Now fires two API calls on slow 3G).",
        ],
        starterCode: `const isDisabled = stock === 0 || loading;\nconsole.log("Button disabled?", isDisabled);`,
        expectedOutput: "Button disabled? true",
        checkKeywords: ["disabled", "stock"],
      },
    ],
  },
  {
    id: "ml",
    name: "Machine Learning (ML)",
    tagline: "Understand ML, Train/Test Split, and Fraud Prediction from scratch.",
    color: "yellow",
    topics: [
      {
        id: "ml-1",
        title: "1. What is ML & Train/Test Split",
        kidAnalogy:
          "Training a model is like studying practice questions; Testing is the final exam. Never peek at the exam questions while studying (Data Leakage)!",
        visualSteps: [
          { box: "100% Data", note: "All past orders" },
          { box: "80% Train Set", note: "Model learns" },
          { box: "20% Test Set", note: "Unseen exam" },
        ],
        simpleExample: {
          title: "Simple Example: Split Data",
          code: `X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2)`,
          output: "800 train rows, 200 test rows",
        },
        realWorldExample: {
          title: "Real Company Example: Fraud Precision & Recall",
          code: `prob = model.predict_proba(tx_features)[0][1]\nis_fraud = prob > 0.85`,
          output: "fraud_score: 0.91 -> Flagged!",
        },
        whereUsedInRealProjects: [
          "Used in ShieldML Fraud Detector (Project 5) to block suspicious UPI transactions.",
        ],
        starterCode: `score = 0.91\nif score > 0.85:\n    print("BLOCK FRAUD")`,
        expectedOutput: "BLOCK FRAUD",
        checkKeywords: ["score", "if", "print"],
      },
    ],
  },
  {
    id: "llm",
    name: "LLMs, RAG & AI Agents",
    tagline: "How ChatGPT/RAG apps work in real companies without hallucinations.",
    color: "pink",
    topics: [
      {
        id: "llm-1",
        title: "1. What is RAG (Retrieval-Augmented Generation)",
        kidAnalogy:
          "Asking an LLM without RAG is a closed-book exam (it might guess!). RAG is an open-book exam: first find the exact page in your notes, then answer from that page!",
        visualSteps: [
          { box: "User Question", note: "Embed to vector" },
          { box: "Vector DB Search", note: "Top 3 doc chunks" },
          { box: "LLM + Context", note: "Grounded answer!" },
        ],
        simpleExample: {
          title: "Simple Example: Grounded Prompt",
          code: `prompt = f"Answer ONLY using this context: {docs}\\nQuestion: {q}"`,
          output: "Accurate answer with citation",
        },
        realWorldExample: {
          title: "Real Company Example: SupportAI Copilot",
          code: `chunks = vector_db.search(query, top_k=3)\nreply = llm.generate(context=chunks, temperature=0.1)`,
          output: "Zero hallucination refund answer",
        },
        whereUsedInRealProjects: [
          "Used in SupportAI RAG Copilot (Project 3) and TalentLLM Resume Matcher (Project 7).",
        ],
        starterCode: `chunks = ["Refunds take 5 days"]\nprint("Grounded context:", chunks[0])`,
        expectedOutput: "Grounded context: Refunds take 5 days",
        checkKeywords: ["chunks", "print"],
      },
    ],
  },
];
