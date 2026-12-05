export interface SubmissionSample {
  userId: string;
  studentName: string;
  githubUsername: string;
  taskTitle: string;
  notes: string;
}

export interface DuplicateSubmissionAlert {
  id: string;
  studentAName: string;
  studentAGithub: string;
  studentBName: string;
  studentBGithub: string;
  taskTitle: string;
  similarityPct: number;
  excerpt: string;
}

/**
 * Strips auto-inserted tool metadata blocks and normalizes whitespace/casing so
 * copying the same code/prose with minor spacing tweaks is detected cleanly.
 */
export function normalizeSubmissionForSimilarity(raw: string): string {
  return raw
    .replace(/\[MNC Workbench Evidence[\s\S]*$/m, "")
    .replace(/\/\/.*$/gm, "")
    .replace(/#.*$/gm, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function buildCharShingles(text: string, k = 5): Set<string> {
  const shingles = new Set<string>();
  if (text.length < k) {
    if (text) shingles.add(text);
    return shingles;
  }
  for (let i = 0; i <= text.length - k; i++) {
    shingles.add(text.slice(i, i + k));
  }
  return shingles;
}

export function computeTextSimilarity(a: string, b: string): number {
  const normA = normalizeSubmissionForSimilarity(a);
  const normB = normalizeSubmissionForSimilarity(b);
  if (normA.length < 50 || normB.length < 50) return 0;
  if (normA === normB) return 1;

  const setA = buildCharShingles(normA);
  const setB = buildCharShingles(normB);
  let intersection = 0;
  for (const s of setA) {
    if (setB.has(s)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Finds near-identical submissions (>= threshold) between distinct students in
 * the same batch, ignoring trivial boilerplate or tool-proof headers.
 */
export function detectBatchDuplicateSubmissions(
  samples: SubmissionSample[],
  threshold = 0.85
): DuplicateSubmissionAlert[] {
  const prepared = samples
    .map((s) => {
      const norm = normalizeSubmissionForSimilarity(s.notes);
      return { ...s, norm, shingles: buildCharShingles(norm) };
    })
    .filter((s) => s.norm.length >= 50);

  const alerts: DuplicateSubmissionAlert[] = [];
  const seenPairs = new Set<string>();

  for (let i = 0; i < prepared.length; i++) {
    const a = prepared[i];
    for (let j = i + 1; j < prepared.length; j++) {
      const b = prepared[j];
      if (a.userId === b.userId) continue;

      const pairKey = [a.userId, b.userId].sort().join("::") + "::" + a.taskTitle;
      if (seenPairs.has(pairKey)) continue;

      let intersection = 0;
      for (const s of a.shingles) {
        if (b.shingles.has(s)) intersection++;
      }
      const union = a.shingles.size + b.shingles.size - intersection;
      const sim = union === 0 ? 0 : intersection / union;

      if (sim >= threshold) {
        seenPairs.add(pairKey);
        alerts.push({
          id: `dup-${a.userId}-${b.userId}-${i}-${j}`,
          studentAName: a.studentName,
          studentAGithub: a.githubUsername,
          studentBName: b.studentName,
          studentBGithub: b.githubUsername,
          taskTitle: a.taskTitle || b.taskTitle,
          similarityPct: Math.round(sim * 100),
          excerpt: a.norm.slice(0, 90),
        });
      }
    }
  }

  return alerts.sort((x, y) => y.similarityPct - x.similarityPct).slice(0, 25);
}

export interface PasteTelemetrySample {
  userId: string;
  studentName: string;
  githubUsername: string;
  taskTitle: string;
  pastedChars: number;
  typedChars: number;
  runCount: number;
  totalChars: number;
}

export interface PasteRiskAlert {
  id: string;
  studentName: string;
  githubUsername: string;
  taskTitle: string;
  pasteRatioPct: number;
  runCount: number;
}

/**
 * Flags solo submissions where >=75% of content was pasted in large blocks with 0 local runs,
 * providing $0 behavioral signal alongside cross-student duplicate checks.
 */
export function detectSoloPasteRisk(
  samples: PasteTelemetrySample[],
  minChars = 80,
  minPasteRatioPct = 75
): PasteRiskAlert[] {
  const alerts: PasteRiskAlert[] = [];
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    if (s.totalChars < minChars) continue;
    const denom = Math.max(1, s.pastedChars + s.typedChars);
    const ratio = Math.min(100, Math.round((s.pastedChars / denom) * 100));
    if (ratio >= minPasteRatioPct && s.runCount === 0) {
      alerts.push({
        id: `paste-${s.userId}-${i}`,
        studentName: s.studentName,
        githubUsername: s.githubUsername,
        taskTitle: s.taskTitle,
        pasteRatioPct: ratio,
        runCount: s.runCount,
      });
    }
  }
  return alerts.sort((a, b) => b.pasteRatioPct - a.pasteRatioPct).slice(0, 25);
}
