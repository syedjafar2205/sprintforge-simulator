import { PLAIN_ENGLISH_GLOSSARY } from "./plain-english";

export interface HelpActionLink {
  label: string;
  href?: string;
  action?: "open_support" | "open_pricing";
  suggestQuery?: string;
}

export interface HelpUserContext {
  studentName?: string;
  activeRoleName?: string;
  projectNumber?: number;
  isPro?: boolean;
}

export interface HelpReply {
  title: string;
  steps: string[];
  hinglishTip?: string;
  actions?: HelpActionLink[];
  mode?: "llm" | "smart_local";
}

export interface QuickHelpChip {
  label: string;
  query: string;
}

interface HelpKnowledgeEntry {
  id: string;
  phrases: string[];
  keywords: string[];
  title: string;
  steps: string[];
  hinglishTip: string;
  actions?: HelpActionLink[];
  boostPaths?: string[];
}

const SYNONYM_MAP: Record<string, string> = {
  cost: "price",
  fees: "price",
  fee: "price",
  money: "price",
  rupee: "price",
  rupees: "price",
  inr: "price",
  pay: "price",
  payment: "price",
  upgrade: "pro",
  subscription: "pro",
  unlocking: "unlock",
  unlocked: "unlock",
  locked: "lock",
  submitting: "submit",
  submitted: "submit",
  starting: "start",
  started: "start",
  beginners: "beginner",
  topics: "topic",
  lessons: "lesson",
  courses: "course",
  modules: "topic",
  roles: "role",
  switching: "switch",
  changing: "switch",
  change: "switch",
  exams: "exam",
  tests: "test",
  testing: "test",
  errors: "error",
  failing: "fail",
  failed: "fail",
  bug: "error",
  bugs: "error",
  issue: "error",
  stuck: "hint",
  helpme: "help",
  resume: "portfolio",
  cv: "portfolio",
  certificate: "cert",
  certificates: "cert",
  pdf: "cert",
  download: "cert",
  rooms: "room",
  squads: "squad",
  teammates: "squad",
  wifi: "wifi",
  network: "wifi",
  ip: "wifi",
  phone: "mobile",
  android: "mobile",
  iphone: "mobile",
  otp: "login",
  signin: "login",
  signup: "login",
  register: "login",
  account: "login",
  google: "login",
  password: "password",
  forgot: "password",
  audit: "audit",
  ci: "audit",
  gate: "audit",
  quality: "audit",
  security: "audit",
  standups: "standup",
  interview: "interview",
  interviews: "interview",
  placement: "placement",
  placements: "placement",
  job: "placement",
  jobs: "placement",
  recruiter: "placement",
  hiring: "placement",
  monaco: "editor",
  ide: "editor",
  zip: "editor",
  codespaces: "editor",
  paste: "paste",
  copy: "paste",
  cheat: "paste",
};

const STOP_WORDS = new Set([
  "how",
  "do",
  "i",
  "can",
  "we",
  "you",
  "me",
  "my",
  "the",
  "a",
  "an",
  "is",
  "are",
  "was",
  "to",
  "of",
  "in",
  "on",
  "for",
  "with",
  "about",
  "this",
  "that",
  "it",
  "what",
  "where",
  "when",
  "why",
  "please",
  "tell",
  "show",
  "explain",
  "does",
  "did",
  "will",
  "need",
  "want",
]);

function normalizeTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9₹+\s-]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((tok) => SYNONYM_MAP[tok] ?? tok)
    .filter((tok) => !STOP_WORDS.has(tok));
}

