export type InterviewRoundId = "aptitude" | "technical" | "managerial" | "hr";

export type TechnicalCategory = "All" | "Java" | "Python" | "SQL" | "JS/React" | "Core CS";

export interface FresherInterviewQuestion {
  id: string;
  round: InterviewRoundId;
  category: Exclude<TechnicalCategory, "All"> | "Aptitude" | "Managerial" | "HR";
  askedAt: string;
  question: string;
  interviewerTests: string;
  modelAnswer: string;
  avoidMistake: string;
}

export const INTERVIEW_ROUNDS: Array<{
  id: InterviewRoundId;
  step: string;
  label: string;
  shortLabel: string;
  summary: string;
}> = [
  {
    id: "aptitude",
    step: "Round 1",
    label: "Aptitude & Screening",
    shortLabel: "1. Aptitude",
    summary: "Quick quantitative, logical reasoning, and output-tracing questions asked in campus screening.",
  },
  {
    id: "technical",
    step: "Round 2",
    label: "Technical Round",
    shortLabel: "2. Technical",
    summary: "Real fresher technical questions across Java, Python, SQL, JavaScript/React, and Core CS (OOPS, OS, CN).",
  },
  {
    id: "managerial",
    step: "Round 3",
    label: "Managerial Round",
    shortLabel: "3. Managerial",
    summary: "Project ownership, debugging under pressure, teamwork conflicts, and real-world engineering judgment.",
  },
  {
    id: "hr",
    step: "Round 4",
    label: "HR Round",
    shortLabel: "4. HR",
    summary: "Fresher HR questions with crisp, honest scripts for self-intro, strengths, relocation, and salary.",
  },
];

