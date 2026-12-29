"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  Globe,
  GraduationCap,
  KeyRound,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Square,
  X,
} from "lucide-react";
import {
  VOICE_ORB_DEFAULT_POS,
  VOICE_TEACHER_LANGUAGES,
  clampVoiceOrbBottom,
  getVoiceOrbSize,
  getVoiceTeacherLanguage,
  shouldShowVoiceTeacher,
  snapVoiceOrbToEdge,
  type VoiceOrbPos,
  type VoiceTeacherLanguageId,
} from "../../domain/voice-teacher";
import {
  connectGeminiLiveWebRtc,
  type GeminiLiveSessionHandle,
} from "../../lib/gemini-live-client";
import {
  AI_KEY_UPDATED_EVENT,
  dispatchOpenAiKeyModal,
  type PersonalAiKeyMetaClient,
} from "./PersonalAiKeyModal";

export const VOICE_TEACHER_TOGGLE_EVENT = "roleloop:toggle-voice-teacher";

type TeacherPhase = "idle" | "connecting" | "listening" | "thinking" | "speaking";

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((ev: { results: ArrayLike<{ isFinal?: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

const POS_STORAGE_KEY = "roleloop_voice_teacher_pos_v1";
const LANG_STORAGE_KEY = "roleloop_voice_teacher_lang_v1";
const RATE_STORAGE_KEY = "roleloop_voice_teacher_rate_v1";
const SPEED_OPTIONS = [0.75, 1, 1.25] as const;

function capturePageContext(): { pageTitle: string; pageContext: string } {
  if (typeof document === "undefined") return { pageTitle: "", pageContext: "" };
  const main = document.getElementById("main-content") ?? document.body;
  const heading = main.querySelector("h1, h2")?.textContent?.trim() ?? "";
  const pageTitle = (heading || document.title || "").slice(0, 120);

  // Pull a concise, non-invasive snapshot of the visible lesson/task/code context
  const textSample = (main.innerText || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 750);

  const activeSelection = window.getSelection?.()?.toString?.()?.trim()?.slice(0, 300) ?? "";
  const pageContext = activeSelection
    ? `Selected on screen: ${activeSelection}. Context: ${textSample}`.slice(0, 880)
    : textSample;

  return { pageTitle, pageContext };
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionInstance) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function pickBestDeviceVoice(locale: string): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const targetLower = locale.toLowerCase();
  const baseLang = targetLower.split("-")[0] ?? "en";

  const exact = voices.find((v) => v.lang.toLowerCase() === targetLower);
  if (exact) return exact;

  const sameLang = voices.find((v) => v.lang.toLowerCase().startsWith(baseLang));
  if (sameLang) return sameLang;

  const enIn = voices.find((v) => v.lang.toLowerCase() === "en-in");
  if (enIn) return enIn;

  return voices.find((v) => v.lang.toLowerCase().startsWith("en")) ?? null;
}

export function FloatingVoiceTeacher({
  studentName,
  aiKeyMeta,
  hideFloatingTrigger = false,
}: {
  studentName?: string;
  aiKeyMeta?: PersonalAiKeyMetaClient | null;
  hideFloatingTrigger?: boolean;
}) {
  const pathname = usePathname() || "/home";
  const allowedRoute = shouldShowVoiceTeacher(pathname);

  const [pos, setPos] = useState<VoiceOrbPos>(VOICE_ORB_DEFAULT_POS);
  const [dragging, setDragging] = useState(false);
  const [dragStyle, setDragStyle] = useState<{ left: number; top: number } | null>(null);
  const [viewport, setViewport] = useState({ width: 1280, height: 800 });

  const [phase, setPhase] = useState<TeacherPhase>("idle");
  const [paused, setPaused] = useState(false);
  const [languageId, setLanguageId] = useState<VoiceTeacherLanguageId>("auto");
  const [rate, setRate] = useState<number>(1);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [notice, setNotice] = useState<"none" | "key_required" | "error">("none");
  const [noticeText, setNoticeText] = useState<string>("");
  const [isLiveSession, setIsLiveSession] = useState(false);
  const [localKeyMeta, setLocalKeyMeta] = useState<PersonalAiKeyMetaClient | null>(aiKeyMeta ?? null);

  const orbRef = useRef<HTMLButtonElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const mp3AudioRef = useRef<HTMLAudioElement | null>(null);
  const liveHandleRef = useRef<GeminiLiveSessionHandle | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const recRef = useRef<SpeechRecognitionInstance | null>(null);
  const lastQuestionRef = useRef<string>("");
  const lastSpeechRef = useRef<{ text: string; audioDataUrl: string | null; locale: string } | null>(null);
  const historyRef = useRef<Array<{ role: "user" | "assistant"; text: string }>>([]);
  const abortRef = useRef<AbortController | null>(null);
  const dragMetaRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originLeft: number;
    originTop: number;
    moved: boolean;
  } | null>(null);
  const suppressNextClickRef = useRef(false);

  // Sync key metadata from parent or global update event
  useEffect(() => {
    if (aiKeyMeta !== undefined) setLocalKeyMeta(aiKeyMeta);
  }, [aiKeyMeta]);

  useEffect(() => {
    const onKeyUpdate = (ev: Event) => {
      const detail = (ev as CustomEvent<PersonalAiKeyMetaClient>).detail;
      if (detail) {
        setLocalKeyMeta(detail);
        if (detail.configured && notice === "key_required") {
          setNotice("none");
          setNoticeText("");
        }
      }
    };
    window.addEventListener(AI_KEY_UPDATED_EVENT, onKeyUpdate);
    return () => window.removeEventListener(AI_KEY_UPDATED_EVENT, onKeyUpdate);
  }, [notice]);

  // Restore saved orb position, language, and speed
  useEffect(() => {
    const updateVp = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      setViewport({ width: w, height: h });
      setPos((prev) => ({
        side: prev.side,
        bottom: clampVoiceOrbBottom(prev.bottom, w, h),
      }));
    };
    updateVp();
    try {
      const savedPos = localStorage.getItem(POS_STORAGE_KEY);
      if (savedPos) {
        const parsed = JSON.parse(savedPos) as Partial<VoiceOrbPos>;
        if (parsed.side === "left" || parsed.side === "right") {
          setPos({
            side: parsed.side,
            bottom: clampVoiceOrbBottom(
              typeof parsed.bottom === "number" ? parsed.bottom : VOICE_ORB_DEFAULT_POS.bottom,
              window.innerWidth,
              window.innerHeight
            ),
          });
        }
      }
      const savedLang = localStorage.getItem(LANG_STORAGE_KEY) as VoiceTeacherLanguageId | null;
      if (savedLang && VOICE_TEACHER_LANGUAGES.some((l) => l.id === savedLang)) {
        setLanguageId(savedLang);
      }
      const savedRate = Number(localStorage.getItem(RATE_STORAGE_KEY));
      if (SPEED_OPTIONS.includes(savedRate as (typeof SPEED_OPTIONS)[number])) {
        setRate(savedRate);
      }
    } catch {
      // ignore malformed storage
    }
    window.addEventListener("resize", updateVp);
    return () => window.removeEventListener("resize", updateVp);
  }, []);

  const stopAll = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    try {
      recRef.current?.abort?.();
      recRef.current?.stop();
    } catch {
      // ignore
    }
    recRef.current = null;
    if (liveHandleRef.current) {
      liveHandleRef.current.close();
      liveHandleRef.current = null;
    }
    if (micStreamRef.current) {
      for (const track of micStreamRef.current.getTracks()) track.stop();
      micStreamRef.current = null;
    }
    if (mp3AudioRef.current) {
      mp3AudioRef.current.pause();
      mp3AudioRef.current.src = "";
      mp3AudioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setIsLiveSession(false);
    setPaused(false);
    setPhase("idle");
  }, []);

  // Immediately stop mic & audio if navigating onto an exam/interview route or unmounting
  useEffect(() => {
    if (!allowedRoute) {
      stopAll();
      setNotice("none");
      setLangMenuOpen(false);
    }
  }, [allowedRoute, stopAll]);

  useEffect(() => {
    return () => stopAll();
  }, [stopAll]);

  // Apply playback speed change immediately to active audio
  useEffect(() => {
    if (mp3AudioRef.current) {
      mp3AudioRef.current.playbackRate = rate;
    }
    if (remoteAudioRef.current) {
      remoteAudioRef.current.playbackRate = rate;
    }
  }, [rate]);

  const showTransientError = useCallback((msg: string, isKey = false) => {
    setNotice(isKey ? "key_required" : "error");
    setNoticeText(msg);
    setPhase("idle");
  }, []);

  const speakWithFallback = useCallback(
    (text: string, audioDataUrl: string | null, locale: string) => {
      if (!text.trim() && !audioDataUrl) {
        setPhase("idle");
        return;
      }
      lastSpeechRef.current = { text, audioDataUrl, locale };
      setPaused(false);
      setPhase("speaking");
      setNotice("none");

      if (audioDataUrl) {
        const audio = new Audio(audioDataUrl);
        audio.playbackRate = rate;
        mp3AudioRef.current = audio;
        audio.onended = () => {
          mp3AudioRef.current = null;
          setPhase("idle");
        };
        audio.onerror = () => {
          mp3AudioRef.current = null;
          setPhase("idle");
        };
        void audio.play().catch(() => {
          showTransientError("Tap Replay to hear your teacher.");
        });
        return;
      }

      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        showTransientError("Voice playback is unavailable on this browser.");
        return;
      }

      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        const voice = pickBestDeviceVoice(locale);
        if (voice) {
          utter.voice = voice;
          utter.lang = voice.lang;
        } else {
          utter.lang = locale;
        }
        utter.rate = rate;
        utter.pitch = 1;
        utter.onend = () => setPhase("idle");
        utter.onerror = () => setPhase("idle");
        window.speechSynthesis.speak(utter);
      } catch {
        showTransientError("Could not play voice on this device.");
      }
    },
    [rate, showTransientError]
  );

  const askFallbackTeacher = useCallback(
    async (question: string) => {
      const trimmed = question.trim();
      if (!trimmed) {
        setPhase("idle");
        return;
      }
      lastQuestionRef.current = trimmed;
      setPhase("thinking");
      setNotice("none");

      const controller = new AbortController();
      abortRef.current = controller;
      const { pageTitle, pageContext } = capturePageContext();

      try {
        const res = await fetch("/api/voice-teacher/ask", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            question: trimmed,
            languageId,
            pagePath: pathname,
            pageTitle,
            pageContext,
            studentName,
            history: historyRef.current.slice(-6),
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          speechText?: string;
          audioDataUrl?: string | null;
          speechLocale?: string;
          code?: string;
          error?: string;
        };
        if (controller.signal.aborted) return;
        if (res.status === 402 || data.code === "KEY_REQUIRED") {
          showTransientError(
            data.error ?? "Add your free AI key to start your personal Voice Teacher.",
            true
          );
          return;
        }
        if (!res.ok || !data.speechText) {
          showTransientError(data.error ?? "Could not reach your AI teacher right now.");
          return;
        }
        historyRef.current = [
          ...historyRef.current.slice(-4),
          { role: "user", text: trimmed },
          { role: "assistant", text: data.speechText.slice(0, 600) },
        ];
        speakWithFallback(
          data.speechText,
          data.audioDataUrl ?? null,
          data.speechLocale ?? getVoiceTeacherLanguage(languageId).speechLocale
        );
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        showTransientError("Network issue. Tap the teacher to try again.");
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
      }
    },
    [languageId, pathname, showTransientError, speakWithFallback, studentName]
  );

  const startFallbackMic = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      // No browser STT (e.g., Firefox) — teach the active screen topic immediately!
      const { pageTitle } = capturePageContext();
      void askFallbackTeacher(
        pageTitle
          ? `Explain "${pageTitle}" in full, very easy detail with a real-life story, step-by-step breakdown, example, and common mistake.`
          : "Explain what I am learning on this screen in very easy step-by-step detail."
      );
      return;
    }

    const lang = getVoiceTeacherLanguage(languageId);
    const rec = new Ctor();
    rec.lang = lang.speechLocale;
    rec.interimResults = false;
    rec.continuous = false;
    rec.maxAlternatives = 1;

    let captured = "";
    rec.onresult = (ev) => {
      const parts: string[] = [];
      for (let i = 0; i < ev.results.length; i += 1) {
        const res = ev.results[i];
        if (res?.[0]?.transcript) parts.push(res[0].transcript);
      }
      captured = parts.join(" ").trim();
    };
    rec.onerror = (ev) => {
      recRef.current = null;
      if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
        showTransientError("Allow microphone access in your browser to ask doubts.");
        return;
      }
      setPhase("idle");
    };
    rec.onend = () => {
      recRef.current = null;
      if (captured) {
        void askFallbackTeacher(captured);
      } else {
        setPhase("idle");
      }
    };

    try {
      recRef.current = rec;
      setPhase("listening");
      setNotice("none");
      rec.start();
    } catch {
      recRef.current = null;
      showTransientError("Microphone could not start. Tap to retry.");
    }
  }, [askFallbackTeacher, languageId, showTransientError]);

  const startTeacherSession = useCallback(async () => {
    setLangMenuOpen(false);
    setNotice("none");

    // Fast client hint before network round-trip if we already know no key exists
    if (localKeyMeta && !localKeyMeta.configured) {
      setNotice("key_required");
      setNoticeText("Add your free AI key to start your personal Voice Teacher.");
      return;
    }

    setPhase("connecting");
    const { pageTitle, pageContext } = capturePageContext();

    // Try Gemini Live BYOK first (best native multilingual audio-to-audio — Telugu/Hindi/Tamil/etc.)
    try {
      const sessRes = await fetch("/api/voice-teacher/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          languageId,
          pagePath: pathname,
          pageTitle,
          pageContext,
          studentName,
        }),
      });
      const sess = (await sessRes.json()) as {
        ok?: boolean;
        mode?: string;
        authToken?: string;
        webrtcUrl?: string;
        error?: string;
      };

      if (sess.mode === "key_required") {
        showTransientError(
          sess.error ?? "Add your free AI key to start your personal Voice Teacher.",
          true
        );
        return;
      }

      if (
        sess.ok &&
        sess.mode === "gemini_live" &&
        sess.authToken &&
        sess.webrtcUrl &&
        remoteAudioRef.current &&
        typeof navigator !== "undefined" &&
        navigator.mediaDevices?.getUserMedia
      ) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        micStreamRef.current = stream;
        const lang = getVoiceTeacherLanguage(languageId);
        const kickoffPrompt = pageTitle
          ? `Greet the student briefly and warmly in ${lang.id === "auto" ? "their language or simple Indian English" : lang.label}, and invite them to ask any doubt on "${pageTitle}" or say "teach me this topic in detail".`
          : `Greet the student warmly and ask what topic they want explained in full detail today.`;

        const handle = await connectGeminiLiveWebRtc({
          webrtcUrl: sess.webrtcUrl,
          authToken: sess.authToken,
          mediaStream: stream,
          audioElement: remoteAudioRef.current,
          initialPrompt: kickoffPrompt,
          onEvent: (ev) => {
            if (ev.event_type === "speech.start" && ev.source === "model") {
              setPhase("speaking");
            } else if (ev.event_type === "speech.stop" && ev.source === "model") {
              setPhase("listening");
            } else if (ev.event_type === "speech.start" && ev.source === "user") {
              setPhase("listening");
            } else if (ev.event_type === "speech.stop" && ev.source === "user") {
              setPhase("thinking");
            } else if (ev.event_type === "error") {
              stopAll();
              showTransientError("Live voice ended. Tap the teacher to reconnect.");
            }
          },
          onStateChange: (state) => {
            if (state === "connected") {
              setIsLiveSession(true);
              setPhase("listening");
            } else if (state === "failed" || state === "disconnected") {
              stopAll();
            }
          },
        });
        liveHandleRef.current = handle;
        setIsLiveSession(true);
        setPhase("listening");
        return;
      }
    } catch {
      // Cleanly fall through to multi-provider BYOK fallback
      if (micStreamRef.current) {
        for (const t of micStreamRef.current.getTracks()) t.stop();
        micStreamRef.current = null;
      }
    }

    // Fallback: Groq / OpenAI / DeepSeek / NVIDIA / OpenRouter BYOK (mic STT -> spoken TTS)
    startFallbackMic();
  }, [
    languageId,
    localKeyMeta,
    pathname,
    showTransientError,
    startFallbackMic,
    stopAll,
    studentName,
  ]);

  const handleOrbTap = useCallback(() => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    // Tap during active Gemini Live or fallback speech interrupts/stops cleanly
    if (phase === "listening" && recRef.current) {
      try {
        recRef.current.stop();
      } catch {
        // ignore
      }
      return;
    }
    if (phase === "speaking" && !isLiveSession) {
      stopAll();
      startFallbackMic();
      return;
    }
    if (phase !== "idle") {
      stopAll();
      return;
    }
    if (notice !== "none") {
      setNotice("none");
    }
    void startTeacherSession();
  }, [isLiveSession, notice, phase, startFallbackMic, startTeacherSession, stopAll]);

  // Listen to global toggle event (e.g., if sidebar or menu triggers the Voice Teacher)
  useEffect(() => {
    const onToggle = () => {
      if (!allowedRoute) return;
      handleOrbTap();
    };
    window.addEventListener(VOICE_TEACHER_TOGGLE_EVENT, onToggle);
    return () => window.removeEventListener(VOICE_TEACHER_TOGGLE_EVENT, onToggle);
  }, [allowedRoute, handleOrbTap]);

  const handlePauseToggle = () => {
    if (isLiveSession && liveHandleRef.current && remoteAudioRef.current) {
      if (paused) {
        liveHandleRef.current.setAudioEnabled(true);
        void remoteAudioRef.current.play().catch(() => {});
        setPaused(false);
        setPhase("speaking");
      } else {
        liveHandleRef.current.setAudioEnabled(false);
        remoteAudioRef.current.pause();
        setPaused(true);
      }
      return;
    }
    if (mp3AudioRef.current) {
      if (paused) {
        void mp3AudioRef.current.play().catch(() => {});
        setPaused(false);
        setPhase("speaking");
      } else {
        mp3AudioRef.current.pause();
        setPaused(true);
      }
      return;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      if (paused) {
        window.speechSynthesis.resume();
        setPaused(false);
        setPhase("speaking");
      } else {
        window.speechSynthesis.pause();
        setPaused(true);
      }
    }
  };

  const handleReplay = () => {
    if (lastSpeechRef.current) {
      speakWithFallback(
        lastSpeechRef.current.text,
        lastSpeechRef.current.audioDataUrl,
        lastSpeechRef.current.locale
      );
      return;
    }
    if (lastQuestionRef.current) {
      void askFallbackTeacher(lastQuestionRef.current);
    }
  };

  const handleCycleSpeed = () => {
    const idx = SPEED_OPTIONS.indexOf(rate as (typeof SPEED_OPTIONS)[number]);
    const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length] ?? 1;
    setRate(next);
    try {
      localStorage.setItem(RATE_STORAGE_KEY, String(next));
    } catch {
      // ignore
    }
  };

  const handleSelectLang = (nextId: VoiceTeacherLanguageId) => {
    setLanguageId(nextId);
    setLangMenuOpen(false);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, nextId);
    } catch {
      // ignore
    }
    if (isLiveSession && liveHandleRef.current) {
      const lang = getVoiceTeacherLanguage(nextId);
      liveHandleRef.current.sendEvent({
        event_type: "input",
        content: [
          {
            type: "text",
            text: `From now on, please teach strictly in ${lang.label}. ${lang.instruction}`,
          },
        ],
        mode: "queue",
      });
    }
  };

  // Draggable orb with edge snap
  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const rect = orbRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragMetaRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originLeft: rect.left,
      originTop: rect.top,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const meta = dragMetaRef.current;
    if (!meta || meta.pointerId !== e.pointerId) return;
    const dx = e.clientX - meta.startX;
    const dy = e.clientY - meta.startY;
    if (!meta.moved && Math.hypot(dx, dy) < 8) return;
    meta.moved = true;
    setDragging(true);
    const size = getVoiceOrbSize(viewport.width);
    const left = Math.min(Math.max(8, meta.originLeft + dx), viewport.width - size - 8);
    const top = Math.min(Math.max(8, meta.originTop + dy), viewport.height - size - 8);
    setDragStyle({ left, top });
  };

  const onPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const meta = dragMetaRef.current;
    if (!meta || meta.pointerId !== e.pointerId) return;
    dragMetaRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    if (meta.moved) {
      suppressNextClickRef.current = true;
      const size = getVoiceOrbSize(viewport.width);
      const finalLeft = dragStyle?.left ?? meta.originLeft;
      const finalTop = dragStyle?.top ?? meta.originTop;
      const next = snapVoiceOrbToEdge(
        finalLeft + size / 2,
        viewport.height - (finalTop + size),
        viewport.width,
        viewport.height
      );
      setPos(next);
      try {
        localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
    }
    setDragging(false);
    setDragStyle(null);
  };

  if (!allowedRoute || hideFloatingTrigger) {
    return null;
  }

  const size = getVoiceOrbSize(viewport.width);
  const activeLang = getVoiceTeacherLanguage(languageId);
  const isActive = phase !== "idle";
  const sideInset = viewport.width < 640 ? 12 : 18;
  const edgeStyle: React.CSSProperties = dragStyle
    ? { left: dragStyle.left, top: dragStyle.top }
    : {
        [pos.side]: sideInset,
        bottom: `calc(${pos.bottom}px + env(safe-area-inset-bottom, 0px))`,
      };
  const anchorClass = pos.side === "left" ? "left-0 items-start" : "right-0 items-end";
  const openBelow = dragStyle
    ? dragStyle.top < viewport.height / 2
    : pos.bottom > viewport.height / 2;
  const popYClass = openBelow ? "top-[calc(100%+10px)]" : "bottom-[calc(100%+10px)]";
  const langYClass = openBelow ? "top-[calc(100%+56px)]" : "bottom-[calc(100%+56px)]";

  return (
    <div
      className={`fixed z-[75] print:hidden select-none ${dragging ? "" : "transition-[bottom,left,right] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]"}`}
      style={edgeStyle}
    >
      {/* Hidden audio element for real-time Gemini Live WebRTC voice */}
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" aria-hidden="true" />

      {/* Popover stack (strictly NO transcript, NO chat messages — only compact controls/key setup) */}
      <div className={`relative flex flex-col gap-2 ${anchorClass}`}>
        {notice === "key_required" && (
          <div
            role="dialog"
            aria-label="Voice Teacher setup"
            data-open-direction={openBelow ? "below" : "above"}
            className={`absolute ${popYClass} ${pos.side === "left" ? "left-0" : "right-0"} w-[240px] rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] p-3 shadow-[var(--sh-lg)] space-y-2`}
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-semibold text-[var(--ink)] leading-snug">
                Add your free AI key to start your Voice Teacher in any language.
              </p>
              <button
                type="button"
                aria-label="Dismiss teacher notice"
                onClick={() => setNotice("none")}
                className="text-[var(--ink-3)] hover:text-[var(--ink)] p-0.5 cursor-pointer shrink-0"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setNotice("none");
                dispatchOpenAiKeyModal();
              }}
              className="btn btn-primary press w-full !h-9 text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>Add Free AI Key</span>
            </button>
          </div>
        )}

        {notice === "error" && noticeText && (
          <div
            role="status"
            aria-live="polite"
            className={`absolute ${popYClass} ${pos.side === "left" ? "left-0" : "right-0"} max-w-[240px] rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] px-3 py-2 shadow-[var(--sh-lg)] flex items-center gap-2 text-[11px] font-semibold text-[var(--ink)]`}
          >
            <span className="leading-snug">{noticeText}</span>
            <button
              type="button"
              aria-label="Dismiss message"
              onClick={() => setNotice("none")}
              className="text-[var(--ink-3)] hover:text-[var(--ink)] shrink-0 cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}

        {langMenuOpen && (
          <div
            role="menu"
            aria-label="Teacher language"
            className={`absolute ${langYClass} ${pos.side === "left" ? "left-0" : "right-0"} w-[212px] max-h-[260px] overflow-y-auto rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] p-1.5 shadow-[var(--sh-xl)] space-y-0.5`}
          >
            {VOICE_TEACHER_LANGUAGES.map((lang) => {
              const selected = lang.id === languageId;
              return (
                <button
                  key={lang.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  onClick={() => handleSelectLang(lang.id)}
                  className={`w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-semibold transition-colors cursor-pointer ${
                    selected
                      ? "bg-[#4F46E5]/12 text-[#4F46E5] dark:text-[#A5B4FC]"
                      : "text-[var(--ink)] hover:bg-[var(--paper-2)]"
                  }`}
                >
                  <span className="truncate">{lang.label}</span>
                  <span className="text-[10px] opacity-75 shrink-0">{lang.shortLabel}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Compact Voice Control Strip (strictly voice controls, zero transcript text) */}
        {isActive && (
          <div
            role="toolbar"
            aria-label="Voice teacher controls"
            className={`absolute ${popYClass} ${pos.side === "left" ? "left-0" : "right-0"} flex items-center gap-1 rounded-full border border-[var(--line-mid)] bg-[var(--surface)]/95 backdrop-blur-md px-2 py-1.5 shadow-[var(--sh-lg)]`}
          >
            <button
              type="button"
              onClick={handlePauseToggle}
              aria-label={paused ? "Resume teacher" : "Pause teacher"}
              disabled={phase === "thinking" || phase === "connecting"}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--paper-2)] text-[var(--ink)] hover:text-[#4F46E5] disabled:opacity-40 cursor-pointer"
            >
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            </button>
            {!isLiveSession && (
              <button
                type="button"
                onClick={handleReplay}
                aria-label="Replay last explanation"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--paper-2)] text-[var(--ink)] hover:text-[#4F46E5] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={handleCycleSpeed}
              aria-label={`Speech speed ${rate}x`}
              className="inline-flex h-8 min-w-[38px] items-center justify-center rounded-full bg-[var(--paper-2)] px-1.5 font-mono text-[10.5px] font-bold text-[var(--ink)] hover:text-[#4F46E5] tabular-nums cursor-pointer"
            >
              {rate}×
            </button>
            <button
              type="button"
              onClick={() => setLangMenuOpen((v) => !v)}
              aria-label="Choose teacher language"
              aria-expanded={langMenuOpen}
              className="inline-flex h-8 items-center gap-1 rounded-full bg-[var(--paper-2)] px-2 text-[10.5px] font-bold text-[var(--ink)] hover:text-[#4F46E5] cursor-pointer whitespace-nowrap"
            >
              <Globe className="h-3 w-3 shrink-0" />
              <span>{activeLang.shortLabel}</span>
            </button>
            <button
              type="button"
              onClick={stopAll}
              aria-label="Stop voice teacher"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-rose-500/12 text-rose-600 dark:text-rose-300 hover:bg-rose-500/20 cursor-pointer"
            >
              <Square className="h-3 w-3 fill-current" />
            </button>
          </div>
        )}

        {/* Small Floating Animated Voice Teacher Orb */}
        <button
          ref={orbRef}
          type="button"
          data-voice-teacher-orb="true"
          data-teacher-phase={phase}
          aria-label={
            phase === "idle"
              ? "Ask Voice Teacher"
              : phase === "listening"
                ? "Listening — tap to finish question"
                : phase === "speaking"
                  ? "Teacher speaking — tap to interrupt or stop"
                  : phase === "thinking"
                    ? "Teacher thinking — tap to cancel"
                    : "Connecting to Voice Teacher"
          }
          title={
            phase === "idle"
              ? "Ask Voice Teacher (Any language)"
              : phase === "listening"
                ? "Listening..."
                : phase === "speaking"
                  ? "Speaking..."
                  : "Thinking..."
          }
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onClick={handleOrbTap}
          style={{ width: size, height: size, touchAction: "none" }}
          className={`relative inline-flex items-center justify-center rounded-full text-white shadow-[0_8px_24px_-6px_rgba(79,70,229,0.55)] cursor-pointer active:scale-[0.95] transition-[transform,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] ${
            phase === "listening"
              ? "bg-emerald-600 shadow-[0_8px_24px_-6px_rgba(5,150,105,0.55)]"
              : phase === "speaking"
                ? "bg-[#4F46E5]"
                : phase === "thinking" || phase === "connecting"
                  ? "bg-[#312E81]"
                  : "bg-[#1B1B4B] hover:bg-[#4F46E5]"
          }`}
        >
          {/* Ambient state rings */}
          {phase === "listening" && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-1.5 rounded-full border-2 border-emerald-400/70 animate-ping motion-reduce:animate-none"
            />
          )}
          {(phase === "thinking" || phase === "connecting") && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-1 rounded-full border-2 border-transparent border-t-indigo-300 border-r-indigo-300/60 animate-spin motion-reduce:animate-none"
            />
          )}
          {phase === "speaking" && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-1.5 rounded-full bg-[#6366F1]/25 animate-pulse motion-reduce:animate-none"
            />
          )}

          {/* Core animated icon */}
          {phase === "speaking" ? (
            <span className="relative flex items-center justify-center gap-[3px] h-5" aria-hidden="true">
              <span className="rl-vt-bar rl-vt-bar-1 w-[3px] h-4 rounded-full bg-white" />
              <span className="rl-vt-bar rl-vt-bar-2 w-[3px] h-5 rounded-full bg-white" />
              <span className="rl-vt-bar rl-vt-bar-3 w-[3px] h-3.5 rounded-full bg-white" />
            </span>
          ) : phase === "listening" ? (
            <Mic className="relative h-5 w-5" aria-hidden="true" />
          ) : (
            <GraduationCap className="relative h-[22px] w-[22px]" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
}
