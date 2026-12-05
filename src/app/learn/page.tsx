"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Code2,
  Cpu,
  Database,
  Sparkles,
} from "lucide-react";
import { AppShell } from "../../components/jellykit/AppShell";
import { Button, Card, Label, Mark } from "../../components/jellykit/ui";

type TopicId = "java" | "python" | "sql" | "system_design" | "ml" | "llm";

interface TopicLesson {
  id: TopicId;
  title: string;
  badge: string;
  color: "yellow" | "blue" | "mint" | "lavender" | "orange" | "pink";
  icon: React.ElementType;
  diagramSteps: Array<{ label: string; sub: string }>;
  levels: {
    beginner: { title: string; summary: string; code: string };
    intermediate: { title: string; summary: string; code: string };
    production: { title: string; summary: string; code: string };
  };
  practicePrompt: string;
  expectedKeywords: string[];
  practiceHint: string;
  interviewQa: { q: string; a: string };
}

const TOPICS: Record<TopicId, TopicLesson> = {
  java: {
    id: "java",
    title: "Java & Spring Boot",
    badge: "BACKEND CORE",
    color: "orange",
    icon: Code2,
    diagramSteps: [
      { label: "HTTP Request", sub: "JSON Payload" },
      { label: "@RestController", sub: "@Valid DTO Check" },
      { label: "@Service Layer", sub: "Business Rules" },
      { label: "JPA Repository", sub: "PostgreSQL DB" },
    ],
    levels: {
      beginner: {
        title: "OOP, Collections & Null Safety",
        summary:
          "Use HashMap for O(1) lookups and Optional<T> instead of returning raw nulls that cause NullPointerException in production.",
        code: `public Optional<Product> findById(String id) {\n  if (id == null || id.isBlank()) throw new IllegalArgumentException("Invalid id");\n  return Optional.ofNullable(catalogMap.get(id));\n}`,
      },
      intermediate: {
        title: "Spring Boot REST + Validation",
        summary:
          "Validate incoming request bodies with @Valid so bad inputs fail fast with HTTP 400 instead of crashing inside the database.",
        code: `@PostMapping("/api/orders")\npublic ResponseEntity<Order> create(@Valid @RequestBody OrderRequest req) {\n  return ResponseEntity.status(201).body(orderService.place(req));\n}`,
      },
      production: {
        title: "Transactions & Concurrency Locks",
        summary:
          "Wrap stock deduction + payment in @Transactional so partial failures roll back cleanly and never oversell inventory.",
        code: `@Transactional\npublic Order placeOrder(String itemId, int qty) {\n  int updated = repo.decrementStockIfAvailable(itemId, qty);\n  if (updated == 0) throw new ConflictException("Out of stock");\n  return repo.save(new Order(itemId, qty));\n}`,
      },
    },
    practicePrompt:
      "Write a Java method or validation check that throws IllegalArgumentException or returns 400 when quantity <= 0.",
    expectedKeywords: ["if", "0", "throw", "400", "illegalargument", "return"],
    practiceHint: "Check `if (qty <= 0)` and throw `IllegalArgumentException` or return `400`.",
    interviewQa: {
      q: "How do you prevent overselling when 2 users buy the last 1 item in Java?",
      a: "Use an atomic SQL update (`UPDATE products SET stock = stock - 1 WHERE id = ? AND stock >= 1`) inside a `@Transactional` service method.",
    },
  },
  python: {
    id: "python",
    title: "Python & FastAPI",
    badge: "API & AI STACK",
    color: "blue",
    icon: Code2,
    diagramSteps: [
      { label: "Client Request", sub: "POST /predict" },
      { label: "Pydantic Model", sub: "Type Validation" },
      { label: "Async Handler", sub: "Non-blocking I/O" },
      { label: "JSON Response", sub: "200 / 422 Status" },
    ],
    levels: {
      beginner: {
        title: "Clean Functions, Dicts & Exceptions",
        summary:
          "Use type hints and explicit ValueError checks so bugs are caught early and functions stay predictable.",
        code: `def apply_discount(price_paise: int, pct: int) -> int:\n    if price_paise < 0 or not (0 <= pct <= 90):\n        raise ValueError("Invalid price or discount")\n    return price_paise - (price_paise * pct // 100)`,
      },
      intermediate: {
        title: "FastAPI + Pydantic Schema Validation",
        summary:
          "Pydantic automatically rejects invalid types/ranges with HTTP 422 before your business logic runs.",
        code: `class CouponRequest(BaseModel):\n    code: str = Field(min_length=3, max_length=20)\n    total_paise: int = Field(gt=0)`,
      },
      production: {
        title: "Async Retries & Timeouts",
        summary:
          "Never call external APIs or LLMs without an explicit timeout—otherwise one slow upstream hangs all workers.",
        code: `async with httpx.AsyncClient(timeout=5.0) as client:\n    resp = await client.post(url, json=payload)\n    resp.raise_for_status()`,
      },
    },
    practicePrompt:
      "Write a Python function `calc_total(price: int)` that raises ValueError if `price <= 0`.",
    expectedKeywords: ["def ", "if ", "price", "valueerror", "raise", "return"],
    practiceHint: "Define `def calc_total(price: int):` and `raise ValueError(...)` if `price <= 0`.",
    interviewQa: {
      q: "Why use integer paise instead of float rupees in Python financial code?",
      a: "IEEE-754 floats cause rounding drift (`0.1 + 0.2 != 0.3`). Integer paise guarantees exact arithmetic.",
    },
  },
  sql: {
    id: "sql",
    title: "DB & SQL (PostgreSQL)",
    badge: "DATA LAYER",
    color: "mint",
    icon: Database,
    diagramSteps: [
      { label: "SQL Query", sub: "WHERE user_id = ?" },
      { label: "Query Planner", sub: "Checks Indexes" },
      { label: "B-Tree Index", sub: "O(log N) Lookup" },
      { label: "Result Rows", sub: "1.8ms Latency" },
    ],
    levels: {
      beginner: {
        title: "Tables, Primary Keys & Foreign Keys",
        summary:
          "Every table needs a PRIMARY KEY, and relationships use FOREIGN KEY constraints so orphan records cannot exist.",
        code: `CREATE TABLE orders (\n  id UUID PRIMARY KEY,\n  user_id UUID NOT NULL REFERENCES users(id),\n  total_paise INT NOT NULL CHECK (total_paise >= 0)\n);`,
      },
      intermediate: {
        title: "Indexes & Avoiding Full Table Scans",
        summary:
          "Without an index on `user_id`, PostgreSQL scans every row (`Seq Scan`). Adding a B-Tree index drops latency from seconds to ~2ms.",
        code: `CREATE INDEX idx_orders_user_id ON orders(user_id);\nEXPLAIN ANALYZE SELECT * FROM orders WHERE user_id = 'u-1';`,
      },
      production: {
        title: "Idempotency Keys & Composite Indexes",
        summary:
          "Use UNIQUE constraints on idempotency keys so duplicate payment retries never create duplicate orders.",
        code: `ALTER TABLE orders ADD COLUMN idempotency_key TEXT UNIQUE;`,
      },
    },
    practicePrompt:
      "Write a SQL `CREATE INDEX` statement on `orders(user_id)` and a `SELECT` query.",
    expectedKeywords: ["create index", "on orders", "user_id", "select"],
    practiceHint: "Use `CREATE INDEX idx_name ON orders(user_id); SELECT ... FROM orders;`.",
    interviewQa: {
      q: "What is the difference between Seq Scan and Index Scan in EXPLAIN?",
      a: "Seq Scan reads the whole table O(N); Index Scan jumps straight to matching rows via B-Tree O(log N).",
    },
  },
  system_design: {
    id: "system_design",
    title: "APIs & System Design",
    badge: "ARCHITECTURE",
    color: "lavender",
    icon: Sparkles,
    diagramSteps: [
      { label: "Client / CDN", sub: "Rate Limiter" },
      { label: "API Gateway", sub: "Auth + Idempotency" },
      { label: "Redis Cache", sub: "Fast Read Hit" },
      { label: "Primary DB", sub: "Write + Queue" },
    ],
    levels: {
      beginner: {
        title: "REST Status Codes & Clean Contracts",
        summary:
          "Use 200/201 for success, 400 for bad input, 401/403 for auth, 404 for missing, and 409 for conflicts.",
        code: `POST /api/coupons/apply\n-> 200 OK { discountPaise: 2000 }\n-> 400 Bad Request { error: "EXPIRED_COUPON" }`,
      },
      intermediate: {
        title: "Read-Through Caching & Rate Limiting",
        summary:
          "Cache hot catalog reads in Redis with a TTL and rate-limit login/checkout endpoints to stop abuse.",
        code: `const cached = await redis.get("catalog:page:1");\nif (cached) return JSON.parse(cached);`,
      },
      production: {
        title: "Async Queues & Circuit Breakers",
        summary:
          "Offload slow emails/PDFs to a background queue so checkout responds in <150ms even during traffic spikes.",
        code: `await emailQueue.enqueue({ type: "ORDER_RECEIPT", orderId });`,
      },
    },
    practicePrompt:
      "Explain how an Idempotency-Key header prevents double-charging during a slow 3G retry.",
    expectedKeywords: ["idempotency", "duplicate", "retry", "same", "key"],
    practiceHint: "Mention storing the `Idempotency-Key` so retries return the same result without charging twice.",
    interviewQa: {
      q: "How do you scale an API that gets 10x traffic during a flash sale?",
      a: "Add Redis read caching, DB read replicas, rate limiting, and async queues for non-critical work.",
    },
  },
  ml: {
    id: "ml",
    title: "Machine Learning (ML)",
    badge: "AI / ML TRACK",
    color: "yellow",
    icon: Cpu,
    diagramSteps: [
      { label: "Raw Events", sub: "Orders & Logs" },
      { label: "Feature Eng.", sub: "Clean & Scale" },
      { label: "Train/Test Split", sub: "Fit Model" },
      { label: "Predict API", sub: "Precision / Recall" },
    ],
    levels: {
      beginner: {
        title: "Train/Test Split & Data Leakage",
        summary:
          "Always split data BEFORE scaling or feature encoding—otherwise test data leaks into training and fakes high accuracy.",
        code: `from sklearn.model_selection import train_test_split\nX_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, stratify=y)`,
      },
      intermediate: {
        title: "Precision vs Recall (Fraud Detection)",
        summary:
          "In fraud detection, accuracy lies because 99% of orders are legitimate. Optimize Recall & F1-Score to catch real fraud.",
        code: `from sklearn.metrics import classification_report\nprint(classification_report(y_test, model.predict(X_test)))`,
      },
      production: {
        title: "Model Serving & Drift Monitoring",
        summary:
          "Log prediction latency and feature distributions in production so you detect when real-world user behavior drifts.",
        code: `prob = model.predict_proba(features)[0][1]\nreturn {"fraud_score": round(float(prob), 4), "block": prob > 0.85}`,
      },
    },
    practicePrompt:
      "Why is Accuracy a bad metric for Fraud Detection, and which metric should you use instead?",
    expectedKeywords: ["imbalanced", "recall", "precision", "f1"],
    practiceHint: "Mention class imbalance (99% non-fraud) and using Precision, Recall, or F1-Score.",
    interviewQa: {
      q: "What is data leakage in ML and how do you prevent it?",
      a: "Using future or test-set information during training; prevent it by fitting scalers/encoders only on `X_train` inside a Pipeline.",
    },
  },
  llm: {
    id: "llm",
    title: "LLMs, RAG & AI Agents",
    badge: "GEN-AI TRACK",
    color: "pink",
    icon: Sparkles,
    diagramSteps: [
      { label: "User Question", sub: "Embed Query" },
      { label: "Vector DB", sub: "Top-K Chunks" },
      { label: "Prompt + Context", sub: "Grounded LLM" },
      { label: "Verified Answer", sub: "Citations + Guard" },
    ],
    levels: {
      beginner: {
        title: "Prompt Structure, Temperature & JSON Mode",
        summary:
          "Use low temperature (0–0.2) and strict JSON schemas for backend tasks so LLM outputs are reliable and parseable.",
        code: `const res = await llm.generate({\n  temperature: 0.1,\n  system: "Return valid JSON: { category, confidence }",\n  prompt: ticketText\n});`,
      },
      intermediate: {
        title: "RAG (Retrieval-Augmented Generation)",
        summary:
          "Chunk company docs, store embeddings in a Vector DB (pgvector), retrieve top-k relevant chunks, and ground the LLM to reduce hallucinations.",
        code: `const chunks = await vectorDb.similaritySearch(queryEmbedding, { topK: 4 });\nconst answer = await llm.ask({ context: chunks, question });`,
      },
      production: {
        title: "Guardrails, Eval Sets & Cost Control",
        summary:
          "Never trust raw LLM output—validate against schemas, redact PII before sending prompts, and run automated eval suites.",
        code: `const safePrompt = redactPII(userInput);\nconst output = await callWithTimeout(safePrompt, 8000);`,
      },
    },
    practicePrompt:
      "Explain how RAG (Retrieval-Augmented Generation) reduces LLM hallucinations in production.",
    expectedKeywords: ["retriev", "context", "chunk", "vector", "ground", "hallucinat"],
    practiceHint: "Mention retrieving relevant doc chunks from a Vector DB and passing them as grounded context.",
    interviewQa: {
      q: "When should you use RAG vs Fine-Tuning?",
      a: "Use RAG for up-to-date, private company knowledge with citations; use fine-tuning to change output style or domain tone.",
    },
  },
};

