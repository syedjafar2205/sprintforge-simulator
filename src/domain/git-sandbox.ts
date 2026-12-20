export interface GitMergeScenario {
  id: string;
  title: string;
  difficulty: "Beginner" | "Intermediate" | "Production Hotfix";
  storySummary: string;
  targetBranch: string;
  conflictFilePath: string;
  conflictedContent: string;
  mustContain: string[];
  mustNotContain: string[];
  resolutionHint: string;
}

export interface GitSandboxSession {
  scenarioId: string;
  currentBranch: string;
  branches: string[];
  mergedMain: boolean;
  conflictResolved: boolean;
  stagedFiles: string[];
  commits: Array<{ sha: string; branch: string; message: string }>;
  pushed: boolean;
  fileContent: string;
}

export const GIT_MERGE_SCENARIOS: GitMergeScenario[] = [
  {
    id: "git-checkout-conflict",
    title: "Scenario 1 · Feature Branch & Checkout Integer Paise Conflict",
    difficulty: "Beginner",
    storySummary:
      "Your teammate merged a security fix on `main` while you edited checkout totals. Merge `main` into `feat/checkout-fix`, resolve the conflict markers using server `dbProduct.pricePaise` + `qty <= 0` guard, stage, commit, and push.",
    targetBranch: "feat/checkout-fix",
    conflictFilePath: "src/app/api/checkout/route.ts",
    conflictedContent: `export async function POST(req: Request) {
  const { qty, dbProduct } = await req.json();
<<<<<<< HEAD
  // Old client float math without negative check
  const total = qty * 499.99;
=======
  if (!Number.isInteger(qty) || qty <= 0) {
    return Response.json({ error: "Invalid qty" }, { status: 400 });
  }
  const totalPaise = qty * dbProduct.pricePaise;
>>>>>>> main
  return Response.json({ ok: true, totalPaise });
}`,
    mustContain: ["Number.isInteger(qty)", "qty <= 0", "dbProduct.pricePaise", "totalPaise"],
    mustNotContain: ["<<<<<<<", "=======", ">>>>>>>", "499.99"],
    resolutionHint:
      "Remove all `<<<<<<<`, `=======`, `>>>>>>>` lines and keep the validated `qty <= 0` guard plus `dbProduct.pricePaise` integer calculation.",
  },
  {
    id: "git-sql-param-conflict",
    title: "Scenario 2 · Parameterized SQL & Auth Order Conflict",
    difficulty: "Intermediate",
    storySummary:
      "Fix a merge conflict on `feat/search-auth` where `main` patched SQL injection with `$1` parameters and early `401` auth check.",
    targetBranch: "feat/search-auth",
    conflictFilePath: "src/app/api/users/search/route.ts",
    conflictedContent: `export async function GET(req: Request, session: { id: string } | null) {
<<<<<<< HEAD
  const q = new URL(req.url).searchParams.get("q") ?? "";
  const rows = await pool.query("SELECT * FROM users WHERE name LIKE '%" + q + "%'");
  return Response.json({ rows });
=======
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const q = new URL(req.url).searchParams.get("q") ?? "";
  const rows = await pool.query(
    "SELECT id, name FROM users WHERE name ILIKE $1 LIMIT 20",
    [\`%\${q}%\`]
  );
  return Response.json({ rows });
>>>>>>> main
}`,
    mustContain: ["!session", "401", "ILIKE $1", "LIMIT 20"],
    mustNotContain: ["<<<<<<<", "=======", ">>>>>>>", "SELECT *"],
    resolutionHint:
      "Keep the early `!session` 401 return and the parameterized `ILIKE $1 LIMIT 20` query; delete conflict markers and unsafe string concatenation.",
  },
  {
    id: "git-hotfix-lock-conflict",
    title: "Scenario 3 · Release Hotfix & Button Double-Submit Conflict",
    difficulty: "Production Hotfix",
    storySummary:
      "Hotfix double payment click in `CheckoutButton.tsx` cleanly by merging `main`, removing `dangerouslySetInnerHTML`, and keeping `disabled={busy}`.",
    targetBranch: "fix/double-charge",
    conflictFilePath: "src/components/CheckoutButton.tsx",
    conflictedContent: `export function CheckoutButton({ busy, note, pay }: { busy: boolean; note: string; pay: () => void }) {
<<<<<<< HEAD
  return (
    <div>
      <div dangerouslySetInnerHTML={{ __html: note }} />
      <button onClick={pay}>Pay Now</button>
    </div>
  );
=======
  return (
    <div>
      <p>{note}</p>
      <button type="button" disabled={busy} onClick={pay}>
        {busy ? "Processing..." : "Pay Safely"}
      </button>
    </div>
  );
>>>>>>> main
}`,
    mustContain: ["<p>{note}</p>", "disabled={busy}", "Pay Safely"],
    mustNotContain: ["<<<<<<<", "=======", ">>>>>>>", "dangerouslySetInnerHTML"],
    resolutionHint:
      "Keep `<p>{note}</p>` and `<button type=\"button\" disabled={busy} ...>` while removing `dangerouslySetInnerHTML` and all Git markers.",
  },
];

