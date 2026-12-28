import crypto from "crypto";
import { getOrStoreCachedTtsAudio } from "./r2-storage";

const DEEPGRAM_KEYTERMS = [
  "Spring Boot",
  "Hibernate",
  "PostgreSQL",
  "MySQL",
  "MongoDB",
  "Redis",
  "SQL",
  "OOPs",
  "DBMS",
  "HashMap",
  "REST API",
  "Docker",
  "Kubernetes",
  "React",
  "TypeScript",
  "Python",
  "Java",
  "TCS",
  "Infosys",
  "Wipro",
  "CGPA",
  "RAG",
  "LLM",
];

export interface SttResult {
  transcript: string;
  provider: "deepgram_nova3" | "gemini_audio" | "client_fallback" | "none";
  confidence: number;
}

export interface TtsSynthesisResult {
  audioUrl: string | null;
  audioDataUrl: string | null;
  provider: "deepgram_aura2" | "sarvam_bulbul" | "browser_fallback";
  cached: boolean;
}

/**
 * Clean pluggable TTS interface so swapping Deepgram Aura-2 -> Sarvam AI Bulbul V4 Flash
 * later touches ONLY this provider implementation.
 */
export interface TtsProvider {
  id: "deepgram_aura2" | "sarvam_bulbul";
  isConfigured: () => boolean;
  synthesize: (text: string, voice: string) => Promise<ArrayBuffer | null>;
}