export const FRESHER_INTERVIEW_QUESTIONS: FresherInterviewQuestion[] = [
  // ================= ROUND 1: APTITUDE =================
  {
    id: "apt-1",
    round: "aptitude",
    category: "Aptitude",
    askedAt: "National Campus OA · Enterprise IT · Global IT",
    question: "A product price increases by 25% and then decreases by 20%. What is the net percentage change?",
    interviewerTests: "Fast mental math without falling for the '25 - 20 = +5%' trap.",
    modelAnswer: "0% net change. Start with 100 -> +25% becomes 125 -> -20% of 125 is -25 -> back to 100. Formula: a + b + (ab/100) = 25 - 20 - 5 = 0%.",
    avoidMistake: "Never subtract percentages directly when the base value changed.",
  },
  {
    id: "apt-2",
    round: "aptitude",
    category: "Aptitude",
    askedAt: "Consulting Tech · Enterprise Services · Digital Engineering",
    question: "A train 150m long crosses a pole in 15 seconds. What is its speed in km/hr?",
    interviewerTests: "Unit conversion accuracy (m/s to km/hr).",
    modelAnswer: "Speed = 150 / 15 = 10 m/s. Multiply by 18/5 -> 10 * 18 / 5 = 36 km/hr.",
    avoidMistake: "Confusing 5/18 (km/hr -> m/s) with 18/5 (m/s -> km/hr).",
  },
  {
    id: "apt-3",
    round: "aptitude",
    category: "Aptitude",
    askedAt: "Cloud Scale Tech · Product Craft · Service OAs",
    question: "You have 8 identical-looking balls and 1 is slightly heavier. Using a balance scale, what is the minimum number of weighings needed to find the heavy ball?",
    interviewerTests: "Divide-and-conquer thinking (splitting into 3 groups, not 2).",
    modelAnswer: "2 weighings. Split into groups of 3, 3, and 2. Weigh 3 vs 3: if equal, weigh the remaining 2 (1 weighing). If unequal, take the heavier 3 and weigh 1 vs 1.",
    avoidMistake: "Splitting 4 vs 4 takes 3 weighings — always divide by 3 on a balance scale.",
  },
  {
    id: "apt-4",
    round: "aptitude",
    category: "Aptitude",
    askedAt: "Enterprise Digital OA · Service Giants",
    question: "Pipe A fills a tank in 6 hours and Pipe B empties it in 12 hours. If both are opened together, how long will it take to fill the tank?",
    interviewerTests: "Rate addition/subtraction using LCM method.",
    modelAnswer: "12 hours. Net rate = (1/6) - (1/12) = 1/12 of the tank per hour, so 12 hours total.",
    avoidMistake: "Adding the two rates instead of subtracting the emptying pipe.",
  },
  {
    id: "apt-5",
    round: "aptitude",
    category: "Aptitude",
    askedAt: "Product Craft · Specialist Tech OA · SaaS Product",
    question: "What is the output of: int x = 5; System.out.println(x++ + ++x); ?",
    interviewerTests: "Post-increment vs pre-increment evaluation order.",
    modelAnswer: "12. First x++ evaluates to 5 (then x becomes 6). Next ++x increments x to 7 and evaluates to 7. 5 + 7 = 12.",
    avoidMistake: "Assuming both increments happen before addition (which gives wrong answer 14).",
  },

  // ================= ROUND 2: TECHNICAL =================
  {
    id: "tech-java-1",
    round: "technical",
    category: "Java",
    askedAt: "Campus OA · Enterprise IT · Enterprise Services · Banks",
    question: "What is the difference between == and .equals() in Java, and why does String comparison fail with ==?",
    interviewerTests: "Memory model (Heap vs String Pool) and object reference equality.",
    modelAnswer: "`==` compares memory addresses (references), while `.equals()` compares actual content. Two `new String(\"hi\")` objects live at different heap addresses so `==` returns false, whereas `.equals()` returns true.",
    avoidMistake: "Saying `==` is only for numbers — it works on object references too, which is why bugs happen.",
  },
  {
    id: "tech-java-2",
    round: "technical",
    category: "Java",
    askedAt: "Cloud Scale Tech · E-Commerce Tech · Product Startups",
    question: "How does HashMap work internally in Java 8+, and what happens when two keys have the same hashCode?",
    interviewerTests: "Understanding of hashing, collisions, equals/hashCode contract, and O(1) vs O(log n).",
    modelAnswer: "HashMap computes `hash(key)` to pick a bucket index. If two keys collide in the same bucket, they are stored in a linked list (and converted to a balanced Red-Black Tree in Java 8+ once bucket size > 8 AND table capacity >= 64 (`MIN_TREEIFY_CAPACITY = 64`); otherwise it resizes first), giving O(1) average lookup and O(log n) worst-case.",
    avoidMistake: "Forgetting to mention that `equals()` is used inside the bucket to find the exact key.",
  },
  {
    id: "tech-java-3",
    round: "technical",
    category: "Java",
    askedAt: "Global IT · Digital Engineering · Consulting Tech",
    question: "Difference between JDK, JRE, and JVM — explain in 2 sentences.",
    interviewerTests: "Clear fundamental understanding of how Java runs.",
    modelAnswer: "JVM runs compiled `.class` bytecode on your OS. JRE = JVM + standard libraries needed to run Java apps. JDK = JRE + developer tools like `javac` compiler needed to build Java apps.",
    avoidMistake: "Mixing up JRE and JDK or reciting a long textbook paragraph.",
  },
  {
    id: "tech-py-1",
    round: "technical",
    category: "Python",
    askedAt: "Data/AI Startups · Consulting Tech · Campus OA",
    question: "What is the difference between a List, Tuple, Set, and Dictionary in Python? When do you use each?",
    interviewerTests: "Mutability, ordering, and O(1) lookup awareness.",
    modelAnswer: "List is ordered & mutable (`[]`). Tuple is ordered & immutable (`()`, safe for fixed records/dict keys). Set stores unique items with O(1) membership check (`set()` when empty; `{1, 2}` for non-empty literals — `{}` creates an empty dict). Dict stores key-value pairs with O(1) lookup (`{k: v}`).",
    avoidMistake: "Not knowing why Set/Dict lookup is O(1) while List `in` check is O(n).",
  },
  {
    id: "tech-py-2",
    round: "technical",
    category: "Python",
    askedAt: "Product Companies · Backend Interns",
    question: "Why is `def add_item(item, cart=[]):` considered a famous Python bug?",
    interviewerTests: "Mutable default argument pitfall in Python functions.",
    modelAnswer: "Default arguments are evaluated ONCE when the function is defined, not on each call. Every call shares the same list! Fix: use `cart=None` and initialize `if cart is None: cart = []` inside the function.",
    avoidMistake: "Thinking a fresh empty list is created on every function call.",
  },
  {
    id: "tech-sql-1",
    round: "technical",
    category: "SQL",
    askedAt: "All Service & Product Companies",
    question: "What is the difference between WHERE and HAVING in SQL? Give a real example.",
    interviewerTests: "SQL execution order (row filtering vs group filtering).",
    modelAnswer: "`WHERE` filters individual rows BEFORE `GROUP BY`. `HAVING` filters grouped aggregates AFTER `GROUP BY`. Example: `SELECT dept, COUNT(*) FROM employees WHERE active = true GROUP BY dept HAVING COUNT(*) > 5;`",
    avoidMistake: "Putting `COUNT(*)` or `SUM()` inside a `WHERE` clause.",
  },
  {
    id: "tech-sql-2",
    round: "technical",
    category: "SQL",
    askedAt: "Cloud Scale Tech · Consumer Tech · Product Craft · Enterprise IT",
    question: "How do you find the 2nd highest salary in an `employees` table (handling ties cleanly)?",
    interviewerTests: "Subquery / DENSE_RANK window function fluency.",
    modelAnswer: "Use `DENSE_RANK()`: `SELECT salary FROM (SELECT salary, DENSE_RANK() OVER (ORDER BY salary DESC NULLS LAST) AS rnk FROM employees WHERE salary IS NOT NULL) t WHERE rnk = 2 LIMIT 1;` — handles duplicate top salaries and NULLs cleanly unlike naive `OFFSET 1`.",
    avoidMistake: "Using `ORDER BY salary DESC LIMIT 1 OFFSET 1` without `DISTINCT` (fails if two people share the #1 salary).",
  },
  {
    id: "tech-js-1",
    round: "technical",
    category: "JS/React",
    askedAt: "Frontend & Full-Stack Freshers",
    question: "Explain the JavaScript Event Loop (Call Stack, Microtasks like Promises vs Macrotasks like setTimeout).",
    interviewerTests: "Async execution order in browser/Node.js.",
    modelAnswer: "JS runs synchronous code on the Call Stack first. When empty, the Event Loop drains ALL Microtasks (Promise `.then`, `await`) BEFORE running the next Macrotask (`setTimeout`, DOM events). So `Promise.resolve().then(...)` always logs before `setTimeout(..., 0)`.",
    avoidMistake: "Thinking `setTimeout(fn, 0)` runs immediately before resolved Promises.",
  },
  {
    id: "tech-js-2",
    round: "technical",
    category: "JS/React",
    askedAt: "Startups · Product Frontend Rounds",
    question: "Why should you never use array index as a React `key` when a list can be reordered or deleted?",
    interviewerTests: "React reconciliation and DOM/state preservation.",
    modelAnswer: "React matches elements by `key`. If item 0 is deleted, item 1 becomes index 0 — React reuses the old component state (like typed input values) on the wrong item. Always use a stable unique ID like `item.id`.",
    avoidMistake: "Saying 'React just gives a console warning' without explaining the state bug.",
  },
  {
    id: "tech-cs-1",
    round: "technical",
    category: "Core CS",
    askedAt: "All Campus Technical Interviews",
    question: "Explain the 4 pillars of OOPS with one real-world software example (not just Car/Animal).",
    interviewerTests: "Practical engineering understanding of OOPS.",
    modelAnswer: "In a Payment system: Encapsulation hides private card tokens inside `PaymentAccount`; Abstraction exposes a clean `pay(amount)` interface; Inheritance shares common receipt logic across `UpiPayment` and `CardPayment`; Polymorphism lets `checkout(PaymentMethod p)` call `p.pay()` without knowing which concrete method it is.",
    avoidMistake: "Only repeating 'Dog extends Animal' without connecting it to real code maintainability.",
  },
  {
    id: "tech-cs-2",
    round: "technical",
    category: "Core CS",
    askedAt: "Product & Cloud Engineering Rounds",
    question: "What happens step-by-step when you type `https://www.roleloop.in` in your browser and press Enter?",
    interviewerTests: "End-to-end networking (DNS, TCP/TLS, HTTP, rendering).",
    modelAnswer: "1) Browser resolves domain to IP via DNS cache/resolver. 2) Opens a TCP connection + TLS handshake for HTTPS encryption. 3) Sends an HTTP GET request. 4) Server returns HTML/CSS/JS. 5) Browser parses DOM + CSSOM, runs JS, and paints the page.",
    avoidMistake: "Skipping DNS or HTTPS/TLS handshake.",
  },

  // ================= ROUND 3: MANAGERIAL =================
  {
    id: "mgr-1",
    round: "managerial",
    category: "Managerial",
    askedAt: "All Managerial & Tech-Lead Rounds",
    question: "Walk me through your best project. What was the hardest bug you faced and how did you debug it?",
    interviewerTests: "Real ownership vs copied GitHub repo, plus structured debugging habits.",
    modelAnswer: "Use STAR: State the user problem & stack in 20 seconds -> explain ONE specific bug (e.g., race condition during flash-sale checkout or mobile layout overflow) -> how you reproduced it with logs/tests -> the exact fix and measurable result (e.g., 0 failed orders across tests).",
    avoidMistake: "Reading out your tech stack list without explaining a single real decision or bug you solved.",
  },
  {
    id: "mgr-2",
    round: "managerial",
    category: "Managerial",
    askedAt: "Campus OA · Enterprise IT · Product Managers",
    question: "Suppose you are assigned a feature in a framework or language you have never used before, and the deadline is 5 days. What do you do?",
    interviewerTests: "Learnability, proactivity, and communication under ambiguity.",
    modelAnswer: "Day 1: Read official docs + inspect 2 existing files in the repo to match team conventions, then break the task into small milestones. If blocked for more than 30-45 minutes, ask a specific question showing what I already tried. Deliver a working MVP by Day 3 and use Days 4-5 for edge cases and tests.",
    avoidMistake: "Saying 'I will stay silent and Google for 4 days' or 'I will ask someone else to do it'.",
  },
  {
    id: "mgr-3",
    round: "managerial",
    category: "Managerial",
    askedAt: "Consulting Tech · Enterprise Services · Startups",
    question: "Tell me about a time you disagreed with a teammate during a college or sprint project.",
    interviewerTests: "Maturity, ego-free collaboration, and data-driven decision making.",
    modelAnswer: "Describe a technical disagreement (e.g., database schema or UI flow). Emphasize that you listened to their concern first, compared both approaches using pros/cons or a quick prototype, aligned on the option best for the user & deadline, and delivered together without ego.",
    avoidMistake: "Blaming the teammate or saying 'I never had any disagreement'.",
  },
  {
    id: "mgr-4",
    round: "managerial",
    category: "Managerial",
    askedAt: "Product & Service Delivery Managers",
    question: "If a critical bug happens right before a Friday release and you realize you cannot finish both the new feature and the bug fix, how do you prioritize?",
    interviewerTests: "Production stability mindset and transparent communication.",
    modelAnswer: "Fix the critical bug first — shipping broken production code hurts real users more than delaying a non-critical feature. Communicate early to the manager with a clear tradeoff: 'Bug fix ships today with tests; new feature ships Monday.'",
    avoidMistake: "Rushing both without tests or hiding the delay until Friday evening.",
  },

  // ================= ROUND 4: HR =================
  {
    id: "hr-1",
    round: "hr",
    category: "HR",
    askedAt: "Every Fresher HR Interview",
    question: "Tell me about yourself.",
    interviewerTests: "Clarity, confidence, and structured 60-second communication.",
    modelAnswer: "Keep it to 60 seconds (Present -> Proof -> Future): 'I am a final-year B.Tech/BCA student focused on full-stack development with Java/Python and SQL. Recently I built and tested an end-to-end commerce sprint project handling checkout edge cases and automated tests. I am excited to join your engineering team where I can ship reliable features and grow fast.'",
    avoidMistake: "Reciting family background, 10th-grade marks, or speaking for 4 minutes straight.",
  },
  {
    id: "hr-2",
    round: "hr",
    category: "HR",
    askedAt: "Campus OA · Global IT · Enterprise IT · Startups",
    question: "Why should we hire you as a fresher over other candidates?",
    interviewerTests: "Self-awareness and real proof of readiness.",
    modelAnswer: "Focus on proof + low ramp-up time: 'Beyond college coursework, I have practiced real sprint workflows — writing clean code, debugging APIs/SQL, and testing edge cases before submitting. I learn fast, take ownership of bugs, and can contribute to team tickets early without hand-holding.'",
    avoidMistake: "Generic clichés like 'I am very hardworking and a fast learner' with zero concrete proof.",
  },
  {
    id: "hr-3",
    round: "hr",
    category: "HR",
    askedAt: "All Campus HR Rounds",
    question: "What is your biggest weakness?",
    interviewerTests: "Honesty and active self-improvement (not fake perfectionism).",
    modelAnswer: "Pick a real, fixable habit + show your system: 'Earlier I used to jump straight into coding without mapping edge cases first, which cost extra debugging time. Now I write a 3-bullet test checklist before coding every task, which cut my rework significantly.'",
    avoidMistake: "Saying 'I work too hard' or 'I am a perfectionist' — HR hears that 50 times a day.",
  },
  {
    id: "hr-4",
    round: "hr",
    category: "HR",
    askedAt: "Service & MNC HR Rounds",
    question: "Are you comfortable with relocation, hybrid work, or working in a new tech stack?",
    interviewerTests: "Flexibility and genuine interest in the role.",
    modelAnswer: "Give a clear, positive, grounded answer: 'Yes, I am open to relocating and collaborating in-office with the team. As a fresher, my priority is learning strong engineering practices and delivering value on whichever stack the team uses.'",
    avoidMistake: "Hesitating or sounding uncertain when you actually want the offer.",
  },
  {
    id: "hr-5",
    round: "hr",
    category: "HR",
    askedAt: "All HR Interviews",
    question: "Do you have any questions for us?",
    interviewerTests: "Curiosity and genuine preparation.",
    modelAnswer: "Always ask 1–2 thoughtful questions: '1) What does the first 90 days look like for a fresher joining this team? 2) What habits separate your top-performing junior engineers from average ones?'",
    avoidMistake: "Saying 'No, I have no questions' — it signals low interest.",
  },
];
