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

function stripLineCommentsAndStrings(line: string, isPython: boolean): string {
  let out = "";
  let inQuote: "'" | '"' | "`" | null = null;
  let escaped = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    const next = line[i + 1];
    if (inQuote) {
      if (escaped) {
        escaped = false;
        continue;
      }
      if (ch === "\\") {
        escaped = true;
        continue;
      }
      if (ch === inQuote) {
        inQuote = null;
        out += ch;
      }
      continue;
    }
    if (!isPython && ch === "/" && next === "/") {
      break;
    }
    if (isPython && ch === "#") {
      break;
    }
    if (ch === "'" || ch === '"' || (!isPython && ch === "`")) {
      inQuote = ch;
      out += ch;
      continue;
    }
    out += ch;
  }
  return out;
}

function stripTrailingComment(line: string, isPython: boolean): string {
  let inQuote: "'" | '"' | "`" | null = null;
  let escaped = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    const next = line[i + 1];
    if (inQuote) {
      if (escaped) {
        escaped = false;
        continue;
      }
      if (ch === "\\") {
        escaped = true;
        continue;
      }
      if (ch === inQuote) {
        inQuote = null;
      }
      continue;
    }
    if (!isPython && ch === "/" && next === "/") {
      return line.slice(0, i);
    }
    if (isPython && ch === "#") {
      return line.slice(0, i);
    }
    if (!isPython && ch === "/" && next === "*") {
      const end = line.indexOf("*/", i + 2);
      if (end === -1) return line.slice(0, i);
      i = end + 1;
      continue;
    }
    if (ch === "'" || ch === '"' || (!isPython && ch === "`")) {
      inQuote = ch;
    }
  }
  return line;
}

function stripBlockComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, (match) =>
    match.replace(/[^\n]/g, " ")
  );
}

function extractBraceBlock(lines: string[], startIdx: number): string {
  let depth = 0;
  let started = false;
  const collected: string[] = [];
  for (let i = startIdx; i < lines.length; i += 1) {
    const line = lines[i];
    collected.push(line);
    const cleaned = stripLineCommentsAndStrings(line, false);
    const opens = (cleaned.match(/\{/g) || []).length;
    const closes = (cleaned.match(/\}/g) || []).length;
    if (opens > 0) started = true;
    depth += opens - closes;
    if (started && depth <= 0) {
      break;
    }
  }
  return collected.join("\n");
}

function extractPythonIndentBlock(lines: string[], startIdx: number): string {
  const startLine = lines[startIdx] ?? "";
  const baseIndent = startLine.length - startLine.trimStart().length;
  const collected: string[] = [startLine];
  for (let i = startIdx + 1; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) {
      collected.push(line);
      continue;
    }
    const indent = line.length - line.trimStart().length;
    if (indent <= baseIndent) break;
    collected.push(line);
  }
  return collected.join("\n");
}

