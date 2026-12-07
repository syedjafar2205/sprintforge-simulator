import type {
  QualityCategory,
  QualityGateGrade,
  QualityGateReport,
  QualityIssue,
  QualitySeverity,
} from "./types";

export interface ScannableFile {
  path: string;
  language: string;
  content: string;
}

export interface QualityTestResultInput {
  name?: string;
  passed: boolean;
}

function gradeFromIssues(
  issues: QualityIssue[],
  category: QualityCategory
): QualityGateGrade {
  const catIssues = issues.filter((i) => i.category === category);
  if (catIssues.length === 0) return "A";
  const hasBlocker = catIssues.some((i) => i.severity === "blocker");
  const highCount = catIssues.filter((i) => i.severity === "high").length;
  const mediumCount = catIssues.filter((i) => i.severity === "medium").length;

  if (hasBlocker || highCount >= 2) return "E";
  if (highCount === 1) return "D";
  if (mediumCount >= 2 || (category === "maintainability" && catIssues.length >= 4)) {
    return "C";
  }
  return "B";
}

function normalizeCodeLine(line: string): string {
  return line
    .replace(/\/\/.*$/, "")
    .replace(/#.*$/, "")
    .trim()
    .replace(/\s+/g, " ");
}

function isCommentLine(trimmed: string): boolean {
  return (
    trimmed.startsWith("//") ||
    trimmed.startsWith("/*") ||
    trimmed.startsWith("*") ||
    trimmed.startsWith("#") ||
    trimmed.startsWith("--") ||
    trimmed.startsWith("<!--")
  );
}

function scanJsonFile(file: ScannableFile): QualityIssue[] {
  const trimmed = file.content.trim();
  if (!trimmed) return [];
  try {
    JSON.parse(trimmed);
    return [];
  } catch (err) {
    return [
      {
        id: `${file.path}:json`,
        filePath: file.path,
        line: 1,
        category: "reliability",
        severity: "high",
        rule: "RL-REL-JSON",
        title: "Invalid JSON syntax",
        beginnerHint: `Fix JSON formatting in ${file.path} (${
          err instanceof Error ? err.message : "check quotes/commas"
        }).`,
      },
    ];
  }
}

function scanCodeFile(file: ScannableFile): {
  issues: QualityIssue[];
  codeLines: number;
  hotspots: number;
} {
  const lowerPath = file.path.toLowerCase();
  if (file.language === "md" || lowerPath.endsWith(".md")) {
    return { issues: [], codeLines: 0, hotspots: 0 };
  }
  if (file.language === "json" || lowerPath.endsWith(".json")) {
    const jsonIssues = scanJsonFile(file);
    return {
      issues: jsonIssues,
      codeLines: file.content.split(/\r?\n/).filter((l) => l.trim().length > 0).length,
      hotspots: 0,
    };
  }

  const lines = file.content.split(/\r?\n/);
  const fullText = file.content;
  const issues: QualityIssue[] = [];
  let codeLines = 0;
  let hotspots = 0;

  const isJsLike =
    file.language === "ts" ||
    file.language === "tsx" ||
    file.language === "html" ||
    lowerPath.endsWith(".js") ||
    lowerPath.endsWith(".jsx") ||
    lowerPath.endsWith(".ts") ||
    lowerPath.endsWith(".tsx");
  const isPython = file.language === "python" || lowerPath.endsWith(".py");
  const isJava = file.language === "java" || lowerPath.endsWith(".java");
  const isTestFile =
    lowerPath.includes("/tests/") ||
    lowerPath.endsWith(".test.ts") ||
    lowerPath.endsWith(".test.tsx") ||
    lowerPath.endsWith("_test.py");

  const hasFileTryOrCatch =
    /\btry\s*[\{:]/.test(fullText) || /\.catch\s*\(/.test(fullText);

  // Track brace nesting & long functions cleanly
  let braceDepth = 0;
  let functionStartLine: number | null = null;
  let functionDepth = 0;
  let deepNestFlaggedAtLine = -10;

  lines.forEach((rawLine, idx) => {
    const lineNum = idx + 1;
    const trimmed = rawLine.trim();
    if (!trimmed) return;
    codeLines += 1;
    if (isCommentLine(trimmed)) return;

    // 1. SQL string concatenation / template interpolation
    if (
      (/(['"`])\s*(SELECT|INSERT|UPDATE|DELETE)\b[\s\S]*\$\{/.test(rawLine) ||
        /(['"`])\s*(SELECT|INSERT|UPDATE|DELETE)\b[^'"`\n]*['"`]\s*\+\s*[a-zA-Z_]/.test(
          rawLine
        ) ||
        /\bf["'](SELECT|INSERT|UPDATE|DELETE)\b[^"']*\{[a-zA-Z_]/.test(rawLine)) &&
      !isTestFile
    ) {
      issues.push({
        id: `${file.path}:${lineNum}:RL-SEC-001`,
        filePath: file.path,
        line: lineNum,
        category: "security",
        severity: "high",
        rule: "RL-SEC-001",
        title: "Possible SQL injection via string concatenation",
        beginnerHint:
          "Use parameterized queries ($1, $2 or %s placeholders) instead of concatenating variables directly into SQL strings.",
        snippet: trimmed.slice(0, 90),
      });
      hotspots += 1;
    }

    // 2. eval() or new Function()
    if (/\beval\s*\(/.test(rawLine) || /\bnew\s+Function\s*\(/.test(rawLine)) {
      issues.push({
        id: `${file.path}:${lineNum}:RL-SEC-002`,
        filePath: file.path,
        line: lineNum,
        category: "security",
        severity: "blocker",
        rule: "RL-SEC-002",
        title: "Unsafe dynamic code execution (eval / Function)",
        beginnerHint:
          "Remove eval() / new Function() and parse structured data with JSON.parse() inside try/catch.",
        snippet: trimmed.slice(0, 90),
      });
      hotspots += 1;
    }

    // 3. XSS sinks
    if (
      /dangerouslySetInnerHTML/.test(rawLine) ||
      /\.innerHTML\s*=/.test(rawLine)
    ) {
      issues.push({
        id: `${file.path}:${lineNum}:RL-SEC-003`,
        filePath: file.path,
        line: lineNum,
        category: "security",
        severity: "high",
        rule: "RL-SEC-003",
        title: "Unsanitized HTML injection sink (XSS risk)",
        beginnerHint:
          "Prefer safe JSX / textContent rendering instead of raw innerHTML or dangerouslySetInnerHTML.",
        snippet: trimmed.slice(0, 90),
      });
      hotspots += 1;
    }

    // 4. Hardcoded secrets / tokens / passwords
    if (
      (/sk_live_[A-Za-z0-9]{10,}/.test(rawLine) ||
        /AIza[0-9A-Za-z\-_]{20,}/.test(rawLine) ||
        /ghp_[A-Za-z0-9]{20,}/.test(rawLine) ||
        /\b(apiKey|api_key|secretKey|secret_key|jwtSecret|dbPassword|password)\b\s*[:=]\s*["'][^"'\s]{6,}["']/i.test(
          rawLine
        )) &&
      !/process\.env|os\.environ|placeholder|example/i.test(rawLine)
    ) {
      issues.push({
        id: `${file.path}:${lineNum}:RL-SEC-004`,
        filePath: file.path,
        line: lineNum,
        category: "security",
        severity: "high",
        rule: "RL-SEC-004",
        title: "Hardcoded secret or credential literal detected",
        beginnerHint:
          "Move secrets and passwords into environment variables (process.env.KEY) instead of committing literal strings.",
        snippet: trimmed.slice(0, 90),
      });
      hotspots += 1;
    }

    // 5. Mutating API handler missing input/auth validation
    if (
      !isTestFile &&
      (/\bexport\s+async\s+function\s+(POST|PUT|PATCH|DELETE)\b/.test(rawLine) ||
        /\bapp\.(post|put|patch|delete)\s*\(/.test(rawLine))
    ) {
      const hasGuard =
        /\b400\b|\b401\b|\b403\b|\bauth\b|\bsession\b|\btoken\b|\bvalidate|\bif\s*\(/.test(
          fullText
        );
      if (!hasGuard) {
        issues.push({
          id: `${file.path}:${lineNum}:RL-SEC-005`,
          filePath: file.path,
          line: lineNum,
          category: "security",
          severity: "medium",
          rule: "RL-SEC-005",
          title: "Mutating endpoint lacks input/auth validation guard",
          beginnerHint:
            "Check body fields and auth/session before mutating state, and return 400 or 401 when invalid.",
          snippet: trimmed.slice(0, 90),
        });
        hotspots += 1;
      }
    }

    // 6. Unguarded JSON.parse
    if (!isTestFile && /\bJSON\.parse\s*\(/.test(rawLine) && !hasFileTryOrCatch) {
      issues.push({
        id: `${file.path}:${lineNum}:RL-REL-001`,
        filePath: file.path,
        line: lineNum,
        category: "reliability",
        severity: "high",
        rule: "RL-REL-001",
        title: "Unguarded JSON.parse() may throw on malformed payload",
        beginnerHint:
          "Wrap JSON.parse(...) inside a try { ... } catch { ... } block so malformed inputs do not crash your app.",
        snippet: trimmed.slice(0, 90),
      });
    }

    // 7. Unhandled async fetch
    if (!isTestFile && /\bfetch\s*\(/.test(rawLine) && !hasFileTryOrCatch) {
      issues.push({
        id: `${file.path}:${lineNum}:RL-REL-002`,
        filePath: file.path,
        line: lineNum,
        category: "reliability",
        severity: "medium",
        rule: "RL-REL-002",
        title: "Async fetch() lacks error handling",
        beginnerHint:
          "Wrap fetch() in try/catch or attach .catch() and verify response.ok before reading JSON.",
        snippet: trimmed.slice(0, 90),
      });
    }

    // 8. Empty catch block on line or next line
    const nextTrimmed = (lines[idx + 1] ?? "").trim();
    if (
      /\bcatch\s*(\([^)]*\))?\s*\{\s*\}/.test(rawLine) ||
      (/\bcatch\s*(\([^)]*\))?\s*\{\s*$/.test(trimmed) && nextTrimmed === "}")
    ) {
      issues.push({
        id: `${file.path}:${lineNum}:RL-REL-003`,
        filePath: file.path,
        line: lineNum,
        category: "reliability",
        severity: "medium",
        rule: "RL-REL-003",
        title: "Empty catch block silently swallows errors",
        beginnerHint:
          "Handle errors explicitly by returning an error status, fallback state, or logging context.",
        snippet: trimmed.slice(0, 90),
      });
    }

    // 9. Infinite while(true) without break or return nearby
    if (/\bwhile\s*\(\s*true\s*\)/.test(rawLine) || /\bwhile\s+True\s*:/.test(rawLine)) {
      const lookahead = lines.slice(idx, idx + 12).join("\n");
      if (!/\bbreak\b|\breturn\b|\braise\b|\bthrow\b/.test(lookahead)) {
        issues.push({
          id: `${file.path}:${lineNum}:RL-REL-004`,
          filePath: file.path,
          line: lineNum,
          category: "reliability",
          severity: "high",
          rule: "RL-REL-004",
          title: "Unbounded while(true) loop has no visible exit",
          beginnerHint:
            "Add an explicit terminating condition, break, or return inside the loop body.",
          snippet: trimmed.slice(0, 90),
        });
      }
    }

    // 10. Maintainability: track braces / indentation for deep nesting and long functions
    if (isJsLike || isJava) {
      if (
        functionStartLine === null &&
        /(\bfunction\b|\basync\s+function\b|\bdef\b|=>\s*\{|(public|private)\s+\w+.*\{)/.test(
          rawLine
        )
      ) {
        functionStartLine = lineNum;
        functionDepth = braceDepth;
      }

      const opens = (rawLine.match(/\{/g) || []).length;
      const closes = (rawLine.match(/\}/g) || []).length;
      braceDepth = Math.max(0, braceDepth + opens - closes);

      if (braceDepth >= 5 && lineNum - deepNestFlaggedAtLine >= 6) {
        deepNestFlaggedAtLine = lineNum;
        issues.push({
          id: `${file.path}:${lineNum}:RL-MNT-001`,
          filePath: file.path,
          line: lineNum,
          category: "maintainability",
          severity: "medium",
          rule: "RL-MNT-001",
          title: "Deeply nested logic reduces readability",
          beginnerHint:
            "Use early returns (guard clauses) or extract a small helper function to flatten nesting.",
          snippet: trimmed.slice(0, 90),
        });
      }

      if (functionStartLine !== null && braceDepth <= functionDepth && closes > 0) {
        const span = lineNum - functionStartLine;
        if (span > 55) {
          issues.push({
            id: `${file.path}:${functionStartLine}:RL-MNT-002`,
            filePath: file.path,
            line: functionStartLine,
            category: "maintainability",
            severity: "low",
            rule: "RL-MNT-002",
            title: `Long function (${span} lines)`,
            beginnerHint:
              "Split large functions into focused single-purpose helpers under ~40 lines.",
          });
        }
        functionStartLine = null;
      }
    } else if (isPython) {
      const indent = rawLine.length - rawLine.trimStart().length;
      if (indent >= 16 && lineNum - deepNestFlaggedAtLine >= 6) {
        deepNestFlaggedAtLine = lineNum;
        issues.push({
          id: `${file.path}:${lineNum}:RL-MNT-001`,
          filePath: file.path,
          line: lineNum,
          category: "maintainability",
          severity: "medium",
          rule: "RL-MNT-001",
          title: "Deeply nested Python block (>= 4 levels)",
          beginnerHint:
            "Return early on edge cases or extract a small helper function.",
          snippet: trimmed.slice(0, 90),
        });
      }
    }
  });

  return { issues, codeLines, hotspots };
}

function detectDuplicateLines(files: ScannableFile[]): {
  duplicationLines: number;
  duplicateBlockLocation?: { filePath: string; line: number };
} {
  const seenBlocks = new Map<string, { filePath: string; line: number }>();
  const duplicateLineSet = new Set<string>();
  let firstDuplicate: { filePath: string; line: number } | undefined;

  for (const file of files) {
    const lower = file.path.toLowerCase();
    if (
      file.language === "md" ||
      file.language === "json" ||
      lower.endsWith(".md") ||
      lower.endsWith(".json")
    ) {
      continue;
    }
    const rawLines = file.content.split(/\r?\n/);
    const significant: Array<{ line: number; text: string }> = [];
    rawLines.forEach((l, i) => {
      const norm = normalizeCodeLine(l);
      if (norm.length >= 16 && norm !== "{" && norm !== "}" && norm !== "});") {
        significant.push({ line: i + 1, text: norm });
      }
    });

    for (let i = 0; i <= significant.length - 4; i++) {
      const windowKey = significant
        .slice(i, i + 4)
        .map((x) => x.text)
        .join("\n");
      const existing = seenBlocks.get(windowKey);
      if (existing) {
        if (!firstDuplicate) {
          firstDuplicate = {
            filePath: file.path,
            line: significant[i].line,
          };
        }
        for (let k = 0; k < 4; k++) {
          duplicateLineSet.add(`${file.path}:${significant[i + k].line}`);
        }
      } else {
        seenBlocks.set(windowKey, {
          filePath: file.path,
          line: significant[i].line,
        });
      }
    }
  }

  return {
    duplicationLines: duplicateLineSet.size,
    duplicateBlockLocation: firstDuplicate,
  };
}

function summarizeSeverityCounts(
  issues: QualityIssue[],
  category: QualityCategory
): { h: number; m: number; l: number } {
  let h = 0;
  let m = 0;
  let l = 0;
  for (const issue of issues) {
    if (issue.category !== category) continue;
    if (issue.severity === "blocker" || issue.severity === "high") h += 1;
    else if (issue.severity === "medium") m += 1;
    else l += 1;
  }
  return { h, m, l };
}

export function analyzeCodeQuality(
  files: ScannableFile[],
  options?: {
    testResults?: QualityTestResultInput[] | null;
    previousIssueCount?: number;
  }
): QualityGateReport {
  const allIssues: QualityIssue[] = [];
  let linesOfCode = 0;
  let securityHotspots = 0;
  const fileIssueMap = new Map<string, { lines: number; issues: QualityIssue[] }>();

  for (const file of files) {
    const scanned = scanCodeFile(file);
    linesOfCode += scanned.codeLines;
    securityHotspots += scanned.hotspots;
    allIssues.push(...scanned.issues);
    fileIssueMap.set(file.path, {
      lines: scanned.codeLines,
      issues: scanned.issues,
    });
  }

  const dup = detectDuplicateLines(files);
  const duplicationPct =
    linesOfCode > 0
      ? Math.min(100, Math.round((dup.duplicationLines / linesOfCode) * 1000) / 10)
      : 0;

  if (duplicationPct > 12 && dup.duplicateBlockLocation) {
    const dupIssue: QualityIssue = {
      id: `${dup.duplicateBlockLocation.filePath}:${dup.duplicateBlockLocation.line}:RL-MNT-003`,
      filePath: dup.duplicateBlockLocation.filePath,
      line: dup.duplicateBlockLocation.line,
      category: "maintainability",
      severity: "medium",
      rule: "RL-MNT-003",
      title: `Repeated logic block (${duplicationPct}% code duplication)`,
      beginnerHint:
        "Extract repeated multi-line logic into a shared helper function or reusable component.",
    };
    allIssues.push(dupIssue);
    fileIssueMap.get(dup.duplicateBlockLocation.filePath)?.issues.push(dupIssue);
  }

  const testResults = options?.testResults;
  let coveragePct = 0;
  if (testResults && testResults.length > 0) {
    const passed = testResults.filter((t) => t.passed).length;
    coveragePct = Math.round((passed / testResults.length) * 1000) / 10;
  }

  const securityIssues = allIssues.filter((i) => i.category === "security").length;
  const reliabilityBugs = allIssues.filter((i) => i.category === "reliability").length;
  const maintainabilitySmells = allIssues.filter(
    (i) => i.category === "maintainability"
  ).length;

  const reliabilityHigh = allIssues.filter(
    (i) =>
      i.category === "reliability" &&
      (i.severity === "high" || i.severity === "blocker")
  ).length;

  const hasTestsRun = Boolean(testResults && testResults.length > 0);
  const hasBlockingIssues =
    securityIssues > 0 ||
    reliabilityHigh > 0 ||
    duplicationPct > 15 ||
    maintainabilitySmells >= 5;
  const failedTests = hasTestsRun && coveragePct < 60;
  const status: QualityGateReport["status"] =
    hasBlockingIssues || failedTests
      ? "Failed"
      : hasTestsRun && coveragePct >= 60
        ? "Passed"
        : "Pending Review";

  const prevCount = options?.previousIssueCount;
  const fixedSinceLastRun =
    typeof prevCount === "number" && prevCount > allIssues.length
      ? prevCount - allIssues.length
      : 0;

  const fileSummaries = files.map((file) => {
    const entry = fileIssueMap.get(file.path) ?? { lines: 0, issues: [] };
    const worstRank = (sev: QualitySeverity): number =>
      sev === "blocker" ? 4 : sev === "high" ? 3 : sev === "medium" ? 2 : 1;
    const maxRank = entry.issues.reduce(
      (acc, cur) => Math.max(acc, worstRank(cur.severity)),
      0
    );
    const grade: QualityGateGrade =
      maxRank >= 4 ? "E" : maxRank === 3 ? "D" : maxRank === 2 ? "C" : maxRank === 1 ? "B" : "A";
    return {
      path: file.path,
      lines: entry.lines,
      issues: entry.issues.length,
      grade,
    };
  });

  return {
    status,
    analyzedAt: new Date().toISOString(),
    linesOfCode,
    securityGrade: gradeFromIssues(allIssues, "security"),
    reliabilityGrade: gradeFromIssues(allIssues, "reliability"),
    maintainabilityGrade: gradeFromIssues(allIssues, "maintainability"),
    securityIssues,
    reliabilityBugs,
    maintainabilitySmells,
    severityCounts: {
      security: summarizeSeverityCounts(allIssues, "security"),
      reliability: summarizeSeverityCounts(allIssues, "reliability"),
      maintainability: summarizeSeverityCounts(allIssues, "maintainability"),
    },
    securityHotspots,
    acceptedIssues: 0,
    coveragePct,
    linesToCover: Math.max(8, Math.round(linesOfCode * 0.45)),
    duplicationPct,
    duplicationLines: dup.duplicationLines,
    newIssuesCount: allIssues.length,
    fixedSinceLastRun,
    issues: allIssues,
    fileSummaries,
  };
}
