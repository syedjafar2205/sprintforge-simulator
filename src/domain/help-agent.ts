import { PLAIN_ENGLISH_GLOSSARY } from "./plain-english";

export interface HelpActionLink {
  label: string;
  href?: string;
  action?: "open_support" | "open_pricing" | "open_glossary";
}

export interface HelpReply {
  title: string;
  steps: string[];
  hinglishTip?: string;
  actions?: HelpActionLink[];
}

export interface QuickHelpChip {
  label: string;
  query: string;
}

interface HelpKnowledgeEntry {
  id: string;
  keywords: string[];
  title: string;
  steps: string[];
  hinglishTip: string;
  actions?: HelpActionLink[];
}

const HELP_KNOWLEDGE_BASE: HelpKnowledgeEntry[] = [
  {
    id: "start-day1",
    keywords: ["start", "day 1", "begin", "first", "beginner", "new", "confused", "how to use"],
    title: "How to Complete Day 1 in 3 Easy Steps",
    steps: [
      "1. Pick Project #1 (ShopFast Commerce) and choose any starting role like Backend or Frontend.",
      "2. Open Visual Learning Hub first and watch Lesson 1 (3 short animated steps, ~3 minutes).",
      "3. Go to My Role Workspace, edit the starter code, tap Run Unit Tests, and click Submit Work.",
    ],
    hinglishTip:
      "Sabse pehle Project #1 choose karo, Visual Learning Hub mein 3-min animation dekho, aur Workspace mein code run karke Submit Work dabao!",
    actions: [
      { label: "Watch Visual Lesson 1 →", href: "/learn" },
      { label: "Open Workspace →", href: "/workspace" },
    ],
  },
  {
    id: "topics-learn",
    keywords: ["topic", "topics", "lesson", "visual", "course", "java", "python", "sql", "track", "locked"],
    title: "Using Visual Learning Hub & Topics",
    steps: [
      "1. Tap the highlighted yellow 'Browse Topics' button at the top of Visual Learning Hub to see all modules and lessons.",
      "2. Track 1 (SQL & Databases — 57 lessons) is 100% FREE on Day 1.",
      "3. Tracks 2–12 (Java, Python, System Design, React, DevOps) unlock with RoleLoop Pro (₹199/mo).",
    ],
    hinglishTip:
      "Upar yellow 'Browse Topics' button dabao saare modules dekhne ke liye. Track 1 (SQL) bilkul free hai; baaki 11 tracks Pro (₹199/mo) mein khulte hain.",
    actions: [
      { label: "Open Visual Learning Hub →", href: "/learn" },
      { label: "See Pro Plan (₹199/mo)", action: "open_pricing" },
    ],
  },
  {
    id: "submit-workspace",
    keywords: [
      "submit day 1",
      "submit work",
      "submit code",
      "submit",
      "workspace",
      "task",
      "unit test",
      "error",
      "hint",
      "super hint",
      "fail",
    ],
    title: "How to Solve & Submit Today's Workspace Task",
    steps: [
      "1. Read the short summary and 3 checklist steps under 'What You Need to Do'.",
      "2. Edit the code inside the dark editor box and tap 'Run Code' or 'Run Unit Tests'.",
      "3. Stuck? Tap the yellow 'Super Hint' button for a working guide, then click 'Submit Work'.",
    ],
    hinglishTip:
      "Left side mein task padho, editor mein code likho, aur 'Run Unit Tests' dabao. Agar stuck ho toh yellow 'Super Hint' button dekho aur Submit Work karo.",
    actions: [{ label: "Go to My Role Workspace →", href: "/workspace" }],
  },
  {
    id: "switch-role",
    keywords: ["role", "roles", "backend", "frontend", "switch", "change role", "14"],
    title: "Choosing or Switching Engineering Roles",
    steps: [
      "1. Tap 'Explore Other Roles' at the top right of your Workspace.",
      "2. Free Starter lets you try your chosen role through Days 1–5 (or switch after Sprint 1).",
      "3. RoleLoop Pro and Campus licenses let you switch across all 14 IT team roles anytime.",
    ],
    hinglishTip:
      "Workspace ke upar 'Explore Other Roles' button se aap apna role dekh sakte ho. Pro plan mein saari 14 IT roles kabhi bhi switch kar sakte ho.",
    actions: [
      { label: "Open Workspace →", href: "/workspace" },
      { label: "See 14-Role Delivery Flow →", href: "/flow" },
    ],
  },
  {
    id: "day2-unlock",
    keywords: ["day 2", "tomorrow", "unlock", "04:00", "4 am", "next day", "locked day"],
    title: "When Does Day 2 Unlock?",
    steps: [
      "1. Each project runs on a 5-day Express pace (~15–20 mins/day) so you finish Project 1 cleanly without burnout.",
      "2. After passing today's task, click 'Unlock Day N+1 Now' if bonus self-paced unlock is shown, or return tomorrow at 04:00 AM IST.",
      "3. Meanwhile, practice extra snippets in Coding Playground or watch Visual Lessons.",
    ],
    hinglishTip:
      "Ek din ka task pass hone ke baad agar bonus fast-track button dikhe toh turant agla din unlock karo, warna kal subah 4 AM IST pe khulega.",
    actions: [
      { label: "Practice in Playground →", href: "/playground" },
      { label: "Watch Visual Lessons →", href: "/learn" },
    ],
  },
  {
    id: "playground",
    keywords: ["playground", "compile", "run code", "console", "exam", "interview", "questions", "5-line"],
    title: "Using Coding Playground, Exams & 120 Interview Qs",
    steps: [
      "1. Use 'Practice Workspace' dropdown to pick Code Consoles (Free), 40 Coding Exams (Pro), or 120 Interview Qs (Pro).",
      "2. In Code Consoles, pick Java, Python, JS/TS, SQL, or HTML — or tap a 'First 5-Line Program' button for instant starter code.",
      "3. Tap 'Run Code' to see live browser output with zero local setup.",
    ],
    hinglishTip:
      "Coding Playground mein Java, Python, JS, SQL ya HTML select karo, ya 5-line starter button dabake seedha Run Code check karo.",
    actions: [{ label: "Open Coding Playground →", href: "/playground" }],
  },
  {
    id: "squad-room",
    keywords: ["squad", "room", "team", "join", "auto-join", "ai", "coworker", "college code", "private"],
    title: "How 14-Slot Daily Squad Rooms Work",
    steps: [
      "1. Tap 'Auto-Join Best Room' in Lobby to enter an open 14-seat squad immediately.",
      "2. Missing seats run with AI teammates automatically so you never have to wait for others.",
      "3. Have a teacher/campus invite? Switch to the 'College Code' tab and enter it there.",
    ],
    hinglishTip:
      "Lobby mein 'Auto-Join Best Room' dabao — khali seats AI teammates cover karte hain taaki aap turant kaam shuru kar sako.",
    actions: [{ label: "Go to Lobby →", href: "/" }],
  },
  {
    id: "portfolio-cert",
    keywords: ["portfolio", "resume", "certificate", "pdf", "recruiter", "badge", "ship", "jd"],
    title: "Verified Portfolio, Resume Bullets & Certificates",
    steps: [
      "1. Completing daily tasks & passing checks builds verified proof automatically.",
      "2. Open 'Verified Portfolio' in the left sidebar to copy your recruiter link, ATS resume bullets, or save a PDF certificate.",
      "3. On Free Starter, 'Verified Portfolio' shows a live sample preview so you can see what you're building toward.",
    ],
    hinglishTip:
      "Sidebar mein 'Verified Portfolio' kholke aap recruiter link copy kar sakte ho aur Day 5 complete hone pe PDF certificate save kar sakte ho.",
    actions: [{ label: "Open Verified Portfolio →", href: "/portfolio/aarav_fe" }],
  },
  {
    id: "sidebar-tools",
    keywords: ["sidebar", "menu", "more company tools", "tools", "flow", "roadmap", "billing", "plan", "199", "pro", "wifi", "campus"],
    title: "Finding Tools & Plans in the Sidebar",
    steps: [
      "1. Your main 5 pages sit at the top of the left menu: Lobby, Visual Hub, Playground, Workspace, and Portfolio.",
      "2. Click 'More Company Tools (4)' to access Delivery Flow, 100-Project Roadmap, Company Tools, and Plan & Billing.",
      "3. Need help with shared college Wi-Fi or ₹199/mo Pro? Open Plan & Billing.",
    ],
    hinglishTip:
      "Left menu mein sabse zaroori 5 pages upar hain, aur 'More Company Tools' kholne par Roadmap, Delivery Flow, Tools aur Billing milte hain.",
    actions: [
      { label: "Open 100-Project Roadmap →", href: "/workspace?tab=roadmap" },
      { label: "View Plan & Billing", action: "open_pricing" },
    ],
  },
];

