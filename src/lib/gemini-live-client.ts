export interface LiveTranscriptSegment {
  source: "user" | "model";
  text: string;
  timestampSec: number;
}

export interface LiveInterviewTurnPayload {
  turnNumber: number;
  questionText: string;
  answerText: string;
  timestampSec: number;
  durationSec: number;
  score?: number;
  mistake?: string;
  correctAnswer?: string;
}

export interface GeminiLiveDataEvent {
  event_type?: string;
  source?: "user" | "model";
  transcript_id?: string;
  transcription_type?: "interim" | "final";
  text?: string;
  transcript?: string;
  delta?: string;
  status?: string;
  call_id?: string;
  name?: string;
  arguments?: Record<string, unknown> | string;
  error?: { code?: string; message?: string };
}

/**
 * Pure helper converting chronological Gemini Live transcript segments
 * into numbered interview Q&A turns ready for /api/camera/live-turns + finalize.
 */
export function buildLiveTurnsFromTranscriptEvents(
  segments: LiveTranscriptSegment[],
  maxTurns = 10
): LiveInterviewTurnPayload[] {
  const merged: LiveTranscriptSegment[] = [];
  for (const seg of segments) {
    const clean = (seg.text || "").replace(/\s+/g, " ").trim();
    if (!clean) continue;
    const prev = merged[merged.length - 1];
    if (prev && prev.source === seg.source) {
      prev.text = `${prev.text} ${clean}`.trim();
    } else {
      merged.push({ source: seg.source, text: clean, timestampSec: Math.max(0, Math.round(seg.timestampSec)) });
    }
  }

  const turns: LiveInterviewTurnPayload[] = [];
  for (let i = 0; i < merged.length && turns.length < maxTurns; i++) {
    const seg = merged[i]!;
    if (seg.source !== "model") continue;
    const nextSeg = merged[i + 1];
    const answerText = nextSeg && nextSeg.source === "user" ? nextSeg.text : "";
    const endSec =
      nextSeg && nextSeg.source === "user"
        ? merged[i + 2]?.timestampSec ?? nextSeg.timestampSec + 15
        : nextSeg?.timestampSec ?? seg.timestampSec + 15;
    if (nextSeg && nextSeg.source === "user") i += 1;

    turns.push({
      turnNumber: turns.length + 1,
      questionText: seg.text.slice(0, 1200),
      answerText: answerText.slice(0, 3500),
      timestampSec: seg.timestampSec,
      durationSec: Math.max(1, Math.min(300, Math.round(endSec - seg.timestampSec))),
    });
  }

  // Fallback if the user spoke first before model transcript arrived
  if (turns.length === 0 && merged.length > 0) {
    turns.push({
      turnNumber: 1,
      questionText: "Live interview conversation",
      answerText: merged.map((m) => m.text).join(" ").slice(0, 3500),
      timestampSec: merged[0]!.timestampSec,
      durationSec: Math.max(1, Math.round((merged[merged.length - 1]!.timestampSec || 10) - merged[0]!.timestampSec)),
    });
  }

  return turns;
}

export interface LiveFeedbackEntry {
  turnNumber: number;
  questionText: string;
  answerText: string;
  score: number;
  mistake: string;
  correctAnswer: string;
  timestampSec: number;
}

/**
 * Unions transcript-derived turns and record_turn_feedback tool entries by turnNumber
 * so missing transcript.stop events can NEVER silently drop AI-graded turns or answers.
 */
export function mergeLiveTurnsAndFeedback(
  transcriptTurns: LiveInterviewTurnPayload[],
  feedbackEntries: LiveFeedbackEntry[],
  maxTurns = 10
): LiveInterviewTurnPayload[] {
  const byTurn = new Map<number, LiveInterviewTurnPayload>();
  for (const t of transcriptTurns) {
    byTurn.set(t.turnNumber, { ...t });
  }
  for (const fb of feedbackEntries) {
    const existing = byTurn.get(fb.turnNumber);
    if (existing) {
      byTurn.set(fb.turnNumber, {
        ...existing,
        questionText:
          existing.questionText.trim().length >= fb.questionText.trim().length
            ? existing.questionText
            : fb.questionText,
        answerText: existing.answerText.trim() ? existing.answerText : fb.answerText,
        score: fb.score,
        mistake: fb.mistake,
        correctAnswer: fb.correctAnswer,
      });
    } else {
      byTurn.set(fb.turnNumber, {
        turnNumber: fb.turnNumber,
        questionText: fb.questionText.trim() || "Interview question",
        answerText: fb.answerText.trim(),
        timestampSec: Math.max(0, Math.round(fb.timestampSec)),
        durationSec: 20,
        score: fb.score,
        mistake: fb.mistake,
        correctAnswer: fb.correctAnswer,
      });
    }
  }
  return Array.from(byTurn.values())
    .sort((a, b) => a.turnNumber - b.turnNumber)
    .slice(0, maxTurns);
}

