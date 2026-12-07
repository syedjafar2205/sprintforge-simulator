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
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/^\s*#.*$/gm, "")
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

function hashWindow32(text: string, start: number, k: number): number {
  let hash = 2166136261;
  for (let i = 0; i < k; i++) {
    hash ^= text.charCodeAt(start + i);
    hash = Math.imul(hash, 16777619);
  }
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  return hash >>> 0;
}

function buildShingleHashSet(text: string, k = 5): Set<number> {
  const hashes = new Set<number>();
  if (text.length < k) {
    if (text) hashes.add(hashWindow32(text, 0, text.length));
    return hashes;
  }
  for (let i = 0; i <= text.length - k; i++) {
    hashes.add(hashWindow32(text, i, k));
  }
  return hashes;
}

function extractBottomHashes(shingles: Set<number>, k = 8): number[] {
  const best: number[] = [];
  let maxIdx = 0;
  for (const h of shingles) {
    if (best.length < k) {
      best.push(h);
      if (best[best.length - 1] > best[maxIdx]) maxIdx = best.length - 1;
    } else if (h < best[maxIdx]) {
      best[maxIdx] = h;
      maxIdx = 0;
      for (let i = 1; i < best.length; i++) {
        if (best[i] > best[maxIdx]) maxIdx = i;
      }
    }
  }
  return best;
}

function countIntIntersection(a: Set<number>, b: Set<number>): number {
  const [smaller, larger] = a.size <= b.size ? [a, b] : [b, a];
  let intersection = 0;
  for (const h of smaller) {
    if (larger.has(h)) intersection++;
  }
  return intersection;
}

function computeExactStringJaccard(normA: string, normB: string): number {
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
 * Uses O(N) exact-hash grouping plus zero-allocation integer MinHash candidate pruning.
 */
export function detectBatchDuplicateSubmissions(
  samples: SubmissionSample[],
  threshold = 0.85
): DuplicateSubmissionAlert[] {
  const MAX_ALERTS = 25;
  const normalized = samples
    .map((s) => ({ ...s, norm: normalizeSubmissionForSimilarity(s.notes) }))
    .filter((s) => s.norm.length >= 50);

  const byTask = new Map<string, typeof normalized>();
  for (const s of normalized) {
    const key = s.taskTitle.trim().toLowerCase();
    const list = byTask.get(key) ?? [];
    list.push(s);
    byTask.set(key, list);
  }

  const alerts: DuplicateSubmissionAlert[] = [];
  const seenPairs = new Set<string>();

  for (const group of byTask.values()) {
    // Stage 1: O(N) exact normalized text grouping (catches 100% copies instantly)
    const byNorm = new Map<string, typeof group>();
    for (const s of group) {
      const bucket = byNorm.get(s.norm) ?? [];
      if (!bucket.some((existing) => existing.userId === s.userId)) {
        bucket.push(s);
      }
      byNorm.set(s.norm, bucket);
    }

    const uniqueReps: Array<
      (typeof normalized)[number] & { hashes: Set<number> }
    > = [];

    for (const bucket of byNorm.values()) {
      const rep = bucket[0];
      if (bucket.length > 1) {
        for (let k = 1; k < bucket.length; k++) {
          const peer = bucket[k];
          const pairKey = [rep.userId, peer.userId].sort().join("::") + "::" + rep.taskTitle;
          if (seenPairs.has(pairKey)) continue;
          seenPairs.add(pairKey);
          alerts.push({
            id: `dup-${rep.userId}-${peer.userId}-exact-${k}`,
            studentAName: rep.studentName,
            studentAGithub: rep.githubUsername,
            studentBName: peer.studentName,
            studentBGithub: peer.githubUsername,
            taskTitle: rep.taskTitle || peer.taskTitle,
            similarityPct: 100,
            excerpt: rep.norm.slice(0, 90),
          });
        }
      }
      uniqueReps.push({ ...rep, hashes: buildShingleHashSet(rep.norm) });
    }

    if (uniqueReps.length <= 1) continue;

    // Sort by shingle count ascending so |A|/|B| < threshold guarantees early break
    uniqueReps.sort((a, b) => a.hashes.size - b.hashes.size);

    const comparePair = (i: number, j: number) => {
      const a = uniqueReps[i];
      const b = uniqueReps[j];
      if (a.userId === b.userId) return;
      const minSize = Math.min(a.hashes.size, b.hashes.size);
      const maxSize = Math.max(a.hashes.size, b.hashes.size);
      if (maxSize === 0 || minSize / maxSize < threshold) return;

      const pairKey = [a.userId, b.userId].sort().join("::") + "::" + a.taskTitle;
      if (seenPairs.has(pairKey)) return;

      const intersection = countIntIntersection(a.hashes, b.hashes);
      const union = a.hashes.size + b.hashes.size - intersection;
      const estSim = union === 0 ? 0 : intersection / union;
      if (estSim >= threshold) {
        // Confirm exact string shingle Jaccard to eliminate 32-bit hash collision false positives
        const exactSim = computeExactStringJaccard(a.norm, b.norm);
        if (exactSim >= threshold) {
          seenPairs.add(pairKey);
          alerts.push({
            id: `dup-${a.userId}-${b.userId}-${i}-${j}`,
            studentAName: a.studentName,
            studentAGithub: a.githubUsername,
            studentBName: b.studentName,
            studentBGithub: b.githubUsername,
            taskTitle: a.taskTitle || b.taskTitle,
            similarityPct: Math.round(exactSim * 100),
            excerpt: a.norm.slice(0, 90),
          });
        }
      }
    };

    if (uniqueReps.length <= 200) {
      for (let i = 0; i < uniqueReps.length; i++) {
        const a = uniqueReps[i];
        for (let j = i + 1; j < uniqueReps.length; j++) {
          const b = uniqueReps[j];
          if (b.hashes.size > 0 && a.hashes.size / b.hashes.size < threshold) {
            break;
          }
          comparePair(i, j);
        }
      }
    } else {
      // Stage 2: Bottom-8 MinHash candidate pruning keeps 3,000+ batches near O(N)
      const inverted = new Map<number, number[]>();
      const minHashesByIdx: number[][] = new Array(uniqueReps.length);
      for (let i = 0; i < uniqueReps.length; i++) {
        const mh = extractBottomHashes(uniqueReps[i].hashes, 8);
        minHashesByIdx[i] = mh;
        for (const h of mh) {
          let list = inverted.get(h);
          if (!list) {
            list = [];
            inverted.set(h, list);
          }
          list.push(i);
        }
      }

      const candidateSeen = new Set<number>();
      for (let i = 0; i < uniqueReps.length; i++) {
        candidateSeen.clear();
        for (const h of minHashesByIdx[i]) {
          const bucket = inverted.get(h);
          if (!bucket || bucket.length > 200) continue;
          for (const j of bucket) {
            if (j <= i || candidateSeen.has(j)) continue;
            candidateSeen.add(j);
            comparePair(i, j);
          }
        }
      }
    }
  }

  return alerts.sort((x, y) => y.similarityPct - x.similarityPct).slice(0, MAX_ALERTS);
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
