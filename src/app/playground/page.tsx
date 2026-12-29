"use client";

import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { getRoadmapTrack, readLocalStudyProfile } from "../../domain/year-roadmaps";
import { AiSourceBadge, type ClientAiSource } from "../../components/roleloop/AiSourceBadge";
import { HairlineFigure } from "../../components/ui/HairlineFigure";
import {
  BookmarkPlus,
  Bug,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  Eye,
  ListTree,
  Loader2,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Terminal,
  Trash2,
} from "lucide-react";
import { AppShell } from "../../components/roleloop/AppShell";
import { CodeEditorBox } from "../../components/roleloop/CodeEditorBox";
import { GitLinuxLabPanel } from "../../components/playground/GitLinuxLabPanel";
import { SystemDesignSimPanel } from "../../components/playground/SystemDesignSimPanel";

const ProductionBugDrillsPanel = dynamic(
  () =>
    import("../../components/playground/ProductionBugDrillsPanel").then(
      (m) => m.ProductionBugDrillsPanel
    ),
  { ssr: false }
);
import { LanguageIconBar, type LangIconId } from "../../components/roleloop/LanguageIconBar";
import {
  LobbyTourButton,
  LobbyWalkthrough,
  PLAYGROUND_WALKTHROUGH_STEPS,
  useFirstTimeScreenTour,
} from "../../components/roleloop/LobbyWalkthrough";
import { useScreenReady } from "../../components/roleloop/ScreenLoader";
import { SESSION_AUTH_EVENT } from "../../components/roleloop/SessionGuard";
import { Button, Card, Label, Mark } from "../../components/roleloop/ui";
import { MobileActionDock } from "../../components/mobile/MobileActionDock";
import {
  buildUiPreviewSrcdoc,
  runJavaInSandbox,
  runJavaScriptInSandbox,
  runPythonInPyodide,
  runSqlInBrowserWasm,
} from "../../domain/browser-runner";
import {
  buildOaJudgeScript,
  judgeSqlOaChallenge,
  parseOaJudgeOutput,
  type OaJudgeOutcome,
  type PublicOaChallenge,
} from "../../domain/oa-judge-runtime";
import type { OaChallengeResult, User } from "../../domain/types";
import { getUserPlanStatus } from "../../domain/plans";
import { explainCodeSnippet } from "../../domain/code-explainer";
import {
  buildStepTrace,
  type StepDebugLanguage,
  type StepTraceResult,
} from "../../domain/step-debugger";

const FALLBACK_OA_CHALLENGE: PublicOaChallenge = {
  id: "oa-two-sum-js",
  title: "1. Two-Sum Order Pairs (JS)",
  lang: "js",
  difficulty: "Easy",
  prompt:
    "Implement solve(nums, target) returning sorted 0-based indices [i, j] (i < j) whose values sum to target, or [] if none.",
  starterCode: `function solve(nums, target) {\n  // TODO: return sorted [i, j] with i < j where nums[i] + nums[j] === target\n  return null;\n}`,
  cases: [
    { label: "Sample 1", argsJson: "[[2, 7, 11, 15], 9]", expectedJson: "[0, 1]", hidden: false },
  ],
};

type PlaygroundLang = "java" | "python" | "js" | "sql" | "html";

function getFiveLineStarters(
  lang: PlaygroundLang
): Array<{ title: string; code: string }> {
  if (lang === "python") {
    return [
      {
        title: "Print Your Name",
        code: `name = "Asha"\ncollege = "My Campus"\nprint("Hello,", name)\nprint("Welcome to RoleLoop from", college)`,
      },
      {
        title: "Simple Calculator",
        code: `a = 12\nb = 4\nprint("Sum =", a + b)\nprint("Product =", a * b)`,
      },
      {
        title: "Even / Odd Check",
        code: `num = 7\nif num % 2 == 0:\n    print(num, "is Even")\nelse:\n    print(num, "is Odd")`,
      },
    ];
  }
  if (lang === "java") {
    return [
      {
        title: "Print Your Name",
        code: `public class Main {\n  public static void main(String[] args) {\n    String name = "Asha";\n    System.out.println("Hello " + name + "!");\n  }\n}`,
      },
      {
        title: "Simple Calculator",
        code: `public class Main {\n  public static void main(String[] args) {\n    int a = 12, b = 4;\n    System.out.println("Sum = " + (a + b) + ", Product = " + (a * b));\n  }\n}`,
      },
      {
        title: "Even / Odd Check",
        code: `public class Main {\n  public static void main(String[] args) {\n    int n = 7;\n    System.out.println(n % 2 == 0 ? n + " is Even" : n + " is Odd");\n  }\n}`,
      },
    ];
  }
  if (lang === "sql") {
    return [
      {
        title: "Print Your Name",
        code: `SELECT 'Hello Asha!' AS greeting, 'RoleLoop Day 1' AS status;`,
      },
      {
        title: "Simple Calculator",
        code: `SELECT 12 + 4 AS total_sum, 12 * 4 AS total_product;`,
      },
      {
        title: "Even / Odd Check",
        code: `SELECT title, price_paise FROM products WHERE stock > 0 LIMIT 3;`,
      },
    ];
  }
  if (lang === "html") {
    return [
      {
        title: "Print Your Name",
        code: `<h2 style="font-family:sans-serif;color:#111">Hello, Asha!</h2>\n<p>My first RoleLoop page on Day 1.</p>`,
      },
      {
        title: "Simple Calculator",
        code: `<div style="font-family:sans-serif;padding:12px;border:2px solid #111">\n  <strong>12 + 4 = 16</strong>\n</div>`,
      },
      {
        title: "Even / Odd Check",
        code: `<button style="padding:10px 16px;font-weight:bold;background:#ffe066;border:2px solid #111">Tap Me!</button>`,
      },
    ];
  }
  return [
    {
      title: "Print Your Name",
      code: `const myName = "Asha";\nconsole.log("Hello, " + myName + "!");\nconsole.log("My first Day 1 program worked.");`,
    },
    {
      title: "Simple Calculator",
      code: `const a = 12;\nconst b = 4;\nconsole.log("Sum =", a + b);\nconsole.log("Product =", a * b);`,
    },
    {
      title: "Even / Odd Check",
      code: `const num = 7;\nif (num % 2 === 0) {\n  console.log(num + " is Even");\n} else {\n  console.log(num + " is Odd");\n}`,
    },
  ];
}

interface SavedSnippet {
  id: string;
  title: string;
  lang: PlaygroundLang;
  code: string;
  savedAt: string;
}

const STARTERS: Record<
  PlaygroundLang,
  {
    label: string;
    badge: "blue" | "yellow" | "mint" | "pink" | "coral";
    runtimeNote: string;
    code: string;
    templates: Array<{ title: string; code: string }>;
  }