const HELP_KNOWLEDGE_BASE: HelpKnowledgeEntry[] = [
  {
    id: "start-day1",
    phrases: ["start day 1", "how to start", "new user", "first time", "where do i start"],
    keywords: ["start", "begin", "first", "beginner", "day1", "day", "onboarding"],
    title: "How to Complete Day 1 in 3 Easy Steps",
    steps: [
      "1. Pick Project #1 (ShopFast Commerce) and pick a starter role like Backend or Frontend.",
      "2. Open Visual Learning Hub and watch Lesson 1 (3 short animated steps, ~3 minutes).",
      "3. Open My Role Workspace, edit the starter code, tap Run Unit Tests, and click Submit Work.",
    ],
    hinglishTip:
      "Sabse pehle Project #1 choose karo, Visual Learning Hub mein 3-min animation dekho, aur Workspace mein code run karke Submit Work dabao!",
    actions: [
      { label: "Watch Visual Lesson 1", href: "/learn" },
      { label: "Open Workspace", href: "/workspace" },
    ],
  },
  {
    id: "topics-learn",
    phrases: ["browse topics", "visual learning", "all topics", "where are topics"],
    keywords: ["topic", "lesson", "visual", "course", "track", "curriculum", "learn"],
    boostPaths: ["/learn"],
    title: "Using Visual Learning Hub & Topics",
    steps: [
      "1. Tap the bright yellow 'Browse Topics' button at the top of Visual Learning Hub to jump straight to any module or lesson.",
      "2. Track 1 (SQL & Databases — 57 lessons) is 100% FREE from Day 1.",
      "3. Tracks 2–12 (Java, Python, System Design, React, DevOps, ML, LLM) unlock with RoleLoop Pro (₹199/mo).",
    ],
    hinglishTip:
      "Upar yellow 'Browse Topics' button dabao saare modules dekhne ke liye. Track 1 (SQL) bilkul free hai; baaki 11 tracks Pro (₹199/mo) mein khulte hain.",
    actions: [
      { label: "Open Visual Learning Hub", href: "/learn" },
      { label: "See Pro Plan (₹199/mo)", action: "open_pricing" },
    ],
  },
  {
    id: "submit-workspace",
    phrases: ["submit day 1", "submit work", "how to submit", "workspace task", "complete task"],
    keywords: ["submit", "workspace", "task", "check", "solve", "daily"],
    boostPaths: ["/workspace"],
    title: "How to Solve & Submit Today's Workspace Task",
    steps: [
      "1. Read the short problem summary and 3 checklist steps under 'What You Need to Do'.",
      "2. Edit the code inside the dark editor on the right and tap 'Run Code' or 'Run Unit Tests'.",
      "3. Once tests look good, click 'Submit Work' below the editor to save your progress and mark Day 1 complete.",
    ],
    hinglishTip:
      "Left side mein task padho, right side editor mein code likho, aur 'Run Unit Tests' check karke neeche 'Submit Work' dabao.",
    actions: [{ label: "Go to My Role Workspace", href: "/workspace" }],
  },
  {
    id: "super-hint",
    phrases: ["super hint", "i am stuck", "not passing", "code failing", "expected result"],
    keywords: ["hint", "error", "fail", "wrong", "stuck", "bug", "issue", "fix"],
    boostPaths: ["/workspace"],
    title: "Stuck on a Task or Failing Tests?",
    steps: [
      "1. Tap the glowing yellow 'Super Hint' button near the top right of your Workspace task.",
      "2. Read the step-by-step fix and working example inside Super Hint — it explains the exact edge case your code missed.",
      "3. Update your code in the editor, tap 'Run Unit Tests', and submit again.",
    ],
    hinglishTip:
      "Agar check fail ho raha hai toh upar yellow 'Super Hint' button dabao — usmein exact reason aur working example mil jayega.",
    actions: [{ label: "Open Workspace", href: "/workspace" }],
  },
  {
    id: "switch-role",
    phrases: ["switch role", "change role", "explore other roles", "14 roles"],
    keywords: ["role", "switch", "backend", "frontend", "qa", "devops", "14"],
    boostPaths: ["/workspace", "/flow"],
    title: "Choosing or Switching Between 14 Team Roles",
    steps: [
      "1. Tap 'Explore Other Roles' at the top right of My Role Workspace.",
      "2. On Free Starter, you work through Days 1–5 on your chosen role (and unlock multi-role switching after Sprint 1 or with Pro).",
      "3. With RoleLoop Pro or a Campus code, you can switch across all 14 IT team roles anytime.",
    ],
    hinglishTip:
      "Workspace ke upar 'Explore Other Roles' button se aap roles dekh aur switch kar sakte ho. Pro ya Campus account mein saare 14 roles open rehte hain.",
    actions: [
      { label: "Open Workspace", href: "/workspace" },
      { label: "See 14-Role Delivery Flow", href: "/flow" },
    ],
  },
  {
    id: "day2-unlock",
    phrases: ["day 2 unlock", "next day", "when does day 2", "4 am"],
    keywords: ["day2", "tomorrow", "unlock", "04:00", "wait", "pace", "fast", "bonus"],
    boostPaths: ["/workspace"],
    title: "When Does Day 2 (Next Day) Unlock?",
    steps: [
      "1. Each project runs on a 5-day Express pace (~15–20 mins/day) so beginners finish a full project by Day 5.",
      "2. Right after passing today's task, click 'Unlock Day N+1 Now' when available for self-paced advance — otherwise Day 2 unlocks at 04:00 AM IST.",
      "3. While waiting, you can practice free snippets in Coding Playground or watch Visual Lessons.",
    ],
    hinglishTip:
      "Aaj ka task pass hone ke baad agar fast-track unlock button dikhe toh turant next day khol sakte ho, warna kal subah 4 AM IST par unlock hoga.",
    actions: [
      { label: "Practice in Playground", href: "/playground" },
      { label: "Watch Visual Lessons", href: "/learn" },
    ],
  },
  {
    id: "code-audit",
    phrases: ["code audit", "ci gate", "quality gate", "security grade"],
    keywords: ["audit", "grade", "coverage", "reliability", "owasp", "quality"],
    boostPaths: ["/workspace"],
    title: "How 2. Code Audit & CI Gate Works",
    steps: [
      "1. Click the '2. Code Audit & CI Gate' tab at the top of My Role Workspace.",
      "2. It scans your code for security issues, unhandled errors, and test pass status.",
      "3. Run unit tests in Daily Work first, then click 'Re-run Audit Scan' to confirm Grade A before shipping.",
    ],
    hinglishTip:
      "Workspace ke second tab '2. Code Audit & CI Gate' mein aapke code ka security aur quality check hota hai.",
    actions: [{ label: "Open Code Audit Tab", href: "/workspace?tab=quality" }],
  },
  {
    id: "standup-chat",
    phrases: ["squad chat", "daily standup", "peer review", "team chat"],
    keywords: ["standup", "chat", "squad", "message", "review", "peer"],
    boostPaths: ["/workspace"],
    title: "Using Standup & Squad Chat Tabs",
    steps: [
      "1. Open 'Standup' in Workspace to share what you finished today and see what your 14-slot squad shipped.",
      "2. Open 'Squad Chat' to discuss blockers or review teammate tasks.",
      "3. Note: Team Standup, Squad Chat, and Mock Interview unlock with RoleLoop Pro (₹199/mo).",
    ],
    hinglishTip:
      "Standup aur Squad Chat tabs Pro (₹199/mo) mein unlock hote hain taaki aap apni 14-member squad ke saath daily progress share kar sako.",
    actions: [
      { label: "Open Standup Tab", href: "/workspace?tab=standups" },
      { label: "Upgrade to Pro (₹199/mo)", action: "open_pricing" },
    ],
  },
  {
    id: "mock-interview",
    phrases: ["mock interview", "interview prep", "interview questions"],
    keywords: ["interview", "mock", "hr", "viva"],
    boostPaths: ["/workspace", "/playground"],
    title: "Mock Interview & 120 Interview Coding Qs",
    steps: [
      "1. In Workspace, open the 'Mock Interview' tab to practice role-specific behavioral and architecture answers.",
      "2. In Coding Playground, switch 'Practice Workspace' to 'Coding Qs · Interview Bank' for 120 auto-tested Java, Python & SQL questions.",
      "3. Both unlock with RoleLoop Pro (₹199/mo) or a Campus license.",
    ],
    hinglishTip:
      "Workspace mein 'Mock Interview' tab aur Playground mein '120 Coding Qs' placement preparation ke liye Pro plan mein milte hain.",
    actions: [
      { label: "Open Coding Playground", href: "/playground" },
      { label: "See Pro Plan", action: "open_pricing" },
    ],
  },
  {
    id: "playground",
    phrases: ["coding playground", "5-line", "run code", "first program"],
    keywords: ["playground", "console", "compile", "run", "program", "5-line", "snippet", "editor"],
    boostPaths: ["/playground"],
    title: "Using Coding Playground (Free Browser IDE)",
    steps: [
      "1. Open Coding Playground from the left sidebar.",
      "2. Pick your language (Java 17, Python 3.12, JS/TS, SQL, or HTML/CSS) — all 5 consoles are 100% FREE.",
      "3. Tap one of the 'First 5-Line Programs' buttons for an instant starter, then tap 'Run Code' to see live output.",
    ],
    hinglishTip:
      "Coding Playground mein Java, Python, JS, SQL ya HTML select karke 'First 5-Line Programs' button dabao aur turant 'Run Code' check karo.",
    actions: [{ label: "Open Coding Playground", href: "/playground" }],
  },
  {
    id: "exams-bank",
    phrases: ["coding exam", "40 exams", "120 questions", "auto-graded"],
    keywords: ["exam", "40", "120", "question", "oa", "challenge"],
    boostPaths: ["/playground"],
    title: "40 Auto-Graded Exams & 120 Interview Qs",
    steps: [
      "1. In Coding Playground, change the 'Practice Workspace' dropdown at top left to 'Coding Exam' or 'Coding Qs · Interview Bank'.",
      "2. Free Starter lets you browse all 40 exams & 120 questions.",
      "3. Upgrade to RoleLoop Pro (₹199/mo) to run hidden test cases and save verified exam scores to your portfolio.",
    ],
    hinglishTip:
      "Coding Playground ke dropdown se 40 Exams aur 120 Interview Qs browse kar sakte ho — test evaluation Pro (₹199/mo) se unlock hoti hai.",
    actions: [
      { label: "Browse Exams & Qs", href: "/playground" },
      { label: "Unlock Pro (₹199/mo)", action: "open_pricing" },
    ],
  },
  {
    id: "squad-room",
    phrases: ["squad room", "auto join", "join room", "open rooms", "ai coworker"],
    keywords: ["room", "squad", "join", "auto-join", "coworker", "slot", "14-slot", "private"],
    boostPaths: ["/"],
    title: "How 14-Slot Daily Squad Rooms Work",
    steps: [
      "1. Each room holds 14 seats across different engineering roles.",
      "2. Tap 'Auto-Join Best Room' in Lobby to enter an open squad right away — AI coworkers cover any empty seats so you never wait.",
      "3. Want to code with classmates? Switch to the 'College Code' tab or create a Private squad (Pro).",
    ],
    hinglishTip:
      "Lobby mein 'Auto-Join Best Room' dabao — khali seats AI coworkers fill karte hain taaki aap bina wait kiye Day 1 start kar sako.",
    actions: [{ label: "Go to Lobby", href: "/" }],
  },
  {
    id: "pricing-pro",
    phrases: ["how much", "pro plan", "199", "free vs pro", "what is free", "why locked"],
    keywords: ["price", "pro", "free", "lock", "trial", "5-day", "razorpay", "billing", "199"],
    title: "What Is Free vs RoleLoop Pro (₹199/mo)?",
    steps: [
      "• FREE (5-Day Starter): Project #1 (Days 1–5), Visual Track 1 (57 SQL lessons), and all 5 Coding Playground consoles.",
      "• PRO (₹199/mo): All 100 real projects, all 14 IT roles, all 12 Visual Tracks (414 lessons), 40 Coding Exams, 120 Interview Qs, Company Tools, and your live Verified Portfolio.",
      "• Tap 'Switch to Pro' in the top bar anytime to pay safely via Razorpay (UPI/Card).",
    ],
    hinglishTip:
      "Free Starter mein Project #1 (5 din), 57 SQL visual lessons, aur Coding Playground milta hai. ₹199/mo Pro se saare 100 projects, 414 lessons, aur Exams khulte hain.",
    actions: [{ label: "View Plans & Upgrade", action: "open_pricing" }],
  },
  {
    id: "college-wifi-code",
    phrases: ["wifi limit", "ip limit", "campus code", "shared wifi", "campus event"],
    keywords: ["wifi", "campus", "code", "exceeded", "college"],
    title: "Shared College Wi-Fi & Campus Event Codes",
    steps: [
      "1. If several students register on the same college Wi-Fi, free trial IP limits can trigger.",
      "2. Enter the Campus Event Code shared by your teacher/coordinator (e.g. VIT-2026) during onboarding or on the Plan screen to bypass the shared-Wi-Fi limit free.",
      "3. If your college isn't listed yet, upgrade to Pro (₹199/mo) or email support@roleloop.in.",
    ],
    hinglishTip:
      "College Wi-Fi par IP limit aaye toh coordinator ka diya Campus Event Code enter karo — limit turant bypass ho jayegi.",
    actions: [
      { label: "View Plan Screen", href: "/pricing" },
      { label: "Message Support", action: "open_support" },
    ],
  },
  {
    id: "portfolio-cert",
    phrases: ["verified portfolio", "resume bullets", "pdf certificate", "recruiter link"],
    keywords: ["portfolio", "cert", "recruiter", "badge", "shipped", "ats", "jd"],
    boostPaths: ["/portfolio"],
    title: "Verified Portfolio, ATS Resume & PDF Certificate",
    steps: [
      "1. Open 'Verified Portfolio' in the left sidebar anytime.",
      "2. Use 'Copy Recruiter Link', 'Copy ATS Resume Bullets', or 'Save / Print PDF Certificate' at the top of your portfolio.",
      "3. On Day 5 completion, you also unlock a Shareable Shipped Badge card.",
    ],
    hinglishTip:
      "Left sidebar mein 'Verified Portfolio' kholke aap apna recruiter link copy kar sakte ho aur Day 5 complete hone par PDF certificate print/save kar sakte ho.",
    actions: [{ label: "Open Verified Portfolio", href: "/portfolio/priya_strict" }],
  },
  {
    id: "sidebar-tools",
    phrases: ["more company tools", "100-project roadmap", "delivery flow", "company tools"],
    keywords: ["sidebar", "menu", "roadmap", "flow", "tools", "100"],
    title: "Finding Roadmap, Delivery Flow & Company Tools",
    steps: [
      "1. The left sidebar highlights your 5 main daily pages at the top.",
      "2. Click 'More Company Tools (4)' at the bottom of the menu to open Delivery Flow, 100-Project Roadmap, Company Tools, and Plan & Billing.",
      "3. On mobile phones, tap the menu button (≡) at the top left to open the sidebar.",
    ],
    hinglishTip:
      "Left menu mein 'More Company Tools' kholne par 100-Project Roadmap, Delivery Flow, Company Tools aur Billing milte hain.",
    actions: [
      { label: "100-Project Roadmap", href: "/workspace?tab=roadmap" },
      { label: "14-Role Delivery Flow", href: "/flow" },
    ],
  },
  {
    id: "editor-modes",
    phrases: ["smart editor", "expand editor", "zip download", "auto save"],
    keywords: ["editor", "monaco", "expand", "fullscreen", "reset", "save", "draft"],
    boostPaths: ["/workspace"],
    title: "Code Editor Controls (Smart Editor, Expand & Reset)",
    steps: [
      "1. Your code saves automatically in your browser as you type (Auto-save).",
      "2. Tap 'Smart Editor' on desktop for VS Code-style syntax highlighting, or 'Expand Editor' above the task to make the coding window full width.",
      "3. Want a clean start? Click 'Reset' inside the top-right bar of the editor.",
    ],
    hinglishTip:
      "Aapka code automatically save hota rehta hai. Editor bada karne ke liye 'Expand Editor' aur wapas shuru karne ke liye 'Reset' dabao.",
    actions: [{ label: "Open Workspace", href: "/workspace" }],
  },
  {
    id: "copy-paste-guard",
    phrases: ["copy paste", "anti paste", "plagiarism", "copied code"],
    keywords: ["paste", "plagiarism", "detection", "typing", "cheat"],
    title: "Why Does RoleLoop Track Copy-Paste?",
    steps: [
      "1. Recruiters trust RoleLoop portfolios because solutions are genuinely written, not blindly pasted from ChatGPT.",
      "2. You can still reference Super Hint or notes — just type your solution cleanly in your own words inside the editor.",
      "3. Clean typing metrics boost your Reliability & Anti-Cheat verification badge for placements.",
    ],
    hinglishTip:
      "Recruiters ko asli coding proof dikhane ke liye RoleLoop copy-paste check karta hai — code khud type karne se aapka trust score high rehta hai.",
  },
  {
    id: "mobile-phone",
    phrases: ["on mobile", "android phone", "small screen", "mobile view"],
    keywords: ["mobile", "screen", "responsive", "scroll", "tab", "drawer"],
    title: "Tips for Using RoleLoop on Mobile Phones",
    steps: [
      "1. Inside Workspace, use the 'All | Ticket | Code & Output' pill toggle above the brief to switch smoothly between reading the task and typing code.",
      "2. Tap the top-left ≡ menu icon to open navigation anytime.",
      "3. You can drag this 'Ask Help' button to any corner that keeps your code clearly visible.",
    ],
    hinglishTip:
      "Phone par Workspace mein 'Ticket' aur 'Code & Output' toggle use karo, aur is 'Ask Help' button ko drag karke side mein rakh sakte ho.",
  },
  {
    id: "auth-login",
    phrases: ["forgot password", "email otp", "google sign in", "github username", "login issue"],
    keywords: ["login", "password", "gmail", "github", "verify", "signout"],
    title: "Sign In, Password Reset & Optional GitHub Handle",
    steps: [
      "1. You can sign in using Email + Password, 6-digit Email OTP verification, or Google Sign-In.",
      "2. Beginners don't need GitHub — RoleLoop automatically generates a clean handle from your name/email.",
      "3. Forgot your password? Use the Reset Password option on the Sign In popup.",
    ],
    hinglishTip:
      "Login karne ke liye Google Sign-In ya Email + Password use karo. GitHub account zaroori nahi hai!",
    actions: [{ label: "Contact Support", action: "open_support" }],
  },
  {
    id: "placement-job",
    phrases: ["get a job", "recruiter shortlist", "campus placement", "jd matcher"],
    keywords: ["placement", "jd", "match", "shortlist", "company", "hire"],
    title: "How RoleLoop Helps You Get Shortlisted for Jobs",
    steps: [
      "1. Finish 5-day projects (aim for the 4-project 30-Day Placement Track) to collect real verified deliverables and passing code audits.",
      "2. Open 'Verified Portfolio' to paste a real company's Job Description into the JD Matcher and export ATS resume bullets.",
      "3. Partner colleges share Recruiter Shortlist boards ranking students by verified project proof & exam scores.",
    ],
    hinglishTip:
      "5-din ke projects complete karke Verified Portfolio mein resume bullets aur JD Matcher use karo — isse placement interviews mein solid proof milta hai.",
    actions: [{ label: "Preview Verified Portfolio", href: "/portfolio/priya_strict" }],
  },
  {
    id: "java-python-sql-help",
    phrases: ["how to run java", "how to run python", "how to write sql", "syntax help"],
    keywords: ["java", "python", "sql", "html", "css", "javascript", "typescript", "query", "select"],
    title: "Quick Guide: Java, Python, SQL & JS in Browser",
    steps: [
      "1. SQL: Runs real SQL tables in your browser (try Track 1 Visual Lessons first — it's free!).",
      "2. Python & JS/TS: Run live in your browser with zero setup (Python takes ~2 seconds on first load while WebAssembly boots).",
      "3. Java 17: Needs a `public class Main` and `public static void main(String[] args)` method — tap a 5-line starter in Playground to see the exact template!",
    ],
    hinglishTip:
      "SQL, Python aur JS seedha browser mein chalte hain. Java run karne ke liye Playground ka 5-line template use karo.",
    actions: [
      { label: "Open Coding Playground", href: "/playground" },
      { label: "Watch Track 1 SQL Visuals", href: "/learn" },
    ],
  },
  {
    id: "tour-guide",
    phrases: ["take a tour", "page tour", "walkthrough", "show buttons"],
    keywords: ["tour", "walkthrough", "guide", "explain", "buttons"],
    title: "Interactive Page Tours Are Everywhere",
    steps: [
      "1. Look for the 'Tour' button with a compass icon in the header bar of Lobby, Visual Hub, Playground, Workspace, Delivery Flow, Company Tools, and Portfolio.",
      "2. Clicking 'Tour' spotlights each main button step by step so you always know what to click next.",
    ],
    hinglishTip:
      "Har page ke top bar mein 'Tour' button hai — use dabake aap har button ka matlab step-by-step dekh sakte ho.",
  },
];