export function getQuickHelpChipsForPath(pathname: string): QuickHelpChip[] {
  if (pathname.startsWith("/learn")) {
    return [
      { label: "Where are all topics?", query: "topics" },
      { label: "Why are Java/Python locked?", query: "topics locked" },
      { label: "How do I practice this code?", query: "playground" },
    ];
  }
  if (pathname.startsWith("/workspace")) {
    return [
      { label: "How do I submit Day 1?", query: "submit workspace" },
      { label: "How do I switch roles?", query: "switch role" },
      { label: "When does Day 2 unlock?", query: "day 2 unlock" },
    ];
  }
  if (pathname.startsWith("/playground")) {
    return [
      { label: "How do I run code?", query: "run code" },
      { label: "How do Exams & 120 Qs unlock?", query: "exam interview" },
      { label: "Where are 5-line starters?", query: "5-line" },
    ];
  }
  if (pathname.startsWith("/flow")) {
    return [
      { label: "How do 14 roles connect?", query: "switch role" },
      { label: "How do I start Day 1?", query: "start day 1" },
      { label: "Go back to coding", query: "submit workspace" },
    ];
  }
  if (pathname.startsWith("/tools")) {
    return [
      { label: "How do Company Tools work?", query: "more company tools" },
      { label: "How do I submit tasks?", query: "submit workspace" },
      { label: "See 14-Role Flow", query: "switch role" },
    ];
  }
  if (pathname.startsWith("/portfolio")) {
    return [
      { label: "How do I download PDF?", query: "certificate pdf" },
      { label: "How do I earn badges?", query: "portfolio badge" },
      { label: "Go to Day 1 task", query: "start day 1" },
    ];
  }
  return [
    { label: "How do I start Day 1?", query: "start day 1" },
    { label: "How do Squad Rooms work?", query: "squad room" },
    { label: "What is free vs ₹199 Pro?", query: "topics locked" },
  ];
}

