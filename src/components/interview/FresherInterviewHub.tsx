"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Award,
  BookOpen,
  Briefcase,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  FileText,
  Loader2,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  Search,
  Sparkles,
} from "lucide-react";
import {
  FRESHER_INTERVIEW_QUESTIONS,
  INTERVIEW_ROUNDS,
  type InterviewRoundId,
  type TechnicalCategory,
} from "../../domain/fresher-interviews";
import { Button } from "../roleloop/ui";
import { dispatchOpenAiKeyModal } from "../roleloop/PersonalAiKeyModal";
import { ResumeSkillMatcher } from "./ResumeSkillMatcher";
import { TalkingCameraInterviewer } from "./TalkingCameraInterviewer";

const PRACTICED_KEY = "roleloop_fresher_interviews_practiced_v1";
const TECH_CATS: TechnicalCategory[] = ["All", "Java", "Python", "SQL", "JS/React", "Core CS"];

const STOP_WORDS = new Set([
  "this", "that", "with", "from", "have", "your", "they", "them", "when", "what",
  "where", "which", "their", "about", "there", "would", "could", "should", "into",
  "more", "than", "then", "also", "only", "very", "just", "like", "make", "used",
  "using", "each", "both", "such", "does", "will", "been", "were", "some", "most",
]);

