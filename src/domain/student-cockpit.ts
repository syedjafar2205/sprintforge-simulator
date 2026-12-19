export type TargetRolePackId =
  | "fullstack_js"
  | "product_sde"
  | "service_campus"
  | "data_ai"
  | "qa_sdet";

export interface TargetRolePackSpec {
  id: TargetRolePackId;
  label: string;
  shortLabel: string;
  subtitle: string;
  recommendedLearnTrack: string;
  recommendedArenaLang: "python" | "java" | "sql";
  dailyFocusLabel: string;
}

export const TARGET_ROLE_PACKS: TargetRolePackSpec[] = [
  {
    id: "fullstack_js",
    label: "Full-Stack Web Developer (JS/TS · SQL · React)",
    shortLabel: "Full-Stack",
    subtitle: "Frontend UI, Node/API routes, SQL queries & PR workflows",
    recommendedLearnTrack: "sql",
    recommendedArenaLang: "sql",
    dailyFocusLabel: "SQL + API Sprint Flow",
  },
  {
    id: "product_sde",
    label: "Product SDE (Java / Python · DSA · Sys Design)",
    shortLabel: "Product SDE",
    subtitle: "Top-75 coding ladder, clean edge cases & architecture",
    recommendedLearnTrack: "java",
    recommendedArenaLang: "java",
    dailyFocusLabel: "DSA Patterns + Code Review",
  },
  {
    id: "service_campus",
    label: "Campus Placements (Python / Java · SQL · Core CS)",
    shortLabel: "Campus Prep",
    subtitle: "Qualifier timed mocks, OS/DBMS/CN + coding basics",
    recommendedLearnTrack: "python",
    recommendedArenaLang: "python",
    dailyFocusLabel: "Python Basics + Timed Mocks",
  },
  {
    id: "data_ai",
    label: "AI & Data Engineer (Python · SQL · LLMs & RAG)",
    shortLabel: "AI & Data",
    subtitle: "LLMs, RAG pipelines, SQL analytics & visual AI agents",
    recommendedLearnTrack: "sql",
    recommendedArenaLang: "python",
    dailyFocusLabel: "AI Academy + SQL Tuning",
  },
  {
    id: "qa_sdet",
    label: "Automation QA / SDET (Playwright · Selenium · API)",
    shortLabel: "QA / SDET",
    subtitle: "Regression suites, boundary assertions & Bug Monitor",
    recommendedLearnTrack: "qa_security",
    recommendedArenaLang: "java",
    dailyFocusLabel: "E2E Assertions + PR Gate",
  },
];

export interface DailyStudyTask {
  id: string;
  label: string;
  minutes: number;
  detail: string;
  href: string;
  ctaLabel: string;
}

export interface DailyStudyPlan {
  pack: TargetRolePackSpec;
  totalMinutes: number;
  tasks: DailyStudyTask[];
}

export function getTargetRolePack(packId?: string | null): TargetRolePackSpec {
  return (
    TARGET_ROLE_PACKS.find((p) => p.id === packId) ?? TARGET_ROLE_PACKS[0]!
  );
}

/**
 * Builds a concise, zero-overwhelm 45-minute daily checklist tailored to the student's target role
 * and live spaced-repetition due count.
 */