export function answerHelpQuestion(rawQuery: string, pathname = "/"): HelpReply {
  const q = rawQuery.trim().toLowerCase();
  if (!q) {
    return {
      title: "Ask Anything About RoleLoop",
      steps: [
        "1. Type a question below (e.g., 'How do I start Day 1?', 'How to submit code?', or 'What is an API?').",
        "2. Or tap one of the quick question buttons for this page.",
      ],
      hinglishTip:
        "Aap yahan koi bhi sawal likh sakte ho — jaise Day 1 kaise start karein, code submit kaise karein, ya koi button kahan hai.",
    };
  }

  let bestEntry: HelpKnowledgeEntry | null = null;
  let bestScore = 0;

  for (const entry of HELP_KNOWLEDGE_BASE) {
    let score = 0;
    for (const kw of entry.keywords) {
      if (q.includes(kw)) {
        score += kw.includes(" ") ? 4 : 2;
      }
    }
    if (pathname.startsWith("/workspace") && (entry.id === "submit-workspace" || entry.id === "switch-role")) {
      score += 1;
    } else if (pathname.startsWith("/learn") && entry.id === "topics-learn") {
      score += 1;
    } else if (pathname.startsWith("/playground") && entry.id === "playground") {
      score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestEntry = entry;
    }
  }

  if (bestEntry && bestScore >= 2) {
    return {
      title: bestEntry.title,
      steps: bestEntry.steps,
      hinglishTip: bestEntry.hinglishTip,
      actions: bestEntry.actions,
    };
  }

  // Fallback to Plain-English tech term glossary lookup
  const glossaryHit = PLAIN_ENGLISH_GLOSSARY.find(
    (term) =>
      q.includes(term.id.replace(/-/g, " ")) ||
      term.term
        .toLowerCase()
        .split(/[\s,/()]+/)
        .some((part) => part.length >= 3 && q.includes(part)) ||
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
        { label: "Watch Visual Lessons →", href: "/learn" },
        { label: "Back to Workspace →", href: "/workspace" },
      ],
    };
  }

  // Context-aware gentle fallback + Support escalation
  const pageHint = pathname.startsWith("/learn")
    ? "Visual Learning Hub"
    : pathname.startsWith("/workspace")
      ? "My Role Workspace"
      : pathname.startsWith("/playground")
        ? "Coding Playground"
        : "Lobby";

  return {
    title: `Here's How to Get Help on ${pageHint}`,
    steps: [
      "1. Try tapping 'Tour' at the top of this page for a step-by-step spotlight of every button.",
      "2. Tap any quick-question chip above for instant navigation guides.",
      "3. Have a payment, account, or college batch question? Message our support team directly below.",
    ],
    hinglishTip:
      "Is page ke sabhi buttons samajhne ke liye upar 'Tour' dabao, ya account/college issue ke liye Support team ko message bhejo.",
    actions: [
      { label: "Start Day 1 Guide", href: "/learn" },
      { label: "Message Support Team", action: "open_support" },
    ],
  };
}
