"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Globe,
  KeyRound,
  Lock,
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
  VOICE_TEACHER_NAME,
  clampVoiceOrbBottom,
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
import { notifyVoiceSessionActivity } from "./SessionGuard";

/** Friendly stylized inline SVG female avatar for Loop Guru (AI Voice Teacher). */
function LoopGuruAvatar({ active }: { active: boolean }) {
  return (
    <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#EEF2FF] to-[#E0E7FF] dark:from-[#312E81] dark:to-[#1E1B4B] ring-2 ring-[#4F46E5]/30">
      <svg
        viewBox="0 0 36 36"
        className="h-9 w-9 rounded-full"
        aria-hidden="true"
      >
        {/* Long dark hair behind neck/shoulders */}
        <path
          d="M8.5 16.5c0-6.2 4.1-10.2 9.5-10.2s9.5 4 9.5 10.2l1.2 12.2c.2 1.8-1.1 3.3-2.9 3.3H10.2c-1.8 0-3.1-1.5-2.9-3.3l1.2-12.2z"
          fill="#1E1B4B"
        />
        {/* Shoulders / kurta collar */}
        <path d="M6.5 36c1.6-6.2 6-9.3 11.5-9.3s9.9 3.1 11.5 9.3" fill="#4F46E5" />
        <path d="M14 27.1c1.2 1.7 2.5 2.5 4 2.5s2.8-.8 4-2.5" fill="none" stroke="#EEF2FF" strokeWidth="1.2" strokeLinecap="round" />
        {/* Neck */}
        <rect x="15.5" y="22.8" width="5" height="4.8" rx="1.6" fill="#F2C9A5" />
        {/* Face */}
        <circle cx="18" cy="16.4" r="7.4" fill="#F2C9A5" />
        {/* Parted dark hair framing forehead */}
        <path
          d="M10.4 16.2c.5-4.7 3.7-7.7 7.6-7.7 4 0 7.1 3 7.6 7.7-1.7-2.6-4.1-4.1-6.5-4.5-1-.2-2-.2-2.9 0-2.1.4-4.2 1.9-5.8 4.5z"
          fill="#1E1B4B"
        />
        {/* Small earrings */}
        <circle cx="10.8" cy="18.6" r="1" fill="#FACC15" />
        <circle cx="25.2" cy="18.6" r="1" fill="#FACC15" />
        {/* Stylish round glasses */}
        <circle cx="14.7" cy="16.2" r="2.35" fill="none" stroke="#312E81" strokeWidth="1.15" />
        <circle cx="21.3" cy="16.2" r="2.35" fill="none" stroke="#312E81" strokeWidth="1.15" />
        <line x1="17.05" y1="16.2" x2="18.95" y2="16.2" stroke="#312E81" strokeWidth="1.1" />
        {/* Eyes */}
        <circle cx="14.7" cy="16.3" r="0.85" fill="#1E1B4B" />
        <circle cx="21.3" cy="16.3" r="0.85" fill="#1E1B4B" />
        {/* Tiny warm bindi */}
        <circle cx="18" cy="13.4" r="0.65" fill="#C2410C" />
        {/* Warm smile */}
        <path
          d="M15.3 20.1c.85 1 1.75 1.45 2.7 1.45s1.85-.45 2.7-1.45"
          fill="none"
          stroke="#9A3412"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
      </svg>
      {/* Always-on emerald active indicator */}
      <span
        aria-hidden="true"
        className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[var(--surface)] ${
          active ? "bg-emerald-500 animate-pulse motion-reduce:animate-none" : "bg-emerald-500"
        }`}
      />
    </span>
  );
}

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
  isProLocked = false,
  hideFloatingTrigger = false,
}: {
  studentName?: string;
  aiKeyMeta?: PersonalAiKeyMetaClient | null;
  isProLocked?: boolean;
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
  const [notice, setNotice] = useState<"none" | "key_required" | "pro_required" | "error">("none");
  const [noticeText, setNoticeText] = useState<string>("");
  const [isLiveSession, setIsLiveSession] = useState(false);
  const [localKeyMeta, setLocalKeyMeta] = useState<PersonalAiKeyMetaClient | null>(aiKeyMeta ?? null);

  const orbRef = useRef<HTMLButtonElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const mp3AudioRef = useRef<HTMLAudioElement | null>(null);
  const mp3ObjectUrlRef = useRef<string | null>(null);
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
    if (mp3ObjectUrlRef.current) {
      try {
        URL.revokeObjectURL(mp3ObjectUrlRef.current);
      } catch {
        // ignore
      }
      mp3ObjectUrlRef.current = null;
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

  // Keep user session alive continuously while speaking/listening hands-free with Loop Guru
  useEffect(() => {
    if (phase === "idle" || paused) return;
    notifyVoiceSessionActivity();
    const keepAliveId = window.setInterval(() => {
      notifyVoiceSessionActivity();
    }, 25_000);
    return () => window.clearInterval(keepAliveId);
  }, [phase, paused]);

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
            streamAudio: true,
            history: historyRef.current.slice(-6),
          }),
        });
        if (controller.signal.aborted) return;
        const contentType = res.headers.get("content-type") || "";
        if (res.ok && contentType.includes("audio/mpeg")) {
          const blob = await res.blob();
          if (controller.signal.aborted) return;
          if (mp3ObjectUrlRef.current) {
            try {
              URL.revokeObjectURL(mp3ObjectUrlRef.current);
            } catch {
              // ignore
            }
          }
          const objectUrl = URL.createObjectURL(blob);
          mp3ObjectUrlRef.current = objectUrl;
          historyRef.current = [
            ...historyRef.current.slice(-4),
            { role: "user", text: trimmed },
          ];
          speakWithFallback(
            "",
            objectUrl,
            res.headers.get("x-speech-locale") || getVoiceTeacherLanguage(languageId).speechLocale
          );
          return;
        }
        const data = (await res.json()) as {
          ok?: boolean;
          speechText?: string;
          audioDataUrl?: string | null;
          speechLocale?: string;
          code?: string;
          error?: string;
        };
        if (controller.signal.aborted) return;
        if (res.status === 403 && data.code === "PRO_REQUIRED") {
          setNotice("pro_required");
          setNoticeText(data.error ?? "Loop Guru is available on RoleLoop Pro (₹199/mo).");
          setPhase("idle");
          return;
        }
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

    if (isProLocked) {
      setNotice("pro_required");
      setNoticeText("Loop Guru is available on RoleLoop Pro (₹199/mo).");
      return;
    }

    const hasGeminiKey = Boolean(
      localKeyMeta?.keys?.some((k) => k.provider === "gemini") ||
        localKeyMeta?.provider === "gemini"
    );

    // Fast client hint: show step-by-step free Gemini key popup whenever no Gemini key is saved
    if (localKeyMeta && !hasGeminiKey) {
      setNotice("key_required");
      setNoticeText("Add your free Gemini key to start Loop Guru.");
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
        code?: string;
        hasPersonalKey?: boolean;
        provider?: string | null;
        authToken?: string;
        webrtcUrl?: string;
        error?: string;
      };

      if (sessRes.status === 403 || sess.code === "PRO_REQUIRED" || sess.mode === "pro_required") {
        setNotice("pro_required");
        setNoticeText(sess.error ?? "Loop Guru is available on RoleLoop Pro (₹199/mo).");
        setPhase("idle");
        return;
      }

      if (sess.mode === "key_required" || (sess.mode === "fallback" && sess.provider !== "gemini")) {
        if (sess.hasPersonalKey && !localKeyMeta?.configured) {
          setLocalKeyMeta({
            configured: true,
            provider: (sess.provider ?? null) as PersonalAiKeyMetaClient["provider"],
            maskedHint: null,
            updatedAt: null,
          });
        }
        showTransientError(
          sess.error ?? "Add your free Gemini key to start Loop Guru.",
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
              notifyVoiceSessionActivity();
              setPhase("speaking");
            } else if (ev.event_type === "speech.stop" && ev.source === "model") {
              notifyVoiceSessionActivity();
              setPhase("listening");
            } else if (ev.event_type === "speech.start" && ev.source === "user") {
              notifyVoiceSessionActivity();
              setPhase("listening");
            } else if (ev.event_type === "speech.stop" && ev.source === "user") {
              notifyVoiceSessionActivity();
              setPhase("thinking");
            } else if (ev.event_type === "error") {
              stopAll();
              showTransientError("Live voice ended. Tap Loop Guru to reconnect.");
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
    isProLocked,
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

  // Draggable pill with edge snap (uses actual rendered pill width/height)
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
    const rect = orbRef.current?.getBoundingClientRect();
    const w = rect?.width ?? 160;
    const h = rect?.height ?? 52;
    const left = Math.min(Math.max(8, meta.originLeft + dx), viewport.width - w - 8);
    const top = Math.min(Math.max(8, meta.originTop + dy), viewport.height - h - 8);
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
      const rect = orbRef.current?.getBoundingClientRect();
      const w = rect?.width ?? 160;
      const h = rect?.height ?? 52;
      const finalLeft = dragStyle?.left ?? meta.originLeft;
      const finalTop = dragStyle?.top ?? meta.originTop;
      const next = snapVoiceOrbToEdge(
        finalLeft + w / 2,
        viewport.height - (finalTop + h),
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

  const activeLang = getVoiceTeacherLanguage(languageId);
  const isActive = phase !== "idle";
  const statusText =
    isProLocked && phase === "idle"
      ? "Pro feature · Upgrade"
      : phase === "listening"
      ? "Listening to you…"
      : phase === "speaking"
        ? "Teaching · Tap to ask"
        : phase === "thinking"
          ? "Preparing lesson…"
          : phase === "connecting"
            ? "Connecting…"
            : languageId === "auto"
              ? "AI Voice Teacher"
              : `AI Teacher · ${activeLang.shortLabel}`;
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
        {notice === "pro_required" && (
          <div
            role="dialog"
            aria-label="Loop Guru Pro upgrade"
            data-open-direction={openBelow ? "below" : "above"}
            className={`absolute ${popYClass} ${pos.side === "left" ? "left-0" : "right-0"} w-[272px] sm:w-[292px] rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] p-3.5 shadow-[var(--sh-xl)] space-y-2.5`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2 min-w-0">
                <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#4F46E5]/12 text-[#4F46E5] dark:text-[#A5B4FC]">
                  <Lock className="h-3.5 w-3.5" />
                </span>
                <div className="space-y-0.5 min-w-0">
                  <p className="text-[13px] font-extrabold text-[var(--ink)] leading-tight">
                    {VOICE_TEACHER_NAME} is a Pro feature
                  </p>
                  <p className="text-[11px] font-medium text-[var(--ink-2)] leading-snug">
                    Upgrade to RoleLoop Pro to talk with your personal AI voice teacher in any language.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Dismiss Pro upgrade notice"
                onClick={() => setNotice("none")}
                className="text-[var(--ink-3)] hover:text-[var(--ink)] p-0.5 cursor-pointer shrink-0"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <Link
              href="/pricing?upgrade=pro"
              onClick={() => setNotice("none")}
              className="btn btn-primary press w-full !h-9 text-xs font-bold inline-flex items-center justify-center gap-1.5 no-underline"
            >
              <span>Upgrade to Pro (₹199/mo) &rarr;</span>
            </Link>
          </div>
        )}

        {notice === "key_required" && (
          <div
            role="dialog"
            aria-label="Voice Teacher setup"
            data-open-direction={openBelow ? "below" : "above"}
            className={`absolute ${popYClass} ${pos.side === "left" ? "left-0" : "right-0"} w-[280px] sm:w-[300px] rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] p-3.5 shadow-[var(--sh-xl)] space-y-2.5`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-0.5 min-w-0">
                <p className="text-[13px] font-extrabold text-[var(--ink)] leading-tight">
                  Add your free Gemini key
                </p>
                <p className="text-[11px] font-medium text-[var(--ink-2)] leading-snug">
                  Free &amp; takes 30 seconds — unlocks {VOICE_TEACHER_NAME} by voice in any language.
                </p>
              </div>
              <button
                type="button"
                aria-label="Dismiss teacher notice"
                onClick={() => setNotice("none")}
                className="text-[var(--ink-3)] hover:text-[var(--ink)] p-0.5 cursor-pointer shrink-0"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <ol className="space-y-1.5 rounded-xl bg-[var(--paper-2)]/80 px-2.5 py-2 text-[11px] font-medium text-[var(--ink-2)] leading-snug">
              <li className="flex items-start gap-2">
                <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#4F46E5] text-[9.5px] font-extrabold text-white">1</span>
                <span>
                  Open{" "}
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-[#4F46E5] dark:text-[#A5B4FC] underline"
                  >
                    Google AI Studio
                  </a>{" "}
                  &amp; sign in with Google.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#4F46E5] text-[9.5px] font-extrabold text-white">2</span>
                <span>Tap <strong>Create API key</strong> and copy the key (<code className="font-mono text-[10px]">AIza…</code>).</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#4F46E5] text-[9.5px] font-extrabold text-white">3</span>
                <span>Tap the button below and paste it.</span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => {
                setNotice("none");
                dispatchOpenAiKeyModal();
              }}
              className="btn btn-primary press w-full !h-9 text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>Add Free Gemini Key</span>
            </button>
            {localKeyMeta?.configured && (
              <button
                type="button"
                onClick={() => {
                  setNotice("none");
                  void startFallbackMic();
                }}
                className="w-full text-center text-[11px] font-semibold text-[var(--ink-3)] hover:text-[var(--ink)] underline cursor-pointer"
              >
                Use my saved key instead
              </button>
            )}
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

        {/* Always-On Loop Guru AI Voice Teacher Pill (Desktop, iPad & Mobile) */}
        <button
          ref={orbRef}
          type="button"
          data-voice-teacher-orb="true"
          data-teacher-phase={phase}
          aria-label={
            phase === "idle"
              ? `Ask ${VOICE_TEACHER_NAME} — AI Voice Teacher`
              : phase === "listening"
                ? `${VOICE_TEACHER_NAME} listening — tap to finish question`
                : phase === "speaking"
                  ? `${VOICE_TEACHER_NAME} speaking — tap to interrupt or stop`
                  : phase === "thinking"
                    ? `${VOICE_TEACHER_NAME} thinking — tap to cancel`
                    : `Connecting to ${VOICE_TEACHER_NAME}`
          }
          title={`${VOICE_TEACHER_NAME} · AI Voice Teacher (Any language)`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onClick={handleOrbTap}
          style={{ touchAction: "none" }}
          className={`relative inline-flex items-center gap-2 sm:gap-2.5 rounded-full border bg-[var(--surface)]/95 backdrop-blur-md pl-1.5 pr-1.5 py-1.5 sm:pl-2 sm:pr-2 sm:py-1.5 shadow-[0_10px_28px_-10px_rgba(27,27,75,0.42)] cursor-pointer active:scale-[0.97] transition-[transform,border-color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] ${
            phase === "listening"
              ? "border-emerald-500/70 shadow-[0_10px_28px_-10px_rgba(5,150,105,0.45)]"
              : phase === "speaking"
                ? "border-[#4F46E5]/70 shadow-[0_10px_28px_-10px_rgba(79,70,229,0.5)]"
                : phase === "thinking" || phase === "connecting"
                  ? "border-[#4F46E5]/50"
                  : "border-[var(--line-mid)] hover:border-[#4F46E5]/55"
          }`}
        >
          {/* Friendly illustrated avatar with live active emerald dot */}
          <LoopGuruAvatar active={isActive} />

          {/* Clear identity text (always visible on mobile & desktop) */}
          <span className="flex flex-col items-start text-left leading-tight min-w-0 pr-0.5 sm:pr-1">
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <span className="text-[12.5px] sm:text-[13px] font-extrabold tracking-[-0.01em] text-[var(--ink)]">
                {VOICE_TEACHER_NAME}
              </span>
              <span className="rounded bg-[#4F46E5]/12 px-1 py-0.25 text-[9px] font-extrabold uppercase tracking-wide text-[#4F46E5] dark:text-[#A5B4FC]">
                {isProLocked ? "PRO" : "AI"}
              </span>
            </span>
            <span
              className={`hidden sm:block text-[10.5px] font-semibold whitespace-nowrap ${
                phase === "listening"
                  ? "text-emerald-600 dark:text-emerald-300"
                  : phase === "speaking"
                    ? "text-[#4F46E5] dark:text-[#A5B4FC]"
                    : "text-[var(--ink-3)]"
              }`}
            >
              {statusText}
            </span>
          </span>

          {/* Right-side live Mic / Soundwave / Thinking badge */}
          <span
            aria-hidden="true"
            className={`relative inline-flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-full text-white transition-colors duration-150 ${
              phase === "listening"
                ? "bg-emerald-600"
                : phase === "speaking"
                  ? "bg-[#4F46E5]"
                  : phase === "thinking" || phase === "connecting"
                    ? "bg-[#312E81]"
                    : "bg-[#1B1B4B]"
            }`}
          >
            {phase === "listening" && (
              <span className="pointer-events-none absolute -inset-1 rounded-full border-2 border-emerald-400/70 animate-ping motion-reduce:animate-none" />
            )}
            {(phase === "thinking" || phase === "connecting") && (
              <span className="pointer-events-none absolute -inset-0.5 rounded-full border-2 border-transparent border-t-indigo-200 border-r-indigo-200/60 animate-spin motion-reduce:animate-none" />
            )}
            {isProLocked ? <Lock className="h-3.5 w-3.5" /> : phase === "speaking" ? (
              <span className="flex items-center justify-center gap-[2.5px] h-4">
                <span className="rl-vt-bar rl-vt-bar-1 w-[2.5px] h-3 rounded-full bg-white" />
                <span className="rl-vt-bar rl-vt-bar-2 w-[2.5px] h-4 rounded-full bg-white" />
                <span className="rl-vt-bar rl-vt-bar-3 w-[2.5px] h-2.5 rounded-full bg-white" />
              </span>
            ) : (
              <Mic className="h-4 w-4" />
            )}
          </span>
        </button>
      </div>
    </div>
  );
}
