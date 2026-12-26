"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  FileText,
  Loader2,
  Mic,
  Square,
  Upload,
  Video,
} from "lucide-react";
import {
  CAMERA_LIMITS,
  INTERVIEW_PERSONAS,
  type CameraQuotaInfo,
  type ConfidenceLevel,
  type FixItCard,
  type InterviewPersonaId,
  type InterviewTurnRecord,
  type VideoSubmissionRecord,
} from "../../domain/camera-types";
import { Button, Card, Label } from "../roleloop/ui";
import { CameraReplayScorecard } from "./CameraReplayScorecard";
import {
  InterviewerTile,
  type InterviewerState,
  type MouthFrame,
} from "./InterviewerTile";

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
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SavedInterviewItem {
  submission: VideoSubmissionRecord;
  turns: InterviewTurnRecord[];
  playbackUrl: string | null;
  localPreviewUrl?: string | null;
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
  const [personaId, setPersonaId] = useState<InterviewPersonaId>("arjun");
  const [confidenceLevel, setConfidenceLevel] = useState<ConfidenceLevel>("audio_only");
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [resumeText, setResumeText] = useState("");
  const [phase, setPhase] = useState<SessionPhase>("setup");
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);

  // Active interview state
  const [nonceId, setNonceId] = useState<string | null>(null);
  const [turnNumber, setTurnNumber] = useState(1);
  const [maxTurns, setMaxTurns] = useState(CAMERA_LIMITS.MAX_TURNS);
  const [currentQuestion, setCurrentQuestion] = useState("");
  const [liveTranscript, setLiveTranscript] = useState("");
  const [prepLeft, setPrepLeft] = useState(15);
  const [answerSec, setAnswerSec] = useState(0);
  const [mouthFrame, setMouthFrame] = useState<MouthFrame>("closed");
  const [interviewerState, setInterviewerState] = useState<InterviewerState>("idle");
  const [resumeBadge, setResumeBadge] = useState<string | null>(null);
  const [tabSwitches, setTabSwitches] = useState(0);
  const [turnHistory, setTurnHistory] = useState<Array<{ turnNumber: number; questionText: string; timestampSec: number }>>([]);

  // Library / replay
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
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setMouthFrame("closed");
  }, []);

  const stopAllMedia = useCallback(() => {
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
  }, [stopMouthAnimation]);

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
        quota?: CameraQuotaInfo;
        items?: SavedInterviewItem[];
      };
      if (json.quota) setQuota(json.quota);
      if (Array.isArray(json.items)) setSavedItems(json.items);
    } catch {
      // ignore unauth/offline
    }
  }, []);

  useEffect(() => {
    void loadMyInterviews();
  }, [loadMyInterviews]);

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
          utter.lang = "en-IN";
          utter.rate = 0.96;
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
    if (!Rec) return;
    try {
      const rec = new Rec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = "en-IN";
      let committed = "";
      rec.onresult = (ev) => {
        let interim = "";
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const txt = ev.results[i][0]?.transcript ?? "";
          if (ev.results[i].isFinal) committed += (committed ? " " : "") + txt.trim();
          else interim += txt;
        }
        setLiveTranscript((committed + (interim ? " " + interim : "")).trim());
      };
      rec.onerror = () => null;
      rec.start();
      recognitionRef.current = rec;
    } catch {
      // Optional caption helper — Deepgram STT handles authoritative transcription
    }
  }

  function startAnsweringTurn() {
    stopMouthAnimation();
    setPhase("answering");
    setInterviewerState("listening");
    setAnswerSec(0);
    setLiveTranscript("");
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
  }

  async function startSession(options?: { retryCard?: FixItCard }) {
    setError(null);
    setActiveResult(null);
    setTabSwitches(0);
    setTurnHistory([]);
    const useLevel: ConfidenceLevel = options?.retryCard ? "audio_only" : confidenceLevel;
    const cameraOn = useLevel === "camera_verified";
    if (options?.retryCard) {
      setConfidenceLevel("audio_only");
    }

    setPhase("loading_prompt");
    setInterviewerState("thinking");

    // Request camera/mic ONLY inside user gesture for 4GB lab PCs & iOS Safari
    try {
      const constraints: MediaStreamConstraints = cameraOn
        ? {
            video: { width: { ideal: 640, max: 854 }, height: { ideal: 480 }, facingMode: "user" },
            audio: { echoCancellation: true, noiseSuppression: true },
          }
        : {
            audio: { echoCancellation: true, noiseSuppression: true },
            video: false,
          };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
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
      const form = new FormData();
      form.set("mode", INTERVIEW_PERSONAS[personaId].mode);
      form.set("confidenceLevel", useLevel);
      if (resumeText.trim()) form.set("resumeText", resumeText.trim());
      if (resumeFile) form.set("resumeFile", resumeFile);
      if (options?.retryCard) {
        form.set("retryPromptText", options.retryCard.retryPrompt);
        form.set("retryTrackId", options.retryCard.linkedTrackId);
        form.set("retryLessonSlug", options.retryCard.linkedLessonSlug);
      }

      const res = await fetch("/api/camera/prompt", { method: "POST", body: form });
      const data = (await res.json()) as {
        ok?: boolean;
        nonceId?: string;
        maxTurns?: number;
        questionText?: string;
        prompt?: { prepSeconds?: number };
        tts?: { audioUrl?: string | null; audioDataUrl?: string | null; provider?: string };
        resumeDetected?: { skillsCount: number; projectsCount: number; skills: string[] } | null;
        error?: string;
      };
      if (!res.ok || !data.nonceId || !data.questionText) {
        stopAllMedia();
        setError(data.error ?? "Could not start interview session.");
        setPhase("setup");
        setInterviewerState("idle");
        return;
      }

      setNonceId(data.nonceId);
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
      void speakQuestion(data.questionText, data.tts, () => {
        setPrepLeft(data.prompt?.prepSeconds ?? 15);
        setPhase("prep");
        setInterviewerState("idle");
      });
    } catch {
      stopAllMedia();
      setError("Network error starting interview.");
      setPhase("setup");
      setInterviewerState("idle");
    }
  }

  async function finishCurrentTurn() {
    if (!nonceId) return;
    setPhase("processing_turn");
    setInterviewerState("thinking");

    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;

    // Wait briefly for final turn audio chunk
    const turnBlob = await new Promise<Blob | null>((resolve) => {
      const tr = turnRecorderRef.current;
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

    try {
      const form = new FormData();
      form.set("nonceId", nonceId);
      form.set("turnNumber", String(turnNumber));
      form.set("durationSec", String(Math.max(1, answerSec)));
      form.set("timestampSec", String(turnStartOffsetRef.current));
      form.set("clientTranscript", liveTranscript);
      if (turnBlob && turnBlob.size > 0) {
        form.set("audio", turnBlob, `turn-${turnNumber}.webm`);
      }

      const res = await fetch("/api/camera/next-turn", { method: "POST", body: form });
      const data = (await res.json()) as {
        ok?: boolean;
        done?: boolean;
        nextTurnNumber?: number;
        nextQuestionText?: string;
        tts?: { audioUrl?: string | null; audioDataUrl?: string | null; provider?: string };
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Could not process your answer.");
        setPhase("answering");
        setInterviewerState("listening");
        return;
      }

      if (data.done || !data.nextQuestionText) {
        await finalizeSession();
        return;
      }

      const nextNum = data.nextTurnNumber ?? turnNumber + 1;
      setTurnNumber(nextNum);
      setCurrentQuestion(data.nextQuestionText);
      const nextTs = Math.max(0, Math.round((Date.now() - sessionStartMsRef.current) / 1000));
      setTurnHistory((prev) => [
        ...prev,
        { turnNumber: nextNum, questionText: data.nextQuestionText!, timestampSec: nextTs },
      ]);
      setPhase("ai_speaking");
      void speakQuestion(data.nextQuestionText, data.tts, () => {
        setPrepLeft(10);
        setPhase("prep");
        setInterviewerState("idle");
      });
    } catch {
      setError("Network error sending turn.");
      setPhase("answering");
      setInterviewerState("listening");
    }
  }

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

    const totalSec = Math.max(1, Math.round((Date.now() - sessionStartMsRef.current) / 1000));
    const safeBytes = Math.min(CAMERA_LIMITS.MAX_UPLOAD_BYTES, Math.max(1, fullBlob.size));
    const localUrl = fullBlob.size > 0 ? URL.createObjectURL(fullBlob) : null;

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
      const upJson = (await upRes.json()) as {
        submissionId?: string;
        uploadUrl?: string | null;
        error?: string;
      };
      if (!upRes.ok || !upJson.submissionId) {
        setError(upJson.error ?? "Could not prepare upload.");
        setPhase("setup");
        setInterviewerState("idle");
        return;
      }

      setUploadProgress(45);
      if (upJson.uploadUrl && fullBlob.size > 0 && fullBlob.size <= CAMERA_LIMITS.MAX_UPLOAD_BYTES) {
        await fetch(upJson.uploadUrl, {
          method: "PUT",
          headers: { "Content-Type": fullMime.split(";")[0].trim() },
          body: fullBlob,
        });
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
          localTranscriptFallback: liveTranscript,
        }),
      });
      const finJson = (await finRes.json()) as {
        submission?: VideoSubmissionRecord;
        turns?: InterviewTurnRecord[];
        playbackUrl?: string | null;
        error?: string;
      };
      if (!finRes.ok || !finJson.submission) {
        setError(finJson.error ?? "Could not grade interview.");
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
    } catch {
      setError("Upload or grading failed. Please retry.");
      setPhase("setup");
      setInterviewerState("idle");
    }
  }

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <Card className="p-4 sm:p-5 bg-[var(--surface)] border border-[var(--line-mid)] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--ink)] bg-[var(--yellow)] px-2.5 py-0.5 text-[11px] font-bold text-[#16182e]">
              <Camera className="h-3.5 w-3.5" />
              Camera Proof &amp; Talking Interviewer
            </span>
            {quota && (
              <span className="font-mono text-[11px] font-semibold text-[var(--ink-3)]">
                Verified left this month: {quota.remaining}/{quota.monthlyLimit} · Pinned: {quota.pinnedCount}/{quota.maxPinned}
              </span>
            )}
          </div>
          <span className="text-[11px] font-medium text-[var(--ink-3)]">
            4GB lab PC safe · One-take · No gallery uploads
          </span>
        </div>
        <h2 className="headline text-xl text-[var(--ink)]">
          Practice with Arjun &amp; Meera — Live 3-Turn Spoken Rounds
        </h2>
        <p className="text-xs text-[var(--ink-2)] leading-relaxed max-w-3xl">
          Start privately in Audio-Only Practice or switch to One-Take Verified Camera Mode. Your interviewer listens, asks real follow-ups based on what you actually said, and builds Fix-It Cards linked straight to RoleLoop visual lessons.
        </p>
      </Card>

      {error && (
        <div role="alert" className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3.5 py-2.5 text-xs font-bold text-[var(--danger)]">
          {error}
        </div>
      )}

      {/* SETUP PHASE */}
      {phase === "setup" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Card className="lg:col-span-7 p-4 sm:p-5 bg-[var(--surface)] border border-[var(--line-mid)] space-y-4">
            {/* 1. Round & Persona */}
            <div className="space-y-2">
              <Label className="!text-[11px]">1. Choose Interviewer Round</Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(["arjun", "meera"] as const).map((id) => {
                  const p = INTERVIEW_PERSONAS[id];
                  const active = personaId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setPersonaId(id)}
                      className={`rounded-xl border p-3 text-left flex items-center gap-3 cursor-pointer transition-colors ${
                        active
                          ? "border-[var(--accent)] bg-[var(--accent)]/8"
                          : "border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[var(--ink)]"
                      }`}
                    >
                      <img
                        src={`${p.portraitDir}/closed.png`}
                        alt={p.name}
                        className="h-12 w-12 rounded-full border border-[var(--line-mid)] shrink-0 object-cover"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[var(--ink)] truncate">
                          {p.name} · {p.role}
                        </p>
                        <p className="text-[11px] text-[var(--ink-2)] line-clamp-2 mt-0.5">
                          {p.tagline}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Confidence Ladder */}
            <div className="space-y-2">
              <Label className="!text-[11px]">2. Confidence Ladder</Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  aria-pressed={confidenceLevel === "audio_only"}
                  onClick={() => setConfidenceLevel("audio_only")}
                  className={`rounded-xl border p-3 text-left cursor-pointer transition-colors ${
                    confidenceLevel === "audio_only"
                      ? "border-[var(--ink)] bg-[var(--yellow)]/35"
                      : "border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[var(--ink)]"
                  }`}
                >
                  <p className="text-xs font-bold text-[var(--ink)] flex items-center gap-1.5">
                    <Mic className="h-3.5 w-3.5 text-[var(--accent)]" />
                    Level 1 · Audio-Only Practice
                  </p>
                  <p className="text-[11px] text-[var(--ink-2)] mt-1">
                    Private warm-up. Auto-deleted after 7 days. Recruiters never see this.
                  </p>
                </button>
                <button
                  type="button"
                  aria-pressed={confidenceLevel === "camera_verified"}
                  onClick={() => setConfidenceLevel("camera_verified")}
                  className={`rounded-xl border p-3 text-left cursor-pointer transition-colors ${
                    confidenceLevel === "camera_verified"
                      ? "border-[var(--accent)] bg-[var(--accent)]/10"
                      : "border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[var(--ink)]"
                  }`}
                >
                  <p className="text-xs font-bold text-[var(--ink)] flex items-center gap-1.5">
                    <Video className="h-3.5 w-3.5 text-[var(--accent)]" />
                    Level 2 · One-Take Verified Camera
                  </p>
                  <p className="text-[11px] text-[var(--ink-2)] mt-1">
                    Single continuous take, 15s prep, no gallery upload or retakes. Eligible to pin.
                  </p>
                </button>
              </div>
            </div>

            {/* 3. Optional PDF Resume Upload for Personalized Probing */}
            <div className="space-y-2">
              <Label className="!text-[11px]">3. Optional Resume Upload (Personalizes Questions)</Label>
              <div className="flex flex-wrap items-center gap-2">
                <label className="btn press !h-9 text-xs inline-flex items-center gap-1.5 cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  {resumeFile ? resumeFile.name : "Upload PDF / TXT Resume"}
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
              <textarea
                rows={2}
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                placeholder="Or paste 2–3 lines about your skills & project (we also pull from your RoleLoop portfolio automatically)..."
                aria-label="Optional resume summary"
                className="w-full rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] px-3 py-2 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ink-3)]">
                <FileText className="h-3.5 w-3.5" />
                Default visibility: Private (you choose when to pin/share)
              </span>
              <Button
                type="button"
                variant="primary"
                size="lg"
                onClick={() => void startSession()}
                className="w-full sm:w-auto justify-center"
              >
                {confidenceLevel === "camera_verified" ? (
                  <>
                    <Video className="h-4 w-4" /> Start Verified Camera Interview
                  </>
                ) : (
                  <>
                    <Mic className="h-4 w-4" /> Start Audio-Only Practice
                  </>
                )}
              </Button>
            </div>
          </Card>

          {/* Right: Live Interviewer Preview Tile */}
          <div className="lg:col-span-5">
            <InterviewerTile
              personaId={personaId}
              state="idle"
              mouthFrame="closed"
              captionText={`Hi! I'm ${INTERVIEW_PERSONAS[personaId].name}. I'll ask you up to 3 spoken questions and react directly to your answers.`}
              muted={muted}
              onToggleMute={() => setMuted((m) => !m)}
            />
          </div>
        </div>
      )}

      {/* LIVE INTERVIEW STAGE */}
      {phase !== "setup" && phase !== "review" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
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
              className="!h-8 text-xs"
            >
              Cancel Round
            </Button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-6">
              <InterviewerTile
                personaId={personaId}
                state={interviewerState}
                mouthFrame={mouthFrame}
                captionText={currentQuestion}
                muted={muted}
                onToggleMute={() => setMuted((m) => !m)}
              />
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

              {phase === "prep" && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-3.5 py-2.5">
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
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" />
                      Recording Answer · {answerSec}s (aim 30–60s)
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      onClick={() => void finishCurrentTurn()}
                    >
                      <Square className="h-3.5 w-3.5" />
                      {turnNumber >= maxTurns ? "Finish & Grade" : "Done Answering"}
                    </Button>
                  </div>
                  <div className="rounded-lg border border-[var(--line-soft)] bg-[var(--paper-2)] p-2.5 text-xs text-[var(--ink-2)] min-h-[3.5rem]">
                    {liveTranscript || "Speak naturally — your live caption preview appears here (final transcript processed on submit)."}
                  </div>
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
            <h3 className="headline text-lg text-[var(--ink)]">Your Interview Replay &amp; Scorecard</h3>
            <Button type="button" size="sm" variant="primary" onClick={() => setPhase("setup")}>
              Start Another Round
            </Button>
          </div>
          <CameraReplayScorecard
            submission={activeResult.submission}
            turns={activeResult.turns}
            playbackUrl={activeResult.playbackUrl}
            localPreviewUrl={activeResult.localPreviewUrl}
            isOwner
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

      {/* SAVED RECORDINGS HISTORY */}
      {savedItems.length > 0 && phase !== "review" && (
        <div className="space-y-3 pt-2">
          <Label className="!text-[11px]">Your Recent Camera &amp; Practice Rounds ({savedItems.length})</Label>
          <div className="space-y-4">
            {savedItems.slice(0, 5).map((item) => (
              <CameraReplayScorecard
                key={item.submission.id}
                submission={item.submission}
                turns={item.turns}
                playbackUrl={item.playbackUrl}
                localPreviewUrl={item.localPreviewUrl}
                isOwner
                onUpdated={(updated) => {
                  setSavedItems((prev) =>
                    prev.map((it) => (it.submission.id === updated.id ? { ...it, submission: updated } : it))
                  );
                  void loadMyInterviews();
                }}
                onDeleted={(deletedId) => {
                  setSavedItems((prev) => prev.filter((it) => it.submission.id !== deletedId));
                  void loadMyInterviews();
                }}
                onRetryQuestion={(card) => void startSession({ retryCard: card })}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
