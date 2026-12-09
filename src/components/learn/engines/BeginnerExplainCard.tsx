"use client";

import React, { useMemo } from "react";
import { Lightbulb, Sparkles } from "lucide-react";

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

export function BeginnerExplainCard({
  searchSource,
  exampleOutput,
}: {
  searchSource: string;
  exampleOutput?: string;
}) {
  const matchedTerms = useMemo(() => {
    const found: GlossaryRule[] = [];
    for (const item of BEGINNER_GLOSSARY) {
      if (item.pattern.test(searchSource)) {
        found.push(item);
        if (found.length >= 2) break;
      }
    }
    return found;
  }, [searchSource]);

  if (!exampleOutput && matchedTerms.length === 0) return null;

  return (
    <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-3 space-y-2">
      {exampleOutput && (
        <div className="space-y-1">
          <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-black uppercase tracking-wide text-[#12804a] dark:text-[#6ee7b7]">
            <Sparkles className="h-3 w-3 shrink-0" />
            Concrete Example (What Happens)
          </p>
          <p className="text-xs font-bold text-[var(--ink)] leading-snug break-words">
            {exampleOutput}
          </p>
        </div>
      )}

      {matchedTerms.length > 0 && (
        <div
          className={`space-y-1.5 ${
            exampleOutput ? "pt-2 border-t border-[var(--line-soft)]" : ""
          }`}
        >
          <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-black uppercase tracking-wide text-[var(--ink-2)]">
            <Lightbulb className="h-3 w-3 text-[#b45309] dark:text-[#fbbf24] shrink-0" />
            Key Terms &amp; Concepts
          </p>
          <div className="space-y-1">
            {matchedTerms.map((t) => (
              <p
                key={t.term}
                className="text-[11.5px] text-[var(--ink-2)] leading-snug"
              >
                <strong className="text-[var(--ink)]">{t.term}:</strong>{" "}
                {t.meaning}
              </p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
