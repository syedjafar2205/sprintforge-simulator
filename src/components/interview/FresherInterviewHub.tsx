"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Briefcase, CheckCircle2, ChevronDown, Search } from "lucide-react";
import {
  FRESHER_INTERVIEW_QUESTIONS,
  INTERVIEW_ROUNDS,
  type InterviewRoundId,
  type TechnicalCategory,
} from "../../domain/fresher-interviews";
import { Button, Card, Label, Mark } from "../roleloop/ui";
import { ResumeSkillMatcher } from "./ResumeSkillMatcher";

const PRACTICED_KEY = "roleloop_fresher_interviews_practiced_v1";
const TECH_CATS: TechnicalCategory[] = ["All", "Java", "Python", "SQL", "JS/React", "Core CS"];

export function FresherInterviewHub() {
  const [activeRound, setActiveRound] = useState<InterviewRoundId>("aptitude");
  const [techCategory, setTechCategory] = useState<TechnicalCategory>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({});
  const [practicedIds, setPracticedIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PRACTICED_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setPracticedIds(parsed);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  function togglePracticed(id: string) {
    setPracticedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(PRACTICED_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  const activeRoundMeta =
    INTERVIEW_ROUNDS.find((r) => r.id === activeRound) ?? INTERVIEW_ROUNDS[0];

  const filteredQuestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return FRESHER_INTERVIEW_QUESTIONS.filter((item) => {
      if (item.round !== activeRound) return false;
      if (activeRound === "technical" && techCategory !== "All" && item.category !== techCategory) {
        return false;
      }
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.askedAt.toLowerCase().includes(q) ||
        item.modelAnswer.toLowerCase().includes(q)
      );
    });
  }, [activeRound, techCategory, searchQuery]);

  const practicedCount = practicedIds.length;
  const totalCount = FRESHER_INTERVIEW_QUESTIONS.length;

  return (
    <div className="space-y-4">
      {/* Clean Minimal Header */}
      <Card className="p-4 sm:p-5 bg-[var(--surface)] border-l-[6px] border-l-[var(--accent)] shadow-[var(--sh-sm)] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Mark color="surface">Fresher Placement Prep</Mark>
            <Mark color="surface">
              {practicedCount} / {totalCount} Practiced
            </Mark>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/qualifier" className="btn press !h-8 text-xs">
              Timed Aptitude Mocks →
            </Link>
            <Link href="/challenges" className="btn press !h-8 text-xs">
              Coding Arena →
            </Link>
          </div>
        </div>
        <h1 className="headline text-2xl sm:text-3xl flex items-center gap-2">
          <Briefcase className="h-5 w-5 text-[var(--accent)] shrink-0" />
          Real-Time Fresher Interview Questions (4 Rounds)
        </h1>
        <p className="text-xs sm:text-sm text-[var(--ink-2)] max-w-3xl leading-relaxed">
          Practice the exact 4 hiring rounds companies ask freshers: <strong>Aptitude</strong>,{" "}
          <strong>Technical</strong>, <strong>Managerial</strong>, and <strong>HR</strong> — with crisp model answers and common traps to avoid.
        </p>
      </Card>

      {/* 4-Round Selector + Search */}
      <Card className="p-3.5 sm:p-4 bg-[var(--surface)] space-y-3 shadow-[var(--sh-sm)]">
        <div
          role="tablist"
          aria-label="Fresher interview rounds"
          className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-1"
        >
          {INTERVIEW_ROUNDS.map((round) => {
            const selected = activeRound === round.id;
            const roundTotal = FRESHER_INTERVIEW_QUESTIONS.filter((x) => x.round === round.id).length;
            return (
              <button
                key={round.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  setActiveRound(round.id);
                  setSearchQuery("");
                }}
                className={`h-9 px-2 rounded-[var(--r-sm)] text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap truncate ${
                  selected
                    ? "bg-[var(--accent)] text-white"
                    : "text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--surface)]"
                }`}
              >
                {round.shortLabel} ({roundTotal})
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <p className="text-xs text-[var(--ink-2)]">
            <strong className="text-[var(--ink)]">{activeRoundMeta.step} · {activeRoundMeta.label}:</strong>{" "}
            {activeRoundMeta.summary}
          </p>
          <div className="relative w-full sm:w-64 shrink-0">
            <Search className="h-3.5 w-3.5 text-[var(--ink-3)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search topic or company..."
              aria-label="Search interview questions"
              className="rl-input h-9 !pl-8 !py-1.5 text-xs w-full"
            />
          </div>
        </div>

        {activeRound === "technical" && (
          <div className="flex flex-nowrap overflow-x-auto sm:flex-wrap items-center gap-1.5 pt-1 border-t border-[var(--line-soft)] pb-0.5">
            {TECH_CATS.map((cat) => {
              const active = techCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setTechCategory(cat)}
                  className={`shrink-0 h-8 px-3 rounded-[var(--r-sm)] border text-[11px] font-extrabold cursor-pointer transition-colors ${
                    active
                      ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]"
                      : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:border-[var(--ink)]"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        )}
      </Card>

      {/* Questions List */}
      <div className="space-y-2.5">
        {filteredQuestions.map((item, idx) => {
          const isOpen = Boolean(openIds[item.id]);
          const isPracticed = practicedIds.includes(item.id);
          return (
            <Card
              key={item.id}
              className="p-3.5 sm:p-4 bg-[var(--surface)] space-y-2.5 shadow-[var(--sh-sm)]"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-mono">
                    <span className="rounded bg-[var(--paper-2)] border border-[var(--line-mid)] px-1.5 py-0.5 font-bold text-[var(--ink)]">
                      Q{idx + 1} · {item.category}
                    </span>
                    <span className="text-[var(--ink-3)]">{item.askedAt}</span>
                    {isPracticed && (
                      <span className="inline-flex items-center gap-1 font-bold text-[var(--success)]">
                        <CheckCircle2 className="h-3 w-3" />
                        Practiced
                      </span>
                    )}
                  </div>
                  <h2 className="text-sm font-extrabold text-[var(--ink)] leading-snug">
                    {item.question}
                  </h2>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    variant={isOpen ? "primary" : "default"}
                    onClick={() =>
                      setOpenIds((prev) => ({ ...prev, [item.id]: !isOpen }))
                    }
                    className="!h-8 text-xs"
                  >
                    {isOpen ? "Hide Answer" : "Reveal Answer"}
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform ${isOpen ? "rotate-180" : ""}`}
                    />
                  </Button>
                </div>
              </div>

              {isOpen && (
                <div className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3.5 space-y-2.5 text-xs">
                  <div>
                    <Label className="!text-[10px]">What the Interviewer Is Testing</Label>
                    <p className="text-[var(--ink-2)] mt-0.5 leading-relaxed">
                      {item.interviewerTests}
                    </p>
                  </div>
                  <div>
                    <Label className="!text-[10px]">Crisp Model Answer</Label>
                    <p className="text-[var(--ink)] font-semibold mt-0.5 leading-relaxed">
                      {item.modelAnswer}
                    </p>
                  </div>
                  <div className="border-t border-[var(--line-soft)] pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <p className="text-[11px] text-[var(--ink-2)]">
                      <strong className="text-[var(--danger)]">Avoid:</strong> {item.avoidMistake}
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant={isPracticed ? "default" : "primary"}
                      onClick={() => togglePracticed(item.id)}
                      className="!h-8 text-xs shrink-0"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {isPracticed ? "Practiced ✓" : "Mark Practiced"}
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          );
        })}

        {filteredQuestions.length === 0 && (
          <Card className="p-6 text-center text-xs text-[var(--ink-2)] bg-[var(--surface)]">
            No matching questions found. Try clearing your search filter.
          </Card>
        )}
      </div>

      {/* Free Client-Side Resume Skill Matcher (Screenshot 8) */}
      <ResumeSkillMatcher />
    </div>
  );
}
