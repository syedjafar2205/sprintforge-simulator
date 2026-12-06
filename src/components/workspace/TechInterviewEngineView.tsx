"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Award, BookOpen, CheckCircle2, Code2, Sparkles, XCircle } from "lucide-react";
import { Button, Card, Label, Mark } from "../jellykit/ui";
import {
  TECH_STACK_BLUEPRINTS,
  evaluateTechInterviewSession,
  type CompanyTierId,
  type TechInterviewEvaluation,
  type TechStackId,
} from "../../domain/tech-interview-engine";
import type { InterviewScoreRecord } from "../../domain/types";

interface TechInterviewEngineViewProps {
  onScoreSaved: (scores: InterviewScoreRecord[]) => void;
}

export function TechInterviewEngineView({
  onScoreSaved,
}: TechInterviewEngineViewProps) {
  const [stackId, setStackId] = useState<TechStackId>("java_backend");
  const [tierId, setTierId] = useState<CompanyTierId>("service_mnc");
  const [answersByRound, setAnswersByRound] = useState<Record<number, string>>({});
  const [revealedModels, setRevealedModels] = useState<Record<number, boolean>>({});
  const [evaluation, setEvaluation] = useState<TechInterviewEvaluation | null>(null);
  const [saving, setSaving] = useState(false);

  const blueprint = TECH_STACK_BLUEPRINTS[stackId];
  const rounds = blueprint.roundsByTier[tierId];

  function handleStackOrTierChange(nextStack: TechStackId, nextTier: CompanyTierId) {
    setStackId(nextStack);
    setTierId(nextTier);
    setAnswersByRound({});
    setRevealedModels({});
    setEvaluation(null);
  }

  async function handleSubmitLoop(e: React.FormEvent) {
    e.preventDefault();
    const res = evaluateTechInterviewSession(rounds, answersByRound);
    setEvaluation(res);
    setRevealedModels({ 1: true, 2: true, 3: true, 4: true });

    const feedbackLines = res.roundResults.map(
      (rr) =>
        `${rr.title}: ${rr.scorePct}% (${rr.passed ? "Passed" : `Focus: ${rr.missingKeywords.slice(0, 3).join(", ")}`})`
    );

    setSaving(true);
    try {
      const apiRes = await fetch("/api/workspace/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskTitle: `${blueprint.label} (${tierId === "product_startup" ? "Product" : "MNC"} 4-Round Loop)`,
          score: res.overallReadinessPct,
          feedback: feedbackLines,
        }),
      });
      if (apiRes.ok) {
        const d = (await apiRes.json()) as { scores?: InterviewScoreRecord[] };
        if (d.scores) onScoreSaved(d.scores);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-3.5">
        <div className="md:col-span-6 space-y-1">
          <Label htmlFor="tech-stack-select">1. Select Target Interview Tech Stack</Label>
          <select
            id="tech-stack-select"
            value={stackId}
            onChange={(e) => handleStackOrTierChange(e.target.value as TechStackId, tierId)}
            className="w-full h-9 rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] px-2.5 text-xs font-extrabold"
          >
            {(Object.values(TECH_STACK_BLUEPRINTS) as Array<typeof blueprint>).map((bp) => (
              <option key={bp.id} value={bp.id}>
                {bp.label}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-6 space-y-1">
          <Label>2. Target Company Bar</Label>
          <div className="grid grid-cols-2 gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={tierId === "service_mnc" ? "primary" : "default"}
              onClick={() => handleStackOrTierChange(stackId, "service_mnc")}
              className="!h-9 text-xs justify-center"
            >
              Service / MNC
            </Button>
            <Button
              type="button"
              size="sm"
              variant={tierId === "product_startup" ? "primary" : "default"}
              onClick={() => handleStackOrTierChange(stackId, "product_startup")}
              className="!h-9 text-xs justify-center"
            >
              Product / Startup
            </Button>
          </div>
        </div>
        <div className="md:col-span-12 flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
          <span className="font-semibold text-[var(--ink-2)]">
            Includes: {blueprint.codingBankHint} + 4 Structured Rounds
          </span>
          <div className="flex flex-wrap gap-2">
            <Link href={`/learn?track=${blueprint.academyTrack}&phase=1`} className="btn press !h-7 text-[11px]">
              <BookOpen className="h-3 w-3" />
              Revise {blueprint.label} Track
            </Link>
            <Link href="/playground?tab=interview60" className="btn press !h-7 text-[11px]">
              <Code2 className="h-3 w-3" />
              Practice 60 Coding Qs
            </Link>
          </div>
        </div>
      </div>

      <form onSubmit={(e) => void handleSubmitLoop(e)} className="space-y-3.5">
        {rounds.map((round) => {
          const isModelOpen = Boolean(revealedModels[round.roundNumber]);
          return (
            <div
              key={`${stackId}-${tierId}-r${round.roundNumber}`}
              className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3.5 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Mark color="yellow">{round.title}</Mark>
                  <span className="text-[11px] font-bold text-[var(--ink-2)]">
                    {round.focusLabel}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setRevealedModels((p) => ({
                      ...p,
                      [round.roundNumber]: !p[round.roundNumber],
                    }))
                  }
                  className="inline-flex items-center gap-1 rounded border border-[var(--ink)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-bold"
                >
                  <Sparkles className="h-3 w-3" />
                  {isModelOpen ? "Hide Key Takeaway" : "Interview Hint"}
                </button>
              </div>

              <p className="text-xs font-extrabold text-[var(--ink)] leading-relaxed">
                {round.prompt}
              </p>

              {isModelOpen && (
                <div className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--surface)] p-2.5 text-[11px] space-y-1">
                  <p className="font-bold text-[var(--accent)]">
                    Hiring Manager Expects: {round.modelTakeaway}
                  </p>
                  {round.linkedQuestionIds && (
                    <Link
                      href="/playground?tab=interview60"
                      className="inline-block underline font-mono font-bold text-[var(--ink)]"
                    >
                      Open Linked Coding Qs ({round.linkedQuestionIds.join(", ")}) →
                    </Link>
                  )}
                </div>
              )}

              <textarea
                rows={2}
                value={answersByRound[round.roundNumber] ?? ""}
                onChange={(e) =>
                  setAnswersByRound((prev) => ({
                    ...prev,
                    [round.roundNumber]: e.target.value,
                  }))
                }
                placeholder={`Write your Round ${round.roundNumber} technical answer cleanly...`}
                className="w-full rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--field)] p-2.5 text-xs"
                required
              />
            </div>
          );
        })}

        <Button type="submit" variant="primary" disabled={saving}>
          <Award className="h-4 w-4" />
          {saving ? "Evaluating 4 Rounds..." : "Evaluate Full 4-Round Readiness"}
        </Button>
      </form>

      {evaluation && (
        <Card
          variant="accent"
          accentColor={evaluation.overallReadinessPct >= 65 ? "acid" : "orange"}
          className="p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="headline text-base sm:text-lg">
              Overall Stack Readiness: {evaluation.overallReadinessPct}%
            </h3>
            <Mark color="surface">{evaluation.verdict}</Mark>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            {evaluation.roundResults.map((rr) => (
              <div
                key={rr.roundNumber}
                className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--surface)] p-2.5 space-y-1"
              >
                <div className="flex items-center justify-between gap-2 font-extrabold">
                  <span className="inline-flex items-center gap-1">
                    {rr.passed ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[var(--acid)]" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5 text-[var(--danger)]" />
                    )}
                    {rr.title}
                  </span>
                  <Mark color={rr.passed ? "acid" : "coral"}>{rr.scorePct}%</Mark>
                </div>
                {rr.missingKeywords.length > 0 && (
                  <p className="text-[11px] text-[var(--ink-2)]">
                    Add depth on: <strong>{rr.missingKeywords.join(", ")}</strong>
                  </p>
                )}
              </div>
            ))}
          </div>

          {evaluation.weakLinks.length > 0 && (
            <div className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--surface)] p-3 space-y-1.5">
              <Label className="text-[10px]">Personalized Study Links to Fix Weak Rounds</Label>
              <div className="flex flex-wrap gap-2">
                {evaluation.weakLinks.map((wl) => (
                  <Link key={wl.label} href={wl.href} className="btn press !h-7 text-[11px]">
                    <BookOpen className="h-3 w-3" />
                    {wl.label}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
