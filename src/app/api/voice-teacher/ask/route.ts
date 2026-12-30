import { NextResponse } from "next/server";
import {
  parseBoundedJson,
  readVerifiedSessionFromRequest,
  sanitizeText,
} from "../../../../domain/security";
import {
  buildVoiceTeacherSystemPrompt,
  getVoiceTeacherLanguage,
  shouldShowVoiceTeacher,
  stripMarkdownForSpeech,
  type VoiceTeacherLanguageId,
} from "../../../../domain/voice-teacher";
import { callConfiguredLlmDetailed } from "../../../../lib/llm-client";
import { resolveUserAiAccess } from "../../../../lib/personal-ai-key";
import { checkDistributedRateLimit } from "../../../../repositories/auth-state";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * POST /api/voice-teacher/ask
 * Strictly BYOK multi-provider fallback for the Floating Voice Teacher.
 * Returns clean spoken explanation (never markdown) and, when the student has an OpenAI key,
 * synthesizes high-quality multilingual MP3 audio directly using their key (`tts-1`).
 */
export async function POST(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json(
      { error: "Student login required" },
      { status: 401, headers: NO_STORE }
    );
  }

  const allowed = await checkDistributedRateLimit(`voice-teacher-ask:${session.id}`, 25, 60_000);
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many voice questions in a minute. Please pause briefly." },
      { status: 429, headers: NO_STORE }
    );
  }

  const parsed = await parseBoundedJson<{
    question?: string;
    languageId?: VoiceTeacherLanguageId;
    pagePath?: string;
    pageTitle?: string;
    pageContext?: string;
    studentName?: string;
    streamAudio?: boolean;
    history?: Array<{ role: "user" | "assistant"; text: string }>;
  }>(request, 24_576);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status, headers: NO_STORE });
  }

  const rawQuestion = sanitizeText(parsed.data.question || "", 1200);
  if (!rawQuestion) {
    return NextResponse.json(
      { error: "Ask your doubt out loud so I can teach you." },
      { status: 400, headers: NO_STORE }
    );
  }

  const aiAccess = await resolveUserAiAccess(session);
  if (!aiAccess.isPro) {
    return NextResponse.json(
      {
        error: "Loop Guru is available on RoleLoop Pro (₹199/mo).",
        code: "PRO_REQUIRED",
        redirectTo: "/pricing?upgrade=pro",
      },
      { status: 403, headers: NO_STORE }
    );
  }
  const hasAnyKey =
    Boolean(aiAccess.personalKey) ||
    Boolean(aiAccess.personalKeyRing && aiAccess.personalKeyRing.length > 0);
  if (!hasAnyKey) {
    return NextResponse.json(
      {
        error: "Add your free AI key to start your personal Voice Teacher.",
        code: "KEY_REQUIRED",
      },
      { status: 402, headers: NO_STORE }
    );
  }

  if (parsed.data.pagePath && !shouldShowVoiceTeacher(parsed.data.pagePath)) {
    return NextResponse.json(
      { error: "Loop Guru is unavailable during interviews, exams, and assessments." },
      { status: 403, headers: NO_STORE }
    );
  }
  const lang = getVoiceTeacherLanguage(parsed.data.languageId);
  const systemPrompt = buildVoiceTeacherSystemPrompt({
    languageId: lang.id,
    pagePath: parsed.data.pagePath,
    pageTitle: parsed.data.pageTitle,
    pageContext: parsed.data.pageContext,
  });

  const historyLines = Array.isArray(parsed.data.history)
    ? parsed.data.history
        .slice(-6)
        .filter((h) => h && (h.role === "user" || h.role === "assistant") && typeof h.text === "string")
        .map((h) => `${h.role === "user" ? "Student" : "Teacher"}: ${sanitizeText(h.text, 500)}`)
        .join("\n")
    : "";

  const userPrompt = historyLines
    ? `Recent spoken conversation:\n${historyLines}\n\nStudent's new doubt: ${rawQuestion}`
    : `Student's doubt: ${rawQuestion}`;

  const llmResult = await callConfiguredLlmDetailed({
    systemPrompt,
    userPrompt,
    timeoutMs: 14_000,
    maxTokens: 1100,
    temperature: 0.55,
    jsonMode: false,
    tier: "deep",
    userOverride: aiAccess.personalKey ?? undefined,
    userKeyRing: aiAccess.personalKeyRing,
    tenantId: aiAccess.tenantId,
    signal: request.signal,
    allowSharedCloudPool: false,
  });

  if (!llmResult.text) {
    return NextResponse.json(
      {
        error:
          llmResult.personalKeyError?.message ||
          "Your AI key couldn't answer right now. Please check your key or try again.",
        code: llmResult.personalKeyError?.code || "AI_FAILED",
      },
      { status: 502, headers: NO_STORE }
    );
  }

  const speechText = stripMarkdownForSpeech(llmResult.text).slice(0, 3200);

  // If the student saved an OpenAI key, generate natural multilingual voice MP3 with tts-1
  let audioDataUrl: string | null = null;
  const openaiKey =
    (aiAccess.personalKey?.provider === "openai" ? aiAccess.personalKey : null) ??
    aiAccess.personalKeyRing?.find((k) => k.provider === "openai") ??
    null;

  if (openaiKey && speechText) {
    try {
      const ttsRes = await fetch("https://api.openai.com/v1/audio/speech", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey.apiKey}`,
        },
        body: JSON.stringify({
          model: "tts-1",
          voice: "alloy",
          input: speechText.slice(0, 2600),
          response_format: "mp3",
        }),
        signal: AbortSignal.timeout(12_000),
      });
      if (ttsRes.ok) {
        // Stream binary MP3 straight through when requested (avoids 4MB base64 JSON spikes on Workers)
        if (parsed.data.streamAudio && ttsRes.body) {
          return new Response(ttsRes.body, {
            status: 200,
            headers: {
              ...NO_STORE,
              "Content-Type": "audio/mpeg",
              "X-Speech-Locale": lang.speechLocale,
              "X-Speech-Provider": String(llmResult.provider ?? "openai"),
            },
          });
        }
        const buf = Buffer.from(await ttsRes.arrayBuffer());
        if (buf.byteLength > 0 && buf.byteLength < 3_000_000) {
          audioDataUrl = `data:audio/mpeg;base64,${buf.toString("base64")}`;
        }
      }
    } catch {
      // Graceful fallback to device speechSynthesis on TTS hiccup
    }
  }

  return NextResponse.json(
    {
      ok: true,
      speechText,
      audioDataUrl,
      speechLocale: lang.speechLocale,
      provider: llmResult.provider ?? null,
    },
    { headers: NO_STORE }
  );
}
