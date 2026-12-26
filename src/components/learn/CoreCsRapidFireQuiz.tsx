"use client";

import React, { useState } from "react";
import { CheckCircle2, HelpCircle, Sparkles, XCircle } from "lucide-react";

interface RapidFireItem {
  id: string;
  subject: "OS" | "DBMS" | "CN" | "OOPs";
  question: string;
  options: [string, string, string];
  correctIndex: 0 | 1 | 2;
  explanation: string;
}

const CORE_CS_RAPID_FIRE_QUESTIONS: RapidFireItem[] = [
  {
    id: "rf-os-1",
    subject: "OS",
    question: "What happens during a Process context switch that does NOT happen between Threads of the same process?",
    options: [
      "Saving CPU registers",
      "Flushing/switching the Virtual Memory Page Table (MMU / CR3)",
      "Updating the Program Counter",
    ],
    correctIndex: 1,
    explanation:
      "Threads in one process share the same Heap and Virtual Address Space, so switching threads avoids reloading the Page Table & TLB flush.",
  },
  {
    id: "rf-os-2",
    subject: "OS",
    question: "Which 4th Coffman condition prevents Deadlock when locks are always acquired in increasing global ID order?",
    options: [
      "Circular Wait",
      "Mutual Exclusion",
      "Preemption",
    ],
    correctIndex: 0,
    explanation:
      "Lock ordering breaks Circular Wait: a lower-numbered lock never waits on a higher-numbered lock in reverse.",
  },
  {
    id: "rf-dbms-1",
    subject: "DBMS",
    question: "Which PostgreSQL / SQL isolation level solves Dirty Reads AND Non-Repeatable Reads via MVCC Snapshots?",
    options: [
      "Read Uncommitted",
      "Read Committed",
      "Repeatable Read",
    ],
    correctIndex: 2,
    explanation:
      "Repeatable Read fixes a snapshot at transaction start so re-reading a row returns identical data even if another transaction commits an update.",
  },
  {
    id: "rf-dbms-2",
    subject: "DBMS",
    question: "Why does PostgreSQL / MySQL InnoDB use B+ Trees instead of Binary Search Trees for indexes?",
    options: [
      "B+ Trees store leaf-level linked pointers and high fan-out for 3-hop range & disk-page scans",
      "Binary Search Trees cannot sort strings",
      "B+ Trees remove the need for primary keys",
    ],
    correctIndex: 0,
    explanation:
      "High branching factor keeps tree height ~3–4 for millions of rows, and linked leaf nodes turn BETWEEN / ORDER BY scans into sequential reads.",
  },
  {
    id: "rf-cn-1",
    subject: "CN",
    question: "In TLS 1.3 over TCP, how many round trips occur after DNS before encrypted HTTP data can start flowing?",
    options: [
      "Zero round trips even for a brand-new server",
      "1 RTT for TCP (SYN/SYN-ACK/ACK) + 1 RTT for TLS 1.3 handshake",
      "5 RTTs minimum",
    ],
    correctIndex: 1,
    explanation:
      "TCP 3-way handshake takes 1 RTT before the TLS ClientHello; TLS 1.3 completes key exchange + certificate verification in 1 RTT.",
  },
  {
    id: "rf-cn-2",
    subject: "CN",
    question: "What protocol resolves a local gateway's IPv4 address to its Ethernet MAC address on the LAN?",
    options: [
      "DNS",
      "ARP (Address Resolution Protocol)",
      "ICMP",
    ],
    correctIndex: 1,
    explanation:
      "DNS maps domain names to IPs across networks; ARP broadcasts inside a Layer-2 subnet to resolve next-hop IP -> MAC address.",
  },
  {
    id: "rf-oops-1",
    subject: "OOPs",
    question: "How does C++ / Java achieve Runtime Polymorphism when calling an overridden method via a base reference?",
    options: [
      "Compile-time name mangling only",
      "Virtual Method Table (vtable) lookup at runtime via the object's class pointer",
      "Copying every subclass into global scope",
    ],
    correctIndex: 1,
    explanation:
      "At runtime, the object header's type pointer / vptr jumps to the concrete subclass entry in the vtable for O(1) dynamic dispatch.",
  },
  {
    id: "rf-oops-2",
    subject: "OOPs",
    question: "Which SOLID principle requires that subclasses work safely wherever the parent contract is expected without surprise exceptions?",
    options: [
      "Liskov Substitution Principle (LSP)",
      "Interface Segregation Principle",
      "Dependency Inversion",
    ],
    correctIndex: 0,
    explanation:
      "LSP ensures derived implementations honor base preconditions, postconditions, and return contracts cleanly.",
  },
];

