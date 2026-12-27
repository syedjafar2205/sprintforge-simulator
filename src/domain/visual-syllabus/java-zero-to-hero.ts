import type { AlgoVisualLesson, VisualModule } from "./types";

function jLesson(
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

export const JAVA_FOUNDATION_MODULES: VisualModule<AlgoVisualLesson>[] = [
  {
    moduleNumber: 1,
    title: "01. Java Basics (Zero to Hero)",
    lessons: [
      jLesson(
        "java-01-hello-variables",
        1,
        "What is Java? First Program & Variables",
        "hash_buckets",
        [
          {
            tag: "CONCEPT",
            title: "1. What Is Java & How Does a Java Program Run?",
            explanation:
              "Java is a strongly-typed language used in banking, e-commerce, and Android backends. You write code in a .java file, compile it once into bytecode, and the JVM (Java Virtual Machine) runs it anywhere starting from main(). Inside main(), variables are labeled boxes with fixed types.",
            notice: "Write Once, Run Anywhere: Java compiles to bytecode and checks every variable type before running.",
            readoutLabel: "Stored Values",
            readoutValue: 'student = "Aarav" | projectsDone = 3 | rating = 4.9 | ready = true',
            javaCode: `String student = "Aarav";
int projectsDone = 3;
double rating = 4.9;
boolean ready = true;
System.out.println(student + " completed " + projectsDone);`,
            javaActiveLines: [1, 2, 5],
            pythonCode: `student = "Aarav"
projects_done = 3
print(f"{student} completed {projects_done}")`,
            pythonActiveLines: [1, 3],
            buckets: [
              { key: "String student", val: '"Aarav"', highlight: true },
              { key: "int projectsDone", val: "3" },
              { key: "double rating", val: "4.9" },
              { key: "boolean ready", val: "true" },
            ],
          },
          {
            tag: "FILL",
            title: "2. Updating a Box Replaces Its Old Value",
            explanation:
              "When a user finishes another task, you do not make a new box—you just update the number inside the same variable box.",
            readoutLabel: "Updated Value",
            readoutValue: "projectsDone changes 3 -> 4",
            javaCode: `int projectsDone = 3;
projectsDone = projectsDone + 1;
System.out.println("Now done: " + projectsDone);`,
            javaActiveLines: [2, 3],
            pythonCode: `projects_done = 3
projects_done = projects_done + 1
print("Now done:", projects_done)`,
            pythonActiveLines: [2, 3],
            buckets: [
              { key: "Before", val: "3" },
              { key: "projectsDone = +1", val: "4", highlight: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "3. Put Quotes on Text, Never Mix Box Types",
            explanation:
              "A box made for an `int` (whole number) refuses to hold words like \"hello\". Always match quotes `\"...\"` for Strings and plain digits for numbers.",
            notice: "End Java statements with `;` so Java knows where one instruction stops.",
            readoutLabel: "Type Check",
            readoutValue: 'int x = "hi" -> Error | String s = "hi" -> OK',
            javaCode: `// WRONG: int score = "95";  // cannot put text in int box
int score = 95;             // RIGHT: whole number
String badge = "Gold";      // RIGHT: text inside quotes
System.out.println(badge + ": " + score);`,
            javaActiveLines: [2, 3],
            pythonCode: `score = 95
print("Gold:", score)`,
            pythonActiveLines: [1, 2],
            buckets: [
              { key: 'int score = 95', val: "Valid int", highlight: true },
              { key: 'String badge = "Gold"', val: "Valid text", highlight: true },
            ],
          },
        ],
        `student = "Aarav"\nprojects = 3 + 1\nprint(f"{student} done: {projects}")`
      ),
      jLesson(
        "java-02-types-operators",
        1,
        "Numbers, Math & Text (Strings)",
        "complexity_bars",
        [
          {
            tag: "CONCEPT",
            title: "1. Picking the Right Size Box for Numbers",
            explanation:
              "Use `int` for everyday counts (items in a cart), `long` for huge counts (billions of clicks), and `double` when you need decimal points like prices or percentages.",
            readoutLabel: "Whole vs Decimal",
            readoutValue: "7 / 2 = 3 (int) vs 7.0 / 2 = 3.5 (double)",
            javaCode: `int items = 7;
int split = items / 2;       // drops .5 -> 3!
double exact = 7.0 / 2;      // keeps .5 -> 3.5
System.out.println("int=" + split + ", double=" + exact);`,
            javaActiveLines: [2, 3, 4],
            pythonCode: `print("floor=", 7 // 2, "exact=", 7 / 2)`,
            pythonActiveLines: [1],
            bars: [
              { label: "int items", value: 7, unitLabel: "7", accent: "cyan" },
              { label: "int / 2", value: 3, unitLabel: "3 (cut)", accent: "yellow" },
              { label: "7.0 / 2", value: 3.5, unitLabel: "3.5", accent: "acid" },
            ],
          },
          {
            tag: "GROW",
            title: "2. Strings Join Together with `+`",
            explanation:
              "Joining a greeting and a name takes just a `+` sign. You can also check `.length()` to see how many letters are inside any message.",
            readoutLabel: "String Methods",
            readoutValue: '"Role" + "Loop" = "RoleLoop" (length 8)',
            javaCode: `String first = "Role";
String second = "Loop";
String combined = first + second;
System.out.println(combined + " (" + combined.length() + ")");`,
            javaActiveLines: [3, 4],
            pythonCode: `combined = "Role" + "Loop"\nprint(combined, len(combined))`,
            pythonActiveLines: [1, 2],
            cells: [
              { idx: 0, val: "R", state: "match" },
              { idx: 1, val: "o", state: "match" },
              { idx: 2, val: "l", state: "match" },
              { idx: 3, val: "e", state: "match" },
              { idx: 4, val: "L", state: "active", pointer: "+" },
              { idx: 5, val: "o", state: "active" },
              { idx: 6, val: "o", state: "active" },
              { idx: 7, val: "p", state: "active" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "3. Compare Strings Using `.equals()`, Never `==`",
            explanation:
              "For numbers like `5 == 5`, `==` compares the numbers directly. For Strings, `==` checks whether two labels point to the same memory spot—use `.equals()` so Java compares the actual letters.",
            notice: 'Always write name.equals("admin") for safe text comparisons.',
            readoutLabel: "Text Check Rule",
            readoutValue: 'role.equals("admin") -> safe!',
            javaCode: `String input = new String("admin");
boolean exactText = input.equals("admin");
System.out.println("Safe match: " + exactText);`,
            javaActiveLines: [2, 3],
            pythonCode: `print("Safe match:", "admin" == "admin")`,
            pythonActiveLines: [1],
            buckets: [
              { key: 'a == b (on String)', val: "Checks memory address" },
              { key: 'a.equals(b)', val: "Checks actual letters ✓", highlight: true },
            ],
          },
        ],
        `print("7//2=", 7 // 2, "7/2=", 7 / 2)`
      ),
      jLesson(
        "java-03-if-else",
        1,
        "Smart Decisions with if / else",
        "linked_nodes",
        [
          {
            tag: "CONCEPT",
            title: "1. Traffic Light Branches (`if`, `else if`, `else`)",
            explanation:
              "Programs choose what to do next based on simple true/false questions—just like checking if a shopper earned free delivery or needs to pay shipping.",
            readoutLabel: "Cart Decision",
            readoutValue: "cart = 650 >= 500 -> Free Delivery!",
            javaCode: `int cartTotal = 650;
if (cartTotal >= 500) {
  System.out.println("Free delivery unlocked!");
} else {
  System.out.println("Add ₹" + (500 - cartTotal) + " more.");
}`,
            javaActiveLines: [2, 3],
            pythonCode: `cart = 650\nprint("Free delivery unlocked!" if cart >= 500 else "Add more")`,
            pythonActiveLines: [2],
            nodes: [
              { id: "cart", label: "cart=650", state: "active", badge: "CHECK" },
              { id: "cond", label: ">= 500?", state: "active" },
              { id: "yes", label: "Free Ship ✓", state: "match", badge: "TAKEN" },
              { id: "no", label: "+₹50 Fee", state: "dim" },
            ],
          },
          {
            tag: "NARROW",
            title: "2. Combine Conditions with `&&` (AND) and `||` (OR)",
            explanation:
              "Use `&&` when EVERY rule must be true (logged in AND item in stock). Use `||` when ANY single rule is enough (coupon code OR VIP member).",
            readoutLabel: "Checkout Gate",
            readoutValue: "inStock && paid -> Ship Order",
            javaCode: `boolean inStock = true;
boolean paid = true;
if (inStock && paid) {
  System.out.println("Order confirmed & packing!");
}`,
            javaActiveLines: [3, 4],
            pythonCode: `print("Packed!" if True and True else "Wait")`,
            pythonActiveLines: [1],
            buckets: [
              { key: "&& (AND)", val: "Both sides must be true", highlight: true },
              { key: "|| (OR)", val: "Either side being true works" },
              { key: "! (NOT)", val: "Flips true <-> false" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "3. Order Matters in `else if` Ladders",
            explanation:
              "Java stops at the FIRST matching branch. If you check `score >= 50` before `score >= 90`, a 95 student gets the lower badge by mistake!",
            notice: "Always check the highest or strictest rule first.",
            readoutLabel: "Grade Ladder",
            readoutValue: "Check >= 90 before >= 50",
            javaCode: `int score = 94;
if (score >= 90) System.out.println("Grade A");
else if (score >= 70) System.out.println("Grade B");
else System.out.println("Keep practicing");`,
            javaActiveLines: [2],
            pythonCode: `score = 94\nprint("Grade A" if score >= 90 else "Grade B")`,
            pythonActiveLines: [2],
            bars: [
              { label: "< 70", value: 40, unitLabel: "Retry", accent: "coral" },
              { label: "70-89", value: 75, unitLabel: "Grade B", accent: "cyan" },
              { label: "90+", value: 95, unitLabel: "Grade A ✓", accent: "acid" },
            ],
          },
        ],
        `score = 94\nprint("Grade A" if score >= 90 else "Keep going")`
      ),
    ],
  },
  {
    moduleNumber: 2,
    title: "02. Loops, Arrays & Methods",
    lessons: [
      jLesson(
        "java-04-loops",
        2,
        "Repeating Work with for & while Loops",
        "array_pointers",
        [
          {
            tag: "CONCEPT",
            title: "1. A `for` Loop Steps One Item at a Time",
            explanation:
              "Instead of writing `System.out.println` 100 times, a loop walks automatically through every step from start to finish.",
            readoutLabel: "Loop Counter",
            readoutValue: "i = 0, 1, 2 -> visits all 3 items",
            javaCode: `int[] scores = {70, 85, 92};
int sum = 0;
for (int i = 0; i < scores.length; i++) {
  sum += scores[i];
}
System.out.println("Total score = " + sum);`,
            javaActiveLines: [3, 4],
            pythonCode: `scores = [70, 85, 92]\nprint("Total:", sum(scores))`,
            pythonActiveLines: [2],
            cells: [
              { idx: 0, val: 70, state: "match" },
              { idx: 1, val: 85, state: "active", pointer: "i" },
              { idx: 2, val: 92, state: "default" },
            ],
          },
          {
            tag: "FILL",
            title: "2. Enhanced Loop `for (int x : arr)` Reads Even Cleaner",
            explanation:
              "When you just need each value (not its index number), Java's shortcut reads like plain English: 'for each number x inside prices'.",
            readoutLabel: "Running Sum",
            readoutValue: "10 + 20 + 30 = 60",
            javaCode: `int[] prices = {10, 20, 30};
int bill = 0;
for (int p : prices) {
  bill += p;
}
System.out.println("Bill = ₹" + bill);`,
            javaActiveLines: [3, 4],
            pythonCode: `print("Bill = ₹" + str(sum([10, 20, 30])))`,
            pythonActiveLines: [1],
            cells: [
              { idx: 0, val: 10, state: "match" },
              { idx: 1, val: 20, state: "match" },
              { idx: 2, val: 30, state: "active", pointer: "p" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "3. Make Sure a `while` Loop Can Always Stop",
            explanation:
              "A `while` loop repeats until its condition becomes false. If you forget to update the counter inside, the loop runs forever and freezes your app.",
            notice: "Notice `< arr.length`, not `<= arr.length`—the last slot is `length - 1`.",
            readoutLabel: "Safe Exit",
            readoutValue: "tries-- guarantees termination",
            javaCode: `int tries = 3;
while (tries > 0) {
  System.out.println("Attempt left: " + tries);
  tries--;
}`,
            javaActiveLines: [2, 4],
            pythonCode: `for t in [3, 2, 1]:\n    print("Attempt left:", t)`,
            pythonActiveLines: [1, 2],
            nodes: [
              { id: "t3", label: "tries=3", state: "active" },
              { id: "t2", label: "tries=2", state: "active" },
              { id: "t1", label: "tries=1", state: "active" },
              { id: "stop", label: "0 -> Stop ✓", state: "match", badge: "EXIT" },
            ],
          },
        ],
        `for t in [3, 2, 1]:\n    print("Attempt left:", t)`
      ),
      jLesson(
        "java-05-arrays-methods",
        2,
        "Arrays & Reusable Methods",
        "array_pointers",
        [
          {
            tag: "CONCEPT",
            title: "1. Arrays Line Up Items Side-by-Side (Starting at 0)",
            explanation:
              "Think of an array like lockers numbered `0, 1, 2, 3...`. Because Java knows where locker 0 starts, jumping straight to `nums[2]` takes just 1 step.",
            readoutLabel: "Zero-Based Locker",
            readoutValue: "nums[0] is first | nums[nums.length - 1] is last",
            javaCode: `String[] roles = {"Backend", "Frontend", "QA"};
System.out.println("First role: " + roles[0]);
System.out.println("Total roles: " + roles.length);`,
            javaActiveLines: [1, 2],
            pythonCode: `roles = ["Backend", "Frontend", "QA"]\nprint(roles[0], len(roles))`,
            pythonActiveLines: [1, 2],
            cells: [
              { idx: 0, val: "Backend", state: "active", pointer: "0" },
              { idx: 1, val: "Frontend", state: "default" },
              { idx: 2, val: "QA", state: "match" },
            ],
          },
          {
            tag: "GROW",
            title: "2. Wrap Repeated Logic Into One Named Method",
            explanation:
              "A method is a mini-machine with a clear name: give it inputs, it runs clean steps inside, and hands back the final result so you never duplicate code.",
            readoutLabel: "Method Output",
            readoutValue: "applyDiscount(1000, 20) -> 800",
            javaCode: `static int applyDiscount(int price, int pctOff) {
  return price - (price * pctOff) / 100;
}
System.out.println("Final price: ₹" + applyDiscount(1000, 20));`,
            javaActiveLines: [1, 2, 4],
            pythonCode: `def apply_discount(price, pct):\n    return price - (price * pct) // 100\nprint(apply_discount(1000, 20))`,
            pythonActiveLines: [1, 2, 3],
            nodes: [
              { id: "in", label: "(1000, 20)", state: "active", badge: "INPUT" },
              { id: "fn", label: "applyDiscount", state: "active" },
              { id: "out", label: "₹800 ✓", state: "match", badge: "RETURN" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "3. Watch Out: Never Read Past the Last Index",
            explanation:
              "An array of size 3 only has slots `0, 1, 2`. Asking for `roles[3]` crashes Java with `ArrayIndexOutOfBoundsException`.",
            readoutLabel: "Valid Slots",
            readoutValue: "0 <= i < roles.length",
            javaCode: `int[] arr = {10, 20, 30};
int lastIndex = arr.length - 1; // 2, never 3!
System.out.println("Safe last item: " + arr[lastIndex]);`,
            javaActiveLines: [2, 3],
            pythonCode: `arr = [10, 20, 30]\nprint("Safe last item:", arr[-1])`,
            pythonActiveLines: [2],
            cells: [
              { idx: 0, val: 10, state: "default" },
              { idx: 1, val: 20, state: "default" },
              { idx: 2, val: 30, state: "match", pointer: "len-1" },
            ],
          },
        ],
        `arr = [10, 20, 30]\nprint("Last:", arr[-1])`
      ),
      jLesson(
        "java-06-strings-deep",
        2,
        "Strings & StringBuilder in Real Code",
        "complexity_bars",
        [
          {
            tag: "CONCEPT",
            title: "1. Strings Cannot Be Edited In-Place",
            explanation:
              "In Java, Strings are read-only once made. Joining text with `+` inside a 1,000-item loop builds 1,000 throwaway copies (`O(n²)` work).",
            readoutLabel: "Loop Cost",
            readoutValue: "`+` in loop = slow copies | StringBuilder = fast append",
            javaCode: `StringBuilder sb = new StringBuilder();
for (int i = 1; i <= 5; i++) {
  sb.append("S").append(i).append(" ");
}
System.out.println(sb.toString());`,
            javaActiveLines: [1, 3, 5],
            pythonCode: `print(" ".join(f"S{i}" for i in range(1, 6)))`,
            pythonActiveLines: [1],
            bars: [
              { label: "+ in loop", value: 120, unitLabel: "O(n²) slow", accent: "coral" },
              { label: "StringBuilder", value: 12, unitLabel: "O(n) fast ✓", accent: "acid" },
            ],
          },
          {
            tag: "FILL",
            title: "2. Clean User Input Before Saving (`trim`, `toLowerCase`)",
            explanation:
              "Users accidentally type spaces or uppercase letters in emails (`  Aarav@EDU.in `). Always `.trim().toLowerCase()` before checking or saving.",
            readoutLabel: "Normalized Text",
            readoutValue: '"  Aarav@EDU.in " -> "aarav@edu.in"',
            javaCode: `String raw = "  Aarav@EDU.in ";
String clean = raw.trim().toLowerCase();
System.out.println("Clean email: " + clean);`,
            javaActiveLines: [2, 3],
            pythonCode: `print("  Aarav@EDU.in ".strip().lower())`,
            pythonActiveLines: [1],
            buckets: [
              { key: "raw", val: '"  Aarav@EDU.in "' },
              { key: "trim + lower", val: '"aarav@edu.in" ✓', highlight: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "3. Guard Against `null` Strings Before Calling Methods",
            explanation:
              "Calling `email.trim()` when `email` is `null` crashes Java with a `NullPointerException`. Always check `email != null` first.",
            readoutLabel: "Null Guard",
            readoutValue: "Check null before calling .length() or .trim()",
            javaCode: `String maybeNull = null;
String safe = maybeNull == null ? "guest" : maybeNull.trim();
System.out.println("User: " + safe);`,
            javaActiveLines: [2, 3],
            pythonCode: `raw = None\nprint("User:", (raw or "guest").strip())`,
            pythonActiveLines: [2],
            buckets: [
              { key: "maybeNull == null", val: "Safe fallback -> guest ✓", highlight: true },
            ],
          },
        ],
        `print(" ".join(f"S{i}" for i in range(1, 6)))`
      ),
    ],
  },
  {
    moduleNumber: 3,
    title: "03. Object-Oriented Java (OOP)",
    lessons: [
      jLesson(
        "java-07-classes-objects",
        3,
        "Classes & Objects (Blueprints & Data)",
        "hash_buckets",
        [
          {
            tag: "CONCEPT",
            title: "1. A Class Is a Blueprint; Objects Are the Built Items",
            explanation:
              "Just as one house blueprint lets a builder construct 50 separate houses with different paint colors, one `Product` class creates thousands of distinct products.",
            readoutLabel: "Class -> Instances",
            readoutValue: "1 Product class -> laptop object & mouse object",
            javaCode: `// Blueprint:
class Product { String name; int price; }
// Objects carry their own separate fields:
String p1 = "Keyboard (₹2499)";
String p2 = "Mouse (₹899)";
System.out.println(p1 + " | " + p2);`,
            javaActiveLines: [2, 4, 5],
            pythonCode: `class Product:\n    def __init__(self, n, p): self.n, self.p = n, p\nprint(Product("Mouse", 899).__dict__)`,
            pythonActiveLines: [1, 2],
            buckets: [
              { key: "Blueprint: Product", val: "Defines name + price fields" },
              { key: "Object 1 (p1)", val: "Keyboard · ₹2499", highlight: true },
              { key: "Object 2 (p2)", val: "Mouse · ₹899", highlight: true },
            ],
          },
          {
            tag: "FILL",
            title: "2. Protect Bad Values Inside Methods (Encapsulation)",
            explanation:
              "Keep important fields `private` and validate changes inside one method (`setPrice`), so nobody can accidentally set a product's price to `-500`.",
            readoutLabel: "Guarded State",
            readoutValue: "price <= 0 rejected | price > 0 accepted",
            javaCode: `int newPrice = -50;
int finalPrice = newPrice > 0 ? newPrice : 199;
System.out.println("Guarded price = ₹" + finalPrice);`,
            javaActiveLines: [2, 3],
            pythonCode: `print("Guarded:", 199 if -50 <= 0 else -50)`,
            pythonActiveLines: [1],
            buckets: [
              { key: "setPrice(-50)", val: "Blocked! Must stay > 0" },
              { key: "setPrice(199)", val: "Saved safely ✓", highlight: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "3. Two Objects Share Zero Accidental State",
            explanation:
              "Changing `p1.price` leaves `p2.price` untouched unless two variables refer to the exact same object.",
            readoutLabel: "Isolation Check",
            readoutValue: "Different objects keep independent fields",
            javaCode: `int p1Price = 999;
int p2Price = 500;
p1Price = 799; // Only p1 changed
System.out.println("p1=" + p1Price + ", p2=" + p2Price);`,
            javaActiveLines: [3, 4],
            pythonCode: `p1, p2 = {"p": 999}, {"p": 500}\np1["p"] = 799\nprint(p1, p2)`,
            pythonActiveLines: [2, 3],
            buckets: [
              { key: "p1.price", val: "799 (updated)", highlight: true },
              { key: "p2.price", val: "500 (untouched)" },
            ],
          },
        ],
        `print("Objects isolate each item state cleanly")`
      ),
      jLesson(
        "java-08-inheritance-interfaces",
        3,
        "Inheritance & Interfaces (Shared Contracts)",
        "linked_nodes",
        [
          {
            tag: "CONCEPT",
            title: "1. Interfaces Define What a Class Can Do",
            explanation:
              "Think of an interface like a USB-C plug standard: `UpiPayment` and `CardPayment` work differently inside, yet checkout calls one clean `pay(amount)` button on both!",
            readoutLabel: "Polymorphic Plug",
            readoutValue: "PaymentGateway -> pay(500) works for UPI & Card",
            javaCode: `String payMethod = "UPI";
String msg = payMethod.equals("UPI") ? "Paid via QR" : "Paid via Card";
System.out.println(msg);`,
            javaActiveLines: [1, 2, 3],
            pythonCode: `print("Paid via QR" if "UPI" == "UPI" else "Card")`,
            pythonActiveLines: [1],
            nodes: [
              { id: "gw", label: "Payment", state: "active", badge: "INTERFACE" },
              { id: "upi", label: "UpiPay()", state: "match" },
              { id: "card", label: "CardPay()", state: "match" },
            ],
          },
          {
            tag: "GROW",
            title: "2. Inheritance Reuses Shared Fields Without Copy-Paste",
            explanation:
              "Instead of copying `id` and `email` into both `Student` and `Mentor`, put shared fields in `User` once (`extends User`) and add role extras underneath.",
            readoutLabel: "Shared Parent",
            readoutValue: "User(id, email) -> Student(+batch), Mentor(+rating)",
            javaCode: `String baseRole = "User{id, email}";
String extra = " + batch='CSE-2027'";
System.out.println(baseRole + extra);`,
            javaActiveLines: [1, 2, 3],
            pythonCode: `print("User -> Student extends cleanly")`,
            pythonActiveLines: [1],
            buckets: [
              { key: "Parent: User", val: "id, name, email" },
              { key: "Child: Student", val: "inherits User + rollNo ✓", highlight: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "3. Prefer Composition & Interfaces Over Deep Trees",
            explanation:
              "If you stack 5 levels of parent-child classes, changing level 2 breaks everything below it. Keep inheritance shallow and plug behaviors in via interfaces.",
            notice: "Favor small clean interfaces (`Payable`, `Notifier`) for flexible code.",
            readoutLabel: "Clean Design",
            readoutValue: "Shallow 1-level extends + Interfaces = Easy maintenance",
            javaCode: `// Clean: Checkout depends ONLY on Payment interface, never raw card logic
String status = "200 Payment Verified via Interface";
System.out.println(status);`,
            javaActiveLines: [2, 3],
            pythonCode: `print("Clean modular interfaces")`,
            pythonActiveLines: [1],
            buckets: [
              { key: "Deep 5-level class tree", val: "Fragile & hard to change" },
              { key: "Small Interfaces ✓", val: "Flexible & easy to test", highlight: true },
            ],
          },
        ],
        `print("Interface lets checkout support UPI, Card & NetBanking easily")`
      ),
    ],
  },
  {
    moduleNumber: 4,
    title: "04. Collections, Exceptions & Modern Java",
    lessons: [
      jLesson(
        "java-09-collections-exceptions",
        4,
        "ArrayList, HashMap & Safe Exceptions",
        "hash_buckets",
        [
          {
            tag: "CONCEPT",
            title: "1. ArrayList Grows Automatically Unlike Fixed Arrays",
            explanation:
              "A plain `int[]` is locked to one fixed size. An `ArrayList` expands cleanly every time you call `.add(item)`—ideal for carts, notifications, and search results.",
            readoutLabel: "Dynamic List",
            readoutValue: "list.add('SQL'); list.add('Java'); list.add('Python'); -> size = 3",
            javaCode: `ArrayList<String> skills = new ArrayList<>();
skills.add("SQL");
skills.add("Java");
skills.add("Python");
System.out.println("Skills (" + skills.size() + "): " + skills);`,
            javaActiveLines: [1, 2, 3, 4],
            pythonCode: `skills = ["SQL", "Java", "Python"]\nprint(len(skills), skills)`,
            pythonActiveLines: [1, 2],
            buckets: [
              { key: "skills.get(0)", val: '"SQL"', highlight: true },
              { key: "skills.get(1)", val: '"Java"', highlight: true },
              { key: "skills.get(2)", val: '"Python"', highlight: true },
            ],
          },
          {
            tag: "FILL",
            title: "2. HashMap Finds Any Value in 1 Step by Key",
            explanation:
              "Instead of scanning 10,000 users one by one, put them in a `HashMap<Key, Value>`. Asking `map.get(\"prod_101\")` jumps straight to its bucket immediately.",
            readoutLabel: "Instant Lookup",
            readoutValue: 'stock.get("keyboard") -> 18 in O(1)',
            javaCode: `HashMap<String, Integer> stock = new HashMap<>();
stock.put("keyboard", 18);
stock.put("mouse", 22);
System.out.println("Keyboard stock: " + stock.getOrDefault("keyboard", 0));`,
            javaActiveLines: [1, 2, 4],
            pythonCode: `stock = {"keyboard": 18, "mouse": 22}\nprint(stock.get("keyboard", 0))`,
            pythonActiveLines: [1, 2],
            buckets: [
              { key: '"keyboard"', val: "18 (O(1) lookup) ✓", highlight: true },
              { key: '"mouse"', val: "22" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "3. Catch Bad User Input Gracefully with `try / catch`",
            explanation:
              "If someone types `'abc'` into a quantity box, `Integer.parseInt(\"abc\")` fails. Wrapping parsing in `try / catch` turns a server crash into a friendly error message.",
            readoutLabel: "Error Safety Net",
            readoutValue: "Bad input -> catch fallback instead of 500 crash",
            javaCode: `int qty = 1;
try {
  qty = Integer.parseInt("5");
} catch (Exception err) {
  qty = 1; // safe fallback
}
System.out.println("Parsed qty = " + qty);`,
            javaActiveLines: [2, 3, 4, 7],
            pythonCode: `try:\n    qty = int("5")\nexcept ValueError:\n    qty = 1\nprint(qty)`,
            pythonActiveLines: [1, 2],
            nodes: [
              { id: "try", label: "try parse", state: "active" },
              { id: "ok", label: "Success -> 5 ✓", state: "match" },
              { id: "catch", label: "catch -> fallback", state: "dim" },
            ],
          },
        ],
        `stock = {"keyboard": 18}\nprint(stock.get("keyboard", 0))`
      ),
    ],
  },
  {
    moduleNumber: 5,
    title: "05. Modern Java: Generics, Streams, Files & Threads",
    lessons: [
      jLesson(
        "java-13-generics-type-safety",
        5,
        "Generics (<T>) & Compile-Time Safety",
        "hash_buckets",
        [
          {
            tag: "CONCEPT",
            title: "1. Generics Let One Container Safely Hold Any Chosen Type",
            explanation: "Instead of writing separate `IntBox` and `StringBox` classes, `Box<T>` works for any type while catching wrong types right at compile time.",
            readoutLabel: "Type Check",
            readoutValue: "ApiResult<Order> blocks wrong payload type at compile time",
            javaCode: `class Box<T> { T value; Box(T v) { this.value = v; } }\nBox<String> nameBox = new Box<>("RoleLoop");`,
            javaActiveLines: [1, 2],
            pythonCode: `from typing import Generic, TypeVar\nT = TypeVar("T")`,
            pythonActiveLines: [1, 2],
            buckets: [
              { key: "Box<String>", val: "Stores String cleanly ✓", highlight: true },
              { key: "box.set(123)", val: "Blocked BEFORE running!" },
            ],
          },
          {
            tag: "STEP",
            title: "2. Generic Helper Methods Reuse Sort & Filter Code Across Entities",
            explanation: "A single `<T> T firstOrNull(List<T> items)` works cleanly for Users, Orders, or Tickets without duplicating null checks.",
            readoutLabel: "Zero Duplication",
            readoutValue: "1 safe helper serves all models",
            javaCode: `static <T> T firstItem(List<T> items) {\n  return items.isEmpty() ? null : items.get(0);\n}`,
            javaActiveLines: [1, 2],
            pythonCode: `def first_item(items: list):\n    return items[0] if items else None`,
            pythonActiveLines: [1, 2],
            nodes: [
              { id: "usr", label: "List<User>", state: "active" },
              { id: "fn", label: "firstItem<T>", state: "match", badge: "SAFE" },
              { id: "ord", label: "List<Order>", state: "match" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "3. Never Drop `<Type>` Brackets (Raw Lists Lose Compiler Guards!)",
            explanation: "Writing plain `List items = new ArrayList()` disables generic safety and causes runtime `ClassCastException` crashes later.",
            readoutLabel: "Always Specify Type",
            readoutValue: "List<Order> beats raw List",
            javaCode: `List<String> tags = new ArrayList<>();\ntags.add("java");`,
            javaActiveLines: [1, 2],
            pythonCode: `tags: list[str] = ["python"]`,
            pythonActiveLines: [1],
            buckets: [
              { key: "Raw ArrayList", val: "Unsafe casts!" },
              { key: "ArrayList<String>", val: "Compile-time safe ✓", highlight: true },
            ],
          },
        ],
        `def first_item(items):\n    return items[0] if items else None\nprint(first_item(["Sprint 1", "Sprint 2"]))`
      ),
      jLesson(
        "java-14-streams-lambdas",
        5,
        "Streams & Lambdas (filter / map / collect)",
        "array_pointers",
        [
          {
            tag: "CONCEPT",
            title: "1. Replace Nested Loops With Clean `stream().filter().map()` Steps",
            explanation: "Java Streams let data flow cleanly through readable stages: keep matching rows (`filter`), transform fields (`map`), and gather into a new `List`.",
            readoutLabel: "Stream Flow",
            readoutValue: "nums -> filter(>0) -> map(*2) -> List",
            javaCode: `List<Integer> active = scores.stream().filter(s -> s >= 70).map(s -> s + 5).toList();`,
            javaActiveLines: [1],
            pythonCode: `active = [s + 5 for s in scores if s >= 70]`,
            pythonActiveLines: [1],
            cells: [
              { idx: 0, val: "45 (skip)", state: "dim" },
              { idx: 1, val: "80 -> 85 ✓", state: "match" },
              { idx: 2, val: "90 -> 95 ✓", state: "match" },
            ],
          },
          {
            tag: "STEP",
            title: "2. Lambdas Pass Tiny Logic Functions Inline (`x -> x > 0`)",
            explanation: "A lambda `(item -> item.stock() > 0)` saves writing throwaway helper classes just for one filter condition.",
            readoutLabel: "Inline Function",
            readoutValue: "x -> x.stock > 0",
            javaCode: `long inStock = products.stream().filter(p -> p.stock > 0).count();`,
            javaActiveLines: [1],
            pythonCode: `in_stock = sum(1 for p in products if p["stock"] > 0)`,
            pythonActiveLines: [1],
            nodes: [
              { id: "src", label: "Stream(4)", state: "match" },
              { id: "flt", label: "filter(stock > 0)", state: "active" },
              { id: "cnt", label: "count = 3 ✓", state: "match" },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "3. Never Mutate External Lists Inside `.forEach()` Inside a Stream",
            explanation: "Modifying a shared outer list inside a stream breaks parallel runs and hides bugs. Return a clean new collection using `.toList()` or `.collect(...)` instead.",
            readoutLabel: "Pure Collectors",
            readoutValue: "toList() creates clean immutable result",
            javaCode: `List<String> emails = users.stream().map(u -> u.email.trim()).toList();`,
            javaActiveLines: [1],
            pythonCode: `emails = [u["email"].strip() for u in users]`,
            pythonActiveLines: [1],
            buckets: [
              { key: "Mutating outside list", val: "Risky!" },
              { key: "stream().toList()", val: "Pure & Safe ✓", highlight: true },
            ],
          },
        ],
        `scores = [45, 80, 90]\nprint([s + 5 for s in scores if s >= 70])`
      ),
      jLesson(
        "java-15-files-nio-resources",
        5,
        "Files, JSON & try-with-resources",
        "hash_buckets",
        [
          {
            tag: "CONCEPT",
            title: "1. Read & Write Files Cleanly Using `java.nio.file.Files`",
            explanation: "Modern Java uses `Files.readString(Path.of(...))` instead of 15 lines of legacy file stream boilerplate.",
            readoutLabel: "Clean File I/O",
            readoutValue: "Files.readString(path) reads UTF-8 safely",
            javaCode: `String data = Files.readString(Path.of("report.csv"));\nFiles.writeString(Path.of("out.txt"), "Done");`,
            javaActiveLines: [1, 2],
            pythonCode: `with open("report.csv") as f:\n    text = f.read()`,
            pythonActiveLines: [1, 2],
            nodes: [
              { id: "p", label: "Path.of()", state: "match" },
              { id: "r", label: "Files.readString()", state: "active" },
              { id: "o", label: "Closed Auto ✓", state: "match" },
            ],
          },
          {
            tag: "STEP",
            title: "2. Always Wrap Open Readers in `try (BufferedReader r = ...)`",
            explanation: "`try-with-resources` closes files and network sockets automatically even if an exception occurs midway—preventing open-file leaks on production servers.",
            readoutLabel: "Auto Cleanup",
            readoutValue: "try (...) closes resource 100% of runs",
            javaCode: `try (var reader = Files.newBufferedReader(path)) {\n  String line = reader.readLine();\n}`,
            javaActiveLines: [1, 2],
            pythonCode: `with open("report.csv") as f:\n    line = f.readline()`,
            pythonActiveLines: [1, 2],
            buckets: [
              { key: "Manual .close()", val: "Skipped on error!" },
              { key: "try-with-resources", val: "Auto Closed ✓", highlight: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "3. Watch Out: Never Read Giant 1GB Log Files All Into RAM At Once!",
            explanation: "`Files.readAllLines` puts every line in memory simultaneously (`OutOfMemoryError`). Stream line-by-line with `Files.lines(path)` cleanly!",
            readoutLabel: "Streaming Files",
            readoutValue: "O(1) RAM per line via Files.lines()",
            javaCode: `try (var lines = Files.lines(path)) {\n  long errors = lines.filter(l -> l.contains("ERROR")).count();\n}`,
            javaActiveLines: [1, 2],
            pythonCode: `with open("app.log") as f:\n    errors = sum(1 for l in f if "ERROR" in l)`,
            pythonActiveLines: [1, 2],
            buckets: [
              { key: "readAllLines(1GB)", val: "Crashes OutOfMemory!" },
              { key: "Files.lines(path)", val: "Tiny constant RAM ✓", highlight: true },
            ],
          },
        ],
        `lines = ["INFO boot", "ERROR 500 timeout", "INFO ok"]\nprint(sum(1 for x in lines if "ERROR" in x))`
      ),
      jLesson(
        "java-16-threads-completablefuture",
        5,
        "Threads & CompletableFuture Async",
        "hash_buckets",
        [
          {
            tag: "CONCEPT",
            title: "1. Run Slow I/O Tasks in Parallel Without Freezing Request Threads",
            explanation: "Calling 2 slow APIs sequentially takes `300ms + 300ms = 600ms`. Using `CompletableFuture.supplyAsync` with a dedicated `ExecutorService` (e.g., Java 21 virtual threads) runs blocking I/O in parallel (~305ms total!) instead of relying on `ForkJoinPool.commonPool()`.",
            readoutLabel: "Parallel Speedup",
            readoutValue: "600ms sequential -> 305ms parallel ✓",
            javaCode: `try (ExecutorService io = Executors.newVirtualThreadPerTaskExecutor()) {\n  var f1 = CompletableFuture.supplyAsync(() -> fetchUser(), io);\n  var f2 = CompletableFuture.supplyAsync(() -> fetchOrders(), io);\n  CompletableFuture.allOf(f1, f2).join();\n}`,
            javaActiveLines: [1, 2, 3, 4],
            pythonCode: `await asyncio.gather(fetch_user(), fetch_orders())`,
            pythonActiveLines: [1],
            nodes: [
              { id: "u", label: "Task 1: User (300ms)", state: "active" },
              { id: "o", label: "Task 2: Orders (300ms)", state: "active" },
              { id: "j", label: "Combined (~305ms ✓)", state: "match" },
            ],
          },
          {
            tag: "STEP",
            title: "2. Always Handle Async Failures Cleanly With `.exceptionally(...)`",
            explanation: "If a parallel recommendation service times out, `.exceptionally(err -> List.of())` returns a safe empty list instead of crashing the whole checkout screen.",
            readoutLabel: "Graceful Fallback",
            readoutValue: "Timeout -> empty recommendations, checkout stays 200 OK",
            javaCode: `try (ExecutorService io = Executors.newVirtualThreadPerTaskExecutor()) {\n  var recs = CompletableFuture.supplyAsync(this::loadRecs, io)\n    .exceptionally(ex -> List.of()).join();\n}`,
            javaActiveLines: [2, 3],
            pythonCode: `try:\n    recs = await load_recs()\nexcept Exception:\n    recs = []`,
            pythonActiveLines: [3, 4],
            buckets: [
              { key: "Uncaught async crash", val: "500 Checkout!" },
              { key: ".exceptionally()", val: "Graceful [] fallback ✓", highlight: true },
            ],
          },
          {
            tag: "WATCH OUT",
            title: "3. Watch Out: Never Share Unsynchronized Counters Across Threads!",
            explanation: "`count++` across 10 concurrent threads drops increments due to race conditions. Use `AtomicInteger` or database atomic updates (`WHERE stock >= qty`).",
            readoutLabel: "Thread-Safe Counter",
            readoutValue: "AtomicInteger.incrementAndGet() prevents lost writes",
            javaCode: `AtomicInteger hits = new AtomicInteger(0);\nint current = hits.incrementAndGet();`,
            javaActiveLines: [1, 2],
            pythonCode: `import threading\nlock = threading.Lock()`,
            pythonActiveLines: [2],
            buckets: [
              { key: "Plain int count++", val: "Loses updates!" },
              { key: "AtomicInteger", val: "100% Thread-Safe ✓", highlight: true },
            ],
          },
        ],
        `user, orders = ("Aarav", [101, 102])\nprint({"user": user, "count": len(orders)})`
      ),
    ],
  },
];
