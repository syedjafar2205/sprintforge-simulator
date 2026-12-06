"use client";

import React, { useState } from "react";
import { FastForward, Rocket, CheckCircle2 } from "lucide-react";
import { Button, Card, Label, Mark } from "../roleloop/ui";
import {
  PLACEMENT_DIAGNOSTIC_QUESTIONS,
  evaluatePlacementDiagnostic,
} from "../../domain/placement-diagnostic";

interface PlacementFastTrackCardProps {
  userId: string;
  projectNumber: number;
  graduationYear: number;
  academicStage?: "foundation" | "placement";
  onFastTracked: () => Promise<void>;
}

const STACK_OPTIONS = [
  { id: "java_backend", label: "Java & Spring Boot" },
  { id: "python_ai", label: "Python + AI / RAG" },
  { id: "fullstack_js", label: "Full-Stack JS / React" },
  { id: "data_sql", label: "SQL & Data Engineering" },
  { id: "devops_sre", label: "DevOps & Cloud SRE" },
];

export function PlacementFastTrackCard({
  userId,
  projectNumber,
  graduationYear,
  academicStage,
  onFastTracked,
}: PlacementFastTrackCardProps) {
  const isPlacementYear =
    academicStage === "placement" || graduationYear <= 2027;
  const [expanded, setExpanded] = useState(false);
  const [answers, setAnswers] = useState<number[]>(
    Array.from({ length: PLACEMENT_DIAGNOSTIC_QUESTIONS.length }, () => -1)
  );
  const [preferredTechStack, setPreferredTechStack] = useState("java_backend");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resultMsg, setResultMsg] = useState<string | null>(null);

  if (projectNumber >= 41) {
    return null;
  }

  const allAnswered = answers.every((a) => a >= 0);
  const evalPreview = allAnswered ? evaluatePlacementDiagnostic(answers) : null;

  async function handleUnlock() {
    if (!evalPreview || evalPreview.recommendedProject === 1) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const targetProjectNumber: 11 | 41 =
        evalPreview.recommendedProject === 41 && projectNumber < 41
          ? 41
          : 11;
      const res = await fetch("/api/daily", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "placement_fast_track",
          userId,
          targetProjectNumber,
          diagnosticScore: evalPreview.score,
          preferredTechStack,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(json.error ?? "Fast-track failed.");
        return;
      }
      setResultMsg(
        `Unlocked Project ${targetProjectNumber}! Refreshing your workspace tasks...`
      );
      setExpanded(false);
      await onFastTracked();
    } catch {
      setErrorMsg("Network error while unlocking fast-track.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card
      variant="flat"
      className={`p-3 sm:p-4 border-2 border-[var(--ink)] space-y-3 ${
        isPlacementYear ? "bg-[var(--lavender)]/20" : "bg-[var(--paper-2)]"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <Mark color={isPlacementYear ? "yellow" : "surface"}>
            {isPlacementYear
              ? `Class of ${graduationYear} · Placement Fast-Track`
              : `Class of ${graduationYear} · Foundation Mode`}
          </Mark>
          <span className="text-xs font-semibold text-[var(--ink)]">
            {isPlacementYear
              ? "3rd/4th Year? Pass our 5-Q Skill Check to skip Easy basics & start at Project 11 or 41."
              : "Already comfortable with APIs, SQL & Git? Take the optional 5-Q Fast-Track Check anytime."}
          </span>
        </div>
        <Button
          type="button"
          size="sm"
          variant={expanded ? "default" : "primary"}
          onClick={() => setExpanded((v) => !v)}
          className="!h-8 text-xs shrink-0"
        >
          <Rocket className="h-3.5 w-3.5 shrink-0" />
          {expanded ? "Hide Diagnostic" : "5-Q Fast-Track Check"}
        </Button>
      </div>

      {resultMsg && (
        <p className="text-xs font-extrabold text-[var(--ink)] flex items-center gap-1.5">
          <CheckCircle2 className="h-4 w-4 text-[var(--acid)]" />
          {resultMsg}
        </p>
      )}

      {expanded && (
        <div className="space-y-3 pt-2 border-t border-[var(--line-mid)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label>Pick Primary Interview Stack &amp; Answer All 5 Questions</Label>
            <select
              value={preferredTechStack}
              onChange={(e) => setPreferredTechStack(e.target.value)}
              aria-label="Target interview tech stack"
              className="h-8 rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] px-2 text-xs font-bold"
            >
              {STACK_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2.5">
            {PLACEMENT_DIAGNOSTIC_QUESTIONS.map((q, qIdx) => (
              <div
                key={q.id}
                className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--surface)] p-3 space-y-2"
              >
                <p className="text-xs font-extrabold text-[var(--ink)]">
                  Q{qIdx + 1} ({q.skillArea}): {q.prompt}
                </p>
                <div className="space-y-1">
                  {q.options.map((opt, optIdx) => {
                    const picked = answers[qIdx] === optIdx;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) =>
                            prev.map((v, i) => (i === qIdx ? optIdx : v))
                          )
                        }
                        className={`w-full text-left rounded-[var(--r-sm)] border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                          picked
                            ? "border-[var(--ink)] bg-[var(--yellow)]/60 text-[#111]"
                            : "border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[var(--ink)]"
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {evalPreview && (
            <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Mark color={evalPreview.recommendedProject > 1 ? "acid" : "coral"}>
                  Score: {evalPreview.score}/{evalPreview.total} · {evalPreview.tierLabel}
                </Mark>
                {evalPreview.recommendedProject > 1 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    disabled={submitting}
                    onClick={() => void handleUnlock()}
                  >
                    <FastForward className="h-3.5 w-3.5" />
                    {submitting
                      ? "Unlocking..."
                      : `Jump to Project ${evalPreview.recommendedProject} Now`}
                  </Button>
                )}
              </div>
              <p className="text-xs font-medium text-[var(--ink-2)]">
                {evalPreview.summary}
              </p>
              {errorMsg && (
                <p className="text-xs font-bold text-[var(--danger)]">{errorMsg}</p>
              )}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