export function createInitialGitSession(scenarioId: string): GitSandboxSession {
  const sc =
    GIT_MERGE_SCENARIOS.find((s) => s.id === scenarioId) ?? GIT_MERGE_SCENARIOS[0];
  return {
    scenarioId: sc.id,
    currentBranch: "main",
    branches: ["main"],
    mergedMain: false,
    conflictResolved: false,
    stagedFiles: [],
    commits: [{ sha: "a1b2c3d", branch: "main", message: "chore: sprint baseline commit" }],
    pushed: false,
    fileContent: sc.conflictedContent,
  };
}

function stripCodeComments(content: string): string {
  let out = "";
  let i = 0;
  let inQuote: "'" | '"' | "`" | null = null;
  while (i < content.length) {
    const ch = content[i];
    const next = content[i + 1];
    if (inQuote) {
      out += ch;
      if (ch === "\\" && i + 1 < content.length) {
        out += content[i + 1];
        i += 2;
        continue;
      }
      if (ch === inQuote) {
        inQuote = null;
      }
      i += 1;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === "`") {
      inQuote = ch;
      out += ch;
      i += 1;
      continue;
    }
    if (ch === "/" && next === "/") {
      while (i < content.length && content[i] !== "\n") {
        i += 1;
      }
      continue;
    }
    if (ch === "/" && next === "*") {
      i += 2;
      while (i < content.length && !(content[i] === "*" && content[i + 1] === "/")) {
        i += 1;
      }
      i += 2;
      out += " ";
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

function generateCommitSha(
  existingCommits: GitSandboxSession["commits"],
  seed: string
): string {
  const existing = new Set(existingCommits.map((c) => c.sha));
  let attempt = existingCommits.length;
  while (true) {
    const input = `${seed}#${attempt}`;
    let hash = 0x811c9dc5;
    for (let i = 0; i < input.length; i += 1) {
      hash ^= input.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    const sha = (hash >>> 0).toString(16).padStart(8, "0").slice(0, 7);
    if (!existing.has(sha)) return sha;
    attempt += 1;
  }
}

function flipConflictMarkersForRebase(content: string, replayedBranch: string): string {
  return content.replace(
    /<<<<<<< HEAD\r?\n([\s\S]*?)\r?\n=======\r?\n([\s\S]*?)\r?\n>>>>>>> main/,
    (_match, featureBlock: string, mainBlock: string) =>
      `<<<<<<< HEAD\n${mainBlock}\n=======\n${featureBlock}\n>>>>>>> ${replayedBranch}`
  );
}

export function verifyConflictFreeContent(
  scenario: GitMergeScenario,
  content: string
): { ok: boolean; reason: string } {
  if (/<<<<<<<|=======|>>>>>>>/.test(content)) {
    return {
      ok: false,
      reason: "Conflict markers (`<<<<<<<`, `=======`, `>>>>>>>`) still remain in the file.",
    };
  }
  for (const forbidden of scenario.mustNotContain) {
    if (content.includes(forbidden)) {
      return {
        ok: false,
        reason: `Unsafe/stale code \`${forbidden}\` is still present. Remove the buggy block.`,
      };
    }
  }
  const codeWithoutComments = stripCodeComments(content);
  for (const req of scenario.mustContain) {
    if (!codeWithoutComments.includes(req)) {
      return {
        ok: false,
        reason: `Missing required fix \`${req}\`. Check the hint below.`,
      };
    }
  }
  return { ok: true, reason: "Conflict cleanly resolved and verified against CI rules." };
}

export function runGitCommand(
  session: GitSandboxSession,
  rawCmd: string
): { next: GitSandboxSession; output: string; solvedNow?: boolean } {
  const sc =
    GIT_MERGE_SCENARIOS.find((s) => s.id === session.scenarioId) ??
    GIT_MERGE_SCENARIOS[0];
  const cmd = rawCmd.trim();
  if (!cmd) {
    return { next: session, output: "" };
  }

  if (cmd === "help" || cmd === "git help") {
    return {
      next: session,
      output: [
        "Available Sandbox Git Commands:",
        `1. git checkout -b ${sc.targetBranch}`,
        "2. git merge main          (surfaces merge conflict in editor)",
        "3. Edit file below to resolve <<<<<<< HEAD markers",
        `4. git add ${sc.conflictFilePath}  (or: git add .)`,
        '5. git commit -m "fix: resolve conflict cleanly"',
        `6. git push origin ${sc.targetBranch}`,
        "Also: git status | git branch | git log | git rebase main | git cherry-pick <sha>",
      ].join("\n"),
    };
  }

  if (cmd === "git branch") {
    const out = session.branches
      .map((b) => (b === session.currentBranch ? `* ${b}` : `  ${b}`))
      .join("\n");
    return { next: session, output: out };
  }

  if (cmd === "git status") {
    const conflictCheck = verifyConflictFreeContent(sc, session.fileContent);
    const branchCommits = session.commits.filter((c) => c.branch === session.currentBranch);
    const unpushedCount = session.pushed ? 0 : branchCommits.length;
    const lines = [`On branch ${session.currentBranch}`];
    if (session.currentBranch === "main") {
      lines.push(`Next step: create a feature branch -> git checkout -b ${sc.targetBranch}`);
    } else if (!session.mergedMain) {
      lines.push("Next step: pull latest sprint changes -> git merge main");
    } else if (!conflictCheck.ok) {
      lines.push(`Unmerged paths: both modified: ${sc.conflictFilePath}`);
      lines.push(`Reason: ${conflictCheck.reason}`);
    } else if (session.stagedFiles.length > 0) {
      lines.push(`Changes to be committed: modified: ${sc.conflictFilePath}`);
      lines.push('Next step: run `git commit -m "fix: resolve merge conflict"`');
    } else if (unpushedCount === 0 && !session.pushed) {
      lines.push(`Changes not staged for commit: modified: ${sc.conflictFilePath}`);
      lines.push("Next step: run `git add .`");
    } else if (unpushedCount > 0) {
      lines.push(
        `Your branch is ahead of 'origin/${session.currentBranch}' by ${unpushedCount} ${unpushedCount === 1 ? "commit" : "commits"}.`
      );
      lines.push(`Next step: run \`git push origin ${session.currentBranch}\``);
    } else {
      lines.push("nothing to commit, working tree clean (Synced with origin!)");
    }
    return { next: session, output: lines.join("\n") };
  }

  if (cmd === "git log" || cmd === "git log --oneline") {
    const reachableCommits = session.commits.filter(
      (c) => c.branch === "main" || c.branch === session.currentBranch
    );
    return {
      next: session,
      output: reachableCommits
        .slice()
        .reverse()
        .map((c) => `${c.sha} (${c.branch}) ${c.message}`)
        .join("\n"),
    };
  }

  const checkoutMatch = cmd.match(/^git\s+checkout\s+(?:-b\s+)?([a-zA-Z0-9._/-]+)$/);
  if (checkoutMatch) {
    const branch = checkoutMatch[1];
    const hasFlagB = /\s-b\s/.test(cmd);
    if (hasFlagB && session.branches.includes(branch)) {
      return {
        next: session,
        output: `fatal: a branch named '${branch}' already exists`,
      };
    }
    if (!hasFlagB && !session.branches.includes(branch)) {
      return {
        next: session,
        output: `error: pathspec '${branch}' did not match any branch. Use: git checkout -b ${branch}`,
      };
    }
    const branches = session.branches.includes(branch)
      ? session.branches
      : [...session.branches, branch];
    return {
      next: { ...session, currentBranch: branch, branches },
      output: `Switched to ${hasFlagB ? "a new " : ""}branch '${branch}'`,
    };
  }

  if (/^git\s+rebase\s+main$/.test(cmd)) {
    if (session.currentBranch === "main") {
      return {
        next: session,
        output: `Already on 'main'. First run: git checkout -b ${sc.targetBranch}`,
      };
    }
    const check = verifyConflictFreeContent(sc, session.fileContent);
    if (!check.ok) {
      const rebasedContent = flipConflictMarkersForRebase(
        session.fileContent,
        session.currentBranch
      );
      return {
        next: {
          ...session,
          mergedMain: true,
          conflictResolved: false,
          fileContent: rebasedContent,
        },
        output: [
          `Rebasing (1/1) onto main...`,
          `CONFLICT (content): Merge conflict in ${sc.conflictFilePath}`,
          `HEAD shows 'main'; bottom section shows replayed '${session.currentBranch}' commit.`,
          "Resolve markers in the file editor below, then run `git add .` and `git rebase --continue`.",
        ].join("\n"),
      };
    }
    return {
      next: { ...session, mergedMain: true, conflictResolved: true },
      output: `Successfully rebased and updated refs/heads/${session.currentBranch}.`,
    };
  }

  if (/^git\s+rebase\s+--continue$/.test(cmd)) {
    if (session.stagedFiles.length === 0) {
      return {
        next: session,
        output: "No changes staged for rebase. Resolve conflicts and run `git add .` first.",
      };
    }
    const msg = `rebase: replay ${session.currentBranch} onto main`;
    const sha = generateCommitSha(session.commits, `${session.currentBranch}:${msg}`);
    const nextCommits = [
      ...session.commits,
      { sha, branch: session.currentBranch, message: msg },
    ];
    return {
      next: {
        ...session,
        commits: nextCommits,
        stagedFiles: [],
        pushed: false,
        conflictResolved: true,
      },
      output: `[detached HEAD ${sha}] ${msg}\nSuccessfully rebased and updated refs/heads/${session.currentBranch}.`,
    };
  }

  const cherryMatch = cmd.match(/^git\s+cherry-pick\s+([a-zA-Z0-9._-]+)$/);
  if (cherryMatch) {
    if (session.currentBranch === "main") {
      return {
        next: session,
        output: `Blocked: switch to '${sc.targetBranch}' before cherry-picking commits onto a branch.`,
      };
    }
    const sourceSha = cherryMatch[1];
    const sourceCommit = session.commits.find((c) => c.sha === sourceSha);
    if (!sourceCommit) {
      return {
        next: session,
        output: `fatal: bad revision '${sourceSha}'`,
      };
    }
    const baseSha = `cp${sourceSha.slice(0, 5)}`;
    const sha = session.commits.some((c) => c.sha === baseSha)
      ? generateCommitSha(session.commits, `${session.currentBranch}:cp:${sourceSha}`)
      : baseSha;
    const msg = `cherry-pick: apply commit ${sourceSha}`;
    const nextCommits = [
      ...session.commits,
      { sha, branch: session.currentBranch, message: msg },
    ];
    return {
      next: { ...session, commits: nextCommits, pushed: false },
      output: `[${session.currentBranch} ${sha}] ${msg}\n 1 file cherry-picked cleanly.`,
    };
  }

  if (/^git\s+merge\s+main$/.test(cmd)) {
    if (session.currentBranch === "main") {
      return {
        next: session,
        output: `Already on 'main'. First run: git checkout -b ${sc.targetBranch}`,
      };
    }
    const check = verifyConflictFreeContent(sc, session.fileContent);
    if (session.mergedMain && check.ok) {
      return {
        next: session,
        output: "Already up to date.",
      };
    }
    if (!check.ok) {
      return {
        next: { ...session, mergedMain: true, conflictResolved: false },
        output: [
          `Auto-merging ${sc.conflictFilePath}`,
          `CONFLICT (content): Merge conflict in ${sc.conflictFilePath}`,
          "Automatic merge failed; resolve markers in the file editor below, then run `git add .`.",
        ].join("\n"),
      };
    }
    return {
      next: { ...session, mergedMain: true, conflictResolved: true },
      output: `Merged 'main' cleanly into '${session.currentBranch}'. Ready to stage & commit.`,
    };
  }

  const addMatch = cmd.match(/^git\s+add\s+(\.|-[aA]|[a-zA-Z0-9._/-]+)$/);
  if (addMatch) {
    if (session.currentBranch === "main") {
      return {
        next: session,
        output: `Blocked: never commit directly on 'main'. Run: git checkout -b ${sc.targetBranch}`,
      };
    }
    const rawTarget = addMatch[1];
    const normalizedTarget = rawTarget.replace(/^\.\//, "");
    if (
      rawTarget !== "." &&
      rawTarget !== "-A" &&
      normalizedTarget !== sc.conflictFilePath
    ) {
      return {
        next: session,
        output: `fatal: pathspec '${rawTarget}' did not match any files`,
      };
    }
    if (!session.mergedMain) {
      return {
        next: session,
        output: "First run `git merge main` so you pull upstream sprint changes before staging.",
      };
    }
    const check = verifyConflictFreeContent(sc, session.fileContent);
    if (!check.ok) {
      return {
        next: session,
        output: `Cannot stage unresolved conflict!\n${check.reason}`,
      };
    }
    return {
      next: {
        ...session,
        conflictResolved: true,
        stagedFiles: [sc.conflictFilePath],
      },
      output: `Staged ${sc.conflictFilePath} cleanly (0 conflict markers remaining).`,
    };
  }

  const commitMatch = cmd.match(/^git\s+commit\s+-m\s+["'](.+)["']$/);
  if (commitMatch) {
    if (session.stagedFiles.length === 0) {
      return {
        next: session,
        output: "nothing added to commit. Run `git add .` first after resolving conflicts.",
      };
    }
    const msg = commitMatch[1].trim();
    const sha = generateCommitSha(session.commits, `${session.currentBranch}:${msg}`);
    const nextCommits = [
      ...session.commits,
      { sha, branch: session.currentBranch, message: msg },
    ];
    return {
      next: { ...session, commits: nextCommits, stagedFiles: [], pushed: false },
      output: `[${session.currentBranch} ${sha}] ${msg}\n 1 file changed, conflict resolved`,
    };
  }

  const pushMatch = cmd.match(/^git\s+push(?:\s+origin\s+([a-zA-Z0-9._/:+-]+))?$/);
  if (pushMatch) {
    const rawRef = pushMatch[1];
    let srcRef = session.currentBranch;
    let dstRef = session.currentBranch;
    if (rawRef) {
      const parts = rawRef.split(":");
      if (parts.length > 2) {
        return {
          next: session,
          output: `error: invalid refspec '${rawRef}'.`,
        };
      }
      if (parts.length === 2) {
        srcRef = parts[0].replace(/^refs\/heads\//, "");
        dstRef = parts[1].replace(/^refs\/heads\//, "");
      } else {
        const cleanRef = parts[0].replace(/^refs\/heads\//, "");
        srcRef = cleanRef;
        dstRef = cleanRef;
      }
      if (dstRef === "main") {
        return {
          next: session,
          output: "remote: error: direct push to protected branch 'main' is blocked.",
        };
      }
      if (srcRef === "HEAD") {
        srcRef = session.currentBranch;
      } else if (srcRef !== session.currentBranch) {
        return {
          next: session,
          output: `error: src refspec '${srcRef}' does not match current branch '${session.currentBranch}'.`,
        };
      }
      if (dstRef !== session.currentBranch) {
        return {
          next: session,
          output: `error: refspec '${rawRef}' does not match current branch '${session.currentBranch}'.`,
        };
      }
    }
    if (session.currentBranch === "main") {
      return {
        next: session,
        output: "remote: error: direct push to protected branch 'main' is blocked.",
      };
    }
    const branchCommits = session.commits.filter((c) => c.branch === session.currentBranch);
    if (branchCommits.length === 0) {
      return {
        next: session,
        output: 'Everything up-to-date. You need a local commit (`git commit -m "..."`) before pushing.',
      };
    }
    const conflictCheck = verifyConflictFreeContent(sc, session.fileContent);
    const solvedNow =
      session.currentBranch !== "main" &&
      session.mergedMain &&
      conflictCheck.ok &&
      session.stagedFiles.length === 0;
    if (!solvedNow) {
      const reason = !session.mergedMain
        ? "Branch has not merged 'main' yet."
        : !conflictCheck.ok
          ? conflictCheck.reason
          : "Uncommitted staged changes remain; run `git commit` first.";
      return {
        next: { ...session, pushed: true },
        output: `To https://github.com/roleloop-squad/sprint-app.git\n * [new branch] ${session.currentBranch} -> ${dstRef}\nCI Check Failed: ${reason}`,
        solvedNow: false,
      };
    }
    return {
      next: { ...session, pushed: true },
      output: `To https://github.com/roleloop-squad/sprint-app.git\n * [new branch] ${session.currentBranch} -> ${dstRef}\nPR CI Passed ✓ Scenario Complete!`,
      solvedNow: true,
    };
  }

  return {
    next: session,
    output: `Command not recognized in sandbox: "${cmd}". Type \`help\` for step-by-step Git commands.`,
  };
}