function isInsideTryBlock(
  codeOnlyLines: string[],
  targetIdx: number,
  isPython: boolean
): boolean {
  if (isPython) {
    const targetLine = codeOnlyLines[targetIdx] ?? "";
    const targetIndent = targetLine.length - targetLine.trimStart().length;
    for (let i = targetIdx - 1; i >= 0; i -= 1) {
      const line = codeOnlyLines[i];
      const trimmed = line.trim();
      if (!trimmed) continue;
      const indent = line.length - line.trimStart().length;
      if (indent < targetIndent) {
        if (/^try\s*:/.test(trimmed)) return true;
        if (/^(def|class|async\s+def)\b/.test(trimmed)) return false;
      }
    }
    return false;
  }

  let depth = 0;
  for (let i = targetIdx; i >= 0; i -= 1) {
    const line = codeOnlyLines[i];
    const cleaned = stripLineCommentsAndStrings(line, false);
    if (i === targetIdx) {
      if (/\btry\s*\{/.test(cleaned)) return true;
    }
    const opens = (cleaned.match(/\{/g) || []).length;
    const closes = (cleaned.match(/\}/g) || []).length;
    if (i < targetIdx) {
      depth += closes - opens;
      if (depth < 0) {
        if (/\btry\s*\{/.test(cleaned)) return true;
        depth = 0;
      } else if (depth === 0 && /\btry\s*\{/.test(cleaned)) {
        return true;
      }
    }
  }
  return false;
}

function redactSecretSnippet(snippet: string): string {
  return snippet
    .replace(/sk_(?:live|test)_[A-Za-z0-9]+/g, "[REDACTED]")
    .replace(/\bsk-[A-Za-z0-9\-_]{12,}/g, "[REDACTED]")
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, "[REDACTED]")
    .replace(/ghp_[A-Za-z0-9]{20,}/g, "[REDACTED]")
    .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----/g, "[REDACTED_PRIVATE_KEY]")
    .replace(
      /(\b(?:apiKey|api_key|secretKey|secret_key|clientSecret|client_secret|jwtSecret|dbPassword|password)\b\s*[:=]\s*["'])[^"'\s]+(["'])/gi,
      "$1[REDACTED]$2"
    );
}

function normalizeCodeLine(line: string): string {
  return line
    .replace(/(?<!:)\/\/.*$/, "")
    .replace(/(^|\s)#.*$/, "$1")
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
  const issues: QualityIssue[] = [];
  let codeLines = 0;
  let hotspots = 0;

  const isJsLike =
    file.language === "ts" ||
    file.language === "tsx" ||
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

  const blockCommentStripped = isPython ? file.content : stripBlockComments(file.content);
  const codeOnlyLines = blockCommentStripped
    .split(/\r?\n/)
    .map((l) => stripTrailingComment(l, isPython));

  // Track brace nesting & long functions cleanly
  let braceDepth = 0;
  let functionStartLine: number | null = null;
  let functionDepth = 0;
  let deepNestFlaggedAtLine = -10;

  lines.forEach((rawLine, idx) => {
    const lineNum = idx + 1;
    const trimmed = rawLine.trim();
    if (!trimmed) return;
    if (isCommentLine(trimmed)) return;
    const codeLine = codeOnlyLines[idx] ?? rawLine;
    const codeTrimmed = codeLine.trim();
    if (!codeTrimmed) return;
    codeLines += 1;

    // 1. SQL string concatenation / template interpolation / formatting
    if (
      (/(['"`])\s*(?:WITH\b[\s\S]*\bSELECT|SELECT|INSERT|UPDATE|DELETE)\b[\s\S]*\$\{/i.test(
        codeLine
      ) ||
        /(['"`])\s*(?:WITH\b[^'"`\n]*\bSELECT|SELECT|INSERT|UPDATE|DELETE)\b[^'"`\n]*['"`]\s*\+\s*[a-zA-Z_]/i.test(
          codeLine
        ) ||
        /\bf["']\s*(?:WITH\b[^"']*\bSELECT|SELECT|INSERT|UPDATE|DELETE)\b[^"']*\{[a-zA-Z_]/i.test(
          codeLine
        ) ||
        /["']\s*(?:WITH\b[^"']*\bSELECT|SELECT|INSERT|UPDATE|DELETE)\b[^"']*["']\s*(?:\.format\s*\(|%\s*[a-zA-Z_(])/i.test(
          codeLine
        )) &&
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
    if (/\beval\s*\(/.test(codeLine) || /\bnew\s+Function\s*\(/.test(codeLine)) {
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
      /dangerouslySetInnerHTML/.test(codeLine) ||
      /\.innerHTML\s*=/.test(codeLine) ||
      /\.outerHTML\s*=/.test(codeLine) ||
      /\bdocument\.write\s*\(/.test(codeLine) ||
      /\.insertAdjacentHTML\s*\(/.test(codeLine)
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
          "Prefer safe JSX / textContent rendering instead of raw innerHTML, outerHTML, document.write, insertAdjacentHTML, or dangerouslySetInnerHTML.",
        snippet: trimmed.slice(0, 90),
      });
      hotspots += 1;
    }

    // 4. Hardcoded secrets / tokens / passwords
    if (
      (/sk_(?:live|test)_[A-Za-z0-9]{10,}/.test(codeLine) ||
        /\bsk-[A-Za-z0-9\-_]{12,}/.test(codeLine) ||
        /AIza[0-9A-Za-z\-_]{20,}/.test(codeLine) ||
        /ghp_[A-Za-z0-9]{20,}/.test(codeLine) ||
        /-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(codeLine) ||
        /\b(apiKey|api_key|secretKey|secret_key|clientSecret|client_secret|jwtSecret|dbPassword|password)\b\s*[:=]\s*["'][^"'\s]{6,}["']/i.test(
          codeLine
        )) &&
      !/process\.env|os\.environ|<your[_-]?|your[_-]?api[_-]?key/i.test(codeLine)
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
        snippet: redactSecretSnippet(codeTrimmed).slice(0, 90),
      });
      hotspots += 1;
    }

    // 5. Mutating API handler missing input/auth validation in its enclosing handler block
    if (
      !isTestFile &&
      (/\bexport\s+async\s+function\s+(POST|PUT|PATCH|DELETE)\b/.test(codeLine) ||
        /\bapp\.(post|put|patch|delete)\s*\(/.test(codeLine))
    ) {
      const handlerBlock = extractBraceBlock(codeOnlyLines, idx);
      const hasGuard =
        /\b400\b|\b401\b|\b403\b|\bauth\b|\bsession\b|\btoken\b|\bvalidate|\bif\s*\(/.test(
          handlerBlock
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

    // 6. Unguarded JSON.parse (scoped to enclosing try/catch block)
    if (
      !isTestFile &&
      /\bJSON\.parse\s*\(/.test(codeLine) &&
      !isInsideTryBlock(codeOnlyLines, idx, isPython)
    ) {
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

    // 7. Unhandled async fetch (scoped to enclosing try/catch or chained .catch)
    if (!isTestFile && /\bfetch\s*\(/.test(codeLine)) {
      const callChainWindow = codeOnlyLines.slice(idx, idx + 5).join("\n");
      const hasLocalCatch =
        isInsideTryBlock(codeOnlyLines, idx, isPython) ||
        /\.catch\s*\(/.test(callChainWindow);
      if (!hasLocalCatch) {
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
    }

    // 8. Empty catch block on line or next line
    const nextTrimmed = (codeOnlyLines[idx + 1] ?? "").trim();
    if (
      /\bcatch\s*(\([^)]*\))?\s*\{\s*\}/.test(codeLine) ||
      (/\bcatch\s*(\([^)]*\))?\s*\{\s*$/.test(codeTrimmed) && nextTrimmed === "}")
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

    // 9. Infinite while(true) without break or return inside its full loop block
    if (/\bwhile\s*\(\s*true\s*\)/.test(codeLine) || /\bwhile\s+True\s*:/.test(codeLine)) {
      const loopBody = isPython
        ? extractPythonIndentBlock(codeOnlyLines, idx)
        : extractBraceBlock(codeOnlyLines, idx);
      if (!/\bbreak\b|\breturn\b|\braise\b|\bthrow\b/.test(loopBody)) {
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
          codeLine
        )
      ) {
        functionStartLine = lineNum;
        functionDepth = braceDepth;
      }

      const braceSafeLine = stripLineCommentsAndStrings(codeLine, false);
      const opens = (braceSafeLine.match(/\{/g) || []).length;
      const closes = (braceSafeLine.match(/\}/g) || []).length;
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
  const hasTestsRun = Boolean(testResults && testResults.length > 0);
  const totalTests = hasTestsRun ? testResults!.length : 0;
  const passedTestsCount = hasTestsRun ? testResults!.filter((t) => t.passed).length : 0;
  const failedTestsCount = totalTests - passedTestsCount;
  // Backwards-compatible field name: reflects test pass rate (%), not instrumented line coverage.
  const coveragePct =
    totalTests > 0 ? Math.round((passedTestsCount / totalTests) * 1000) / 10 : 0;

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

  const hasBlockingIssues =
    securityIssues > 0 ||
    reliabilityHigh > 0 ||
    duplicationPct > 15 ||
    maintainabilitySmells >= 5;
  const failedTests = hasTestsRun && failedTestsCount > 0;
  const status: QualityGateReport["status"] =
    hasBlockingIssues || failedTests
      ? "Failed"
      : hasTestsRun && failedTestsCount === 0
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
    linesToCover: totalTests,
    duplicationPct,
    duplicationLines: dup.duplicationLines,
    newIssuesCount: allIssues.length,
    fixedSinceLastRun,
    issues: allIssues,
    fileSummaries,
  };
}
