"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CheckCircle2,
  Lock,
  Pin,
  PinOff,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Volume2,
  Globe,
  Building2,
} from "lucide-react";
import {
  INTERVIEW_PERSONAS,
  type CameraVisibility,
  type FixItCard,
  type InterviewTurnRecord,
  type VideoSubmissionRecord,
} from "../../domain/camera-types";
import { Button, Card, Label } from "../roleloop/ui";

function formatSec(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, "0")}`;
}

export function CameraReplayScorecard({
  submission,
  turns,
  playbackUrl,
  localPreviewUrl,
  isOwner = true,
  onUpdated,
  onDeleted,
  onRetryQuestion,
}: {
  submission: VideoSubmissionRecord;
  turns: InterviewTurnRecord[];
  playbackUrl: string | null;
  localPreviewUrl?: string | null;
  isOwner?: boolean;
  onUpdated?: (updated: VideoSubmissionRecord) => void;
  onDeleted?: (deletedId: string) => void;
  onRetryQuestion?: (card: FixItCard) => void;
}) {
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playingModelTurn, setPlayingModelTurn] = useState<number | null>(null);

  const src = localPreviewUrl || playbackUrl;
  const isVideo = submission.confidenceLevel === "camera_verified" && !submission.mimeType.startsWith("audio/");
  const persona = INTERVIEW_PERSONAS[submission.personaId];
  const rubric = submission.rubricJson;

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
    utter.lang = "en-IN";
    utter.rate = 0.96;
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
    if (!window.confirm("Delete this recording permanently? It will be removed from storage and your portfolio immediately.")) {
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
      ? { label: "Public", icon: Globe, cls: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30" }
      : submission.visibility === "recruiter"
        ? { label: "Recruiter Only", icon: Building2, cls: "bg-[var(--accent)]/10 text-[var(--accent)] border-[var(--accent)]/30" }
        : { label: "Private", icon: Lock, cls: "bg-[var(--paper-2)] text-[var(--ink-2)] border-[var(--line-mid)]" };
  const VisIcon = visBadge.icon;

  return (
    <Card className="p-4 sm:p-5 bg-[var(--surface)] border border-[var(--line-mid)] space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[var(--line-soft)]">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--ink)] bg-[var(--yellow)] px-2.5 py-0.5 text-[11px] font-bold text-[#16182e]">
              {submission.confidenceLevel === "camera_verified" ? "Verified One-Take" : "Audio Practice (7-day auto-delete)"}
            </span>
            <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${visBadge.cls}`}>
              <VisIcon className="h-3 w-3" />
              {visBadge.label}
            </span>
            {submission.isPinned && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)]/12 border border-[var(--accent)]/30 px-2 py-0.5 text-[11px] font-bold text-[var(--accent)]">
                <Pin className="h-3 w-3" /> Pinned to Portfolio
              </span>
            )}
          </div>
          <h3 className="headline text-base text-[var(--ink)]">
            {persona.name} ({persona.role}) · {submission.domain.toUpperCase()}
          </h3>
          <p className="text-[11px] text-[var(--ink-3)]">
            {formatSec(submission.durationSeconds)} · {turns.length} turns · {new Date(submission.createdAt).toLocaleDateString()}
          </p>
        </div>

        {rubric && (
          <div className="text-right shrink-0">
            <div className="font-mono text-2xl font-extrabold text-[var(--accent)] tabular-nums">
              {rubric.overall}
              <span className="text-xs font-semibold text-[var(--ink-3)]">/100</span>
            </div>
            <p className="text-[11px] font-semibold text-[var(--ink-3)]">Overall Score</p>
          </div>
        )}
      </div>

      {/* Media Replay + Click-to-Jump Turn Buttons */}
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
              <p className="text-xs font-bold text-[var(--ink)]">Transcript & Scorecard Saved</p>
              <p className="text-[11px] text-[var(--ink-3)]">
                Add Cloudflare R2 keys to store and replay full video streams across devices.
              </p>
            </div>
          )}

          {/* Click-to-Jump Turn buttons */}
          {turns.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {turns.map((t) => (
                <button
                  key={t.turnNumber}
                  type="button"
                  onClick={() => jumpToSec(t.timestampSec)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[var(--accent)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink)] cursor-pointer transition-colors"
                >
                  Jump to Turn {t.turnNumber}
                  <span className="font-mono text-[11px] text-[var(--ink-3)]">
                    {formatSec(t.timestampSec)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 5-Axis Rubric */}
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
            <p className="text-xs text-[var(--ink-2)] leading-relaxed">{rubric.summary}</p>
            <p className="inline-flex items-start gap-1.5 text-[11px] text-[var(--ink-3)] leading-snug">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600 mt-0.5" />
              {rubric.fairnessNote}
            </p>
          </div>
        )}
      </div>

      {/* Turn-by-turn Transcript */}
      {turns.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-[var(--line-soft)]">
          <Label className="!text-[11px]">Turn-by-Turn Transcript</Label>
          <div className="space-y-2">
            {turns.map((t) => (
              <div
                key={t.turnNumber}
                className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)]/50 p-3 space-y-1"
              >
                <p className="text-xs font-bold text-[var(--ink)]">
                  Turn {t.turnNumber}: {t.questionText}
                </p>
                <p className="text-xs text-[var(--ink-2)] leading-relaxed">
                  {t.answerText?.trim() || "(No spoken answer captured)"}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Owner-only Fix-It Cards */}
      {isOwner && submission.fixItCards.length > 0 && (
        <div className="space-y-2.5 pt-2 border-t border-[var(--line-soft)]">
          <Label className="!text-[11px]">Fix-It Correction Cards</Label>
          <div className="space-y-2.5">
            {submission.fixItCards.map((card) => (
              <div
                key={card.turnNumber}
                className="rounded-xl border border-[var(--line-mid)] bg-[var(--yellow)]/20 dark:bg-[var(--yellow)]/10 p-3.5 space-y-2"
              >
                <p className="text-xs font-bold text-[var(--ink)]">
                  Turn {card.turnNumber} · {card.questionText}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface)] p-2.5 space-y-1">
                    <p className="font-bold text-[var(--ink-3)] text-[11px]">What you said</p>
                    <p className="text-[var(--ink-2)] leading-relaxed">{card.whatYouSaid}</p>
                  </div>
                  <div className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface)] p-2.5 space-y-1">
                    <p className="font-bold text-[var(--warning)] text-[11px]">What was missing</p>
                    <p className="text-[var(--ink-2)] leading-relaxed">{card.whatWasMissing}</p>
                  </div>
                </div>
                <div className="rounded-lg border border-emerald-600/25 bg-emerald-500/8 p-2.5 space-y-1">
                  <p className="font-bold text-emerald-700 dark:text-emerald-300 text-[11px]">
                    Strong 30-second model answer
                  </p>
                  <p className="text-xs text-[var(--ink)] leading-relaxed">{card.modelAnswer30s}</p>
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
                      Retry This Question (Private)
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Owner Controls: Consent Visibility, Pin (max 5), Delete */}
      {isOwner && (
        <div className="pt-3 border-t border-[var(--line-soft)] space-y-2.5">
          {error && (
            <p role="alert" className="text-xs font-bold text-[var(--danger)]">
              {error}
            </p>
          )}
          <label className="flex items-start gap-2 text-[11px] font-medium text-[var(--ink-2)] cursor-pointer">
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
                const needsConsent = v !== "private" && !consentChecked && submission.visibility !== v;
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
        </div>
      )}
    </Card>
  );
}