export interface GeminiLiveSessionHandle {
  sendEvent: (payload: Record<string, unknown>) => void;
  setAudioEnabled: (enabled: boolean) => void;
  close: () => void;
}

/**
 * Connects directly from the browser to Gemini Live Interactions API over WebRTC
 * using a short-lived server-minted ephemeral auth_token (raw API key never leaves server).
 */
export async function connectGeminiLiveWebRtc(options: {
  webrtcUrl: string;
  authToken: string;
  mediaStream: MediaStream;
  audioElement: HTMLAudioElement;
  initialPrompt?: string;
  onEvent: (event: GeminiLiveDataEvent) => void;
  onRemoteStream?: (stream: MediaStream) => void;
  onStateChange?: (state: RTCPeerConnectionState) => void;
}): Promise<GeminiLiveSessionHandle> {
  const pc = new RTCPeerConnection({
    iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
  });

  // Attach local microphone track for real-time audio streaming (with browser AEC/NS/AGC)
  const localAudioTracks = options.mediaStream.getAudioTracks();
  for (const track of localAudioTracks) {
    pc.addTrack(track, options.mediaStream);
  }

  // Play remote Gemini Live audio immediately on arrival
  pc.ontrack = (ev) => {
    const remoteStream = ev.streams[0];
    if (remoteStream) {
      options.audioElement.srcObject = remoteStream;
      void options.audioElement.play().catch(() => null);
      options.onRemoteStream?.(remoteStream);
    }
  };

  pc.onconnectionstatechange = () => {
    options.onStateChange?.(pc.connectionState);
  };

  const dc = pc.createDataChannel("events");
  dc.onopen = () => {
    if (!options.initialPrompt?.trim()) return;
    try {
      dc.send(
        JSON.stringify({
          event_type: "input",
          content: [{ type: "text", text: options.initialPrompt.trim() }],
          mode: "queue",
        })
      );
    } catch {
      // ignore if channel closed before kickoff
    }
  };
  dc.onmessage = (ev) => {
    try {
      const parsed = JSON.parse(String(ev.data)) as GeminiLiveDataEvent;
      options.onEvent(parsed);
    } catch {
      // ignore non-JSON frames
    }
  };

  const offer = await pc.createOffer({ offerToReceiveAudio: true });
  await pc.setLocalDescription(offer);

  // Brief ICE gathering wait (capped at 2s so 4GB lab PCs start fast)
  if (pc.iceGatheringState !== "complete") {
    await new Promise<void>((resolve) => {
      const timer = window.setTimeout(resolve, 2_000);
      const handler = () => {
        if (pc.iceGatheringState === "complete") {
          window.clearTimeout(timer);
          pc.removeEventListener("icegatheringstatechange", handler);
          resolve();
        }
      };
      pc.addEventListener("icegatheringstatechange", handler);
    });
  }

  const offerSdp = pc.localDescription?.sdp ?? "";
  if (!offerSdp) {
    pc.close();
    throw new Error("Could not create WebRTC audio offer.");
  }

  const signalUrl = `${options.webrtcUrl}${options.webrtcUrl.includes("?") ? "&" : "?"}auth_token=${encodeURIComponent(options.authToken)}`;
  const res = await fetch(signalUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ offer_sdp: offerSdp }),
  });

  if (!res.ok) {
    pc.close();
    throw new Error(`Gemini Live WebRTC handshake failed (HTTP ${res.status}).`);
  }

  const json = (await res.json()) as { answer_sdp?: string };
  if (!json.answer_sdp) {
    pc.close();
    throw new Error("Gemini Live did not return a WebRTC answer.");
  }

  await pc.setRemoteDescription({ type: "answer", sdp: json.answer_sdp });

  return {
    sendEvent(payload) {
      if (dc.readyState === "open") {
        try {
          dc.send(JSON.stringify(payload));
        } catch {
          // ignore closed channel
        }
      }
    },
    setAudioEnabled(enabled) {
      for (const t of localAudioTracks) t.enabled = enabled;
    },
    close() {
      try {
        if (dc.readyState === "open") {
          dc.send(JSON.stringify({ event_type: "interaction.complete" }));
        }
      } catch {
        // ignore
      }
      try {
        dc.close();
      } catch {
        // ignore
      }
      try {
        pc.close();
      } catch {
        // ignore
      }
      options.audioElement.srcObject = null;
    },
  };
}