> = {
  java: {
    label: "Java 17 Console",
    badge: "coral",
    runtimeNote: "Runs Java 17 step logic in your browser (loops, Arrays, HashMap, Stack & println)",
    code: `public class Main {\n  public static void main(String[] args) {\n    int[] prices = {249, 129, 499, 99};\n    int total = 0;\n    for (int p : prices) {\n      total += p;\n    }\n    System.out.println("Items: " + prices.length + ", Cart Total: ₹" + total);\n  }\n}`,
    templates: [
      {
        title: "Two Sum (HashMap O(n))",
        code: `public class Main {\n  public static void main(String[] args) {\n    int[] nums = {2, 7, 11, 15};\n    int target = 9;\n    Map<Integer, Integer> seen = new HashMap<>();\n    for (int i = 0; i < nums.length; i++) {\n      int need = target - nums[i];\n      if (seen.containsKey(need)) {\n        System.out.println("Pair indices: [" + seen.get(need) + ", " + i + "]");\n        return;\n      }\n      seen.put(nums[i], i);\n    }\n  }\n}`,
      },
      {
        title: "Balanced Brackets Stack",
        code: `public class Main {\n  static boolean isValid(String s) {\n    Stack<String> st = new Stack<>();\n    for (int i = 0; i < s.length(); i++) {\n      String ch = s.at(i);\n      if (ch == "(" || ch == "[") st.push(ch);\n      else if (st.isEmpty()) return false;\n      else st.pop();\n    }\n    return st.isEmpty();\n  }\n  public static void main(String[] args) {\n    System.out.println("([]) valid? " + isValid("([])"));\n    System.out.println("([) valid? " + isValid("([)"));\n  }\n}`,
      },
    ],
  },
  python: {
    label: "Python 3.12 (WASM)",
    badge: "blue",
    runtimeNote: "Runs real Python 3.12 via Pyodide WebAssembly in your browser",
    code: `def calc_invoice(price_paise: int, qty: int, coupon_pct: int = 0) -> dict:\n    if price_paise <= 0 or qty <= 0:\n        return {"status": 400, "error": "Invalid price or qty <= 0"}\n    subtotal = price_paise * qty\n    payable = subtotal - (subtotal * coupon_pct // 100)\n    return {"status": 200, "payable_paise": payable}\n\nprint("Happy:", calc_invoice(249900, 2, 20))\nprint("Zero Guard:", calc_invoice(249900, 0))`,
    templates: [
      {
        title: "Checkout Invoice Guard",
        code: `def calc_invoice(price_paise: int, qty: int) -> dict:\n    if qty <= 0: return {"status": 400, "error": "qty must be > 0"}\n    return {"status": 200, "total_paise": price_paise * qty}\n\nprint(calc_invoice(49900, 2))\nprint(calc_invoice(49900, -1))`,
      },
      {
        title: "AI RAG Cosine Similarity",
        code: `import math\ndef cosine(a, b):\n    dot = sum(x * y for x, y in zip(a, b))\n    norm = math.sqrt(sum(x*x for x in a)) * math.sqrt(sum(y*y for y in b))\n    return round(dot / norm, 4)\n\nprint("Similarity('refund', 'money back'):", cosine([0.92, 0.14], [0.89, 0.19]))`,
      },
    ],
  },
  js: {
    label: "JavaScript / TypeScript",
    badge: "yellow",
    runtimeNote: "Runs in an isolated Browser Web Worker (2s loop guard)",
    code: `function routeCheckout(body: { id: string; qty: number }) {\n  if (!body?.id || body.qty <= 0) {\n    return { status: 400, error: "Invalid payload" };\n  }\n  return { status: 201, orderId: "ord_101", item: body.id, qty: body.qty };\n}\n\nconsole.log("Valid ->", routeCheckout({ id: "prod_103", qty: 2 }));\nconsole.log("Invalid ->", routeCheckout({ id: "", qty: 0 }));`,
    templates: [
      {
        title: "REST API Handler",
        code: `export async function POST(req: Request) {\n  const body = await req.json();\n  if (!body.id || body.qty <= 0) return Response.json({ error: "Bad qty" }, { status: 400 });\n  return Response.json({ ok: true, id: body.id }, { status: 201 });\n}\n\nconsole.log("Happy:", await POST({ json: async () => ({ id: "p1", qty: 3 }) }));\nconsole.log("Zero:", await POST({ json: async () => ({ id: "p1", qty: 0 }) }));`,
      },
      {
        title: "Array Filter & Reduce",
        code: `const cart = [{ name: "Mouse", paise: 89900, qty: 2 }, { name: "Cable", paise: 0, qty: 0 }];\nconst total = cart.filter((c) => c.qty > 0).reduce((sum, c) => sum + c.paise * c.qty, 0);\nconsole.log("Active cart total paise:", total);`,
      },
    ],
  },
  sql: {
    label: "SQL & PostgreSQL",
    badge: "mint",
    runtimeNote: "Runs real SQL (CTEs, OVER() window functions, JOINs) via SQLite WASM + sandbox fallback",
    code: `SELECT o.id AS order_id, p.title, o.total_paise, o.status\nFROM orders o\nINNER JOIN products p ON o.product_id = p.id\nORDER BY o.total_paise DESC;`,
    templates: [
      {
        title: "CTE & Window Rank (WASM)",
        code: `WITH user_spend AS (\n  SELECT u.name, SUM(o.total_paise) AS spent_paise\n  FROM users u LEFT JOIN orders o ON u.id = o.user_id\n  GROUP BY u.id\n)\nSELECT name, COALESCE(spent_paise, 0) AS spent_paise,\n  RANK() OVER (ORDER BY COALESCE(spent_paise, 0) DESC) AS spend_rank\nFROM user_spend;`,
      },
      {
        title: "Out-of-Stock Query Plan",
        code: `CREATE INDEX idx_products_stock ON products(stock);\nEXPLAIN ANALYZE SELECT id, title, stock, price_paise FROM products WHERE stock = 0;`,
      },
      {
        title: "Revenue by Category",
        code: `SELECT p.category, COUNT(*) AS orders_count, SUM(o.total_paise) AS revenue_paise\nFROM orders o INNER JOIN products p ON o.product_id = p.id\nGROUP BY p.category ORDER BY revenue_paise DESC;`,
      },
    ],
  },
  html: {
    label: "HTML / CSS Live Preview",
    badge: "pink",
    runtimeNote: "Renders interactive HTML & CSS instantaneously in a sandboxed mobile/desktop preview",
    code: `<div class="card" style="max-width:340px">\n  <span class="badge-error">Zero-Install Live UI</span>\n  <h2 style="margin:10px 0 6px;font-size:18px">ShopFast Express Card</h2>\n  <p style="margin:0 0 12px;font-size:13px;line-height:1.4">\n    Edit HTML or CSS right on the left and test mobile 360px vs desktop fit immediately!\n  </p>\n  <button type="button" onclick="this.textContent='Added to Cart ✓';this.disabled=true">Add Keyboard · ₹2,499</button>\n</div>`,
    templates: [
      {
        title: "Responsive Product Card",
        code: `<div class="card">\n  <h3 style="margin:0 0 8px">27-inch IPS Monitor</h3>\n  <p style="margin:0 0 12px;font-size:13px">14 left in warehouse · Free shipping</p>\n  <button type="button" onclick="alert('Action confirmed!')">Buy Now</button>\n</div>`,
      },
      {
        title: "Accessible Form State",
        code: `<form class="card" onsubmit="event.preventDefault();document.getElementById('msg').textContent='Submitted cleanly!';">\n  <label for="qty" style="display:block;font-weight:700;font-size:12px;margin-bottom:6px">Quantity (>= 1)</label>\n  <input id="qty" type="number" min="1" value="1" style="padding:6px;border:2px solid #2b2a27;border-radius:4px;margin-bottom:10px;width:100%" />\n  <button type="submit">Validate &amp; Submit</button>\n  <p id="msg" style="font-size:12px;font-weight:700;margin:8px 0 0;color:#12804a"></p>\n</form>`,
      },
    ],
  },
};