export function buildDailyStudyPlan(params: {
  packId?: string | null;
  dueReviewCount?: number;
  trackLabel?: string;
}): DailyStudyPlan {
  const pack = getTargetRolePack(params.packId);
  const dueCount = Math.max(0, params.dueReviewCount ?? 0);

  const tasks: DailyStudyTask[] = [
    {
      id: "visual_lesson",
      label: "Watch & Trace 1 Visual Lesson",
      minutes: 10,
      detail: `${params.trackLabel || pack.recommendedLearnTrack.toUpperCase()} interactive step-by-step trace + 10s check`,
      href: `/learn?track=${pack.recommendedLearnTrack}`,
      ctaLabel: "Open Lesson",
    },
    {
      id: "flashcard_review",
      label:
        dueCount > 0
          ? `Revise ${dueCount} Due Flashcard${dueCount === 1 ? "" : "s"}`
          : "5-Min Mistake Notebook & Notes",
      minutes: 5,
      detail:
        dueCount > 0
          ? "Active recall on yesterday's tricky questions"
          : "Review saved cheat notes or bookmark 1 tricky concept",
      href: "/challenges?tab=notebook",
      ctaLabel: "Open Notebook",
    },
    {
      id: "coding_problem",
      label: `Solve 1 ${pack.recommendedArenaLang.toUpperCase()} Coding Challenge`,
      minutes: 15,
      detail: `${pack.dailyFocusLabel} with hidden test cases & line hints`,
      href: "/challenges",
      ctaLabel: "Open Arena",
    },
    {
      id: "sprint_work",
      label: "Ship 1 Sprint Deliverable in My Work",
      minutes: 15,
      detail: "Use Guided Starter + Run & Verify inside your role IDE",
      href: "/workspace",
      ctaLabel: "Open My Work",
    },
  ];

  return {
    pack,
    totalMinutes: tasks.reduce((acc, t) => acc + t.minutes, 0),
    tasks,
  };
}

export interface LessonBookmarkNote {
  id: string;
  trackId: string;
  title: string;
  note: string;
  everydayTip: string;
  savedAt: string;
}

const BOOKMARK_KEY_PREFIX = "roleloop_lesson_notes_";

export function loadLessonBookmarks(userScope = "anon"): LessonBookmarkNote[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(`${BOOKMARK_KEY_PREFIX}${userScope}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter(
          (x): x is LessonBookmarkNote =>
            Boolean(x && typeof x === "object" && "id" in x && "title" in x)
        )
      : [];
  } catch {
    return [];
  }
}

export function saveLessonBookmarks(
  userScope: string,
  items: LessonBookmarkNote[]
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${BOOKMARK_KEY_PREFIX}${userScope}`,
      JSON.stringify(items.slice(-80))
    );
  } catch {
    // ignore storage quota errors
  }
}

export function upsertLessonBookmark(
  current: LessonBookmarkNote[],
  entry: Omit<LessonBookmarkNote, "savedAt">
): LessonBookmarkNote[] {
  const savedAt = new Date().toISOString();
  const next = current.filter((x) => x.id !== entry.id);
  next.unshift({ ...entry, savedAt });
  return next.slice(0, 80);
}

export function removeLessonBookmark(
  current: LessonBookmarkNote[],
  id: string
): LessonBookmarkNote[] {
  return current.filter((x) => x.id !== id);
}

/**
 * Generates an everyday, jargon-free explanation using relatable campus/real-world examples
 * with zero external AI/API cost.
 */
export function buildEverydaySimpleExplanation(params: {
  title: string;
  trackId?: string;
  whatIsIt: string;
  whyTeamsUseIt: string;
}): { headline: string; simpleStory: string; dailyRule: string } {
  const hay = `${params.title} ${params.whatIsIt} ${params.trackId ?? ""}`.toLowerCase();

  if (/\b(select|where|join|group by|sql|table|index|cte|database)\b/.test(hay)) {
    return {
      headline: "Everyday Hostel & Canteen Picture",
      simpleStory:
        "Think of your database table like a college register sheet. Instead of reading all 1,000 pages every time, you ask one exact question ('Show only CSE students with CGPA above 8') so only the 5 matching names land on your screen.",
      dailyRule: "Filter rows in SQL first -> send less data -> app feels instant.",
    };
  }
  if (/\b(array|list|hash|dict|map|pointer|window|binary search|loop|sort)\b/.test(hay)) {
    return {
      headline: "Everyday Roll-Number & Locker Picture",
      simpleStory:
        "Searching one by one through 1,000 exam papers takes minutes. Keeping a quick index locker (HashMap) or splitting the stack in half each time (Binary Search) finds the exact paper in just a few hops.",
      dailyRule: "Avoid checking every pair twice — remember seen values or move pointers inward.",
    };
  }
  if (/\b(api|http|route|endpoint|rest|status|400|401|403|idempoten|checkout)\b/.test(hay)) {
    return {
      headline: "Everyday Metro Ticket Counter Picture",
      simpleStory:
        "Think of your API route like a ticket clerk behind a glass window. Before issuing a ticket, the clerk verifies ID (401/403), checks qty >= 1 (400 if zero), and stamps a token so double-tapping Pay on slow Wi-Fi never charges twice.",
      dailyRule: "Validate bad input at the door before touching the database.",
    };
  }
  if (/\b(rag|llm|agent|prompt|embedding|vector|mcp|token)\b/.test(hay)) {
    return {
      headline: "Everyday Open-Book Exam Picture",
      simpleStory:
        "A raw AI model answers from memory like a closed-book test and sometimes guesses. RAG + Tools turns it into an open-book assistant: first fetch the exact verified page from your docs, then answer cleanly with real rules.",
      dailyRule: "Retrieve verified context first, enforce output rules, then take action.",
    };
  }
  if (/\b(git|branch|commit|merge|rebase|docker|ci|pipeline)\b/.test(hay)) {
    return {
      headline: "Everyday Exam Draft Folder Picture",
      simpleStory:
        "Think of a Git branch like making a clean photocopy of your project report before editing Chapter 3. If something breaks, the main file stays safe — and CI automatically checks every test before merging.",
      dailyRule: "Never edit live production directly; test your branch and commit small steps.",
    };
  }

  return {
    headline: "Plain-English Mental Model",
    simpleStory: `${params.whatIsIt.replace(/`/g, "")} In daily engineering, it keeps messy edge cases out and predictable results flowing to the user screen.`,
    dailyRule: params.whyTeamsUseIt.replace(/`/g, ""),
  };
}