export function CoreCsRapidFireQuiz({
  compact = false,
}: {
  compact?: boolean;
}) {
  const [selected, setSelected] = useState<Record<string, number>>({});

  const answeredCount = Object.keys(selected).length;
  const correctCount = CORE_CS_RAPID_FIRE_QUESTIONS.filter(
    (q) => selected[q.id] === q.correctIndex
  ).length;

  return (
    <section className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] p-4 sm:p-6 shadow-[var(--sh-md)] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded border border-[var(--ink)] bg-[var(--yellow)] px-2 py-0.5 font-mono text-[10px] font-black uppercase text-[#111]">
              <Sparkles className="h-3 w-3" />
              Rapid-Fire Interview Check
            </span>
            <span className="font-mono text-[10.5px] font-bold text-[var(--ink-3)] tabular-nums">
              {answeredCount}/{CORE_CS_RAPID_FIRE_QUESTIONS.length} Answered · {correctCount} Correct
            </span>
          </div>
          <h2 className="headline text-base sm:text-xl text-[var(--ink)]">
            Core CS Placement Q&amp;A (OS · DBMS · CN · OOPs)
          </h2>
        </div>
        {answeredCount > 0 && (
          <button
            type="button"
            onClick={() => setSelected({})}
            className="btn press !h-8 !px-3 text-xs font-extrabold"
          >
            Reset Quiz
          </button>
        )}
      </div>

      <div className={`grid grid-cols-1 ${compact ? "lg:grid-cols-2" : "md:grid-cols-2"} gap-3`}>
        {CORE_CS_RAPID_FIRE_QUESTIONS.map((q) => {
          const picked = selected[q.id];
          const isAnswered = picked !== undefined;
          const isRight = picked === q.correctIndex;
          return (
            <div
              key={q.id}
              className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-3.5 space-y-2.5 min-w-0"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="rounded border border-[var(--ink)] bg-[var(--lavender)] text-[#111] px-1.5 py-0.5 font-mono text-[9.5px] font-black uppercase shrink-0">
                  {q.subject}
                </span>
                {isAnswered ? (
                  <span
                    className={`inline-flex items-center gap-1 font-mono text-[10px] font-extrabold ${
                      isRight ? "text-[var(--ink)]" : "text-[var(--coral)]"
                    }`}
                  >
                    {isRight ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        Spot On
                      </>
                    ) : (
                      <>
                        <XCircle className="h-3.5 w-3.5" />
                        Review Trap
                      </>
                    )}
                  </span>
                ) : (
                  <HelpCircle className="h-3.5 w-3.5 text-[var(--ink-3)] shrink-0" />
                )}
              </div>

              <p className="text-xs sm:text-[13px] font-extrabold text-[var(--ink)] leading-snug">
                {q.question}
              </p>

              <div className="space-y-1.5">
                {q.options.map((opt, idx) => {
                  const chosen = picked === idx;
                  const rightOpt = idx === q.correctIndex;
                  let btnCls =
                    "bg-[var(--surface)] text-[var(--ink)] border-[var(--line-mid)] hover:border-[var(--ink)]";
                  if (isAnswered) {
                    if (rightOpt) {
                      btnCls = "bg-[var(--acid)] text-[#111] border-[var(--ink)]";
                    } else if (chosen) {
                      btnCls = "bg-[var(--coral)] text-[#111] border-[var(--ink)]";
                    }
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setSelected((prev) => ({ ...prev, [q.id]: idx }))
                      }
                      className={`w-full text-left rounded-[var(--r-sm)] border px-2.5 py-2 text-[11.5px] font-semibold leading-snug transition-colors cursor-pointer break-words ${btnCls}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {isAnswered && (
                <p className="rounded-[var(--r-sm)] border border-[var(--ink)]/30 bg-[var(--surface)] px-2.5 py-2 text-[11px] font-medium text-[var(--ink-2)] leading-relaxed">
                  <strong className="text-[var(--ink)]">Why:</strong> {q.explanation}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
