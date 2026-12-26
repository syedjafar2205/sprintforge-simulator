export interface KnowledgeDocumentInput {
  name: string;
  content: string;
  size?: number;
}

export interface KnowledgeChunk {
  id: string;
  sourceName: string;
  index: number;
  text: string;
}

export interface KnowledgeMatch extends KnowledgeChunk {
  score: number;
}

const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "by",
  "can",
  "do",
  "for",
  "from",
  "has",
  "have",
  "how",
  "if",
  "in",
  "is",
  "it",
  "its",
  "my",
  "of",
  "on",
  "or",
  "our",
  "that",
  "the",
  "their",
  "this",
  "to",
  "was",
  "we",
  "what",
  "when",
  "where",
  "which",
  "who",
  "will",
  "with",
  "you",
  "your",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .split(/\s+/)
    .filter((tok) => tok.length >= 2 && !STOP_WORDS.has(tok));
}

function splitTextWithOverlap(
  rawText: string,
  chunkSize = 500,
  overlap = 80
): string[] {
  const cleaned = rawText.replace(/\r\n/g, "\n").trim();
  if (!cleaned) return [];
  const safeSize = Math.max(120, Math.min(2000, chunkSize));
  const safeOverlap = Math.max(0, Math.min(Math.floor(safeSize / 2), overlap));

  if (cleaned.length <= safeSize) {
    return [cleaned];
  }

  const chunks: string[] = [];
  let cursor = 0;
  while (cursor < cleaned.length) {
    let end = Math.min(cleaned.length, cursor + safeSize);
    if (end < cleaned.length) {
      const slice = cleaned.slice(cursor, end);
      const breakIdx = Math.max(
        slice.lastIndexOf("\n\n"),
        slice.lastIndexOf(". "),
        slice.lastIndexOf("\n"),
        slice.lastIndexOf(" ")
      );
      if (breakIdx > Math.floor(safeSize * 0.45)) {
        end = cursor + breakIdx + 1;
      }
    }
    const piece = cleaned.slice(cursor, end).trim();
    if (piece) {
      chunks.push(piece);
    }
    if (end >= cleaned.length) break;
    const nextCursor = Math.max(cursor + 1, end - safeOverlap);
    cursor = nextCursor;
  }

  return chunks;
}

/**
 * Splits pasted knowledge notes and uploaded documents into ~500-character overlapping chunks.
 */
export function chunkKnowledgeDocuments(params: {
  knowledgeText?: string;
  knowledgeDocs?: KnowledgeDocumentInput[];
  chunkSize?: number;
  overlap?: number;
}): KnowledgeChunk[] {
  const chunks: KnowledgeChunk[] = [];
  const size = params.chunkSize ?? 500;
  const overlap = params.overlap ?? 80;

  if (params.knowledgeText && params.knowledgeText.trim()) {
    const parts = splitTextWithOverlap(params.knowledgeText, size, overlap);
    parts.forEach((text, index) => {
      chunks.push({
        id: `notes_${index}`,
        sourceName: "Pasted Notes",
        index,
        text,
      });
    });
  }

  for (const doc of params.knowledgeDocs ?? []) {
    if (!doc?.content || !doc.content.trim()) continue;
    const parts = splitTextWithOverlap(doc.content, size, overlap);
    const safeName = doc.name?.trim() || "Document";
    parts.forEach((text, index) => {
      chunks.push({
        id: `${safeName.replace(/[^a-zA-Z0-9_-]/g, "_")}_${index}`,
        sourceName: safeName,
        index,
        text,
      });
    });
  }

  return chunks;
}

/**
 * Scores and ranks local knowledge chunks against a query using zero-cost BM25 / TF-IDF matching.
 */
export function retrieveKnowledgeChunks(params: {
  query: string;
  knowledgeText?: string;
  knowledgeDocs?: KnowledgeDocumentInput[];
  topK?: number;
}): KnowledgeMatch[] {
  const chunks = chunkKnowledgeDocuments(params);
  if (chunks.length === 0) return [];

  const topK = Math.max(1, Math.min(10, Number(params.topK ?? 4)));
  const queryTokens = Array.from(new Set(tokenize(params.query || "")));

  if (queryTokens.length === 0) {
    return chunks.slice(0, topK).map((c) => ({ ...c, score: 0.1 }));
  }

  const tokenizedDocs = chunks.map((c) => tokenize(c.text));
  const docCount = chunks.length;
  const avgDocLen =
    tokenizedDocs.reduce((sum, toks) => sum + toks.length, 0) / Math.max(1, docCount);

  // Document frequency for query terms
  const dfMap = new Map<string, number>();
  for (const term of queryTokens) {
    let df = 0;
    for (const docTokens of tokenizedDocs) {
      if (docTokens.includes(term)) df += 1;
    }
    dfMap.set(term, df);
  }

  const k1 = 1.2;
  const b = 0.75;
  const normalizedQuery = params.query.trim().toLowerCase();

  const scored: KnowledgeMatch[] = chunks.map((chunk, idx) => {
    const docTokens = tokenizedDocs[idx];
    const docLen = Math.max(1, docTokens.length);
    const tfCounts = new Map<string, number>();
    for (const tok of docTokens) {
      tfCounts.set(tok, (tfCounts.get(tok) ?? 0) + 1);
    }

    let score = 0;
    for (const term of queryTokens) {
      const tf = tfCounts.get(term) ?? 0;
      if (tf === 0) continue;
      const df = dfMap.get(term) ?? 0;
      const idf = Math.log(1 + (docCount - df + 0.5) / (df + 0.5));
      const tfNorm = (tf * (k1 + 1)) / (tf + k1 * (1 - b + b * (docLen / Math.max(1, avgDocLen))));
      score += idf * tfNorm;
    }

    // Small exact phrase boost
    if (normalizedQuery.length >= 4 && chunk.text.toLowerCase().includes(normalizedQuery)) {
      score += 1.5;
    }

    return {
      ...chunk,
      score: Number(score.toFixed(4)),
    };
  });

  const matched = scored.filter((m) => m.score > 0).sort((a, bScore) => bScore.score - a.score);
  return matched.slice(0, topK);
}

export function formatKnowledgeContextBlock(matches: KnowledgeMatch[]): string {
  if (matches.length === 0) return "";
  return matches
    .map(
      (m, idx) =>
        `[Citation ${idx + 1} · ${m.sourceName} #${m.index + 1} · score ${m.score}]\n${m.text}`
    )
    .join("\n\n");
}