export default function ZeroInstallPlaygroundPage() {
  const [lang, setLang] = useState<PlaygroundLang>("python");
  const [codeByLang, setCodeByLang] = useState<Record<PlaygroundLang, string>>({
    java: STARTERS.java.code,
    python: STARTERS.python.code,
    js: STARTERS.js.code,
    sql: STARTERS.sql.code,
    html: STARTERS.html.code,
  });
  const [running, setRunning] = useState(false);
  const [runningStatus, setRunningStatus] = useState<string | null>(null);
  const [output, setOutput] = useState<{ ok: boolean; text: string; durationMs?: number } | null>(null);
  const [stdinInput, setStdinInput] = useState("");
  const [copiedOutput, setCopiedOutput] = useState(false);
  const [aiReviewLoading, setAiReviewLoading] = useState(false);
  const [aiReview, setAiReview] = useState<{
    headline: string;
    analogy: string;
    examples: Array<{ label: string; detail: string }>;
    complexityTip: string;
    source?: string;
    aiSource?: ClientAiSource;
    personalKeyError?: { code: string; message: string } | null;
  } | null>(null);
  const [previewMode, setPreviewMode] = useState<"mobile" | "desktop">("mobile");
  const [rightPanelTab, setRightPanelTab] = useState<"console" | "explain" | "debug">("console");
  const [mobilePane, setMobilePane] = useState<"code" | "console">("code");
  const [selectedExplainLine, setSelectedExplainLine] = useState<number>(1);
  const [traceResult, setTraceResult] = useState<StepTraceResult | null>(null);
  const [activeStepIdx, setActiveStepIdx] = useState<number>(0);
  const [autoPlaying, setAutoPlaying] = useState<boolean>(false);
  const [snippetTitle, setSnippetTitle] = useState("");
  const [savedSnippets, setSavedSnippets] = useState<SavedSnippet[]>([]);
  const [oaMode, setOaMode] = useState(false);
  const [playgroundLabMode, setPlaygroundLabMode] = useState<
    "code" | "bug_drills" | "git_linux" | "sysdesign"
  >(() => {
    if (typeof window === "undefined") return "code";
    const tab = new URLSearchParams(window.location.search).get("lab");
    if (tab === "bug_drills" || tab === "git_linux" || tab === "sysdesign") {
      return tab;
    }
    return "code";
  });
  const [switchingLabId, setSwitchingLabId] = useState<string | null>(null);
  const [catalogSearch, setCatalogSearch] = useState("");
  const [showAllCatalog, setShowAllCatalog] = useState(false);
  const [oaChallenges, setOaChallenges] = useState<PublicOaChallenge[]>([FALLBACK_OA_CHALLENGE]);
  const [totalArenaCount, setTotalArenaCount] = useState<number>(360);
  const [oaLangFilter, setOaLangFilter] = useState<"all" | "js" | "python" | "java" | "sql">("all");
  const [selectedOaId, setSelectedOaId] = useState(FALLBACK_OA_CHALLENGE.id);
  const [oaCodeById, setOaCodeById] = useState<Record<string, string>>({});
  const [oaResults, setOaResults] = useState<OaChallengeResult[]>([]);
  const [oaOutcome, setOaOutcome] = useState<OaJudgeOutcome | null>(null);
  const [runCount, setRunCount] = useState(0);
  const [pastedChars, setPastedChars] = useState(0);
  const [userIdScope, setUserIdScope] = useState("anon");
  const [playgroundUser, setPlaygroundUser] = useState<User | null>(null);
  const [proExamsAllowed, setProExamsAllowed] = useState(false);
  const [handoffLessonTitle, setHandoffLessonTitle] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [pgTourOpen, setPgTourOpen, closePgTour] = useFirstTimeScreenTour(
    "playground",
    ready,
    userIdScope
  );

  useScreenReady(ready, "Loading Zero-Install Code Playground...");

  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const qLang = sp.get("lang");
      if (
        qLang === "java" ||
        qLang === "python" ||
        qLang === "js" ||
        qLang === "sql" ||
        qLang === "html"
      ) {
        setLang(qLang);
      }
      if (sp.get("from") === "learn") {
        const rawHandoff = window.sessionStorage.getItem("roleloop_pg_handoff");
        if (rawHandoff) {
          const parsed = JSON.parse(rawHandoff) as {
            lang?: PlaygroundLang;
            code?: string;
            title?: string;
          };
          if (
            parsed.lang &&
            (parsed.lang === "java" ||
              parsed.lang === "python" ||
              parsed.lang === "js" ||
              parsed.lang === "sql" ||
              parsed.lang === "html") &&
            typeof parsed.code === "string" &&
            parsed.code.trim()
          ) {
            setOaMode(false);
            setLang(parsed.lang);
            setCodeByLang((prev) => ({ ...prev, [parsed.lang!]: parsed.code! }));
            if (parsed.title) setHandoffLessonTitle(parsed.title);
          }
          window.sessionStorage.removeItem("roleloop_pg_handoff");
        }
      }
      if (sp.get("tab") === "interview60") {
        window.location.replace("/challenges");
        return;
      }
    } catch {
      // ignore URL search error
    }
    void Promise.all([
      fetch("/api/daily").then(async (r) => {
        if (r.status === 402) {
          window.location.href = "/pricing";
          return null;
        }
        if (r.status === 401 || r.status === 403) {
          window.location.href = "/?login=required";
          return null;
        }
        return r.ok ? ((await r.json()) as { user?: User }) : null;
      }),
      fetch("/api/tools/state")
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch("/api/playground/oa")
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ])
      .then(
        ([dailyData, t, oaCatalogData]: [
          { user?: User } | null,
          { workspace?: { playgroundSnippets?: SavedSnippet[]; oaResults?: OaChallengeResult[] } } | null,
          { challenges?: PublicOaChallenge[]; totalArenaCount?: number } | null,
        ]) => {
          if (Array.isArray(oaCatalogData?.challenges) && oaCatalogData.challenges.length > 0) {
            setOaChallenges(oaCatalogData.challenges);
          }
          if (typeof oaCatalogData?.totalArenaCount === "number") {
            setTotalArenaCount(oaCatalogData.totalArenaCount);
          }
        const uid = dailyData?.user?.id || "anon";
        setUserIdScope(uid);
        if (dailyData?.user) {
          setPlaygroundUser(dailyData.user);
          setProExamsAllowed(getUserPlanStatus(dailyData.user).canUseExamsAndQuestions);
          try {
            localStorage.setItem("roleloop_user", JSON.stringify(dailyData.user));
            window.dispatchEvent(new Event(SESSION_AUTH_EVENT));
          } catch {
            // ignore storage errors
          }
        }
        // Default playground language to the student's active roadmap when no explicit URL ?lang= override is present
        if (typeof window !== "undefined") {
          const urlParams = new URLSearchParams(window.location.search);
          if (!urlParams.get("lang") && !urlParams.get("code")) {
            const lp = readLocalStudyProfile(uid);
            if (lp?.roadmapTrackId) {
              setLang(getRoadmapTrack(lp.roadmapTrackId).playgroundLang);
            }
          }
        }

        try {
          const nextDrafts = { ...codeByLang };
          (["java", "python", "js", "sql", "html"] as PlaygroundLang[]).forEach((k) => {
            const d = localStorage.getItem(`roleloop_pg_draft_${uid}_${k}`);
            if (d !== null) nextDrafts[k] = d;
          });
          setCodeByLang(nextDrafts);
        } catch {
          // ignore storage errors
        }

        let localSnippets: SavedSnippet[] = [];
        try {
          const rawSaved = localStorage.getItem(`roleloop_pg_snippets_${uid}`);
          if (rawSaved) {
            const parsed = JSON.parse(rawSaved) as SavedSnippet[];
            if (Array.isArray(parsed)) localSnippets = parsed;
          }
        } catch {
          // ignore storage errors
        }

        const cloudOa = Array.isArray(t?.workspace?.oaResults)
          ? t!.workspace!.oaResults!
          : [];
        if (cloudOa.length > 0) {
          setOaResults(cloudOa);
        }
        const cloudSnippets = Array.isArray(t?.workspace?.playgroundSnippets)
          ? t!.workspace!.playgroundSnippets!
          : [];
        const seen = new Set(localSnippets.map((s) => s.id));
        const merged = [
          ...localSnippets,
          ...cloudSnippets.filter((s) => !seen.has(s.id)),
        ].slice(0, 20);
        setSavedSnippets(merged);
        try {
          localStorage.setItem(`roleloop_pg_snippets_${uid}`, JSON.stringify(merged));
        } catch {
          // ignore storage errors
        }
      })
      .finally(() => setReady(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredOaChallenges = useMemo(
    () =>
      oaLangFilter === "all"
        ? oaChallenges
        : oaChallenges.filter((c) => c.lang === oaLangFilter),
    [oaChallenges, oaLangFilter]
  );

  const activeChallenge = useMemo(
    () => oaChallenges.find((c) => c.id === selectedOaId) ?? oaChallenges[0] ?? FALLBACK_OA_CHALLENGE,
    [oaChallenges, selectedOaId]
  );

  const currentCode = oaMode
    ? oaCodeById[activeChallenge.id] ?? activeChallenge.starterCode
    : codeByLang[lang];

  function updateCode(next: string) {
    setTraceResult(null);
    setActiveStepIdx(0);
    setAutoPlaying(false);
    if (oaMode) {
      setOaCodeById((prev) => ({ ...prev, [activeChallenge.id]: next }));
      return;
    }
    setCodeByLang((prev) => ({ ...prev, [lang]: next }));
    try {
      localStorage.setItem(`roleloop_pg_draft_${userIdScope}_${lang}`, next);
    } catch {
      // ignore storage errors
    }
  }

  async function handleRun() {
    setMobilePane("console");
    setRunning(true);
    const activeExecLang = oaMode ? activeChallenge.lang : lang;
    setRunningStatus(
      activeExecLang === "python"
        ? "Downloading/starting Python 3.12 WebAssembly runtime (first run ~4s, cached afterward)..."
        : activeExecLang === "sql"
          ? "Starting PostgreSQL/SQL WebAssembly engine in browser..."
          : activeExecLang === "java"
            ? "Running Java 17 sandbox..."
            : "Running code in isolated Web Worker..."
    );
    setRunCount((c) => c + 1);
    setOaOutcome(null);
    try {
      if (oaMode) {
        let outcome: OaJudgeOutcome;
        if (activeChallenge.lang === "sql") {
          outcome = judgeSqlOaChallenge(activeChallenge, currentCode);
        } else {
          const script = buildOaJudgeScript(activeChallenge, currentCode);
          const rawRes =
            activeChallenge.lang === "js" || activeChallenge.lang === "java"
              ? await runJavaScriptInSandbox(script)
              : await runPythonInPyodide(script);
          outcome = parseOaJudgeOutput(rawRes.output);
          if (!rawRes.ok && !outcome.found) {
            setOutput({ ok: false, text: rawRes.output });
            return;
          }
        }
        setOaOutcome(outcome);
        const traceText = (outcome.caseLogs ?? [])
          .map(
            (c) =>
              `${c.passed ? "PASS" : "FAIL"} ${c.label}: (${c.inputSummary}) -> actual=${c.actualSummary} (expected=${c.expectedSummary})`
          )
          .join("\n");
        const headerLine = outcome.allPassed
          ? `PASSED ALL ${outcome.passed}/${outcome.total} SAMPLE & HIDDEN TESTS ✓`
          : `${outcome.passed}/${outcome.total} Tests Passed · ${
              outcome.firstFailure ?? "Check edge cases"
            }`;
        setOutput({
          ok: outcome.allPassed,
          text: [
            headerLine,
            outcome.stdout ? `--- stdout ---\n${outcome.stdout}` : "",
            traceText ? `--- test trace ---\n${traceText}` : "",
          ]
            .filter(Boolean)
            .join("\n\n"),
        });
        if (outcome.found) {
          const nextEntry: OaChallengeResult = {
            challengeId: activeChallenge.id,
            lang: activeChallenge.lang,
            passed: outcome.passed,
            total: outcome.total,
            passedAt: new Date().toISOString(),
          };
          const prevBest = oaResults.find((r) => r.challengeId === nextEntry.challengeId);
          // Never downgrade an already-verified 100% pass if the student tests a broken draft later
          const shouldRecord =
            !prevBest ||
            prevBest.passed < prevBest.total ||
            nextEntry.passed === nextEntry.total;
          if (shouldRecord) {
            const merged = [
              nextEntry,
              ...oaResults.filter((r) => r.challengeId !== nextEntry.challengeId),
            ];
            setOaResults(merged);
            void fetch("/api/tools/state", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "save_state",
                patch: { oaResults: merged },
              }),
            }).catch(() => {});
          }
        }
        return;
      }

      if (lang === "html") {
        setOutput({
          ok: true,
          text: "Live HTML/CSS Preview refreshed cleanly!",
        });
        return;
      }
      if (lang === "sql") {
        const wasmRes = await runSqlInBrowserWasm(currentCode);
        if (wasmRes.runtime === "sql-wasm") {
          setOutput({
            ok: wasmRes.ok,
            text: wasmRes.output,
            durationMs: wasmRes.durationMs,
          });
          return;
        }
        const res = await fetch("/api/tools/sql", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sql: currentCode }),
        });
        const data = (await res.json()) as {
          ok: boolean;
          error?: string;
          plan?: string;
          latency?: string;
          rows?: Array<Record<string, string | number>>;
        };
        setOutput(
          data.ok
            ? {
                ok: true,
                text: `${data.plan ?? "Executed"} (${data.latency ?? "1ms"})\n${JSON.stringify(
                  data.rows ?? [],
                  null,
                  2
                )}`,
              }
            : { ok: false, text: data.error ?? "SQL error" }
        );
        return;
      }
      if (lang === "java") {
        const javaRes = await runJavaInSandbox(currentCode, stdinInput);
        setOutput({ ok: javaRes.ok, text: javaRes.output, durationMs: javaRes.durationMs });
        return;
      }
      if (lang === "js") {
        const jsRes = await runJavaScriptInSandbox(currentCode);
        setOutput({ ok: jsRes.ok, text: jsRes.output, durationMs: jsRes.durationMs });
        return;
      }
      const pyRes = await runPythonInPyodide(currentCode, stdinInput);
      setOutput({ ok: pyRes.ok, text: pyRes.output, durationMs: pyRes.durationMs });
    } finally {
      setRunning(false);
      setRunningStatus(null);
    }
  }

  function handleSaveSnippet() {
    const title = snippetTitle.trim() || `${STARTERS[lang].label} Snippet`;
    const next: SavedSnippet[] = [
      {
        id: `snip_${Date.now()}`,
        title,
        lang,
        code: currentCode,
        savedAt: new Date().toLocaleTimeString(),
      },
      ...savedSnippets,
    ].slice(0, 20);
    setSavedSnippets(next);
    setSnippetTitle("");
    try {
      localStorage.setItem(`roleloop_pg_snippets_${userIdScope}`, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    void fetch("/api/tools/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "save_state",
        patch: { playgroundSnippets: next },
      }),
    }).catch(() => {});
  }

  function handleDeleteSnippet(id: string) {
    const next = savedSnippets.filter((s) => s.id !== id);
    setSavedSnippets(next);
    try {
      localStorage.setItem(`roleloop_pg_snippets_${userIdScope}`, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    void fetch("/api/tools/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "save_state",
        patch: { playgroundSnippets: next },
      }),
    }).catch(() => {});
  }

  async function handleFreeAiCodeCheck() {
    if (aiReviewLoading || !currentCode.trim()) return;
    setMobilePane("console");
    setAiReviewLoading(true);
    const hasErr = Boolean(output && !output.ok);
    const tutorLang = lang === "html" ? "js" : lang;
    const topicTitle = oaMode ? activeChallenge.title : STARTERS[lang].label;
    try {
      const res = await fetch("/api/ai-tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: hasErr ? "debug_code" : "review_code",
          lang: tutorLang,
          title: topicTitle,
          prompt: oaMode
            ? activeChallenge.prompt
            : `Review and improve this ${lang.toUpperCase()} sandbox code clearly for a beginner.`,
          userCode: currentCode.slice(0, 3500),
          errorOutput: hasErr ? output?.text.slice(0, 900) : undefined,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          source?: string;
          aiSource?: ClientAiSource;
          personalKeyError?: { code: string; message: string };
          reply?: {
            headline: string;
            analogy: string;
            examples: Array<{ label: string; detail: string }>;
            complexityTip: string;
            source?: string;
          };
        };
        if (json.reply) {
          setAiReview({
            ...json.reply,
            source: json.source ?? json.reply.source,
            aiSource: json.aiSource ?? (json.source === "groq" ? "cloud_pool" : "builtin"),
            personalKeyError: json.personalKeyError ?? null,
          });
          return;
        }
      }
    } catch {
      // fallback below keeps ₹0 cost and works offline
    } finally {
      setAiReviewLoading(false);
    }

    setAiReview({
      headline: hasErr
        ? `Quick Fix Guide (${lang.toUpperCase()})`
        : `Clean Code & Speed Check (${lang.toUpperCase()})`,
      analogy: hasErr
        ? "Look closely at line indentation, spelling, and missing brackets/quotes around text values."
        : "Keep logic inside small helper functions, avoid nested loops over huge lists when a lookup map works, and handle empty input safely first.",
      examples: [
        {
          label: "Step 1 · Input Check",
          detail: "Always test empty or single-item inputs first before indexing items[0].",
        },
        {
          label: "Step 2 · Speed Check",
          detail: "One single loop runs in O(n) time — fast even on 100,000+ records.",
        },
      ],
      complexityTip:
        lang === "sql"
          ? "Filter rows with indexed WHERE clauses and pick explicit columns instead of SELECT *."
          : "Run with small test inputs first, then verify edge cases cleanly.",
      source: "fallback",
    });
  }

  const liveHtmlDoc = useMemo(
    () => (lang === "html" ? buildUiPreviewSrcdoc(currentCode) : ""),
    [lang, currentCode]
  );

  const explainerLang = lang === "js" ? "javascript" : lang;
  const explainedLines = useMemo(
    () => explainCodeSnippet(currentCode, explainerLang),
    [currentCode, explainerLang]
  );
  const activeExplainedLine = useMemo(() => {
    if (explainedLines.length === 0) return null;
    return (
      explainedLines.find((item) => item.lineNumber === selectedExplainLine) ??
      explainedLines[0]
    );
  }, [explainedLines, selectedExplainLine]);

  useEffect(() => {
    if (oaMode) {
      setRightPanelTab("console");
      setAutoPlaying(false);
    }
  }, [oaMode]);

  useEffect(() => {
    if (!autoPlaying || !traceResult?.supported || traceResult.steps.length === 0) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveStepIdx((prev) => {
        if (prev >= traceResult.steps.length - 1) {
          setAutoPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 750);
    return () => window.clearInterval(timer);
  }, [autoPlaying, traceResult]);

  function handleStartStepTrace() {
    const debugLang: StepDebugLanguage = lang === "js" ? "javascript" : lang;
    const res = buildStepTrace(currentCode, debugLang);
    setTraceResult(res);
    setActiveStepIdx(0);
    setAutoPlaying(false);
  }

  return (
    <AppShell
      groupName="Coding Playground"
      phaseNumber={1}
      sprintNumber={1}
      currentUser={playgroundUser}
    >
      <div className={`space-y-3 ${playgroundLabMode === "code" && !(!proExamsAllowed && oaMode) ? "pb-20 lg:pb-0" : ""}`}>
        {/* Clean Top Lab Mode Switch (Code Debugger | Git & Linux Lab | System Design Sim) */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative max-w-full min-w-0">
            <div
              role="tablist"
              aria-label="Playground lab mode"
              className="flex flex-nowrap overflow-x-auto no-scrollbar max-w-full items-center gap-1 rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] p-1 pr-6 sm:pr-1 shadow-[var(--sh-sm)]"
            >
              {(
                [
                  { id: "code", label: "Code Debugger" },
                  { id: "bug_drills", label: "Bug Drills" },
                  { id: "git_linux", label: "Git & Linux Lab" },
                  { id: "sysdesign", label: "System Design Sim" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={playgroundLabMode === m.id}
                  onClick={() => {
                    if (playgroundLabMode === m.id) return;
                    setSwitchingLabId(m.id);
                    setPlaygroundLabMode(m.id);
                    window.dispatchEvent(new Event("roleloop:action-pulse"));
                    window.setTimeout(() => setSwitchingLabId(null), 260);
                  }}
                  className={`min-h-[38px] sm:min-h-0 sm:h-8 px-3 rounded-lg inline-flex items-center gap-1.5 text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    playgroundLabMode === m.id
                      ? "bg-[var(--accent)] text-white"
                      : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                  }`}
                >
                  {switchingLabId === m.id && <Loader2 className="h-3 w-3 animate-spin shrink-0" />}
                  {m.label}
                </button>
              ))}
            </div>
            <div aria-hidden="true" className="pointer-events-none absolute inset-y-px right-px w-6 rounded-r-[11px] bg-gradient-to-l from-[var(--surface)] to-transparent sm:hidden" />
          </div>
          <Link
            href="/challenges"
            className="hidden sm:inline-flex h-8 px-3 rounded-lg border border-[var(--line-mid)] bg-[var(--surface)] hover:border-[var(--accent)] items-center text-xs font-extrabold text-[var(--accent)] no-underline whitespace-nowrap"
          >
            Coding Arena &amp; 1v1 Duels →
          </Link>
        </div>

        {playgroundLabMode === "bug_drills" ? (
          <ProductionBugDrillsPanel />
        ) : playgroundLabMode === "git_linux" ? (
          <GitLinuxLabPanel />
        ) : playgroundLabMode === "sysdesign" ? (
          <SystemDesignSimPanel />
        ) : (
        <>
        {/* Edge-to-edge Sticky Language Selection Bar ONLY (Desktop + Mobile, solid surface) */}
        <div
          data-tour="pg-controls"
          className="sticky top-[calc(var(--header-height)+env(safe-area-inset-top,0px))] z-30 -mx-3 sm:-mx-5 lg:-mx-6 px-3 sm:px-5 lg:px-6 py-2 bg-[var(--surface)] border-b border-[var(--line-soft)]"
        >
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="sr-only">Browser Code Playground</h1>
            <LanguageIconBar
              ariaLabel="Pick Language"
              activeId={lang}
              onSelect={(nextLang: LangIconId) => {
                setOaMode(false);
                setLang(nextLang as PlaygroundLang);
                setOutput(null);
                setOaOutcome(null);
                setTraceResult(null);
                setActiveStepIdx(0);
                setAutoPlaying(false);
                setSelectedExplainLine(1);
              }}
              options={[
                { id: "python", label: "Python", shortLabel: "Python" },
                { id: "java", label: "Java 17", shortLabel: "Java" },
                { id: "js", label: "JavaScript / TypeScript", shortLabel: "JS" },
                { id: "sql", label: "SQL", shortLabel: "SQL" },
                { id: "html", label: "HTML / CSS", shortLabel: "HTML" },
              ]}
            />
          </div>
        </div>

        {/* Quick Starters Row (scrolls naturally so phones keep full room for the editor) */}
        <div className="flex items-center gap-1.5 min-w-0">
          <div className="relative flex-1 min-w-0">
            <div
              data-tour="pg-starters"
              className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-1.5 pb-0.5 pr-6 sm:pr-0 md:pb-0"
            >
              {getFiveLineStarters(lang).map((item) => (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => {
                    updateCode(item.code);
                    setOutput(null);
                  }}
                  className="shrink-0 min-h-[40px] sm:min-h-0 sm:h-8 px-2.5 rounded-[8px] border border-[var(--line-soft)] bg-[var(--paper-2)] hover:border-[var(--accent)] text-[11px] font-bold text-[var(--ink-2)] hover:text-[var(--ink)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {item.title}
                </button>
              ))}
            </div>
            <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-[var(--paper)] to-transparent sm:hidden" />
          </div>
          <div className="shrink-0">
            <LobbyTourButton
              onClick={() => setPgTourOpen(true)}
              ariaLabel="Start Coding Playground Tour"
            />
          </div>
        </div>

        {!proExamsAllowed && oaMode ? (
          <div className="space-y-4">
            <Card variant="accent" accentColor="surface" className="p-6 sm:p-8 space-y-4 shadow-[var(--sh-lg)]">
              <div className="flex flex-wrap items-center gap-2">
                <Mark color="surface">RoleLoop Pro Feature</Mark>
                <Mark color="coral">
                  <span className="line-through opacity-70 mr-1">₹300</span> ₹199/mo
                </Mark>
              </div>
              <h2 className="headline text-xl sm:text-2xl text-[var(--ink)]">
                Unlock All {oaChallenges.length} Auto-Graded Coding Exams
              </h2>
              <p className="text-xs sm:text-sm text-[var(--ink-2)] leading-relaxed max-w-2xl">
                All 5 Browser IDE consoles (Java 17, Python 3.12, JS/TS, SQL &amp; HTML/CSS) stay
                free on your 5-Day Starter plan. Browse all {oaChallenges.length} exams below — unlock Pro for{" "}
                <strong>₹199/mo</strong>.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link href="/pricing?upgrade=pro" className="btn btn-primary press">
                  Unlock Everything for ₹199/mo →
                </Link>
                <Button
                  type="button"
                  onClick={() => {
                    setOaMode(false);
                  }}
                >
                  Use Free Browser IDE Consoles
                </Button>
              </div>
            </Card>

            <Card className="p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label>
                  All {oaChallenges.length} Auto-Graded Coding Exams (Locked on Free)
                </Label>
                <Link href="/pricing?upgrade=pro" className="text-xs font-extrabold text-[var(--accent)] underline">
                  Upgrade to Unlock All →
                </Link>
              </div>
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-[var(--ink-3)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  enterKeyHint="search"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  aria-label="Search 40 coding exams"
                  placeholder="Search 40 exams by title, language (JS, Python, Java, SQL) or #..."
                  className="rl-input !pl-8 !py-1.5 text-base sm:text-xs"
                />
              </div>
              {(() => {
                const qTerm = catalogSearch.trim().toLowerCase();
                const filteredExams = oaChallenges.map((ex, idx) => ({ ex, num: idx + 1 })).filter(
                  ({ ex, num }) =>
                    !qTerm ||
                    ex.title.toLowerCase().includes(qTerm) ||
                    ex.lang.toLowerCase().includes(qTerm) ||
                    ex.difficulty.toLowerCase().includes(qTerm) ||
                    `#${num}`.includes(qTerm) ||
                    String(num) === qTerm
                );
                const visibleExams =
                  qTerm || showAllCatalog ? filteredExams : filteredExams.slice(0, 18);
                return (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {visibleExams.map(({ ex, num }) => (
                        <Link
                          key={ex.id}
                          href="/pricing?upgrade=pro"
                          className="rounded-[var(--r-sm)] border border-[var(--line-mid)] hover:border-[var(--ink)] bg-[var(--paper-2)] p-3 flex items-start justify-between gap-2 no-underline transition-colors"
                        >
                          <div className="min-w-0 space-y-1">
                            <span className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)]">
                              Exam #{num} · {ex.lang.toUpperCase()} · {ex.difficulty}
                            </span>
                            <p className="text-xs font-extrabold text-[var(--ink)] truncate">
                              {ex.title}
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-1 rounded bg-[var(--paper-2)] border border-[var(--line-mid)] px-1.5 py-0.5 font-mono text-[9.5px] font-black text-[var(--ink)] shrink-0">
                            <Lock className="h-3 w-3" />
                            Pro
                          </span>
                        </Link>
                      ))}
                    </div>
                    {!qTerm && filteredExams.length > 18 && (
                      <div className="pt-1 flex justify-center">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => setShowAllCatalog((v) => !v)}
                        >
                          {showAllCatalog
                            ? "Show First 18 Exams"
                            : `Show All ${filteredExams.length} Exams (${filteredExams.length - 18} more) →`}
                        </Button>
                      </div>
                    )}
                  </>
                );
              })()}
            </Card>
          </div>
        ) : (
        <>

        {oaMode && (
          <Card variant="accent" accentColor="surface" className="p-4 space-y-3 border-l-4 border-l-[var(--accent)]">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
              <div className="lg:col-span-5">
                <Label>
                  Timed-Style Coding Exam (Zero Hints · Auto-Graded){" "}
                  {activeChallenge.pattern ? `· ${activeChallenge.pattern}` : ""}
                </Label>
                <h2 className="text-sm font-extrabold mt-0.5">{activeChallenge.title}</h2>
              </div>
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                <select
                  aria-label="Exam Language Filter"
                  value={oaLangFilter}
                  onChange={(e) => {
                    const k = e.target.value as "all" | "js" | "python" | "java" | "sql";
                    setOaLangFilter(k);
                    const firstMatch =
                      k === "all"
                        ? oaChallenges[0]
                        : oaChallenges.find((x) => x.lang === k);
                    if (firstMatch && firstMatch.id !== selectedOaId && k !== "all") {
                      setSelectedOaId(firstMatch.id);
                      setLang(firstMatch.lang);
                      setOutput(null);
                      setOaOutcome(null);
                    }
                  }}
                  className="sm:col-span-4 h-9 w-full rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] px-2.5 text-base sm:text-xs font-extrabold cursor-pointer"
                >
                  <option value="all">All Languages ({oaChallenges.length})</option>
                  <option value="js">JavaScript / TS</option>
                  <option value="python">Python 3.12</option>
                  <option value="java">Java 17</option>
                  <option value="sql">SQL Queries</option>
                </select>
                <select
                  aria-label="Select Coding Exam"
                  value={selectedOaId}
                  onChange={(e) => {
                    const ch =
                      oaChallenges.find((x) => x.id === e.target.value) ?? oaChallenges[0];
                    setSelectedOaId(ch.id);
                    setLang(ch.lang);
                    setOutput(null);
                    setOaOutcome(null);
                  }}
                  className="sm:col-span-8 h-9 w-full rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] px-2.5 text-base sm:text-xs font-bold cursor-pointer"
                >
                  {filteredOaChallenges.map((c) => {
                    const done = oaResults.find(
                      (r) => r.challengeId === c.id && r.passed === r.total
                    );
                    return (
                      <option key={c.id} value={c.id}>
                        {done ? "✓ " : ""}
                        {c.title} ({c.difficulty})
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>
            <p className="text-xs font-medium text-[var(--ink-2)]">
              {activeChallenge.prompt}
            </p>
            <div className="flex flex-wrap gap-2 text-[11px] font-mono">
              {activeChallenge.cases.map((c) => (
                <Mark key={c.label} color={c.hidden ? "surface" : "mint"}>
                  {c.hidden
                    ? `${c.label} (Hidden)`
                    : activeChallenge.lang === "sql"
                      ? `${c.label} (Tables: products, orders)`
                      : `${c.label}: (${c.argsJson}) => ${c.expectedJson}`}
                </Mark>
              ))}
            </div>
            {oaOutcome?.found && (
              <Mark color={oaOutcome.allPassed ? "acid" : "coral"}>
                <CheckCircle2 className="h-3.5 w-3.5 mr-1 inline" />
                {oaOutcome.passed}/{oaOutcome.total} Cases Passed
                {oaOutcome.allPassed ? " · Saved to Verified Transcript!" : ""}
              </Mark>
            )}
          </Card>
        )}

        {!oaMode && handoffLessonTitle && (
          <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] border-l-4 border-l-[var(--accent)] bg-[var(--paper-2)] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-extrabold text-[var(--ink)]">
              Loaded practice code from Visual Lesson: {handoffLessonTitle}
            </span>
            <button
              type="button"
              onClick={() => setHandoffLessonTitle(null)}
              className="inline-flex items-center min-h-[44px] sm:min-h-0 px-2 text-[11px] font-extrabold underline text-[var(--ink)] cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Mobile-only segmented tab bar (Code | Console) so phones skip scrolling past the editor */}
        <div
          role="tablist"
          aria-label="Mobile playground view"
          className="grid grid-cols-2 md:hidden gap-1 rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobilePane === "code"}
            onClick={() => setMobilePane("code")}
            className={`min-h-[42px] rounded-[var(--r-sm)] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-[background-color,color,transform] ${
              mobilePane === "code"
                ? "bg-[var(--ink)] text-[var(--paper)]"
                : "text-[var(--ink-2)]"
            }`}
          >
            <Code2 className="h-3.5 w-3.5 shrink-0" />
            Code
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobilePane === "console"}
            onClick={() => setMobilePane("console")}
            className={`min-h-[42px] rounded-[var(--r-sm)] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-[background-color,color,transform] ${
              mobilePane === "console"
                ? "bg-[var(--ink)] text-[var(--paper)]"
                : "text-[var(--ink-2)]"
            }`}
          >
            <Terminal className="h-3.5 w-3.5 shrink-0" />
            Console
            {(output || aiReview || running) && mobilePane === "code" && (
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${
                  running
                    ? "bg-amber-400"
                    : output && !output.ok
                      ? "bg-rose-500"
                      : "bg-emerald-500"
                }`}
              />
            )}
          </button>
        </div>

        {/* Clean 2-Pane Split Input | Output Workbench */}
        <div data-tour="pg-editor" className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          {/* Left Editor */}
          <Card className={`md:col-span-7 min-w-0 p-3 sm:p-4 space-y-3 ${mobilePane === "console" ? "hidden md:block" : "block"}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <Label>
                  {oaMode
                    ? `${activeChallenge.title} · Auto-Graded Tests`
                    : STARTERS[lang].label}
                </Label>
                <p className="text-[11px] text-[var(--ink-2)]">
                  {oaMode
                    ? `Tests your solution against ${activeChallenge.cases.length} sample + hidden edge cases`
                    : STARTERS[lang].runtimeNote}{" "}
                  · Runs: {runCount}
                  {pastedChars > 0 ? ` · Pasted: ${pastedChars} chars` : ""}
                </p>
              </div>
              <div className="relative w-full sm:w-auto min-w-0">
                <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap gap-1.5 w-full sm:w-auto pb-0.5 pr-6 sm:pr-0">
                  {!oaMode &&
                    STARTERS[lang].templates.map((tpl) => (
                    <Button
                      key={tpl.title}
                      size="sm"
                      className="shrink-0 whitespace-nowrap"
                      onClick={() => {
                        updateCode(tpl.code);
                        setOutput(null);
                      }}
                    >
                      {tpl.title}
                    </Button>
                  ))}
                  <Button
                    size="sm"
                    className="shrink-0 whitespace-nowrap"
                    onClick={() => {
                      updateCode(
                        oaMode ? activeChallenge.starterCode : STARTERS[lang].code
                      );
                      setOutput(null);
                      setOaOutcome(null);
                    }}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset
                  </Button>
                </div>
                <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-[var(--surface)] to-transparent sm:hidden" />
              </div>
            </div>

            <div className="rounded-[12px] border-2 border-[var(--ink)] overflow-hidden">
              <CodeEditorBox
                rows={13}
                language={lang}
                value={currentCode}
                onChange={updateCode}
                onPasteChars={(chars) => setPastedChars((p) => p + chars)}
                onRun={() => void handleRun()}
                ariaLabel={`${STARTERS[lang].label} playground editor`}
              />
            </div>

            {(lang === "python" || lang === "java") && !oaMode && (
              <div className="space-y-1">
                <Label htmlFor="pg-stdin" className="text-[10px]">
                  Optional Stdin Queue (one line per {lang === "java" ? "Scanner" : "input()"} read)
                </Label>
                <textarea
                  id="pg-stdin"
                  rows={2}
                  value={stdinInput}
                  onChange={(e) => setStdinInput(e.target.value)}
                  placeholder="Optional: line 1 for first input(), line 2 for second..."
                  className="w-full rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-2 font-mono text-base sm:text-xs whitespace-pre-wrap break-words [overflow-wrap:anywhere]"
                />
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="primary"
                  disabled={running}
                  onClick={() => void handleRun()}
                  className="hidden md:inline-flex !min-h-[42px] whitespace-nowrap"
                >
                  <Play className="h-4 w-4" />
                  {running
                    ? "Running..."
                    : oaMode
                      ? "Submit Exam Solution"
                      : "Run Code"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={aiReviewLoading}
                  onClick={() => void handleFreeAiCodeCheck()}
                  className="w-full sm:w-auto !min-h-[42px] shrink-0 whitespace-nowrap"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
                  {aiReviewLoading ? "Checking..." : "Free AI Bug & Speed Check"}
                </Button>
              </div>
              <div className="flex items-center gap-2 w-full sm:flex-1 min-w-0">
                <input
                  value={snippetTitle}
                  onChange={(e) => setSnippetTitle(e.target.value)}
                  placeholder="Name snippet to bookmark..."
                  className="rl-input flex-1 min-w-0 !py-1.5 min-h-[38px] sm:min-h-0 text-base sm:text-xs"
                />
                <Button type="button" size="sm" onClick={handleSaveSnippet} className="shrink-0 min-h-[38px] sm:min-h-0">
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  Save
                </Button>
              </div>
            </div>
          </Card>

          {/* Right Console / Explain Lines / Step Debugger & Bookmarks (fits both 360px mobile and desktop cleanly) */}
          <div className={`md:col-span-5 min-w-0 lg:sticky lg:top-[120px] space-y-4 ${mobilePane === "code" ? "hidden md:block" : "block"}`}>
            {!oaMode && (
              <div
                role="tablist"
                aria-label="Playground output and learning tools"
                className="grid grid-cols-3 gap-1 rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={rightPanelTab === "console"}
                  onClick={() => {
                    setAutoPlaying(false);
                    setRightPanelTab("console");
                  }}
                  className={`min-h-[44px] lg:min-h-0 lg:h-9 px-2 py-1 rounded-[var(--r-sm)] text-[11px] sm:text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                    rightPanelTab === "console"
                      ? "bg-[var(--ink)] text-[var(--paper)]"
                      : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                  }`}
                >
                  <Terminal className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Console</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={rightPanelTab === "explain"}
                  onClick={() => {
                    setAutoPlaying(false);
                    setRightPanelTab("explain");
                  }}
                  className={`min-h-[44px] lg:min-h-0 lg:h-9 px-2 py-1 rounded-[var(--r-sm)] text-[11px] sm:text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                    rightPanelTab === "explain"
                      ? "bg-[var(--ink)] text-[var(--paper)]"
                      : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                  }`}
                >
                  <ListTree className="h-3.5 w-3.5 shrink-0" />
                  <span className="xl:hidden truncate">Explain</span>
                  <span className="hidden xl:inline truncate">Explain Lines</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={rightPanelTab === "debug"}
                  onClick={() => setRightPanelTab("debug")}
                  className={`min-h-[44px] lg:min-h-0 lg:h-9 px-2 py-1 rounded-[var(--r-sm)] text-[11px] sm:text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                    rightPanelTab === "debug"
                      ? "bg-[var(--ink)] text-[var(--paper)]"
                      : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                  }`}
                >
                  <Bug className="h-3.5 w-3.5 shrink-0" />
                  <span className="xl:hidden truncate">Debug</span>
                  <span className="hidden xl:inline truncate">Step Debugger</span>
                </button>
              </div>
            )}

            {!oaMode && rightPanelTab === "explain" ? (
              <Card className="p-3 sm:p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label>Click Any Line to Translate ($0)</Label>
                  <Mark color="surface" className="text-[10px] font-mono">
                    {explainedLines.length} lines
                  </Mark>
                </div>

                <div className="max-h-[230px] sm:max-h-[260px] overflow-y-auto rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[#1B1B1A] divide-y divide-white/10">
                  {explainedLines.map((item) => {
                    const isSelected = activeExplainedLine?.lineNumber === item.lineNumber;
                    return (
                      <button
                        key={item.lineNumber}
                        type="button"
                        onClick={() => setSelectedExplainLine(item.lineNumber)}
                        className={`min-h-[34px] w-full text-left flex items-start gap-2 px-2.5 py-1.5 cursor-pointer transition-colors ${
                          isSelected
                            ? "bg-[var(--accent)]/30 text-white border-l-4 border-l-[var(--accent)]"
                            : "text-[#E5E7EB] hover:bg-white/5"
                        }`}
                      >
                        <span className="w-6 shrink-0 text-right font-mono text-[11px] text-[#9CA3AF] select-none pt-0.5">
                          {item.lineNumber}
                        </span>
                        <span className="min-w-0 flex-1 overflow-x-hidden font-mono text-xs whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                          {item.code.length > 0 ? item.code : " "}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {activeExplainedLine && (
                  <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[var(--ink)]">
                        Line {activeExplainedLine.lineNumber}
                      </span>
                      <Mark color="indigo" className="text-[10px]">
                        {activeExplainedLine.roleTag}
                      </Mark>
                    </div>
                    <pre className="rounded border border-[var(--line-mid)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--ink)] overflow-x-hidden whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                      {activeExplainedLine.code.trim() || "(empty line)"}
                    </pre>
                    <p className="text-xs sm:text-sm font-medium text-[var(--ink)] leading-relaxed">
                      {activeExplainedLine.summary}
                    </p>
                  </div>
                )}
              </Card>
            ) : !oaMode && rightPanelTab === "debug" ? (
              <Card className="p-3 sm:p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label>Step-by-Step Variable Debugger</Label>
                  {traceResult?.supported && traceResult.steps.length > 0 && (
                    <Mark color="mint" className="text-[10px] font-mono">
                      Step {Math.min(activeStepIdx, traceResult.steps.length - 1) + 1} /{" "}
                      {traceResult.steps.length}
                    </Mark>
                  )}
                </div>

                {!traceResult ? (
                  <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3.5 space-y-3">
                    <p className="text-xs text-[var(--ink-2)] leading-relaxed">
                      Walk through your code line by line and watch variables and console output
                      update live in your browser ($0, zero server calls).
                    </p>
                    <Button
                      type="button"
                      variant="primary"
                      onClick={handleStartStepTrace}
                      className="w-full sm:w-auto !min-h-[40px]"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Start Step Trace
                    </Button>
                  </div>
                ) : !traceResult.supported || traceResult.steps.length === 0 ? (
                  <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3.5 space-y-3">
                    <p className="text-xs font-medium text-[var(--ink)] leading-relaxed">
                      {traceResult.reason ?? "No traceable lines found in this snippet."}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" size="sm" onClick={handleStartStepTrace}>
                        <RotateCcw className="h-3.5 w-3.5" />
                        Re-try Trace
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        onClick={() => setRightPanelTab("explain")}
                      >
                        <ListTree className="h-3.5 w-3.5" />
                        Open Explain Lines
                      </Button>
                    </div>
                  </div>
                ) : (
                  (() => {
                    const safeIdx = Math.min(activeStepIdx, traceResult.steps.length - 1);
                    const step = traceResult.steps[safeIdx];
                    const varEntries = Object.entries(step.variables);
                    return (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            disabled={safeIdx <= 0}
                            onClick={() => {
                              setAutoPlaying(false);
                              setActiveStepIdx((p) => Math.max(0, p - 1));
                            }}
                            className="!min-h-[34px]"
                          >
                            <ChevronLeft className="h-3.5 w-3.5" />
                            Prev
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            disabled={safeIdx >= traceResult.steps.length - 1}
                            onClick={() => {
                              setAutoPlaying(false);
                              setActiveStepIdx((p) =>
                                Math.min(traceResult.steps.length - 1, p + 1)
                              );
                            }}
                            className="!min-h-[34px]"
                          >
                            Next Line
                            <ChevronRight className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant={autoPlaying ? "accent" : "default"}
                            onClick={() => {
                              if (safeIdx >= traceResult.steps.length - 1) {
                                setActiveStepIdx(0);
                              }
                              setAutoPlaying((v) => !v);
                            }}
                            className="!min-h-[34px]"
                          >
                            {autoPlaying ? (
                              <Pause className="h-3.5 w-3.5" />
                            ) : (
                              <Play className="h-3.5 w-3.5" />
                            )}
                            {autoPlaying ? "Pause" : "Auto Play"}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              setAutoPlaying(false);
                              setActiveStepIdx(0);
                            }}
                            className="!min-h-[34px]"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Reset
                          </Button>
                        </div>

                        {traceResult.reason && (
                          <Mark color="yellow" className="text-[11px] block">
                            {traceResult.reason}
                          </Mark>
                        )}

                        <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[#1B1B1A] text-white p-2.5 space-y-1">
                          <span className="text-[10px] font-mono font-bold uppercase text-[#93C5FD]">
                            Line {step.lineNumber}
                          </span>
                          <pre className="font-mono text-xs whitespace-pre-wrap break-words">
                            Line {step.lineNumber}: {step.codeLine || "(blank)"}
                          </pre>
                        </div>

                        <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-2.5 space-y-1">
                          <span className="text-[10px] font-extrabold uppercase tracking-wide text-[var(--ink-3)]">
                            What Just Happened
                          </span>
                          <p className="text-xs font-medium text-[var(--ink)] leading-relaxed">
                            {step.note}
                          </p>
                        </div>

                        <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--surface)] p-2.5 space-y-2">
                          <span className="text-[10px] font-extrabold uppercase tracking-wide text-[var(--ink-3)]">
                            Live Variables Watch ({varEntries.length})
                          </span>
                          {varEntries.length === 0 ? (
                            <p className="text-xs text-[var(--ink-2)]">
                              No variables assigned yet at this step.
                            </p>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {varEntries.map(([name, val]) => (
                                <span
                                  key={name}
                                  className="inline-flex flex-wrap items-baseline gap-1 max-w-full rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-2 py-1 font-mono text-[11px] break-all"
                                >
                                  <strong className="text-[var(--accent)]">{name}</strong>
                                  <span className="text-[var(--ink-3)]">=</span>
                                  <span className="text-[var(--ink)]">{val}</span>
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="space-y-1">
                          <span className="text-[10px] font-extrabold uppercase tracking-wide text-[var(--ink-3)]">
                            Console Output So Far
                          </span>
                          <pre className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[#102218] text-[#6EE7B7] p-2.5 font-mono text-xs max-h-28 overflow-auto whitespace-pre-wrap break-words">
                            {step.outputSoFar.length > 0
                              ? step.outputSoFar.join("\n")
                              : "(No output printed yet at this step)"}
                          </pre>
                        </div>
                      </div>
                    );
                  })()
                )}
              </Card>
            ) : lang === "html" && !oaMode ? (
              <Card className="p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label className="flex items-center gap-1.5">
                    <Eye className="h-3.5 w-3.5" />
                    Sandboxed UI Live Preview
                  </Label>
                  <div className="flex gap-1.5">
                    <Button
                      size="sm"
                      variant={previewMode === "mobile" ? "primary" : "default"}
                      onClick={() => setPreviewMode("mobile")}
                    >
                      Mobile 360px
                    </Button>
                    <Button
                      size="sm"
                      variant={previewMode === "desktop" ? "primary" : "default"}
                      onClick={() => setPreviewMode("desktop")}
                    >
                      Desktop
                    </Button>
                  </div>
                </div>
                <div className="overflow-x-auto flex justify-start sm:justify-center rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3">
                  <iframe
                    title="Playground HTML/CSS Preview"
                    sandbox="allow-scripts"
                    srcDoc={liveHtmlDoc}
                    className="bg-white rounded border border-[var(--line-mid)] h-72 shrink-0"
                    style={{
                      width: previewMode === "mobile" ? "360px" : "100%",
                      ...(previewMode === "desktop" ? { maxWidth: "100%" } : {}),
                    }}
                  />
                </div>
              </Card>
            ) : (
              <Card className="p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Label>Live Console Output</Label>
                    {running ? (
                      <Mark color="yellow" className="text-[10px] font-mono">
                        Running...
                      </Mark>
                    ) : (
                      output?.durationMs !== undefined && (
                        <Mark color="surface" className="text-[10px] font-mono">
                          {output.durationMs}ms
                        </Mark>
                      )
                    )}
                  </div>
                  {output && (
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          void navigator.clipboard?.writeText(output.text);
                          setCopiedOutput(true);
                          setTimeout(() => setCopiedOutput(false), 1500);
                        }}
                        className="min-h-[36px] sm:min-h-0 sm:!h-7 !px-2.5 sm:!px-2 text-[10px]"
                      >
                        <Copy className="h-3 w-3" />
                        {copiedOutput ? "Copied!" : "Copy"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => setOutput(null)}
                        className="min-h-[36px] sm:min-h-0 sm:!h-7 !px-2.5 sm:!px-2 text-[10px]"
                      >
                        Clear
                      </Button>
                    </div>
                  )}
                </div>
                {!running && output === null ? (
                  <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[#1B1B1A] text-[#9CA3AF] p-4 min-h-[160px] md:min-h-[210px] flex flex-col items-center justify-center gap-2 text-center">
                    <HairlineFigure
                      name="phosphor"
                      theme="dark"
                      plateColor="#1B1B1A"
                      size="sm"
                      label="Interactive code playground console ready"
                      className="!w-[152px] opacity-95"
                    />
                    <p className="text-xs font-mono leading-relaxed max-w-sm">
                      Tap &ldquo;Run Code&rdquo; to execute this program right in your browser with zero setup.
                    </p>
                  </div>
                ) : (
                  <pre
                    className={`rounded-[var(--r-sm)] border-2 border-[var(--ink)] p-3 text-xs font-mono min-h-[160px] md:min-h-[210px] max-h-[260px] md:max-h-[340px] overflow-auto whitespace-pre-wrap break-words ${
                      running
                        ? "bg-[#1B1B1A] text-[#FDE68A]"
                        : output?.ok
                          ? "bg-[#102218] text-[#6EE7B7]"
                          : "bg-[#2C1215] text-[#FCA5A5]"
                    }`}
                  >
                    {running
                      ? (runningStatus ?? "Executing in browser...")
                      : output?.text}
                  </pre>
                )}
              </Card>
            )}

            {aiReview && (
              <Card className="p-4 space-y-2 border-l-4 border-l-[var(--accent)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--ink)]">
                    <Sparkles className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                    {aiReview.headline}
                  </span>
                  <div className="flex items-center gap-2">
                    <AiSourceBadge
                      aiSource={aiReview.aiSource ?? (aiReview.source === "groq" ? "cloud_pool" : aiReview.source === "personal_key" ? "personal_key" : "builtin")}
                      personalKeyError={aiReview.personalKeyError}
                      compact
                    />
                    <button
                      type="button"
                      onClick={() => setAiReview(null)}
                      className="inline-flex items-center min-h-[44px] sm:min-h-0 px-2 text-[11px] font-bold text-[var(--ink-3)] hover:text-[var(--ink)] underline cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                </div>
                <p className="text-xs text-[var(--ink-2)] leading-relaxed">{aiReview.analogy}</p>
                <div className="space-y-1">
                  {aiReview.examples.map((ex) => (
                    <p key={ex.label} className="text-xs text-[var(--ink-2)] break-words">
                      <strong className="text-[var(--ink)]">{ex.label}:</strong> {ex.detail}
                    </p>
                  ))}
                </div>
                <p className="text-[11px] text-[var(--ink-2)] pt-1 border-t border-[var(--line-soft)]">
                  <strong className="text-[var(--ink)]">Speed &amp; Clean Tip:</strong>{" "}
                  {aiReview.complexityTip}
                </p>
              </Card>
            )}

            <Card variant="flat" className="p-4 space-y-2.5 bg-[var(--paper-2)]">
              <Label>Saved Browser Snippets ({savedSnippets.length})</Label>
              {savedSnippets.length === 0 ? (
                <p className="text-xs text-[var(--ink-2)]">
                  No saved snippets yet. Name your code above and click Save to keep personal
                  notes locally.
                </p>
              ) : (
                <div className="divide-y divide-[var(--line-soft)] rounded-[var(--r-sm)] bg-[var(--surface)] max-h-56 overflow-y-auto">
                  {savedSnippets.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setOaMode(false);
                          setLang(s.lang);
                          setCodeByLang((p) => ({ ...p, [s.lang]: s.code }));
                          setOutput(null);
                          setOaOutcome(null);
                          setTraceResult(null);
                          setActiveStepIdx(0);
                          setAutoPlaying(false);
                          setSelectedExplainLine(1);
                        }}
                        className="text-left min-w-0 flex-1"
                      >
                        <p className="font-bold truncate">{s.title}</p>
                        <p className="text-[10px] font-mono text-[var(--ink-2)]">
                          {s.lang.toUpperCase()} · {s.savedAt}
                        </p>
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${s.title}`}
                        onClick={() => handleDeleteSnippet(s.id)}
                        className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-auto sm:w-auto sm:p-1 text-[var(--danger)] hover:opacity-80 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
        <MobileActionDock ariaLabel="Playground quick actions" className="md:hidden">
          <Button
            type="button"
            variant="primary"
            disabled={running}
            onClick={() => void handleRun()}
            className="flex-1 min-h-[44px] active:scale-[0.98] transition-transform"
          >
            <Play className="h-4 w-4 shrink-0" />
            {running
              ? "Running..."
              : oaMode
                ? "Submit Exam"
                : "Run Code"}
          </Button>
          <Button
            type="button"
            onClick={() => setMobilePane((p) => (p === "code" ? "console" : "code"))}
            className="shrink-0 min-h-[44px] px-3.5 active:scale-[0.98] transition-transform"
          >
            {mobilePane === "code" ? (
              <>
                <Terminal className="h-4 w-4 shrink-0" />
                Output
              </>
            ) : (
              <>
                <Code2 className="h-4 w-4 shrink-0" />
                Code
              </>
            )}
          </Button>
        </MobileActionDock>
        </>
        )}
        </>
        )}
      </div>
      <LobbyWalkthrough
        open={pgTourOpen}
        steps={PLAYGROUND_WALKTHROUGH_STEPS}
        dialogLabel="Coding Playground Walkthrough"
        onClose={() => closePgTour()}
      />
    </AppShell>
  );
}
