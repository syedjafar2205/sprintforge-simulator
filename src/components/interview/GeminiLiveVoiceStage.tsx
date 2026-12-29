"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Code2, Loader2, MessageSquareText, Mic, MicOff, PhoneOff, Radio, Sparkles } from "lucide-react";
import {
  CAMERA_LIMITS,
  INTERVIEW_PERSONAS,
  type CompanyBarId,
  type ConfidenceLevel,
  type InterviewDifficulty,
  type InterviewPersonaId,
  type InterviewTurnRecord,
  type VideoSubmissionRecord,
} from "../../domain/camera-types";
import {
  buildLiveTurnsFromTranscriptEvents,
  connectGeminiLiveWebRtc,
  mergeLiveTurnsAndFeedback,
  type GeminiLiveDataEvent,
  type GeminiLiveSessionHandle,
  type LiveFeedbackEntry,
  type LiveTranscriptSegment,
} from "../../lib/gemini-live-client";
import { Button, Card } from "../roleloop/ui";
import { notifyVoiceSessionActivity } from "../roleloop/SessionGuard";
import { MobileBottomSheet } from "../mobile/MobileBottomSheet";
import {
  InterviewerTile,
  type InterviewerState,
  type MouthFrame,
} from "./InterviewerTile";

function pickSupportedRecorderMime(withVideo: boolean): string {
  if (typeof MediaRecorder === "undefined") return withVideo ? "video/webm" : "audio/webm";
  const candidates = withVideo
    ? ["video/webm;codecs=vp8,opus", "video/webm", "video/mp4"]
    : ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
  for (const m of candidates) {
    if (MediaRecorder.isTypeSupported(m)) return m;
  }
  return withVideo ? "video/webm" : "audio/webm";
}

const ROUND_DURATION_SEC = 10 * 60; // 10-minute structured round
const WRAP_UP_AT_SEC = 8 * 60 + 30; // Cue final question at 8:30 elapsed (1:30 left)

export interface GeminiLiveFinishPayload {
  submission: VideoSubmissionRecord;
  turns: InterviewTurnRecord[];
  playbackUrl: string | null;
  localPreviewUrl: string | null;
  sessionNumber: number | null;
}