function isGreeting(q: string): boolean {
  const clean = q.trim().toLowerCase().replace(/[!.,?]+/g, "");
  return /^(hi+|hello+|hey+|helo+|hola|namaste|hii+|good\s+(morning|afternoon|evening)|yo|sup)$/.test(
    clean
  );
}

function isCapabilityQuestion(q: string): boolean {
  const clean = q.trim().toLowerCase();
  return (
    /^(help|help me|who are you|what are you|what can you do|can you help me|how do you work)\??$/.test(
      clean
    ) ||
    clean.includes("what can you do") ||
    clean.includes("who are you")
  );
}

function isThanksOrBye(q: string): boolean {
  const clean = q.trim().toLowerCase().replace(/[!.,?]+/g, "");
  return /^(thanks|thank you|thx|ty|ok|okay|cool|great|nice|awesome|got it|bye|goodbye|ok thanks)$/.test(
    clean
  );
}

function getPageName(pathname: string): string {
  if (pathname.startsWith("/learn")) return "Visual Learning Hub";
  if (pathname.startsWith("/workspace")) return "My Role Workspace";
  if (pathname.startsWith("/playground")) return "Coding Playground";
  if (pathname.startsWith("/flow")) return "Delivery Flow";
  if (pathname.startsWith("/tools")) return "Company Tools";
  if (pathname.startsWith("/portfolio")) return "Verified Portfolio";
  if (pathname.startsWith("/pricing")) return "Plans & Billing";
  return "Lobby";
}

