"use client";

import React from "react";
import { KeyRound, Sparkles, BookOpen, Cpu } from "lucide-react";
import { dispatchOpenAiKeyModal } from "./PersonalAiKeyModal";

export type ClientAiSource = "personal_key" | "cloud_pool" | "browser_llm" | "builtin";

export interface ClientAiMeta {
  aiSource?: ClientAiSource;
  provider?: string | null;
  personalKeyError?: { code: string; message: string } | null;
}

export function AiSourceBadge({
  aiSource,
  personalKeyError,
  compact = false,
}: {
  aiSource?: ClientAiSource | null;
  personalKeyError?: { code: string; message: string } | null;
  compact?: boolean;
}) {
  const effectiveSource: ClientAiSource = aiSource ?? "builtin";

  const label =
    effectiveSource === "personal_key"
      ? "Your AI Key"
      : effectiveSource === "cloud_pool"
        ? "Pro Cloud AI"
        : effectiveSource === "browser_llm"
          ? "Browser AI"
          : "Guided Breakdown";

  const style =
    effectiveSource === "personal_key"
      ? "border-[#12804a]/40 bg-[#12804a]/10 text-[#12804a] dark:text-emerald-300"
      : effectiveSource === "cloud_pool"
        ? "border-[var(--accent)]/35 bg-[var(--accent)]/10 text-[var(--accent)]"
        : effectiveSource === "browser_llm"
          ? "border-purple-500/35 bg-purple-500/10 text-purple-700 dark:text-purple-300"
          : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)]";

  const Icon =
    effectiveSource === "personal_key"
      ? KeyRound
      : effectiveSource === "cloud_pool"
        ? Sparkles
        : effectiveSource === "browser_llm"
          ? Cpu
          : BookOpen;

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span
        className={`inline-flex items-center gap-1 rounded-full border font-mono font-bold uppercase tracking-wider ${
          compact ? "px-2 py-0.5 text-[9px]" : "px-2.5 py-0.5 text-[10px]"
        } ${style}`}
      >
        <Icon className={compact ? "h-2.5 w-2.5" : "h-3 w-3"} />
        {label}
      </span>
      {personalKeyError && (
        <button
          type="button"
          onClick={dispatchOpenAiKeyModal}
          className="inline-flex items-center gap-1 rounded-full border border-red-500/40 bg-red-500/10 px-2 py-0.5 text-[9.5px] font-bold text-red-700 dark:text-red-300 hover:bg-red-500/20 cursor-pointer"
          title={personalKeyError.message}
        >
          <KeyRound className="h-2.5 w-2.5" />
          Update AI Key
        </button>
      )}
    </span>
  );
}
