"use client";

import React from "react";
import { Volume2, VolumeX } from "lucide-react";
import { INTERVIEW_PERSONAS, type InterviewPersonaId } from "../../domain/camera-types";

export type MouthFrame = "closed" | "half_open" | "open";
export type InterviewerState = "idle" | "speaking" | "listening" | "thinking";

const PORTRAIT_VER = "v3";

export function InterviewerTile({
  personaId,
  state,
  mouthFrame,
  captionText,
  muted,
  onToggleMute,
  compact = false,
}: {
  personaId: InterviewPersonaId;
  state: InterviewerState;
  mouthFrame: MouthFrame;
  captionText: string;
  muted: boolean;
  onToggleMute: () => void;
  compact?: boolean;
}) {
  const persona = INTERVIEW_PERSONAS[personaId];
  const frameSrc = `${persona.portraitDir}/${state === "speaking" ? mouthFrame : "closed"}.png?${PORTRAIT_VER}`;

  const badgeStyles =
    state === "speaking"
      ? "bg-[var(--accent)] text-white"
      : state === "listening"
        ? "bg-emerald-600 text-white"
        : state === "thinking"
          ? "bg-[var(--yellow)] text-[#16182e]"
          : "bg-[var(--paper-2)] text-[var(--ink-2)] border border-[var(--line-mid)]";

  const badgeLabel =
    state === "speaking"
      ? "Speaking"
      : state === "listening"
        ? "Listening"
        : state === "thinking"
          ? "Thinking..."
          : "Ready";

  return (
    <div
      className={`rounded-2xl border bg-[var(--surface)] overflow-hidden transition-[border-color,box-shadow] ${
        state === "speaking"
          ? "border-[var(--accent)] shadow-[0_0_0_3px_rgba(79,70,229,0.18)]"
          : "border-[var(--line-mid)] shadow-[var(--sh-sm)]"
      }`}
    >
      {/* Top status bar */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-[var(--line-soft)] bg-[var(--paper-2)]/70">
        <div className="min-w-0">
          <p className="text-xs font-bold text-[var(--ink)] truncate">
            {persona.name} · {persona.role}
          </p>
          <p className="text-[11px] text-[var(--ink-3)] truncate">{persona.accentLabel}</p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badgeStyles}`}
          >
            {badgeLabel}
          </span>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? "Unmute interviewer voice" : "Mute interviewer voice"}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Portrait frame area (3 preloaded PNG frames for instant mouth swap) */}
      <div className={`relative flex items-center justify-center bg-[var(--paper-2)] ${compact ? "p-3" : "p-4"}`}>
        <div
          className={`relative rounded-full overflow-hidden border-2 transition-colors ${
            compact ? "h-28 w-28" : "h-36 w-36 sm:h-44 sm:w-44"
          } ${
            state === "speaking"
              ? "border-[var(--accent)] ring-4 ring-[var(--accent)]/20"
              : "border-[var(--line-mid)]"
          }`}
        >
          <img
            src={frameSrc}
            alt={`${persona.name}, ${persona.role}`}
            className="h-full w-full object-cover select-none"
            width={176}
            height={176}
          />
          {/* Hidden preload of the other 2 frames so mouth movement never flickers */}
          <img src={`${persona.portraitDir}/closed.png?${PORTRAIT_VER}`} alt="" aria-hidden="true" className="hidden" />
          <img src={`${persona.portraitDir}/half_open.png?${PORTRAIT_VER}`} alt="" aria-hidden="true" className="hidden" />
          <img src={`${persona.portraitDir}/open.png?${PORTRAIT_VER}`} alt="" aria-hidden="true" className="hidden" />
        </div>
      </div>

      {/* Always-on captions for speakerless college lab PCs */}
      <div className="px-3.5 py-3 border-t border-[var(--line-soft)] bg-[var(--surface)]">
        <p className="text-[11px] font-semibold text-[var(--ink-3)] mb-1">
          Live Captions {muted ? "(Audio muted)" : ""}
        </p>
        <p className="text-xs sm:text-sm font-medium leading-relaxed text-[var(--ink)] min-h-[2.5rem]">
          {captionText || "Press Start Interview when you're ready — captions stay on screen throughout."}
        </p>
      </div>
    </div>
  );
}