export function getQuickHelpChipsForPath(pathname: string): QuickHelpChip[] {
  if (pathname.startsWith("/learn")) {
    return [
      { label: "Where are all topics?", query: "topics" },
      { label: "Why are Java/Python locked?", query: "free vs pro" },
      { label: "How do I practice this code?", query: "playground" },
    ];
  }
  if (pathname.startsWith("/workspace")) {
    return [
      { label: "How do I submit Day 1?", query: "How do I submit Day 1?" },
      { label: "Stuck on failing tests", query: "super hint failing" },
      { label: "When does Day 2 unlock?", query: "day 2 unlock" },
    ];
  }
  if (pathname.startsWith("/playground")) {
    return [
      { label: "How do I run code?", query: "run code playground" },
      { label: "How do Exams & 120 Qs unlock?", query: "40 exams 120 questions" },
      { label: "Where are 5-line starters?", query: "5-line" },
    ];
  }
  if (pathname.startsWith("/flow")) {
    return [
      { label: "How do 14 roles connect?", query: "switch role 14" },
      { label: "How do I start Day 1?", query: "start day 1" },
      { label: "Go back to coding", query: "submit workspace" },
    ];
  }
  if (pathname.startsWith("/tools")) {
    return [
      { label: "How do Company Tools work?", query: "company tools" },
      { label: "How do I submit tasks?", query: "submit workspace" },
      { label: "See 14-Role Flow", query: "delivery flow" },
    ];
  }
  if (pathname.startsWith("/portfolio")) {
    return [
      { label: "How do I download PDF?", query: "pdf certificate" },
      { label: "How does JD Matcher work?", query: "placement jd matcher" },
      { label: "Go to Day 1 task", query: "start day 1" },
    ];
  }
  return [
    { label: "How do I start Day 1?", query: "start day 1" },
    { label: "How do Squad Rooms work?", query: "squad room" },
    { label: "What is free vs ₹199 Pro?", query: "what is free vs pro" },
  ];
}

