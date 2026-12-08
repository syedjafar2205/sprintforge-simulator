"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Sparkles, Target, XCircle } from "lucide-react";
import {
  analyzeJdMatch,
  type JdCandidateSignals,
} from "../../domain/jd-matcher";
import { Button, Card, Label, Mark } from "../roleloop/ui";

const SAMPLE_MNC_JD =
  "Hiring Software Engineer (Full-Stack / Backend): Build scalable REST APIs in TypeScript/Java/Python, design indexed PostgreSQL schemas, implement React UI with OWASP auth/XSS protection, maintain Git PR reviews & CI/CD tests, and solve DSA problems cleanly.";

export function JdMatcherPanel({
  signals,
}: {
  signals: JdCandidateSignals;
}) {
  const [expanded, setExpanded] = useState(false);
  const [jdText, setJdText] = useState("");

  const report = useMemo(() => {
    if (jdText.trim().length < 15) return null;
    return analyzeJdMatch(jdText, signals);
  }, [jdText, signals]);

  return (
    <Card className="p-5 space-y-3 border-l-[5px] border-l-[var(--lavender)] bg-gradient-to-br from-[var(--surface)] to-[var(--lavender)]/14 shadow-[var(--sh-sm)] print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Label className="flex items-center gap-1.5">
            <Target className="h-3.5 w-3.5 text-[var(--accent)]" />
            ATS Job Description Proof Matcher
          </Label>
          <p className="text-xs text-[var(--ink-2)] mt-0.5">
            Paste any job post below to check how well your completed projects, coding exams, and mock interviews match what recruiters want.
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant={expanded ? "default" : "primary"}
          onClick={() => setExpanded((v) => !v)}
        >
          <Sparkles className="h-3.5 w-3.5" />
          {expanded ? "Hide JD Matcher" : "Check Fit vs Job Description"}
        </Button>
      </div>

      {expanded && (
        <div className="space-y-3 pt-2 border-t border-[var(--line-soft)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[var(--ink-2)]">
              Paste a campus or software engineering Job Description below:
            </span>
            <Button
              type="button"
              size="sm"
              onClick={() => setJdText(SAMPLE_MNC_JD)}
              className="!h-7 text-[11px]"
            >
              Load Sample SDE JD
            </Button>
          </div>
          <textarea
            rows={3}
            value={jdText}
            onChange={(e) => setJdText(e.target.value)}
            placeholder="Paste requirements (e.g., REST APIs, SQL indexes, React TypeScript, Git PRs, DSA, OWASP security)..."
            aria-label="Job Description text"
            className="w-full rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--field)] p-2.5 text-xs"
          />

          {report && (
            <div className="space-y-3">
              <Card
                variant="accent"
                accentColor={report.matchPct >= 75 ? "acid" : report.matchPct >= 45 ? "yellow" : "coral"}
                className="p-3.5 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-extrabold text-sm">
                    Verified Proof Match: {report.matchPct}% ({report.matchedCount}/{report.detectedKeywords} JD Requirements)
                  </span>
                  <Mark color="surface">Deterministic Proof Check</Mark>
                </div>
                <p className="text-xs text-[var(--ink)] font-medium">
                  {report.tailoredPitch}
                </p>
              </Card>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {report.items.map((item) => (
                  <div
                    key={item.skill}
                    className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-2.5 flex items-start justify-between gap-2 text-xs"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-extrabold flex items-center gap-1.5">
                        {item.status === "matched" ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-[var(--success)] shrink-0" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 text-[var(--danger)] shrink-0" />
                        )}
                        <span className="truncate">{item.skill}</span>
                      </p>
                      <p className="text-[11px] text-[var(--ink-2)]">
                        {item.status === "matched"
                          ? item.evidence
                          : "Complete projects or coding exams in this skill to verify it on your profile."}
                      </p>
                    </div>
                    {item.status === "gap" && (
                      <Link
                        href={item.recommendedHref}
                        className="btn press btn-primary !h-7 !px-2 text-[10px] shrink-0"
                      >
                        Close Gap →
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