const deepgramAura2Provider: TtsProvider = {
  id: "deepgram_aura2",
  isConfigured: () => Boolean(process.env.DEEPGRAM_API_KEY?.trim()),
  async synthesize(text: string, voice: string): Promise<ArrayBuffer | null> {
    const apiKey = process.env.DEEPGRAM_API_KEY?.trim();
    if (!apiKey || !text.trim()) return null;
    try {
      const safeVoice = /^aura-2-[a-z-]+$/.test(voice) ? voice : "aura-2-apollo-en";
      const res = await fetch(
        `https://api.deepgram.com/v1/speak?model=${encodeURIComponent(safeVoice)}&encoding=mp3`,
        {
          method: "POST",
          headers: {
            Authorization: `Token ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ text: text.slice(0, 1200) }),
          signal: AbortSignal.timeout(2_500),
        }
      );
      if (!res.ok) return null;
      return await res.arrayBuffer();
    } catch {
      return null;
    }
  },
};

export function getActiveTtsProvider(): TtsProvider {
  // Future Sarvam Bulbul V4 Flash swap goes here when SARVAM_API_KEY is enabled.
  return deepgramAura2Provider;
}

export function isDeepgramConfigured(): boolean {
  return Boolean(process.env.DEEPGRAM_API_KEY?.trim());
}

/**
 * Transcribes a short interview turn audio blob using Deepgram Nova-3 (en-IN + keyterms).
 * Falls back cleanly to browser Web Speech transcript when DEEPGRAM_API_KEY is unset in dev.
 */
function arrayBufferToBase64(buffer: ArrayBuffer): string {
  return Buffer.from(buffer).toString("base64");
}

async function transcribeWithGeminiAudio(options: {
  audioBytes: ArrayBuffer;
  mimeType: string;
  geminiApiKey: string;
}): Promise<string> {
  if (options.audioBytes.byteLength < 1_000 || options.audioBytes.byteLength > 2_600_000) {
    return "";
  }
  const cleanMime = (options.mimeType || "audio/webm").split(";")[0].trim() || "audio/webm";
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(options.geminiApiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: "Transcribe the spoken English answer accurately (Indian English & software engineering terms like Java, SQL, React, API, DBMS). Return ONLY the verbatim transcript with no extra commentary. If silent, return empty string.",
                },
                {
                  inlineData: {
                    mimeType: cleanMime,
                    data: arrayBufferToBase64(options.audioBytes),
                  },
                },
              ],
            },
          ],
          generationConfig: { temperature: 0, maxOutputTokens: 512 },
        }),
        signal: AbortSignal.timeout(6_000),
      }
    );
    if (!res.ok) return "";
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    return text.trim().slice(0, 4000);
  } catch {
    return "";
  }
}

export async function transcribeAudioTurn(options: {
  audioBytes?: ArrayBuffer | null;
  mimeType?: string;
  clientFallbackTranscript?: string;
  preferDeepgram?: boolean;
  geminiApiKey?: string;
}): Promise<SttResult> {
  const apiKey = process.env.DEEPGRAM_API_KEY?.trim();
  const fallbackText = (options.clientFallbackTranscript ?? "").trim().slice(0, 4000);
  const fallbackWords = fallbackText ? fallbackText.split(/\s+/).length : 0;

  // Fast path: when Deepgram is unconfigured (or non-tech round with captured words), return immediately
  // instead of stalling on STT upload. On tech rounds with DEEPGRAM_API_KEY set, prefer Nova-3 keyterm boosting.
  if ((!apiKey || !options.preferDeepgram) && fallbackWords >= 2) {
    return {
      transcript: fallbackText,
      provider: "client_fallback",
      confidence: fallbackWords >= 4 ? 0.85 : 0.78,
    };
  }

  if (apiKey && options.audioBytes && options.audioBytes.byteLength >= 4_000) {
    try {
      const params = new URLSearchParams({
        model: "nova-3",
        language: "en-IN",
        smart_format: "true",
        punctuate: "true",
      });
      for (const term of DEEPGRAM_KEYTERMS) {
        params.append("keyterm", term);
      }
      const res = await fetch(`https://api.deepgram.com/v1/listen?${params.toString()}`, {
        method: "POST",
        headers: {
          Authorization: `Token ${apiKey}`,
          "Content-Type": (options.mimeType || "audio/webm").split(";")[0].trim(),
        },
        body: options.audioBytes,
        signal: AbortSignal.timeout(4_000),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          results?: {
            channels?: Array<{
              alternatives?: Array<{ transcript?: string; confidence?: number }>;
            }>;
          };
        };
        const alt = json.results?.channels?.[0]?.alternatives?.[0];
        const transcript = (alt?.transcript ?? "").trim();
        if (transcript) {
          return {
            transcript: transcript.slice(0, 4000),
            provider: "deepgram_nova3",
            confidence: Number(alt?.confidence ?? 0.9),
          };
        }
      }
    } catch {
      // Gracefully fall back below
    }
  }

  if (fallbackText) {
    return {
      transcript: fallbackText,
      provider: "client_fallback",
      confidence: 0.75,
    };
  }

  // Fallback for mobile Safari / Firefox / Android WebView when Web Speech & Deepgram both miss:
  // transcribe the short turn audio clip using the student's own Gemini key (zero extra cost).
  const geminiKey = options.geminiApiKey?.trim();
  if (geminiKey && options.audioBytes && options.audioBytes.byteLength >= 1_000) {
    const geminiTranscript = await transcribeWithGeminiAudio({
      audioBytes: options.audioBytes,
      mimeType: options.mimeType || "audio/webm",
      geminiApiKey: geminiKey,
    });
    if (geminiTranscript) {
      return {
        transcript: geminiTranscript,
        provider: "gemini_audio",
        confidence: 0.86,
      };
    }
  }

  return {
    transcript: "",
    provider: "none",
    confidence: 0,
  };
}

/**
 * Synthesizes interviewer question audio via active ttsProvider + optional R2 caching.
 * Returns browser_fallback when DEEPGRAM_API_KEY is unset so lab/dev PCs still talk seamlessly.
 */
export async function synthesizeInterviewerSpeech(options: {
  text: string;
  voice: string;
  cacheable?: boolean;
}): Promise<TtsSynthesisResult> {
  const provider = getActiveTtsProvider();
  if (!provider.isConfigured()) {
    return {
      audioUrl: null,
      audioDataUrl: null,
      provider: "browser_fallback",
      cached: false,
    };
  }

  const cleanText = options.text.trim().slice(0, 1200);
  if (!cleanText) {
    return {
      audioUrl: null,
      audioDataUrl: null,
      provider: "browser_fallback",
      cached: false,
    };
  }

  if (options.cacheable) {
    const hash = crypto
      .createHash("sha256")
      .update(`${provider.id}:${options.voice}:${cleanText}`)
      .digest("hex")
      .slice(0, 32);
    const cached = await getOrStoreCachedTtsAudio({
      cacheKey: hash,
      synthesize: () => provider.synthesize(cleanText, options.voice),
    });
    if (cached.url || cached.dataUrl) {
      return {
        audioUrl: cached.url,
        audioDataUrl: cached.dataUrl,
        provider: provider.id,
        cached: cached.source === "r2_cache",
      };
    }
  } else {
    const audio = await provider.synthesize(cleanText, options.voice);
    if (audio && audio.byteLength > 0) {
      const b64 = Buffer.from(audio).toString("base64");
      return {
        audioUrl: null,
        audioDataUrl: `data:audio/mpeg;base64,${b64}`,
        provider: provider.id,
        cached: false,
      };
    }
  }

  return {
    audioUrl: null,
    audioDataUrl: null,
    provider: "browser_fallback",
    cached: false,
  };
}