export interface SpeechSynthesisVoiceLike {
  name?: string;
  lang?: string;
  localService?: boolean;
  default?: boolean;
}

const UNCLEAR_VOICE_REGEX =
  /(compact|espeak|festival|eloquence|albert|bad news|bells|boing|bubbles|trinoids|whisper|zarvox|junior|kathy|fred|ralph|organ|cellos|deranged|hysterical|pipe)/i;

const NEURAL_VOICE_REGEX =
  /(natural|neural|expressive|enhanced|premium|siri|studio|online.*natural)/i;

const INDIAN_VOICE_NAME_REGEX =
  /(neerja|prabhat|kavya|ananya|aarav|isha|rishi|veena|sangeeta|aman|tara|heera|ravi|en[-_]in[-_]x)/i;

/**
 * Scores a browser SpeechSynthesisVoice for pin-to-pin Indian English clarity
 * with zero network buffering lag.
 */
export function scoreSpeechVoice(v: SpeechSynthesisVoiceLike): number {
  const name = v.name || "";
  const lang = v.lang || "";
  if (!/^en/i.test(lang)) return -1000;
  if (UNCLEAR_VOICE_REGEX.test(name)) return -500;

  let score = 0;
  const isIndian = /^en[-_]IN/i.test(lang) || /\bindia\b/i.test(name);
  if (isIndian) score += 220;
  else if (/^en[-_]GB/i.test(lang)) score += 95;
  else if (/^en[-_](SG|AU|IE|NZ)/i.test(lang)) score += 85;
  else if (/^en[-_]US/i.test(lang)) score += 70;
  else score += 50;

  const isNeural = NEURAL_VOICE_REGEX.test(name);
  if (isNeural) score += 80;
  if (INDIAN_VOICE_NAME_REGEX.test(name)) score += 35;

  if (v.localService) {
    // Offline OS voices start in 0ms without HTTP round-trip stutters
    score += 45;
  } else if (/google/i.test(name) && !isNeural) {
    // Chrome desktop legacy Google remote voices frequently lag and stall at ~15s
    score -= 15;
  }

  return score;
}

/**
 * Picks the clearest Indian English (or closest natural fallback) voice.
 */
export function pickBestClearVoice<T extends SpeechSynthesisVoiceLike>(
  voices: readonly T[]
): T | null {
  if (!voices.length) return null;
  let best: T | null = null;
  let bestScore = 0;
  for (const v of voices) {
    const sc = scoreSpeechVoice(v);
    if (sc > bestScore) {
      bestScore = sc;
      best = v;
    }
  }
  return best;
}

