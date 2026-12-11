"use client";

import React, { useMemo, useState } from "react";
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
    pattern: /\b(variable|variables)\b|\b(let|const)\s+[a-zA-Z_]/i,
    meaning: "A named storage box (e.g. `price = 200`) so your program remembers values and reuses them later.",
  },
  {
    term: "HTTP 400 / 422",
    pattern: /\b(400|422|bad request|validation|coercion)\b/i,
    meaning: "Server politely telling the browser 'Please fix this input' (for example `qty = 0`) instead of crashing.",
  },
  {
    term: "HTTP 200 / 201",
    pattern: /\b(200|201|created|ok)\b/i,
    meaning: "`200` means your request worked (`GET`/read); `201` means a brand-new item was saved cleanly (`POST`).",
  },
  {
    term: "REST / API Route",
    pattern: /\b(endpoint|route|fastapi|@app\.|getmapping|post|patch|path param|query param)\b/i,
    meaning: "A waiter between your phone screen and the database: takes requests (`GET`/`POST`), checks rules, returns JSON.",
  },
  {
    term: "Middleware",
    pattern: /\bmiddleware\b/i,
    meaning: "A security gatekeeper that runs BEFORE your route code to verify login cookies and block spam.",
  },
  {
    term: "JWT / Session Cookie",
    pattern: /\b(jwt|token|cookie|session|auth|rbac|401|403)\b/i,
    meaning: "A tamper-proof digital wristband given after login so the server knows who you are on every click.",
  },
  {
    term: "Idempotency",
    pattern: /\bidempoten/i,
    meaning: "Safety rule ensuring tapping 'Pay' twice by mistake still charges the customer only ONCE.",
  },
  {
    term: "SQL Table & JOIN",
    pattern: /\b(inner\s+join|left\s+join|right\s+join|full\s+join|foreign\s+key|primary\s+key|postgresql?|sql\s+table)\b|\b(SELECT\s+[\w*,]+\s+FROM|JOIN\s+\w+\s+ON)\b/i,
    meaning: "Like matching two Excel sheets side by side (e.g., Orders + Products) using a shared ID column.",
  },
  {
    term: "Index / B-Tree",
    pattern: /\b(b-?tree|seq scan|explain\s+analyze|database\s+index|create\s+index)\b/i,
    meaning: "Like an A-Z index at the back of a textbook: lets the database jump straight to a row in ~1ms instead of scanning every page.",
  },
  {
    term: "CTE / Window Function",
    pattern: /\b(ctes?|window\s+functions?|over\s*\(|partition\s+by)\b|\bWITH\s+[a-zA-Z_][a-zA-Z0-9_]*\s+AS\s*\(/,
    meaning: "`WITH` saves a neat step-by-step sub-table; `OVER()` calculates ranks or totals without hiding individual rows.",
  },
  {
    term: "HashMap / Dictionary",
    pattern: /\b(hashmap|hash|dict|dictionary|set|map<|unordered)\b/i,
    meaning: "A super-fast key -> value lookup book (like looking up a word in a dictionary in 1 step instead of scanning all words).",
  },
  {
    term: "Two Pointers / Sliding Window",
    pattern: /\b(two pointer|sliding window|binary search|subarray)\b/i,
    meaning: "Smart shortcuts using two bookmark fingers (`left` and `right`) over an array so you solve problems in 1 pass instead of slow nested loops.",
  },
  {
    term: "Decorator / Async / Yield",
    pattern: /\b(decorator|wraps|generator|yield|asyncio|await|completablefuture)\b/i,
    meaning: "`@decorator` wraps helper behavior around a function; `yield` streams 1 item at a time; `await` lets the server help other users while waiting.",
  },
  {
    term: "DNS / TLS / Cache",
    pattern: /\b(dns|tls|ssl|handshake|redis|cache|latency|load balancer)\b/i,
    meaning: "`DNS` finds the website address, `TLS` locks an encrypted tunnel, and `Cache` remembers recent answers in fast RAM so pages open instantly.",
  },
  {
    term: "React State & Hydration",
    pattern: /\b(usestate|useeffect|hydrat|ssr|rsc|virtual dom|reconcil|abortcontroller|context)\b/i,
    meaning: "State stores live UI values on screen (`loading`, `count`); Hydration connects button click handlers onto pre-built HTML.",
  },
  {
    term: "XSS / CSRF / SQL Injection",
    pattern: /\b(xss|csrf|sql injection|sanitize|parameterized|rate limit)\b/i,
    meaning: "Common web attacks stopped by never running user text as HTML/SQL and verifying requests came only from your signed-in app.",
  },
  {
    term: "Docker / CI / Kubernetes",
    pattern: /\b(docker|container|kubernetes|k8s|pod|hpa|terraform|ci\/cd|rollback)\b/i,
    meaning: "Docker seals your app in a portable box; CI auto-runs tests before deploy; Rollback switches back cleanly if anything breaks.",
  },
  {
    term: "Embeddings / RAG / Attention",
    pattern: /\b(embedding|rag|vector|attention|kv cache|token|mcp|precision|recall|backprop|cnn)\b/i,
    meaning: "Turns words/data into number lists so AI searches exact matching facts first (`RAG`) instead of guessing from memory.",
  },
];

interface TutorReplyState {
  headline: string;
  analogy: string;
  examples: Array<{ label: string; detail: string }>;
  commonMistake: string;
  source?: string;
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

  const matchedTerms = useMemo(() => {
    const found: GlossaryRule[] = [];
    for (const item of BEGINNER_GLOSSARY) {
      if (item.pattern.test(searchSource)) {
        found.push(item);
        if (found.length >= 3) break;
      }
    }
    return found;
  }, [searchSource]);

  const deepExamples = useMemo(
    () => buildLessonMultiExamples(searchSource, exampleOutput),
    [searchSource, exampleOutput]
  );

  async function askAiForSimpleExample() {
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai-tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "explain_simple",
          topicId: (lessonTitle ?? searchSource.slice(0, 48)).replace(/\s+/g, "-").toLowerCase(),
          title: lessonTitle ?? (matchedTerms[0]?.term || "Programming Concept"),
          prompt: searchSource.slice(0, 360),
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
        headline: "Simple Guide + Examples",
        analogy: deepExamples.analogy,
        examples: deepExamples.examples,
        commonMistake: deepExamples.mistake,
        source: "builtin",
      });
    } catch {
      setAiReply({
        headline: "Simple Guide + Examples",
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
          Step-by-Step Examples &amp; Beginner Guide
        </p>
        <button
          type="button"
          disabled={aiLoading}
          onClick={() => void askAiForSimpleExample()}
          className="inline-flex items-center gap-1 rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--surface)] hover:bg-[var(--paper)] px-2 py-1 text-[10.5px] font-extrabold text-[var(--ink)] cursor-pointer disabled:opacity-60"
        >
          {aiLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3 text-[var(--accent)]" />}
          {aiLoading ? "Explaining..." : "Explain Even Simpler + Examples"}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {deepExamples.examples.map((ex) => (
          <div
            key={ex.label}
            className="rounded-[var(--r-sm)] border border-[var(--line-soft)] bg-[var(--surface)] p-2.5 space-y-0.5 min-w-0"
          >
            <p className="font-mono text-[9.5px] font-black uppercase text-[var(--ink-3)]">
              {ex.label}
            </p>
            <p className="text-[11.5px] font-medium text-[var(--ink)] leading-snug break-words">
              {ex.detail}
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-[var(--r-sm)] border border-[var(--line-soft)] bg-[var(--surface)] px-2.5 py-2 flex items-start gap-2 text-[11px] text-[var(--ink-2)]">
        <AlertTriangle className="h-3.5 w-3.5 text-[#b45309] dark:text-[#fbbf24] shrink-0 mt-0.5" />
        <span className="min-w-0 break-words">
          <strong className="text-[var(--ink)]">Avoid Mistake:</strong> {deepExamples.mistake}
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
                {t.meaning}
              </p>
            ))}
          </div>
        </div>
      )}

      {aiReply && (
        <div className="rounded-[var(--r-sm)] border-l-4 border-[var(--accent)] bg-[var(--surface)] p-2.5 space-y-1.5 text-[11.5px]">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <strong className="text-[var(--ink)]">{aiReply.headline}</strong>
            <span className="font-mono text-[9.5px] font-bold text-[var(--ink-3)]">
              {aiReply.source === "groq" ? "AI Tutor (Groq)" : "Guided Breakdown"}
            </span>
          </div>
          <p className="text-[var(--ink-2)] leading-relaxed">{aiReply.analogy}</p>
          {aiReply.examples.map((ex) => (
            <p key={ex.label} className="text-[var(--ink-2)]">
              <strong className="text-[var(--ink)]">{ex.label}:</strong> {ex.detail}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