export function GeminiLiveVoiceStage({
  personaId,
  confidenceLevel,
  focusTopics,
  difficulty,
  companyBar,
  targetRole,
  questionCount,
  resumeText,
  resumeFile,
  muted,
  onToggleMute,
  onCancel,
  onFallbackToStandard,
  onFinished,
}: {
  personaId: InterviewPersonaId;
  confidenceLevel: ConfidenceLevel;
  focusTopics: string[];
  difficulty: InterviewDifficulty;
  companyBar: CompanyBarId;
  targetRole: string;
  questionCount: 5 | 10;
  resumeText: string;
  resumeFile: File | null;
  muted: boolean;
  onToggleMute: () => void;
  onCancel: () => void;
  onFallbackToStandard: (reason: string) => void;
  onFinished: (payload: GeminiLiveFinishPayload) => void;
}) {
  const persona = INTERVIEW_PERSONAS[personaId];
  const cameraOn = confidenceLevel === "camera_verified";

  const [status, setStatus] = useState<"connecting" | "live" | "grading" | "error">("connecting");
  const [error, setError] = useState<string | null>(null);
  const [sessionNumber, setSessionNumber] = useState<number | null>(null);
  const [micMuted, setMicMuted] = useState(false);
  const [interviewerState, setInterviewerState] = useState<InterviewerState>("thinking");
  const [mouthFrame, setMouthFrame] = useState<MouthFrame>("closed");
  const [modelCaption, setModelCaption] = useState(`Connecting live to ${persona.name}...`);
  const [userCaption, setUserCaption] = useState("");
  const [elapsedSec, setElapsedSec] = useState(0);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [turnSec, setTurnSec] = useState(0);
  const [liveScoreStats, setLiveScoreStats] = useState<{ good: number; work: number }>({
    good: 0,
    work: 0,
  });
  const [showCodePad, setShowCodePad] = useState(false);
  const [codeSnippet, setCodeSnippet] = useState("");
  const [codeSentNotice, setCodeSentNotice] = useState(false);
  const [transcriptLines, setTranscriptLines] = useState<LiveTranscriptSegment[]>([]);
  const [transcriptSheetOpen, setTranscriptSheetOpen] = useState(false);
  const [wrapUpSent, setWrapUpSent] = useState(false);

  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const handleRef = useRef<GeminiLiveSessionHandle | null>(null);
  const nonceIdRef = useRef<string | null>(null);
  const sessionNumRef = useRef<number | null>(null);
  const startMsRef = useRef<number>(0);
  const segmentsRef = useRef<LiveTranscriptSegment[]>([]);
  const activeModelBufRef = useRef<string>("");
  const activeUserBufRef = useRef<string>("");
  const activeModelIdRef = useRef<string>("");
  const activeUserIdRef = useRef<string>("");
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number>(0);
  const endingRef = useRef<boolean>(false);
  const tabSwitchesRef = useRef<number>(0);
  const wrapUpSentRef = useRef<boolean>(false);
  const endAndGradeRef = useRef<() => Promise<void>>(async () => {});
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const liveFeedbackRef = useRef<LiveFeedbackEntry[]>([]);
  const backupUserSpeechRef = useRef<Array<{ text: string; timestampSec: number }>>([]);
  const backupRecRef = useRef<{ stop: () => void; onend: (() => void) | null } | null>(null);
  const micMutedRef = useRef<boolean>(false);
  micMutedRef.current = micMuted;
  const interviewerStateRef = useRef<InterviewerState>(interviewerState);
  interviewerStateRef.current = interviewerState;
  const modelCaptionRef = useRef<string>(modelCaption);
  modelCaptionRef.current = modelCaption;
  const userCaptionRef = useRef<string>(userCaption);
  userCaptionRef.current = userCaption;

  const cleanupMedia = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => null);
      audioCtxRef.current = null;
    }
    if (handleRef.current) {
      handleRef.current.close();
      handleRef.current = null;
    }
    try {
      backupRecRef.current?.stop();
    } catch {
      // ignore
    }
    backupRecRef.current = null;
    try {
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
    } catch {
      // ignore
    }
    if (streamRef.current) {
      for (const t of streamRef.current.getTracks()) t.stop();
      streamRef.current = null;
    }
    setMouthFrame("closed");
  }, []);

  // Mute output speaker cleanly
  useEffect(() => {
    if (remoteAudioRef.current) {
      remoteAudioRef.current.muted = muted;
    }
  }, [muted]);

  // Track tab switches privately for camera_verified review flags (never auto-shame)
  useEffect(() => {
    if (status !== "live") return;
    const onVisibility = () => {
      if (document.hidden) tabSwitchesRef.current += 1;
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [status]);

  // 10-minute round timer: cue final question at 8:30 elapsed, auto-save & show report at 10:00
  useEffect(() => {
    if (status !== "live") return;
    const id = window.setInterval(() => {
      const elapsed = Math.max(0, Math.round((Date.now() - startMsRef.current) / 1000));
      setElapsedSec(elapsed);
      setTurnSec((s) => (interviewerStateRef.current === "listening" ? s + 1 : 0));
      if (elapsed > 0 && elapsed % 30 === 0) {
        notifyVoiceSessionActivity();
      }

      if (elapsed >= WRAP_UP_AT_SEC && !wrapUpSentRef.current) {
        wrapUpSentRef.current = true;
        setWrapUpSent(true);
        handleRef.current?.sendEvent({
          event_type: "input",
          content: [
            {
              type: "text",
              text:
                persona.mode === "hr_interview"
                  ? "We have about 90 seconds left in this 10-minute HR round. Wrap up gently and ask one final closing HR question (for example, 'Do you have any questions for me?' or a brief reflection on why you want this role), then thank the candidate."
                  : "We have about 90 seconds left in this 10-minute technical round. Wrap up smoothly and ask one crisp final technical closing question, then thank the candidate and let them know their report is about to open.",
            },
          ],
          mode: "queue",
        });
      }

      if (elapsed >= ROUND_DURATION_SEC && !endingRef.current) {
        void endAndGradeRef.current();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [status, persona.mode]);

  // Keep live transcript scrolled to the newest message
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [transcriptLines.length, transcriptSheetOpen]);

  // Attach mouth-animation analyser to remote Gemini Live audio stream
  const attachRemoteMouthAnalyser = useCallback((remoteStream: MediaStream) => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => null);
      audioCtxRef.current = null;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(remoteStream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const buf = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!handleRef.current) {
          setMouthFrame("closed");
          return;
        }
        analyser.getByteFrequencyData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i];
        const avg = sum / buf.length;
        setMouthFrame(avg > 40 ? "open" : avg > 14 ? "half_open" : "closed");
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      // non-fatal: audio still plays cleanly
    }
  }, []);

  const flushTranscriptBuffer = useCallback((source: "user" | "model", tSec: number, overrideText?: string) => {
    const bufRef = source === "user" ? activeUserBufRef : activeModelBufRef;
    const finalTxt = (overrideText?.trim() || bufRef.current.trim());
    bufRef.current = "";
    if (!finalTxt) return;
    const seg: LiveTranscriptSegment = { source, text: finalTxt, timestampSec: tSec };
    const last = segmentsRef.current[segmentsRef.current.length - 1];
    // Avoid duplicating the exact same segment if both delta flush and stop deliver full text
    if (last && last.source === source && last.text === finalTxt) return;
    segmentsRef.current.push(seg);
    setTranscriptLines((prev) => [...prev, seg]);
    if (source === "user") setUserCaption(finalTxt);
    else setModelCaption(finalTxt);
  }, []);

  // Parallel browser SpeechRecognition backup so student answers are ALWAYS captured even if
  // Gemini Live WebRTC omits user transcript events on mobile/desktop.
  useEffect(() => {
    if (status !== "live" || typeof window === "undefined") return;
    type RecLike = {
      continuous: boolean;
      interimResults: boolean;
      lang: string;
      onresult: ((ev: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
      onerror: ((ev: { error?: string }) => void) | null;
      onend: (() => void) | null;
      start: () => void;
      stop: () => void;
    };
    const W = window as unknown as {
      SpeechRecognition?: new () => RecLike;
      webkitSpeechRecognition?: new () => RecLike;
    };
    const Rec = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!Rec) return;

    let stopped = false;
    let activeLang = "en-IN";
    let restartCount = 0;

    const launch = () => {
      if (stopped || restartCount >= 40) return;
      try {
        const rec = new Rec();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = activeLang;
        let interim = "";

        rec.onresult = (ev) => {
          if (micMutedRef.current) return;
          let finalChunk = "";
          let interimChunk = "";
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const r = ev.results[i];
            const txt = (r?.[0]?.transcript ?? "").trim();
            if (!txt) continue;
            if (r.isFinal) finalChunk += (finalChunk ? " " : "") + txt;
            else interimChunk += (interimChunk ? " " : "") + txt;
          }
          interim = interimChunk;
          if (finalChunk && interviewerStateRef.current !== "speaking") {
            const tSec = Math.max(0, Math.round((Date.now() - startMsRef.current) / 1000));
            backupUserSpeechRef.current.push({ text: finalChunk, timestampSec: tSec });
            if (!activeUserBufRef.current.trim()) {
              setUserCaption(finalChunk);
            }
          }
        };
        rec.onerror = (ev) => {
          if (ev?.error === "language-not-supported" && activeLang === "en-IN") {
            activeLang = "en-US";
          } else if (ev?.error === "not-allowed" || ev?.error === "service-not-allowed") {
            stopped = true;
          }
        };
        rec.onend = () => {
          if (interim.trim() && !micMutedRef.current && interviewerStateRef.current !== "speaking") {
            const tSec = Math.max(0, Math.round((Date.now() - startMsRef.current) / 1000));
            backupUserSpeechRef.current.push({ text: interim.trim(), timestampSec: tSec });
            interim = "";
          }
          if (!stopped && backupRecRef.current === rec) {
            restartCount += 1;
            window.setTimeout(launch, 250);
          }
        };
        rec.start();
        backupRecRef.current = rec;
      } catch {
        // non-fatal
      }
    };
    launch();
    return () => {
      stopped = true;
      try {
        backupRecRef.current?.stop();
      } catch {
        // ignore
      }
      backupRecRef.current = null;
    };
  }, [status]);

  const handleDataEvent = useCallback((ev: GeminiLiveDataEvent) => {
    const tSec = Math.max(0, Math.round((Date.now() - startMsRef.current) / 1000));
    const txId = ev.transcript_id || "";
    const evType = ev.event_type || "";
    const evText = ev.text ?? ev.transcript ?? ev.delta ?? "";
    const isInputTranscript =
      evType.startsWith("input.transcript") || evType === "input_transcription";
    const isOutputTranscript =
      evType.startsWith("output.transcript") || evType === "output_transcription";
    const inferredSource: "user" | "model" =
      ev.source === "user" || isInputTranscript ? "user" : "model";

    if (
      (isInputTranscript || isOutputTranscript) &&
      evType.endsWith(".start")
    ) {
      if (inferredSource === "user") {
        if (activeModelBufRef.current.trim()) flushTranscriptBuffer("model", tSec);
        if (activeUserBufRef.current.trim() && txId && txId !== activeUserIdRef.current) {
          flushTranscriptBuffer("user", tSec);
        }
        activeUserIdRef.current = txId;
      } else {
        if (activeUserBufRef.current.trim()) flushTranscriptBuffer("user", tSec);
        if (activeModelBufRef.current.trim() && txId && txId !== activeModelIdRef.current) {
          flushTranscriptBuffer("model", tSec);
        }
        activeModelIdRef.current = txId;
      }
      return;
    }
    if (
      (isInputTranscript || isOutputTranscript) &&
      (evType.endsWith(".delta") || evType.endsWith("_transcription")) &&
      evText
    ) {
      if (inferredSource === "user") {
        if (activeModelBufRef.current.trim()) flushTranscriptBuffer("model", tSec);
        if (txId && activeUserIdRef.current && txId !== activeUserIdRef.current && activeUserBufRef.current.trim()) {
          flushTranscriptBuffer("user", tSec);
        }
        activeUserIdRef.current = txId || activeUserIdRef.current;
        if (ev.transcription_type === "interim") {
          activeUserBufRef.current = evText;
        } else {
          activeUserBufRef.current += evText;
        }
        setUserCaption(activeUserBufRef.current.trim());
        setInterviewerState("listening");
      } else {
        if (activeUserBufRef.current.trim()) flushTranscriptBuffer("user", tSec);
        if (txId && activeModelIdRef.current && txId !== activeModelIdRef.current && activeModelBufRef.current.trim()) {
          flushTranscriptBuffer("model", tSec);
        }
        activeModelIdRef.current = txId || activeModelIdRef.current;
        if (ev.transcription_type === "interim") {
          activeModelBufRef.current = evText;
        } else {
          activeModelBufRef.current += evText;
        }
        setModelCaption(activeModelBufRef.current.trim());
        setInterviewerState("speaking");
      }
      return;
    }
    if ((isInputTranscript || isOutputTranscript) && evType.endsWith(".stop")) {
      if (inferredSource === "user") {
        flushTranscriptBuffer("user", tSec, evText || undefined);
        activeUserIdRef.current = "";
        setInterviewerState("thinking");
      } else {
        flushTranscriptBuffer("model", tSec, evText || undefined);
        activeModelIdRef.current = "";
        setInterviewerState("listening");
      }
      return;
    }
    if (ev.event_type === "output.interrupted") {
      flushTranscriptBuffer("model", tSec);
      setMouthFrame("closed");
      setInterviewerState("listening");
      return;
    }
    if (ev.event_type === "interaction.status_update" && ev.status === "idle") {
      flushTranscriptBuffer("model", tSec);
      flushTranscriptBuffer("user", tSec);
      setInterviewerState("listening");
      return;
    }
    if (ev.event_type === "function_call" && ev.name === "record_turn_feedback" && ev.call_id) {
      let args: Record<string, unknown> = {};
      if (typeof ev.arguments === "string") {
        try {
          args = JSON.parse(ev.arguments) as Record<string, unknown>;
        } catch {
          args = {};
        }
      } else if (ev.arguments && typeof ev.arguments === "object") {
        args = ev.arguments;
      }
      const rawScore = Number(args.score);
      const score = Number.isFinite(rawScore) ? Math.max(0, Math.min(100, Math.round(rawScore))) : 60;
      const tNum = Math.max(
        1,
        Math.min(questionCount, Math.round(Number(args.turn_number) || liveFeedbackRef.current.length + 1))
      );
      const latestModelSeg = [...segmentsRef.current].reverse().find((s) => s.source === "model")?.text || "";
      const latestUserSeg = [...segmentsRef.current].reverse().find((s) => s.source === "user")?.text || "";
      const entry = {
        turnNumber: tNum,
        questionText: String(args.question ?? "").trim().slice(0, 1200) || latestModelSeg || modelCaptionRef.current,
        answerText: String(args.student_answer ?? "").trim().slice(0, 3500) || latestUserSeg || userCaptionRef.current,
        score,
        mistake: String(args.mistake ?? "").trim().slice(0, 400),
        correctAnswer: String(args.correct_answer ?? "").trim().slice(0, 480),
        timestampSec: tSec,
      };
      const existingIdx = liveFeedbackRef.current.findIndex((f) => f.turnNumber === entry.turnNumber);
      if (existingIdx >= 0) liveFeedbackRef.current[existingIdx] = entry;
      else liveFeedbackRef.current.push(entry);

      const good = liveFeedbackRef.current.filter((f) => f.score >= 70).length;
      const work = liveFeedbackRef.current.length - good;
      setLiveScoreStats({ good, work });

      // Acknowledge immediately so the voice conversation never stalls
      handleRef.current?.sendEvent({
        event_type: "function_result",
        call_id: ev.call_id,
        name: ev.name,
        is_error: false,
        result: { ok: true },
      });
      return;
    }
    if (ev.event_type === "error" && ev.error?.message) {
      setError(ev.error.message);
    }
  }, [flushTranscriptBuffer, questionCount]);

  useEffect(() => {
    let cancelled = false;
    async function boot() {
      try {
        const form = new FormData();
        form.set("mode", persona.mode);
        form.set("confidenceLevel", confidenceLevel);
        form.set("focusTopics", JSON.stringify(focusTopics));
        form.set("difficulty", difficulty);
        form.set("companyBar", companyBar);
        if (targetRole.trim()) form.set("targetRole", targetRole.trim());
        form.set("questionCount", String(questionCount));
        if (resumeText.trim()) form.set("resumeText", resumeText.trim());
        if (resumeFile) form.set("resumeFile", resumeFile);

        const [stream, sessionRes] = await Promise.all([
          navigator.mediaDevices.getUserMedia(
            cameraOn
              ? {
                  video: { width: { ideal: 640, max: 854 }, height: { ideal: 480 }, facingMode: "user" },
                  audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
                }
              : {
                  audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
                  video: false,
                }
          ),
          fetch("/api/camera/live-session", { method: "POST", body: form }),
        ]);

        if (cancelled) {
          for (const t of stream.getTracks()) t.stop();
          return;
        }

        streamRef.current = stream;
        if (cameraOn && liveVideoRef.current) {
          liveVideoRef.current.srcObject = stream;
          void liveVideoRef.current.play().catch(() => null);
        }

        const data = (await sessionRes.json().catch(() => ({}))) as {
          nonceId?: string;
          sessionNumber?: number;
          authToken?: string;
          webrtcUrl?: string;
          error?: string;
        };
        if (!sessionRes.ok || !data.nonceId || !data.authToken || !data.webrtcUrl) {
          cleanupMedia();
          setStatus("error");
          setError(data.error ?? "Could not start Gemini Live Voice session.");
          return;
        }

        nonceIdRef.current = data.nonceId;
        sessionNumRef.current = data.sessionNumber ?? null;
        setSessionNumber(data.sessionNumber ?? null);

        // Record local take continuously for replay (4GB lab PC safe bitrates)
        chunksRef.current = [];
        const mime = pickSupportedRecorderMime(cameraOn);
        const rec = new MediaRecorder(stream, {
          mimeType: MediaRecorder.isTypeSupported(mime) ? mime : undefined,
          ...(cameraOn ? { videoBitsPerSecond: 500_000 } : {}),
          audioBitsPerSecond: 48_000,
        });
        rec.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunksRef.current.push(ev.data);
        };
        rec.start(1000);
        recorderRef.current = rec;
        startMsRef.current = Date.now();

        const audioEl = remoteAudioRef.current;
        if (!audioEl) {
          throw new Error("Audio player unavailable.");
        }
        audioEl.muted = muted;

        const handle = await connectGeminiLiveWebRtc({
          webrtcUrl: data.webrtcUrl,
          authToken: data.authToken,
          mediaStream: stream,
          audioElement: audioEl,
          initialPrompt: `Start the interview now: greet the candidate warmly as ${persona.name} and ask for a quick 30-second self introduction.`,
          onEvent: handleDataEvent,
          onRemoteStream: attachRemoteMouthAnalyser,
          onStateChange: (state) => {
            if (state === "failed") {
              setStatus("error");
              setError("Live voice connection failed (firewall may block WebRTC). Switch to Standard Turns or end & grade.");
            } else if (state === "disconnected") {
              setError("Live voice connection dropped. You can end & grade what was captured.");
            }
          },
        });

        if (cancelled) {
          handle.close();
          cleanupMedia();
          return;
        }

        handleRef.current = handle;
        setStatus("live");
        setInterviewerState("speaking");
        setModelCaption(`Live with ${persona.name} — start speaking anytime!`);
      } catch (err) {
        if (cancelled) return;
        cleanupMedia();
        setStatus("error");
        setError(
          err instanceof Error
            ? err.message
            : "Could not start Live Voice session. Check mic permissions or switch to Standard Turns."
        );
      }
    }
    void boot();
    return () => {
      cancelled = true;
      cleanupMedia();
    };
    // Run once on mount for this live session
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleEndAndGrade() {
    if (endingRef.current) return;
    endingRef.current = true;
    const nonceId = nonceIdRef.current;
    if (!nonceId) {
      cleanupMedia();
      onCancel();
      return;
    }

    setStatus("grading");
    setInterviewerState("thinking");
    setUploadProgress(15);

    // Flush any pending buffered transcripts before closing WebRTC
    const nowSec = Math.max(1, Math.round((Date.now() - startMsRef.current) / 1000));
    if (activeModelBufRef.current.trim()) {
      segmentsRef.current.push({
        source: "model",
        text: activeModelBufRef.current.trim(),
        timestampSec: nowSec,
      });
      activeModelBufRef.current = "";
    }
    if (activeUserBufRef.current.trim()) {
      segmentsRef.current.push({
        source: "user",
        text: activeUserBufRef.current.trim(),
        timestampSec: nowSec,
      });
      activeUserBufRef.current = "";
    } else if (
      userCaptionRef.current.trim() &&
      !segmentsRef.current.some((s) => s.source === "user")
    ) {
      segmentsRef.current.push({
        source: "user",
        text: userCaptionRef.current.trim(),
        timestampSec: nowSec,
      });
    }
    // Backfill backup browser SpeechRecognition utterances if Gemini Live omitted user transcripts
    if (
      !segmentsRef.current.some((s) => s.source === "user") &&
      backupUserSpeechRef.current.length > 0
    ) {
      for (const u of backupUserSpeechRef.current) {
        segmentsRef.current.push({ source: "user", text: u.text, timestampSec: u.timestampSec });
      }
      segmentsRef.current.sort((a, b) => a.timestampSec - b.timestampSec);
    }

    const mime = recorderRef.current?.mimeType || pickSupportedRecorderMime(cameraOn);
    const fullBlob = await new Promise<Blob>((resolve) => {
      const fr = recorderRef.current;
      if (!fr || fr.state === "inactive") {
        resolve(new Blob(chunksRef.current, { type: mime }));
        return;
      }
      fr.onstop = () => resolve(new Blob(chunksRef.current, { type: fr.mimeType || mime }));
      try {
        fr.stop();
      } catch {
        resolve(new Blob(chunksRef.current, { type: mime }));
      }
    });

    cleanupMedia();

    const transcriptTurns = buildLiveTurnsFromTranscriptEvents(segmentsRef.current, questionCount);
    const mergedTurns = mergeLiveTurnsAndFeedback(
      transcriptTurns,
      liveFeedbackRef.current,
      questionCount
    );
    const fallbackTurns =
      mergedTurns.length > 0
        ? mergedTurns.map((t, idx) => {
            if (t.answerText.trim() || backupUserSpeechRef.current.length === 0) return t;
            const nextStart = mergedTurns[idx + 1]?.timestampSec ?? nowSec + 5;
            const matched = backupUserSpeechRef.current
              .filter((u) => u.timestampSec >= t.timestampSec && u.timestampSec < nextStart)
              .map((u) => u.text)
              .join(" ")
              .trim();
            return matched ? { ...t, answerText: matched.slice(0, 3500) } : t;
          })
        : [
            {
              turnNumber: 1,
              questionText: `Introduce yourself for the ${targetRole || "Software Engineer"} role.`,
              answerText: backupUserSpeechRef.current.map((u) => u.text).join(" ").slice(0, 3500),
              timestampSec: 0,
              durationSec: nowSec,
            },
          ];
    const localUrl = fullBlob.size > 0 ? URL.createObjectURL(fullBlob) : null;

    try {
      const saveTurnsRes = await fetch("/api/camera/live-turns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nonceId, turns: fallbackTurns }),
      });
      if (!saveTurnsRes.ok) {
        const j = (await saveTurnsRes.json().catch(() => ({}))) as { error?: string };
        throw new Error(j.error ?? "Could not save live transcript.");
      }
      setUploadProgress(40);

      const safeDuration = Math.min(1800, Math.max(1, nowSec));
      const safeBytes = Math.min(CAMERA_LIMITS.MAX_UPLOAD_BYTES, Math.max(1, fullBlob.size));
      const upRes = await fetch("/api/camera/upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nonceId,
          mimeType: mime,
          sizeBytes: safeBytes,
          durationSeconds: safeDuration,
        }),
      });
      const upJson = (await upRes.json().catch(() => ({}))) as {
        submissionId?: string;
        uploadUrl?: string | null;
        error?: string;
      };
      if (!upRes.ok || !upJson.submissionId) {
        throw new Error(upJson.error ?? `Could not prepare upload (HTTP ${upRes.status}).`);
      }
      // Skip R2 upload for audio-only practice (₹0 storage, instant Q&A report save).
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
            headers: { "Content-Type": mime.split(";")[0].trim() },
            body: fullBlob,
          });
          if (!putRes.ok) mediaUploadSkipped = true;
        } catch {
          mediaUploadSkipped = true;
        }
      }
      setUploadProgress(75);

      const finRes = await fetch("/api/camera/finalize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionId: upJson.submissionId,
          nonceId,
          durationSeconds: safeDuration,
          tabSwitches: tabSwitchesRef.current,
          unusualPauses: 0,
          ...(mediaUploadSkipped ? { mediaUploadSkipped: true } : {}),
          localTranscriptFallback: segmentsRef.current
            .map((s) => `${s.source === "model" ? persona.name : "Student"}: ${s.text}`)
            .join("\n"),
        }),
      });
      const finJson = (await finRes.json()) as {
        submission?: VideoSubmissionRecord;
        turns?: InterviewTurnRecord[];
        playbackUrl?: string | null;
        error?: string;
      };
      if (!finRes.ok || !finJson.submission) {
        throw new Error(finJson.error ?? "Could not grade live session.");
      }
      setUploadProgress(100);
      onFinished({
        submission: finJson.submission,
        turns: finJson.turns ?? [],
        playbackUrl: finJson.playbackUrl ?? null,
        localPreviewUrl: localUrl,
        sessionNumber: sessionNumRef.current,
      });
    } catch (err) {
      endingRef.current = false;
      setStatus("error");
      setError(err instanceof Error ? err.message : "Could not save or grade this live session.");
    }
  }

  endAndGradeRef.current = handleEndAndGrade;

  const remainingSec = Math.max(0, ROUND_DURATION_SEC - elapsedSec);
  const remMins = Math.floor(remainingSec / 60);
  const remSecs = remainingSec % 60;
  const timerTone =
    remainingSec <= 30
      ? "border-rose-600/50 bg-rose-500/15 text-rose-700 dark:text-rose-300"
      : remainingSec <= 120
        ? "border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300"
        : "border-emerald-600/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300";

  return (
    <div className="space-y-4">
      {/* Hidden audio playback element driven by WebRTC remote stream */}
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {sessionNumber && (
            <span className="inline-flex items-center rounded-full border border-[var(--line-mid)] bg-[var(--paper-2)] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[var(--ink)]">
              Session {sessionNumber}
            </span>
          )}
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-bold tabular-nums ${timerTone}`}>
            <Radio className="h-3 w-3 animate-pulse" />
            {persona.mode === "hr_interview" ? "HR Round" : "Tech Round"} · {remMins}:{String(remSecs).padStart(2, "0")} left
          </span>
          {wrapUpSent && status === "live" && (
            <span className="inline-flex items-center rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
              Final Question
            </span>
          )}
          {liveScoreStats.good + liveScoreStats.work > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line-mid)] bg-[var(--surface)] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[var(--ink-2)]">
              <span className="text-emerald-700 dark:text-emerald-300">Good {liveScoreStats.good}</span>
              <span>·</span>
              <span className="text-amber-700 dark:text-amber-300">Work {liveScoreStats.work}</span>
            </span>
          )}
          {status === "live" && interviewerState === "listening" && turnSec >= 5 && (
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                turnSec > 60
                  ? "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                  : turnSec >= 20
                    ? "border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                    : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)]"
              }`}
            >
              Speaking 0:{String(Math.min(59, turnSec)).padStart(2, "0")}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {status === "live" && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => void handleEndAndGrade()}
              className="hidden md:inline-flex min-h-[44px] md:min-h-0 md:!h-8 text-xs active:scale-[0.98]"
            >
              <PhoneOff className="h-3.5 w-3.5" />
              Complete Interview
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            onClick={() => {
              cleanupMedia();
              onCancel();
            }}
            className="min-h-[44px] md:min-h-0 md:!h-8 text-xs active:scale-[0.98]"
          >
            Cancel Round
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3.5 py-2.5 text-xs text-[var(--danger)] flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold">{error}</span>
          <div className="flex items-center gap-2">
            {status === "error" && (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  cleanupMedia();
                  onFallbackToStandard(error);
                }}
                className="min-h-[44px] md:min-h-0 active:scale-[0.98]"
              >
                Switch to Standard Turns
              </Button>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-6 space-y-2.5">
          <InterviewerTile
            personaId={personaId}
            state={interviewerState}
            mouthFrame={mouthFrame}
            captionText={modelCaption}
            muted={muted}
            onToggleMute={onToggleMute}
          />
          {userCaption && (
            <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] px-3.5 py-2.5 text-xs text-[var(--ink-2)]">
              <p className="line-clamp-2 md:line-clamp-none">
                <span className="font-bold text-[var(--ink)] mr-1.5">You:</span>
                {userCaption}
              </p>
            </div>
          )}
        </div>

        <Card className="lg:col-span-6 p-3.5 sm:p-4 bg-[var(--surface)] border border-[var(--line-mid)] space-y-2.5 sm:space-y-3">
          {cameraOn ? (
            <video
              ref={liveVideoRef}
              muted
              playsInline
              autoPlay
              className="w-full max-h-[220px] md:max-h-none aspect-video rounded-xl border border-[var(--line-mid)] bg-[#0f1020] object-cover -scale-x-100"
            />
          ) : (
            <div className={`${status === "live" ? "hidden md:block" : "block"} rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)] p-4 sm:p-6 text-center space-y-2`}>
              <Sparkles className={`h-7 w-7 sm:h-8 sm:w-8 mx-auto ${status === "live" ? "text-emerald-600" : "text-[var(--accent)]"}`} />
              <p className="text-xs font-bold text-[var(--ink)]">
                {status === "connecting"
                  ? "Connecting real-time Gemini Live voice..."
                  : status === "grading"
                    ? "Grading your full interview & building Fix-It Cards..."
                    : "Real-Time Live Voice Active"}
              </p>
              <p className="text-[11px] text-[var(--ink-3)]">
                Speak naturally and interrupt anytime — just like a real interview call.
              </p>
            </div>
          )}

          {status === "connecting" && (
            <p className="text-xs font-semibold text-[var(--ink-2)] flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
              Starting instant WebRTC audio channel...
            </p>
          )}

          {status === "live" && (
            <div className="space-y-2.5 sm:space-y-3 pt-0.5 sm:pt-1">
              <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap gap-1.5 pb-0.5">
                {[
                  { label: "Repeat Question", text: "Please repeat your last question briefly." },
                  { label: "Give Hint", text: "Give me one short, simple hint without revealing the full answer." },
                  { label: "Explain Simply", text: "Pause the interview for a moment and explain that concept in simple everyday English, then continue." },
                  { label: "Speak Slower", text: "Please speak slightly slower and clearer." },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() =>
                      handleRef.current?.sendEvent({
                        event_type: "input",
                        content: [{ type: "text", text: chip.text }],
                        mode: "immediate",
                      })
                    }
                    className="shrink-0 whitespace-nowrap rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[var(--accent)] px-2.5 py-1.5 sm:py-1 min-h-[36px] sm:min-h-0 text-[11px] font-semibold text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer active:scale-[0.98] transition-colors"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              {personaId === "arjun" && showCodePad && (
                <div className="space-y-1.5">
                  <textarea
                    rows={4}
                    value={codeSnippet}
                    onChange={(e) => {
                      setCodeSnippet(e.target.value);
                      setCodeSentNotice(false);
                    }}
                    placeholder="Paste or type Java / Python / SQL — Arjun reviews it out loud right away..."
                    aria-label="Live code or SQL snippet"
                    className="w-full rounded-lg border border-[var(--line-mid)] bg-[#0f1020] text-[#e2e8f0] font-mono p-2.5 text-base sm:text-xs focus:outline-none focus:border-[var(--accent)]"
                  />
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={!codeSnippet.trim()}
                      onClick={() => {
                        const snippet = codeSnippet.trim().slice(0, 1500);
                        if (!snippet) return;
                        handleRef.current?.sendEvent({
                          event_type: "input",
                          content: [
                            {
                              type: "text",
                              text: `Here is my code/SQL snippet. Review it briefly out loud — point out any bug, edge case, or improvement:\n${snippet}`,
                            },
                          ],
                          mode: "immediate",
                        });
                        setCodeSentNotice(true);
                      }}
                      className="min-h-[40px] sm:!h-7 text-[11px] active:scale-[0.98]"
                    >
                      Send Code to {persona.name}
                    </Button>
                    {codeSentNotice && (
                      <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                        Sent!
                      </span>
                    )}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--line-soft)]">
                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      const next = !micMuted;
                      setMicMuted(next);
                      handleRef.current?.setAudioEnabled(!next);
                    }}
                    className="min-h-[44px] md:min-h-0 flex-1 sm:flex-none active:scale-[0.98]"
                  >
                    {micMuted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                    {micMuted ? "Unmute" : "Mute Mic"}
                  </Button>
                  {personaId === "arjun" && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setShowCodePad((v) => !v)}
                      className={`min-h-[44px] md:min-h-0 active:scale-[0.98] ${
                        showCodePad ? "!border-[var(--accent)] !text-[var(--accent)]" : ""
                      }`}
                    >
                      <Code2 className="h-3.5 w-3.5" />
                      {showCodePad ? "Hide Code" : "Code"}
                    </Button>
                  )}
                  <button
                    type="button"
                    onClick={() => setTranscriptSheetOpen(true)}
                    className="md:hidden inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] text-xs font-bold text-[var(--ink)] active:scale-[0.98] transition-transform cursor-pointer shrink-0"
                  >
                    <MessageSquareText className="h-3.5 w-3.5 text-[var(--accent)]" />
                    <span>Transcript ({transcriptLines.length})</span>
                  </button>
                </div>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => void handleEndAndGrade()}
                  className="w-full sm:w-auto min-h-[44px] md:min-h-0 justify-center active:scale-[0.98]"
                >
                  <PhoneOff className="h-3.5 w-3.5" />
                  <span className="md:hidden">Complete Interview</span>
                  <span className="hidden md:inline">Complete Interview &amp; Save Report</span>
                </Button>
              </div>
            </div>
          )}

          {/* Inline Live Transcript (md+ only; on <md it opens in MobileBottomSheet) */}
          {transcriptLines.length > 0 && (
            <div className="hidden md:block pt-2 border-t border-[var(--line-soft)] space-y-1.5">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--ink-3)]">
                Live Transcript
              </p>
              <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                {transcriptLines.map((line, idx) => (
                  <div
                    key={idx}
                    className={`rounded-lg px-2.5 py-1.5 text-[11.5px] leading-snug ${
                      line.source === "model"
                        ? "bg-[var(--paper-2)] text-[var(--ink)]"
                        : "bg-[var(--accent)]/10 text-[var(--ink)] border border-[var(--accent)]/20"
                    }`}
                  >
                    <span className="font-bold mr-1">
                      {line.source === "model" ? `${persona.name}:` : "You:"}
                    </span>
                    {line.text}
                  </div>
                ))}
                <div ref={transcriptEndRef} />
              </div>
            </div>
          )}

          {status === "grading" && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[var(--ink-2)] flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving Session {sessionNumber ?? ""} &amp; generating exact correct answers ({uploadProgress}%)
              </p>
              <div className="h-2 w-full rounded-full bg-[var(--surface-2)] overflow-hidden">
                <div
                  className="h-full bg-[var(--accent)] transition-[width] duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}
        </Card>
      </div>

      <MobileBottomSheet
        open={transcriptSheetOpen}
        onClose={() => setTranscriptSheetOpen(false)}
        title={`Live Transcript (${transcriptLines.length})`}
        subtitle={`${persona.name} · ${persona.mode === "hr_interview" ? "HR Round" : "Tech Round"}`}
      >
        {transcriptLines.length === 0 ? (
          <p className="py-6 text-center text-xs text-[var(--ink-3)]">
            Start speaking — live captions appear here turn by turn.
          </p>
        ) : (
          <div className="space-y-2 pb-2">
            {transcriptLines.map((line, idx) => (
              <div
                key={idx}
                className={`rounded-xl px-3 py-2 text-xs leading-relaxed ${
                  line.source === "model"
                    ? "bg-[var(--paper-2)] text-[var(--ink)]"
                    : "bg-[var(--accent)]/10 text-[var(--ink)] border border-[var(--accent)]/20"
                }`}
              >
                <span className="font-bold mr-1">
                  {line.source === "model" ? `${persona.name}:` : "You:"}
                </span>
                {line.text}
              </div>
            ))}
            <div ref={transcriptEndRef} />
          </div>
        )}
      </MobileBottomSheet>
    </div>
  );
}
