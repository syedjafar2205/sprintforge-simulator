"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Globe,
  Lock,
  Pin,
  PinOff,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  TriangleAlert,
  Volume2,
} from "lucide-react";
import {
  buildSafeLessonPath,
  getTrackDisplayName,
  matchPromptByQuestionText,
} from "../../domain/camera-prompts";
import {
  HR_FOCUS_TOPICS,
  INTERVIEW_DIFFICULTY_OPTIONS,
  INTERVIEW_PERSONAS,
  TECH_FOCUS_TOPICS,
  type CameraVisibility,
  type FixItCard,
  type IdeaCardRecord,
  type ImprovementStep,
  type InterviewTurnRecord,
  type VideoSubmissionRecord,
} from "../../domain/camera-types";
import { Button, Card, Label } from "../roleloop/ui";
import { IdeaCardEditor } from "./IdeaCardEditor";

function formatSec(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, "0")}`;
}

export function getFocusTopicLabel(id: string): string {
  return (
    TECH_FOCUS_TOPICS.find((t) => t.id === id)?.label ??
    HR_FOCUS_TOPICS.find((t) => t.id === id)?.label ??
    id.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
  );
}

export function getDifficultyLabel(diff?: string): string {
  if (!diff) return "Beginner Fresher";
  return (
    INTERVIEW_DIFFICULTY_OPTIONS.find((d) => d.id === diff)?.label ??
    diff.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
  );
}

function getScoreTone(score: number): string {
  if (score >= 75) return "text-emerald-700 dark:text-emerald-300";
  if (score >= 50) return "text-amber-700 dark:text-amber-300";
  return "text-[var(--accent)]";
}

function repairLegacyFixItCard(card: FixItCard): FixItCard {
  const isIntro =
    card.turnNumber === 1 &&
    /(introduce yourself|tell me about yourself)/i.test(card.questionText || "");
  if (isIntro) {
    const hasWrongConcept = /try,\s*catch|finally|always runs|structure your 30-second/i.test(
      `${card.whatWasMissing} ${card.modelAnswer30s}`
    );
    if (hasWrongConcept) {
      return {
        ...card,
        whatWasMissing:
          "In a strong Self Intro, include your name, college year/branch, 1–2 main skills, and one project or learning goal.",
        modelAnswer30s:
          "Hi, I am [Your Name], a final-year [Branch] student focused on [Java / SQL / React]. Recently I built [Project Name], where I solved [simple problem]. I am excited to start my career as a fresher software engineer.",
        linkedTrackId: "sdlc_adlc",
        linkedLessonSlug: "sdlc-roles",
        linkedLessonPath: buildSafeLessonPath("sdlc_adlc", "sdlc-roles"),
        linkedLessonLabel: getTrackDisplayName("sdlc_adlc"),
      };
    }
  }
  if (/structure your 30-second answer around the core problem first/i.test(card.modelAnswer30s || "")) {
    const matched = matchPromptByQuestionText(card.questionText);
    if (matched?.modelAnswer30s) {
      return {
        ...card,
        modelAnswer30s: matched.modelAnswer30s,
        linkedTrackId: matched.linkedTrackId,
        linkedLessonSlug: matched.linkedLessonSlug,
        linkedLessonPath: buildSafeLessonPath(matched.linkedTrackId, matched.linkedLessonSlug),
        linkedLessonLabel: getTrackDisplayName(matched.linkedTrackId),
      };
    }
  }
  return card;
}

function deriveFallbackInsights(
  submission: VideoSubmissionRecord,
  turns: InterviewTurnRecord[]
): {
  strengths: string[];
  missingAreas: string[];
  improvementPlan: ImprovementStep[];
} {
  const rubric = submission.rubricJson;
  const fixTurnSet = new Set(submission.fixItCards.map((c) => c.turnNumber));

  const strengths =
    rubric?.strengths && rubric.strengths.length > 0
      ? rubric.strengths
      : (() => {
          const out: string[] = [];
          for (const t of turns) {
            if (t.answerText?.trim() && (!fixTurnSet.has(t.turnNumber) || (t.evaluation?.scoreEstimate ?? 0) >= 68)) {
              out.push(
                `Turn ${t.turnNumber}: ${
                  t.evaluation?.strengthNote || "You answered clearly with good confidence."
                }`
              );
            }
          }
          if (out.length === 0) {
            out.push(
              turns.some((t) => t.answerText?.trim())
                ? "You stayed calm and attempted the interview under live timer pressure."
                : "Round completed — next time speak into your mic (or type in the backup box) so we can highlight your strongest answers."
            );
          }
          return out.slice(0, 5);
        })();

  const missingAreas =
    rubric?.missingAreas && rubric.missingAreas.length > 0
      ? rubric.missingAreas
      : (() => {
          const out: string[] = [];
          for (const fc of submission.fixItCards) {
            const isBlank = /no spoken answer/i.test(fc.whatYouSaid);
            out.push(
              isBlank
                ? `Turn ${fc.turnNumber}: No spoken answer captured for this question.`
                : `Turn ${fc.turnNumber}: ${fc.whatWasMissing.slice(0, 120)}`
            );
          }
          if (out.length === 0) {
            out.push("No major concept gaps detected — keep adding short real-world examples.");
          }
          return out.slice(0, 5);
        })();

  const improvementPlan: ImprovementStep[] =
    rubric?.improvementPlan && rubric.improvementPlan.length > 0
      ? rubric.improvementPlan
      : (() => {
          const seen = new Set<string>();
          const steps: ImprovementStep[] = [];
          for (const fc of submission.fixItCards) {
            if (seen.has(fc.linkedTrackId)) continue;
            seen.add(fc.linkedTrackId);
            steps.push({
              title: `Review ${fc.linkedLessonLabel}`,
              action: `Study the model answer on Turn ${fc.turnNumber}, then practice explaining it aloud in under 30 seconds.`,
              lessonPath: fc.linkedLessonPath,
              lessonLabel: `Open ${fc.linkedLessonLabel}`,
            });
            if (steps.length >= 4) break;
          }
          if (steps.length === 0 && rubric?.coachingTips?.length) {
            for (const tip of rubric.coachingTips.slice(0, 3)) {
              steps.push({ title: "Practice Habit", action: tip });
            }
          }
          return steps;
        })();

  return { strengths, missingAreas, improvementPlan };
}

export function CameraReplayScorecard({
  submission,
  sessionNumber,
  turns,
  playbackUrl,
  localPreviewUrl,
  initialIdeaCard,
  isOwner = true,
  expanded = false,
  onUpdated,
  onDeleted,
  onRetryQuestion,
}: {
  submission: VideoSubmissionRecord;
  sessionNumber?: number | null;
  turns: InterviewTurnRecord[];
  playbackUrl: string | null;
  localPreviewUrl?: string | null;
  initialIdeaCard?: IdeaCardRecord | null;
  isOwner?: boolean;
  expanded?: boolean;
  onUpdated?: (updated: VideoSubmissionRecord) => void;
  onDeleted?: (deletedId: string) => void;
  onRetryQuestion?: (card: FixItCard) => void;
}) {
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playingModelTurn, setPlayingModelTurn] = useState<number | null>(null);
  const [transcriptOpen, setTranscriptOpen] = useState(expanded);

  const src = localPreviewUrl || playbackUrl;
  const isVideo =
    submission.confidenceLevel === "camera_verified" && !submission.mimeType.startsWith("audio/");
  const persona = INTERVIEW_PERSONAS[submission.personaId];
  const rubric = submission.rubricJson;

  const repairedFixItCards = useMemo(
    () => submission.fixItCards.map(repairLegacyFixItCard),
    [submission.fixItCards]
  );

  const insights = useMemo(
    () =>
      deriveFallbackInsights(
        { ...submission, fixItCards: repairedFixItCards },
        turns
      ),
    [submission, repairedFixItCards, turns]
  );

  const fixByTurn = useMemo(() => {
    const map = new Map<number, FixItCard>();
    for (const c of repairedFixItCards) map.set(c.turnNumber, c);
    return map;
  }, [repairedFixItCards]);

  function jumpToSec(sec: number) {
    const el = mediaRef.current;
    if (!el) return;
    el.currentTime = Math.max(0, sec);
    void el.play().catch(() => null);
  }

  function playModelAnswer(card: FixItCard) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    if (playingModelTurn === card.turnNumber) {
      setPlayingModelTurn(null);
      return;
    }
    const utter = new SpeechSynthesisUtterance(card.modelAnswer30s);
    const voices = window.speechSynthesis.getVoices();
    const clearVoice =
      voices.find((v) => v.lang === "en-IN" && /natural|google|microsoft/i.test(v.name)) ||
      voices.find((v) => v.lang === "en-IN") ||
      voices.find((v) => v.lang.startsWith("en")) ||
      null;
    if (clearVoice) {
      utter.voice = clearVoice;
      utter.lang = clearVoice.lang;
    } else {
      utter.lang = "en-IN";
    }
    utter.rate = 0.88;
    utter.onend = () => setPlayingModelTurn(null);
    utter.onerror = () => setPlayingModelTurn(null);
    setPlayingModelTurn(card.turnNumber);
    window.speechSynthesis.speak(utter);
  }

  async function patchSubmission(payload: {
    visibility?: CameraVisibility;
    consentConfirmed?: boolean;
    isPinned?: boolean;
  }) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/camera/${encodeURIComponent(submission.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        submission?: VideoSubmissionRecord;
        error?: string;
      };
      if (!res.ok || !json.submission) {
        setError(json.error ?? "Could not update recording.");
        return;
      }
      onUpdated?.(json.submission);
    } catch {
      setError("Network error updating recording.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (
      !window.confirm(
        "Delete this recording permanently? It will be removed from storage and your portfolio immediately."
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/camera/${encodeURIComponent(submission.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        setError(j.error ?? "Could not delete recording.");
        return;
      }
      onDeleted?.(submission.id);
    } catch {
      setError("Network error deleting recording.");
    } finally {
      setBusy(false);
    }
  }

  const visBadge =
    submission.visibility === "public"
      ? {
          label: "Public",
          icon: Globe,
          cls: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
        }
      : submission.visibility === "recruiter"
        ? {
            label: "Recruiter Only",
            icon: Building2,
            cls: "bg-[var(--accent)]/10 text-[var(--accent)] border-[var(--accent)]/30",
          }
        : {
            label: "Private",
            icon: Lock,
            cls: "bg-[var(--paper-2)] text-[var(--ink-2)] border-[var(--line-mid)]",
          };
  const VisIcon = visBadge.icon;

  return (
    <div className="space-y-4">
      {/* 1. Executive Header + Media Replay + 5-Axis Rubric */}
      <Card className="p-4 sm:p-6 bg-[var(--surface)] border border-[var(--line-mid)] space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[var(--line-soft)]">
          <div className="flex items-start gap-3 min-w-0">
            <img
              src={`${persona.portraitDir}/closed.png?v3`}
              alt={persona.name}
              className="h-12 w-12 rounded-full border border-[var(--line-mid)] shrink-0 object-cover"
            />
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                {sessionNumber && (
                  <span className="inline-flex items-center rounded-full border border-[var(--ink)] bg-[var(--yellow)] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#16182e]">
                    Session {sessionNumber}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 rounded-full border border-[var(--ink)] bg-[var(--paper-2)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--ink)]">
                  {submission.confidenceLevel === "camera_verified"
                    ? "Verified One-Take"
                    : "Audio Practice (7-day auto-delete)"}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${visBadge.cls}`}
                >
                  <VisIcon className="h-3 w-3" />
                  {visBadge.label}
                </span>
                {submission.difficulty && (
                  <span className="inline-flex items-center rounded-full border border-[var(--line-mid)] bg-[var(--paper-2)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-2)]">
                    {getDifficultyLabel(submission.difficulty)}
                  </span>
                )}
                {submission.isPinned && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)]/12 border border-[var(--accent)]/30 px-2 py-0.5 text-[11px] font-bold text-[var(--accent)]">
                    <Pin className="h-3 w-3" /> Pinned
                  </span>
                )}
              </div>
              <h2 className="headline text-lg sm:text-xl text-[var(--ink)] break-words">
                {submission.targetRole
                  ? `${submission.targetRole} · ${persona.name}`
                  : `${persona.name} (${persona.role}) · ${getFocusTopicLabel(submission.domain)}`}
              </h2>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-[var(--ink-3)]">
                <span>{formatSec(submission.durationSeconds)}</span>
                <span>·</span>
                <span>{turns.length} questions</span>
                <span>·</span>
                <span>
                  {new Date(submission.createdAt).toLocaleDateString(undefined, {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
                {submission.focusTopics && submission.focusTopics.length > 0 && (
                  <>
                    <span>·</span>
                    <span className="text-[var(--ink-2)] font-medium">
                      {submission.focusTopics.map(getFocusTopicLabel).join(", ")}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {rubric && (
            <div className="rounded-2xl border border-[var(--line-mid)] bg-[var(--paper-2)] px-4 py-2.5 text-center shrink-0">
              <div
                className={`font-mono text-3xl font-extrabold tabular-nums leading-none ${getScoreTone(rubric.overall)}`}
              >
                {rubric.overall}
                <span className="text-xs font-semibold text-[var(--ink-3)]">/100</span>
              </div>
              <p className="text-[11px] font-semibold text-[var(--ink-3)] mt-1">Overall Score</p>
              {rubric.hireSignal && (
                <p className="mt-1 inline-flex items-center rounded-full border border-[var(--ink)]/20 bg-[var(--yellow)]/60 px-2 py-0.5 text-[10px] font-bold text-[#16182e]">
                  {rubric.hireSignal}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Media + 5-Axis Rubric */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-6 space-y-2.5">
            {src ? (
              isVideo ? (
                <video
                  ref={(el) => {
                    mediaRef.current = el;
                  }}
                  src={src}
                  controls
                  playsInline
                  preload="metadata"
                  className="w-full aspect-video rounded-xl border border-[var(--line-mid)] bg-[#0f1020]"
                />
              ) : (
                <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] p-4 space-y-2">
                  <p className="text-xs font-semibold text-[var(--ink-2)]">Audio-Only Replay</p>
                  <audio
                    ref={(el) => {
                      mediaRef.current = el;
                    }}
                    src={src}
                    controls
                    preload="metadata"
                    className="w-full"
                  />
                </div>
              )
            ) : (
              <div className="rounded-xl border border-dashed border-[var(--line-mid)] bg-[var(--paper-2)] p-5 text-center space-y-1">
                <p className="text-xs font-bold text-[var(--ink)]">Transcript &amp; Report Saved</p>
                <p className="text-[11px] text-[var(--ink-3)]">
                  Cloud video replay activates when R2 storage is connected on live.
                </p>
              </div>
            )}

            {turns.length > 0 && src && (
              <div className="flex flex-wrap gap-1.5">
                {turns.map((t) => (
                  <button
                    key={t.turnNumber}
                    type="button"
                    onClick={() => jumpToSec(t.timestampSec)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[var(--accent)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--ink)] cursor-pointer transition-colors"
                  >
                    Turn {t.turnNumber}
                    <span className="font-mono text-[10.5px] text-[var(--ink-3)]">
                      {formatSec(t.timestampSec)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {rubric && (
            <div className="lg:col-span-6 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {[
                  { label: "Clarity", value: rubric.clarity },
                  { label: "Structure", value: rubric.structure },
                  { label: "Tech Depth", value: rubric.techDepth },
                  { label: "Originality", value: rubric.originality },
                  { label: "Composure", value: rubric.composure },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)]/70 p-2.5"
                  >
                    <p className="text-[11px] font-medium text-[var(--ink-3)]">{m.label}</p>
                    <p className="font-mono text-lg font-bold text-[var(--ink)] tabular-nums">
                      {m.value}
                    </p>
                    <div className="h-1.5 w-full rounded-full bg-[var(--surface-2)] mt-1 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-300"
                        style={{ width: `${m.value}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-xs sm:text-[13px] text-[var(--ink-2)] leading-relaxed">
                {rubric.summary}
              </p>
              {rubric.contradictions && rubric.contradictions.length > 0 && (
                <div className="rounded-xl border border-amber-500/35 bg-amber-500/[0.08] p-2.5 text-[11.5px] text-[var(--ink)] space-y-1">
                  <p className="font-bold text-amber-800 dark:text-amber-200">
                    Bar-Raiser Consistency Notes
                  </p>
                  <ul className="list-disc pl-4 space-y-0.5 text-[var(--ink-2)]">
                    {rubric.contradictions.map((c, idx) => (
                      <li key={idx}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}
              <p className="inline-flex items-start gap-1.5 text-[11px] text-[var(--ink-3)] leading-snug">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600 mt-0.5" />
                {rubric.fairnessNote}
              </p>
            </div>
          )}
        </div>
      </Card>

      {/* 2. Three-Column Executive Report: Where Good | What's Missing | How to Improve */}
      {isOwner && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
          {/* Strengths */}
          <Card className="p-4 sm:p-5 bg-emerald-500/[0.06] border border-emerald-600/25 space-y-3 min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white shrink-0">
                <CheckCircle2 className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-[var(--ink)]">Where You Are Good</h3>
                <p className="text-[11px] text-[var(--ink-3)]">Strong habits &amp; answers</p>
              </div>
            </div>
            <ul className="space-y-2 text-xs text-[var(--ink-2)] leading-relaxed">
              {insights.strengths.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2 min-w-0">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-emerald-600 shrink-0" />
                  <span className="break-words">{item}</span>
                </li>
              ))}
            </ul>
          </Card>

          {/* Missing Areas */}
          <Card className="p-4 sm:p-5 bg-amber-500/[0.08] border border-amber-600/30 space-y-3 min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500 text-[#16182e] shrink-0">
                <TriangleAlert className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-[var(--ink)]">What You Are Missing</h3>
                <p className="text-[11px] text-[var(--ink-3)]">Gaps &amp; mistakes to fix</p>
              </div>
            </div>
            <ul className="space-y-2 text-xs text-[var(--ink-2)] leading-relaxed">
              {insights.missingAreas.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2 min-w-0">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-amber-500 shrink-0" />
                  <span className="break-words">{item}</span>
                </li>
              ))}
            </ul>
          </Card>

          {/* Improvement Plan */}
          <Card className="p-4 sm:p-5 bg-[var(--accent)]/[0.06] border border-[var(--accent)]/25 space-y-3 min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--accent)] text-white shrink-0">
                <Compass className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-[var(--ink)]">How You Can Improve</h3>
                <p className="text-[11px] text-[var(--ink-3)]">Next study steps</p>
              </div>
            </div>
            <div className="space-y-2.5">
              {insights.improvementPlan.map((step, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] p-2.5 space-y-1 min-w-0"
                >
                  <p className="text-xs font-bold text-[var(--ink)] break-words">
                    {idx + 1}. {step.title}
                  </p>
                  <p className="text-[11.5px] text-[var(--ink-2)] leading-relaxed break-words">
                    {step.action}
                  </p>
                  {step.lessonPath && step.lessonLabel && (
                    <Link
                      href={step.lessonPath}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--accent)] hover:underline pt-0.5"
                    >
                      {step.lessonLabel}
                      <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  )}
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* 3. Question-by-Question Review & Correct Answers */}
      {isOwner && (turns.length > 0 || repairedFixItCards.length > 0) && (
        <Card className="p-4 sm:p-6 bg-[var(--surface)] border border-[var(--line-mid)] space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <Label className="!text-[11px]">Question-by-Question Review &amp; Correct Answers</Label>
              <p className="text-xs text-[var(--ink-3)] mt-0.5">
                Compare what you said with a crisp 30-second model answer and jump straight to the matching visual lesson.
              </p>
            </div>
            {repairedFixItCards.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--yellow)]/60 border border-[var(--ink)]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#16182e]">
                <Sparkles className="h-3 w-3" />
                {repairedFixItCards.length} Fix-It{" "}
                {repairedFixItCards.length === 1 ? "card" : "cards"}
              </span>
            )}
          </div>

          <div className="space-y-3">
            {(turns.length > 0 ? turns : repairedFixItCards.map((c) => ({
              id: `fc-${c.turnNumber}`,
              submissionId: submission.id,
              nonceId: "",
              turnNumber: c.turnNumber,
              questionText: c.questionText,
              answerText: c.whatYouSaid,
              evaluation: null,
              durationSec: 0,
              timestampSec: 0,
              createdAt: submission.createdAt,
            }))).map((t) => {
              const card = fixByTurn.get(t.turnNumber);
              if (card) {
                return (
                  <div
                    key={t.turnNumber}
                    className="rounded-xl border border-[var(--line-mid)] bg-[var(--yellow)]/18 dark:bg-[var(--yellow)]/10 p-3.5 sm:p-4 space-y-2.5 overflow-hidden min-w-0"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="text-xs sm:text-[13px] font-bold text-[var(--ink)] break-words flex-1 min-w-0">
                        Turn {card.turnNumber} · {card.questionText}
                      </p>
                      {t.evaluation && (
                        <span className="font-mono text-[11px] font-bold rounded-full border border-[var(--line-mid)] bg-[var(--surface)] px-2 py-0.5 text-[var(--ink)] shrink-0">
                          {t.evaluation.scoreEstimate}/100
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs min-w-0">
                      <div className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface)] p-2.5 space-y-1 min-w-0">
                        <p className="font-bold text-[var(--ink-3)] text-[11px]">What you said</p>
                        <p className="text-[var(--ink-2)] leading-relaxed break-words">
                          {card.whatYouSaid}
                        </p>
                      </div>
                      <div className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface)] p-2.5 space-y-1 min-w-0">
                        <p className="font-bold text-[var(--warning)] text-[11px]">
                          What was wrong / missing
                        </p>
                        <p className="text-[var(--ink-2)] leading-relaxed break-words">
                          {card.whatWasMissing}
                        </p>
                      </div>
                    </div>

                    {expanded && t.evaluation?.interviewerThought && (
                      <p className="text-[11px] italic text-[var(--ink-3)] px-0.5 break-words">
                        Why {persona.name} probed this: {t.evaluation.interviewerThought}
                      </p>
                    )}

                    <div className="rounded-lg border border-emerald-600/25 bg-emerald-500/[0.08] p-2.5 sm:p-3 space-y-1 min-w-0">
                      <p className="font-bold text-emerald-700 dark:text-emerald-300 text-[11px]">
                        Correct Answer (Easy 30-Second Version)
                      </p>
                      <p className="text-xs text-[var(--ink)] leading-relaxed break-words">
                        {card.modelAnswer30s}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => playModelAnswer(card)}
                        className="!h-8 text-xs"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        {playingModelTurn === card.turnNumber ? "Stop Audio" : "Play Answer Out Loud"}
                      </Button>
                      <Link
                        href={card.linkedLessonPath}
                        className="btn press !h-8 text-xs inline-flex items-center gap-1 no-underline"
                      >
                        Open {card.linkedLessonLabel}
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                      {onRetryQuestion && (
                        <Button
                          type="button"
                          size="sm"
                          variant="primary"
                          onClick={() => onRetryQuestion(card)}
                          className="!h-8 text-xs"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Retry This Question
                        </Button>
                      )}
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={t.turnNumber}
                  className="rounded-xl border border-emerald-600/25 bg-emerald-500/[0.06] p-3.5 space-y-1.5 min-w-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs sm:text-[13px] font-bold text-[var(--ink)] flex items-center gap-1.5 min-w-0 break-words">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      Turn {t.turnNumber} · {t.questionText}
                    </p>
                    {t.evaluation && (
                      <span className="font-mono text-[11px] font-bold rounded-full bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 shrink-0">
                        {t.evaluation.scoreEstimate}/100
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--ink-2)] leading-relaxed break-words pl-5">
                    {t.answerText?.trim() || "(Answered)"}
                  </p>
                  {t.evaluation?.strengthNote && (
                    <p className="text-[11.5px] font-semibold text-emerald-700 dark:text-emerald-300 pl-5">
                      {t.evaluation.strengthNote}
                    </p>
                  )}
                  {expanded && t.evaluation?.interviewerThought && (
                    <p className="text-[11px] italic text-[var(--ink-3)] pl-5 break-words">
                      Why {persona.name} probed this: {t.evaluation.interviewerThought}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* 4. Collapsible Full Transcript */}
      {turns.length > 0 && (
        <Card className="p-4 sm:p-5 bg-[var(--surface)] border border-[var(--line-mid)]">
          <button
            type="button"
            onClick={() => setTranscriptOpen((o) => !o)}
            className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
          >
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--ink-3)]">
              Full Turn-by-Turn Transcript ({turns.length})
            </span>
            {transcriptOpen ? (
              <ChevronUp className="h-4 w-4 text-[var(--ink-3)]" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[var(--ink-3)]" />
            )}
          </button>
          {transcriptOpen && (
            <div className="space-y-2 mt-3 pt-3 border-t border-[var(--line-soft)]">
              {turns.map((t) => (
                <div
                  key={t.turnNumber}
                  className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)]/50 p-3 space-y-1"
                >
                  <p className="text-xs font-bold text-[var(--ink)] break-words">
                    Turn {t.turnNumber}: {t.questionText}
                  </p>
                  <p className="text-xs text-[var(--ink-2)] leading-relaxed break-words">
                    {t.answerText?.trim() || "(No spoken answer captured)"}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* 5. Owner Idea Card & Privacy, Pin & Delete Controls */}
      {isOwner && expanded && (
        <IdeaCardEditor
          submissionId={submission.id}
          initialIdeaCard={initialIdeaCard}
        />
      )}

      {isOwner && (
        <Card className="p-4 sm:p-5 bg-[var(--surface)] border border-[var(--line-mid)] space-y-3">
          {error && (
            <p role="alert" className="text-xs font-bold text-[var(--danger)]">
              {error}
            </p>
          )}
          <label className="flex items-start gap-2 text-[11.5px] font-medium text-[var(--ink-2)] cursor-pointer">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
            />
            <span>
              I consent to sharing this recording when I switch visibility to Recruiter Only or Public.
            </span>
          </label>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(["private", "recruiter", "public"] as const).map((v) => {
                const active = submission.visibility === v;
                const needsConsent =
                  v !== "private" && !consentChecked && submission.visibility !== v;
                return (
                  <Button
                    key={v}
                    type="button"
                    size="sm"
                    disabled={busy || active || needsConsent}
                    variant={active ? "primary" : "default"}
                    onClick={() =>
                      void patchSubmission({
                        visibility: v,
                        consentConfirmed: v === "private" ? undefined : true,
                      })
                    }
                    className="!h-8 text-xs capitalize"
                  >
                    {active && <CheckCircle2 className="h-3 w-3" />}
                    {v === "recruiter" ? "Recruiter Only" : v}
                  </Button>
                );
              })}
              <Button
                type="button"
                size="sm"
                disabled={busy}
                onClick={() => void patchSubmission({ isPinned: !submission.isPinned })}
                className="!h-8 text-xs"
              >
                {submission.isPinned ? (
                  <>
                    <PinOff className="h-3.5 w-3.5" /> Unpin
                  </>
                ) : (
                  <>
                    <Pin className="h-3.5 w-3.5" /> Pin to Portfolio
                  </>
                )}
              </Button>
            </div>

            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() => void handleDelete()}
              className="!h-8 text-xs !text-[var(--danger)] hover:!border-[var(--danger)]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Permanently
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
