import type { InterviewBankLang, InterviewBankQuestion } from "./interview-bank-types";

// ---------------------------------------------------------------------------
// 1. INTERACTIVE GIT & LINUX SHELL PUZZLE ENGINE ($0, 100% Client-Side)
// ---------------------------------------------------------------------------

export interface GitLinuxPuzzle {
  id: string;
  category: "git" | "linux";
  title: string;
  goal: string;
  hint: string;
  starterPrompt: string;
  expectedSteps: Array<{
    id: string;
    label: string;
    matcher: RegExp;
    successOutput: string;
  }>;
  sampleSolution: string[];
}

export const GIT_LINUX_PUZZLES: GitLinuxPuzzle[] = [
  {
    id: "git-feature-branch",
    category: "git",
    title: "1. Create Feature Branch & Commit Fix",
    goal: "Create a branch named `fix-checkout`, stage `route.ts`, and commit your change cleanly.",
    hint: "Use `git checkout -b fix-checkout` (or `git switch -c fix-checkout`), then `git add .` and `git commit -m \"fix\"`.",
    starterPrompt: "student@roleloop:~/shopfast (main)$",
    expectedSteps: [
      {
        id: "branch",
        label: "Create & switch to branch `fix-checkout`",
        matcher: /^git\s+(checkout\s+-b|switch\s+-c)\s+fix-checkout\b/i,
        successOutput: "Switched to a new branch 'fix-checkout'",
      },
      {
        id: "stage",
        label: "Stage modified files (`git add`)",
        matcher: /^git\s+add\s+(\.|(\.\/)?(backend\/)?route\.ts|-A|--all)(\s|$)/i,
        successOutput: "Staged backend/route.ts for commit.",
      },
      {
        id: "commit",
        label: "Create commit with message (`git commit -m ...`)",
        matcher: /^git\s+commit\s+-m\s+["'].+["']/i,
        successOutput: "[fix-checkout a7c41d2] Commit recorded cleanly. 1 file changed, 6 insertions(+).",
      },
    ],
    sampleSolution: [
      "git checkout -b fix-checkout",
      "git add .",
      'git commit -m "fix checkout qty validation"',
    ],
  },
  {
    id: "git-merge-clean",
    category: "git",
    title: "2. Sync Main & Merge Feature Branch",
    goal: "Check current branch status, switch back to `main`, and merge `fix-checkout` cleanly.",
    hint: "Run `git status`, then `git checkout main` (or `git switch main`), then `git merge fix-checkout`.",
    starterPrompt: "student@roleloop:~/shopfast (fix-checkout)$",
    expectedSteps: [
      {
        id: "status",
        label: "Inspect working tree (`git status`)",
        matcher: /^git\s+status\b/i,
        successOutput: "On branch fix-checkout\nnothing to commit, working tree clean",
      },
      {
        id: "main",
        label: "Switch to `main` branch",
        matcher: /^git\s+(checkout|switch)\s+main\b/i,
        successOutput: "Switched to branch 'main'",
      },
      {
        id: "merge",
        label: "Merge `fix-checkout` into `main`",
        matcher: /^git\s+merge\s+fix-checkout\b/i,
        successOutput: "Updating 31f92a1..a7c41d2\nFast-forward — 1 file changed, 6 insertions(+).",
      },
    ],
    sampleSolution: ["git status", "git switch main", "git merge fix-checkout"],
  },
  {
    id: "linux-grep-logs",
    category: "linux",
    title: "3. Hunt Production 500 Errors with `grep`",
    goal: "List files in `/var/log/app`, then filter lines containing `ERROR` in `server.log`.",
    hint: "Run `ls`, then `grep ERROR server.log` (or `grep -i error server.log`).",
    starterPrompt: "student@roleloop:/var/log/app$",
    expectedSteps: [
      {
        id: "ls",
        label: "Inspect log directory (`ls`)",
        matcher: /^ls(\s+-\w+)?\b/i,
        successOutput: "access.log   deploy.sh   server.log   metrics.json",
      },
      {
        id: "grep",
        label: "Filter ERROR lines (`grep ERROR server.log`)",
        matcher: /^grep\s+(-[a-z]+\s+)?["']?error["']?\s+server\.log\b/i,
        successOutput:
          "[10:14:02] ERROR POST /api/checkout status=500 qty=0\n[10:14:09] ERROR DB pool timeout on checkout_tx",
      },
    ],
    sampleSolution: ["ls -la", "grep ERROR server.log"],
  },
  {
    id: "linux-chmod-script",
    category: "linux",
    title: "4. Fix Script Permissions (`chmod`) & Run",
    goal: "Check permissions on `deploy.sh`, grant execute permission (`chmod +x deploy.sh`), and run `./deploy.sh`.",
    hint: "Try `ls -l deploy.sh`, then `chmod +x deploy.sh` (or `chmod 755 deploy.sh`), then `./deploy.sh`.",
    starterPrompt: "student@roleloop:~/release$",
    expectedSteps: [
      {
        id: "check",
        label: "Check file mode (`ls -l`)",
        matcher: /^ls\s+-l/i,
        successOutput: "-rw-r--r-- 1 student dev 412 deploy.sh (missing +x execute bit!)",
      },
      {
        id: "chmod",
        label: "Make `deploy.sh` executable (`chmod +x` or `755`)",
        matcher: /^chmod\s+(\+x|755|u\+x)\s+deploy\.sh\b/i,
        successOutput: "Updated mode to -rwxr-xr-x on deploy.sh",
      },
      {
        id: "run",
        label: "Execute script (`./deploy.sh`)",
        matcher: /^(\.\/deploy\.sh|bash\s+deploy\.sh)\b/i,
        successOutput: "✓ Healthcheck 200 OK · Release deployed cleanly with zero downtime.",
      },
    ],
    sampleSolution: ["ls -l deploy.sh", "chmod +x deploy.sh", "./deploy.sh"],
  },
];

export interface ShellCommandEvaluation {
  matchedStepId: string | null;
  output: string;
  isError: boolean;
}

export function evaluateGitLinuxCommand(
  puzzle: GitLinuxPuzzle,
  rawCmd: string,
  completedStepIds: string[]
): ShellCommandEvaluation {
  const cmd = rawCmd.trim();
  if (!cmd) {
    return { matchedStepId: null, output: "", isError: false };
  }
  if (cmd === "help") {
    return {
      matchedStepId: null,
      output: `Hint: ${puzzle.hint}\nRemaining goals:\n${puzzle.expectedSteps
        .map((s) => `${completedStepIds.includes(s.id) ? "✓" : "○"} ${s.label}`)
        .join("\n")}`,
      isError: false,
    };
  }
  if (cmd === "pwd") {
    const promptDir = puzzle.starterPrompt.match(/:([^$\s]+?)(?:\s*\([^)]*\))?\$$/)?.[1];
    const resolvedDir = promptDir
      ? promptDir.replace(/^~(?=\/|$)/, "/home/student")
      : puzzle.category === "git"
        ? "/home/student/shopfast"
        : puzzle.id === "linux-chmod-script"
          ? "/home/student/release"
          : "/var/log/app";
    return {
      matchedStepId: null,
      output: resolvedDir,
      isError: false,
    };
  }

  for (const step of puzzle.expectedSteps) {
    if (step.matcher.test(cmd)) {
      return {
        matchedStepId: step.id,
        output: step.successOutput,
        isError: false,
      };
    }
  }

  return {
    matchedStepId: null,
    output: `Command not matched for this step: "${cmd}". Type 'help' to see the exact command hint.`,
    isError: true,
  };
}

// ---------------------------------------------------------------------------
// 2. SYSTEM DESIGN TRAFFIC SIMULATOR ENGINE ($0, Interactive Architecture)
// ---------------------------------------------------------------------------

export type SystemDesignNodeId =
  | "cdn"
  | "load_balancer"
  | "redis_cache"
  | "api_autoscale"
  | "read_replica"
  | "message_queue";

export interface SystemDesignComponentSpec {
  id: SystemDesignNodeId;
  label: string;
  layer: "Edge" | "Compute" | "Data" | "Async";
  benefit: string;
}

export const SYSTEM_DESIGN_COMPONENTS: SystemDesignComponentSpec[] = [
  {
    id: "cdn",
    label: "Edge CDN",
    layer: "Edge",
    benefit: "Serves static assets & images near users, absorbing ~35% of raw traffic.",
  },
  {
    id: "load_balancer",
    label: "Load Balancer",
    layer: "Edge",
    benefit: "Spreads requests across API pods and performs automatic health checks.",
  },
  {
    id: "api_autoscale",
    label: "API Auto-Scaling (4x Pods)",
    layer: "Compute",
    benefit: "Multiplies compute capacity during flash-sale spikes.",
  },
  {
    id: "redis_cache",
    label: "In-Memory Cache",
    layer: "Data",
    benefit: "Handles hot reads in ~2ms, offloading ~75% of repeated DB queries.",
  },
  {
    id: "read_replica",
    label: "DB Read Replicas",
    layer: "Data",
    benefit: "Splits heavy SELECT analytics away from the Primary Write DB.",
  },
  {
    id: "message_queue",
    label: "Async Message Queue",
    layer: "Async",
    benefit: "Buffers email/webhook bursts so checkout never blocks or drops writes.",
  },
];

export interface TrafficSimulationResult {
  rps: number;
  p95LatencyMs: number;
  errorRatePct: number;
  cacheHitPct: number;
  apiCpuPct: number;
  dbLoadPct: number;
  status: "healthy" | "degraded" | "overloaded";
  bottleneckNote: string;
  recommendedNextNode?: SystemDesignNodeId;
}

export function simulateSystemArchitecture(
  rps: number,
  enabledNodes: SystemDesignNodeId[]
): TrafficSimulationResult {
  const safeRps = Math.max(500, Math.min(100000, Math.round(rps)));
  const has = (id: SystemDesignNodeId) => enabledNodes.includes(id);

  // Effective traffic hitting compute after CDN static offload
  const computeRps = has("cdn") ? safeRps * 0.65 : safeRps;

  // Compute capacity
  const baseApiCap = has("load_balancer")
    ? has("api_autoscale")
      ? 72000
      : 22000
    : 6000;
  const apiCpuPct = Math.min(100, Math.round((computeRps / baseApiCap) * 100));

  // Cache offload & DB load
  const cacheHitPct = has("redis_cache") ? 78 : 0;
  const dbReadsAfterCache = computeRps * (1 - cacheHitPct / 100);
  const dbCapacity =
    (has("read_replica") ? 24000 : 7500) + (has("message_queue") ? 8000 : 0);
  const dbLoadPct = Math.min(100, Math.round((dbReadsAfterCache / dbCapacity) * 100));

  const maxLoad = Math.max(apiCpuPct, dbLoadPct);
  let p95LatencyMs = 28;
  if (has("cdn")) p95LatencyMs -= 6;
  if (has("redis_cache")) p95LatencyMs -= 8;
  if (maxLoad > 60) p95LatencyMs += Math.round((maxLoad - 60) * 4.5);
  if (maxLoad >= 95) p95LatencyMs += 640;

  let errorRatePct = 0;
  if (maxLoad > 85) {
    errorRatePct = Number(Math.min(48, (maxLoad - 85) * 1.9).toFixed(1));
  }

  let status: TrafficSimulationResult["status"] = "healthy";
  if (errorRatePct >= 5 || maxLoad >= 95) status = "overloaded";
  else if (maxLoad >= 75 || p95LatencyMs > 180) status = "degraded";

  let bottleneckNote = "Architecture handles this load cleanly with low P95 latency.";
  let recommendedNextNode: SystemDesignNodeId | undefined;

  if (apiCpuPct >= dbLoadPct && apiCpuPct >= 75) {
    if (!has("load_balancer")) {
      bottleneckNote = "Single API server is saturated. Add a Load Balancer first to spread traffic.";
      recommendedNextNode = "load_balancer";
    } else if (!has("api_autoscale")) {
      bottleneckNote = "API tier CPU is near ceiling. Enable API Auto-Scaling (4x Pods).";
      recommendedNextNode = "api_autoscale";
    } else if (!has("cdn")) {
      bottleneckNote = "Static asset traffic is burning compute. Enable Edge CDN.";
      recommendedNextNode = "cdn";
    } else {
      bottleneckNote = `API compute tier is saturated (${apiCpuPct}% CPU) even with all 6 scaling layers enabled. Scale pods horizontally or shed non-critical traffic.`;
    }
  } else if (dbLoadPct >= 75) {
    if (!has("redis_cache")) {
      bottleneckNote = "Primary DB is hammered by repeated reads. Add In-Memory Cache.";
      recommendedNextNode = "redis_cache";
    } else if (!has("read_replica")) {
      bottleneckNote = "Database read queries are queueing. Add DB Read Replicas.";
      recommendedNextNode = "read_replica";
    } else if (!has("message_queue")) {
      bottleneckNote = "Write spikes are blocking checkout. Add an Async Message Queue.";
      recommendedNextNode = "message_queue";
    } else {
      bottleneckNote = `Database tier is saturated (${dbLoadPct}% load) even with all 6 scaling layers enabled. Shard writes or expand read capacity.`;
    }
  } else if (status === "overloaded") {
    bottleneckNote = `System is overloaded (P95 ${Math.max(12, p95LatencyMs)}ms, ${errorRatePct}% errors). Add capacity or shed traffic.`;
  } else if (status === "degraded") {
    bottleneckNote = `System is under elevated latency (P95 ${Math.max(12, p95LatencyMs)}ms). Monitor tier headroom closely.`;
  }

  return {
    rps: safeRps,
    p95LatencyMs: Math.max(12, p95LatencyMs),
    errorRatePct,
    cacheHitPct,
    apiCpuPct,
    dbLoadPct,
    status,
    bottleneckNote,
    recommendedNextNode,
  };
}

// ---------------------------------------------------------------------------
// 3. 1v1 FRIEND CODING DUEL ENGINE ($0 Deterministic Seed URLs)
// ---------------------------------------------------------------------------

export interface FriendDuelSession {
  code: string;
  lang: InterviewBankLang;
  durationSeconds: number;
  questions: InterviewBankQuestion[];
}

export function createFriendDuelCode(lang: InterviewBankLang, nowMs = Date.now()): string {
  const token = (Math.floor(nowMs / 1000) % 90000 + 10000).toString(36).toUpperCase();
  return `${lang}-${token}`;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Deterministically picks 2 balanced questions (1 Easy + 1 Medium) for any shared duel code
 * so two students opening the same `?duel=python-XYZ` link get the exact same 15-min sprint.
 */
export function resolveFriendDuelSession(
  duelCode: string,
  allQuestions: InterviewBankQuestion[]
): FriendDuelSession | null {
  const clean = duelCode.trim();
  const [rawLang] = clean.split("-");
  const lowerLang = (rawLang ?? "").toLowerCase();
  const lang: InterviewBankLang =
    lowerLang === "java" || lowerLang === "sql" || lowerLang === "python"
      ? lowerLang
      : "python";

  const pool = allQuestions.filter((q) => q.lang === lang);
  if (pool.length < 2) return null;

  const easyPool = pool.filter((q) => q.difficulty === "Easy");
  const medPool = pool.filter((q) => q.difficulty === "Medium");
  const h = hashSeed(clean.toUpperCase());

  const q1 =
    (easyPool.length > 0 ? easyPool[h % easyPool.length] : pool[h % pool.length])!;
  const q2Candidates = (medPool.length > 0 ? medPool : pool).filter((q) => q.id !== q1.id);
  const q2 = q2Candidates[(Math.floor(h / 7) % q2Candidates.length)] ?? pool.find((q) => q.id !== q1.id)!;

  return {
    code: clean.toUpperCase(),
    lang,
    durationSeconds: 15 * 60,
    questions: [q1, q2],
  };
}
