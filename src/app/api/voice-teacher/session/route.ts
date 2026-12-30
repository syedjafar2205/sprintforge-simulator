import { NextResponse } from "next/server";
import { parseBoundedJson, readVerifiedSessionFromRequest } from "../../../../domain/security";
import {
  buildVoiceTeacherSystemPrompt,
  getVoiceTeacherLanguage,
  shouldShowVoiceTeacher,
  type VoiceTeacherLanguageId,
} from "../../../../domain/voice-teacher";
import { resolveUserAiAccess } from "../../../../lib/personal-ai-key";
import { checkDistributedRateLimit } from "../../../../repositories/auth-state";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * POST /api/voice-teacher/session
 * Mints a short-lived ephemeral WebRTC auth token for Gemini Live using the student's
 * personal Gemini BYOK key (the raw API key NEVER leaves the server).
 * If no Gemini key is configured, returns `{ ok: false, mode: "fallback" }` so the client
 * cleanly uses `/api/voice-teacher/ask` with any other BYOK provider (OpenAI/Groq/etc.).
 */
export async function POST(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json(
      { error: "Student login required" },
      { status: 401, headers: NO_STORE }
    );
  }

  const allowed = await checkDistributedRateLimit(`voice-teacher-sess:${session.id}`, 15, 60_000);
  if (!allowed) {
    return NextResponse.json(
      { error: "Please wait a moment before starting another live voice session." },
      { status: 429, headers: NO_STORE }
    );
  }

  const parsed = await parseBoundedJson<{
    languageId?: VoiceTeacherLanguageId;
    pagePath?: string;
    pageTitle?: string;
    pageContext?: string;
    studentName?: string;
  }>(request, 12_288);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status, headers: NO_STORE });
  }

  const aiAccess = await resolveUserAiAccess(session);
  if (!aiAccess.isPro) {
    return NextResponse.json(
      {
        ok: false,
        mode: "pro_required",
        code: "PRO_REQUIRED",
        error: "Loop Guru is available on RoleLoop Pro (₹199/mo).",
        redirectTo: "/pricing?upgrade=pro",
      },
      { status: 403, headers: NO_STORE }
    );
  }
  const geminiEntry =
    (aiAccess.personalKey?.provider === "gemini" ? aiAccess.personalKey : null) ??
    aiAccess.personalKeyRing?.find((k) => k.provider === "gemini") ??
    null;

  if (!aiAccess.personalKey && (!aiAccess.personalKeyRing || aiAccess.personalKeyRing.length === 0)) {
    return NextResponse.json(
      {
        ok: false,
        mode: "key_required",
        error: "Add your free AI key to start your personal Voice Teacher.",
      },
      { status: 200, headers: NO_STORE }
    );
  }

  if (!geminiEntry) {
    return NextResponse.json(
      {
        ok: false,
        mode: "fallback",
        hasPersonalKey: true,
        provider: aiAccess.personalKey?.provider ?? aiAccess.personalKeyRing?.[0]?.provider ?? null,
      },
      { status: 200, headers: NO_STORE }
    );
  }

  if (parsed.data.pagePath && !shouldShowVoiceTeacher(parsed.data.pagePath)) {
    return NextResponse.json(
      { error: "Loop Guru is unavailable during interviews, exams, and assessments." },
      { status: 403, headers: NO_STORE }
    );
  }
  const lang = getVoiceTeacherLanguage(parsed.data.languageId);
  const systemInstruction = buildVoiceTeacherSystemPrompt({
    languageId: lang.id,
    pagePath: parsed.data.pagePath,
    pageTitle: parsed.data.pageTitle,
    pageContext: parsed.data.pageContext,
  });

  const buildCreateBody = (minimalFallback: boolean) => ({
    model: "gemini-live-1",
    store: false,
    system_instruction: systemInstruction,
    generation_config: minimalFallback
      ? {
          thinking_level: "minimal",
          speech_config: [{ voice: "Fola", language: "en-US" }],
        }
      : {
          thinking_level: "minimal",
          speech_config: [
            {
              voice: "Fola",
              language: lang.id === "auto" ? "en-IN" : lang.speechLocale,
            },
          ],
          audio_config: {
            vad_mode: "auto",
            start_of_speech_sensitivity: "low",
          },
        },
  });

  let interactionId = "";
  try {
    let createRes = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": geminiEntry.apiKey,
      },
      body: JSON.stringify(buildCreateBody(false)),
      signal: AbortSignal.timeout(8_000),
    });
    if (createRes.status === 400) {
      createRes = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": geminiEntry.apiKey,
        },
        body: JSON.stringify(buildCreateBody(true)),
        signal: AbortSignal.timeout(8_000),
      });
    }
    if (!createRes.ok) {
      return NextResponse.json(
        {
          ok: false,
          mode: "fallback",
          hasPersonalKey: true,
          provider: "gemini",
          status: createRes.status,
        },
        { status: 200, headers: NO_STORE }
      );
    }
    const created = (await createRes.json()) as { id?: string; name?: string };
    interactionId = String(created.id || created.name || "").trim();
  } catch {
    return NextResponse.json(
      { ok: false, mode: "fallback", hasPersonalKey: true, provider: "gemini" },
      { status: 200, headers: NO_STORE }
    );
  }

  if (!interactionId) {
    return NextResponse.json(
      { ok: false, mode: "fallback", hasPersonalKey: true, provider: "gemini" },
      { status: 200, headers: NO_STORE }
    );
  }

  try {
    const expireIso = new Date(Date.now() + 15 * 60_000).toISOString();
    const tokRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/interactions/${encodeURIComponent(interactionId)}/auth_tokens`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": geminiEntry.apiKey,
        },
        body: JSON.stringify({ expire_time: expireIso }),
        signal: AbortSignal.timeout(6_000),
      }
    );
    if (!tokRes.ok) {
      return NextResponse.json(
        { ok: false, mode: "fallback", hasPersonalKey: true, provider: "gemini" },
        { status: 200, headers: NO_STORE }
      );
    }
    const tokJson = (await tokRes.json()) as { auth_token?: string; token?: string; name?: string };
    const authToken = String(tokJson.auth_token || tokJson.token || tokJson.name || "").trim();
    if (!authToken) {
      return NextResponse.json(
        { ok: false, mode: "fallback", hasPersonalKey: true, provider: "gemini" },
        { status: 200, headers: NO_STORE }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        mode: "gemini_live",
        interactionId,
        authToken,
        webrtcUrl: `https://generativelanguage.googleapis.com/v1beta/interactions/${encodeURIComponent(interactionId)}:webrtc`,
        language: lang.id,
      },
      { headers: NO_STORE }
    );
  } catch {
    return NextResponse.json(
      { ok: false, mode: "fallback", hasPersonalKey: true, provider: "gemini" },
      { status: 200, headers: NO_STORE }
    );
  }
}
