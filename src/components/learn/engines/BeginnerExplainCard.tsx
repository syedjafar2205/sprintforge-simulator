"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Lightbulb, Loader2, Sparkles } from "lucide-react";
import { buildLessonMultiExamples } from "../../../domain/deep-teaching";

interface GlossaryRule {
  term: string;
  pattern: RegExp;
  meaning: string;
}

const BEGINNER_GLOSSARY: GlossaryRule[] = [
  {
    term: "Variable",
    pattern: /\b(variable|variables)\b|\b(let|const|int|String)\s+[a-zA-Z_]/i,
    meaning: "A named storage box (like price = 200 or count = 5) so your program remembers values and reuses them later.",
  },
  {
    term: "SELECT & FROM (SQL)",
    pattern: /\bSELECT\s+[\w*,]+\s+FROM\b/i,
    meaning: "SELECT picks which columns you want to see; FROM picks which table holds the rows.",
  },
  {
    term: "WHERE Filter (SQL)",
    pattern: /\bWHERE\s+[\w.]+\s*(=|>|<|!=|IS\s+NULL|LIKE|BETWEEN|IN\b)/i,
    meaning: "WHERE keeps only rows that pass your rule and hides all other rows before sending results.",
  },
  {
    term: "GROUP BY & HAVING (SQL)",
    pattern: /\b(GROUP\s+BY|HAVING)\b/i,
    meaning: "GROUP BY bundles matching rows into buckets to count/sum them; HAVING filters those buckets afterward.",
  },
  {
    term: "SQL Table JOIN",
    pattern: /\b(INNER\s+JOIN|LEFT\s+JOIN|RIGHT\s+JOIN|FULL\s+JOIN|JOIN\s+\w+\s+ON)\b/i,
    meaning: "Matches two tables side by side (like Orders and Products) using a shared ID column.",
  },
  {
    term: "Index / B-Tree",
    pattern: /\b(b-?tree|seq scan|explain\s+analyze|create\s+index|composite\s+index)\b/i,
    meaning: "Like an A-Z index at the back of a book: jumps straight to a row in ~1ms instead of scanning every page.",
  },
  {
    term: "CTE / Window Function",
    pattern: /\b(ctes?|window\s+functions?|over\s*\(|partition\s+by)\b|\bWITH\s+[a-zA-Z_][a-zA-Z0-9_]*\s+AS\s*\(/i,
    meaning: "WITH creates a clean named helper table; OVER() ranks or totals rows without hiding individual rows.",
  },
  {
    term: "HTTP 400 / 422",
    pattern: /\b(400|422|bad request|validation error)\b/i,
    meaning: "The server telling the app politely to fix bad input (like quantity = 0) instead of crashing.",
  },
  {
    term: "HTTP 200 / 201",
    pattern: /\b(200 ok|201 created|http 200|http 201)\b/i,
    meaning: "200 means your read request worked; 201 means a brand-new record was created safely.",
  },
  {
    term: "REST API Route",
    pattern: /\b(rest\s+api|endpoint|fastapi|@app\.|getmapping|@restcontroller)\b/i,
    meaning: "The server messenger between your screen and the database: checks requests and sends back JSON data.",
  },
  {
    term: "Middleware & Auth",
    pattern: /\b(middleware|jwt|session cookie|rbac|401|403)\b/i,
    meaning: "A security check that runs before your route code to verify who is logged in and block unwanted requests.",
  },
  {
    term: "Repeat-Safe Payment (Idempotency)",
    pattern: /\bidempoten/i,
    meaning: "Safety check ensuring clicking 'Pay' twice by mistake still charges the customer only once.",
  },
  {
    term: "HashMap / Dictionary",
    pattern: /\b(hashmap|hash map|hash table|dictionary|python dict|seen\s*=\s*\{\})\b/i,
    meaning: "A fast key-to-value lookup table (like checking a phonebook by name in 1 step instead of reading every page).",
  },
  {
    term: "Two Pointers / Sliding Window",
    pattern: /\b(two pointer|sliding window|binary search|subarray)\b/i,
    meaning: "Using left and right index markers so your code scans an array in one pass instead of slow nested loops.",
  },
  {
    term: "Stack / Queue",
    pattern: /\b(arraydeque|lifo|fifo|monotonic stack|bfs queue)\b/i,
    meaning: "A stack lifts the last added item first (like plates); a queue serves the oldest waiting item first (like a ticket line).",
  },
  {
    term: "React State & Hooks",
    pattern: /\b(usestate|useeffect|hydration|virtual dom|jsx|component state)\b/i,
    meaning: "State stores live values on screen (like count or loading) and redraws only the changed part automatically.",
  },
  {
    term: "Docker / CI / Containers",
    pattern: /\b(docker|container|kubernetes|k8s|ci\/cd|rollback)\b/i,
    meaning: "Docker packs your app and settings into one portable box; CI runs tests automatically before any release.",
  },
  {
    term: "RAG / Embeddings / AI",
    pattern: /\b(embedding|rag|vector search|kv cache|llm|token limit)\b/i,
    meaning: "Finds the most relevant verified facts first before asking the AI model to write a clear answer.",
  },
];

interface TutorReplyState {
  headline: string;
  analogy: string;
  examples: Array<{ label: string; detail: string }>;
  commonMistake: string;
  source?: string;
}

function stripBackticks(text: string): string {
  return text.replace(/`/g, "");
}

export function BeginnerExplainCard({
  searchSource,
  exampleOutput,
  lessonTitle,
}: {
  searchSource: string;
  exampleOutput?: string;
  lessonTitle?: string;
}) {
  const [aiReply, setAiReply] = useState<TutorReplyState | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  // Reset AI Tutor output whenever the active lesson, step, or topic changes!
  useEffect(() => {
    setAiReply(null);
    setAiLoading(false);
  }, [lessonTitle, searchSource]);

  const matchedTerms = useMemo(() => {
    const combined = `${lessonTitle ?? ""} ${searchSource}`;
    const found: GlossaryRule[] = [];
    for (const item of BEGINNER_GLOSSARY) {
      if (item.pattern.test(combined)) {
        found.push(item);
        if (found.length >= 2) break;
      }
    }
    return found;
  }, [lessonTitle, searchSource]);

  const deepExamples = useMemo(
    () => buildLessonMultiExamples(searchSource, exampleOutput, lessonTitle),
    [searchSource, exampleOutput, lessonTitle]
  );

  const effectiveTitle = lessonTitle || matchedTerms[0]?.term || "Current Topic";

  async function askAiForSimpleExample() {
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai-tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "explain_simple",
          topicId: `${effectiveTitle}-${searchSource.slice(0, 40)}`.replace(/\s+/g, "-").toLowerCase(),
          title: effectiveTitle,
          prompt: searchSource.slice(0, 420),
          fallbackAnalogy: deepExamples.analogy,
          fallbackExamples: deepExamples.examples,
          fallbackMistake: deepExamples.mistake,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { source?: string; reply?: TutorReplyState };
        if (data.reply) {
          setAiReply({ ...data.reply, source: data.source });
          return;
        }
      }
      setAiReply({
        headline: `${effectiveTitle} — Clear Guide & Examples`,
        analogy: deepExamples.analogy,
        examples: deepExamples.examples,
        commonMistake: deepExamples.mistake,
        source: "builtin",
      });
    } catch {
      setAiReply({
        headline: `${effectiveTitle} — Clear Guide & Examples`,
        analogy: deepExamples.analogy,
        examples: deepExamples.examples,
        commonMistake: deepExamples.mistake,
        source: "builtin",
      });
    } finally {
      setAiLoading(false);
    }
  }

  return (
    <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-black uppercase tracking-wide text-[var(--ink-2)]">
          <Sparkles className="h-3 w-3 text-[var(--accent)] shrink-0" />
          Step-by-Step Examples &amp; Simple Guide
        </p>
        <button
          type="button"
          disabled={aiLoading}
          onClick={() => void askAiForSimpleExample()}
          className="inline-flex items-center gap-1 rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--surface)] hover:border-[var(--accent)] px-2 py-1 text-[10.5px] font-extrabold text-[var(--ink)] cursor-pointer disabled:opacity-60"
        >
          {aiLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3 text-[var(--accent)]" />}
          {aiLoading ? "Explaining..." : "Explain Simpler + More Examples"}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {deepExamples.examples.map((ex) => (
          <div
            key={ex.label}
            className="rounded-[var(--r-sm)] border border-[var(--line-soft)] bg-[var(--surface)] p-2.5 space-y-0.5 min-w-0"
          >
            <p className="font-mono text-[9.5px] font-black uppercase text-[var(--ink-3)] truncate">
              {ex.label}
            </p>
            <p className="text-[11.5px] font-medium text-[var(--ink)] leading-snug break-words">
              {stripBackticks(ex.detail)}
            </p>
          </div>
        ))}
      </div>

      {/* Complete Edge Cases & Rules Checklist so students never miss subtle details */}
      {deepExamples.checklist.length > 0 && (
        <div className="rounded-[var(--r-sm)] border border-[var(--line-soft)] bg-[var(--surface)] p-2.5 space-y-1.5">
          <p className="font-mono text-[9.5px] font-black uppercase tracking-wide text-[var(--ink-2)]">
            Key Rules &amp; Edge Cases (Do Not Miss)
          </p>
          <ul className="space-y-1 text-[11.5px] text-[var(--ink-2)] leading-snug">
            {deepExamples.checklist.map((rule) => (
              <li key={rule} className="flex items-start gap-1.5">
                <span className="text-[var(--accent)] font-black shrink-0 mt-0.5">•</span>
                <span className="min-w-0 break-words">{stripBackticks(rule)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="rounded-[var(--r-sm)] border border-[var(--line-soft)] bg-[var(--surface)] px-2.5 py-2 flex items-start gap-2 text-[11px] text-[var(--ink-2)]">
        <AlertTriangle className="h-3.5 w-3.5 text-[#b45309] dark:text-[#fbbf24] shrink-0 mt-0.5" />
        <span className="min-w-0 break-words">
          <strong className="text-[var(--ink)]">Avoid Mistake:</strong> {stripBackticks(deepExamples.mistake)}
        </span>
      </div>

      {matchedTerms.length > 0 && (
        <div className="space-y-1.5 pt-2 border-t border-[var(--line-soft)]">
          <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-black uppercase tracking-wide text-[var(--ink-2)]">
            <Lightbulb className="h-3 w-3 text-[var(--accent)] shrink-0" />
            Key Terms &amp; Concepts
          </p>
          <div className="space-y-1">
            {matchedTerms.map((t) => (
              <p
                key={t.term}
                className="text-[11.5px] text-[var(--ink-2)] leading-snug break-words"
              >
                <strong className="text-[var(--ink)]">{t.term}:</strong>{" "}
                {stripBackticks(t.meaning)}
              </p>
            ))}
          </div>
        </div>
      )}

      {aiReply && (
        <div className="rounded-[var(--r-sm)] border-l-4 border-[var(--accent)] bg-[var(--surface)] p-2.5 space-y-1.5 text-[11.5px]">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <strong className="text-[var(--ink)]">{stripBackticks(aiReply.headline)}</strong>
            <span className="font-mono text-[9.5px] font-bold text-[var(--ink-3)]">
              {aiReply.source === "groq" ? "AI Tutor (Groq)" : "Guided Breakdown"}
            </span>
          </div>
          <p className="text-[var(--ink-2)] leading-relaxed">{stripBackticks(aiReply.analogy)}</p>
          {aiReply.examples.map((ex) => (
            <p key={ex.label} className="text-[var(--ink-2)] break-words">
              <strong className="text-[var(--ink)]">{ex.label}:</strong> {stripBackticks(ex.detail)}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
