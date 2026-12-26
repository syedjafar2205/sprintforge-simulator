"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, FileText, Sparkles, Upload } from "lucide-react";
import {
  analyzeResumeSkillsClientSide,
  type ResumeMatchResult,
} from "../../domain/resume-skill-matcher";
import { Button, Card, Label } from "../roleloop/ui";

const SAMPLE_FRESHER_RESUME = `Final-year B.Tech CSE student.
Skills: Python, SQL, HTML, CSS, Git.
Projects: Built a college library tracker with MySQL and basic Python scripts.
Looking for entry-level Software Engineer / Graduate Engineer Trainee roles.`;

export function ResumeSkillMatcher() {
  const [resumeText, setResumeText] = useState("");
  const [result, setResult] = useState<ResumeMatchResult | null>(null);

  function handleAnalyze(inputText?: string) {
    const text = typeof inputText === "string" ? inputText : resumeText;
    if (!text.trim()) return;
    setResult(analyzeResumeSkillsClientSide(text));
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      if (content.trim()) {
        setResumeText(content.slice(0, 8000));
        setResult(analyzeResumeSkillsClientSide(content));
      }
    };
    reader.readAsText(file);
  }

  return (
    <Card
      id="resume-matcher"
      className="p-4 sm:p-5 bg-[var(--surface)] space-y-4 shadow-[var(--sh-sm)]"
    >
      <div className="space-y-1">
        <Label className="!text-[10px] inline-flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
          Free Client-Side Skill Matcher
        </Label>
        <h2 className="headline text-lg sm:text-xl text-[var(--ink)]">
          Recommendations built around your experience
        </h2>
        <p className="text-xs text-[var(--ink-2)] max-w-2xl leading-relaxed">
          Paste your resume summary or upload a `.txt`/`.md` resume (runs 100% locally in your browser — ₹0 cost, never uploaded) to map your current skills and get your exact next courses, projects &amp; coding tracks.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-6 space-y-2.5">
          <textarea
            rows={4}
            value={resumeText}
            onChange={(e) => setResumeText(e.target.value)}
            placeholder="Paste your skills, projects, or resume text here (e.g. Java, SQL, React, final-year project)..."
            aria-label="Paste your resume text"
            className="w-full rounded-[10px] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="primary"
              disabled={!resumeText.trim()}
              onClick={() => handleAnalyze()}
            >
              Get Recommendations
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
            <label className="btn press min-h-[40px] sm:min-h-0 sm:!h-8 text-xs cursor-pointer inline-flex items-center gap-1.5">
              <Upload className="h-3.5 w-3.5" />
              Upload .txt/.md
              <input
                type="file"
                accept=".txt,.md,text/plain"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                setResumeText(SAMPLE_FRESHER_RESUME);
                handleAnalyze(SAMPLE_FRESHER_RESUME);
              }}
              className="inline-flex items-center min-h-[40px] sm:h-8 text-xs font-bold text-[var(--accent)] hover:underline cursor-pointer px-1"
            >
              Try Sample Resume
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-[10px] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3.5 space-y-3">
          {!result ? (
            <div className="py-4 text-center space-y-1.5">
              <FileText className="h-6 w-6 text-[var(--ink-3)] mx-auto" />
              <p className="text-xs font-extrabold text-[var(--ink)]">
                3-Step Instant Mapping
              </p>
              <p className="text-[11px] text-[var(--ink-2)]">
                Paste resume → We map your skills → Get tailored RoleLoop recommendations
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[var(--ink)]">
                  Skill Coverage: {result.readinessPct}% ({result.detectedSkills.length}/8 Core Fresher Skills)
                </span>
              </div>

              {result.detectedSkills.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {result.detectedSkills.map((sk) => (
                    <span
                      key={sk}
                      className="inline-flex items-center gap-1 rounded-full border border-[#12804a]/40 bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-bold text-[#12804a] dark:text-[#6ee7b7]"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      {sk}
                    </span>
                  ))}
                </div>
              )}

              <div className="space-y-1.5">
                <p className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)]">
                  Recommended Next Steps For You
                </p>
                {result.recommendations.map((rec) => (
                  <Link
                    key={rec.skill}
                    href={rec.href}
                    className="flex items-center justify-between gap-2 rounded-[8px] border border-[var(--line-soft)] bg-[var(--surface)] hover:border-[var(--accent)] px-3 py-2 no-underline transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[var(--ink)] truncate">
                        {rec.detected ? `Level Up ${rec.skill}: ` : `Add Missing Skill (${rec.skill}): `}
                        {rec.actionTitle}
                      </p>
                      <p className="text-[11px] text-[var(--ink-2)] truncate">
                        {rec.actionSubtitle}
                      </p>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