export function answerHelpQuestion(
  rawQuery: string,
  pathname = "/",
  ctx?: HelpUserContext
): HelpReply {
  const q = rawQuery.trim().toLowerCase();
  const pageName = getPageName(pathname);
  const firstName = ctx?.studentName ? ctx.studentName.trim().split(" ")[0] : "";

  if (!q) {
    return {
      title: `Hi${firstName ? ` ${firstName}` : ""}! Ask Anything About RoleLoop`,
      steps: [
        `You're currently on ${pageName}${ctx?.activeRoleName ? ` (${ctx.activeRoleName})` : ""}.`,
        "Ask me things like: 'How do I submit Day 1?', 'What is an API?', 'Why is Java locked?', or 'How do I download my certificate?'.",
      ],
      hinglishTip:
        "Yahan kuch bhi pooch sakte ho — jaise Day 1 kaise submit karein, SQL/API kya hota hai, ya certificate kaise milega.",
      mode: "smart_local",
    };
  }

  if (isGreeting(q)) {
    const contextLine = pathname.startsWith("/workspace")
      ? `You're in My Role Workspace${ctx?.projectNumber ? ` (Project #${ctx.projectNumber})` : ""}${ctx?.activeRoleName ? ` as ${ctx.activeRoleName}` : ""}. Need help running tests or submitting today's task?`
      : pathname.startsWith("/learn")
        ? "You're in Visual Learning Hub! Tap yellow 'Browse Topics' to jump to any module, or click 'Practice Coding' to try code live."
        : pathname.startsWith("/playground")
          ? "You're in Coding Playground! Pick a language or tap a 'First 5-Line Program' button to run code right away."
          : "You're in RoleLoop! Tell me what you want to do next—start Day 1, watch a visual lesson, join a squad room, or understand any tech word.";

    return {
      title: `Hi${firstName ? ` ${firstName}` : ""}! How can I help you on ${pageName}?`,
      steps: [
        contextLine,
        "Try asking: 'How do I submit Day 1?', 'What is free vs ₹199 Pro?', or 'What does API mean?'.",
      ],
      hinglishTip: `Namaste${firstName ? ` ${firstName}` : ""}! Aap abhi ${pageName} par ho — batao kis step mein madad chahiye?`,
      actions: [
        { label: "How do I start Day 1?", suggestQuery: "How do I start Day 1?" },
        { label: "What is free vs Pro?", suggestQuery: "What is free vs Pro?" },
      ],
      mode: "smart_local",
    };
  }

  if (isCapabilityQuestion(q)) {
    return {
      title: "I'm Your RoleLoop Help Guide",
      steps: [
        "1. Navigation Help: Ask where any feature lives (Topics, 40 Exams, 120 Qs, Squad Rooms, Roadmap, Certificate).",
        "2. Task Troubleshooting: Ask how to run unit tests, unlock Day 2, use Super Hint, or fix Java/Python/SQL setup.",
        "3. Plain-English Tech Terms: Ask 'What is SQL?', 'What is HTTP 400?', or 'What is a PR?' (with Hinglish tips too!).",
      ],
      hinglishTip:
        "Main aapko har button samjha sakta hoon — code run/submit karne se leke Pro features, certificate aur simple tech definitions tak.",
      actions: [
        { label: "Show me Day 1 steps", suggestQuery: "How do I start Day 1?" },
        { label: "Watch Visual Lesson 1", href: "/learn" },
      ],
      mode: "smart_local",
    };
  }

  if (isThanksOrBye(q)) {
    return {
      title: "You're welcome! Happy building",
      steps: [
        `Whenever you're stuck on ${pageName} or want a quick explanation, just tap 'Ask Help' again.`,
      ],
      hinglishTip: "Kabhi bhi koi confusion ho toh wapas 'Ask Help' open kar lena. All the best!",
      mode: "smart_local",
    };
  }

  const tokens = normalizeTokens(q);
  const scored: Array<{ entry: HelpKnowledgeEntry; score: number }> = [];

  for (const entry of HELP_KNOWLEDGE_BASE) {
    let score = 0;
    for (const phrase of entry.phrases) {
      if (q.includes(phrase)) {
        score += 6;
      }
    }
    for (const kw of entry.keywords) {
      const normalizedKw = SYNONYM_MAP[kw] ?? kw;
      if (tokens.includes(normalizedKw) || tokens.includes(kw)) {
        score += 3;
      } else if (
        normalizedKw.length >= 4 &&
        tokens.some((t) => t.startsWith(normalizedKw.slice(0, 4)) || normalizedKw.startsWith(t.slice(0, 4)))
      ) {
        score += 1.5;
      }
    }
    if (score > 0 && entry.boostPaths?.some((p) => pathname.startsWith(p))) {
      score += 1;
    }
    if (score > 0) {
      scored.push({ entry, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);

  if (scored.length > 0 && scored[0]!.score >= 3) {
    const top = scored[0]!.entry;
    return {
      title: top.title,
      steps: top.steps,
      hinglishTip: top.hinglishTip,
      actions: top.actions,
      mode: "smart_local",
    };
  }

  // Fallback to Plain-English tech term glossary lookup
  const glossaryHit = PLAIN_ENGLISH_GLOSSARY.find(
    (term) =>
      q.includes(term.id.replace(/-/g, " ")) ||
      term.term
        .toLowerCase()
        .split(/[\s,/()]+/)
        .some((part) => part.length >= 3 && (q.includes(part) || tokens.includes(part))) ||
      term.matchWords.some((kw) => kw.length >= 2 && q.includes(kw.toLowerCase()))
  );

  if (glossaryHit) {
    return {
      title: `What is "${glossaryHit.term}"?`,
      steps: [
        glossaryHit.simpleMeaning,
        `Everyday example: ${glossaryHit.everydayExample}`,
      ],
      hinglishTip: glossaryHit.hinglishMeaning,
      actions: [
        { label: "Watch Visual Lessons", href: "/learn" },
        { label: "Back to Workspace", href: "/workspace" },
      ],
      mode: "smart_local",
    };
  }

  // Suggest top partial matches if any, instead of returning the exact same canned box
  if (scored.length > 0) {
    const topSuggestions = scored.slice(0, 2).map((s) => ({
      label: s.entry.title,
      suggestQuery: s.entry.phrases[0] ?? s.entry.keywords[0] ?? s.entry.title,
    }));
    return {
      title: `Closest Help Topics for "${rawQuery.trim().slice(0, 36)}"`,
      steps: [
        `I found these related guides for your question on ${pageName}:`,
        ...scored.slice(0, 2).map((s, idx) => `${idx + 1}. ${s.entry.title}: ${s.entry.steps[0]}`),
      ],
      hinglishTip:
        "Inmein se jo topic aapke sawal se match karta hai uspe tap karo, ya Support team ko message bhej sakte ho.",
      actions: [
        ...topSuggestions,
        { label: "Message Support Team", action: "open_support" },
      ],
      mode: "smart_local",
    };
  }

  return {
    title: `Need More Specific Help on ${pageName}?`,
    steps: [
      `I couldn't match "${rawQuery.trim().slice(0, 40)}" to a built-in RoleLoop guide yet.`,
      "Try asking about: Day 1 start, Topics, Run Unit Tests, Super Hint, Day 2 unlock, 14 Roles, ₹199 Pro, or Certificates.",
      "Or tap 'Message Support Team' below and we'll reply directly.",
    ],
    hinglishTip:
      "Aap Day 1, Topics, Code Submit, Day 2 unlock, Pro Plan ya Certificate ke baare mein pooch sakte ho — ya seedha Support ko message karo.",
    actions: [
      { label: "Show me Day 1 steps", suggestQuery: "How do I start Day 1?" },
      { label: "Message Support Team", action: "open_support" },
    ],
    mode: "smart_local",
  };
}