/**
 * Picks the best zero-latency on-device English voice when a remote voice fails.
 */
export function pickLocalFallbackVoice<T extends SpeechSynthesisVoiceLike>(
  voices: readonly T[]
): T | null {
  const localOnly = voices.filter((v) => Boolean(v.localService));
  return pickBestClearVoice(localOnly);
}

/**
 * Normalizes technical text into smooth, natural spoken Indian English so
 * speechSynthesis never stumbles over syntax brackets, paths, slashes, or acronyms.
 */
export function normalizeForSpeech(raw: string): string {
  let out = raw
    .replace(/\bC\+\+/g, "C plus plus")
    .replace(/\bNode\.js\b/gi, "Node J S")
    .replace(/\bNext\.js\b/gi, "Next J S")
    .replace(/\bReact\.js\b/gi, "React")
    .replace(/\bHashMaps\b/g, "Hash Maps")
    .replace(/\bHashMap\b/g, "Hash Map")
    .replace(/\bmicrotasks\b/gi, "micro tasks")
    .replace(/\bmicrotask\b/gi, "micro task")
    .replace(/\bmacrotasks\b/gi, "macro tasks")
    .replace(/\bmacrotask\b/gi, "macro task")
    .replace(/\bAbortController\b/g, "Abort Controller")
    .replace(/\bSELECT\s+\*/gi, "Select all columns")
    .replace(/[`*#]/g, "")
    // Clean snake_case identifiers before stripping remaining markdown underscores
    .replace(/([a-z0-9])_([a-z0-9])/gi, "$1 $2")
    .replace(/([a-z0-9])_([a-z0-9])/gi, "$1 $2")
    .replace(/_/g, "")
    .replace(/~(\d)/g, "around $1")
    .replace(/~/g, " ")
    // Empty containers and array/map indexing syntax in prose
    .replace(/\[\s*\]/g, " empty list ")
    .replace(/\{\s*\}/g, " empty object ")
    .replace(/\b([a-zA-Z_][a-zA-Z0-9_]*)\[([^\[\]]{1,24})\]/g, "$1 of $2")
    // Currency & compute units before numeric/operator transforms
    .replace(/₹\s*([\d,]+(?:\.\d+)?)/g, "$1 rupees")
    .replace(/\bRs\.?\s*([\d,]+(?:\.\d+)?)/gi, "$1 rupees")
    .replace(/\b1\s*ms\b/g, "1 millisecond")
    .replace(/\b(\d+(?:\.\d+)?)\s*ms\b/g, "$1 milliseconds")
    .replace(/\b(\d+(?:\.\d+)?)\s*KB\b/g, "$1 kilobytes")
    .replace(/\b(\d+(?:\.\d+)?)\s*MB\b/g, "$1 megabytes")
    .replace(/\b(\d+(?:\.\d+)?)\s*GB\b/g, "$1 gigabytes")
    .replace(/\b24\s*\/\s*7\b/g, "24 by 7")
    // Key-value & pipeline arrows
    .replace(/\bkey\s*(?:->|=>|→|[-–])\s*value\b/gi, "key to value")
    .replace(/->|=>|→/g, " leads to ")
    .replace(/<-|←/g, " comes from ")
    // Comparison operators & bare equals (before stripping angle brackets!)
    .replace(/!==|!=/g, " is not equal to ")
    .replace(/===|==/g, " equals ")
    .replace(/>=/g, " is greater than or equal to ")
    .replace(/<=/g, " is less than or equal to ")
    .replace(/\s=\s/g, " equals ")
    .replace(/\s&\s/g, " and ")
    // Strip remaining syntax brackets only after arrows & comparison operators are normalized
    .replace(/[\[\]{}<>]/g, " ")
    // Big-O complexity notation
    .replace(/\bO\(1\)/g, "constant time")
    .replace(/\bO\(log\s*[nNkK]\)/g, "logarithmic time")
    .replace(/\bO\([nN]\s*log\s*[nNkK]\)/g, "n log n time")
    .replace(/\bO\(n\^2\s*log\s*n\)/gi, "n squared log n time")
    .replace(/\bO\(n\^2\)/gi, "quadratic time")
    .replace(/\bO\(2\^n\)/gi, "exponential time")
    .replace(/\bO\(V\s*\+\s*E\)/g, "order of V plus E time")
    .replace(/\bO\(([nN])\s*\*\s*([mMVkK])\)/g, "$1 times $2 time")
    .replace(/\bO\([nN]\)/g, "linear time")
    .replace(/\bO\(([a-zA-Z])\)/g, "order of $1")
    // Fixed slash terms & URL/API route paths BEFORE generic word/word rule
    .replace(/\bCI\s*\/\s*CD\b/gi, "C I C D")
    .replace(/\bUI\s*\/\s*UX\b/gi, "U I and U X")
    .replace(/\bI\s*\/\s*O\b/g, "I O")
    .replace(/\bTCP\s*\/\s*HTTP\b/gi, "T C P and H T T P")
    .replace(/\bJS\s*\/\s*TS\b/gi, "JavaScript or TypeScript")
    .replace(/\band\s*\/\s*or\b/gi, "and or")
    .replace(/(^|[\s(\['"])\/([a-z0-9_-]+(?:\/[a-z0-9_-]+)+)/gi, (_, lead: string, rest: string) => {
      const spokenPath = rest
        .split("/")
        .map((seg) => (seg.toLowerCase() === "api" ? "A P I" : seg))
        .join(" ");
      return `${lead}${spokenPath}`;
    })
    .replace(/(^|[\s(\['"])\/([a-z][a-z0-9_-]{1,20})\b/g, "$1$2")
    .replace(/([a-zA-Z0-9])\s*\/\s*([a-zA-Z0-9])/g, "$1 or $2")
    // Shorthand words & SQL uppercase keywords
    .replace(/\be\.g\.,?/gi, "for example,")
    .replace(/\bi\.e\.,?/gi, "that is,")
    .replace(/\betc\.?(?=\s|$|[.!?])/gi, "and so on")
    .replace(/\bvs\.?(?=\s|$)/gi, "versus")
    .replace(/\bqty\b/gi, "quantity")
    .replace(/\bauth\b/gi, "authentication")
    .replace(/\bIS\s+NOT\s+NULL\b/g, "is not null")
    .replace(/\bIS\s+NULL\b/g, "is null")
    .replace(/\bGROUP\s+BY\b/g, "group by")
    .replace(/\bORDER\s+BY\b/g, "order by")
    .replace(/\bCOUNT\b/g, "count")
    .replace(/\bSUM\b/g, "sum")
    .replace(/\bSELECT\b/g, "Select")
    .replace(/\bWHERE\b/g, "Where")
    .replace(/\bFROM\b/g, "From")
    .replace(/\bJOIN\b/g, "Join")
    .replace(/\bLIMIT\b/g, "Limit")
    .replace(/\bOFFSET\b/g, "Offset")
    .replace(/\bDESC\b/g, "descending")
    .replace(/\bASC\b/g, "ascending")
    // Technical acronyms spoken cleanly for Indian English learners
    .replace(/\bPostgreSQL\b/g, "Postgres S Q L")
    .replace(/\bMySQL\b/g, "My S Q L")
    .replace(/\bSQL\b/g, "S Q L")
    .replace(/\bAPIs\b/g, "A P Is")
    .replace(/\bAPI\b/g, "A P I")
    .replace(/\bREST\b/g, "Rest")
    .replace(/\bHTTPS\b/g, "H T T P S")
    .replace(/\bHTTP\b/g, "H T T P")
    .replace(/\bJWTs\b/g, "J W Ts")
    .replace(/\bJWT\b/g, "J W T")
    .replace(/\bDBs\b/g, "databases")
    .replace(/\bDB\b/g, "database")
    .replace(/\bPRs\b/g, "pull requests")
    .replace(/\bPR\b/g, "pull request")
    .replace(/\bIDs\b/g, "I D s")
    .replace(/\bID\b/g, "I D")
    .replace(/\bDSA\b/g, "D S A")
    .replace(/\bOOP\b/g, "O O P")
    .replace(/\bCLI\b/g, "C L I")
    .replace(/\bSDK\b/g, "S D K")
    .replace(/\bQA\b/g, "Q A")
    .replace(/\bUI\b/g, "U I")
    .replace(/\bUX\b/g, "U X")
    .replace(/\bJS\b/g, "JavaScript")
    .replace(/\bTS\b/g, "TypeScript")
    .replace(/\bLLMs\b/g, "L L Ms")
    .replace(/\bLLM\b/g, "L L M")
    .replace(/\bMCP\b/g, "M C P")
    .replace(/\bDLQ\b/g, "dead letter queue")
    .replace(/\bTTL\b/g, "T T L")
    .replace(/\bCTEs\b/g, "C T Es")
    .replace(/\bCTE\b/g, "C T E")
    .replace(/\bCSV\b/g, "C S V")
    .replace(/\bDOM\b/g, "D O M")
    .replace(/\bJVM\b/g, "J V M")
    .replace(/\bCSS\b/g, "C S S")
    .replace(/\bHTML\b/g, "H T M L")
    .replace(/\bTLS\b/g, "T L S")
    .replace(/\bDNS\b/g, "D N S")
    .replace(/\bTCP\b/g, "T C P")
    .replace(/\bUDP\b/g, "U D P")
    .replace(/\bRTT\b/g, "R T T")
    .replace(/\bBFS\b/g, "B F S")
    .replace(/\bDFS\b/g, "D F S")
    .replace(/\bXOR\b/g, "X O R")
    .replace(/\bB-?Tree\b/gi, "B Tree")
    .replace(/\bMVCC\b/g, "M V C C")
    .replace(/\bCQRS\b/g, "C Q R S")
    .replace(/\bOIDC\b/g, "O I D C")
    .replace(/\bPKI\b/g, "P K I")
    .replace(/\bIAM\b/g, "I A M")
    .replace(/\bSSRF\b/g, "S S R F")
    .replace(/\bWAF\b/g, "W A F")
    .replace(/\bSIEM\b/g, "S I E M")
    .replace(/\bSOAR\b/g, "S O A R")
    .replace(/\bVPC\b/g, "V P C")
    .replace(/\bHPA\b/g, "H P A")
    .replace(/\bSSH\b/g, "S S H")
    .replace(/\bSLA\b/g, "S L A")
    .replace(/\bRPS\b/g, "requests per second")
    .replace(/\bQPS\b/g, "queries per second")
    .replace(/\bSDLC\b/g, "S D L C")
    .replace(/\bADLC\b/g, "A D L C")
    .replace(/\bWBS\b/g, "W B S")
    .replace(/\bRACI\b/g, "R A C I")
    .replace(/\bEVM\b/g, "E V M")
    .replace(/\bFIFO\b/g, "first in first out")
    .replace(/\bLIFO\b/g, "last in first out")
    // Punctuation flow cleanup
    .replace(/\s*[·|•—–;]+\s*/g, ", ")
    .replace(/\(\s*\)/g, " ")
    .replace(/\(([^()]{1,120})\)/g, ", $1, ");

  // Strip comma/semicolon artifacts like ", ." or leading commas left after parenthetical removal
  out = out
    .replace(/^[,;:\s]+/, "")
    .replace(/\s+,/g, ",")
    .replace(/,\s*,+/g, ", ")
    .replace(/\s*[,;:]\s*(?=[.!?])/g, "")
    .replace(/\.\s*\.+/g, ".")
    .replace(/\s+/g, " ")
    .trim();

  return out;
}

/**
 * Splits a spoken script into smooth, well-sized clauses (~40-165 chars) so
 * speechSynthesis flows without tiny stutter pauses or Chrome's 15-second hang.
 */
export function splitSpeechSentences(script: string, maxChunkChars = 165): string[] {
  const normalized = normalizeForSpeech(script);
  if (!normalized) return [];

  const rawSentences = normalized
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 1);

  // Split overly long sentences FIRST at natural clause boundaries so playback stays well below Chrome's 15s cap
  const clauseChunks: string[] = [];
  for (const sentence of rawSentences) {
    if (sentence.length <= maxChunkChars) {
      clauseChunks.push(sentence);
      continue;
    }
    const subParts = sentence.split(/(?<=,|;|\b(?:and|so|because|while|when|where))\s+/i);
    let current = "";
    for (const part of subParts) {
      const piece = part.trim();
      if (!piece) continue;
      if (!current) {
        current = piece;
      } else if (current.length + 1 + piece.length <= maxChunkChars) {
        current = `${current} ${piece}`;
      } else {
        clauseChunks.push(current);
        current = piece;
      }
    }
    if (current) clauseChunks.push(current);
  }

  // Merge tiny lead-ins ("What is this?", "Why teams use it.", "Real life picture.") into the next chunk
  // AFTER splitting so no orphan 2-3 word utterance causes an audible pause/stutter.
  const mergedChunks: string[] = [];
  for (let i = 0; i < clauseChunks.length; i += 1) {
    const seg = clauseChunks[i]!;
    const next = clauseChunks[i + 1];
    if (seg.length <= 36 && next && seg.length + 1 + next.length <= maxChunkChars) {
      mergedChunks.push(`${seg} ${next}`);
      i += 1;
      continue;
    }
    const prev = mergedChunks[mergedChunks.length - 1];
    if (prev && prev.length <= 36 && prev.length + 1 + seg.length <= maxChunkChars) {
      mergedChunks[mergedChunks.length - 1] = `${prev} ${seg}`;
    } else {
      mergedChunks.push(seg);
    }
  }

  // Guard against ultra-long comma-less run-on chunks (> maxChunkChars)
  const finalChunks: string[] = [];
  for (const chunk of mergedChunks) {
    if (chunk.length <= maxChunkChars) {
      finalChunks.push(chunk);
      continue;
    }
    const words = chunk.split(" ");
    let line = "";
    for (const word of words) {
      if (!line) {
        line = word;
      } else if (line.length + 1 + word.length <= maxChunkChars) {
        line = `${line} ${word}`;
      } else {
        finalChunks.push(line);
        line = word;
      }
    }
    if (line) finalChunks.push(line);
  }

  return finalChunks.filter((c) => c.length > 1);
}

/**
 * Formats a clean spoken script for the browser speechSynthesis Audio Teacher.
 */
export function buildLessonAudioScript(params: {
  title: string;
  whatIsIt: string;
  whyTeamsUseIt: string;
  realLifePicture: string;
  commonMistake: string;
}): string {
  const clean = (s: string) => normalizeForSpeech(s).replace(/[.!?,;:]+$/, "").trim();
  return [
    `Lesson: ${clean(params.title)}.`,
    `In simple words: ${clean(params.whatIsIt)}.`,
    `Why teams use it: ${clean(params.whyTeamsUseIt)}.`,
    `Real life picture: ${clean(params.realLifePicture)}.`,
    `Watch out for this common mistake: ${clean(params.commonMistake)}.`,
  ].join(" ");
}

export interface FriendlyErrorDiagnosis {
  errorType: string;
  lineHint?: number;
  plainMeaning: string;
  socraticHint: string;
}

/**
 * Deterministic Socratic Error Translator ($0): turns cryptic Python / Java / JS / SQL errors
 * and failed assertion messages into a clear line-aware explanation without spoiling the solution.
 */
export function translateExecutionError(params: {
  lang: "python" | "java" | "sql" | "js" | "ts" | "tsx" | string;
  errorText: string;
  code?: string;
  failedCaseSummary?: string;
}): FriendlyErrorDiagnosis {
  const raw = `${params.errorText || ""} ${params.failedCaseSummary || ""}`.trim();
  const lineMatch =
    raw.match(/\bline\s+(\d+)\b/i) ??
    raw.match(/:(\d+):\d*\b/) ??
    raw.match(/\.java:(\d+)\b/i);
  const lineHint = lineMatch ? Number(lineMatch[1]) : undefined;

  if (/IndentationError|unexpected indent|expected an indented block/i.test(raw)) {
    return {
      errorType: "Python Indentation Mismatch",
      lineHint,
      plainMeaning:
        "Python uses spaces (usually 4 spaces) to know which lines belong inside `def`, `if`, or `for`.",
      socraticHint:
        "Check the spaces right before this line — every statement inside the same `if` or `for` block must start at the exact same column.",
    };
  }
  if (/SyntaxError|';' expected|unexpected token|unterminated/i.test(raw)) {
    return {
      errorType: "Syntax / Typo Issue",
      lineHint,
      plainMeaning:
        "A bracket `()`, brace `{}`, quote, colon `:`, or semicolon `;` is missing or mismatched.",
      socraticHint:
        lineHint
          ? `Look closely at line ${lineHint} (and the line just above it) for an unclosed bracket or missing colon/semicolon.`
          : "Scan your last edited lines for an unclosed quote, parenthesis, or missing colon/semicolon.",
    };
  }
  if (/IndexError|ArrayIndexOutOfBounds|StringIndexOutOfBounds|out of range/i.test(raw)) {
    return {
      errorType: "Index Out of Bounds",
      lineHint,
      plainMeaning:
        "Your loop or lookup tried to read a position that does not exist (like index `n` on an array of size `n`, or reading index `0` of an empty list).",
      socraticHint:
        "Check your loop bound (`i < len` instead of `<= len`) and guard empty inputs (`if len == 0`) before indexing `[0]`.",
    };
  }
  if (/KeyError|NoSuchElement/i.test(raw)) {
    return {
      errorType: "Missing Dictionary / Map Key",
      lineHint,
      plainMeaning:
        "Your code looked up a key in a dict/HashMap before checking whether that key already exists.",
      socraticHint:
        "Use `.get(key, 0)` (Python) or `.getOrDefault(key, 0)` / `containsKey` (Java) before reading or incrementing.",
    };
  }
  if (/NullPointerException|NoneType|undefined|Cannot read propert/i.test(raw)) {
    return {
      errorType: "Null / Empty Value Access",
      lineHint,
      plainMeaning:
        "A variable or object was `null` / `None` / `undefined` when your code tried to read a field or call a method on it.",
      socraticHint:
        "Verify what your helper returns when input is empty or missing, and add a quick `if (!val)` / `if x is None` guard first.",
    };
  }
  if (/ZeroDivisionError|division by zero|ArithmeticException/i.test(raw)) {
    return {
      errorType: "Division by Zero",
      lineHint,
      plainMeaning:
        "A denominator evaluated to `0` on an edge case (like empty array count = 0 or `qty = 0`).",
      socraticHint:
        "Guard against `count == 0` or `denom == 0` before dividing.",
    };
  }
  if (/no such column|no such table|syntax error at or near|missing.*SELECT|SQL/i.test(raw) && params.lang === "sql") {
    return {
      errorType: "SQL Query / Column Mismatch",
      lineHint,
      plainMeaning:
        "The SQL engine expected a specific table/column name, filter condition, or keyword order (`SELECT ... FROM ... WHERE ... ORDER BY`).",
      socraticHint:
        "Double-check the exact table & column names in the prompt, and verify whether `GROUP BY` or `ORDER BY` is needed.",
    };
  }
  if (/NameError|ReferenceError|cannot find symbol|is not defined/i.test(raw)) {
    return {
      errorType: "Undefined Variable or Function Name",
      lineHint,
      plainMeaning:
        "Your code referenced a variable, import, or method name that wasn't declared yet or has a small spelling mismatch.",
      socraticHint:
        "Check capitalization (`userId` vs `userid`) and make sure every variable is initialized before it is read.",
    };
  }
  if (/0\/|failed|Expected|mismatch|HTTP 400|Assertion/i.test(raw)) {
    return {
      errorType: "Edge Case / Output Mismatch",
      lineHint,
      plainMeaning:
        "Your code ran without crashing, but an edge case (like `0`, negative values, duplicates, or return format) didn't match the expected output.",
      socraticHint:
        "Compare your actual output vs Expected in the test log above — trace your `if` condition step by step on the smallest failing input.",
    };
  }

  return {
    errorType: "Check Your Logic Step-by-Step",
    lineHint,
    plainMeaning:
      "Execution stopped before passing all checks. Read the message above to locate the exact line.",
    socraticHint:
      "Print or inspect intermediate values on a tiny sample input and check edge cases (`0`, empty input, invalid status).",
  };
}