export default function LearningHubPage() {
  const [activeTopic, setActiveTopic] = useState<TopicId>("java");
  const [level, setLevel] = useState<"beginner" | "intermediate" | "production">("beginner");
  const [practiceText, setPracticeText] = useState("");
  const [checkResult, setCheckResult] = useState<{ ok: boolean; msg: string } | null>(null);

  const lesson = TOPICS[activeTopic];
  const currentLevel = lesson.levels[level];

  function handleCheckPractice(e: React.FormEvent) {
    e.preventDefault();
    const lower = practiceText.trim().toLowerCase();
    const matched =
      lower.length >= 15 &&
      lesson.expectedKeywords.some((kw) => lower.includes(kw));
    if (matched) {
      setCheckResult({
        ok: true,
        msg: "Great work! Your answer covers the production concept cleanly.",
      });
    } else {
      setCheckResult({
        ok: false,
        msg: `Hint: ${lesson.practiceHint}`,
      });
    }
  }

  return (
    <AppShell groupName="Zero-to-Hero Learning Hub" phaseNumber={1} sprintNumber={1}>
      <div className="space-y-6">
        {/* Hero */}
        <Card variant="accent" accentColor="yellow" className="p-6 space-y-2">
          <div className="flex flex-wrap gap-2">
            <Mark color="surface">Zero to Hero</Mark>
            <Mark color="acid">Java · Python · SQL · ML · LLMs</Mark>
            <Mark color="blue">Interview-Ready</Mark>
          </div>
          <h1 className="display text-3xl">
            Zero-to-Hero Engineering &amp; AI Learning Hub
          </h1>
          <p className="text-sm font-medium text-[var(--ink-2)]">
            Master core software engineering, databases, Machine Learning, and
            LLMs with visual diagrams, real production code, and interview Q&amp;As—no
            degree required.
          </p>
        </Card>

        {/* Topic Switcher */}
        <div className="flex flex-wrap gap-2">
          {(Object.keys(TOPICS) as TopicId[]).map((id) => {
            const t = TOPICS[id];
            const Icon = t.icon;
            return (
              <Button
                key={id}
                variant={activeTopic === id ? "primary" : "default"}
                onClick={() => {
                  setActiveTopic(id);
                  setPracticeText("");
                  setCheckResult(null);
                }}
              >
                <Icon className="h-4 w-4" />
                {t.title}
              </Button>
            );
          })}
        </div>

        {/* Visual Architecture Diagram */}
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <Label>Visual Production Architecture Flow</Label>
            <Mark color={lesson.color}>{lesson.badge}</Mark>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center pt-1">
            {lesson.diagramSteps.map((step, idx) => (
              <div key={step.label} className="flex items-center gap-2">
                <Card
                  variant="accent"
                  accentColor={idx === 0 ? "yellow" : idx === 3 ? "acid" : lesson.color}
                  className="p-3 flex-1 text-center space-y-0.5"
                >
                  <p className="text-xs font-black uppercase">{step.label}</p>
                  <p className="text-[11px] font-mono">{step.sub}</p>
                </Card>
                {idx < 3 && (
                  <ArrowRight className="hidden sm:block h-4 w-4 shrink-0" />
                )}
              </div>
            ))}
          </div>
        </Card>

        {/* Zero -> Hero Code & Concept */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-7 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--line-soft)]">
              <div>
                <Label>Zero → Hero Progression</Label>
                <h2 className="headline text-xl mt-0.5">{currentLevel.title}</h2>
              </div>
              <div className="flex gap-1.5">
                {(["beginner", "intermediate", "production"] as const).map((lv) => (
                  <Button
                    key={lv}
                    size="sm"
                    variant={level === lv ? "primary" : "default"}
                    onClick={() => setLevel(lv)}
                  >
                    {lv}
                  </Button>
                ))}
              </div>
            </div>

            <p className="text-sm text-[var(--ink-2)]">{currentLevel.summary}</p>
            <pre className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[#1B1B1A] text-[#F5F2EA] p-4 text-xs font-mono overflow-x-auto">
              {currentLevel.code}
            </pre>
          </Card>

          {/* Practice Mini-Task + Interview Q&A */}
          <div className="lg:col-span-5 space-y-5">
            <Card className="p-5 space-y-3">
              <Label className="flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5" />
                Daily Practice Task
              </Label>
              <p className="text-xs font-bold">{lesson.practicePrompt}</p>
              <form onSubmit={handleCheckPractice} className="space-y-2.5">
                <textarea
                  rows={4}
                  value={practiceText}
                  onChange={(e) => setPracticeText(e.target.value)}
                  placeholder="Write your code or answer here..."
                  className="w-full rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--field)] p-2.5 text-xs font-mono"
                  required
                />
                <Button type="submit" variant="primary" size="sm" className="w-full">
                  Check Understanding
                </Button>
              </form>
              {checkResult && (
                <Card
                  variant="accent"
                  accentColor={checkResult.ok ? "acid" : "coral"}
                  className="p-3 text-xs font-bold flex items-start gap-2"
                >
                  {checkResult.ok && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                  <span>{checkResult.msg}</span>
                </Card>
              )}
            </Card>

            <Card variant="flat" className="p-5 space-y-2 bg-[var(--paper-2)]">
              <Label>Interview Question &amp; Winning Answer</Label>
              <p className="text-xs font-extrabold">{lesson.interviewQa.q}</p>
              <p className="text-xs text-[var(--ink-2)]">{lesson.interviewQa.a}</p>
              <div className="pt-2">
                <Link href="/workspace" className="text-xs font-extrabold underline">
                  Apply This in Your Active Sprint →
                </Link>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