function extractKeyConcepts(modelAnswer: string, interviewerTests: string): string[] {
  const tokens = `${modelAnswer} ${interviewerTests}`
    .toLowerCase()
    .replace(/[^a-z0-9+#./\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
  const unique: string[] = [];
  for (const t of tokens) {
    if (!unique.includes(t)) unique.push(t);
    if (unique.length >= 8) break;
  }
  return unique;
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
  length: number;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

const VOICE_UNSUPPORTED_MSG =
  "Voice input requires Chrome/Edge speech support — type or paste your answer below cleanly.";

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function FresherInterviewHub() {
  const [studioMode, setStudioMode] = useState<"camera" | "mock" | "bank" | "resume">("camera");
  const [harnessCoachText, setHarnessCoachText] = useState("");
  const [harnessCoachLoading, setHarnessCoachLoading] = useState(false);
  const [harnessCoachMeta, setHarnessCoachMeta] = useState<string | null>(null);
  const [harnessCoachError, setHarnessCoachError] = useState<string | null>(null);
  const harnessAbortRef = useRef<AbortController | null>(null);
  const harnessRunIdRef = useRef(0);
  const [activeRound, setActiveRound] = useState<InterviewRoundId>("aptitude");
  const [techCategory, setTechCategory] = useState<TechnicalCategory>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentIdx, setCurrentIdx] = useState(0);
  const [draftAnswer, setDraftAnswer] = useState("");
  const [evaluated, setEvaluated] = useState(false);
  const [timerPreset, setTimerPreset] = useState<90 | 120>(120);
  const [timerSeconds, setTimerSeconds] = useState(120);
  const [timerRunning, setTimerRunning] = useState(false);
  const [practicedIds, setPracticedIds] = useState<string[]>([]);
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState("");
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PRACTICED_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setPracticedIds(parsed);
      }
      if (typeof window !== "undefined" && window.location.hash === "#resume-matcher") {
        setStudioMode("resume");
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (!timerRunning || timerSeconds <= 0) return;
    const t = window.setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [timerRunning, timerSeconds]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort?.();
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup errors
      }
      recognitionRef.current = null;
      harnessAbortRef.current?.abort();
      harnessAbortRef.current = null;
    };
  }, []);

  function stopVoiceDictation() {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore stop errors
    }
    recognitionRef.current = null;
    setIsListening(false);
    setInterimTranscript("");
  }

  function handleToggleVoiceDictation() {
    if (isListening) {
      stopVoiceDictation();
      return;
    }
    const SpeechRecognitionCtor = getSpeechRecognitionConstructor();
    if (!SpeechRecognitionCtor) {
      setVoiceNotice(VOICE_UNSUPPORTED_MSG);
      return;
    }
    try {
      setVoiceNotice(null);
      const recognition = new SpeechRecognitionCtor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-US";
      recognition.onresult = (event) => {
        let finalChunk = "";
        let interimChunk = "";
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const transcript = result[0]?.transcript ?? "";
          if (result.isFinal) {
            finalChunk += `${transcript} `;
          } else {
            interimChunk += transcript;
          }
        }
        setInterimTranscript(interimChunk.trim());
        const cleanFinal = finalChunk.trim();
        if (cleanFinal) {
          setDraftAnswer((prev) => {
            if (!prev.trim()) return cleanFinal;
            const sep = /[\s\n]$/.test(prev) ? "" : " ";
            return `${prev}${sep}${cleanFinal}`;
          });
        }
      };
      recognition.onerror = (event) => {
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          setVoiceNotice("Microphone access was blocked — enable mic permissions or type/paste your answer below.");
        } else if (event.error !== "aborted" && event.error !== "no-speech") {
          setVoiceNotice(VOICE_UNSUPPORTED_MSG);
        }
        setIsListening(false);
        setInterimTranscript("");
        recognitionRef.current = null;
      };
      recognition.onend = () => {
        setIsListening(false);
        setInterimTranscript("");
        recognitionRef.current = null;
      };
      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setVoiceNotice(VOICE_UNSUPPORTED_MSG);
      setIsListening(false);
      setInterimTranscript("");
      recognitionRef.current = null;
    }
  }

  function selectTimerPreset(seconds: 90 | 120) {
    setTimerPreset(seconds);
    setTimerRunning(false);
    setTimerSeconds(seconds);
  }

  function markPracticed(id: string) {
    setPracticedIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      try {
        localStorage.setItem(PRACTICED_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  function resetQuestionState() {
    stopVoiceDictation();
    harnessAbortRef.current?.abort();
    harnessAbortRef.current = null;
    harnessRunIdRef.current += 1;
    setHarnessCoachLoading(false);
    setDraftAnswer("");
    setEvaluated(false);
    setTimerRunning(false);
    setTimerSeconds(timerPreset);
    setHarnessCoachText("");
    setHarnessCoachMeta(null);
    setHarnessCoachError(null);
  }

  async function runInlineHarnessCoach() {
    if (!activeQuestion) return;
    harnessAbortRef.current?.abort();
    const ac = new AbortController();
    harnessAbortRef.current = ac;
    const runId = harnessRunIdRef.current + 1;
    harnessRunIdRef.current = runId;

    setHarnessCoachLoading(true);
    setHarnessCoachText("");
    setHarnessCoachMeta(null);
    setHarnessCoachError(null);
    try {
      const prompt = `Interview Question (${activeRound}): ${activeQuestion.question}\n\nStudent Draft Answer:\n${
        draftAnswer.trim() || "(No draft yet — show how to structure a standout fresher answer.)"
      }\n\nScore Clarity, Technical Depth, and Edge Cases out of 10, note missing concepts, and write a crisp stronger 60-second model answer.`;
      const res = await fetch("/api/harness/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: ac.signal,
        body: JSON.stringify({
          prompt,
          context: "interview",
          plugins: ["overview", "interview_coach", "edge_cases"],
          tier: "eco",
        }),
      });
      if (runId !== harnessRunIdRef.current) return;
      if (res.status === 403) {
        dispatchOpenAiKeyModal();
        setHarnessCoachError("Connect your personal AI key (DeepSeek, Gemini, Groq, etc.) to run Harness Coach.");
        return;
      }
      if (!res.ok || !res.body) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setHarnessCoachError(err.error || `Harness Coach failed (HTTP ${res.status})`);
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done || runId !== harnessRunIdRef.current) break;
        buf += decoder.decode(value, { stream: true });
        const blocks = buf.split(/\r?\n\r?\n/);
        buf = blocks.pop() ?? "";
        for (const block of blocks) {
          let ev = "";
          let dataLine = "";
          for (const line of block.split(/\r?\n/)) {
            if (line.startsWith("event:")) ev = line.slice(6).trim();
            else if (line.startsWith("data:")) dataLine = line.slice(5).trim();
          }
          if (!dataLine) continue;
          try {
            const payload = JSON.parse(dataLine) as Record<string, unknown>;
            if (runId !== harnessRunIdRef.current) return;
            if (ev === "delta" && typeof payload.text === "string") {
              setHarnessCoachText((prev) => prev + payload.text);
            } else if (ev === "done") {
              const label = typeof payload.providerLabel === "string" ? payload.providerLabel : "BYOK";
              const passed = typeof payload.passedChecks === "number" ? payload.passedChecks : null;
              const total = typeof payload.totalChecks === "number" ? payload.totalChecks : null;
              setHarnessCoachMeta(
                passed !== null && total !== null
                  ? `${label} · ✓ ${passed}/${total} verified`
                  : label
              );
            } else if (ev === "error") {
              setHarnessCoachError(String(payload.message || "Coach failed"));
            }
          } catch {
            // ignore partial SSE fragment
          }
        }
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError" && runId === harnessRunIdRef.current) {
        setHarnessCoachError(e instanceof Error ? e.message : "Could not reach Harness Coach");
      }
    } finally {
      if (runId === harnessRunIdRef.current) {
        setHarnessCoachLoading(false);
      }
    }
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

  const safeIdx = Math.max(0, Math.min(currentIdx, Math.max(0, filteredQuestions.length - 1)));
  const activeQuestion = filteredQuestions[safeIdx] ?? null;

  const rubric = useMemo(() => {
    if (!activeQuestion) return null;
    const concepts = extractKeyConcepts(activeQuestion.modelAnswer, activeQuestion.interviewerTests);
    const low = draftAnswer.toLowerCase();
    const matched = concepts.filter((c) => low.includes(c));
    const missed = concepts.filter((c) => !low.includes(c));
    const wordCount = draftAnswer.trim() ? draftAnswer.trim().split(/\s+/).length : 0;
    const lengthBonus = Math.min(25, Math.round((wordCount / 30) * 25));
    const conceptScore =
      concepts.length > 0 ? Math.round((matched.length / concepts.length) * 75) : 50;
    const score = wordCount === 0 ? 0 : Math.min(100, conceptScore + lengthBonus);
    return { score, matched, missed, wordCount };
  }, [activeQuestion, draftAnswer]);

  const practicedCount = practicedIds.length;
  const totalCount = FRESHER_INTERVIEW_QUESTIONS.length;
  const progressPct = Math.round((practicedCount / Math.max(1, totalCount)) * 100);

  return (
    <div className="space-y-4">
      {/* Edge-to-edge Sticky Single-Row Studio Top Bar */}
      <div className="sticky top-[calc(var(--header-height)+env(safe-area-inset-top,0px))] z-30 -mx-3 sm:-mx-5 lg:-mx-6 px-3 sm:px-5 lg:px-6 py-2 bg-[var(--surface)] border-b border-[var(--line-soft)] flex flex-wrap items-center justify-between gap-2 sm:gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <h1 className="headline text-base sm:text-lg text-[var(--ink)] flex items-center gap-2 truncate">
            <Briefcase className="h-4 w-4 text-[var(--accent)] shrink-0" />
            <span>Interview Prep</span>
          </h1>
          <span className="inline-flex items-center rounded-md border border-[#12804a]/30 bg-[#12804a]/10 px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#12804a] dark:text-[#6ee7b7] shrink-0 tabular-nums">
            {practicedCount}/{totalCount} Done ({progressPct}%)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
          <div
            role="tablist"
            aria-label="Interview studio mode"
            className="grid grid-cols-2 sm:inline-flex gap-1 rounded-lg bg-[var(--paper-2)] border border-[var(--line-mid)] p-0.5 w-full sm:w-auto"
          >
            {(
              [
                { id: "camera", label: "Camera Proof", shortLabel: "Camera", icon: Camera },
                { id: "mock", label: "Mock Room", shortLabel: "Mock", icon: Mic },
                { id: "bank", label: "Question Bank", shortLabel: "Q Bank", icon: BookOpen },
                { id: "resume", label: "Resume Matcher", shortLabel: "Resume", icon: FileText },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = studioMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-label={tab.label}
                  aria-selected={active}
                  onClick={() => setStudioMode(tab.id)}
                  className={`min-h-[40px] sm:h-8 px-2.5 rounded-md text-[11px] sm:text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                    active
                      ? "bg-[var(--accent)] text-white shadow-xs"
                      : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 hidden sm:inline" />
                  <span className="sm:hidden">{tab.shortLabel}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              );
            })}
          </div>
          <Link href="/qualifier" className="hidden md:inline-flex btn press !h-8 !px-2.5 text-xs">
            Qualifier Test &rarr;
          </Link>
        </div>
      </div>

      {/* Round Filter Strip (Visible in Mock Room & Question Bank) */}
      {studioMode !== "resume" && studioMode !== "camera" && (
        <div className="rounded-[12px] border border-[var(--line-mid)] bg-[var(--surface)] p-3 shadow-[var(--sh-sm)] space-y-2.5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            <div
              role="tablist"
              aria-label="Fresher interview rounds"
              className="grid grid-cols-2 sm:inline-flex gap-1 rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] p-1"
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
                      setCurrentIdx(0);
                      setSearchQuery("");
                      resetQuestionState();
                    }}
                    className={`min-h-[40px] sm:h-8 px-2.5 rounded-md text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap truncate ${
                      selected
                        ? "bg-[var(--accent)] text-white shadow-xs"
                        : "text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--surface)]"
                    }`}
                  >
                    {round.shortLabel} ({roundTotal})
                  </button>
                );
              })}
            </div>

            {studioMode === "bank" ? (
              <div className="relative w-full md:w-72 shrink-0">
                <Search className="h-3.5 w-3.5 text-[var(--ink-3)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentIdx(0);
                  }}
                  placeholder="Search topic, question, or company..."
                  aria-label="Search interview questions"
                  className="rl-input h-8 !pl-8 !py-1 text-xs w-full"
                />
              </div>
            ) : (
              <p className="text-xs text-[var(--ink-2)] line-clamp-2 sm:truncate">
                <strong className="text-[var(--ink)]">{activeRoundMeta.step} · {activeRoundMeta.label}:</strong>{" "}
                {activeRoundMeta.summary}
              </p>
            )}
          </div>

          {activeRound === "technical" && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1.5 border-t border-[var(--line-soft)]">
              {TECH_CATS.map((cat) => {
                const active = techCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setTechCategory(cat);
                      setCurrentIdx(0);
                      resetQuestionState();
                    }}
                    className={`shrink-0 min-h-[36px] sm:h-7 px-2.5 rounded-md border text-[11px] font-extrabold cursor-pointer transition-colors ${
                      active
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* MODE 1: INTERACTIVE MOCK ROOM (Split-Screen Answer Pad + Live Rubric Evaluator) */}
      {studioMode === "mock" && activeQuestion && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left 7 Cols: Live Interview Prompt, Timer & Answer Pad */}
          <div className="lg:col-span-7 rounded-[12px] border border-[var(--line-mid)] bg-[var(--surface)] p-4 sm:p-5 shadow-[var(--sh-sm)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                <span className="rounded-md bg-[var(--accent-soft)] border border-[var(--accent)]/25 px-2 py-0.5 font-extrabold text-[var(--accent)]">
                  Q{safeIdx + 1}/{filteredQuestions.length} · {activeQuestion.category}
                </span>
                <span className="rounded-md bg-[var(--paper-2)] border border-[var(--line-mid)] px-2 py-0.5 font-bold text-[var(--ink-2)]">
                  {activeQuestion.askedAt}
                </span>
                {practicedIds.includes(activeQuestion.id) && (
                  <span className="inline-flex items-center gap-1 font-bold text-[#12804a] dark:text-[#6ee7b7]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Practiced
                  </span>
                )}
              </div>

              {/* Compact Timer (90s Rapid-Fire / 2:00) + Voice Dictation Controls */}
              <div className="flex flex-wrap items-center gap-1.5">
                <div
                  role="group"
                  aria-label="Timer preset"
                  className="inline-flex items-center rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] p-0.5 text-[11px] font-mono font-extrabold"
                >
                  <button
                    type="button"
                    onClick={() => selectTimerPreset(90)}
                    aria-pressed={timerPreset === 90}
                    className={`min-h-[38px] sm:min-h-0 px-2 py-0.5 rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                      timerPreset === 90
                        ? "bg-[var(--accent)] text-white"
                        : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                    }`}
                  >
                    90s Rapid-Fire
                  </button>
                  <button
                    type="button"
                    onClick={() => selectTimerPreset(120)}
                    aria-pressed={timerPreset === 120}
                    className={`min-h-[38px] sm:min-h-0 px-2 py-0.5 rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                      timerPreset === 120
                        ? "bg-[var(--accent)] text-white"
                        : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                    }`}
                  >
                    2:00
                  </button>
                </div>

                <div className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] px-2 py-1 text-xs font-mono font-extrabold">
                  <Clock className={`h-3.5 w-3.5 ${timerSeconds <= 20 ? "text-[#dc2626]" : "text-[var(--accent)]"}`} />
                  <span className="tabular-nums">{formatTimer(timerSeconds)}</span>
                  <button
                    type="button"
                    onClick={() => setTimerRunning((r) => !r)}
                    aria-label={timerRunning ? "Pause timer" : "Start timer"}
                    className="inline-flex items-center justify-center h-9 w-9 sm:h-6 sm:w-6 text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    {timerRunning ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTimerRunning(false);
                      setTimerSeconds(timerPreset);
                    }}
                    aria-label="Reset timer"
                    className="inline-flex items-center justify-center h-9 w-9 sm:h-6 sm:w-6 text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleToggleVoiceDictation}
                  aria-pressed={isListening}
                  aria-label={isListening ? "Stop voice dictation" : "Start voice dictation"}
                  className={`inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-0 rounded-lg border px-2.5 py-1 text-xs font-extrabold cursor-pointer transition-colors ${
                    isListening
                      ? "border-[#dc2626] bg-[#dc2626]/10 text-[#dc2626]"
                      : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink)] hover:border-[var(--accent)]"
                  }`}
                >
                  {isListening ? <MicOff className="h-3.5 w-3.5 shrink-0" /> : <Mic className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />}
                  <span>{isListening ? "Stop Mic" : "Voice Dictation"}</span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <h2 className="headline text-base sm:text-xl text-[var(--ink)] leading-snug">
                {activeQuestion.question}
              </h2>
              <p className="text-xs text-[var(--ink-3)]">
                Tip: Start the {timerPreset === 90 ? "90s Rapid-Fire" : "2:00"} timer and draft your concise explanation below (or use Voice Dictation to speak your answer).
              </p>
            </div>

            {isListening && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-lg border border-[#dc2626]/30 bg-[#dc2626]/8 px-3 py-2 text-xs space-y-1"
              >
                <div className="flex flex-wrap items-center gap-2 font-extrabold text-[#dc2626]">
                  <span className="h-2 w-2 rounded-full bg-[#dc2626] animate-pulse" />
                  <span>Listening...</span>
                  <span className="font-normal text-[var(--ink-2)]">
                    Speak clearly — final sentences append to your answer below.
                  </span>
                </div>
                {interimTranscript && (
                  <p className="text-[11px] italic text-[var(--ink-2)] break-words">
                    “{interimTranscript}”
                  </p>
                )}
              </div>
            )}

            {voiceNotice && (
              <div
                role="alert"
                className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-medium text-[var(--ink)]"
              >
                {voiceNotice}
              </div>
            )}

            <textarea
              value={draftAnswer}
              onChange={(e) => setDraftAnswer(e.target.value)}
              rows={6}
              placeholder="Write your structured answer here (e.g., core definition, real example, edge case / time complexity)..."
              aria-label="Draft your interview answer"
              className="w-full rounded-[10px] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 text-xs sm:text-sm text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none focus:border-[var(--accent)] resize-y leading-relaxed"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  disabled={safeIdx === 0}
                  onClick={() => {
                    setCurrentIdx((i) => Math.max(0, i - 1));
                    resetQuestionState();
                  }}
                  className="!h-9 !px-2.5 text-xs"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={safeIdx >= filteredQuestions.length - 1}
                  onClick={() => {
                    setCurrentIdx((i) => Math.min(filteredQuestions.length - 1, i + 1));
                    resetQuestionState();
                  }}
                  className="!h-9 !px-2.5 text-xs"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    stopVoiceDictation();
                    setTimerRunning(false);
                    setEvaluated(true);
                  }}
                  className="w-full sm:w-auto justify-center !h-11 sm:!h-9 !px-4 text-xs font-extrabold"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {draftAnswer.trim() ? "Evaluate My Answer →" : "Reveal Model Answer →"}
                </Button>
              </div>
            </div>
          </div>

          {/* Right 5 Cols: Instant Rubric Feedback & Model Answer Panel */}
          <div className="lg:col-span-5 rounded-[12px] border border-[var(--line-mid)] bg-[var(--surface)] p-4 sm:p-5 shadow-[var(--sh-sm)] space-y-4">
            {!evaluated ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Award className="h-4 w-4 text-[var(--accent)]" />
                  <h3 className="text-sm font-extrabold text-[var(--ink)]">
                    Interviewer Rubric Checklist
                  </h3>
                </div>
                <p className="text-xs text-[var(--ink-2)] leading-relaxed">
                  Draft your answer above (or on the left) and click <strong>Evaluate My Answer</strong> to get an instant concept coverage score, crisp model answer, and trap warnings.
                </p>
                <div className="space-y-2 text-xs">
                  <div className="rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] p-2.5">
                    <p className="font-extrabold text-[var(--ink)]">1. Direct First Sentence</p>
                    <p className="text-[11px] text-[var(--ink-2)] mt-0.5">
                      Answer the core question clearly in 15 seconds before giving details.
                    </p>
                  </div>
                  <div className="rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] p-2.5">
                    <p className="font-extrabold text-[var(--ink)]">2. Real Project Example</p>
                    <p className="text-[11px] text-[var(--ink-2)] mt-0.5">
                      Tie your answer to a real bug, SQL index, API check, or sprint task you shipped.
                    </p>
                  </div>
                  <div className="rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] p-2.5">
                    <p className="font-extrabold text-[var(--ink)]">3. Trade-off / Edge Case</p>
                    <p className="text-[11px] text-[var(--ink-2)] mt-0.5">
                      Mention 1 edge case or complexity trade-off to stand out from memorized answers.
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setEvaluated(true)}
                  className="w-full justify-center min-h-[40px] sm:min-h-0 sm:!h-8 text-xs"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Peek at Model Answer
                </Button>
              </div>
            ) : (
              <div className="space-y-3.5">
                {rubric && rubric.wordCount > 0 && (
                  <div className="rounded-lg border border-[var(--accent)]/30 bg-[var(--accent-soft)] p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-black uppercase tracking-wider text-[var(--accent)]">
                        Instant Concept Coverage
                      </span>
                      <span className="font-mono text-sm font-black text-[var(--ink)] tabular-nums">
                        {rubric.score}%
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[var(--surface)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--accent)] transition-[width]"
                        style={{ width: `${rubric.score}%` }}
                      />
                    </div>
                    {rubric.missed.length > 0 && (
                      <p className="text-[11px] text-[var(--ink-2)]">
                        <strong className="text-[var(--ink)]">Keywords to add:</strong>{" "}
                        {rubric.missed.slice(0, 5).join(", ")}
                      </p>
                    )}
                  </div>
                )}

                <div className="space-y-1">
                  <p className="font-mono text-[10px] font-black uppercase tracking-wider text-[var(--ink-3)]">
                    What the Interviewer Is Testing
                  </p>
                  <p className="text-xs text-[var(--ink-2)] leading-relaxed">
                    {activeQuestion.interviewerTests}
                  </p>
                </div>

                <div className="rounded-lg border border-[#12804a]/30 bg-[#12804a]/8 p-3 space-y-1">
                  <p className="font-mono text-[10px] font-black uppercase tracking-wider text-[#12804a] dark:text-[#6ee7b7]">
                    Crisp Model Answer
                  </p>
                  <p className="text-xs font-semibold text-[var(--ink)] leading-relaxed">
                    {activeQuestion.modelAnswer}
                  </p>
                </div>

                <div className="rounded-lg border border-[#dc2626]/25 bg-[#dc2626]/6 p-2.5 flex items-start gap-2 text-xs">
                  <AlertTriangle className="h-4 w-4 text-[#dc2626] shrink-0 mt-0.5" />
                  <p className="text-[var(--ink-2)] leading-snug">
                    <strong className="text-[#dc2626]">Common Trap:</strong> {activeQuestion.avoidMistake}
                  </p>
                </div>

                {/* Inline AI Harness Coach (reuses student BYOK Key Ring — zero extra tabs) */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={harnessCoachLoading}
                      onClick={() => void runInlineHarnessCoach()}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--accent)]/35 bg-[var(--accent)]/8 px-3 text-[11px] font-bold text-[var(--accent)] hover:bg-[var(--accent)]/15 disabled:opacity-60 cursor-pointer"
                    >
                      {harnessCoachLoading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      {harnessCoachLoading
                        ? "Harness Coaching…"
                        : harnessCoachText
                          ? "Re-run Harness Coach"
                          : "AI Harness Coach (Deep Dive)"}
                    </button>
                    {harnessCoachMeta && (
                      <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[9.5px] font-bold text-emerald-700 dark:text-emerald-300">
                        {harnessCoachMeta}
                      </span>
                    )}
                  </div>
                  {harnessCoachError && (
                    <p className="rounded-lg border border-rose-500/30 bg-rose-500/8 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                      {harnessCoachError}
                    </p>
                  )}
                  {harnessCoachText && (
                    <div className="max-h-72 overflow-y-auto rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 space-y-1.5 text-xs leading-relaxed text-[var(--ink)]">
                      {harnessCoachText.split(/\r?\n/).map((rawLine, idx) => {
                        const line = rawLine.trim();
                        if (!line) return <div key={idx} className="h-1" />;
                        const renderInline = (txt: string) =>
                          txt.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) => {
                            if (part.startsWith("**") && part.endsWith("**")) {
                              return <strong key={i}>{part.slice(2, -2)}</strong>;
                            }
                            if (part.startsWith("`") && part.endsWith("`")) {
                              return (
                                <code key={i} className="rounded bg-[var(--surface)] px-1 py-0.5 font-mono text-[11px]">
                                  {part.slice(1, -1)}
                                </code>
                              );
                            }
                            return <React.Fragment key={i}>{part}</React.Fragment>;
                          });
                        if (/^#{1,3}\s+/.test(line)) {
                          return (
                            <p key={idx} className="font-extrabold text-[var(--ink)] pt-1">
                              {line.replace(/^#{1,3}\s+/, "")}
                            </p>
                          );
                        }
                        if (/^[-*•]\s+/.test(line)) {
                          return (
                            <p key={idx} className="pl-3 break-words">
                              • {renderInline(line.replace(/^[-*•]\s+/, ""))}
                            </p>
                          );
                        }
                        return (
                          <p key={idx} className="break-words">
                            {renderInline(line)}
                          </p>
                        );
                      })}
                    </div>
                  )}
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    markPracticed(activeQuestion.id);
                    if (safeIdx < filteredQuestions.length - 1) {
                      setCurrentIdx((i) => i + 1);
                      resetQuestionState();
                    }
                  }}
                  className="w-full justify-center !h-9 text-xs font-extrabold"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {safeIdx < filteredQuestions.length - 1
                    ? "Mark Practiced & Next Question →"
                    : "Mark Practiced ✓"}
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODE 2: SEARCHABLE QUESTION BANK (Click any question to open in Mock Room) */}
      {studioMode === "bank" && (
        <div className="rounded-[12px] border border-[var(--line-mid)] bg-[var(--surface)] overflow-hidden divide-y divide-[var(--line-soft)] shadow-[var(--sh-sm)]">
          {filteredQuestions.map((item, idx) => {
            const isPracticed = practicedIds.includes(item.id);
            return (
              <div
                key={item.id}
                className="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-[var(--paper-2)]/60 transition-colors"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-mono">
                    <span className="rounded bg-[var(--paper-2)] border border-[var(--line-mid)] px-1.5 py-0.5 font-bold text-[var(--ink)]">
                      Q{idx + 1} · {item.category}
                    </span>
                    <span className="text-[var(--ink-3)]">{item.askedAt}</span>
                    {isPracticed && (
                      <span className="inline-flex items-center gap-1 font-bold text-[#12804a] dark:text-[#6ee7b7]">
                        <CheckCircle2 className="h-3 w-3" />
                        Practiced
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm font-extrabold text-[var(--ink)] leading-snug">
                    {item.question}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="default"
                  onClick={() => {
                    setCurrentIdx(idx);
                    resetQuestionState();
                    setStudioMode("mock");
                  }}
                  className="min-h-[40px] sm:min-h-0 sm:!h-8 !px-3 text-xs shrink-0 self-start sm:self-center"
                >
                  Practice →
                </Button>
              </div>
            );
          })}

          {filteredQuestions.length === 0 && (
            <div className="p-6 text-center text-xs text-[var(--ink-2)]">
              No matching questions found. Try clearing your search filter.
            </div>
          )}
        </div>
      )}

      {/* MODE 3: FREE RESUME SKILL MATCHER */}
      {studioMode === "camera" && <TalkingCameraInterviewer />}
      {studioMode === "resume" && <ResumeSkillMatcher />}
    </div>
  );
}
