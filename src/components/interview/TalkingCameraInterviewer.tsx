"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Clock,
  FileText,
  KeyRound,
  Loader2,
  Mic,
  Pin,
  Sparkles,
  Square,
  Upload,
  Video,
} from "lucide-react";
import {
  AI_KEY_UPDATED_EVENT,
  type PersonalAiKeyMetaClient,
} from "../roleloop/PersonalAiKeyModal";
import { InterviewAiKeyGate } from "./InterviewAiKeyGate";
import { GeminiLiveVoiceStage } from "./GeminiLiveVoiceStage";
import { HairlineFigure } from "../ui/HairlineFigure";
import {
  buildSessionNumberMap,
  CAMERA_LIMITS,
  COMPANY_BAR_OPTIONS,
  HR_FOCUS_TOPICS,
  INTERVIEW_DIFFICULTY_OPTIONS,
  INTERVIEW_PERSONAS,
  TARGET_ROLE_PRESETS,
  TECH_FOCUS_TOPICS,
  type CameraQuotaInfo,
  type CompanyBarId,
  type ConfidenceLevel,
  type FixItCard,
  type InterviewDifficulty,
  type InterviewPersonaId,
  type InterviewTurnRecord,
  type VideoSubmissionRecord,
} from "../../domain/camera-types";
import { Button, Card, Label } from "../roleloop/ui";
import {
  CameraReplayScorecard,
  getDifficultyLabel,
  getFocusTopicLabel,
} from "./CameraReplayScorecard";
import {
  InterviewerTile,
  type InterviewerState,
  type MouthFrame,
} from "./InterviewerTile";

const RETRY_CARD_STORAGE_KEY = "roleloop_camera_retry_card_v1";

type SessionPhase =
  | "setup"
  | "loading_prompt"
  | "ai_speaking"
  | "prep"
  | "answering"
  | "processing_turn"
  | "uploading"
  | "review";

interface SpeechRecLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SavedInterviewItem {
  submission: VideoSubmissionRecord;
  turns: InterviewTurnRecord[];
  playbackUrl: string | null;
  localPreviewUrl?: string | null;
}

function pickClearEnglishVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  return (
    voices.find((v) => v.lang === "en-IN" && /natural|google|microsoft|rishi|heera|neerja/i.test(v.name)) ||
    voices.find((v) => v.lang === "en-IN") ||
    voices.find((v) => /en-GB/i.test(v.lang) && /google|natural|microsoft/i.test(v.name)) ||
    voices.find((v) => /en-US/i.test(v.lang) && /google|natural|samantha|aria/i.test(v.name)) ||
    voices.find((v) => v.lang.startsWith("en")) ||
    null
  );
}

function pickSupportedRecorderMime(cameraOn: boolean): string {
  if (typeof window === "undefined" || typeof MediaRecorder === "undefined") {
    return cameraOn ? "video/webm" : "audio/webm";
  }
  const candidates = cameraOn
    ? [
        "video/webm;codecs=vp8,opus",
        "video/webm;codecs=vp9,opus",
        "video/webm",
        "video/mp4",
      ]
    : ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];

  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return cameraOn ? "video/webm" : "audio/webm";
}

