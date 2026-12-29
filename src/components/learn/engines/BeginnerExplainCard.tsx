"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AiSourceBadge, type ClientAiSource } from "../../roleloop/AiSourceBadge";
import {
  AlertTriangle,
  BookOpen,
  Bookmark,
  Check,
  CheckCircle2,
  Compass,
  Layers,
  Lightbulb,
  Loader2,
  Play,
  Sparkles,
  Square,
  Volume2,
  XCircle,
} from "lucide-react";
import {
  buildLessonMultiExamples,
  buildZeroKnowledgeLessonPack,
  isActualSqlContext,
} from "../../../domain/deep-teaching";
import {
  buildEverydaySimpleExplanation,
  buildLessonAudioScript,
  loadLessonBookmarks,
  pickBestClearVoice,
  pickLocalFallbackVoice,
  removeLessonBookmark,
  saveLessonBookmarks,
  splitSpeechSentences,
  upsertLessonBookmark,
} from "../../../domain/student-cockpit";

interface GlossaryRule {
  term: string;
  pattern: RegExp;
  meaning: string;
  sqlOnly?: boolean;
}

const BEGINNER_GLOSSARY: GlossaryRule[] = [
  {
    term: "Variable",
    pattern: /\b(variable|variables)\b|\b(let|const|int|String)\s+[a-zA-Z_]/i,
    meaning: "A named storage box (like price = 200 or count = 5) so your program remembers values and reuses them later.",
  },
  {
    term: "SELECT & FROM (SQL)",
    pattern: /\bSELECT\s+[\w*,]+\s+FROM\b/i,
    meaning: "SELECT picks which columns you want to see; FROM picks which table holds the rows.",
    sqlOnly: true,
  },
  {
    term: "WHERE Filter (SQL)",
    pattern: /\bWHERE\s+[\w.]+\s*(=|>|<|!=|IS\s+NULL|LIKE|BETWEEN|IN\b)/i,
    meaning: "WHERE keeps only rows that pass your rule and hides all other rows before sending results.",
    sqlOnly: true,
  },
  {
    term: "GROUP BY & HAVING (SQL)",
    pattern: /\b(GROUP\s+BY|HAVING)\b/i,
    meaning: "GROUP BY bundles matching rows into buckets to count/sum them; HAVING filters those buckets afterward.",
    sqlOnly: true,
  },
  {
    term: "SQL Table JOIN",
    pattern: /\b(INNER\s+JOIN|LEFT\s+JOIN|RIGHT\s+JOIN|FULL\s+JOIN|JOIN\s+\w+\s+ON)\b/i,
    meaning: "Matches two tables side by side (like Orders and Products) using a shared ID column.",
    sqlOnly: true,
  },
  {
    term: "Index / B-Tree",
    pattern: /\b(b-?tree|seq scan|explain\s+analyze|create\s+index|composite\s+index)\b/i,
    meaning: "Like an A-Z index at the back of a book: jumps straight to a row in ~1ms instead of scanning every page.",
    sqlOnly: true,
  },
  {
    term: "CTE / Window Function",
    pattern: /\b(ctes?|window\s+functions?|over\s*\(|partition\s+by)\b|\bWITH\s+[a-zA-Z_][a-zA-Z0-9_]*\s+AS\s*\(/i,
    meaning: "WITH creates a clean named helper table; OVER() ranks or totals rows without hiding individual rows.",
    sqlOnly: true,
  },
  {
    term: "HTTP 400 / 422",
    pattern: /\b(400|422|bad request|validation error)\b/i,
    meaning: "The server telling the app politely to fix bad input (like quantity = 0) instead of crashing.",
  },
  {
    term: "HTTP 200 / 201",
    pattern: /\b(200 ok|201 created|http 200|http 201)\b/i,
    meaning: "200 means your read request worked; 201 means a brand-new record was created safely.",
  },
  {
    term: "REST API Route",
    pattern: /\b(rest\s+api|endpoint|fastapi|@app\.|getmapping|@restcontroller)\b/i,
    meaning: "The server messenger between your screen and the database: checks requests and sends back JSON data.",
  },
  {
    term: "Middleware & Auth",
    pattern: /\b(middleware|jwt|session cookie|rbac|401|403)\b/i,
    meaning: "A security check that runs before your route code to verify who is logged in and block unwanted requests.",
  },
  {
    term: "Repeat-Safe Payment (Idempotency)",
    pattern: /\bidempoten/i,
    meaning: "Safety check ensuring clicking 'Pay' twice by mistake still charges the customer only once.",
  },
  {
    term: "HashMap / Dictionary",
    pattern: /\b(hashmap|hash map|hash table|dictionary|python dict|seen\s*=\s*\{\})\b/i,
    meaning: "A fast key-to-value lookup table (like checking a phonebook by name in 1 step instead of reading every page).",
  },
  {
    term: "Two Pointers / Sliding Window",
    pattern: /\b(two pointer|sliding window|binary search|subarray)\b/i,
    meaning: "Using left and right index markers so your code scans an array in one pass instead of slow nested loops.",
  },
  {
    term: "Stack / Queue",
    pattern: /\b(arraydeque|lifo|fifo|monotonic stack|bfs queue)\b/i,
    meaning: "A stack lifts the last added item first (like plates); a queue serves the oldest waiting item first (like a ticket line).",
  },
  {
    term: "React State & Hooks",
    pattern: /\b(usestate|useeffect|hydration|virtual dom|jsx|component state)\b/i,
    meaning: "State stores live values on screen (like count or loading) and redraws only the changed part automatically.",
  },
  {
    term: "Docker / CI / Containers",
    pattern: /\b(docker|container|kubernetes|k8s|ci\/cd|rollback)\b/i,
    meaning: "Docker packs your app and settings into one portable box; CI runs tests automatically before any release.",
  },
  {
    term: "RAG / Embeddings / AI",
    pattern: /\b(embedding|rag|vector search|kv cache|llm|token limit)\b/i,
    meaning: "Finds the most relevant verified facts first before asking the AI model to write a clear answer.",
  },
  {
    term: "TCP Handshake & RTT",
    pattern: /\b(tcp|syn|syn-ack|3-way handshake|rtt|time_wait|socket)\b/i,
    meaning: "A quick 3-step hello (SYN, SYN-ACK, ACK) so client and server agree on packet sequence numbers before data flows.",
  },
  {
    term: "WBS / Critical Path / EVM",
    pattern: /\b(wbs|critical path|pert|raci|earned value|evm|charter|scope creep)\b/i,
    meaning: "Structured planning tools that break big goals into clear tasks, owners, and zero-slack schedule dates.",
  },
  {
    term: "SDLC & Agentic ADLC",
    pattern: /\b(sdlc|adlc|waterfall|agile|human gate|canary)\b/i,
    meaning: "Step-by-step lifecycle from idea to shipped software — ADLC adds AI speed paired with human safety gates.",
  },
  {
    term: "Zero Trust & Least Privilege",
    pattern: /\b(zero trust|least privilege|tls|pki|oidc|siem|soar|mtls)\b/i,
    meaning: "Never trust blindly inside a network — verify every identity, token, and permission on every request.",
  },
];

interface TutorReplyState {
  headline: string;
  analogy: string;
  examples: Array<{ label: string; detail: string }>;
  commonMistake: string;
  source?: string;
  aiSource?: ClientAiSource;
  personalKeyError?: { code: string; message: string } | null;
}

function stripBackticks(text: string): string {
  return text.replace(/`/g, "");
}

export function BeginnerExplainCard({
  searchSource,
  exampleOutput,
  lessonTitle,
  trackId,
  codeSnippet,
}: {
  searchSource: string;
  exampleOutput?: string;
  lessonTitle?: string;
  trackId?: string;
  codeSnippet?: string;
}) {
  const [aiReply, setAiReply] = useState<TutorReplyState | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [activeTryId, setActiveTryId] = useState<"normal" | "empty" | "mistake">("normal");
  const [quickAnswerIdx, setQuickAnswerIdx] = useState<number | null>(null);
  const [everydayMode, setEverydayMode] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [activeChunkText, setActiveChunkText] = useState<string | null>(null);
  const [activeProgressLabel, setActiveProgressLabel] = useState("");
  const [activeVoiceLabel, setActiveVoiceLabel] = useState("");
  const speechSessionRef = useRef(0);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const activeUtterancesRef = useRef<SpeechSynthesisUtterance[]>([]);
  const speechTimersRef = useRef<{ startTimer?: number; watchdogTimer?: number }>({});
  const lastProgressAtRef = useRef(0);
  const [userScope, setUserScope] = useState("anon");
  const [noteOpen, setNoteOpen] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [noteSavedToast, setNoteSavedToast] = useState(false);

  const bookmarkKey = useMemo(
    () =>
      `lesson_${(trackId || "general").toLowerCase()}_${(lessonTitle || "topic")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .slice(0, 48)}`,
    [trackId, lessonTitle]
  );

  const clearSpeechTimers = useCallback(() => {
    if (speechTimersRef.current.startTimer !== undefined) {
      window.clearTimeout(speechTimersRef.current.startTimer);
      speechTimersRef.current.startTimer = undefined;
    }
    if (speechTimersRef.current.watchdogTimer !== undefined) {
      window.clearInterval(speechTimersRef.current.watchdogTimer);
      speechTimersRef.current.watchdogTimer = undefined;
    }
  }, []);

  const stopSpeechPlayback = useCallback(() => {
    speechSessionRef.current += 1;
    clearSpeechTimers();
    activeUtterancesRef.current = [];
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore browser synthesis teardown errors
      }
    }
    setIsSpeaking(false);
    setActiveChunkText(null);
    setActiveProgressLabel("");
    setActiveVoiceLabel("");
  }, [clearSpeechTimers]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const supported = "speechSynthesis" in window;
    setSpeechSupported(supported);
    let detachVoices: (() => void) | undefined;
    if (supported) {
      const synth = window.speechSynthesis;
      const syncVoices = () => {
        const list = synth.getVoices?.() ?? [];
        if (list.length > 0) {
          voicesRef.current = list;
        }
      };
      syncVoices();
      synth.addEventListener?.("voiceschanged", syncVoices);
      detachVoices = () => synth.removeEventListener?.("voiceschanged", syncVoices);
    }
    let uid = "anon";
    try {
      const rawUser = window.localStorage.getItem("roleloop_user");
      const u = rawUser ? (JSON.parse(rawUser) as { id?: string }) : null;
      uid = u?.id || "anon";
    } catch {
      // ignore
    }
    setUserScope(uid);
    const saved = loadLessonBookmarks(uid).find((b) => b.id === bookmarkKey);
    setIsBookmarked(Boolean(saved));
    setNoteDraft(saved?.note ?? "");
    setNoteOpen(false);
    return () => {
      detachVoices?.();
    };
  }, [bookmarkKey]);

  // Reset interactive zero-knowledge state & stop audio whenever the active lesson changes
  useEffect(() => {
    setAiReply(null);
    setAiLoading(false);
    setActiveTryId("normal");
    setQuickAnswerIdx(null);
    stopSpeechPlayback();
    return () => {
      stopSpeechPlayback();
    };
  }, [lessonTitle, searchSource, trackId, stopSpeechPlayback]);

  const isSql = useMemo(
    () => isActualSqlContext(trackId, codeSnippet, `${lessonTitle ?? ""} ${searchSource}`),
    [trackId, codeSnippet, lessonTitle, searchSource]
  );

  const matchedTerms = useMemo(() => {
    const combined = `${lessonTitle ?? ""} ${searchSource} ${codeSnippet ?? ""}`;
    const found: GlossaryRule[] = [];
    for (const item of BEGINNER_GLOSSARY) {
      if (item.sqlOnly && !isSql) continue;
      if (item.pattern.test(combined)) {
        found.push(item);
        if (found.length >= 2) break;
      }
    }
    return found;
  }, [lessonTitle, searchSource, codeSnippet, isSql]);

  const deepExamples = useMemo(
    () => buildLessonMultiExamples(searchSource, exampleOutput, lessonTitle, trackId, codeSnippet),
    [searchSource, exampleOutput, lessonTitle, trackId, codeSnippet]
  );

  const zeroPack = useMemo(
    () => buildZeroKnowledgeLessonPack(searchSource, lessonTitle, exampleOutput, trackId, codeSnippet),
    [searchSource, lessonTitle, exampleOutput, trackId, codeSnippet]
  );
  const activeTryCase =
    zeroPack.tryCases.find((c) => c.id === activeTryId) ?? zeroPack.tryCases[0]!;

  const effectiveTitle = lessonTitle || matchedTerms[0]?.term || "Current Topic";

  const everydayGuide = useMemo(
    () =>
      buildEverydaySimpleExplanation({
        title: effectiveTitle,
        trackId,
        whatIsIt: deepExamples.whatIsIt,
        whyTeamsUseIt: deepExamples.whyTeamsUseIt,
      }),
    [effectiveTitle, trackId, deepExamples.whatIsIt, deepExamples.whyTeamsUseIt]
  );

  async function resolveAvailableVoices(): Promise<SpeechSynthesisVoice[]> {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
    const synth = window.speechSynthesis;
    const cached = voicesRef.current.length > 0 ? voicesRef.current : synth.getVoices?.() ?? [];
    if (cached.length > 0) {
      voicesRef.current = cached;
      return cached;
    }
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        synth.removeEventListener?.("voiceschanged", onReady);
        const list = synth.getVoices?.() ?? [];
        if (list.length > 0) voicesRef.current = list;
        resolve(list);
      };
      const onReady = () => finish();
      synth.addEventListener?.("voiceschanged", onReady);
      window.setTimeout(finish, 180);
    });
  }

  async function handleToggleSpeech() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (isSpeaking) {
      stopSpeechPlayback();
      return;
    }

    const sessionId = speechSessionRef.current + 1;
    speechSessionRef.current = sessionId;
    clearSpeechTimers();
    activeUtterancesRef.current = [];

    const synth = window.speechSynthesis;
    try {
      synth.cancel();
    } catch {
      // ignore cancel errors on idle engine
    }

    setIsSpeaking(true);
    lastProgressAtRef.current = Date.now();

    const voices = await resolveAvailableVoices();
    if (speechSessionRef.current !== sessionId) return;

    let currentVoice = pickBestClearVoice(voices);
    const maxChunk = currentVoice && !currentVoice.localService ? 140 : 165;
    const script = buildLessonAudioScript({
      title: effectiveTitle,
      whatIsIt: deepExamples.whatIsIt,
      whyTeamsUseIt: deepExamples.whyTeamsUseIt,
      realLifePicture: deepExamples.analogy,
      commonMistake: deepExamples.spokenMistake || deepExamples.mistake,
    });
    const chunks = splitSpeechSentences(script, maxChunk);
    if (chunks.length === 0) {
      stopSpeechPlayback();
      return;
    }

    const formatVoiceLabel = (voice: SpeechSynthesisVoice | null): string => {
      if (!voice) return "Indian English Teacher";
      const cleanName = voice.name
        .replace(/Microsoft\s+/i, "")
        .replace(/\s*-\s*English.*$/i, "")
        .replace(/\s*Online\s*\(Natural\)/i, " Neural")
        .trim();
      return `${cleanName} (${voice.lang})`;
    };

    setActiveVoiceLabel(formatVoiceLabel(currentVoice));
    setActiveChunkText(chunks[0]!);
    setActiveProgressLabel(`1/${chunks.length}`);

    let queuedUpTo = -1;
    let completedCount = 0;
    let usedLocalFailover = false;
    let queueEpoch = 0;

    const resetQueueAndSpeak = (
      resumeIdx: number,
      overrideVoice?: SpeechSynthesisVoice | null
    ) => {
      if (speechSessionRef.current !== sessionId) return;
      queueEpoch += 1;
      if (speechTimersRef.current.startTimer !== undefined) {
        window.clearTimeout(speechTimersRef.current.startTimer);
        speechTimersRef.current.startTimer = undefined;
      }
      if (overrideVoice !== undefined) {
        currentVoice = overrideVoice;
        setActiveVoiceLabel(formatVoiceLabel(currentVoice));
      }
      queuedUpTo = resumeIdx - 1;
      activeUtterancesRef.current = [];
      lastProgressAtRef.current = Date.now();
      try {
        synth.cancel();
      } catch {
        // ignore
      }
      speechTimersRef.current.startTimer = window.setTimeout(() => {
        if (speechSessionRef.current !== sessionId) return;
        try {
          if (synth.paused) synth.resume();
        } catch {
          // ignore resume state error
        }
        lastProgressAtRef.current = Date.now();
        enqueueChunk(resumeIdx);
      }, 65);
    };

    const recoverWithLocalVoice = (resumeIdx: number) => {
      usedLocalFailover = true;
      resetQueueAndSpeak(resumeIdx, pickLocalFallbackVoice(voices));
    };

    const enqueueChunk = (idx: number) => {
      if (speechSessionRef.current !== sessionId) return;
      if (idx >= chunks.length || idx <= queuedUpTo) return;
      queuedUpTo = idx;
      const utterEpoch = queueEpoch;
      const text = chunks[idx]!;
      const utter = new SpeechSynthesisUtterance(text);
      // Retain strong reference so browser GC never drops onend mid-sentence
      activeUtterancesRef.current.push(utter);
      utter.lang = currentVoice?.lang || "en-IN";
      if (currentVoice) utter.voice = currentVoice;
      utter.rate = currentVoice && /^en[-_]IN/i.test(currentVoice.lang) ? 0.94 : 0.91;
      utter.pitch = 1.0;
      utter.volume = 1.0;

      utter.onstart = () => {
        if (speechSessionRef.current !== sessionId || utterEpoch !== queueEpoch) return;
        lastProgressAtRef.current = Date.now();
        setActiveChunkText(text);
        setActiveProgressLabel(`${idx + 1}/${chunks.length}`);
        // Rolling 1-ahead pre-queue eliminates audible pause/stutter between sentences
        if (idx + 1 < chunks.length) {
          enqueueChunk(idx + 1);
        }
      };

      utter.onboundary = () => {
        if (speechSessionRef.current !== sessionId || utterEpoch !== queueEpoch) return;
        lastProgressAtRef.current = Date.now();
      };

      utter.onend = () => {
        if (speechSessionRef.current !== sessionId || utterEpoch !== queueEpoch) return;
        lastProgressAtRef.current = Date.now();
        completedCount = Math.max(completedCount, idx + 1);
        if (completedCount >= chunks.length) {
          stopSpeechPlayback();
          return;
        }
        if (queuedUpTo < idx + 1) {
          enqueueChunk(idx + 1);
        }
      };

      utter.onerror = () => {
        if (speechSessionRef.current !== sessionId || utterEpoch !== queueEpoch) return;
        if (currentVoice && !currentVoice.localService && !usedLocalFailover) {
          recoverWithLocalVoice(idx);
          return;
        }
        stopSpeechPlayback();
      };

      try {
        synth.speak(utter);
      } catch {
        stopSpeechPlayback();
      }
    };

    // Yield briefly after cancel() so Chrome/Edge/WebKit finish flushing the prior queue cleanly
    speechTimersRef.current.startTimer = window.setTimeout(() => {
      if (speechSessionRef.current !== sessionId) return;
      try {
        if (synth.paused) synth.resume();
      } catch {
        // ignore resume state error
      }
      lastProgressAtRef.current = Date.now();
      enqueueChunk(0);

      // Watchdog guards against silent Chrome 15s stalls or dropped onend events
      speechTimersRef.current.watchdogTimer = window.setInterval(() => {
        if (speechSessionRef.current !== sessionId) return;
        const elapsed = Date.now() - lastProgressAtRef.current;
        if (elapsed > 13_500) {
          if (currentVoice && !currentVoice.localService && !usedLocalFailover) {
            recoverWithLocalVoice(Math.min(completedCount, chunks.length - 1));
            return;
          }
          const nextIdx = completedCount;
          if (nextIdx >= chunks.length) {
            stopSpeechPlayback();
          } else {
            resetQueueAndSpeak(nextIdx);
          }
          return;
        }
        if (!synth.speaking && !synth.pending && elapsed > 2400) {
          if (completedCount >= chunks.length) {
            stopSpeechPlayback();
          } else if (queuedUpTo + 1 < chunks.length) {
            lastProgressAtRef.current = Date.now();
            enqueueChunk(queuedUpTo + 1);
          } else {
            stopSpeechPlayback();
          }
        }
      }, 1000);
    }, 55);
  }

  function handleSaveBookmarkNote(removeIfBookmarkedOnly = false) {
    const current = loadLessonBookmarks(userScope);
    if (removeIfBookmarkedOnly && isBookmarked && !noteDraft.trim()) {
      const next = removeLessonBookmark(current, bookmarkKey);
      saveLessonBookmarks(userScope, next);
      setIsBookmarked(false);
      setNoteOpen(false);
      return;
    }
    const next = upsertLessonBookmark(current, {
      id: bookmarkKey,
      trackId: trackId || "general",
      title: effectiveTitle,
      note: noteDraft.trim() || stripBackticks(deepExamples.whatIsIt),
      everydayTip: everydayGuide.dailyRule,
    });
    saveLessonBookmarks(userScope, next);
    setIsBookmarked(true);
    setNoteSavedToast(true);
    window.setTimeout(() => setNoteSavedToast(false), 1800);
  }

  async function askAiForSimpleExample() {
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai-tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "explain_simple",
          topicId: `${effectiveTitle}-${searchSource.slice(0, 40)}`.replace(/\s+/g, "-").toLowerCase(),
          title: effectiveTitle,
          prompt: searchSource.slice(0, 420),
          fallbackAnalogy: deepExamples.analogy,
          fallbackExamples: deepExamples.examples,
          fallbackMistake: deepExamples.mistake,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          source?: string;
          aiSource?: ClientAiSource;
          personalKeyError?: { code: string; message: string };
          reply?: TutorReplyState;
        };
        if (data.reply) {
          setAiReply({
            ...data.reply,
            source: data.source,
            aiSource: data.aiSource ?? (data.source === "groq" ? "cloud_pool" : "builtin"),
            personalKeyError: data.personalKeyError ?? null,
          });
          return;
        }
      }
      setAiReply({
        headline: `${effectiveTitle} — Clear Guide & Examples`,
        analogy: deepExamples.analogy,
        examples: deepExamples.examples,
        commonMistake: deepExamples.mistake,
        source: "builtin",
      });
    } catch {
      setAiReply({
        headline: `${effectiveTitle} — Clear Guide & Examples`,
        analogy: deepExamples.analogy,
        examples: deepExamples.examples,
        commonMistake: deepExamples.mistake,
        source: "builtin",
      });
    } finally {
      setAiLoading(false);
    }
  }

  return (
    <div className="space-y-3 min-w-0">
      {/* Header Bar with Listen, Everyday Simple Mode, Bookmark & AI Simpler Button */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <p className="inline-flex items-center gap-1.5 text-xs font-extrabold tracking-tight text-[var(--ink)]">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-[#4F46E5]/12 text-[#4F46E5] dark:text-[#A5B4FC]">
            <BookOpen className="h-3 w-3" />
          </span>
          Visual Breakdown · Step-by-Step Guide
        </p>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 w-full sm:w-auto">
          {speechSupported && (
            <button
              type="button"
              onClick={() => void handleToggleSpeech()}
              aria-pressed={isSpeaking}
              title="Listen to Indian English Audio Teacher explanation"
              className={`inline-flex items-center justify-center gap-1 min-h-[42px] sm:min-h-[28px] rounded-lg border px-2.5 py-1.5 text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
                isSpeaking
                  ? "border-rose-500 bg-rose-500/12 text-rose-700 dark:text-rose-300"
                  : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink)] hover:border-[#4F46E5]/40"
              }`}
            >
              {isSpeaking ? <Square className="h-3 w-3 fill-current shrink-0" /> : <Volume2 className="h-3 w-3 text-[#4F46E5] dark:text-[#A5B4FC] shrink-0" />}
              <span>{isSpeaking ? "Stop Audio" : "Listen"}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setEverydayMode((v) => !v)}
            aria-pressed={everydayMode}
            title="Show everyday campus/store analogy in super-simple English"
            className={`inline-flex items-center justify-center gap-1 min-h-[42px] sm:min-h-[28px] rounded-lg border px-2.5 py-1.5 text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
              everydayMode
                ? "border-teal-600 bg-teal-600 text-white"
                : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink)] hover:border-teal-500/50"
            }`}
          >
            <Compass className="h-3 w-3 shrink-0" />
            <span>Everyday Mode</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (!isBookmarked && !noteOpen) {
                handleSaveBookmarkNote(false);
              }
              setNoteOpen((v) => !v);
            }}
            aria-pressed={isBookmarked}
            title="Bookmark topic & save quick personal note"
            className={`inline-flex items-center justify-center gap-1 min-h-[42px] sm:min-h-[28px] rounded-lg border px-2.5 py-1.5 text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
              isBookmarked
                ? "border-amber-500 bg-amber-500/15 text-amber-800 dark:text-amber-300"
                : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink)] hover:border-amber-500/50"
            }`}
          >
            <Bookmark className={`h-3 w-3 shrink-0 ${isBookmarked ? "fill-current" : ""}`} />
            <span>{isBookmarked ? "Saved" : "Note"}</span>
          </button>
          <button
            type="button"
            disabled={aiLoading}
            aria-label={aiLoading ? "Explaining..." : "Explain Simpler + More Examples"}
            onClick={() => void askAiForSimpleExample()}
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[28px] rounded-lg border border-[#4F46E5]/30 bg-[#4F46E5]/8 hover:bg-[#4F46E5]/15 px-2.5 py-1.5 text-[11px] font-bold text-[#4F46E5] dark:text-[#A5B4FC] cursor-pointer disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {aiLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
            {aiLoading ? (
              "Explaining..."
            ) : (
              <>
                <span className="sm:hidden">AI Simpler</span>
                <span className="hidden sm:inline">Explain Simpler + More Examples</span>
              </>
            )}
          </button>
        </div>
      </div>

      {isSpeaking && activeChunkText && (
        <section
          aria-live="polite"
          className="rounded-xl border border-[#4F46E5]/35 bg-[#4F46E5]/[0.07] px-3 py-2.5 space-y-1 text-[11.5px] shadow-[var(--sh-sm)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#4F46E5] dark:text-[#A5B4FC]">
              <Volume2 className="h-3 w-3 animate-pulse" />
              Audio Teacher {activeProgressLabel ? `· ${activeProgressLabel}` : ""}
            </span>
            {activeVoiceLabel && (
              <span className="font-mono text-[10px] font-semibold text-[var(--ink-3)] truncate max-w-[220px]">
                {activeVoiceLabel}
              </span>
            )}
          </div>
          <p className="font-medium text-[var(--ink)] leading-relaxed break-words">
            {activeChunkText}
          </p>
        </section>
      )}

      {everydayMode && (
        <section className="rounded-xl border border-teal-500/35 bg-teal-500/[0.08] p-3 space-y-1.5 text-[11.5px] shadow-[var(--sh-sm)]">
          <p className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-teal-700 dark:text-teal-300">
            Everyday Simple Mode · {everydayGuide.headline}
          </p>
          <p className="font-semibold text-[var(--ink)] leading-relaxed break-words">
            {everydayGuide.simpleStory}
          </p>
          <p className="text-teal-800 dark:text-teal-200 font-bold">
            Rule to remember: {everydayGuide.dailyRule}
          </p>
        </section>
      )}

      {noteOpen && (
        <section className="rounded-xl border border-amber-500/35 bg-amber-500/[0.06] p-3 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-amber-800 dark:text-amber-300">
              Personal Cheat Note (Saved in Mistake Notebook)
            </span>
            {isBookmarked && (
              <button
                type="button"
                onClick={() => {
                  const next = removeLessonBookmark(loadLessonBookmarks(userScope), bookmarkKey);
                  saveLessonBookmarks(userScope, next);
                  setIsBookmarked(false);
                  setNoteDraft("");
                  setNoteOpen(false);
                }}
                className="inline-flex items-center min-h-[36px] px-2 py-1 text-[10.5px] font-bold text-rose-600 hover:underline cursor-pointer"
              >
                Remove Bookmark
              </button>
            )}
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              enterKeyHint="done"
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Write 1 line to remember before interviews..."
              className="rl-input min-h-[44px] sm:min-h-0 sm:!h-8 text-base sm:text-xs flex-1 min-w-0 bg-[var(--surface)]"
            />
            <button
              type="button"
              onClick={() => handleSaveBookmarkNote(false)}
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-[var(--accent)] text-white px-3 min-h-[44px] sm:min-h-0 sm:h-8 text-xs font-extrabold cursor-pointer shrink-0"
            >
              {noteSavedToast ? <Check className="h-3.5 w-3.5" /> : null}
              {noteSavedToast ? "Saved!" : "Save Note"}
            </button>
          </div>
        </section>
      )}

      {/* 3-Panel Visual Mental Model Strip (Problem -> Mechanism -> Result) */}
      <div
        aria-label="3-step visual mental model"
        className="grid grid-cols-3 gap-1.5 rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)] p-2 text-center"
      >
        {[
          { step: "1", label: "Input", colorVar: "var(--blue)", note: isSql ? "Table rows" : "Raw data" },
          { step: "2", label: "Rule", colorVar: "var(--accent)", note: isSql ? "Filter / join" : "Core step" },
          { step: "3", label: "Output", colorVar: "var(--success)", note: isSql ? "Clean result" : "Safe answer" },
        ].map((item) => (
          <div
            key={item.step}
            className="min-w-0 rounded-lg border border-[var(--line-soft)] bg-[var(--surface)] px-1.5 py-2 space-y-0.5"
          >
            <div
              className="mx-auto inline-flex h-5 w-5 items-center justify-center rounded-full font-mono text-[10px] font-black text-white"
              style={{ backgroundColor: item.colorVar }}
            >
              {item.step}
            </div>
            <div className="font-mono text-[10px] font-black text-[var(--ink)] truncate">
              {item.label}
            </div>
            <div className="text-[9.5px] font-semibold text-[var(--ink-3)] truncate">
              {item.note}
            </div>
          </div>
        ))}
      </div>

      {/* SECTION 0: Plain "What Is This?" Intro (Mobile 360px + Desktop) */}
      <section className="rounded-xl border border-teal-500/25 bg-gradient-to-br from-teal-500/[0.06] via-[var(--surface)] to-[var(--surface)] p-3.5 space-y-2 shadow-[var(--sh-sm)] min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-teal-600 text-white font-mono text-[10px] font-black shrink-0">
            0
          </span>
          <p className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-teal-700 dark:text-teal-300 min-w-0 break-words">
            What Is This? (In Plain Words)
          </p>
        </div>
        <div className="space-y-1.5 pl-0 sm:pl-7 min-w-0">
          <p className="text-[12.5px] font-bold text-[var(--ink)] leading-relaxed break-words">
            {stripBackticks(deepExamples.whatIsIt)}
          </p>
          <p className="text-[11.5px] font-medium text-[var(--ink-2)] leading-relaxed break-words">
            <strong className="text-teal-700 dark:text-teal-300">Why teams use it:</strong>{" "}
            {stripBackticks(deepExamples.whyTeamsUseIt)}
          </p>
        </div>
      </section>

      {/* SECTION 1: Plain Real-Life Picture (Indigo Accent Card) */}
      <section className="rounded-xl border border-[#4F46E5]/25 bg-gradient-to-br from-[#4F46E5]/[0.06] via-[var(--surface)] to-[var(--surface)] p-3.5 space-y-1.5 shadow-[var(--sh-sm)]">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#4F46E5] text-white font-mono text-[10px] font-black shrink-0">
            1
          </span>
          <p className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#4F46E5] dark:text-[#A5B4FC]">
            Real-Life Picture (Why This Matters)
          </p>
        </div>
        <p className="text-[12.5px] font-semibold text-[var(--ink)] leading-relaxed break-words pl-0 sm:pl-7">
          {stripBackticks(deepExamples.analogy)}
        </p>
      </section>

      {/* SECTION 2: Interactive Live Input Explorer (Cyan / Sky Accent Card) */}
      <section className="rounded-xl border border-sky-500/25 bg-[var(--surface)] p-3.5 space-y-2.5 shadow-[var(--sh-sm)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-sky-600 text-white font-mono text-[10px] font-black shrink-0">
              2
            </span>
            <p className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-sky-700 dark:text-sky-300 flex items-center gap-1">
              <Play className="h-3 w-3" />
              Try Inputs Live (Tap to Compare)
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
          {zeroPack.tryCases.map((tc) => (
            <button
              key={tc.id}
              type="button"
              onClick={() => setActiveTryId(tc.id)}
              className={`min-h-[44px] sm:min-h-[36px] rounded-lg border px-2.5 py-1.5 text-[11px] font-bold text-left sm:text-center cursor-pointer transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.98] ${
                activeTryId === tc.id
                  ? "border-[#4F46E5] bg-[#4F46E5] text-white shadow-sm"
                  : "border-[var(--line-soft)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:border-[#4F46E5]/40 hover:text-[var(--ink)]"
              }`}
            >
              {tc.label}
            </button>
          ))}
        </div>
        <div className="rounded-lg border border-[var(--line-soft)] bg-[var(--paper-2)] p-3 space-y-1.5 text-[11.5px] min-w-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="rounded-md bg-[var(--surface)] border border-[var(--line-soft)] px-2.5 py-1.5 min-w-0 overflow-x-auto">
              <span className="block font-mono text-[9.5px] font-bold uppercase text-[var(--ink-3)]">Input</span>
              <span className="font-mono text-[11px] font-semibold text-[var(--ink)] break-words">
                {activeTryCase.sampleInput}
              </span>
            </div>
            <div className="rounded-md bg-[#4F46E5]/[0.07] border border-[#4F46E5]/20 px-2.5 py-1.5 min-w-0 overflow-x-auto">
              <span className="block font-mono text-[9.5px] font-bold uppercase text-[#4F46E5] dark:text-[#A5B4FC]">Output / Result</span>
              <span className="font-mono text-[11px] font-bold text-[#4F46E5] dark:text-[#A5B4FC] break-words">
                {activeTryCase.sampleOutput}
              </span>
            </div>
          </div>
          <p className="text-[11.5px] text-[var(--ink-2)] leading-relaxed break-words pt-0.5">
            {stripBackticks(activeTryCase.explanation)}
          </p>
        </div>
      </section>

      {/* SECTION 3: Visual Examples, Symbols & Key Rules (Emerald / Violet Separated Cards) */}
      <section className="rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] p-3.5 space-y-3 shadow-[var(--sh-sm)]">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white font-mono text-[10px] font-black shrink-0">
            3
          </span>
          <p className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
            <Layers className="h-3 w-3" />
            Core Examples &amp; Key Rules
          </p>
        </div>

        {/* Symbol & Keyword Visual Chips */}
        {zeroPack.symbols.length > 0 && (
          <div className="space-y-1.5">
            <p className="font-mono text-[9.5px] font-bold uppercase tracking-wider text-[var(--ink-3)]">
              Plain Symbol Translator (What Each Word / Sign Means)
            </p>
            <div className="grid grid-cols-1 gap-2">
              {zeroPack.symbols.map((sym) => (
                <div
                  key={sym.token}
                  className="rounded-lg border border-[var(--line-soft)] bg-[var(--paper-2)] px-3 py-2 text-[11.5px] leading-snug min-w-0 flex flex-col items-start gap-1"
                >
                  <span className="inline-flex max-w-full break-words rounded bg-[#4F46E5]/12 px-1.5 py-0.5 font-mono text-[10.5px] font-extrabold text-[#4F46E5] dark:text-[#A5B4FC]">
                    {sym.token}
                  </span>
                  <span className="text-[var(--ink-2)] break-words w-full">{sym.meaning}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Stacked Full-Width Examples (prevents cramped narrow columns & header truncation) */}
        <div className="grid grid-cols-1 gap-2">
          {deepExamples.examples.map((ex, idx) => (
            <div
              key={ex.label}
              className="rounded-lg border border-[var(--line-soft)] bg-[var(--paper-2)]/70 p-2.5 space-y-1 min-w-0"
            >
              <p className="font-mono text-[9.5px] font-extrabold uppercase tracking-wide text-[#4F46E5] dark:text-[#A5B4FC] break-words">
                Example {idx + 1} · {ex.label}
              </p>
              <p className="text-[11.5px] font-medium text-[var(--ink)] leading-relaxed break-words">
                {stripBackticks(ex.detail)}
              </p>
            </div>
          ))}
        </div>

        {/* Key Rules Checklist */}
        {deepExamples.checklist.length > 0 && (
          <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/[0.05] p-2.5 space-y-1.5">
            <p className="font-mono text-[9.5px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              Remember These Rules
            </p>
            <ul className="space-y-1 text-[11.5px] text-[var(--ink)] leading-snug">
              {deepExamples.checklist.map((rule) => (
                <li key={rule} className="flex items-start gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span className="min-w-0 break-words">{stripBackticks(rule)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Common Mistake Callout */}
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/[0.08] px-3 py-2 flex items-start gap-2 text-[11.5px] text-[var(--ink)]">
          <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <span className="min-w-0 break-words">
            <strong className="text-amber-800 dark:text-amber-300">Common Mistake:</strong> {stripBackticks(deepExamples.mistake)}
          </span>
        </div>

        {matchedTerms.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-[var(--line-soft)]">
            <p className="inline-flex items-center gap-1.5 font-mono text-[9.5px] font-extrabold uppercase tracking-wider text-[var(--ink-3)]">
              <Lightbulb className="h-3 w-3 text-[#4F46E5] shrink-0" />
              Quick Vocabulary
            </p>
            <div className="grid grid-cols-1 gap-1.5">
              {matchedTerms.map((t) => (
                <div
                  key={t.term}
                  className="rounded-lg bg-[var(--paper-2)] px-2.5 py-1.5 text-[11.5px] text-[var(--ink-2)] leading-snug break-words"
                >
                  <strong className="text-[var(--ink)]">{t.term}:</strong>{" "}
                  {stripBackticks(t.meaning)}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* SECTION 4: Quick 10-Second Interactive Check */}
      <section className="rounded-xl border border-violet-500/25 bg-[var(--surface)] p-3.5 space-y-2.5 shadow-[var(--sh-sm)]">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-violet-600 text-white font-mono text-[10px] font-black shrink-0">
            4
          </span>
          <p className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-violet-700 dark:text-violet-300 flex items-center gap-1">
            <Compass className="h-3 w-3" />
            Quick 10-Second Check · Did This Click?
          </p>
        </div>
        <p className="text-xs font-bold text-[var(--ink)] leading-snug break-words">
          {zeroPack.quickCheck.question}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {zeroPack.quickCheck.options.map((opt, idx) => {
            const picked = quickAnswerIdx === idx;
            const isCorrect = idx === zeroPack.quickCheck.correctIdx;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => setQuickAnswerIdx(idx)}
                className={`min-h-[44px] sm:min-h-[36px] rounded-lg border px-2.5 py-1.5 text-[11px] font-bold text-left flex items-center gap-1.5 cursor-pointer transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.98] ${
                  picked
                    ? isCorrect
                      ? "border-emerald-500 bg-emerald-500/12 text-emerald-800 dark:text-emerald-200"
                      : "border-rose-500 bg-rose-500/10 text-rose-800 dark:text-rose-200"
                    : "border-[var(--line-soft)] bg-[var(--paper-2)] text-[var(--ink)] hover:border-[#4F46E5]/50"
                }`}
              >
                {picked ? (
                  isCorrect ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
                  )
                ) : null}
                <span className="min-w-0 break-words">{opt}</span>
              </button>
            );
          })}
        </div>
        {quickAnswerIdx !== null && (
          <div className="rounded-lg border border-[var(--line-soft)] bg-[var(--paper-2)] px-3 py-2 text-[11.5px] font-medium text-[var(--ink-2)] leading-snug break-words">
            <strong className="text-[var(--ink)]">
              {quickAnswerIdx === zeroPack.quickCheck.correctIdx
                ? "Spot on! "
                : "Good try — remember: "}
            </strong>
            {zeroPack.quickCheck.explanation}
          </div>
        )}
      </section>

      {aiReply && (
        <div className="rounded-xl border border-[#4F46E5]/30 border-l-4 border-l-[#4F46E5] bg-[var(--surface)] p-3.5 space-y-2 text-[11.5px] shadow-[var(--sh-sm)]">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <strong className="text-[var(--ink)]">{stripBackticks(aiReply.headline)}</strong>
            <AiSourceBadge
              aiSource={aiReply.aiSource ?? (aiReply.source === "groq" ? "cloud_pool" : aiReply.source === "personal_key" ? "personal_key" : "builtin")}
              personalKeyError={aiReply.personalKeyError}
              compact
            />
          </div>
          <p className="text-[var(--ink-2)] leading-relaxed">{stripBackticks(aiReply.analogy)}</p>
          {aiReply.examples.map((ex) => (
            <div key={ex.label} className="rounded-lg bg-[var(--paper-2)] px-2.5 py-1.5 text-[var(--ink-2)] break-words">
              <strong className="text-[var(--ink)]">{ex.label}:</strong> {stripBackticks(ex.detail)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