export function TalkingCameraInterviewer() {
  // Mandatory BYOK AI Key Gate state (ensures real-time dynamic AI interviews at ₹0 server cost)
  const [aiKeyChecked, setAiKeyChecked] = useState(false);
  const [aiKeyMeta, setAiKeyMeta] = useState<PersonalAiKeyMetaClient | null>(null);
  const [showKeyEditor, setShowKeyEditor] = useState(false);
  const [activeAiLabel, setActiveAiLabel] = useState<string | null>(null);

  const [personaId, setPersonaId] = useState<InterviewPersonaId>("arjun");
  const [confidenceLevel, setConfidenceLevel] = useState<ConfidenceLevel>("audio_only");
  const [focusTopics, setFocusTopics] = useState<string[]>(["java", "sql"]);
  const [difficulty, setDifficulty] = useState<InterviewDifficulty>("beginner");
  const [companyBar, setCompanyBar] = useState<CompanyBarId>("service");
  const [targetRole, setTargetRole] = useState("Java Backend Fresher");
  const [customRoleMode, setCustomRoleMode] = useState(false);
  const [questionCount, setQuestionCount] = useState<5 | 10>(10);
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [resumeText, setResumeText] = useState("");
  const [showPasteResume, setShowPasteResume] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);
  const [pendingRetryCard, setPendingRetryCard] = useState<FixItCard | null>(null);
  const [useGeminiLive, setUseGeminiLive] = useState(true);
  const [geminiLiveActive, setGeminiLiveActive] = useState(false);
  const [phase, setPhase] = useState<SessionPhase>("setup");
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);

  // Active interview state
  const [nonceId, setNonceId] = useState<string | null>(null);
  const [activeSessionNumber, setActiveSessionNumber] = useState<number | null>(null);
  const [turnNumber, setTurnNumber] = useState(1);
  const [maxTurns, setMaxTurns] = useState(CAMERA_LIMITS.MAX_TURNS);
  const [currentQuestion, setCurrentQuestion] = useState("");
  const [liveTranscript, setLiveTranscript] = useState("");
  const [prepLeft, setPrepLeft] = useState(CAMERA_LIMITS.PREP_SECONDS);
  const [answerSec, setAnswerSec] = useState(0);
  const [silenceCountdown, setSilenceCountdown] = useState<number | null>(null);
  const [micLevel, setMicLevel] = useState(0);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);
  const [mouthFrame, setMouthFrame] = useState<MouthFrame>("closed");
  const [interviewerState, setInterviewerState] = useState<InterviewerState>("idle");
  const [resumeBadge, setResumeBadge] = useState<string | null>(null);
  const [tabSwitches, setTabSwitches] = useState(0);
  const [liveTip, setLiveTip] = useState<string | null>(null);
  const [rewindPrompt, setRewindPrompt] = useState<{ turnNumber: number; questionText: string; hint: string; prevScore: number } | null>(null);
  const [showCodePad, setShowCodePad] = useState(false);
  const [codeSnippet, setCodeSnippet] = useState("");
  const [turnHistory, setTurnHistory] = useState<Array<{ turnNumber: number; questionText: string; timestampSec: number }>>([]);

  // Library / replay
  const [studentName, setStudentName] = useState<string | null>(null);
  const [quota, setQuota] = useState<CameraQuotaInfo | null>(null);
  const [savedItems, setSavedItems] = useState<SavedInterviewItem[]>([]);
  const [activeResult, setActiveResult] = useState<SavedInterviewItem | null>(null);

  // Refs for cleanup (ALWAYS stop all tracks on unmount/close!)
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fullRecorderRef = useRef<MediaRecorder | null>(null);
  const fullChunksRef = useRef<Blob[]>([]);
  const turnRecorderRef = useRef<MediaRecorder | null>(null);
  const turnChunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<SpeechRecLike | null>(null);
  const sessionStartMsRef = useRef<number>(0);
  const turnStartOffsetRef = useRef<number>(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number>(0);
  const activeAudioElRef = useRef<HTMLAudioElement | null>(null);
  const mouthIntervalRef = useRef<number | null>(null);
  // Stale-closure-proof refs for live STT & 4.5s silence auto-submit
  const liveTranscriptRef = useRef<string>("");
  const isAnsweringRef = useRef<boolean>(false);
  const committedTranscriptRef = useRef<string>("");
  const turnInterimRef = useRef<string>("");
  const allTranscriptsRef = useRef<Array<{ turnNumber: number; questionText: string; answerText: string }>>([]);
  const finishingTurnRef = useRef<boolean>(false);
  const silenceRafRef = useRef<number>(0);
  const silenceCtxRef = useRef<AudioContext | null>(null);
  const finishTurnFnRef = useRef<() => Promise<void>>(async () => {});
  const turnAbortRef = useRef<AbortController | null>(null);
  const isRetryRef = useRef<boolean>(false);
  const deepgramAvailableRef = useRef<boolean>(false);
  const lastSpeechActivityRef = useRef<number>(0);
  const showCodePadRef = useRef<boolean>(false);
  showCodePadRef.current = showCodePad;

  const stopMouthAnimation = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (mouthIntervalRef.current) {
      window.clearInterval(mouthIntervalRef.current);
      mouthIntervalRef.current = null;
    }
    if (activeAudioElRef.current) {
      activeAudioElRef.current.pause();
      activeAudioElRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => null);
      audioCtxRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setMouthFrame("closed");
  }, []);

  const stopSilenceMonitor = useCallback(() => {
    if (silenceRafRef.current) {
      cancelAnimationFrame(silenceRafRef.current);
      silenceRafRef.current = 0;
    }
    if (silenceCtxRef.current) {
      void silenceCtxRef.current.close().catch(() => null);
      silenceCtxRef.current = null;
    }
    setSilenceCountdown(null);
    setMicLevel(0);
  }, []);

  const stopAllMedia = useCallback(() => {
    isAnsweringRef.current = false;
    if (turnAbortRef.current) {
      turnAbortRef.current.abort();
      turnAbortRef.current = null;
    }
    stopSilenceMonitor();
    stopMouthAnimation();
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
    try {
      if (turnRecorderRef.current && turnRecorderRef.current.state !== "inactive") {
        turnRecorderRef.current.stop();
      }
    } catch {
      // ignore
    }
    try {
      if (fullRecorderRef.current && fullRecorderRef.current.state !== "inactive") {
        fullRecorderRef.current.stop();
      }
    } catch {
      // ignore
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => null);
      audioCtxRef.current = null;
    }
  }, [stopMouthAnimation, stopSilenceMonitor]);

  const sessionNumberMap = useMemo(
    () => buildSessionNumberMap(savedItems.map((it) => it.submission)),
    [savedItems]
  );

  // Guaranteed cleanup on unmount
  useEffect(() => {
    return () => {
      stopAllMedia();
    };
  }, [stopAllMedia]);

  // Track visibilitychange privately (never auto-shame publicly)
  useEffect(() => {
    if (phase === "setup" || phase === "review") return;
    const onVis = () => {
      if (document.hidden) setTabSwitches((n) => n + 1);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [phase]);

  // Load saved interviews + quota
  const loadMyInterviews = useCallback(async () => {
    try {
      const res = await fetch("/api/camera/mine", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as {
        studentName?: string | null;
        quota?: CameraQuotaInfo;
        items?: SavedInterviewItem[];
      };
      if (json.studentName) setStudentName(json.studentName);
      if (json.quota) setQuota(json.quota);
      if (Array.isArray(json.items)) setSavedItems(json.items);
    } catch {
      // ignore unauth/offline
    }
  }, []);

  useEffect(() => {
    void loadMyInterviews();
    let mounted = true;
    fetch("/api/ai-key", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((meta: PersonalAiKeyMetaClient | null) => {
        if (!mounted) return;
        setAiKeyMeta(meta);
        setAiKeyChecked(true);
      })
      .catch(() => {
        if (!mounted) return;
        setAiKeyChecked(true);
      });

    const onKeyUpdated = (ev: Event) => {
      const custom = ev as CustomEvent<PersonalAiKeyMetaClient>;
      if (custom.detail) {
        setAiKeyMeta(custom.detail);
        setShowKeyEditor(false);
      } else {
        void fetch("/api/ai-key", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then((m: PersonalAiKeyMetaClient | null) => {
            if (m) setAiKeyMeta(m);
          })
          .catch(() => null);
      }
    };
    window.addEventListener(AI_KEY_UPDATED_EVENT, onKeyUpdated);

    // Pick up any Retry This Question action triggered from /interviews/[id]
    try {
      const raw = sessionStorage.getItem(RETRY_CARD_STORAGE_KEY);
      if (raw) {
        sessionStorage.removeItem(RETRY_CARD_STORAGE_KEY);
        const parsed = JSON.parse(raw) as {
          card?: FixItCard;
          personaId?: InterviewPersonaId;
        };
        if (parsed.personaId === "arjun" || parsed.personaId === "meera") {
          setPersonaId(parsed.personaId);
        }
        if (parsed.card?.retryPrompt) {
          setPendingRetryCard(parsed.card);
        }
      }
    } catch {
      // ignore storage errors
    }

    return () => {
      mounted = false;
      window.removeEventListener(AI_KEY_UPDATED_EVENT, onKeyUpdated);
    };
  }, [loadMyInterviews]);

  function handleSelectPersona(nextId: InterviewPersonaId) {
    setPersonaId(nextId);
    setFocusTopics(nextId === "meera" ? ["hr_intro", "hr_teamwork"] : ["java", "sql"]);
  }

  function handlePrimaryTopicChange(nextPrimary: string) {
    setFocusTopics((prev) => {
      const secondary = prev[1] && prev[1] !== nextPrimary ? prev[1] : undefined;
      return secondary ? [nextPrimary, secondary] : [nextPrimary];
    });
  }

  function handleSecondaryTopicChange(nextSecondary: string) {
    setFocusTopics((prev) => {
      const primary = prev[0] || (personaId === "meera" ? "hr_intro" : "java");
      if (!nextSecondary || nextSecondary === primary) return [primary];
      return [primary, nextSecondary];
    });
  }

  // Prep countdown -> automatically begins answering phase
  useEffect(() => {
    if (phase !== "prep") return;
    if (prepLeft <= 0) {
      startAnsweringTurn();
      return;
    }
    const t = window.setTimeout(() => setPrepLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, prepLeft]);

  // Answer timer (30-60s guide)
  useEffect(() => {
    if (phase !== "answering") return;
    const t = window.setInterval(() => {
      setAnswerSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(t);
  }, [phase]);

  // Play TTS with AnalyserNode volume-synced 3-frame mouth swap (stops cleanly on end!)
  const speakQuestion = useCallback(
    async (
      text: string,
      tts: { audioUrl?: string | null; audioDataUrl?: string | null; provider?: string } | undefined,
      onDone: () => void
    ) => {
      stopMouthAnimation();
      setInterviewerState("speaking");

      if (muted) {
        // Speakerless / muted mode: keep captions readable for 2s then continue
        window.setTimeout(() => {
          setMouthFrame("closed");
          onDone();
        }, 1800);
        return;
      }

      const audioSrc = tts?.audioUrl || tts?.audioDataUrl;
      if (audioSrc && typeof window !== "undefined") {
        try {
          const audio = new Audio(audioSrc);
          audio.crossOrigin = "anonymous";
          activeAudioElRef.current = audio;

          const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const source = ctx.createMediaElementSource(audio);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          source.connect(analyser);
          analyser.connect(ctx.destination);
          const buf = new Uint8Array(analyser.frequencyBinCount);

          const tick = () => {
            if (!activeAudioElRef.current || activeAudioElRef.current.paused) {
              setMouthFrame("closed");
              return;
            }
            analyser.getByteFrequencyData(buf);
            let sum = 0;
            for (let i = 0; i < buf.length; i++) sum += buf[i];
            const avg = sum / buf.length;
            setMouthFrame(avg > 42 ? "open" : avg > 16 ? "half_open" : "closed");
            rafRef.current = requestAnimationFrame(tick);
          };

          audio.onended = () => {
            stopMouthAnimation();
            onDone();
          };
          audio.onerror = () => {
            stopMouthAnimation();
            onDone();
          };
          await audio.play();
          rafRef.current = requestAnimationFrame(tick);
          return;
        } catch {
          stopMouthAnimation();
        }
      }

      // Free browser Web Speech API fallback (works on lab PCs & when DEEPGRAM_API_KEY is unset)
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        try {
          const utter = new SpeechSynthesisUtterance(text);
          const clearVoice = pickClearEnglishVoice();
          if (clearVoice) {
            utter.voice = clearVoice;
            utter.lang = clearVoice.lang;
          } else {
            utter.lang = "en-IN";
          }
          utter.rate = 0.88;
          utter.pitch = 1.0;
          let step = 0;
          mouthIntervalRef.current = window.setInterval(() => {
            step = (step + 1) % 3;
            setMouthFrame(step === 0 ? "closed" : step === 1 ? "half_open" : "open");
          }, 150);
          utter.onend = () => {
            stopMouthAnimation();
            onDone();
          };
          utter.onerror = () => {
            stopMouthAnimation();
            onDone();
          };
          window.speechSynthesis.speak(utter);
          return;
        } catch {
          stopMouthAnimation();
        }
      }

      window.setTimeout(() => {
        setMouthFrame("closed");
        onDone();
      }, 1500);
    },
    [muted, stopMouthAnimation]
  );

  function startLiveSpeechCaptionHelper() {
    if (typeof window === "undefined") return;
    const W = window as unknown as {
      SpeechRecognition?: new () => SpeechRecLike;
      webkitSpeechRecognition?: new () => SpeechRecLike;
    };
    const Rec = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!Rec) {
      setSpeechNotice("Live captions need Chrome or Edge. You can type your answer below.");
      return;
    }
    setSpeechNotice(null);
    committedTranscriptRef.current = liveTranscriptRef.current;
    let activeLang = "en-IN";
    let interimBuffer = "";
    let fatalError = false;
    let restartCount = 0;

    const launch = () => {
      if (!isAnsweringRef.current || fatalError) return;
      try {
        const rec = new Rec();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = activeLang;
        interimBuffer = "";

        rec.onresult = (ev) => {
          let finalChunk = "";
          let interimChunk = "";
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const res = ev.results[i];
            const txt = res[0]?.transcript ?? "";
            if (res.isFinal) {
              finalChunk += (finalChunk ? " " : "") + txt.trim();
            } else {
              interimChunk += (interimChunk ? " " : "") + txt.trim();
            }
          }
          if (finalChunk) {
            committedTranscriptRef.current = (
              committedTranscriptRef.current +
              (committedTranscriptRef.current ? " " : "") +
              finalChunk
            ).trim();
          }
          interimBuffer = interimChunk;
          turnInterimRef.current = interimChunk;
          const combined = (
            committedTranscriptRef.current +
            (interimChunk ? " " + interimChunk : "")
          ).trim();
          if (combined) {
            liveTranscriptRef.current = combined;
            // Every recognized word (interim or final) is active speech — never cut off mid-sentence
            lastSpeechActivityRef.current = Date.now();
            setLiveTranscript(combined);
            setSpeechNotice(null);
          }
        };

        rec.onerror = (ev) => {
          const code = ev?.error ?? "";
          if (code === "not-allowed" || code === "service-not-allowed") {
            fatalError = true;
            setSpeechNotice(
              "Speech-to-text blocked by browser. Allow Microphone in address bar, or type your answer below."
            );
          } else if (code === "audio-capture") {
            fatalError = true;
            setSpeechNotice("No working microphone detected. Check mic selection or type below.");
          } else if (code === "language-not-supported" && activeLang === "en-IN") {
            activeLang = "en-US";
          } else if (code === "network") {
            setSpeechNotice(
              "Browser speech service offline (Chrome needs internet for live text). Audio still records, or type your answer below."
            );
          }
        };

        rec.onend = () => {
          // Preserve any unfinalized interim text before restarting so words are NEVER lost!
          if (interimBuffer.trim()) {
            committedTranscriptRef.current = (
              committedTranscriptRef.current +
              (committedTranscriptRef.current ? " " : "") +
              interimBuffer.trim()
            ).trim();
            liveTranscriptRef.current = committedTranscriptRef.current;
            setLiveTranscript(committedTranscriptRef.current);
            interimBuffer = "";
            turnInterimRef.current = "";
          }
          // Chrome stops SpeechRecognition on short pauses — restart cleanly while still answering!
          if (isAnsweringRef.current && !fatalError && recognitionRef.current === rec && restartCount < 30) {
            restartCount += 1;
            window.setTimeout(launch, 150);
          }
        };

        rec.start();
        recognitionRef.current = rec;
      } catch {
        setSpeechNotice("Live speech text unavailable right now — you can type your answer below.");
      }
    };
    launch();
  }

  function startSilenceAutoSubmitMonitor() {
    stopSilenceMonitor();
    const stream = streamRef.current;
    if (!stream || typeof window === "undefined") return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      if (ctx.state === "suspended") {
        void ctx.resume().catch(() => null);
      }
      silenceCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      src.connect(analyser);
      const timeBuf = new Uint8Array(analyser.fftSize);

      let lastSpeechMs = Date.now();
      lastSpeechActivityRef.current = lastSpeechMs;
      let lastShownSec = -1;
      let lastLevelUpdate = 0;

      const check = () => {
        if (!isAnsweringRef.current || finishingTurnRef.current) return;
        // Time-domain RMS detects soft laptop/lab mics far better than averaging dead high-freq FFT bins
        analyser.getByteTimeDomainData(timeBuf);
        let sqSum = 0;
        for (let i = 0; i < timeBuf.length; i++) {
          const norm = (timeBuf[i]! - 128) / 128;
          sqSum += norm * norm;
        }
        const rms = Math.sqrt(sqSum / timeBuf.length);
        const now = Date.now();

        if (now - lastLevelUpdate > 80) {
          lastLevelUpdate = now;
          setMicLevel(Math.min(100, Math.round(rms * 420)));
        }

        if (lastSpeechActivityRef.current > lastSpeechMs) {
          lastSpeechMs = lastSpeechActivityRef.current;
        }

        const transcriptText = liveTranscriptRef.current.trim();
        const wordCount = transcriptText ? transcriptText.split(/\s+/).length : 0;
        const hasCapturedWords = transcriptText.length >= 3;
        if (rms > 0.025) {
          lastSpeechMs = now;
          lastSpeechActivityRef.current = now;
          if (lastShownSec !== -1) {
            lastShownSec = -1;
            setSilenceCountdown(null);
          }
        } else if (hasCapturedWords) {
          // Give extra grace time when the student has spoken only a few words (mid-sentence pause) or has Code/SQL pad open
          const silenceLimitMs = showCodePadRef.current
            ? 8_000
            : wordCount < 8
              ? 6_000
              : CAMERA_LIMITS.SILENCE_AUTO_STOP_MS;
          const silentMs = now - lastSpeechMs;
          if (silentMs >= silenceLimitMs) {
            setSilenceCountdown(null);
            void finishTurnFnRef.current();
            return;
          }
          if (silentMs >= 2_000) {
            const leftSec = Math.max(
              1,
              Math.ceil((silenceLimitMs - silentMs) / 1000)
            );
            if (leftSec !== lastShownSec) {
              lastShownSec = leftSec;
              setSilenceCountdown(leftSec);
            }
          }
        } else {
          // Reset timer while waiting for first real spoken words
          lastSpeechMs = now;
          if (lastShownSec !== -1) {
            lastShownSec = -1;
            setSilenceCountdown(null);
          }
        }
        silenceRafRef.current = requestAnimationFrame(check);
      };
      silenceRafRef.current = requestAnimationFrame(check);
    } catch {
      // Non-fatal — manual Next Question button still works
    }
  }

  function startAnsweringTurn() {
    stopMouthAnimation();
    finishingTurnRef.current = false;
    isAnsweringRef.current = true;
    liveTranscriptRef.current = "";
    committedTranscriptRef.current = "";
    turnInterimRef.current = "";
    setPhase("answering");
    setInterviewerState("listening");
    setAnswerSec(0);
    setLiveTranscript("");
    setSilenceCountdown(null);
    turnStartOffsetRef.current = Math.max(0, Math.round((Date.now() - sessionStartMsRef.current) / 1000));

    // Start short per-turn audio clip recorder for Deepgram Nova-3
    turnChunksRef.current = [];
    const stream = streamRef.current;
    if (stream && typeof MediaRecorder !== "undefined") {
      try {
        const audioOnlyStream = new MediaStream(stream.getAudioTracks());
        const mime = pickSupportedRecorderMime(false);
        const tr = new MediaRecorder(audioOnlyStream, {
          mimeType: MediaRecorder.isTypeSupported(mime) ? mime : undefined,
          audioBitsPerSecond: 48_000,
        });
        tr.ondataavailable = (ev) => {
          if (ev.data.size > 0) turnChunksRef.current.push(ev.data);
        };
        tr.start(500);
        turnRecorderRef.current = tr;
      } catch {
        // Fallback to browser SpeechRecognition transcript
      }
    }
    startLiveSpeechCaptionHelper();
    startSilenceAutoSubmitMonitor();
  }

  async function startSession(options?: { retryCard?: FixItCard }) {
    setError(null);
    setActiveResult(null);
    setTabSwitches(0);
    setLiveTip(null);
    setRewindPrompt(null);
    setShowCodePad(false);
    setCodeSnippet("");
    setTurnHistory([]);
    allTranscriptsRef.current = [];
    const useLevel: ConfidenceLevel = options?.retryCard ? "audio_only" : confidenceLevel;
    const cameraOn = useLevel === "camera_verified";
    if (options?.retryCard) {
      setConfidenceLevel("audio_only");
    }

    setPhase("loading_prompt");
    setInterviewerState("thinking");

    // Launch camera/mic permission request AND server prompt/TTS generation in parallel!
    const constraints: MediaStreamConstraints = cameraOn
      ? {
          video: { width: { ideal: 640, max: 854 }, height: { ideal: 480 }, facingMode: "user" },
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        }
      : {
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          video: false,
        };

    const form = new FormData();
    form.set("mode", INTERVIEW_PERSONAS[personaId].mode);
    form.set("confidenceLevel", useLevel);
    form.set("focusTopics", JSON.stringify(focusTopics));
    form.set("difficulty", difficulty);
    form.set("companyBar", companyBar);
    if (targetRole.trim()) form.set("targetRole", targetRole.trim());
    form.set("questionCount", String(options?.retryCard ? 3 : questionCount));
    if (resumeText.trim()) form.set("resumeText", resumeText.trim());
    if (resumeFile) form.set("resumeFile", resumeFile);
    if (options?.retryCard) {
      setPendingRetryCard(null);
      form.set("retryPromptText", options.retryCard.retryPrompt);
      form.set("retryTrackId", options.retryCard.linkedTrackId);
      form.set("retryLessonSlug", options.retryCard.linkedLessonSlug);
    }

    const mediaPromise = navigator.mediaDevices.getUserMedia(constraints);
    const promptPromise = fetch("/api/camera/prompt", { method: "POST", body: form });

    try {
      const stream = await mediaPromise;
      streamRef.current = stream;
      if (cameraOn && liveVideoRef.current) {
        liveVideoRef.current.srcObject = stream;
        void liveVideoRef.current.play().catch(() => null);
      }

      // Start single continuous 1-take MediaRecorder (400-650 kbps video, 48 kbps opus)
      fullChunksRef.current = [];
      const fullMime = pickSupportedRecorderMime(cameraOn);
      const fr = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported(fullMime) ? fullMime : undefined,
        ...(cameraOn ? { videoBitsPerSecond: 500_000 } : {}),
        audioBitsPerSecond: 48_000,
      });
      fr.ondataavailable = (ev) => {
        if (ev.data.size > 0) fullChunksRef.current.push(ev.data);
      };
      fr.start(1000);
      fullRecorderRef.current = fr;
      sessionStartMsRef.current = Date.now();
    } catch {
      void promptPromise.catch(() => null);
      setError(
        cameraOn
          ? "Could not access camera/microphone. Check browser permissions or start with Audio-Only Practice."
          : "Could not access microphone. Allow microphone access and retry."
      );
      setPhase("setup");
      setInterviewerState("idle");
      return;
    }

    try {
      const res = await promptPromise;
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        nonceId?: string;
        sessionNumber?: number;
        maxTurns?: number;
        questionText?: string;
        prompt?: { prepSeconds?: number };
        tts?: { audioUrl?: string | null; audioDataUrl?: string | null; provider?: string };
        resumeDetected?: { skillsCount: number; projectsCount: number; skills: string[] } | null;
        capabilities?: { deepgramConfigured?: boolean; r2Configured?: boolean };
        error?: string;
      };
      if (!res.ok || !data.nonceId || !data.questionText) {
        stopAllMedia();
        setError(
          data.error ??
            `Could not start interview session (server returned HTTP ${res.status}).`
        );
        setPhase("setup");
        setInterviewerState("idle");
        return;
      }

      deepgramAvailableRef.current = Boolean(data.capabilities?.deepgramConfigured);
      isRetryRef.current = false;
      setNonceId(data.nonceId);
      setActiveSessionNumber(data.sessionNumber ?? savedItems.length + 1);
      setMaxTurns(data.maxTurns ?? CAMERA_LIMITS.MAX_TURNS);
      setTurnNumber(1);
      setCurrentQuestion(data.questionText);
      setTurnHistory([{ turnNumber: 1, questionText: data.questionText, timestampSec: 0 }]);
      setResumeBadge(
        data.resumeDetected
          ? `Tailored from ${data.resumeDetected.skillsCount} skills · ${data.resumeDetected.projectsCount} projects`
          : null
      );

      setPhase("ai_speaking");
      // Start answering immediately when Turn 1 finishes speaking (no extra 5s dead air)
      void speakQuestion(data.questionText, data.tts, () => {
        startAnsweringTurn();
      });
    } catch {
      stopAllMedia();
      setError("Network error starting interview.");
      setPhase("setup");
      setInterviewerState("idle");
    }
  }

  async function finishCurrentTurn() {
    if (!nonceId || finishingTurnRef.current) return;
    finishingTurnRef.current = true;
    isAnsweringRef.current = false;
    stopSilenceMonitor();
    setPhase("processing_turn");
    setInterviewerState("thinking");

    // Wait briefly (80ms when words already captured, 200ms otherwise) for Web Speech to flush final chunk
    const prevRec = recognitionRef.current;
    recognitionRef.current = null;
    if (prevRec) {
      const flushMs = liveTranscriptRef.current.trim().split(/\s+/).length >= 2 ? 80 : 200;
      await new Promise<void>((resolve) => {
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          resolve();
        };
        const prevEnd = prevRec.onend;
        prevRec.onend = () => {
          prevEnd?.();
          done();
        };
        try {
          prevRec.stop();
        } catch {
          done();
        }
        window.setTimeout(done, flushMs);
      });
    }

    const capturedTranscript = (
      liveTranscriptRef.current.trim() ||
      [committedTranscriptRef.current, turnInterimRef.current].filter(Boolean).join(" ").trim()
    );
    const capturedWords = capturedTranscript ? capturedTranscript.split(/\s+/).length : 0;
    const shouldSendAudio = capturedWords < 2;

    // Only await per-turn MediaRecorder flush when we actually need to upload audio to Deepgram;
    // otherwise stop it asynchronously so we hit /api/camera/next-turn immediately!
    let turnBlob: Blob | null = null;
    const tr = turnRecorderRef.current;
    if (shouldSendAudio) {
      turnBlob = await new Promise<Blob | null>((resolve) => {
        if (!tr || tr.state === "inactive") {
          resolve(turnChunksRef.current.length ? new Blob(turnChunksRef.current, { type: "audio/webm" }) : null);
          return;
        }
        tr.onstop = () => {
          resolve(turnChunksRef.current.length ? new Blob(turnChunksRef.current, { type: tr.mimeType || "audio/webm" }) : null);
        };
        try {
          tr.stop();
        } catch {
          resolve(null);
        }
      });
    } else if (tr && tr.state !== "inactive") {
      try {
        tr.stop();
      } catch {
        // non-fatal
      }
    }

    try {
      const form = new FormData();
      form.set("nonceId", nonceId);
      form.set("turnNumber", String(turnNumber));
      form.set("durationSec", String(Math.max(1, answerSec)));
      form.set("timestampSec", String(turnStartOffsetRef.current));
      form.set("clientTranscript", capturedTranscript);
      if (isRetryRef.current) {
        form.set("isRetry", "true");
        isRetryRef.current = false;
      }
      if (codeSnippet.trim()) {
        form.set("codeSnippet", codeSnippet.trim().slice(0, 1500));
      }
      if (turnBlob && turnBlob.size > 0 && turnBlob.size <= 2_500_000 && shouldSendAudio) {
        form.set("audio", turnBlob, `turn-${turnNumber}.webm`);
      }

      if (turnAbortRef.current) turnAbortRef.current.abort();
      const abortCtrl = new AbortController();
      turnAbortRef.current = abortCtrl;
      const res = await fetch("/api/camera/next-turn", {
        method: "POST",
        body: form,
        signal: abortCtrl.signal,
      });
      if (turnAbortRef.current === abortCtrl) turnAbortRef.current = null;
      const data = (await res.json()) as {
        ok?: boolean;
        done?: boolean;
        nextTurnNumber?: number;
        nextQuestionText?: string;
        transcript?: string;
        usedLlm?: boolean;
        aiProvider?: string | null;
        turnMs?: number;
        aiError?: string;
        aiKeyWarning?: string;
        evaluation?: { needsHint?: boolean; gentleNote?: string; scoreEstimate?: number };
        tts?: { audioUrl?: string | null; audioDataUrl?: string | null; provider?: string };
        error?: string;
      };
      const timingSuffix = typeof data.turnMs === "number" ? ` · ${(data.turnMs / 1000).toFixed(1)}s` : "";
      if (data.aiKeyWarning) {
        setActiveAiLabel(`Cloud Fallback · ${data.aiKeyWarning.slice(0, 42)}`);
      } else if (data.usedLlm && data.aiProvider) {
        setActiveAiLabel(`Live AI · ${data.aiProvider.toUpperCase()}${timingSuffix}`);
      } else if (data.usedLlm === false) {
        setActiveAiLabel(
          data.aiError ? `Backup Mode · ${data.aiError.slice(0, 48)}` : "Backup Mode · Check Key Quota"
        );
      }
      if (!res.ok) {
        finishingTurnRef.current = false;
        setError(data.error ?? "Could not process your answer.");
        setPhase("answering");
        isAnsweringRef.current = true;
        setInterviewerState("listening");
        startLiveSpeechCaptionHelper();
        startSilenceAutoSubmitMonitor();
        return;
      }

      const finalTurnAnswer = (data.transcript?.trim() || capturedTranscript).trim();
      allTranscriptsRef.current = [
        ...allTranscriptsRef.current.filter((t) => t.turnNumber !== turnNumber),
        { turnNumber, questionText: currentQuestion, answerText: finalTurnAnswer },
      ].sort((a, b) => a.turnNumber - b.turnNumber);

      if (data.evaluation?.needsHint && data.evaluation.gentleNote) {
        setLiveTip(data.evaluation.gentleNote);
      } else {
        setLiveTip(null);
      }

      // Instant Coaching Rewind (Audio-Only Practice only): let student re-attempt weak turns immediately
      const score = data.evaluation?.scoreEstimate ?? 100;
      const offerRewind =
        confidenceLevel === "audio_only" &&
        Boolean(data.evaluation?.needsHint) &&
        score < 55 &&
        Boolean(data.evaluation?.gentleNote);
      if (offerRewind) {
        setRewindPrompt({
          turnNumber,
          questionText: currentQuestion,
          hint: data.evaluation!.gentleNote!,
          prevScore: score,
        });
      } else {
        setRewindPrompt(null);
      }
      setCodeSnippet("");
      setShowCodePad(false);

      if (data.done || !data.nextQuestionText) {
        // On final turn in Audio-Only Practice, pause so the student can retry before finalizing
        if (offerRewind) {
          setPhase("prep");
          setInterviewerState("idle");
          setPrepLeft(0);
          return;
        }
        await finalizeSession();
        return;
      }

      const nextNum = data.nextTurnNumber ?? turnNumber + 1;
      setTurnNumber(nextNum);
      setCurrentQuestion(data.nextQuestionText);
      const nextTs = Math.max(0, Math.round((Date.now() - sessionStartMsRef.current) / 1000));
      setTurnHistory((prev) => [
        ...prev.filter((t) => t.turnNumber < nextNum),
        { turnNumber: nextNum, questionText: data.nextQuestionText!, timestampSec: nextTs },
      ]);
      setPhase("ai_speaking");
      // Remove dead air on Turn 2+: transition straight to answering once TTS ends
      void speakQuestion(data.nextQuestionText, data.tts, () => {
        startAnsweringTurn();
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        finishingTurnRef.current = false;
        return;
      }
      finishingTurnRef.current = false;
      setError("Network error sending turn.");
      setPhase("answering");
      isAnsweringRef.current = true;
      setInterviewerState("listening");
      startLiveSpeechCaptionHelper();
      startSilenceAutoSubmitMonitor();
    }
  }

  // Keep latest ref for the Web Audio silence auto-submit callback
  finishTurnFnRef.current = finishCurrentTurn;

  async function finalizeSession() {
    if (!nonceId) return;
    setPhase("uploading");
    setInterviewerState("thinking");
    setUploadProgress(15);

    const cameraOn = confidenceLevel === "camera_verified";
    const fullMime = fullRecorderRef.current?.mimeType || pickSupportedRecorderMime(cameraOn);
    const fullBlob = await new Promise<Blob>((resolve) => {
      const fr = fullRecorderRef.current;
      if (!fr || fr.state === "inactive") {
        resolve(new Blob(fullChunksRef.current, { type: fullMime }));
        return;
      }
      fr.onstop = () => {
        resolve(new Blob(fullChunksRef.current, { type: fr.mimeType || fullMime }));
      };
      try {
        fr.stop();
      } catch {
        resolve(new Blob(fullChunksRef.current, { type: fullMime }));
      }
    });

    // Stop camera/mic tracks immediately once full take ends
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
      streamRef.current = null;
    }

    const totalSec = Math.min(1800, Math.max(1, Math.round((Date.now() - sessionStartMsRef.current) / 1000)));
    const safeBytes = Math.min(CAMERA_LIMITS.MAX_UPLOAD_BYTES, Math.max(1, fullBlob.size));
    const localUrl = fullBlob.size > 0 ? URL.createObjectURL(fullBlob) : null;

    const readJsonSafe = async <T,>(res: Response): Promise<T | null> => {
      const txt = await res.text().catch(() => "");
      if (!txt) return null;
      try {
        return JSON.parse(txt) as T;
      } catch {
        return null;
      }
    };

    try {
      const upRes = await fetch("/api/camera/upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nonceId,
          mimeType: fullMime,
          sizeBytes: safeBytes,
          durationSeconds: totalSec,
        }),
      });
      const upJson = await readJsonSafe<{
        submissionId?: string;
        uploadUrl?: string | null;
        error?: string;
      }>(upRes);
      if (!upRes.ok || !upJson?.submissionId) {
        setError(upJson?.error ?? `Could not prepare upload (HTTP ${upRes.status}).`);
        setPhase("setup");
        setInterviewerState("idle");
        return;
      }

      setUploadProgress(45);
      // Skip R2 upload for audio-only practice (keeps ₹0 storage, instant save, Q&A report only).
      // For verified camera videos, never lose the report if R2 PUT fails CORS or firewall!
      let mediaUploadSkipped = !cameraOn;
      if (
        cameraOn &&
        upJson.uploadUrl &&
        fullBlob.size > 0 &&
        fullBlob.size <= CAMERA_LIMITS.MAX_UPLOAD_BYTES
      ) {
        try {
          const putRes = await fetch(upJson.uploadUrl, {
            method: "PUT",
            headers: { "Content-Type": fullMime.split(";")[0].trim() },
            body: fullBlob,
          });
          if (!putRes.ok) mediaUploadSkipped = true;
        } catch {
          mediaUploadSkipped = true;
        }
      }
      setUploadProgress(80);

      const finRes = await fetch("/api/camera/finalize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionId: upJson.submissionId,
          nonceId,
          durationSeconds: totalSec,
          tabSwitches,
          unusualPauses: 0,
          localTranscriptFallback:
            allTranscriptsRef.current.length > 0
              ? allTranscriptsRef.current
                  .map((t) => `Turn ${t.turnNumber}\nQ: ${t.questionText}\nA: ${t.answerText || "(no spoken answer)"}`)
                  .join("\n\n")
              : liveTranscriptRef.current.trim(),
          ...(mediaUploadSkipped ? { mediaUploadSkipped: true } : {}),
        }),
      });
      const finJson = await readJsonSafe<{
        submission?: VideoSubmissionRecord;
        turns?: InterviewTurnRecord[];
        playbackUrl?: string | null;
        error?: string;
      }>(finRes);
      if (!finRes.ok || !finJson?.submission) {
        setError(finJson?.error ?? `Could not grade interview (HTTP ${finRes.status}).`);
        setPhase("setup");
        setInterviewerState("idle");
        return;
      }

      setUploadProgress(100);
      const item: SavedInterviewItem = {
        submission: finJson.submission,
        turns: finJson.turns ?? [],
        playbackUrl: finJson.playbackUrl ?? null,
        localPreviewUrl: localUrl,
      };
      setActiveResult(item);
      setSavedItems((prev) => [item, ...prev.filter((p) => p.submission.id !== item.submission.id)]);
      setPhase("review");
      setInterviewerState("idle");
      void loadMyInterviews();
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? `Could not save report: ${err.message}`
          : "Upload or grading failed. Please retry."
      );
      setPhase("setup");
      setInterviewerState("idle");
    }
  }

  const hasSavedKey = Boolean(aiKeyMeta?.configured);

  if (!aiKeyChecked) {
    return (
      <Card className="p-8 bg-[var(--surface)] border border-[var(--line-mid)] flex items-center justify-center gap-2 text-xs font-semibold text-[var(--ink-2)]">
        <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
        Checking your AI key status...
      </Card>
    );
  }

  if (!hasSavedKey || (showKeyEditor && phase === "setup")) {
    return (
      <div className="space-y-3">
        <div className="flex justify-end px-1">
          <Link
            href="/spotlight"
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--line-mid)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-bold text-[var(--ink-2)] hover:border-[var(--accent)] hover:text-[var(--ink)] no-underline transition-colors"
          >
            <Sparkles className="h-3 w-3 text-[var(--accent)]" />
            Browse Spotlight
          </Link>
        </div>
        <InterviewAiKeyGate
          isEditingExisting={hasSavedKey}
          onCancel={hasSavedKey ? () => setShowKeyEditor(false) : undefined}
          onUnlocked={(meta) => {
            setAiKeyMeta(meta);
            setShowKeyEditor(false);
          }}
        />
      </div>
    );
  }

  const hasGeminiKey = Boolean(
    aiKeyMeta?.provider === "gemini" ||
      aiKeyMeta?.keys?.some((k) => k.provider === "gemini")
  );
  const isLiveVoiceReady = hasGeminiKey && useGeminiLive;

  if (geminiLiveActive) {
    return (
      <GeminiLiveVoiceStage
        personaId={personaId}
        confidenceLevel={confidenceLevel}
        focusTopics={focusTopics}
        difficulty={difficulty}
        companyBar={companyBar}
        targetRole={targetRole}
        questionCount={questionCount}
        resumeText={resumeText}
        resumeFile={resumeFile}
        muted={muted}
        onToggleMute={() => setMuted((m) => !m)}
        onCancel={() => {
          setGeminiLiveActive(false);
          setPhase("setup");
        }}
        onFallbackToStandard={(reason) => {
          setGeminiLiveActive(false);
          setUseGeminiLive(false);
          setError(`${reason} — continuing with backup voice mode.`);
          void startSession();
        }}
        onFinished={(payload) => {
          setGeminiLiveActive(false);
          const item: SavedInterviewItem = {
            submission: payload.submission,
            turns: payload.turns,
            playbackUrl: payload.playbackUrl,
            localPreviewUrl: payload.localPreviewUrl,
          };
          setActiveSessionNumber(payload.sessionNumber);
          setActiveResult(item);
          setSavedItems((prev) => [
            item,
            ...prev.filter((p) => p.submission.id !== item.submission.id),
          ]);
          setPhase("review");
          void loadMyInterviews();
        }}
      />
    );
  }

  const providerBadgeText =
    activeAiLabel ??
    (aiKeyMeta?.provider ? `Live AI · ${aiKeyMeta.provider.toUpperCase()}` : "Live AI Ready");

  return (
    <div className="space-y-4">
      {/* Compact Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--ink)] bg-[var(--yellow)] px-2.5 py-0.5 text-[11px] font-bold text-[#16182e]">
            <Camera className="h-3.5 w-3.5" />
            Live Interview
          </span>
          <h2 className="headline text-base sm:text-lg text-[var(--ink)]">
            Live Interview Studio
          </h2>
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-600/30 bg-emerald-500/12 px-2 py-0.5 text-[10.5px] font-bold text-emerald-700 dark:text-emerald-300">
            <Sparkles className="h-3 w-3" />
            {providerBadgeText}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {quota && (
            <span className="font-mono text-[11px] font-semibold text-[var(--ink-3)]">
              Verified: {quota.remaining}/{quota.monthlyLimit} · Pinned: {quota.pinnedCount}/{quota.maxPinned}
            </span>
          )}
          <Link
            href="/spotlight"
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--line-mid)] bg-[var(--surface)] px-2.5 min-h-[40px] sm:min-h-0 py-1 text-[11px] font-bold text-[var(--ink-2)] hover:border-[var(--accent)] hover:text-[var(--ink)] no-underline active:scale-[0.98] transition-colors"
          >
            <Sparkles className="h-3 w-3 text-[var(--accent)]" />
            Spotlight
          </Link>
          {phase === "setup" && (
            <button
              type="button"
              onClick={() => setShowKeyEditor(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--line-mid)] bg-[var(--surface)] px-2.5 min-h-[40px] sm:min-h-0 py-1 text-[11px] font-bold text-[var(--ink-2)] hover:border-[var(--accent)] hover:text-[var(--ink)] cursor-pointer active:scale-[0.98] transition-colors"
            >
              <KeyRound className="h-3 w-3 text-[var(--accent)]" />
              Change AI Key
            </button>
          )}
        </div>
      </div>

      {pendingRetryCard && phase === "setup" && (
        <Card className="p-3.5 sm:p-4 bg-[var(--yellow)]/25 border border-[var(--ink)]/20 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-bold text-[var(--ink)]">Ready to retry this question privately:</p>
            <p className="text-xs text-[var(--ink-2)] break-words">{pendingRetryCard.retryPrompt}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              size="sm"
              variant="primary"
              onClick={() => void startSession({ retryCard: pendingRetryCard })}
            >
              <Mic className="h-3.5 w-3.5" /> Start Retry
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => setPendingRetryCard(null)}
            >
              Dismiss
            </Button>
          </div>
        </Card>
      )}

      {error && (
        <div role="alert" className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3.5 py-2.5 text-xs font-bold text-[var(--danger)]">
          {error}
        </div>
      )}

      {/* SETUP PHASE */}
      {phase === "setup" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <Card className="lg:col-span-7 p-3.5 sm:p-5 bg-[var(--surface)] border border-[var(--line-mid)] space-y-4">
            {/* 1. Round & Persona */}
            <div className="space-y-2">
              <Label className="!text-[11px]">1. Interviewer</Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(["arjun", "meera"] as const).map((id) => {
                  const p = INTERVIEW_PERSONAS[id];
                  const active = personaId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleSelectPersona(id)}
                      className={`relative rounded-xl p-3 min-h-[56px] text-left flex items-center gap-3 cursor-pointer active:scale-[0.98] transition-colors ${
                        active
                          ? "border-2 border-[var(--accent)] bg-[#eef2ff] dark:bg-[#23264d] shadow-sm"
                          : "border border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[var(--accent)]/60"
                      }`}
                    >
                      {active && (
                        <CheckCircle2 className="h-4 w-4 text-[var(--accent)] absolute top-2.5 right-2.5 shrink-0" />
                      )}
                      <img
                        src={`${p.portraitDir}/closed.png?v3`}
                        alt={p.name}
                        className="h-11 w-11 rounded-full border border-[var(--line-mid)] shrink-0 object-cover"
                      />
                      <div className="min-w-0 pr-5">
                        <p className="text-xs font-bold text-[var(--ink)] truncate">
                          {p.name} · {p.role}
                        </p>
                        <p className="text-[11px] text-[var(--ink-2)] truncate mt-0.5">
                          {p.accentLabel}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Mode (Consistent active highlight across both cards!) */}
            <div className="space-y-2">
              <Label className="!text-[11px]">2. Mode</Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  aria-pressed={confidenceLevel === "audio_only"}
                  onClick={() => setConfidenceLevel("audio_only")}
                  className={`relative rounded-xl p-3 min-h-[56px] text-left cursor-pointer active:scale-[0.98] transition-colors ${
                    confidenceLevel === "audio_only"
                      ? "border-2 border-[var(--accent)] bg-[#eef2ff] dark:bg-[#23264d] shadow-sm"
                      : "border border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[var(--accent)]/60"
                  }`}
                >
                  {confidenceLevel === "audio_only" && (
                    <CheckCircle2 className="h-4 w-4 text-[var(--accent)] absolute top-2.5 right-2.5 shrink-0" />
                  )}
                  <p className="text-xs font-bold text-[var(--ink)] flex items-center gap-1.5 pr-5">
                    <Mic className="h-3.5 w-3.5 text-[var(--accent)]" />
                    Audio Practice
                  </p>
                  <p className="text-[11px] text-[var(--ink-2)] mt-1">
                    Private warm-up · 7-day auto-delete
                  </p>
                </button>
                <button
                  type="button"
                  aria-pressed={confidenceLevel === "camera_verified"}
                  onClick={() => setConfidenceLevel("camera_verified")}
                  className={`relative rounded-xl p-3 min-h-[56px] text-left cursor-pointer active:scale-[0.98] transition-colors ${
                    confidenceLevel === "camera_verified"
                      ? "border-2 border-[var(--accent)] bg-[#eef2ff] dark:bg-[#23264d] shadow-sm"
                      : "border border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[var(--accent)]/60"
                  }`}
                >
                  {confidenceLevel === "camera_verified" && (
                    <CheckCircle2 className="h-4 w-4 text-[var(--accent)] absolute top-2.5 right-2.5 shrink-0" />
                  )}
                  <p className="text-xs font-bold text-[var(--ink)] flex items-center gap-1.5 pr-5">
                    <Video className="h-3.5 w-3.5 text-[var(--accent)]" />
                    Verified Camera
                  </p>
                  <p className="text-[11px] text-[var(--ink-2)] mt-1">
                    One-take proof · Eligible to pin
                  </p>
                </button>
              </div>
            </div>

            {/* 3. Clean Dropdowns for Role, Focus Skills, Level & Questions */}
            <div className="space-y-3 pt-2 border-t border-[var(--line-soft)]">
              <Label className="!text-[11px]">3. Interview Setup</Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Target Role dropdown */}
                <label className="space-y-1 block">
                  <span className="text-[11px] font-semibold text-[var(--ink-2)]">Target Role</span>
                  <select
                    value={customRoleMode ? "__custom__" : targetRole}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === "__custom__") {
                        setCustomRoleMode(true);
                        setTargetRole("");
                      } else {
                        setCustomRoleMode(false);
                        setTargetRole(val);
                      }
                    }}
                    className="w-full h-11 sm:h-10 rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] px-3 text-base sm:text-xs font-medium text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] focus-visible:outline-offset-1 focus:border-[var(--accent)]"
                  >
                    {TARGET_ROLE_PRESETS.map((preset) => (
                      <option key={preset} value={preset}>
                        {preset}
                      </option>
                    ))}
                    <option value="__custom__">Custom role...</option>
                  </select>
                </label>

                {/* Primary Focus dropdown */}
                <label className="space-y-1 block">
                  <span className="text-[11px] font-semibold text-[var(--ink-2)]">Main Skill</span>
                  <select
                    value={focusTopics[0] ?? (personaId === "meera" ? "hr_intro" : "java")}
                    onChange={(e) => handlePrimaryTopicChange(e.target.value)}
                    className="w-full h-11 sm:h-10 rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] px-3 text-base sm:text-xs font-medium text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] focus-visible:outline-offset-1 focus:border-[var(--accent)]"
                  >
                    {(personaId === "meera" ? HR_FOCUS_TOPICS : TECH_FOCUS_TOPICS).map((topic) => (
                      <option key={topic.id} value={topic.id}>
                        {topic.label}
                      </option>
                    ))}
                  </select>
                </label>

                {/* Level dropdown (clean single-mode live agent — no 5/10 clutter) */}
                <label className="space-y-1 block sm:col-span-2">
                  <span className="text-[11px] font-semibold text-[var(--ink-2)]">Level</span>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as InterviewDifficulty)}
                    className="w-full h-11 sm:h-10 rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] px-3 text-base sm:text-xs font-medium text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] focus-visible:outline-offset-1 focus:border-[var(--accent)]"
                  >
                    {INTERVIEW_DIFFICULTY_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {customRoleMode && (
                <input
                  type="text"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  maxLength={80}
                  placeholder="Type your target role (e.g. Spring Boot Intern)..."
                  aria-label="Custom target role"
                  className="w-full h-11 sm:h-10 rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] px-3 text-base sm:text-xs text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] focus-visible:outline-offset-1 focus:border-[var(--accent)]"
                />
              )}

              {/* Progressive disclosure for optional interview customizations */}
              <div className="pt-1">
                <button
                  type="button"
                  aria-expanded={showCustomize}
                  onClick={() => setShowCustomize((v) => !v)}
                  className="inline-flex items-center gap-2 rounded-lg border border-[var(--line-soft)] bg-[var(--paper-2)] hover:border-[var(--line-mid)] px-3 py-1.5 min-h-[38px] sm:min-h-0 text-[11.5px] font-bold text-[var(--ink-2)] hover:text-[var(--ink)] transition-colors cursor-pointer"
                >
                  <span>{showCustomize ? "Hide Customize (Optional)" : "Customize (Optional)"}</span>
                  {(focusTopics[1] || resumeFile || resumeText.trim() || companyBar !== "service") && (
                    <span className="h-2 w-2 rounded-full bg-[#4F46E5]" aria-label="Custom settings active" />
                  )}
                </button>
              </div>

              {showCustomize && (
                <div className="rounded-xl bg-[var(--paper-2)]/60 p-3 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Secondary Focus dropdown */}
                    <label className="space-y-1 block">
                      <span className="text-[11px] font-semibold text-[var(--ink-2)]">Second Skill (optional)</span>
                      <select
                        value={focusTopics[1] ?? ""}
                        onChange={(e) => handleSecondaryTopicChange(e.target.value)}
                        className="w-full h-11 sm:h-10 rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] px-3 text-base sm:text-xs font-medium text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] focus-visible:outline-offset-1 focus:border-[var(--accent)]"
                      >
                        <option value="">None (focus on main skill)</option>
                        {(personaId === "meera" ? HR_FOCUS_TOPICS : TECH_FOCUS_TOPICS)
                          .filter((t) => t.id !== focusTopics[0])
                          .map((topic) => (
                            <option key={topic.id} value={topic.id}>
                              {topic.label}
                            </option>
                          ))}
                      </select>
                    </label>

                    {/* Company Hiring Bar dropdown */}
                    <label className="space-y-1 block">
                      <span className="text-[11px] font-semibold text-[var(--ink-2)]">Company Bar (Rubric)</span>
                      <select
                        value={companyBar}
                        onChange={(e) => setCompanyBar(e.target.value as CompanyBarId)}
                        className="w-full h-11 sm:h-10 rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] px-3 text-base sm:text-xs font-medium text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] focus-visible:outline-offset-1 focus:border-[var(--accent)]"
                      >
                        {COMPANY_BAR_OPTIONS.map((bar) => (
                          <option key={bar.id} value={bar.id}>
                            {bar.label} — {bar.desc}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {/* Compact Optional Resume */}
                  <div className="space-y-2 pt-2 border-t border-[var(--line-soft)]">
                    <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
                      <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0 max-w-full">
                        <label className="btn press min-h-[44px] lg:min-h-0 lg:!h-9 max-w-full min-w-0 text-xs inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.98]">
                          <Upload className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{resumeFile ? resumeFile.name : "Upload Resume (Optional)"}</span>
                          <input
                            type="file"
                            accept=".pdf,.txt,.md,application/pdf,text/plain"
                            className="sr-only"
                            onChange={(e) => setResumeFile(e.target.files?.[0] ?? null)}
                          />
                        </label>
                        {resumeFile && (
                          <button
                            type="button"
                            onClick={() => setResumeFile(null)}
                            className="text-xs font-semibold text-[var(--danger)] underline cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowPasteResume((s) => !s)}
                        className="text-[11px] font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                      >
                        {showPasteResume ? "Hide paste box" : "Paste skills instead"}
                      </button>
                    </div>
                    {showPasteResume && (
                      <textarea
                        rows={2}
                        value={resumeText}
                        onChange={(e) => setResumeText(e.target.value)}
                        placeholder="Paste 2–3 lines about your skills & project..."
                        aria-label="Optional resume summary"
                        className="w-full rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] px-3 py-2 text-base sm:text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
                      />
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ink-3)]">
                <FileText className="h-3.5 w-3.5" />
                {hasGeminiKey
                  ? "Live AI Voice ready · Private by default"
                  : aiKeyMeta?.configured
                    ? "Standard AI turns ready · Gemini unlocks live voice"
                    : "Needs a free Google Gemini (AIza...) key"}
              </span>
              {hasGeminiKey ? (
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  onClick={() => {
                    setError(null);
                    setUseGeminiLive(true);
                    setGeminiLiveActive(true);
                  }}
                  className="w-full sm:w-auto min-h-[44px] justify-center active:scale-[0.98]"
                >
                  {confidenceLevel === "camera_verified" ? (
                    <Video className="h-4 w-4" />
                  ) : (
                    <Mic className="h-4 w-4" />
                  )}
                  Start Live AI Interview
                </Button>
              ) : aiKeyMeta?.configured ? (
                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    onClick={() => {
                      setError(null);
                      void startSession();
                    }}
                    className="w-full sm:w-auto min-h-[44px] justify-center active:scale-[0.98]"
                  >
                    {confidenceLevel === "camera_verified" ? (
                      <Video className="h-4 w-4" />
                    ) : (
                      <Mic className="h-4 w-4" />
                    )}
                    Start Standard AI Interview
                  </Button>
                  <button
                    type="button"
                    onClick={() => setShowKeyEditor(true)}
                    className="min-h-[40px] sm:min-h-0 w-full sm:w-auto text-center sm:text-left text-[11px] font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    Or Connect Free Gemini Live Key
                  </button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  onClick={() => setShowKeyEditor(true)}
                  className="w-full sm:w-auto min-h-[44px] justify-center active:scale-[0.98]"
                >
                  <KeyRound className="h-4 w-4" />
                  Connect Free Gemini Key
                </Button>
              )}
            </div>
          </Card>

          {/* Right: Live Interviewer Preview Tile */}
          <div className="lg:col-span-5 space-y-3">
            <InterviewerTile
              personaId={personaId}
              state="idle"
              mouthFrame="closed"
              captionText={`Hi! I'm ${INTERVIEW_PERSONAS[personaId].name} — your real-time AI interviewer. Speak freely, interrupt anytime, ask doubts, or share code live.`}
              muted={muted}
              onToggleMute={() => setMuted((m) => !m)}
            />
            <div className="hidden lg:flex items-center justify-between gap-3 rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] px-4 py-3 shadow-[var(--sh-sm)]">
              <div className="space-y-0.5 min-w-0">
                <p className="text-xs font-bold text-[var(--accent)]">
                  Live Voice Pipeline
                </p>
                <p className="text-xs font-bold text-[var(--ink)]">
                  Interrupt anytime · Instant coaching report
                </p>
                <p className="text-[11px] text-[var(--ink-3)] leading-snug">
                  Every missed concept &amp; stronger sample answer saves automatically to your session history.
                </p>
              </div>
              <HairlineFigure
                name="dish"
                size="sm"
                label="Live voice interview signal receiver"
                className="!mx-0 !w-[116px] shrink-0"
              />
            </div>
          </div>
        </div>
      )}

      {/* LIVE INTERVIEW STAGE */}
      {phase !== "setup" && phase !== "review" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {activeSessionNumber && (
                <span className="inline-flex items-center rounded-full border border-[var(--line-mid)] bg-[var(--paper-2)] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[var(--ink)]">
                  Session {activeSessionNumber}
                </span>
              )}
              <span className="inline-flex items-center rounded-full border border-[var(--ink)] bg-[var(--yellow)] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#16182e]">
                Turn {turnNumber} / {maxTurns}
              </span>
              {resumeBadge && (
                <span className="text-[11px] font-semibold text-[var(--accent)]">{resumeBadge}</span>
              )}
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                stopAllMedia();
                setPhase("setup");
                setInterviewerState("idle");
              }}
              className="min-h-[44px] sm:min-h-0 sm:!h-8 text-xs active:scale-[0.98]"
            >
              Cancel Round
            </Button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-6 space-y-2.5">
              <InterviewerTile
                personaId={personaId}
                state={interviewerState}
                mouthFrame={mouthFrame}
                captionText={currentQuestion}
                muted={muted}
                onToggleMute={() => setMuted((m) => !m)}
              />
              {liveTip && (
                <div className="rounded-xl border border-[var(--warning)]/35 bg-[var(--yellow)]/25 px-3 py-2 text-xs text-[var(--ink)] space-y-1.5">
                  <p>
                    <span className="font-bold">Gentle Note:</span> {liveTip}
                  </p>
                  {rewindPrompt && confidenceLevel === "audio_only" && phase !== "processing_turn" && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          stopMouthAnimation();
                          isRetryRef.current = true;
                          setTurnNumber(rewindPrompt.turnNumber);
                          setCurrentQuestion(rewindPrompt.questionText);
                          setTurnHistory((prev) =>
                            prev.filter((t) => t.turnNumber <= rewindPrompt.turnNumber)
                          );
                          setRewindPrompt(null);
                          setLiveTranscript("");
                          liveTranscriptRef.current = "";
                          committedTranscriptRef.current = "";
                          finishingTurnRef.current = false;
                          startAnsweringTurn();
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--ink)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-bold text-[var(--ink)] hover:border-[var(--accent)] cursor-pointer"
                      >
                        Retry Turn {rewindPrompt.turnNumber} (+Hint · prev {rewindPrompt.prevScore}/100)
                      </button>
                      {rewindPrompt.turnNumber >= maxTurns && (
                        <button
                          type="button"
                          onClick={() => {
                            setRewindPrompt(null);
                            void finalizeSession();
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--accent)] bg-[var(--accent)] px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                        >
                          Finish &amp; Grade
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <Card className="lg:col-span-6 p-4 bg-[var(--surface)] border border-[var(--line-mid)] space-y-3">
              {confidenceLevel === "camera_verified" ? (
                <video
                  ref={liveVideoRef}
                  muted
                  playsInline
                  autoPlay
                  className="w-full aspect-video rounded-xl border border-[var(--line-mid)] bg-[#0f1020] object-cover -scale-x-100"
                />
              ) : (
                <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)] p-6 text-center space-y-2">
                  <Mic className={`h-8 w-8 mx-auto ${phase === "answering" ? "text-emerald-600" : "text-[var(--ink-3)]"}`} />
                  <p className="text-xs font-bold text-[var(--ink)]">
                    Audio-Only Practice Active
                  </p>
                  <p className="text-[11px] text-[var(--ink-3)]">
                    Camera stays off. Auto-expires after 7 days.
                  </p>
                </div>
              )}

              {phase === "loading_prompt" && (
                <p className="text-xs font-semibold text-[var(--ink-2)] flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Preparing your personalized opening question...
                </p>
              )}

              {phase === "ai_speaking" && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] px-3.5 py-2">
                  <span className="text-xs font-semibold text-[var(--ink-2)]">
                    {INTERVIEW_PERSONAS[personaId].name} is speaking...
                  </span>
                  <Button type="button" size="sm" onClick={startAnsweringTurn}>
                    Interrupt &amp; Answer
                  </Button>
                </div>
              )}

              {phase === "prep" && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-3.5 py-2.5">
                  <span className="text-xs font-bold text-[var(--ink)]">
                    Prep countdown: <span className="font-mono text-base text-[var(--accent)]">{prepLeft}s</span>
                  </span>
                  <Button type="button" size="sm" variant="primary" onClick={startAnsweringTurn}>
                    Start Answering Now
                  </Button>
                </div>
              )}

              {phase === "answering" && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                        <Mic className="h-3.5 w-3.5 shrink-0" />
                        Mic Live · {answerSec}s
                      </span>
                      <div
                        className="h-2 w-16 rounded-full bg-[var(--surface-2)] overflow-hidden border border-[var(--line-soft)]"
                        title="Live microphone volume"
                        aria-label="Microphone volume level"
                      >
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-[width] duration-75"
                          style={{ width: `${micLevel}%` }}
                        />
                      </div>
                      {silenceCountdown !== null && (
                        <span className="rounded-full bg-[var(--yellow)] px-2 py-0.5 text-[10.5px] font-bold text-[#16182e]">
                          Pause · next in {silenceCountdown}s
                        </span>
                      )}
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      onClick={() => void finishCurrentTurn()}
                    >
                      <Square className="h-3.5 w-3.5" />
                      {turnNumber >= maxTurns ? "Finish & Grade" : "Next Question"}
                    </Button>
                  </div>
                  {speechNotice && (
                    <p className="text-[11px] font-medium text-[var(--warning)]">{speechNotice}</p>
                  )}
                  <textarea
                    rows={3}
                    value={liveTranscript}
                    onChange={(e) => {
                      liveTranscriptRef.current = e.target.value;
                      committedTranscriptRef.current = e.target.value;
                      setLiveTranscript(e.target.value);
                    }}
                    placeholder="Speak into your mic — your words show here automatically (you can also type if your mic has no speech text)."
                    aria-label="Live answer transcript"
                    className="w-full rounded-lg border border-[var(--line-soft)] bg-[var(--paper-2)] p-2.5 text-base sm:text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
                  />
                  {personaId === "arjun" && (
                    <div className="space-y-1.5">
                      <button
                        type="button"
                        onClick={() => setShowCodePad((v) => !v)}
                        className="text-[11px] font-bold text-[var(--accent)] hover:underline cursor-pointer"
                      >
                        {showCodePad ? "− Hide Code / SQL Whiteboard" : "+ Add Code / SQL Snippet (optional)"}
                      </button>
                      {showCodePad && (
                        <textarea
                          rows={4}
                          value={codeSnippet}
                          onChange={(e) => setCodeSnippet(e.target.value)}
                          placeholder="Paste or write a quick Java / Python / SQL snippet for Arjun to review live..."
                          aria-label="Optional code or SQL snippet"
                          className="w-full rounded-lg border border-[var(--line-mid)] bg-[#0f1020] text-[#e2e8f0] font-mono p-2.5 text-base sm:text-xs focus:outline-none focus:border-[var(--accent)]"
                        />
                      )}
                    </div>
                  )}
                </div>
              )}

              {phase === "processing_turn" && (
                <p className="text-xs font-semibold text-[var(--ink-2)] flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Listening to your answer &amp; preparing follow-up...
                </p>
              )}

              {phase === "uploading" && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[var(--ink-2)] flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving recording &amp; building your Scorecard + Fix-It Cards ({uploadProgress}%)
                  </p>
                  <div className="h-2 w-full rounded-full bg-[var(--surface-2)] overflow-hidden">
                    <div
                      className="h-full bg-[var(--accent)] transition-[width] duration-300"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {turnHistory.length > 0 && (
                <div className="pt-2 border-t border-[var(--line-soft)] flex flex-wrap gap-1.5">
                  {turnHistory.map((h) => (
                    <span
                      key={h.turnNumber}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--paper-2)] border border-[var(--line-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-3)]"
                    >
                      <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                      Turn {h.turnNumber}
                    </span>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* REVIEW ACTIVE RESULT */}
      {phase === "review" && activeResult && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="headline text-lg text-[var(--ink)]">
              Session {sessionNumberMap.get(activeResult.submission.id) ?? activeSessionNumber ?? savedItems.length} Report
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/interviews/${encodeURIComponent(activeResult.submission.id)}`}
                className="btn press min-h-[40px] sm:!h-8 text-xs inline-flex items-center gap-1 no-underline active:scale-[0.98]"
              >
                Open Full Report Page
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Button
                type="button"
                size="sm"
                variant="primary"
                onClick={() => {
                  setError(null);
                  setPhase("setup");
                }}
                className="min-h-[40px] sm:min-h-0 active:scale-[0.98]"
              >
                Start Another Round
              </Button>
            </div>
          </div>
          <CameraReplayScorecard
            submission={activeResult.submission}
            studentName={studentName}
            sessionNumber={sessionNumberMap.get(activeResult.submission.id) ?? activeSessionNumber ?? savedItems.length}
            turns={activeResult.turns}
            playbackUrl={activeResult.playbackUrl}
            localPreviewUrl={activeResult.localPreviewUrl}
            isOwner
            expanded
            onUpdated={(updated) => {
              setActiveResult((prev) => (prev ? { ...prev, submission: updated } : prev));
              setSavedItems((prev) =>
                prev.map((it) => (it.submission.id === updated.id ? { ...it, submission: updated } : it))
              );
              void loadMyInterviews();
            }}
            onDeleted={(deletedId) => {
              setActiveResult(null);
              setSavedItems((prev) => prev.filter((it) => it.submission.id !== deletedId));
              setPhase("setup");
              void loadMyInterviews();
            }}
            onRetryQuestion={(card) => void startSession({ retryCard: card })}
          />
        </div>
      )}

      {/* INTERVIEW HISTORY LIST (Click any round to open full expanded report page) */}
      {savedItems.length > 0 && phase === "setup" && (
        <Card className="p-3.5 sm:p-5 bg-[var(--surface)] border border-[var(--line-mid)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <Label className="!text-[11px]">Your Past Interviews ({savedItems.length})</Label>
              <p className="text-xs text-[var(--ink-3)] mt-0.5">
                Click any interview to open the full report — strengths, missing gaps, improvement steps &amp; correct answers.
              </p>
            </div>
          </div>

          <div className="divide-y divide-[var(--line-soft)] rounded-xl border border-[var(--line-soft)] overflow-hidden">
            {savedItems.map((item) => {
              const s = item.submission;
              const p = INTERVIEW_PERSONAS[s.personaId];
              const score = s.rubricJson?.overall ?? null;
              const scoreCls =
                score === null
                  ? "bg-[var(--paper-2)] text-[var(--ink-2)]"
                  : score >= 75
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                    : score >= 50
                      ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30"
                      : "bg-[var(--accent)]/12 text-[var(--accent)] border-[var(--accent)]/25";
              const mins = Math.floor(Math.max(0, s.durationSeconds) / 60);
              const secs = Math.max(0, s.durationSeconds) % 60;
              const sessionNum = sessionNumberMap.get(s.id);
              const title = s.targetRole
                ? `${s.targetRole}`
                : getFocusTopicLabel(s.domain);
              const roundLabel = s.mode === "hr_interview" ? "HR Round" : "Tech Round";

              return (
                <Link
                  key={s.id}
                  href={`/interviews/${encodeURIComponent(s.id)}`}
                  className="group block p-3.5 sm:p-4 bg-[var(--surface)] hover:bg-[var(--paper-2)]/80 active:scale-[0.99] transition-[background-color,transform] no-underline"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <img
                        src={`${p.portraitDir}/closed.png?v3`}
                        alt={p.name}
                        className="h-10 w-10 rounded-full border border-[var(--line-mid)] shrink-0 object-cover mt-0.5"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          {sessionNum && (
                            <span className="inline-flex items-center rounded-md border border-[var(--ink)] bg-[var(--yellow)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#16182e] whitespace-nowrap shrink-0">
                              Session {sessionNum}
                            </span>
                          )}
                          {s.isPinned && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--accent)]/12 px-1.5 py-0.5 text-[10px] font-bold text-[var(--accent)] whitespace-nowrap shrink-0">
                              <Pin className="h-2.5 w-2.5" /> Pinned
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-bold text-[var(--ink)] leading-snug break-words group-hover:text-[var(--accent)] transition-colors">
                          {title}
                        </p>
                        <p className="text-[11.5px] text-[var(--ink-3)] leading-snug">
                          {[
                            studentName?.trim() || null,
                            roundLabel,
                            `${item.turns.length} Qs`,
                            `${mins}:${String(secs).padStart(2, "0")}`,
                            new Date(s.createdAt).toLocaleDateString(undefined, {
                              day: "numeric",
                              month: "short",
                            }),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                    </div>

                    {score !== null && (
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-1 font-mono text-xs font-extrabold tabular-nums whitespace-nowrap shrink-0 ${scoreCls}`}
                      >
                        {score}/100
                      </span>
                    )}
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-[var(--line-soft)] flex flex-wrap items-center justify-between gap-2 pl-0 sm:pl-[52px]">
                    <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
                      <span className="inline-flex items-center rounded-full border border-[var(--line-mid)] bg-[var(--paper-2)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--ink-2)] whitespace-nowrap">
                        {s.confidenceLevel === "camera_verified" ? "Camera Verified" : "Audio Practice"}
                      </span>
                      {s.focusTopics && s.focusTopics.length > 0 && (
                        <span className="text-[11px] font-medium text-[var(--ink-2)] truncate">
                          {s.focusTopics.slice(0, 2).map(getFocusTopicLabel).join(", ")}
                        </span>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent)] whitespace-nowrap shrink-0 group-hover:translate-x-0.5 transition-transform">
                      View Report
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}
